-- ══════════════════════════════════════════════════════
-- 04 — Fotos pelo celular (QR code) e foto do paciente
--
-- Rode inteiro no Supabase > SQL Editor (pode rodar de novo sem problema).
--
-- Como funciona:
--  - Na ficha, quem está logado gera um "envio": um código aleatório que vale
--    15 minutos, para UM paciente e UM destino ('perfil' = foto do paciente,
--    'anamnese' = imagens da anamnese).
--  - O QR code abre foto.html?t=<código> no celular, SEM login. Com o código
--    válido, o celular só consegue GRAVAR fotos na pasta celular/<código>/.
--    Não lê nada, não lista nada, não vê dado nenhum do sistema.
--  - O computador busca as fotos dessa pasta, guarda no lugar definitivo e
--    apaga a cópia temporária.
-- ══════════════════════════════════════════════════════

-- Foto do paciente (caminho no storage: <clinica>/fotos/<arquivo>.jpg)
alter table public.pacientes add column if not exists foto text;

create table if not exists public.envios_foto (
  token       uuid primary key default gen_random_uuid(),
  clinica_id  uuid not null references public.clinicas(id) on delete cascade,
  paciente_id uuid not null references public.pacientes(id) on delete cascade,
  destino     text not null check (destino in ('perfil', 'anamnese')),
  criado_por  uuid references public.membros(id) on delete set null,
  criado_em   timestamptz not null default now(),
  expira_em   timestamptz not null default now() + interval '15 minutes'
);
alter table public.envios_foto enable row level security;

drop policy if exists "envios: clinica le" on public.envios_foto;
drop policy if exists "envios: clinica cria" on public.envios_foto;
drop policy if exists "envios: clinica apaga" on public.envios_foto;
create policy "envios: clinica le" on public.envios_foto for select to authenticated
  using (clinica_id = public.minha_clinica());
-- Foto do paciente: qualquer membro (a recepção também tira). Anamnese: só médicos.
create policy "envios: clinica cria" on public.envios_foto for insert to authenticated
  with check (clinica_id = public.minha_clinica() and criado_por = public.meu_membro_id()
              and (destino = 'perfil' or public.sou_medico()));
create policy "envios: clinica apaga" on public.envios_foto for delete to authenticated
  using (clinica_id = public.minha_clinica());

-- O código ainda vale? (usado pela regra do storage; roda com permissão própria
-- porque quem envia pelo celular não tem login)
create or replace function public.envio_valido(t text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from envios_foto where token::text = t and expira_em > now());
$$;

-- O código é de um envio da minha clínica? (para o computador ler e apagar)
create or replace function public.envio_da_minha_clinica(t text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from envios_foto where token::text = t and clinica_id = public.minha_clinica());
$$;

-- O que a página do celular precisa mostrar: o destino, o primeiro nome do
-- paciente (para conferir que é a pessoa certa) e até quando vale.
create or replace function public.info_envio(t text) returns table (destino text, primeiro_nome text, expira_em timestamptz)
language sql stable security definer set search_path = public as $$
  select e.destino, split_part(p.nome, ' ', 1), e.expira_em
    from envios_foto e join pacientes p on p.id = e.paciente_id
   where e.token::text = t and e.expira_em > now();
$$;

revoke all on function public.envio_valido(text) from public;
revoke all on function public.envio_da_minha_clinica(text) from public;
revoke all on function public.info_envio(text) from public;
grant execute on function public.envio_valido(text) to anon, authenticated;
grant execute on function public.envio_da_minha_clinica(text) to authenticated;
grant execute on function public.info_envio(text) to anon, authenticated;

-- ── storage (bucket "anamneses", o mesmo das imagens da anamnese) ──
drop policy if exists "celular: envia com codigo" on storage.objects;
drop policy if exists "celular: clinica le" on storage.objects;
drop policy if exists "celular: clinica apaga" on storage.objects;
drop policy if exists "fotos pacientes: equipe le" on storage.objects;
drop policy if exists "fotos pacientes: equipe envia" on storage.objects;
drop policy if exists "fotos pacientes: equipe apaga" on storage.objects;

-- Celular: só grava em celular/<código>/ enquanto o código vale.
create policy "celular: envia com codigo" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'anamneses' and (storage.foldername(name))[1] = 'celular'
              and public.envio_valido((storage.foldername(name))[2]));
-- Computador: lê e apaga as fotos que chegaram para a própria clínica.
create policy "celular: clinica le" on storage.objects for select to authenticated
  using (bucket_id = 'anamneses' and (storage.foldername(name))[1] = 'celular'
         and public.envio_da_minha_clinica((storage.foldername(name))[2]));
create policy "celular: clinica apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'anamneses' and (storage.foldername(name))[1] = 'celular'
         and public.envio_da_minha_clinica((storage.foldername(name))[2]));

-- Foto do paciente: toda a equipe vê (identificação), envia e troca.
create policy "fotos pacientes: equipe le" on storage.objects for select to authenticated
  using (bucket_id = 'anamneses' and (storage.foldername(name))[1] = public.minha_clinica()::text
         and (storage.foldername(name))[2] = 'fotos');
create policy "fotos pacientes: equipe envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'anamneses' and (storage.foldername(name))[1] = public.minha_clinica()::text
              and (storage.foldername(name))[2] = 'fotos');
create policy "fotos pacientes: equipe apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'anamneses' and (storage.foldername(name))[1] = public.minha_clinica()::text
         and (storage.foldername(name))[2] = 'fotos');

-- Limpeza: apaga códigos vencidos há mais de 1 dia (roda a cada vez que alguém gera um novo).
create or replace function public.limpar_envios() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from envios_foto where expira_em < now() - interval '1 day';
  return new;
end $$;
drop trigger if exists envios_limpeza on public.envios_foto;
create trigger envios_limpeza after insert on public.envios_foto
  for each statement execute function public.limpar_envios();
