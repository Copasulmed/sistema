-- ══════════════════════════════════════════════════════
-- Atualização 03: frases do laudo editáveis por médico.
-- Rodar UMA vez no SQL Editor (depois do schema.sql e da 02).
--
-- Cada médico pode ter a própria versão de um modelo (ex.: venoso_mmii).
-- Sem versão própria, o sistema usa o modelo original (js/frases.js).
-- ══════════════════════════════════════════════════════

create table if not exists public.modelos_laudo (
  id            uuid primary key default gen_random_uuid(),
  clinica_id    uuid not null default public.minha_clinica() references public.clinicas(id) on delete cascade,
  medico_id     uuid not null default public.meu_membro_id() references public.membros(id) on delete cascade,
  chave         text not null,            -- ex.: venoso_mmii
  secoes        jsonb not null,           -- seções e frases (mesmo formato de js/frases.js)
  atualizado_em timestamptz not null default now(),
  unique (medico_id, chave)
);

alter table public.modelos_laudo enable row level security;
drop policy if exists "modelos: o proprio medico" on public.modelos_laudo;
create policy "modelos: o proprio medico" on public.modelos_laudo for all to authenticated
  using (medico_id = public.meu_membro_id())
  with check (medico_id = public.meu_membro_id() and clinica_id = public.minha_clinica() and public.sou_medico());
