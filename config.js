// Dados do projeto Supabase deste sistema (Supabase > Project Settings > API).
// A "anon key" é pública por natureza: quem protege os dados são as regras
// de acesso (RLS) do schema.sql, que só deixam cada usuário ver os próprios dados.
//
// Deixe em branco para o MODO DEMONSTRAÇÃO: sem login, e os dados ficam
// só neste navegador (bom para testar; não use com pacientes de verdade).
const CONFIG = {
  SUPABASE_URL: 'https://rniastevmjmlaenobsaf.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_85qPLokgtBG3ZONgyCnpjw_AqDMNpVd',
  // Nome da Edge Function que cria o acesso dos membros da equipe
  // (código em supabase/functions/criar-acesso). No Supabase ela ficou
  // publicada como "quick-action".
  FUNCAO_ACESSO: 'quick-action',
};
