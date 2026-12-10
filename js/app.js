// ══════════════════════════════════════════════════════
// APP — utilidades, login, navegação por papel, Pacientes (ficha),
// Laudos salvos e Configurações (meu perfil, clínica, equipe).
// ══════════════════════════════════════════════════════

// ── utilidades globais ──
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const fmtData = iso => { if (!iso) return '—'; const [y,m,d] = String(iso).slice(0,10).split('-'); return `${d}/${m}/${y}`; };
const fmtDataHora = iso => iso ? new Date(iso).toLocaleString('pt-BR', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' }) : '';
const fmtCpf = c => c && c.length === 11 ? c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : (c || '');
const hojeISO = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset()*60000).toISOString().slice(0,10); };
function idadeDe(nasc){
  const n = new Date(nasc + 'T12:00:00'), h = new Date();
  let a = h.getFullYear() - n.getFullYear();
  if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) a--;
  return a >= 0 && a < 130 ? a + ' anos' : '';
}
function toast(msg, tipo = 'ok'){
  const t = document.getElementById('toast');
  t.textContent = msg; t.className = 'toast show ' + tipo;
  clearTimeout(t._timer); t._timer = setTimeout(() => { t.className = 'toast'; }, tipo === 'err' ? 5000 : 2600);
}
// "Dr. Ednei Abertoni" → "EA" (ignora títulos e preposições).
function iniciais(nome){
  const p = String(nome || '').replace(/^(dra?\.?|dr\.)\s+/i, '').split(/\s+/).filter(x => x && !/^(da|de|do|das|dos|e)$/i.test(x));
  return ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
}
// Linhas "esqueleto" enquanto a lista carrega (no lugar de tela em branco).
function esqueleto(linhas = 5, colunas = 4){
  return `<table class="tabela" aria-hidden="true"><tbody>${Array.from({ length: linhas }, () =>
    `<tr>${Array.from({ length: colunas }, (_, i) => `<td><span class="sk" style="width:${i === 0 ? 70 : 40 + (i * 13) % 35}%"></span></td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
// Avatar com iniciais; a cor sai do nome (sempre a mesma para a mesma pessoa).
function avatar(nome, classe = '', foto = null){
  let h = 0; for (const c of String(nome || '')) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `<span class="avatar ${classe}" style="--h:${h}" aria-hidden="true"${foto ? ` data-foto="${esc(foto)}"` : ''}>${esc(iniciais(nome))}</span>`;
}
// Avatares com foto do paciente: qualquer avatar com data-foto que aparecer na
// tela ganha a imagem (links temporários pedidos em lote, um pedido por vez).
const FOTOS_AVATAR = (() => {
  let agendado = null;
  function carregar(){
    agendado = null;
    const els = Array.from(document.querySelectorAll('.avatar[data-foto]:not([data-ok])'));
    if (!els.length || typeof DB === 'undefined') return;
    els.forEach(e => e.dataset.ok = '1');
    const caminhos = [...new Set(els.map(e => e.dataset.foto))];
    DB.arquivos.urls(caminhos).then(m => els.forEach(e => {
      const u = m[e.dataset.foto]; if (!u) return;
      e.style.backgroundImage = `url('${u}')`; e.classList.add('tem');
    })).catch(() => {});
  }
  new MutationObserver(() => { if (!agendado) agendado = setTimeout(carregar, 60); })
    .observe(document.documentElement, { childList: true, subtree: true });
  return { carregar };
})();
function carregando(on){ document.getElementById('carregando').hidden = !on; }
function mascaraCpf(inp){
  const d = inp.value.replace(/\D/g,'').slice(0,11);
  inp.value = d.replace(/(\d{3})(\d)/,'$1.$2').replace(/(\d{3})(\d)/,'$1.$2').replace(/(\d{3})(\d{1,2})$/,'$1-$2');
}
function mascaraTel(inp){
  const d = inp.value.replace(/\D/g,'').slice(0,11);
  inp.value = d.length <= 10 ? d.replace(/(\d{2})(\d)/,'($1) $2').replace(/(\d{4})(\d)/,'$1-$2') : d.replace(/(\d{2})(\d)/,'($1) $2').replace(/(\d{5})(\d)/,'$1-$2');
}
// CEP → endereço pelos Correios (ViaCEP, serviço público e gratuito).
// Preenche rua, bairro, cidade e UF; se o CEP não for encontrado, mantém
// o que já foi digitado à mão.
async function buscarCep(inp, prefixo){
  const d = inp.value.replace(/\D/g,'').slice(0,8);
  inp.value = d.length > 5 ? d.slice(0,5) + '-' + d.slice(5) : d;
  if (d.length !== 8 || inp.dataset.ultimo === d) return;
  inp.dataset.ultimo = d;
  const campo = k => document.getElementById(prefixo + k);
  try {
    inp.classList.add('buscando');
    const resp = await fetch(`https://viacep.com.br/ws/${d}/json/`);
    const j = await resp.json();
    if (j.erro) { toast('CEP não encontrado nos Correios — preencha o endereço à mão.', 'err'); return; }
    if (j.logradouro) campo('endereco').value = j.logradouro;
    if (j.bairro) campo('bairro').value = j.bairro;
    campo('cidade').value = j.localidade || '';
    campo('uf').value = j.uf || '';
    if (j.complemento && !campo('complemento').value) campo('complemento').value = j.complemento;
    campo(j.logradouro ? 'numero' : 'endereco').focus();
  } catch { toast('Não foi possível consultar o CEP agora — preencha o endereço à mão.', 'err'); }
  finally { inp.classList.remove('buscando'); }
}

// Foto (ex.: do celular) reduzida para JPEG — devolve { blob, url } para pré-visualizar e enviar.
function reduzirFoto(file, max = 1600){
  return new Promise((ok, falha) => {
    if (!/^image\//.test(file.type)) return falha(new Error(file.name + ' não é uma imagem.'));
    const im = new Image();
    const src = URL.createObjectURL(file);
    im.onload = () => {
      const fator = Math.min(1, max / Math.max(im.width, im.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(im.width * fator); cv.height = Math.round(im.height * fator);
      const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(im, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(src);
      cv.toBlob(b => b ? ok({ blob: b, url: URL.createObjectURL(b) }) : falha(new Error('Falha ao processar ' + file.name)), 'image/jpeg', 0.82);
    };
    im.onerror = () => { URL.revokeObjectURL(src); falha(new Error('Não foi possível ler ' + file.name)); };
    im.src = src;
  });
}
// Visualizador de imagem em tela cheia.
function verImagem(url){ document.getElementById('lightbox-img').src = url; document.getElementById('lightbox').showModal(); }

// Reduz uma imagem escolhida e devolve data URL (fica no banco como texto).
function lerImagem(inp, max, tipo){
  return new Promise((ok, falha) => {
    const f = inp.files[0]; inp.value = '';
    if (!f) return ok(null);
    if (!/^image\//.test(f.type)) return falha(new Error('Escolha um arquivo de imagem (PNG ou JPG).'));
    const leitor = new FileReader();
    leitor.onload = () => {
      const im = new Image();
      im.onload = () => {
        const fator = Math.min(1, max / Math.max(im.width, im.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(im.width * fator); cv.height = Math.round(im.height * fator);
        const ctx = cv.getContext('2d');
        if (tipo === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); }
        ctx.drawImage(im, 0, 0, cv.width, cv.height);
        ok(cv.toDataURL(tipo, 0.85));
      };
      im.onerror = () => falha(new Error('Não foi possível ler esta imagem.'));
      im.src = leitor.result;
    };
    leitor.readAsDataURL(f);
  });
}

// ══════════════════════════════════════════════════════
const APP = (() => {
  const el = id => document.getElementById(id);
  const TELAS = ['inicio','agenda','pacientes','laudo','laudos','frases','config','plastica','termos'];
  const api = { eu: null, equipe: [] };

  const ehMedico = () => api.eu?.papel === 'medico';
  const temLaudo = () => ehMedico() && (api.eu.modelos_laudo || []).length > 0;
  // Módulo de cirurgia plástica: só médicos marcados com o recurso no cadastro da equipe.
  const temPlastica = () => ehMedico() && (api.eu.recursos || []).includes('cirurgia_plastica');

  async function iniciar(){
    el('modo-demo').hidden = DB.online;
    DB.auth.aoMudar(ev => {
      if (ev === 'PASSWORD_RECOVERY') mostrarLogin('nova');
      if (ev === 'SIGNED_OUT') mostrarLogin('entrar');
    });
    try {
      const s = await DB.auth.sessao();
      if (s) await entrarNoApp(); else mostrarLogin('entrar');
    } catch (err) { mostrarLogin('entrar'); toast(err.message, 'err'); }
  }
  function mostrarLogin(modo){
    el('tela-login').hidden = false; el('tela-app').hidden = true;
    el('login-entrar').hidden = modo !== 'entrar';
    el('login-nova').hidden = modo !== 'nova';
  }
  const traduz = m => /Invalid login credentials/i.test(m) ? 'e-mail ou senha incorretos.' : /Email not confirmed/i.test(m) ? 'e-mail ainda não confirmado.' : m;
  async function entrar(ev){
    ev.preventDefault();
    try {
      carregando(true);
      await DB.auth.entrar(el('login-email').value.trim(), el('login-senha').value);
      el('login-senha').value = '';
      await entrarNoApp();
    } catch (err) { toast('Não foi possível entrar: ' + traduz(err.message), 'err'); }
    finally { carregando(false); }
  }
  async function esqueci(){
    const email = el('login-email').value.trim();
    if (!email) { toast('Digite seu e-mail primeiro.', 'err'); return; }
    try { await DB.auth.esqueciSenha(email); toast('Enviamos um link para redefinir a senha em ' + email + '.'); }
    catch (err) { toast(traduz(err.message), 'err'); }
  }
  async function salvarNovaSenha(ev){
    ev.preventDefault();
    const s = el('nova-senha').value;
    if (s.length < 8) { toast('A senha precisa ter pelo menos 8 caracteres.', 'err'); return; }
    try { await DB.auth.novaSenha(s); toast('Senha alterada.'); await entrarNoApp(); }
    catch (err) { toast(traduz(err.message), 'err'); }
  }
  async function sair(){ await DB.auth.sair(); if (!DB.online) location.reload(); }

  async function entrarNoApp(){
    api.eu = await DB.equipe.eu();
    if (!api.eu) {
      await DB.auth.sair();
      mostrarLogin('entrar');
      toast('Este login não está cadastrado na equipe da clínica. Peça ao administrador para cadastrar seu e-mail.', 'err');
      return;
    }
    api.equipe = await DB.equipe.listar();
    if (api.eu.papel === 'medico' && (api.eu.modelos_laudo || []).length) await MODELO_LAUDO.carregar();
    el('tela-login').hidden = true; el('tela-app').hidden = false;
    el('btn-sair').hidden = !DB.online;
    el('usuario-nome').textContent = api.eu.nome;
    el('usuario-papel').textContent = (api.eu.papel === 'medico' ? (api.eu.especialidade || 'Médico(a)') : 'Secretaria') + (api.eu.admin ? ' · admin' : '');
    el('usuario-sigla').textContent = iniciais(api.eu.nome);
    mostrarClinica();
    // O que cada papel vê (o banco também bloqueia).
    el('nav-laudo').hidden = !temLaudo();
    el('nav-laudos').hidden = !ehMedico();
    el('nav-frases').hidden = !temLaudo();
    el('nav-grupo-plastica').hidden = el('nav-termos').hidden = !temPlastica();
    el('nav-grupo-laudos').hidden = !ehMedico();
    document.body.classList.toggle('so-secretaria', !ehMedico());
    irPara('inicio');
  }
  function mostrarClinica(){
    const nome = api.eu.clinica?.nome || 'Clínica';
    el('clinica-nome').textContent = nome;
    el('clinica-sigla').textContent = iniciais(nome);
    document.title = nome + ' — Agenda, Pacientes e Laudos';
  }
  async function recarregarEquipe(){ api.equipe = await DB.equipe.listar(); api.eu = await DB.equipe.eu(); }

  function irPara(tela, semInit){
    // Saindo do editor de frases com alterações não salvas.
    if (tela !== 'frases' && !el('tela-frases').hidden && EDFRASES.sujo() && !confirm('Há alterações não salvas nas frases do laudo. Sair mesmo assim?')) return;
    TELAS.forEach(t => {
      el('tela-' + t).hidden = t !== tela;
      el('nav-' + t)?.classList.toggle('on', t === tela);
    });
    window.scrollTo(0, 0);
    const t = el('tela-' + tela); t.classList.remove('entrando'); void t.offsetWidth; t.classList.add('entrando');
    if (semInit) return;
    if (tela === 'inicio') INICIO.carregar();
    if (tela === 'agenda') AGENDA.init();
    if (tela === 'pacientes') FICHA.lista();
    if (tela === 'laudo') LAUDO.init();
    if (tela === 'laudos') LAUDOS.carregar();
    if (tela === 'frases') EDFRASES.carregar();
    if (tela === 'config') AJUSTES.carregar();
    if (tela === 'termos') TERMOS.carregar();
  }

  // Dados da folha impressa: clínica (cabeçalho) + médico que assina.
  function perfilImpressao(medicoId){
    const c = api.eu?.clinica || {};
    const m = api.equipe.find(x => x.id === medicoId) || api.eu || {};
    return { clinica: c.nome, cidade: c.cidade, titulo_laudo: c.titulo_laudo, rodape: c.rodape, logo: c.logo, papel_timbrado: c.papel_timbrado,
             margem_topo_mm: c.margem_topo_mm, margem_rodape_mm: c.margem_rodape_mm,
             nome: m.nome, crm: m.crm, especialidade: m.especialidade, assinatura: m.assinatura };
  }

  return Object.assign(api, { mostrarClinica, iniciar, entrar, esqueci, salvarNovaSenha, sair, irPara, perfilImpressao, recarregarEquipe, ehMedico, temLaudo, temPlastica });
})();

// ══════════════════════════════════════════════════════
// PACIENTES — lista e ficha
// ══════════════════════════════════════════════════════
const FICHA = (() => {
  const el = id => document.getElementById(id);
  const CAMPOS = ['nome','sexo','data_nasc','cpf','profissao','telefone','whatsapp','email','cep','endereco','numero','complemento',
                  'bairro','cidade','uf','emergencia_nome','emergencia_tel','convenio','plano','carteirinha','carteirinha_validade',
                  'medico_solicitante','observacoes'];
  const CLINICO = ['alergias','medicamentos','comorbidades','cirurgias'];
  let atual = null;
  let anams = [];
  let anamEditando = null;
  let fotosNovas = [];      // { blob, url } ainda não enviadas
  let fotosMantidas = [];   // [{ caminho, legenda }] da anamnese em edição
  let fotosRemovidas = [];  // caminhos a apagar do Storage depois de salvar
  let timer = null;

  // ── lista ──
  function lista(){
    APP.irPara('pacientes', true);
    el('fc-lista-box').hidden = false; el('fc-ficha').hidden = true;
    atual = null;
    carregarLista();
  }
  function buscar(){ clearTimeout(timer); timer = setTimeout(carregarLista, 250); }
  async function carregarLista(){
    const box = el('fc-lista');
    if (!box.innerHTML.trim()) box.innerHTML = esqueleto(6, 5);
    box.setAttribute('aria-busy', 'true');
    try {
      const q = el('fc-busca').value;
      const ps = await DB.pacientes.listar(q);
      box.innerHTML = ps.length ? `<table class="tabela clicavel">
        <thead><tr><th>Nome</th><th>Nascimento</th><th>CPF</th><th>Contato</th><th>Convênio</th></tr></thead>
        <tbody>${ps.map(p => `<tr onclick="FICHA.abrir('${p.id}')">
          <td class="forte"><span class="com-avatar">${avatar(p.nome, '', p.foto)}${esc(p.nome)}</span></td>
          <td class="num">${p.data_nasc ? fmtData(p.data_nasc) + ' <span class="suave">' + esc(idadeDe(p.data_nasc)) + '</span>' : '<span class="suave">—</span>'}</td>
          <td class="num">${p.cpf ? fmtCpf(p.cpf) : '<span class="suave">—</span>'}</td>
          <td class="num">${esc(p.whatsapp || p.telefone || '') || '<span class="suave">—</span>'}</td>
          <td>${esc(p.convenio || '') || '<span class="suave">—</span>'}</td>
        </tr>`).join('')}</tbody></table>`
        : `<div class="vazio">${q.trim() ? 'Nenhum paciente encontrado.' : 'Nenhum paciente cadastrado ainda.'}</div>`;
    } catch (err) { box.innerHTML = `<div class="vazio erro">Erro ao buscar: ${esc(err.message)}</div>`; }
    box.removeAttribute('aria-busy');
  }

  // ── ficha ──
  function mostrar(p){
    APP.irPara('pacientes', true);
    el('fc-lista-box').hidden = true; el('fc-ficha').hidden = false;
    const novo = !p.id;
    el('fc-titulo').textContent = novo ? 'Novo paciente' : p.nome;
    const meta = novo ? [] : [
      ['Idade', p.data_nasc ? `${idadeDe(p.data_nasc)} (${fmtData(p.data_nasc)})` : ''],
      ['Sexo', p.sexo], ['CPF', p.cpf ? fmtCpf(p.cpf) : ''], ['Convênio', [p.convenio, p.plano].filter(Boolean).join(' · ')],
      ['Contato', p.whatsapp || p.telefone],
    ];
    el('fc-meta').innerHTML = meta.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v || '—')}</dd></div>`).join('');
    el('fc-foto').hidden = novo;
    if (!novo) mostrarFoto(p);
    el('fc-alerta').hidden = true;
    CAMPOS.forEach(c => { el('fc-' + c).value = c === 'cpf' ? fmtCpf(p.cpf) : (p[c] ?? ''); });
    // Ficha nova: só os dados. Existente: dados recolhidos, o resto aparece.
    el('fc-dados').open = novo;
    el('fc-acoes').hidden = novo;
    el('fc-btn-laudo').hidden = !APP.temLaudo();
    el('fc-btn-plastica').hidden = !APP.temPlastica();
    el('fc-btn-receita').hidden = !APP.ehMedico();
    el('fc-btn-excluir').hidden = !APP.eu.admin;
    el('fc-clinico').hidden = novo || !APP.ehMedico();
    el('fc-anam').hidden = novo || !APP.ehMedico();
    el('fc-tempo').hidden = novo;
    cancelarEdicao();
  }
  function novo(){
    atual = {};
    const q = el('fc-busca').value.trim();
    mostrar({ nome: /\d/.test(q) ? '' : q, cpf: /^[\d.\-\s]+$/.test(q) ? q.replace(/\D/g,'') : '' });
    el('fc-nome').focus();
  }
  async function abrir(id){
    try {
      carregando(true);
      const p = await DB.pacientes.obter(id);
      if (!p) { toast('Paciente não encontrado.', 'err'); return; }
      atual = p; mostrar(p);
      INICIO.lembrar(p);
      await recarregar();
    } catch (err) { toast('Erro ao abrir a ficha: ' + err.message, 'err'); }
    finally { carregando(false); }
  }
  async function recarregar(){
    if (!atual?.id || el('fc-ficha').hidden) return;
    const tarefas = [carregarTempo()];
    if (APP.ehMedico()) tarefas.push(carregarClinico(), carregarAnamneses());
    await Promise.all(tarefas);
  }

  async function salvarDados(){
    const p = { id: atual.id };
    CAMPOS.forEach(c => { p[c] = el('fc-' + c).value; });
    if (!p.nome.trim()) { toast('Informe o nome do paciente.', 'err'); el('fc-nome').focus(); return; }
    const cpf = p.cpf.replace(/\D/g,'');
    if (cpf && cpf.length !== 11) { toast('CPF incompleto.', 'err'); return; }
    try {
      carregando(true);
      if (cpf) {
        const dup = await DB.pacientes.porCpf(cpf);
        if (dup && dup.id !== atual.id) { carregando(false); toast(`Já existe a ficha de ${dup.nome} com este CPF — abrindo.`, 'err'); return abrir(dup.id); }
      }
      const eraNovo = !atual.id;
      atual = await DB.pacientes.salvar(p);
      mostrar(atual);
      el('fc-dados').open = false;
      toast(eraNovo ? 'Paciente cadastrado.' : 'Dados atualizados.');
      await recarregar();
    } catch (err) { toast('Erro ao salvar: ' + err.message, 'err'); }
    finally { carregando(false); }
  }
  async function excluirPaciente(){
    if (!confirm(`Excluir a ficha de ${atual.nome}?\n\nApaga também os agendamentos, a anamnese e o resumo clínico dele. Os laudos ficam, sem ficha. Isso não pode ser desfeito.`)) return;
    try { await DB.pacientes.excluir(atual.id); toast('Ficha excluída.'); lista(); }
    catch (err) { toast('Erro ao excluir: ' + err.message, 'err'); }
  }

  // ── resumo clínico ──
  async function carregarClinico(){
    try {
      const c = await DB.clinico.obter(atual.id) || {};
      CLINICO.forEach(k => { el('fcc-' + k).value = c[k] || ''; });
      const autor = c.atualizado_por ? AGENDA.medico(c.atualizado_por)?.nome : '';
      el('fcc-info').textContent = c.atualizado_em ? `Atualizado em ${fmtDataHora(c.atualizado_em)}${autor ? ' por ' + autor : ''}` : '';
      const alergia = (c.alergias || '').trim();
      el('fc-clinico').classList.toggle('tem-alergia', !!alergia);
      el('fc-alerta').hidden = !alergia;
      el('fc-alerta').innerHTML = alergia ? `<b>Alergias</b>${esc(alergia)}` : '';
    } catch (err) { el('fcc-info').textContent = 'Erro ao carregar: ' + err.message; }
  }
  async function salvarClinico(){
    const c = { paciente_id: atual.id, atualizado_por: APP.eu.id };
    CLINICO.forEach(k => { c[k] = el('fcc-' + k).value.trim(); });
    try { carregando(true); await DB.clinico.salvar(c); toast('Resumo clínico salvo.'); await carregarClinico(); }
    catch (err) { toast('Erro ao salvar: ' + err.message, 'err'); }
    finally { carregando(false); }
  }

  // ── anamnese (texto livre) ──
  async function carregarAnamneses(){
    const box = el('fc-anam-lista');
    try {
      anams = await DB.anamneses.listar(atual.id);
      box.innerHTML = anams.length ? anams.map(a => {
        const autor = APP.equipe.find(m => m.id === a.autor_id);
        const meu = a.autor_id === APP.eu.id;
        return `<div class="anam" id="anam-${a.id}">
          <div class="anam-hdr"><b>${fmtDataHora(a.criado_em)}</b> — ${esc(autor ? autor.nome + (autor.especialidade ? ' (' + autor.especialidade + ')' : '') : '—')}
            ${a.atualizado_em ? `<span>· editada em ${fmtDataHora(a.atualizado_em)}</span>` : ''}
            ${meu ? `<span class="anam-acoes"><button type="button" class="btn-link" onclick="FICHA.editarAnamnese('${a.id}')">Editar</button>
              <button type="button" class="btn-link perigo" onclick="FICHA.excluirAnamnese('${a.id}')">Excluir</button></span>` : ''}</div>
          <div class="anam-txt">${esc(a.texto)}</div>
          ${(a.imagens || []).length ? `<div class="fotos">${a.imagens.map(f => `<button type="button" class="foto" data-caminho="${esc(f.caminho)}" title="Ampliar"></button>`).join('')}</div>` : ''}
        </div>`;
      }).join('') : `<div class="vazio">Nenhuma anamnese registrada.</div>`;
      carregarMiniaturas(box);
    } catch (err) { box.innerHTML = `<div class="vazio erro">Erro ao carregar a anamnese: ${esc(err.message)}</div>`; }
  }
  async function salvarAnamnese(){
    const texto = el('fc-anam-texto').value.trim();
    if (!texto && !fotosNovas.length && !fotosMantidas.length) { toast('Escreva a anamnese ou inclua uma imagem antes de salvar.', 'err'); return; }
    try {
      carregando(true);
      const enviadas = [];
      for (const f of fotosNovas) enviadas.push({ caminho: await DB.arquivos.enviar(f.blob, APP.eu.clinica_id || 'demo', atual.id), legenda: '' });
      const imagens = [...fotosMantidas, ...enviadas];
      const t = texto || '(imagens)';
      await DB.anamneses.salvar(anamEditando ? { id: anamEditando, texto: t, imagens } : { paciente_id: atual.id, texto: t, imagens });
      if (fotosRemovidas.length) await DB.arquivos.excluir(fotosRemovidas).catch(() => {});
      toast(anamEditando ? 'Anamnese atualizada.' : 'Anamnese salva.');
      cancelarEdicao();
      await Promise.all([carregarAnamneses(), carregarTempo()]);
    } catch (err) { toast('Erro ao salvar a anamnese: ' + err.message, 'err'); }
    finally { carregando(false); }
  }
  function editarAnamnese(id){
    const a = anams.find(x => x.id === id); if (!a) return;
    anamEditando = id;
    el('fc-anam-texto').value = a.texto;
    fotosNovas = []; fotosMantidas = (a.imagens || []).slice(); fotosRemovidas = [];
    renderFotos();
    el('fc-anam-btn').textContent = 'Salvar alteração';
    el('fc-anam-cancelar').hidden = false;
    el('fc-anam-texto').scrollIntoView({ block: 'center' });
    el('fc-anam-texto').focus();
  }
  async function excluirAnamnese(id){
    const a = anams.find(x => x.id === id); if (!a) return;
    if (!confirm(`Excluir a anamnese de ${fmtDataHora(a.criado_em)}?\n\nIsso não pode ser desfeito.`)) return;
    try { await DB.anamneses.excluir(id); DB.arquivos.excluir((a.imagens || []).map(f => f.caminho)).catch(() => {}); toast('Anamnese excluída.'); if (anamEditando === id) cancelarEdicao(); await Promise.all([carregarAnamneses(), carregarTempo()]); }
    catch (err) { toast('Erro ao excluir: ' + err.message, 'err'); }
  }
  function cancelarEdicao(){
    anamEditando = null;
    fotosNovas.forEach(f => URL.revokeObjectURL(f.url));
    fotosNovas = []; fotosMantidas = []; fotosRemovidas = [];
    renderFotos();
    el('fc-anam-texto').value = '';
    el('fc-anam-btn').textContent = 'Salvar anamnese';
    el('fc-anam-cancelar').hidden = true;
  }

  // ── foto do paciente (pelo celular ou do computador) ──
  function mostrarFoto(p){
    const b = el('fc-foto');
    let h = 0; for (const c of String(p.nome || '')) h = (h * 31 + c.charCodeAt(0)) % 360;
    b.style.setProperty('--h', h);
    b.textContent = iniciais(p.nome);
    b.style.backgroundImage = ''; b.classList.remove('tem');
    if (p.foto) DB.arquivos.url(p.foto).then(url => {
      if (atual?.id !== p.id || !url) return;
      b.style.backgroundImage = `url('${url}')`; b.classList.add('tem');
    }).catch(() => {});
  }
  function abrirFoto(){ if (atual?.id) CELULAR.abrir(atual, 'perfil'); }
  async function definirFoto(blob){
    const caminho = await DB.fotoPaciente.definir(atual, blob, APP.eu.clinica_id || 'demo');
    atual.foto = caminho;
    mostrarFoto(atual);
    INICIO.lembrar(atual);
  }
  // Anamnese: abre o QR code; as imagens que chegam entram como se tivessem sido escolhidas aqui.
  function fotosCelular(){ if (atual?.id) CELULAR.abrir(atual, 'anamnese'); }
  function receberFotos(lista){ fotosNovas.push(...lista); renderFotos(); }

  // ── imagens da anamnese ──
  async function adicionarFotos(inp){
    const arquivos = Array.from(inp.files); inp.value = '';
    for (const f of arquivos) {
      try { fotosNovas.push(await reduzirFoto(f)); } catch (err) { toast(err.message, 'err'); }
    }
    renderFotos();
  }
  function renderFotos(){
    const box = el('fc-anam-fotos');
    const mantidas = fotosMantidas.map((f, i) => `<div class="foto-ed"><button type="button" class="foto" data-caminho="${esc(f.caminho)}"></button>
      <button type="button" class="foto-x" title="Remover" onclick="FICHA.removerFoto('m',${i})">×</button></div>`);
    const novas = fotosNovas.map((f, i) => `<div class="foto-ed"><button type="button" class="foto" style="background-image:url('${f.url}')" onclick="verImagem('${f.url}')"></button>
      <button type="button" class="foto-x" title="Remover" onclick="FICHA.removerFoto('n',${i})">×</button></div>`);
    box.innerHTML = mantidas.concat(novas).join('');
    box.hidden = !(mantidas.length + novas.length);
    carregarMiniaturas(box);
  }
  function removerFoto(tipo, i){
    if (tipo === 'n') { URL.revokeObjectURL(fotosNovas[i].url); fotosNovas.splice(i, 1); }
    else fotosRemovidas.push(fotosMantidas.splice(i, 1)[0].caminho);
    renderFotos();
  }
  // As imagens ficam num bucket privado: cada miniatura pede um link temporário.
  function carregarMiniaturas(box){
    box.querySelectorAll('.foto[data-caminho]').forEach(async b => {
      try {
        const url = await DB.arquivos.url(b.dataset.caminho);
        b.style.backgroundImage = `url('${url}')`;
        b.onclick = () => verImagem(url);
      } catch { b.classList.add('erro'); b.title = 'Imagem indisponível'; }
    });
  }

  // ── linha do tempo: agendamentos + anamneses + laudos + receitas ──
  async function carregarTempo(){
    const box = el('fc-tempo-lista');
    try {
      const med = APP.ehMedico();
      const [ags, ans, lds, rxs, fps, tps] = await Promise.all([
        DB.agenda.doPaciente(atual.id),
        med ? DB.anamneses.listar(atual.id) : [],
        med ? DB.laudos.listar({ pacienteId: atual.id }) : [],
        med ? DB.receitas.doPaciente(atual.id).catch(() => []) : [],
        med ? DB.plastica.fichas.listar({ paciente_id: atual.id }).catch(() => []) : [],
        med ? DB.plastica.termos.listar({ paciente_id: atual.id }).catch(() => []) : [],
      ]);
      const agora = new Date().toISOString();
      const ev = [
        ...ags.map(a => {
          const m = AGENDA.medico(a.medico_id);
          return { quando: a.inicio, ico: a.inicio > agora ? 'calendar-time' : 'calendar-check', cls: a.inicio > agora ? 'futuro' : '',
                   tit: `${a.tipo || 'Agendamento'}${a.inicio > agora ? ' (marcado)' : ''}`, sub: [m?.nome, m?.especialidade, a.observacao].filter(Boolean).join(' · '),
                   data: fmtDataHora(a.inicio) };
        }),
        ...ans.map(a => {
          const m = APP.equipe.find(x => x.id === a.autor_id);
          return { quando: a.criado_em, ico: 'notes', tit: 'Anamnese', sub: [m?.nome, m?.especialidade].filter(Boolean).join(' · '),
                   txt: (a.texto.length > 220 ? a.texto.slice(0, 220) + '…' : a.texto) + ((a.imagens || []).length ? ` · ${a.imagens.length} imagem${a.imagens.length > 1 ? 'ns' : ''}` : ''), data: fmtDataHora(a.criado_em),
                   acao: `document.getElementById('anam-${a.id}')?.scrollIntoView({behavior:'smooth',block:'center'})` };
        }),
        ...lds.map(l => {
          const m = APP.equipe.find(x => x.id === l.medico_id);
          return { quando: (l.data_exame || l.criado_em.slice(0,10)) + 'T12:00:00', ico: 'file-text', tit: 'Laudo — ' + (MODELOS[l.modelo] || l.modelo),
                   sub: m?.nome || '', data: fmtData(l.data_exame), acao: `LAUDO.abrir('${l.id}')` };
        }),
        ...fps.map(f => {
          const m = APP.equipe.find(y => y.id === f.autor_id);
          return { quando: f.criado_em, ico: 'clipboard-list', tit: 'Ficha de cirurgia plástica', sub: [m?.nome, f.dados?.cirurgia].filter(Boolean).join(' · '),
                   txt: f.dados?.queixa ? (f.dados.queixa.length > 200 ? f.dados.queixa.slice(0, 200) + '…' : f.dados.queixa) : '', data: fmtDataHora(f.criado_em),
                   acao: APP.temPlastica() ? 'FICHA.cirurgiaPlastica()' : '' };
        }),
        ...tps.map(t => ({ quando: t.criado_em, ico: 'file-certificate', tit: t.titulo, sub: [t.procedimento, t.assinado_em ? 'assinado em ' + fmtData(t.assinado_em) : t.entregue_em ? 'entregue em ' + fmtData(t.entregue_em) : 'não entregue'].filter(Boolean).join(' · '),
                           data: fmtData(t.criado_em), acao: APP.temPlastica() ? 'FICHA.cirurgiaPlastica()' : '' })),
        ...rxs.map(x => {
          const m = APP.equipe.find(y => y.id === x.medico_id);
          const meds = (x.itens || []).map(i => i.medicamento).join(', ');
          return { quando: x.data + 'T12:00:01', ico: 'prescription', tit: x.tipo === 'controle_especial' ? 'Receita (controle especial)' : 'Receita',
                   sub: m?.nome || '', txt: meds.length > 160 ? meds.slice(0, 160) + '…' : meds, data: fmtData(x.data), acao: `RECEITA.abrir('${x.id}')` };
        }),
      ].sort((a,b) => b.quando.localeCompare(a.quando));
      box.innerHTML = ev.length ? ev.map(e => `
        <div class="tl-item ${e.cls || ''}${e.acao ? ' clicavel' : ''}" ${e.acao ? `onclick="${e.acao}"` : ''}>
          <div class="tl-ico"><i class="ti ti-${e.ico}"></i></div>
          <div class="tl-corpo"><div class="tl-tit"><b>${esc(e.tit)}</b><span>${esc(e.data)}</span></div>
            ${e.sub ? `<div class="tl-sub">${esc(e.sub)}</div>` : ''}${e.txt ? `<div class="tl-txt">${esc(e.txt)}</div>` : ''}</div>
        </div>`).join('') : `<div class="vazio">Nada registrado ainda.</div>`;
    } catch (err) { box.innerHTML = `<div class="vazio erro">Erro ao carregar o histórico: ${esc(err.message)}</div>`; }
  }

  function agendar(){ if (atual?.id) AGENDA.novo({ paciente: atual }); }
  function cirurgiaPlastica(){ if (atual?.id) PLASTICA.abrir(atual); }
  function novoLaudo(){ if (!atual?.id) return; APP.irPara('laudo', true); LAUDO.novoParaPaciente(atual); }
  function novaReceita(){ if (atual?.id) RECEITA.nova(atual); }

  return { abrirFoto, definirFoto, fotosCelular, receberFotos, cirurgiaPlastica, atual: () => atual,
           lista, buscar, novo, abrir, recarregar, salvarDados, excluirPaciente, salvarClinico, salvarAnamnese, editarAnamnese,
           excluirAnamnese, cancelarEdicao, agendar, novoLaudo, novaReceita, adicionarFotos, removerFoto };
})();

// ══════════════════════════════════════════════════════
// LAUDOS — histórico (médicos)
// ══════════════════════════════════════════════════════
const LAUDOS = (() => {
  const el = id => document.getElementById(id);
  let timer = null;
  const ladoTxt = { D:'MID', E:'MIE', B:'Bilateral' };
  function linha(l){
    const m = APP.equipe.find(x => x.id === l.medico_id);
    const podeExcluir = l.medico_id === APP.eu.id || APP.eu.admin;
    return `<tr>
      <td class="forte">${esc(l.paciente_nome)}</td>
      <td class="num">${fmtData(l.data_exame)}</td>
      <td>${esc(MODELOS[l.modelo] || '')}${ladoTxt[l.lado] ? ' <span class="suave">· ' + ladoTxt[l.lado] + '</span>' : ''}</td>
      <td>${esc(m?.nome || '—')}</td>
      <td class="acoes-tab">
        <button type="button" class="btn sec peq" onclick="LAUDO.abrir('${l.id}')">Abrir</button>
        <button type="button" class="btn sec peq" onclick="LAUDOS.imprimir('${l.id}')">Imprimir</button>
        <button type="button" class="btn sec peq" onclick="LAUDOS.word('${l.id}')">Word</button>
        ${podeExcluir ? `<button type="button" class="btn-icone perigo" onclick="LAUDOS.excluir('${l.id}')" title="Excluir"><i class="ti ti-trash"></i></button>` : ''}
      </td>
    </tr>`;
  }
  function buscar(){ clearTimeout(timer); timer = setTimeout(carregar, 250); }
  async function carregar(){
    const box = el('ld-lista');
    if (!box.innerHTML.trim()) box.innerHTML = esqueleto(6, 5);
    try {
      const ls = await DB.laudos.listar({ q: el('ld-busca').value });
      box.innerHTML = ls.length ? `<table class="tabela"><thead><tr><th>Paciente</th><th>Data</th><th>Exame</th><th>Médico</th><th></th></tr></thead>
        <tbody>${ls.map(linha).join('')}</tbody></table>` : `<div class="vazio">Nenhum laudo salvo ainda.</div>`;
    } catch (err) { box.innerHTML = `<div class="vazio erro">Erro ao carregar: ${esc(err.message)}</div>`; }
  }
  async function imprimir(id){
    try { const l = await DB.laudos.obter(id); if (l) IMPRESSAO.imprimir(l, APP.perfilImpressao(l.medico_id)); }
    catch (err) { toast('Erro: ' + err.message, 'err'); }
  }
  async function excluir(id){
    const l = await DB.laudos.obter(id); if (!l) return;
    if (!confirm(`Excluir o laudo de ${l.paciente_nome} (${fmtData(l.data_exame)})?\n\nIsso não pode ser desfeito.`)) return;
    try { await DB.laudos.excluir(id); toast('Laudo excluído.'); if (!el('tela-laudos').hidden) carregar(); FICHA.recarregar(); }
    catch (err) { toast('Erro ao excluir: ' + err.message, 'err'); }
  }
  async function word(id){
    try { const l = await DB.laudos.obter(id); if (l) WORD.baixarLaudo(l, APP.perfilImpressao(l.medico_id)); }
    catch (err) { toast('Erro: ' + err.message, 'err'); }
  }
  return { buscar, carregar, imprimir, word, excluir };
})();

// ══════════════════════════════════════════════════════
// CONFIGURAÇÕES — meu perfil (todos), clínica e equipe (administrador)
// ══════════════════════════════════════════════════════
const AJUSTES = (() => {
  const el = id => document.getElementById(id);
  let assinatura = null;
  let imgsClinica = {};
  let membroEditando = null;
  let abaAtual = 'perfil';

  // Submenus da tela: Meu perfil (todos), Equipe e Clínica (só administrador).
  function aba(nome){
    if (!APP.eu.admin) nome = 'perfil';
    abaAtual = nome;
    ['perfil','equipe','clinica'].forEach(a => {
      el('cfg-' + a).hidden = a !== nome;
      el('cfg-ab-' + a).classList.toggle('on', a === nome);
      el('cfg-ab-' + a).setAttribute('aria-selected', a === nome);
    });
    window.scrollTo(0, 0);
  }

  function carregar(){
    const eu = APP.eu, c = eu.clinica || {};
    // Meu perfil
    el('mp-nome').value = eu.nome || ''; el('mp-crm').value = eu.crm || ''; el('mp-especialidade').value = eu.especialidade || '';
    el('mp-cor').value = eu.cor || '#1f6b45';
    el('mp-email').textContent = eu.email + ' · ' + (eu.papel === 'medico' ? 'Médico(a)' : 'Secretaria') + (eu.admin ? ' · Administrador' : '');
    el('mp-medico').hidden = eu.papel !== 'medico';
    assinatura = eu.assinatura || null; mostrarImg('mp-assin-prev', assinatura, 'AJUSTES.removerAssinatura()');
    // Clínica e equipe: só administrador
    el('cfg-admin').hidden = !eu.admin;
    el('cfg-ab-equipe').hidden = el('cfg-ab-clinica').hidden = !eu.admin;
    aba(abaAtual);
    if (!eu.admin) return;
    el('cl-nome').value = c.nome || ''; el('cl-cidade').value = c.cidade || ''; el('cl-titulo_laudo').value = c.titulo_laudo || ''; el('cl-titulo_laudo').placeholder = BANCO.titulo;
    el('cl-rodape').value = c.rodape || '';
    el('cl-margem_topo_mm').value = c.margem_topo_mm ?? ''; el('cl-margem_rodape_mm').value = c.margem_rodape_mm ?? '';
    imgsClinica = { logo: c.logo || null, papel_timbrado: c.papel_timbrado || null };
    mostrarImgsClinica();
    listarEquipe();
    fecharMembro();
  }
  function mostrarImg(boxId, src, acaoRemover){
    el(boxId).innerHTML = src ? `<img src="${src}" alt=""><button type="button" class="btn-link perigo" onclick="${acaoRemover}">Remover</button>` : '<span class="vazio-mini">Nenhuma imagem</span>';
  }
  function mostrarImgsClinica(){
    mostrarImg('cl-prev-logo', imgsClinica.logo, "AJUSTES.removerImgClinica('logo')");
    mostrarImg('cl-prev-papel_timbrado', imgsClinica.papel_timbrado, "AJUSTES.removerImgClinica('papel_timbrado')");
    el('cl-margens').hidden = !imgsClinica.papel_timbrado;
  }

  // ── meu perfil ──
  async function carregarAssinatura(inp){
    try { const img = await lerImagem(inp, 800, 'image/png'); if (img) { assinatura = img; mostrarImg('mp-assin-prev', assinatura, 'AJUSTES.removerAssinatura()'); } }
    catch (err) { toast(err.message, 'err'); }
  }
  function removerAssinatura(){ assinatura = null; mostrarImg('mp-assin-prev', null); }
  async function salvarPerfil(){
    const nome = el('mp-nome').value.trim();
    if (!nome) { toast('Informe seu nome.', 'err'); return; }
    try {
      carregando(true);
      await DB.equipe.salvarMeu({ nome, crm: el('mp-crm').value.trim(), especialidade: el('mp-especialidade').value.trim(), assinatura, cor: el('mp-cor').value });
      await APP.recarregarEquipe();
      document.getElementById('usuario-nome').textContent = APP.eu.nome;
      toast('Perfil salvo.');
    } catch (err) { toast('Erro ao salvar: ' + err.message, 'err'); }
    finally { carregando(false); }
  }

  // ── clínica ──
  async function carregarImgClinica(k, inp){
    try { const img = await lerImagem(inp, k === 'logo' ? 800 : 1654, k === 'logo' ? 'image/png' : 'image/jpeg'); if (img) { imgsClinica[k] = img; mostrarImgsClinica(); } }
    catch (err) { toast(err.message, 'err'); }
  }
  function removerImgClinica(k){ imgsClinica[k] = null; mostrarImgsClinica(); }
  function lerClinica(){
    const n = id => el(id).value === '' ? null : +el(id).value;
    return { id: APP.eu.clinica.id, nome: el('cl-nome').value.trim(), cidade: el('cl-cidade').value.trim(), titulo_laudo: el('cl-titulo_laudo').value.trim(), rodape: el('cl-rodape').value.trim(),
             margem_topo_mm: n('cl-margem_topo_mm'), margem_rodape_mm: n('cl-margem_rodape_mm'), ...imgsClinica };
  }
  async function salvarClinica(){
    const c = lerClinica();
    if (!c.nome) { toast('Informe o nome da clínica.', 'err'); return; }
    try { carregando(true); APP.eu.clinica = await DB.equipe.salvarClinica(c); APP.mostrarClinica(); toast('Dados da clínica salvos.'); }
    catch (err) { toast('Erro ao salvar: ' + err.message, 'err'); }
    finally { carregando(false); }
  }
  function testarImpressao(){
    const c = lerClinica();
    const pf = { ...APP.perfilImpressao(APP.eu.id), clinica: c.nome, cidade: c.cidade, titulo_laudo: c.titulo_laudo, rodape: c.rodape, logo: c.logo,
                 papel_timbrado: c.papel_timbrado, margem_topo_mm: c.margem_topo_mm, margem_rodape_mm: c.margem_rodape_mm };
    IMPRESSAO.imprimir({ paciente_nome: 'PACIENTE DE EXEMPLO', data_exame: hojeISO(), idade: '54 anos', convenio: 'Particular',
      unidades: [{ titulo: c.titulo_laudo || BANCO.titulo, corpo: 'INDICAÇÃO:\nMapeamento venoso / Pesquisa de TVP.\n\nANÁLISE:\nExame realizado sem limitações técnicas.\n\nCONCLUSÃO\nAusência de sinais de trombose venosa profunda ou tromboflebite.' }] }, pf);
  }

  // ── equipe ──
  function listarEquipe(){
    el('eq-lista').innerHTML = `<table class="tabela"><thead><tr><th>Nome</th><th>Função</th><th>E-mail</th><th>Situação</th><th></th></tr></thead><tbody>` +
      APP.equipe.map(m => `<tr class="${m.ativo ? '' : 'inativo'}">
        <td class="forte"><span class="bolinha" style="background:${esc(m.cor || '#c3cec8')}"></span>${esc(m.nome)}</td>
        <td>${esc(m.papel === 'medico' ? (m.especialidade || 'Médico(a)') : 'Secretaria')}${m.admin ? ' <span class="selo">admin</span>' : ''}</td>
        <td>${esc(m.email)}</td>
        <td>${!m.ativo ? '<span class="selo cinza">inativo</span>' : DB.online && !m.user_id ? '<span class="suave">aguardando 1º acesso</span>' : 'ativo'}</td>
        <td class="acoes-tab"><button type="button" class="btn sec peq" onclick="AJUSTES.editarMembro('${m.id}')">Editar</button></td>
      </tr>`).join('') + `</tbody></table>`;
  }
  function novoMembro(){ abrirMembro({ papel: 'medico', ativo: true, modelos_laudo: [], recursos: [], cor: '#2a6fb0' }); }
  function editarMembro(id){ const m = APP.equipe.find(x => x.id === id); if (m) abrirMembro(m); }
  function abrirMembro(m){
    membroEditando = m;
    el('eq-form').hidden = false;
    el('eq-form-tit').textContent = m.id ? 'Editar ' + m.nome : 'Novo membro da equipe';
    el('eq-email').value = m.email || ''; el('eq-email').readOnly = !!m.id;
    el('eq-nome').value = m.nome || ''; el('eq-papel').value = m.papel;
    el('eq-especialidade').value = m.especialidade || ''; el('eq-crm').value = m.crm || '';
    el('eq-admin').checked = !!m.admin; el('eq-ativo').checked = m.ativo !== false;
    el('eq-cor').value = m.cor || '#2a6fb0';
    el('eq-modelo-venoso').checked = (m.modelos_laudo || []).includes('venoso_mmii');
    el('eq-plastica').checked = (m.recursos || []).includes('cirurgia_plastica');
    papelMudou();
    mostrarAcesso(m);
    el('eq-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function papelMudou(){ el('eq-so-medico').hidden = el('eq-papel').value !== 'medico'; }
  function fecharMembro(){ membroEditando = null; el('eq-form').hidden = true; }
  async function salvarMembro(){
    const m = { id: membroEditando?.id, email: el('eq-email').value.trim(), nome: el('eq-nome').value.trim(), papel: el('eq-papel').value,
                admin: el('eq-admin').checked, ativo: el('eq-ativo').checked, cor: el('eq-cor').value };
    if (!/^\S+@\S+\.\S+$/.test(m.email)) { toast('Informe um e-mail válido.', 'err'); return; }
    if (!m.nome) { toast('Informe o nome.', 'err'); return; }
    if (m.papel === 'medico') {
      m.especialidade = el('eq-especialidade').value.trim(); m.crm = el('eq-crm').value.trim();
      m.modelos_laudo = el('eq-modelo-venoso').checked ? ['venoso_mmii'] : [];
      m.recursos = el('eq-plastica').checked ? ['cirurgia_plastica'] : [];
    }
    if (m.id === APP.eu.id && (!m.admin || !m.ativo)) {
      if (!confirm('Você está tirando o seu próprio acesso de administrador (ou se desativando). Continuar?')) return;
    }
    try {
      carregando(true);
      const salvo = await DB.equipe.salvar(m);
      await APP.recarregarEquipe();
      listarEquipe();
      if (m.id) { fecharMembro(); toast('Cadastro atualizado.'); }
      else {
        // Cadastro novo: o formulário continua aberto para criar o acesso.
        abrirMembro(APP.equipe.find(x => x.id === salvo.id) || salvo);
        gerarSenha();
        toast(`${m.nome} cadastrado(a). Agora clique em “Criar acesso”.`);
      }
    } catch (err) { toast('Erro ao salvar: ' + (/duplicate key/.test(err.message) ? 'este e-mail já está na equipe.' : err.message), 'err'); }
    finally { carregando(false); }
  }

  // ── acesso (login) do membro ──
  function mostrarAcesso(m){
    el('eq-acesso').hidden = !m.id;
    el('eq-acesso-ok').hidden = true;
    el('eq-senha').value = '';
    if (!m.id) return;
    const tem = !!m.user_id;
    el('eq-acesso-status').textContent = tem
      ? 'Já tem acesso ao sistema. Se esqueceu a senha, gere uma nova e clique em “Redefinir senha”.'
      : `Ainda sem acesso. Defina uma senha provisória e clique em “Criar acesso”: o login (${m.email}) é criado já confirmado.`;
    el('eq-acesso-btn').textContent = tem ? 'Redefinir senha' : 'Criar acesso';
  }
  // Senha legível (sem 0/O, 1/l/I) para passar por mensagem.
  function gerarSenha(){
    const letras = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const n = new Uint32Array(10); crypto.getRandomValues(n);
    el('eq-senha').value = Array.from(n, x => letras[x % letras.length]).join('');
  }
  async function criarAcesso(){
    const m = membroEditando; if (!m?.id) return;
    const senha = el('eq-senha').value.trim();
    if (senha.length < 8) { toast('A senha provisória precisa ter pelo menos 8 caracteres. Use “Gerar senha”.', 'err'); return; }
    if (m.user_id && !confirm(`Trocar a senha de ${m.nome}? A senha atual deixa de funcionar.`)) return;
    try {
      carregando(true);
      const r = await DB.equipe.criarAcesso(m.id, senha);
      await APP.recarregarEquipe();
      listarEquipe();
      membroEditando = APP.equipe.find(x => x.id === m.id) || m;
      mostrarAcesso(membroEditando);
      const endereco = location.origin + location.pathname;
      const msg = `Acesso ao sistema da clínica\nEndereço: ${endereco}\nE-mail: ${m.email}\nSenha provisória: ${senha}\n\nNo primeiro acesso, troque a senha em Configurações > Meu perfil.`;
      el('eq-acesso-ok').innerHTML = `<b>${esc(r?.mensagem || 'Pronto.')}</b> Envie estes dados para a pessoa:
        <pre id="eq-msg">${esc(msg)}</pre>
        <button type="button" class="btn sec peq" onclick="navigator.clipboard.writeText(document.getElementById('eq-msg').innerText).then(() => toast('Mensagem copiada.'))">Copiar mensagem</button>`;
      el('eq-acesso-ok').hidden = false;
      toast(r?.mensagem || 'Acesso criado.');
    } catch (err) { toast('Não foi possível criar o acesso: ' + err.message, 'err'); }
    finally { carregando(false); }
  }

  // ── minha senha ──
  async function trocarSenha(){
    if (!DB.online) { toast('No modo demonstração não há senha.', 'err'); return; }
    const a = el('mp-senha1').value, b = el('mp-senha2').value;
    if (a.length < 8) { toast('A senha precisa ter pelo menos 8 caracteres.', 'err'); return; }
    if (a !== b) { toast('As duas senhas não são iguais.', 'err'); return; }
    try {
      carregando(true);
      await DB.auth.novaSenha(a);
      el('mp-senha1').value = el('mp-senha2').value = '';
      toast('Senha alterada.');
    } catch (err) { toast('Erro ao alterar a senha: ' + err.message, 'err'); }
    finally { carregando(false); }
  }

  return { aba, carregar, carregarAssinatura, removerAssinatura, salvarPerfil, carregarImgClinica, removerImgClinica, salvarClinica, testarImpressao,
           novoMembro, editarMembro, papelMudou, fecharMembro, salvarMembro, gerarSenha, criarAcesso, trocarSenha };
})();

document.addEventListener('DOMContentLoaded', APP.iniciar);
