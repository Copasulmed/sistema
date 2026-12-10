-- ══════════════════════════════════════════════════════
-- 05 — Módulo de Cirurgia Plástica
--
-- Rode inteiro no Supabase > SQL Editor (pode rodar de novo sem problema).
--
-- O módulo só aparece para quem tem o recurso 'cirurgia_plastica' no cadastro
-- (Configurações > Equipe > "Cirurgia plástica"). Ele traz:
--  - ficha estruturada de cirurgia plástica (fichas_plastica)
--  - fotos, exames e desenhos do paciente (midias)
--  - termos de consentimento: modelos da clínica (termos_modelo) e os
--    termos de cada paciente (termos_paciente)
-- Todos os médicos da clínica conseguem LER (para não perder informação do
-- paciente); só quem tem o recurso cria, e só o autor altera o que fez.
-- ══════════════════════════════════════════════════════

alter table public.membros add column if not exists recursos text[] not null default '{}';

create or replace function public.tem_recurso(r text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros where user_id = auth.uid() and ativo and papel = 'medico' and r = any(recursos));
$$;
revoke all on function public.tem_recurso(text) from public;
grant execute on function public.tem_recurso(text) to authenticated;

-- ── ficha estruturada ──
create table if not exists public.fichas_plastica (
  id            uuid primary key default gen_random_uuid(),
  clinica_id    uuid not null default public.minha_clinica() references public.clinicas(id) on delete cascade,
  paciente_id   uuid not null references public.pacientes(id) on delete cascade,
  autor_id      uuid references public.membros(id) on delete set null default public.meu_membro_id(),
  dados         jsonb not null default '{}',
  texto         text,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz
);
create index if not exists fichas_plastica_paciente_idx on public.fichas_plastica (paciente_id, criado_em desc);
alter table public.fichas_plastica enable row level security;

-- ── fotos, exames e desenhos ──
create table if not exists public.midias (
  id           uuid primary key default gen_random_uuid(),
  clinica_id   uuid not null default public.minha_clinica() references public.clinicas(id) on delete cascade,
  paciente_id  uuid not null references public.pacientes(id) on delete cascade,
  autor_id     uuid references public.membros(id) on delete set null default public.meu_membro_id(),
  tipo         text not null check (tipo in ('foto', 'exame', 'desenho')),
  regiao       text,
  momento      text,            -- pre, pos, retorno, outro (fotos)
  titulo       text,            -- nome do exame ou legenda
  resultado    text,            -- resultado/observação do exame
  data         date,
  caminho      text,            -- arquivo no storage (bucket anamneses)
  mime         text,
  criado_em    timestamptz not null default now()
);
create index if not exists midias_paciente_idx on public.midias (paciente_id, tipo, criado_em desc);
alter table public.midias enable row level security;

-- ── termos de consentimento ──
create table if not exists public.termos_modelo (
  id             uuid primary key default gen_random_uuid(),
  clinica_id     uuid not null default public.minha_clinica() references public.clinicas(id) on delete cascade,
  chave          text,          -- ex.: hupe_rinoplastia (modelo de origem)
  titulo         text not null,
  procedimento   text,          -- procedimento sugerido ao usar o modelo
  texto          text not null,
  ativo          boolean not null default true,
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid references public.membros(id) on delete set null default public.meu_membro_id()
);
alter table public.termos_modelo enable row level security;

create table if not exists public.termos_paciente (
  id               uuid primary key default gen_random_uuid(),
  clinica_id       uuid not null default public.minha_clinica() references public.clinicas(id) on delete cascade,
  paciente_id      uuid not null references public.pacientes(id) on delete cascade,
  modelo_id        uuid references public.termos_modelo(id) on delete set null,
  autor_id         uuid references public.membros(id) on delete set null default public.meu_membro_id(),
  titulo           text not null,
  procedimento     text,
  texto            text not null,   -- cópia do texto usado (o modelo pode mudar depois)
  entregue_em      date,
  assinado_em      date,
  caminho_assinado text,            -- foto/PDF do termo assinado
  criado_em        timestamptz not null default now()
);
create index if not exists termos_paciente_idx on public.termos_paciente (paciente_id, criado_em desc);
alter table public.termos_paciente enable row level security;

-- ── regras de acesso ──
do $$
declare t text;
begin
  foreach t in array array['fichas_plastica', 'midias', 'termos_paciente'] loop
    execute format('drop policy if exists "%1$s: medicos leem" on public.%1$s', t);
    execute format('drop policy if exists "%1$s: plastica cria" on public.%1$s', t);
    execute format('drop policy if exists "%1$s: autor altera" on public.%1$s', t);
    execute format('drop policy if exists "%1$s: autor exclui" on public.%1$s', t);
    execute format('create policy "%1$s: medicos leem" on public.%1$s for select to authenticated
                      using (clinica_id = public.minha_clinica() and public.sou_medico())', t);
    execute format('create policy "%1$s: plastica cria" on public.%1$s for insert to authenticated
                      with check (clinica_id = public.minha_clinica() and public.tem_recurso(''cirurgia_plastica'')
                                  and autor_id = public.meu_membro_id()
                                  and exists (select 1 from public.pacientes p where p.id = paciente_id and p.clinica_id = public.minha_clinica()))', t);
    execute format('create policy "%1$s: autor altera" on public.%1$s for update to authenticated
                      using (autor_id = public.meu_membro_id()) with check (autor_id = public.meu_membro_id())', t);
    execute format('create policy "%1$s: autor exclui" on public.%1$s for delete to authenticated
                      using (autor_id = public.meu_membro_id() or (clinica_id = public.minha_clinica() and public.sou_admin()))', t);
  end loop;
end $$;

drop policy if exists "termos_modelo: medicos leem" on public.termos_modelo;
drop policy if exists "termos_modelo: plastica edita" on public.termos_modelo;
create policy "termos_modelo: medicos leem" on public.termos_modelo for select to authenticated
  using (clinica_id = public.minha_clinica() and public.sou_medico());
create policy "termos_modelo: plastica edita" on public.termos_modelo for all to authenticated
  using (clinica_id = public.minha_clinica() and public.tem_recurso('cirurgia_plastica'))
  with check (clinica_id = public.minha_clinica() and public.tem_recurso('cirurgia_plastica'));

-- ── arquivos: exames podem ser PDF; limite de 10 MB por arquivo ──
update storage.buckets
   set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
       file_size_limit = 10485760
 where id = 'anamneses';

-- ── QR code: novo destino "galeria" (fotos da cirurgia plástica) ──
alter table public.envios_foto drop constraint if exists envios_foto_destino_check;
alter table public.envios_foto add constraint envios_foto_destino_check check (destino in ('perfil', 'anamnese', 'galeria'));
drop policy if exists "envios: clinica cria" on public.envios_foto;
create policy "envios: clinica cria" on public.envios_foto for insert to authenticated
  with check (clinica_id = public.minha_clinica() and criado_por = public.meu_membro_id()
              and (destino = 'perfil'
                   or (destino = 'anamnese' and public.sou_medico())
                   or (destino = 'galeria' and public.tem_recurso('cirurgia_plastica'))));
