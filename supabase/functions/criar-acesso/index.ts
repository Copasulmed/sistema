// ══════════════════════════════════════════════════════
// Edge Function "criar-acesso"
//
// Cria (ou redefine a senha de) o login de um membro da equipe, a pedido
// de um ADMINISTRADOR da mesma clínica. Roda no Supabase porque criar
// usuário exige a chave de serviço, que não pode ficar no site público.
//
// Entrada (POST, JSON): { membro_id: uuid, senha: string (mín. 8) }
// - membro sem login  → cria o login já confirmado e liga ao cadastro.
// - membro com login  → troca a senha (ex.: esqueceu e não recebe e-mail).
// Quem chama precisa estar logado; o token é conferido aqui.
// ══════════════════════════════════════════════════════
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const resposta = (status: number, corpo: Record<string, unknown>) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return resposta(405, { erro: 'Método não permitido.' });

  const url = Deno.env.get('SUPABASE_URL')!;
  // Projetos com as chaves novas (sb_publishable_…) podem não ter a anon antiga no servidor:
  // usa a chave pública que o próprio site enviou.
  const anon = Deno.env.get('SUPABASE_ANON_KEY') || req.headers.get('apikey') || '';
  const servico = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const token = req.headers.get('Authorization') ?? '';

  // Quem está pedindo?
  const comoUsuario = createClient(url, anon, { global: { headers: { Authorization: token } } });
  const { data: { user } } = await comoUsuario.auth.getUser();
  if (!user) return resposta(401, { erro: 'Faça login novamente.' });

  const adm = createClient(url, servico, { auth: { persistSession: false } });
  const { data: eu } = await adm.from('membros').select('id, clinica_id, admin')
    .eq('user_id', user.id).eq('ativo', true).maybeSingle();
  if (!eu?.admin) return resposta(403, { erro: 'Só o administrador da clínica pode criar acessos.' });

  let corpo: { membro_id?: string; senha?: string };
  try { corpo = await req.json(); } catch { return resposta(400, { erro: 'Pedido inválido.' }); }
  const senha = String(corpo.senha ?? '');
  if (senha.length < 8) return resposta(400, { erro: 'A senha precisa ter pelo menos 8 caracteres.' });

  const { data: m } = await adm.from('membros').select('id, email, nome, clinica_id, user_id')
    .eq('id', corpo.membro_id ?? '').maybeSingle();
  if (!m || m.clinica_id !== eu.clinica_id) return resposta(404, { erro: 'Membro não encontrado nesta clínica.' });

  // Já tem login: só troca a senha.
  if (m.user_id) {
    const { error } = await adm.auth.admin.updateUserById(m.user_id, { password: senha });
    if (error) return resposta(400, { erro: error.message });
    return resposta(200, { ok: true, acao: 'senha', mensagem: `Senha de ${m.nome} redefinida.` });
  }

  // Ainda não tem: cria já confirmado (sem depender de envio de e-mail).
  const email = String(m.email).trim().toLowerCase();
  const criado = await adm.auth.admin.createUser({ email, password: senha, email_confirm: true });
  let userId = criado.data.user?.id ?? null;
  let jaExistia = false;

  if (!userId) {
    // Login com este e-mail já existe (ex.: criado à mão no painel): liga ao
    // cadastro, desde que não esteja ligado a outro membro, e define a senha.
    if (!/already|registered|exists/i.test(criado.error?.message ?? '')) return resposta(400, { erro: criado.error?.message ?? 'Erro ao criar o login.' });
    for (let pagina = 1; pagina <= 20 && !userId; pagina++) {
      const { data } = await adm.auth.admin.listUsers({ page: pagina, perPage: 200 });
      const achado = data?.users.find((u) => (u.email ?? '').toLowerCase() === email);
      if (achado) userId = achado.id;
      if (!data || data.users.length < 200) break;
    }
    if (!userId) return resposta(400, { erro: 'Já existe um login com este e-mail, mas não foi possível localizá-lo.' });
    const { data: outro } = await adm.from('membros').select('id').eq('user_id', userId).maybeSingle();
    if (outro && outro.id !== m.id) return resposta(409, { erro: 'Este login já pertence a outro membro.' });
    await adm.auth.admin.updateUserById(userId, { password: senha, email_confirm: true });
    jaExistia = true;
  }

  const { error: errLiga } = await adm.from('membros').update({ user_id: userId }).eq('id', m.id);
  if (errLiga) return resposta(400, { erro: errLiga.message });
  return resposta(200, { ok: true, acao: 'criado', mensagem: jaExistia ? `O login de ${email} já existia: foi ligado ao cadastro e a senha foi definida.` : `Acesso criado para ${m.nome}.` });
});
