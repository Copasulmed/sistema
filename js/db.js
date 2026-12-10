// ══════════════════════════════════════════════════════
// DADOS — mesma interface para os dois modos:
//  - online: Supabase (login + banco, tabelas do schema.sql)
//  - demonstração: localStorage do navegador, com uma clínica de exemplo
// Quem pode ver o quê é decidido no banco (RLS); a tela só esconde o que
// não faz sentido para o papel. Todas as funções lançam Error em falha.
// ══════════════════════════════════════════════════════
const DB = (() => {
  // "?demo=1" no endereço força o modo demonstração (para testar sem tocar no banco).
  const online = !!(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY) && !new URLSearchParams(location.search).has('demo');
  const sb = online ? supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY) : null;

  const agora = () => new Date().toISOString();
  const soDig = s => (s||'').replace(/\D/g,'');
  const escLike = s => s.replace(/[%_\\]/g, '\\$&');
  const r = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  const normal = s => (s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();

  // ── modo demonstração ──
  const PFX = 'clinica-demo:';
  const ler = t => JSON.parse(localStorage.getItem(PFX + t) || '[]');
  const gravar = (t, v) => localStorage.setItem(PFX + t, JSON.stringify(v));
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + '-' + Math.random().toString(16).slice(2));
  function lSalvar(t, obj){
    const lista = ler(t);
    if (obj.id && lista.some(x => x.id === obj.id)) {
      const i = lista.findIndex(x => x.id === obj.id);
      lista[i] = { ...lista[i], ...obj, atualizado_em: agora() };
      gravar(t, lista); return lista[i];
    }
    const novo = { ...obj, id: obj.id || uuid(), clinica_id: 'demo', criado_em: agora() };
    lista.push(novo); gravar(t, lista); return novo;
  }
  const lExcluir = (t, id) => gravar(t, ler(t).filter(x => x.id !== id));
  if (!online && !localStorage.getItem(PFX + 'membros')) {
    gravar('clinicas', [{ id:'demo', nome:'Clínica Demonstração' }]);
    gravar('membros', [
      { id:'demo-med', clinica_id:'demo', email:'medico@demo', nome:'Dr. Demonstração', papel:'medico', admin:true,
        especialidade:'Angiologia e Cirurgia Vascular', crm:'00000-UF', modelos_laudo:['venoso_mmii'], recursos:['cirurgia_plastica'], cor:'#1f6b45', ativo:true },
      { id:'demo-med2', clinica_id:'demo', email:'cardio@demo', nome:'Dra. Exemplo', papel:'medico', admin:false,
        especialidade:'Cardiologia', crm:'11111-UF', modelos_laudo:[], cor:'#7a3fb0', ativo:true },
      { id:'demo-sec', clinica_id:'demo', email:'recepcao@demo', nome:'Recepção', papel:'secretaria', admin:false, modelos_laudo:[], ativo:true },
    ]);
  }
  const DEMO_EU = 'demo-med';

  // ── login ──
  const auth = {
    async sessao(){ return online ? r(await sb.auth.getSession()).session : { demo: true }; },
    async entrar(email, senha){ r(await sb.auth.signInWithPassword({ email, password: senha })); },
    async sair(){ if (online) await sb.auth.signOut(); },
    async esqueciSenha(email){ r(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })); },
    async novaSenha(senha){ r(await sb.auth.updateUser({ password: senha })); },
    aoMudar(fn){ if (online) sb.auth.onAuthStateChange((ev, s) => fn(ev, s)); },
  };

  // ── eu, clínica e equipe ──
  const equipe = {
    // Membro logado (com a clínica). null = login sem cadastro na equipe.
    async eu(){
      if (!online) return { ...ler('membros').find(m => m.id === DEMO_EU), clinica: ler('clinicas')[0] };
      r(await sb.rpc('vincular_membro'));
      const { data: { user } } = await sb.auth.getUser();
      const m = r(await sb.from('membros').select('*, clinica:clinicas(*)').eq('user_id', user.id).eq('ativo', true).maybeSingle());
      return m;
    },
    async listar(){
      if (!online) return ler('membros').sort((a,b) => a.nome.localeCompare(b.nome, 'pt-BR'));
      return r(await sb.from('membros').select('id,email,nome,papel,admin,especialidade,crm,assinatura,modelos_laudo,cor,ativo,user_id').order('nome'));
    },
    // Admin: cadastrar/alterar membro.
    async salvar(m){
      const campos = { email: m.email.trim().toLowerCase(), nome: m.nome.trim(), papel: m.papel, admin: !!m.admin,
                       especialidade: m.especialidade || null, crm: m.crm || null, modelos_laudo: m.modelos_laudo || [], recursos: m.recursos || [],
                       cor: m.cor || null, ativo: m.ativo !== false };
      if (!online) return lSalvar('membros', m.id ? { id: m.id, ...campos } : campos);
      if (m.id) return r(await sb.from('membros').update(campos).eq('id', m.id).select('*').single());
      const eu = await equipe.eu();
      return r(await sb.from('membros').insert({ ...campos, clinica_id: eu.clinica_id }).select('*').single());
    },
    // Administrador: cria o login do membro (ou redefine a senha) pela Edge
    // Function "criar-acesso" (supabase/functions/criar-acesso).
    async criarAcesso(membroId, senha){
      if (!online) { lSalvar('membros', { id: membroId, user_id: 'demo-' + membroId }); return { ok: true, mensagem: 'Acesso criado (demonstração).' }; }
      const { data, error } = await sb.functions.invoke(CONFIG.FUNCAO_ACESSO || 'criar-acesso', { body: { membro_id: membroId, senha } });
      if (error) {
        let msg = error.message;
        try { const j = await error.context.json(); if (j?.erro) msg = j.erro; } catch {}
        if (/Failed to send|Failed to fetch|not found|404/i.test(msg)) msg = `A função "${CONFIG.FUNCAO_ACESSO || 'criar-acesso'}" não foi encontrada no Supabase.`;
        throw new Error(msg);
      }
      return data;
    },
    // Cada um: os próprios dados de assinatura.
    async salvarMeu(p){
      if (!online) return lSalvar('membros', { id: DEMO_EU, nome: p.nome, crm: p.crm, especialidade: p.especialidade, assinatura: p.assinatura, cor: p.cor });
      r(await sb.rpc('atualizar_meu_perfil', { p_nome: p.nome, p_crm: p.crm || null, p_especialidade: p.especialidade || null,
                                               p_assinatura: p.assinatura || null, p_cor: p.cor || null }));
    },
    async salvarClinica(c){
      const campos = { nome: c.nome, cidade: c.cidade || null, titulo_laudo: c.titulo_laudo || null, rodape: c.rodape || null, logo: c.logo || null,
                       papel_timbrado: c.papel_timbrado || null, margem_topo_mm: c.margem_topo_mm ?? null, margem_rodape_mm: c.margem_rodape_mm ?? null };
      if (!online) { const l = ler('clinicas'); l[0] = { ...l[0], ...campos }; gravar('clinicas', l); return l[0]; }
      return r(await sb.from('clinicas').update(campos).eq('id', c.id).select('*').single());
    },
  };

  // ── pacientes ──
  const CAMPOS_PAC = ['nome','sexo','data_nasc','cpf','profissao','telefone','whatsapp','email','cep','endereco','numero','complemento',
                      'bairro','cidade','uf','emergencia_nome','emergencia_tel','convenio','plano','carteirinha','carteirinha_validade',
                      'medico_solicitante','observacoes'];
  const pacientes = {
    async listar(q = '', limite = 50){
      q = q.trim();
      const porCpf = /^[\d.\-\s]+$/.test(q) && soDig(q).length >= 3;
      if (!online) {
        return ler('pacientes')
          .filter(p => !q || (porCpf ? (p.cpf||'').startsWith(soDig(q)) : normal(p.nome).includes(normal(q))))
          .sort((a,b) => a.nome.localeCompare(b.nome, 'pt-BR')).slice(0, limite);
      }
      let qy = sb.from('pacientes').select('id,nome,cpf,data_nasc,telefone,whatsapp,convenio,foto').order('nome').limit(limite);
      if (q) qy = porCpf ? qy.like('cpf', soDig(q) + '%') : qy.ilike('nome', '%' + escLike(q) + '%');
      return r(await qy);
    },
    async obter(id){
      if (!online) return ler('pacientes').find(p => p.id === id) || null;
      return r(await sb.from('pacientes').select('*').eq('id', id).maybeSingle());
    },
    async porCpf(cpf){
      cpf = soDig(cpf); if (!cpf) return null;
      if (!online) return ler('pacientes').find(p => p.cpf === cpf) || null;
      return r(await sb.from('pacientes').select('id,nome').eq('cpf', cpf).limit(1)).at(0) || null;
    },
    async salvar(p){
      const campos = {};
      CAMPOS_PAC.forEach(c => { if (c in p) { const v = typeof p[c] === 'string' ? p[c].trim() : p[c]; campos[c] = v === '' ? null : v; } });
      if ('cpf' in campos) campos.cpf = soDig(campos.cpf) || null;
      if (!online) return lSalvar('pacientes', p.id ? { id: p.id, ...campos } : campos);
      if (p.id) return r(await sb.from('pacientes').update({ ...campos, atualizado_em: agora() }).eq('id', p.id).select('*').single());
      return r(await sb.from('pacientes').insert(campos).select('*').single());
    },
    async excluir(id){
      if (!online) { lExcluir('pacientes', id); ['agendamentos','anamneses'].forEach(t => gravar(t, ler(t).filter(x => x.paciente_id !== id))); return; }
      r(await sb.from('pacientes').delete().eq('id', id));
    },
  };

  // ── resumo clínico (só médicos) ──
  const clinico = {
    async obter(pacienteId){
      if (!online) return ler('clinico').find(c => c.paciente_id === pacienteId) || null;
      return r(await sb.from('paciente_clinico').select('*').eq('paciente_id', pacienteId).maybeSingle());
    },
    async salvar(c){
      const campos = { paciente_id: c.paciente_id, alergias: c.alergias || null, medicamentos: c.medicamentos || null,
                       comorbidades: c.comorbidades || null, cirurgias: c.cirurgias || null };
      if (!online) {
        const l = ler('clinico').filter(x => x.paciente_id !== c.paciente_id);
        const novo = { ...campos, atualizado_por: DEMO_EU, atualizado_em: agora() };
        l.push(novo); gravar('clinico', l); return novo;
      }
      return r(await sb.from('paciente_clinico').upsert({ ...campos, atualizado_em: agora(), atualizado_por: c.atualizado_por }).select('*').single());
    },
  };

  // ── anamneses (só médicos) ──
  const anamneses = {
    async listar(pacienteId){
      if (!online) return ler('anamneses').filter(a => a.paciente_id === pacienteId).sort((a,b) => b.criado_em.localeCompare(a.criado_em));
      return r(await sb.from('anamneses').select('*').eq('paciente_id', pacienteId).order('criado_em', { ascending: false }));
    },
    async salvar(a){
      const imagens = a.imagens || [];
      if (!online) return lSalvar('anamneses', a.id ? { id: a.id, texto: a.texto, imagens } : { paciente_id: a.paciente_id, texto: a.texto, imagens, autor_id: DEMO_EU });
      if (a.id) return r(await sb.from('anamneses').update({ texto: a.texto, imagens, atualizado_em: agora() }).eq('id', a.id).select('*').single());
      return r(await sb.from('anamneses').insert({ paciente_id: a.paciente_id, texto: a.texto, imagens }).select('*').single());
    },
    async excluir(id){ if (!online) return lExcluir('anamneses', id); r(await sb.from('anamneses').delete().eq('id', id)); },
  };

  // ── agenda ──
  const agenda = {
    // Agendamentos com início em [de, ate), com nome/telefone do paciente.
    async listar(deISO, ateISO, medicoId = null){
      if (!online) {
        const ps = ler('pacientes');
        return ler('agendamentos').filter(a => a.inicio >= deISO && a.inicio < ateISO && (!medicoId || a.medico_id === medicoId))
          .map(a => ({ ...a, paciente: ps.find(p => p.id === a.paciente_id) || null }))
          .sort((a,b) => a.inicio.localeCompare(b.inicio));
      }
      let qy = sb.from('agendamentos').select('*, paciente:pacientes(id,nome,telefone,whatsapp,data_nasc,foto)')
        .gte('inicio', deISO).lt('inicio', ateISO).order('inicio');
      if (medicoId) qy = qy.eq('medico_id', medicoId);
      return r(await qy);
    },
    async doPaciente(pacienteId){
      if (!online) return ler('agendamentos').filter(a => a.paciente_id === pacienteId).sort((a,b) => b.inicio.localeCompare(a.inicio));
      return r(await sb.from('agendamentos').select('*').eq('paciente_id', pacienteId).order('inicio', { ascending: false }));
    },
    async salvar(a){
      const campos = { paciente_id: a.paciente_id, medico_id: a.medico_id, inicio: a.inicio, duracao_min: a.duracao_min,
                       tipo: a.tipo || null, observacao: a.observacao || null };
      if (!online) return lSalvar('agendamentos', a.id ? { id: a.id, ...campos } : { ...campos, criado_por: DEMO_EU });
      if (a.id) return r(await sb.from('agendamentos').update({ ...campos, atualizado_em: agora() }).eq('id', a.id).select('*').single());
      return r(await sb.from('agendamentos').insert(campos).select('*').single());
    },
    async excluir(id){ if (!online) return lExcluir('agendamentos', id); r(await sb.from('agendamentos').delete().eq('id', id)); },
  };

  // ── arquivos (imagens da anamnese, bucket privado) ──
  const BUCKET = 'anamneses';
  const urlCache = {};
  const arquivos = {
    // Envia um Blob e devolve o caminho guardado na anamnese.
    // Outros tipos (PDF de exame, PNG de desenho): pasta e extensão pelo tipo do arquivo.
    async enviar(blob, clinicaId, pacienteId, pasta = ''){
      const mime = blob.type || 'image/jpeg';
      const ext = mime === 'application/pdf' ? 'pdf' : mime === 'image/png' ? 'png' : 'jpg';
      const caminho = `${clinicaId}/${pacienteId}/${pasta ? pasta + '/' : ''}${uuid()}.${ext}`;
      if (!online) {
        const dataUrl = await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(blob); });
        localStorage.setItem(PFX + 'arq:' + caminho, dataUrl);
        return caminho;
      }
      r(await sb.storage.from(BUCKET).upload(caminho, blob, { contentType: mime, upsert: false }));
      return caminho;
    },
    // Link temporário (1 h) para mostrar a imagem.
    async url(caminho){
      if (!online) return localStorage.getItem(PFX + 'arq:' + caminho) || '';
      const c = urlCache[caminho];
      if (c && c.ate > Date.now()) return c.url;
      const { signedUrl } = r(await sb.storage.from(BUCKET).createSignedUrl(caminho, 3600));
      urlCache[caminho] = { url: signedUrl, ate: Date.now() + 50 * 60000 };
      return signedUrl;
    },
    // Vários links de uma vez (fotos dos pacientes nas listas): um pedido só.
    async urls(caminhos){
      const res = {}, faltam = [];
      caminhos.forEach(c => {
        if (!online) { res[c] = localStorage.getItem(PFX + 'arq:' + c) || ''; return; }
        const x = urlCache[c];
        if (x && x.ate > Date.now()) res[c] = x.url; else faltam.push(c);
      });
      if (faltam.length) {
        const l = r(await sb.storage.from(BUCKET).createSignedUrls(faltam, 3600));
        l.forEach(o => { if (o.signedUrl) { res[o.path] = o.signedUrl; urlCache[o.path] = { url: o.signedUrl, ate: Date.now() + 50 * 60000 }; } });
      }
      return res;
    },
    async excluir(caminhos){
      if (!caminhos.length) return;
      if (!online) { caminhos.forEach(c => localStorage.removeItem(PFX + 'arq:' + c)); return; }
      r(await sb.storage.from(BUCKET).remove(caminhos));
    },
  };

  // ── receitas (só médicos) ──
  // ── fotos pelo celular (QR code) ──
  // O computador gera um código de 15 min para um paciente e um destino
  // ('perfil' ou 'anamnese'); o celular abre foto.html?t=<código>, sem login,
  // e grava em celular/<código>/. O computador busca, guarda e apaga.
  const dataUrlParaBlob = d => fetch(d).then(x => x.blob());
  const celular = {
    async criar(pacienteId, destino, clinicaId, membroId){
      if (!online) {
        const token = uuid();
        gravar('envios', [...ler('envios'), { token, paciente_id: pacienteId, destino, expira_em: new Date(Date.now() + 15 * 60000).toISOString() }]);
        return token;
      }
      return r(await sb.from('envios_foto').insert({ clinica_id: clinicaId, paciente_id: pacienteId, destino, criado_por: membroId }).select('token').single()).token;
    },
    // Fotos que já chegaram: [{ caminho }], mais antigas primeiro.
    async chegaram(token){
      const pasta = `celular/${token}`;
      if (!online) return Object.keys(localStorage).filter(k => k.startsWith(PFX + 'arq:' + pasta + '/')).sort().map(k => ({ caminho: k.slice((PFX + 'arq:').length) }));
      const l = r(await sb.storage.from(BUCKET).list(pasta, { limit: 100, sortBy: { column: 'name', order: 'asc' } }));
      return l.filter(o => o.name && !o.name.startsWith('.')).map(o => ({ caminho: `${pasta}/${o.name}` }));
    },
    async baixar(caminho){
      if (!online) return dataUrlParaBlob(localStorage.getItem(PFX + 'arq:' + caminho));
      return r(await sb.storage.from(BUCKET).download(caminho));
    },
    async encerrar(token){
      if (!online) { gravar('envios', ler('envios').filter(e => e.token !== token)); return; }
      r(await sb.from('envios_foto').delete().eq('token', token));
    },
  };

  // ── foto do paciente (toda a equipe vê e troca) ──
  const fotoPaciente = {
    // Grava a nova foto (Blob) ou remove (null) e apaga a anterior.
    async definir(paciente, blob, clinicaId){
      let caminho = null;
      if (blob) {
        caminho = `${clinicaId}/fotos/${uuid()}.jpg`;
        if (!online) {
          const d = await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(blob); });
          localStorage.setItem(PFX + 'arq:' + caminho, d);
        } else r(await sb.storage.from(BUCKET).upload(caminho, blob, { contentType: 'image/jpeg', upsert: false }));
      }
      if (!online) lSalvar('pacientes', { id: paciente.id, foto: caminho });
      else r(await sb.from('pacientes').update({ foto: caminho, atualizado_em: agora() }).eq('id', paciente.id));
      if (paciente.foto) await arquivos.excluir([paciente.foto]).catch(() => {});
      return caminho;
    },
  };

  const receitas = {
    async doPaciente(pacienteId){
      if (!online) return ler('receitas').filter(x => x.paciente_id === pacienteId).sort((a,b) => b.data.localeCompare(a.data) || b.criado_em.localeCompare(a.criado_em));
      return r(await sb.from('receitas').select('*').eq('paciente_id', pacienteId).order('data', { ascending: false }).order('criado_em', { ascending: false }));
    },
    async obter(id){
      if (!online) return ler('receitas').find(x => x.id === id) || null;
      return r(await sb.from('receitas').select('*').eq('id', id).maybeSingle());
    },
    async salvar(x){
      const campos = { paciente_id: x.paciente_id, data: x.data, tipo: x.tipo, itens: x.itens, orientacoes: x.orientacoes || null };
      if (!online) return lSalvar('receitas', x.id ? { id: x.id, ...campos } : { ...campos, medico_id: DEMO_EU });
      if (x.id) return r(await sb.from('receitas').update({ ...campos, atualizado_em: agora() }).eq('id', x.id).select('*').single());
      return r(await sb.from('receitas').insert(campos).select('*').single());
    },
    async excluir(id){ if (!online) return lExcluir('receitas', id); r(await sb.from('receitas').delete().eq('id', id)); },
  };

  // ── modelos de laudo (frases) editados pelo próprio médico ──
  const modelos = {
    async obter(chave){
      if (!online) return ler('modelos').find(m => m.chave === chave && m.medico_id === DEMO_EU) || null;
      return r(await sb.from('modelos_laudo').select('*').eq('chave', chave).maybeSingle());
    },
    async salvar(chave, secoes, medicoId){
      if (!online) {
        const l = ler('modelos').filter(m => !(m.chave === chave && m.medico_id === DEMO_EU));
        const novo = { id: uuid(), chave, secoes, medico_id: DEMO_EU, atualizado_em: agora() };
        l.push(novo); gravar('modelos', l); return novo;
      }
      return r(await sb.from('modelos_laudo').upsert({ medico_id: medicoId, chave, secoes, atualizado_em: agora() }, { onConflict: 'medico_id,chave' }).select('*').single());
    },
    async excluir(chave){
      if (!online) { gravar('modelos', ler('modelos').filter(m => !(m.chave === chave && m.medico_id === DEMO_EU))); return; }
      r(await sb.from('modelos_laudo').delete().eq('chave', chave));
    },
  };

  // ── laudos (só médicos) ──
  const COLS_LISTA = 'id,paciente_id,medico_id,modelo,paciente_nome,data_exame,convenio,lado,criado_em,atualizado_em';
  const laudos = {
    async listar({ q = '', pacienteId = null, limite = 100 } = {}){
      q = q.trim();
      if (!online) {
        return ler('laudos')
          .filter(l => (!pacienteId || l.paciente_id === pacienteId) && (!q || normal(l.paciente_nome).includes(normal(q))))
          .sort((a,b) => (b.data_exame||'').localeCompare(a.data_exame||'') || b.criado_em.localeCompare(a.criado_em)).slice(0, limite);
      }
      let qy = sb.from('laudos').select(COLS_LISTA).order('data_exame', { ascending: false }).order('criado_em', { ascending: false }).limit(limite);
      if (pacienteId) qy = qy.eq('paciente_id', pacienteId);
      if (q) qy = qy.ilike('paciente_nome', '%' + escLike(q) + '%');
      return r(await qy);
    },
    async obter(id){
      if (!online) return ler('laudos').find(l => l.id === id) || null;
      return r(await sb.from('laudos').select('*').eq('id', id).maybeSingle());
    },
    async salvar(l){
      const campos = { paciente_id: l.paciente_id || null, paciente_nome: l.paciente_nome, data_exame: l.data_exame || null, idade: l.idade || null,
                       convenio: l.convenio || null, lado: l.lado, estado: l.estado, unidades: l.unidades, modelo: l.modelo || 'venoso_mmii' };
      if (!online) return lSalvar('laudos', l.id ? { id: l.id, ...campos } : { ...campos, medico_id: DEMO_EU });
      if (l.id) return r(await sb.from('laudos').update({ ...campos, atualizado_em: agora() }).eq('id', l.id).select('*').single());
      return r(await sb.from('laudos').insert(campos).select('*').single());
    },
    async excluir(id){ if (!online) return lExcluir('laudos', id); r(await sb.from('laudos').delete().eq('id', id)); },
  };

  // ── cirurgia plástica: tabelas simples (lista por paciente, salvar, excluir) ──
  // ordem: coluna de ordenação (mais recente primeiro).
  function tabela(nome, ordem = 'criado_em'){
    return {
      async listar(filtro = {}){
        if (!online) return ler(nome).filter(x => Object.entries(filtro).every(([k, v]) => x[k] === v))
          .sort((a, b) => String(b[ordem] || '').localeCompare(String(a[ordem] || '')));
        let q = sb.from(nome).select('*').order(ordem, { ascending: false });
        Object.entries(filtro).forEach(([k, v]) => { q = q.eq(k, v); });
        return r(await q);
      },
      async obter(id){
        if (!online) return ler(nome).find(x => x.id === id) || null;
        return r(await sb.from(nome).select('*').eq('id', id).maybeSingle());
      },
      async salvar(obj){
        const { id, clinica_id, criado_em, ...campos } = obj;
        if (!online) return lSalvar(nome, id ? { id, ...campos } : { ...campos, autor_id: campos.autor_id || DEMO_EU, atualizado_por: DEMO_EU });
        if (id) return r(await sb.from(nome).update(campos).eq('id', id).select('*').single());
        return r(await sb.from(nome).insert(campos).select('*').single());
      },
      async excluir(id){ if (!online) return lExcluir(nome, id); r(await sb.from(nome).delete().eq('id', id)); },
    };
  }
  const plastica = {
    fichas: tabela('fichas_plastica'),
    midias: tabela('midias'),
    termosModelo: tabela('termos_modelo', 'titulo'),
    termos: tabela('termos_paciente'),
  };

  return { online, auth, equipe, pacientes, clinico, anamneses, arquivos, celular, fotoPaciente, receitas, agenda, modelos, laudos, plastica };
})();
