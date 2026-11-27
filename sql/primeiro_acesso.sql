-- ══════════════════════════════════════════════════════
-- Primeiro acesso: cria a clínica e o administrador.
-- Rodar UMA vez, depois do schema.sql, trocando os valores marcados.
--
-- O login do administrador é criado em Authentication > Users > Add user
-- com o MESMO e-mail daqui. No primeiro login o sistema liga os dois.
-- Os demais da equipe o administrador cadastra pelo próprio sistema
-- (Configurações > Equipe).
-- ══════════════════════════════════════════════════════

with c as (
  insert into public.clinicas (nome) values ('NOME DA CLÍNICA')        -- ← trocar
  returning id
)
insert into public.membros (clinica_id, email, nome, papel, admin, especialidade, modelos_laudo)
select id,
       'EMAIL_DO_ADMIN@exemplo.com',                                     -- ← trocar (o mesmo do login)
       'Dr. Nome Sobrenome',                                            -- ← trocar
       'medico', true,
       'Angiologia e Cirurgia Vascular',                                -- ← trocar
       '{venoso_mmii}'                                                  -- laudo por frases do Doppler venoso
from c;
