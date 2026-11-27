-- ══════════════════════════════════════════════════════
-- Sistema da clínica — banco de dados (Supabase)
-- Rodar no SQL Editor: New query > colar este arquivo > Run.
-- Depois rodar, nesta ordem: sql/02_imagens_e_receitas.sql e sql/primeiro_acesso.sql.
--
-- Modelo: uma CLÍNICA com sua EQUIPE (médicos de várias especialidades e
-- secretárias). Pacientes e agenda são da clínica toda. Anamnese, resumo
-- clínico e laudos só os médicos veem. As regras de acesso (RLS) no fim
-- do arquivo garantem isso no banco, não só na tela.
--
-- ATENÇÃO: o bloco abaixo apaga as tabelas da versão anterior (sem dados reais).
-- ══════════════════════════════════════════════════════

drop table if exists public.receitas, public.laudos, public.anamneses, public.paciente_clinico, public.agendamentos,
                     public.pacientes, public.perfil, public.membros, public.clinicas cascade;
drop function if exists public.minha_clinica(), public.meu_membro_id(), public.sou_medico(), public.sou_admin(),
                        public.vincular_membro(), public.atualizar_meu_perfil(text, text, text, text, text) cascade;

-- ── Clínica: nome e configuração da impressão ──
create table public.clinicas (
  id               uuid primary key default gen_random_uuid(),
  nome             text not null,
  titulo_laudo     text,
  rodape           text,
  logo             text,      -- imagem (data URL)
  papel_timbrado   text,      -- folha A4 inteira (data URL)
  margem_topo_mm   int,
  margem_rodape_mm int,
  criado_em        timestamptz not null default now()
);

-- ── Equipe. O login (auth.users) é ligado pelo e-mail no primeiro acesso. ──
create table public.membros (
  id             uuid primary key default gen_random_uuid(),
  clinica_id     uuid not null references public.clinicas(id) on delete cascade,
  user_id        uuid unique references auth.users(id) on delete set null,
  email          text not null,
  nome           text not null,
  papel          text not null check (papel in ('medico','secretaria')),
  admin          boolean not null default false,
  especialidade  text,
  crm            text,
  assinatura     text,                         -- imagem (data URL)
  modelos_laudo  text[] not null default '{}', -- ex.: {venoso_mmii}
  cor            text,                         -- cor na agenda
  ativo          boolean not null default true,
  criado_em      timestamptz not null default now(),
  unique (clinica_id, email)
);

-- ── Funções usadas pelas regras de acesso (rodam como dono, sem recursão de RLS) ──
create function public.minha_clinica() returns uuid
  language sql stable security definer set search_path = public as $$
  select clinica_id from membros where user_id = auth.uid() and ativo limit 1 $$;
create function public.meu_membro_id() returns uuid
  language sql stable security definer set search_path = public as $$
  select id from membros where user_id = auth.uid() and ativo limit 1 $$;
create function public.sou_medico() returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros where user_id = auth.uid() and ativo and papel = 'medico') $$;
create function public.sou_admin() returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros where user_id = auth.uid() and ativo and admin) $$;

-- Primeiro acesso: liga o login ao cadastro da equipe com o mesmo e-mail.
create function public.vincular_membro() returns void
  language sql security definer set search_path = public as $$
  update membros set user_id = auth.uid()
   where user_id is null and auth.uid() is not null
     and lower(email) = lower(auth.jwt() ->> 'email') $$;

-- Cada um edita os próprios dados de assinatura — sem poder mudar papel/admin.
create function public.atualizar_meu_perfil(p_nome text, p_crm text, p_especialidade text, p_assinatura text, p_cor text) returns void
  language sql security definer set search_path = public as $$
  update membros set nome = coalesce(nullif(p_nome, ''), nome), crm = p_crm, especialidade = p_especialidade,
                     assinatura = p_assinatura, cor = p_cor
   where user_id = auth.uid() $$;

