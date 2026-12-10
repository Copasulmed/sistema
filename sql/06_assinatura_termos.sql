-- ══════════════════════════════════════════════════════
-- 06 — Assinatura eletrônica dos termos de consentimento
--
-- Rode inteiro no Supabase > SQL Editor (pode rodar de novo sem problema).
--
-- Como funciona:
--  - O médico clica em "Enviar para assinatura" no termo do paciente: o termo
--    ganha um código (assinatura_token) que vale 72 horas.
--  - O paciente abre assinar.html?t=<código> no celular, SEM login. Com o código
--    válido ele só consegue: ler ESTE termo, enviar a selfie e a assinatura
--    desenhada (pasta assinaturas/<código>/) e confirmar a assinatura.
--  - A confirmação (função assinar_termo) confere o CPF ou a data de nascimento,
--    grava data e hora, IP, aparelho, localização (ou a recusa), o hash SHA-256
--    do texto e fecha o termo: depois de assinado, o texto não muda mais.
-- ══════════════════════════════════════════════════════

create extension if not exists pgcrypto with schema extensions;

alter table public.termos_paciente add column if not exists assinatura_status  text check (assinatura_status in ('pendente', 'assinado'));
alter table public.termos_paciente add column if not exists assinatura_token   uuid unique;
alter table public.termos_paciente add column if not exists assinatura_expira  timestamptz;
alter table public.termos_paciente add column if not exists assinatura         jsonb;
alter table public.termos_paciente add column if not exists hash_texto         text;
alter table public.termos_paciente add column if not exists caminho_assinatura text;
alter table public.termos_paciente add column if not exists caminho_selfie     text;

-- Termo assinado não muda mais (nem o texto, nem as provas da assinatura).
create or replace function public.termo_assinado_imutavel() returns trigger
language plpgsql as $$
begin
  if old.assinatura_status = 'assinado' and (
       new.texto is distinct from old.texto or new.assinatura is distinct from old.assinatura
    or new.hash_texto is distinct from old.hash_texto or new.caminho_assinatura is distinct from old.caminho_assinatura
    or new.caminho_selfie is distinct from old.caminho_selfie or new.assinatura_status is distinct from old.assinatura_status) then
    raise exception 'Termo já assinado eletronicamente: não pode ser alterado.';
  end if;
  return new;
end $$;
drop trigger if exists termo_assinado_imutavel on public.termos_paciente;
create trigger termo_assinado_imutavel before update on public.termos_paciente
  for each row execute function public.termo_assinado_imutavel();

-- O código ainda serve para assinar?
create or replace function public.assinatura_pendente(t text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from termos_paciente where assinatura_token::text = t
                   and assinatura_status = 'pendente' and assinatura_expira > now());
$$;
-- O código é de um termo da minha clínica? (para o computador ver selfie e assinatura)
create or replace function public.assinatura_da_minha_clinica(t text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from termos_paciente where assinatura_token::text = t and clinica_id = public.minha_clinica());
$$;

-- O que a página do paciente mostra: o termo e o mínimo para conferir.
create or replace function public.termo_para_assinar(t text)
returns table (titulo text, procedimento text, texto text, primeiro_nome text, clinica text, medico text, expira timestamptz, pede text)
language sql stable security definer set search_path = public as $$
  select tp.titulo, tp.procedimento, tp.texto, split_part(p.nome, ' ', 1), c.nome, m.nome, tp.assinatura_expira,
         case when coalesce(p.cpf, '') <> '' then 'cpf' else 'nascimento' end
    from termos_paciente tp
    join pacientes p on p.id = tp.paciente_id
    join clinicas c on c.id = tp.clinica_id
    left join membros m on m.id = tp.autor_id
   where tp.assinatura_token::text = t and tp.assinatura_status = 'pendente' and tp.assinatura_expira > now();
$$;

-- Confirma a assinatura. Confere identidade e arquivos, grava as provas e fecha o termo.
create or replace function public.assinar_termo(t text, nome text, documento text, geo jsonb, aparelho jsonb,
                                                caminho_assinatura text, caminho_selfie text)
returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  tp termos_paciente; p pacientes; dig text; ok boolean; hdr json; ip text; prova jsonb; h text; agora timestamptz := now();
begin
  select * into tp from termos_paciente where assinatura_token::text = t for update;
  if not found or tp.assinatura_status <> 'pendente' or tp.assinatura_expira <= agora then
    raise exception 'Link inválido, vencido ou já usado.';
  end if;
  select * into p from pacientes where id = tp.paciente_id;
  if coalesce(trim(nome), '') = '' then raise exception 'Informe o nome completo.'; end if;

  dig := regexp_replace(coalesce(documento, ''), '\D', '', 'g');
  if coalesce(p.cpf, '') <> '' then
    ok := dig = p.cpf;
  else
    ok := p.data_nasc is not null and (dig = to_char(p.data_nasc, 'DDMMYYYY') or dig = to_char(p.data_nasc, 'YYYYMMDD'));
  end if;
  if not ok then raise exception 'Os dados de identificação não conferem com o cadastro.'; end if;

  if caminho_assinatura is null or caminho_assinatura not like 'assinaturas/' || t || '/%'
     or caminho_selfie is null or caminho_selfie not like 'assinaturas/' || t || '/%' then
    raise exception 'Selfie e assinatura são obrigatórias.';
  end if;
  if (select count(*) from storage.objects where bucket_id = 'anamneses' and name in (caminho_assinatura, caminho_selfie)) < 2 then
    raise exception 'Os arquivos da selfie e da assinatura não chegaram. Tente de novo.';
  end if;

  hdr := nullif(current_setting('request.headers', true), '')::json;
  ip := coalesce(hdr ->> 'cf-connecting-ip', split_part(hdr ->> 'x-forwarded-for', ',', 1), hdr ->> 'x-real-ip');
  h := encode(digest(convert_to(tp.texto, 'UTF8'), 'sha256'), 'hex');
  prova := jsonb_build_object(
    'nome', trim(nome),
    'documento', case when coalesce(p.cpf, '') <> '' then 'CPF ***.***.***-' || right(p.cpf, 2) else 'data de nascimento' end,
    'assinado_em', agora,
    'ip', trim(ip),
    'user_agent', hdr ->> 'user-agent',
    'aparelho', coalesce(aparelho, '{}'::jsonb),
    'geo', coalesce(geo, jsonb_build_object('recusada', true)),
    'hash_sha256', h,
    'token', t);

  update termos_paciente set
    assinatura_status = 'assinado', assinatura = prova, hash_texto = h,
    caminho_assinatura = assinar_termo.caminho_assinatura, caminho_selfie = assinar_termo.caminho_selfie,
    assinado_em = agora::date
  where id = tp.id;
  return jsonb_build_object('assinado_em', agora, 'hash', h);
end $$;

revoke all on function public.assinatura_pendente(text) from public;
revoke all on function public.assinatura_da_minha_clinica(text) from public;
revoke all on function public.termo_para_assinar(text) from public;
revoke all on function public.assinar_termo(text, text, text, jsonb, jsonb, text, text) from public;
grant execute on function public.assinatura_pendente(text) to anon, authenticated;
grant execute on function public.assinatura_da_minha_clinica(text) to authenticated;
grant execute on function public.termo_para_assinar(text) to anon, authenticated;
grant execute on function public.assinar_termo(text, text, text, jsonb, jsonb, text, text) to anon, authenticated;

-- ── storage: selfie e assinatura em assinaturas/<código>/ ──
drop policy if exists "assinaturas: paciente envia" on storage.objects;
drop policy if exists "assinaturas: clinica le" on storage.objects;
create policy "assinaturas: paciente envia" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'anamneses' and (storage.foldername(name))[1] = 'assinaturas'
              and public.assinatura_pendente((storage.foldername(name))[2]));
create policy "assinaturas: clinica le" on storage.objects for select to authenticated
  using (bucket_id = 'anamneses' and (storage.foldername(name))[1] = 'assinaturas'
         and public.assinatura_da_minha_clinica((storage.foldername(name))[2]));
