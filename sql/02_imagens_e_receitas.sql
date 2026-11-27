-- ══════════════════════════════════════════════════════
-- Atualização 02: imagens na anamnese + receituário.
-- Rodar UMA vez no SQL Editor de um banco que já tem o schema.sql.
-- (Instalação nova: o schema.sql já inclui isto.)
-- ══════════════════════════════════════════════════════

-- Cidade da clínica (linha "Cidade, data" da receita).
alter table public.clinicas add column if not exists cidade text;

-- Imagens da anamnese: lista de { caminho, legenda } no Storage.
alter table public.anamneses add column if not exists imagens jsonb not null default '[]';

-- ── Receitas (só médicos) ──
create table if not exists public.receitas (
  id            uuid primary key default gen_random_uuid(),
  clinica_id    uuid not null default public.minha_clinica() references public.clinicas(id) on delete cascade,
  paciente_id   uuid not null references public.pacientes(id) on delete cascade,
  medico_id     uuid references public.membros(id) on delete set null default public.meu_membro_id(),
  data          date not null default current_date,
  tipo          text not null default 'simples' check (tipo in ('simples','controle_especial')),
  itens         jsonb not null default '[]',   -- [{ medicamento, quantidade, uso, posologia }]
  orientacoes   text,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz
);
create index if not exists receitas_paciente_idx on public.receitas (paciente_id, data desc);

alter table public.receitas enable row level security;
drop policy if exists "receitas: medicos leem" on public.receitas;
drop policy if exists "receitas: medico cria" on public.receitas;
drop policy if exists "receitas: autor altera" on public.receitas;
drop policy if exists "receitas: autor ou admin exclui" on public.receitas;
create policy "receitas: medicos leem" on public.receitas for select to authenticated
  using (clinica_id = public.minha_clinica() and public.sou_medico());
create policy "receitas: medico cria" on public.receitas for insert to authenticated
  with check (clinica_id = public.minha_clinica() and public.sou_medico() and medico_id = public.meu_membro_id()
              and exists (select 1 from public.pacientes p where p.id = paciente_id and p.clinica_id = public.minha_clinica()));
create policy "receitas: autor altera" on public.receitas for update to authenticated
  using (medico_id = public.meu_membro_id()) with check (medico_id = public.meu_membro_id());
create policy "receitas: autor ou admin exclui" on public.receitas for delete to authenticated
  using (clinica_id = public.minha_clinica() and (medico_id = public.meu_membro_id() or public.sou_admin()));

-- ── Storage das imagens da anamnese ──
-- Bucket PRIVADO: as imagens só abrem por link temporário gerado para
-- médicos da clínica. Caminho: <clinica_id>/<paciente_id>/<arquivo>.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('anamneses', 'anamneses', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "anamneses arquivos: medicos leem" on storage.objects;
drop policy if exists "anamneses arquivos: medicos enviam" on storage.objects;
drop policy if exists "anamneses arquivos: medicos apagam" on storage.objects;
create policy "anamneses arquivos: medicos leem" on storage.objects for select to authenticated
  using (bucket_id = 'anamneses' and (storage.foldername(name))[1] = public.minha_clinica()::text and public.sou_medico());
create policy "anamneses arquivos: medicos enviam" on storage.objects for insert to authenticated
  with check (bucket_id = 'anamneses' and (storage.foldername(name))[1] = public.minha_clinica()::text and public.sou_medico());
create policy "anamneses arquivos: medicos apagam" on storage.objects for delete to authenticated
  using (bucket_id = 'anamneses' and (storage.foldername(name))[1] = public.minha_clinica()::text and public.sou_medico());