-- ── Pacientes (da clínica toda) ──
create table public.pacientes (
  id                  uuid primary key default gen_random_uuid(),
  clinica_id          uuid not null default public.minha_clinica() references public.clinicas(id) on delete cascade,
  nome                text not null,
  sexo                text,
  data_nasc           date,
  cpf                 text,
  profissao           text,
  telefone            text,
  whatsapp            text,
  email               text,
  cep                 text,
  endereco            text,
  numero              text,
  complemento         text,
  bairro              text,
  cidade              text,
  uf                  text,
  emergencia_nome     text,
  emergencia_tel      text,
  convenio            text,
  plano               text,
  carteirinha         text,
  carteirinha_validade date,
  medico_solicitante  text,
  observacoes         text,
  criado_em           timestamptz not null default now(),
  atualizado_em       timestamptz
);
create unique index pacientes_cpf_unico on public.pacientes (clinica_id, cpf) where cpf is not null;
create index pacientes_nome_idx on public.pacientes (clinica_id, nome);

-- Resumo clínico (só médicos): fica no topo da ficha.
create table public.paciente_clinico (
  paciente_id    uuid primary key references public.pacientes(id) on delete cascade,
  clinica_id     uuid not null default public.minha_clinica() references public.clinicas(id) on delete cascade,
  alergias       text,
  medicamentos   text,
  comorbidades   text,
  cirurgias      text,
  atualizado_por uuid references public.membros(id) on delete set null default public.meu_membro_id(),
  atualizado_em  timestamptz not null default now()
);

-- Anamnese em texto livre (só médicos). Um registro datado por vez, com autor.
create table public.anamneses (
  id            uuid primary key default gen_random_uuid(),
  clinica_id    uuid not null default public.minha_clinica() references public.clinicas(id) on delete cascade,
  paciente_id   uuid not null references public.pacientes(id) on delete cascade,
  autor_id      uuid references public.membros(id) on delete set null default public.meu_membro_id(),
  texto         text not null,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz
);
create index anamneses_paciente_idx on public.anamneses (paciente_id, criado_em desc);

-- Agenda (da clínica toda).
create table public.agendamentos (
  id            uuid primary key default gen_random_uuid(),
  clinica_id    uuid not null default public.minha_clinica() references public.clinicas(id) on delete cascade,
  paciente_id   uuid not null references public.pacientes(id) on delete cascade,
  medico_id     uuid not null references public.membros(id) on delete cascade,
  inicio        timestamptz not null,
  duracao_min   int not null default 30 check (duracao_min between 5 and 600),
  tipo          text,
  observacao    text,
  criado_por    uuid references public.membros(id) on delete set null default public.meu_membro_id(),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz
);
create index agendamentos_inicio_idx on public.agendamentos (clinica_id, inicio);
create index agendamentos_paciente_idx on public.agendamentos (paciente_id, inicio desc);

-- Laudos (só médicos).
create table public.laudos (
  id            uuid primary key default gen_random_uuid(),
  clinica_id    uuid not null default public.minha_clinica() references public.clinicas(id) on delete cascade,
  paciente_id   uuid references public.pacientes(id) on delete set null,
  medico_id     uuid references public.membros(id) on delete set null default public.meu_membro_id(),
  modelo        text not null default 'venoso_mmii',
  paciente_nome text not null,
  data_exame    date,
  idade         text,
  convenio      text,
  lado          text,
  estado        jsonb,
  unidades      jsonb,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz
);
create index laudos_paciente_idx on public.laudos (paciente_id);
create index laudos_data_idx on public.laudos (clinica_id, data_exame desc);

-- ══════════════ Regras de acesso ══════════════
alter table public.clinicas         enable row level security;
alter table public.membros          enable row level security;
alter table public.pacientes        enable row level security;
alter table public.paciente_clinico enable row level security;
alter table public.anamneses        enable row level security;
alter table public.agendamentos     enable row level security;
alter table public.laudos           enable row level security;

-- Clínica: a equipe lê; só admin altera.
create policy "clinica: equipe le"    on public.clinicas for select to authenticated using (id = public.minha_clinica());
create policy "clinica: admin altera" on public.clinicas for update to authenticated
  using (id = public.minha_clinica() and public.sou_admin()) with check (id = public.minha_clinica());

-- Equipe: todos leem a própria clínica (para a agenda); só admin cadastra/altera.
create policy "membros: equipe le" on public.membros for select to authenticated
  using (clinica_id = public.minha_clinica() or user_id = auth.uid());
create policy "membros: admin cria" on public.membros for insert to authenticated
  with check (clinica_id = public.minha_clinica() and public.sou_admin());
create policy "membros: admin altera" on public.membros for update to authenticated
  using (clinica_id = public.minha_clinica() and public.sou_admin()) with check (clinica_id = public.minha_clinica());

-- Pacientes e agenda: equipe toda. Excluir paciente: só admin.
create policy "pacientes: equipe le"    on public.pacientes for select to authenticated using (clinica_id = public.minha_clinica());
create policy "pacientes: equipe cria"  on public.pacientes for insert to authenticated with check (clinica_id = public.minha_clinica());
create policy "pacientes: equipe altera" on public.pacientes for update to authenticated
  using (clinica_id = public.minha_clinica()) with check (clinica_id = public.minha_clinica());
create policy "pacientes: admin exclui" on public.pacientes for delete to authenticated
  using (clinica_id = public.minha_clinica() and public.sou_admin());

create policy "agenda: equipe" on public.agendamentos for all to authenticated
  using (clinica_id = public.minha_clinica())
  with check (clinica_id = public.minha_clinica()
              and exists (select 1 from public.pacientes p where p.id = paciente_id and p.clinica_id = public.minha_clinica())
              and exists (select 1 from public.membros m where m.id = medico_id and m.clinica_id = public.minha_clinica()));

-- Clínico: só médicos.
create policy "clinico: medicos" on public.paciente_clinico for all to authenticated
  using (clinica_id = public.minha_clinica() and public.sou_medico())
  with check (clinica_id = public.minha_clinica() and public.sou_medico()
              and exists (select 1 from public.pacientes p where p.id = paciente_id and p.clinica_id = public.minha_clinica()));

create policy "anamneses: medicos leem" on public.anamneses for select to authenticated
  using (clinica_id = public.minha_clinica() and public.sou_medico());
create policy "anamneses: medico escreve" on public.anamneses for insert to authenticated
  with check (clinica_id = public.minha_clinica() and public.sou_medico() and autor_id = public.meu_membro_id()
              and exists (select 1 from public.pacientes p where p.id = paciente_id and p.clinica_id = public.minha_clinica()));
create policy "anamneses: autor altera" on public.anamneses for update to authenticated
  using (autor_id = public.meu_membro_id()) with check (autor_id = public.meu_membro_id());
create policy "anamneses: autor exclui" on public.anamneses for delete to authenticated
  using (autor_id = public.meu_membro_id());

create policy "laudos: medicos leem" on public.laudos for select to authenticated
  using (clinica_id = public.minha_clinica() and public.sou_medico());
create policy "laudos: medico cria" on public.laudos for insert to authenticated
  with check (clinica_id = public.minha_clinica() and public.sou_medico() and medico_id = public.meu_membro_id()
              and (paciente_id is null or exists (select 1 from public.pacientes p where p.id = paciente_id and p.clinica_id = public.minha_clinica())));
create policy "laudos: autor altera" on public.laudos for update to authenticated
  using (medico_id = public.meu_membro_id()) with check (medico_id = public.meu_membro_id());
create policy "laudos: autor ou admin exclui" on public.laudos for delete to authenticated
  using (clinica_id = public.minha_clinica() and (medico_id = public.meu_membro_id() or public.sou_admin()));

-- As funções só para quem está logado.
revoke execute on function public.minha_clinica(), public.meu_membro_id(), public.sou_medico(), public.sou_admin(),
  public.vincular_membro(), public.atualizar_meu_perfil(text, text, text, text, text) from public, anon;
grant execute on function public.minha_clinica(), public.meu_membro_id(), public.sou_medico(), public.sou_admin(),
  public.vincular_membro(), public.atualizar_meu_perfil(text, text, text, text, text) to authenticated;
