// ══════════════════════════════════════════════════════
// FRASES DO LAUDO — editor do modelo do médico logado.
//
// Trabalha num rascunho (cópia do modelo em uso). Nada muda nos laudos até
// "Salvar modelo"; laudos já salvos guardam o próprio texto e não mudam.
// Formato das seções/frases: o mesmo de js/frases.js.
// ══════════════════════════════════════════════════════
const EDFRASES = (() => {
  const el = id => document.getElementById(id);
  const clone = o => JSON.parse(JSON.stringify(o));
  let rasc = [];        // seções em edição
  let sel = 0;          // seção aberta
  let sujo = false;

  const parteDe = s => s.porLado ? 'membro' : s.final ? 'fim' : 'inicio';
  const PARTES = { inicio: 'No início do laudo', membro: 'Em cada membro (direito/esquerdo)', fim: 'No fim do laudo' };
  const PARTES_CURTO = { inicio: 'início', membro: 'por membro', fim: 'fim' };
  const contaEscolhas = t => (String(t || '').match(/\([^()]*\/[^()]*\)/g) || []).length;

  function marcarSujo(v = true){
    sujo = v;
    el('fe-sujo').hidden = !sujo;
  }
  function carregar(){
    if (!sujo) { rasc = clone(MODELO_LAUDO.secoes()); sel = Math.min(sel, rasc.length - 1); if (sel < 0) sel = 0; }
    el('fe-sub').textContent = 'Doppler venoso de membros inferiores · ' + (MODELO_LAUDO.proprio() ? 'modelo personalizado por você' : 'modelo original');
    render();
  }

  // ── lista de seções ──
  function renderLista(){
    el('fe-secoes').innerHTML = rasc.map((s, i) => `
      <li class="${i === sel ? 'on' : ''}">
        <button type="button" class="fe-sec-abrir" onclick="EDFRASES.escolher(${i})">
          <span class="fe-sec-nome">${esc(s.titulo || '(sem nome)')}</span>
          <span class="fe-sec-info">${PARTES_CURTO[parteDe(s)]} · ${s.opcoes.length} frase${s.opcoes.length === 1 ? '' : 's'}</span>
        </button>
        <span class="fe-mover">
          <button type="button" class="btn-icone" title="Subir" onclick="EDFRASES.moverSecao(${i},-1)" ${i === 0 ? 'disabled' : ''}><i class="ti ti-chevron-up"></i></button>
          <button type="button" class="btn-icone" title="Descer" onclick="EDFRASES.moverSecao(${i},1)" ${i === rasc.length - 1 ? 'disabled' : ''}><i class="ti ti-chevron-down"></i></button>
        </span>
      </li>`).join('');
  }

  // ── editor da seção ──
  function renderEditor(){
    const box = el('fe-editor');
    const s = rasc[sel];
    if (!s) { box.innerHTML = `<div class="vazio-grande"><b>Nenhuma seção.</b><span>Use “Nova seção” para começar.</span></div>`; return; }
    const codigos = s.opcoes.map(o => o.c).filter(Boolean);
    const optCod = (atual, vazio) => `<option value="">${vazio}</option>` + codigos.map(c => `<option value="${esc(c)}"${c === atual ? ' selected' : ''}>${esc(c)}</option>`).join('');
    const normalAtual = s.normal ? s.normal + (s.normalCont != null ? '|' + s.normalCont : '') : '';
    const optNormal = `<option value="">Nenhuma (não entra no “Exame normal”)</option>` + s.opcoes.filter(o => o.c).map(o =>
      o.conts && o.conts.length
        ? o.conts.map((t, k) => `<option value="${esc(o.c)}|${k}"${normalAtual === o.c + '|' + k ? ' selected' : ''}>${esc(o.c)} … ${esc(t.slice(0, 50))}${t.length > 50 ? '…' : ''}</option>`).join('')
        : `<option value="${esc(o.c)}"${normalAtual === o.c ? ' selected' : ''}>${esc(o.c)}) ${esc(o.t.slice(0, 50))}${o.t.length > 50 ? '…' : ''}</option>`
    ).join('');

    box.innerHTML = `
      <div class="fe-topo"><h2 id="fe-tit">${esc(s.titulo || '(sem nome)')}</h2>
        <button type="button" class="btn sec perigo peq" onclick="EDFRASES.excluirSecao()">Excluir seção</button></div>
      <div class="grade-pac">
        <label class="col-2">Nome da seção na tela<input value="${esc(s.titulo)}" oninput="EDFRASES.setSec('titulo', this.value)"></label>
        <label class="col-2"><span class="rotulo">Título impresso no laudo <span class="dica-campo">em maiúsculas</span></span>
          <input value="${esc(s.cab)}" oninput="EDFRASES.setSec('cab', this.value)" onblur="this.value = this.value.toUpperCase(); EDFRASES.setSec('cab', this.value)"></label>
        <label class="col-2">Onde aparece<select onchange="EDFRASES.setParte(this.value)">
          ${Object.entries(PARTES).map(([k, v]) => `<option value="${k}"${parteDe(s) === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
        <label class="col-2"><span class="rotulo">Título de grupo <span class="dica-campo">opcional, impresso antes desta seção</span></span>
          <input value="${esc(s.grupo || '')}" placeholder="Ex.: COMPETÊNCIA - SISTEMA SUPERFICIAL:" oninput="EDFRASES.setSec('grupo', this.value)" onblur="this.value = this.value.toUpperCase(); EDFRASES.setSec('grupo', this.value)"></label>
        <label class="col-2">Frase que já vem escolhida<select onchange="EDFRASES.setSec('padrao', this.value)">${optCod(s.padrao, 'Nenhuma')}</select></label>
        <label class="col-2">Frase usada no “Exame normal”<select onchange="EDFRASES.setNormal(this.value)">${optNormal}</select></label>
      </div>
      <div class="fe-dica"><b>Escolhas dentro da frase:</b> escreva entre parênteses separando por barra, ex.: <code>(leve/moderado/severo)</code>.
        Na tela do laudo vira botões. Parênteses sem barra, como <code>(varizes pélvicas?)</code>, saem como texto.</div>
      <div class="fe-frases-cab"><h3>Frases</h3><span class="sub">${s.opcoes.length} no total</span></div>
      <div class="fe-frases">${s.opcoes.map((o, i) => frase(o, i, s.opcoes.length)).join('')}</div>
      <button type="button" class="btn sec" onclick="EDFRASES.novaFrase()">Nova frase</button>`;
  }

  function frase(o, i, n){
    const corpo = o.veias ? `
        <label>Nome na lista<input value="${esc(o.t)}" oninput="EDFRASES.setOp(${i}, 't', this.value)"></label>
        <p class="nota">Esta frase é montada sozinha a partir das veias que o médico marca como insuficientes. Veias já marcadas ao escolher:</p>
        <div class="veias">${VEIAS_PROFUNDAS.map(v => `<label class="check"><input type="checkbox" ${o.veias.includes(v) ? 'checked' : ''} onchange="EDFRASES.setVeia(${i}, '${v}', this.checked)"> ${esc(v)}</label>`).join('')}</div>`
      : `
        <label><span class="rotulo">${o.conts ? 'Começo da frase' : 'Texto'} <span class="dica-campo" id="fe-esc-${i}">${escolhasTxt(o.t)}</span></span>
          <textarea rows="${Math.min(6, Math.max(2, Math.ceil((o.t || '').length / 95)))}" oninput="EDFRASES.setOp(${i}, 't', this.value)">${esc(o.t)}</textarea></label>
        ${o.conts ? `<div class="fe-conts"><div class="mini-lbl">Continuações (o médico escolhe uma)</div>
          ${o.conts.map((t, k) => `<div class="fe-cont"><span class="fe-cont-n">…</span>
            <textarea rows="2" oninput="EDFRASES.setCont(${i}, ${k}, this.value)">${esc(t)}</textarea>
            <button type="button" class="btn-icone" title="Remover continuação" onclick="EDFRASES.removerCont(${i}, ${k})"><i class="ti ti-x"></i></button></div>`).join('')}
          <button type="button" class="link-add" onclick="EDFRASES.novaCont(${i})">+ continuação</button></div>`
        : `<button type="button" class="link-add" onclick="EDFRASES.novaCont(${i})">+ dividir em começo e continuações</button>`}`;
    return `<div class="fe-frase">
      <div class="fe-frase-cab">
        <label class="fe-cod"><span class="mini-lbl">Código</span><input value="${esc(o.c)}" maxlength="10" oninput="EDFRASES.setOp(${i}, 'c', this.value.trim())"></label>
        <span class="espaco"></span>
        <button type="button" class="btn-icone" title="Subir" onclick="EDFRASES.moverFrase(${i},-1)" ${i === 0 ? 'disabled' : ''}><i class="ti ti-chevron-up"></i></button>
        <button type="button" class="btn-icone" title="Descer" onclick="EDFRASES.moverFrase(${i},1)" ${i === n - 1 ? 'disabled' : ''}><i class="ti ti-chevron-down"></i></button>
        <button type="button" class="btn-icone perigo" title="Excluir frase" onclick="EDFRASES.excluirFrase(${i})"><i class="ti ti-trash"></i></button>
      </div>${corpo}
    </div>`;
  }
  const escolhasTxt = t => { const n = contaEscolhas(t); return n ? `${n} escolha${n > 1 ? 's' : ''} na frase` : ''; };

  function render(){ renderLista(); renderEditor(); }

  // ── ações: seção ──
  function escolher(i){ sel = i; render(); el('fe-editor').scrollIntoView({ block: 'nearest' }); }
  function setSec(campo, v){
    const s = rasc[sel];
    if (campo === 'grupo') { if (v.trim()) s.grupo = v; else delete s.grupo; }
    else if (campo === 'padrao') { if (v) s.padrao = v; else delete s.padrao; }
    else s[campo] = v;
    if (campo === 'titulo') { el('fe-tit').textContent = v || '(sem nome)'; renderLista(); }
    marcarSujo();
  }
  function setParte(p){
    const s = rasc[sel];
    s.porLado = p === 'membro';
    if (p === 'fim') s.final = true; else delete s.final;
    marcarSujo(); render();
  }
  function setNormal(v){
    const s = rasc[sel];
    if (!v) { delete s.normal; delete s.normalCont; }
    else { const [c, k] = v.split('|'); s.normal = c; if (k != null) s.normalCont = +k; else delete s.normalCont; }
    marcarSujo();
  }
  function novaSecao(){
    rasc.splice(sel + 1, 0, { id: 's' + Date.now().toString(36), titulo: 'Nova seção', cab: 'NOVA SEÇÃO', porLado: false, opcoes: [{ c: 'A', t: '' }] });
    sel = sel + 1;
    marcarSujo(); render();
    el('fe-editor').querySelector('input')?.select();
  }
  function excluirSecao(){
    const s = rasc[sel];
    if (!confirm(`Excluir a seção “${s.titulo}” e as ${s.opcoes.length} frases dela?\n\nSó vale depois de “Salvar modelo”.`)) return;
    rasc.splice(sel, 1); sel = Math.max(0, sel - 1);
    marcarSujo(); render();
  }
  function moverSecao(i, d){
    const j = i + d; if (j < 0 || j >= rasc.length) return;
    [rasc[i], rasc[j]] = [rasc[j], rasc[i]];
    if (sel === i) sel = j; else if (sel === j) sel = i;
    marcarSujo(); render();
  }

  // ── ações: frase ──
  function proximoCodigo(s){
    const usados = new Set(s.opcoes.map(o => o.c));
    for (let k = 0; k < 26; k++) { const c = String.fromCharCode(65 + k); if (!usados.has(c)) return c; }
    let n = 1; while (usados.has('X' + n)) n++; return 'X' + n;
  }
  function novaFrase(){
    const s = rasc[sel];
    s.opcoes.push({ c: proximoCodigo(s), t: '' });
    marcarSujo(); renderEditor(); renderLista();
    const ts = el('fe-editor').querySelectorAll('.fe-frase textarea'); ts[ts.length - 1]?.focus();
  }
  function setOp(i, campo, v){
    const s = rasc[sel], o = s.opcoes[i];
    if (campo === 'c' && o.c !== v) {
      // Mantém "já vem escolhida"/"Exame normal" apontando para a mesma frase.
      if (s.padrao === o.c) s.padrao = v;
      if (s.normal === o.c) s.normal = v;
    }
    o[campo] = v;
    if (campo === 't') { const e = el('fe-esc-' + i); if (e) e.textContent = escolhasTxt(v); }
    marcarSujo();
  }
  function setVeia(i, veia, on){
    const o = rasc[sel].opcoes[i];
    o.veias = o.veias.filter(v => v !== veia); if (on) o.veias.push(veia);
    marcarSujo();
  }
  function excluirFrase(i){
    const s = rasc[sel], o = s.opcoes[i];
    if (!confirm(`Excluir a frase ${o.c}?`)) return;
    s.opcoes.splice(i, 1);
    if (s.padrao === o.c) delete s.padrao;
    if (s.normal === o.c) { delete s.normal; delete s.normalCont; }
    marcarSujo(); render();
  }
  function moverFrase(i, d){
    const l = rasc[sel].opcoes, j = i + d; if (j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]];
    marcarSujo(); renderEditor();
  }
  function novaCont(i){
    const o = rasc[sel].opcoes[i];
    if (!o.conts) o.conts = [];
    o.conts.push('');
    marcarSujo(); renderEditor();
    const fr = el('fe-editor').querySelectorAll('.fe-frase')[i];
    const ts = fr?.querySelectorAll('.fe-cont textarea'); ts?.[ts.length - 1]?.focus();
  }
  function setCont(i, k, v){ rasc[sel].opcoes[i].conts[k] = v; marcarSujo(); }
  function removerCont(i, k){
    const s = rasc[sel], o = s.opcoes[i];
    o.conts.splice(k, 1);
    if (!o.conts.length) delete o.conts;
    if (s.normal === o.c) { if (!o.conts) delete s.normalCont; else if (s.normalCont >= o.conts.length) s.normalCont = 0; }
    marcarSujo(); renderEditor();
  }

  // ── salvar ──
  function validar(){
    const erros = [];
    if (!rasc.length) erros.push('O modelo precisa de pelo menos uma seção.');
    rasc.forEach((s, i) => {
      const nome = s.titulo?.trim() || `Seção ${i + 1}`;
      if (!s.titulo?.trim()) erros.push(`${nome}: falta o nome.`);
      if (!s.cab?.trim()) erros.push(`${nome}: falta o título impresso.`);
      if (!s.opcoes.length) erros.push(`${nome}: precisa de pelo menos uma frase.`);
      const vistos = new Set();
      s.opcoes.forEach((o, k) => {
        if (!o.c) erros.push(`${nome}: a frase nº ${k + 1} está sem código.`);
        else if (vistos.has(o.c)) erros.push(`${nome}: o código “${o.c}” aparece duas vezes.`);
        vistos.add(o.c);
        if (!o.veias && !String(o.t || '').trim()) erros.push(`${nome}: a frase ${o.c || 'nº ' + (k + 1)} está vazia.`);
      });
    });
    return erros;
  }
  function limpo(){
    // Tira continuações vazias e espaços sobrando antes de gravar.
    const l = clone(rasc);
    l.forEach(s => {
      s.titulo = s.titulo.trim(); s.cab = s.cab.trim().toUpperCase();
      if (s.grupo) s.grupo = s.grupo.trim().toUpperCase();
      s.opcoes.forEach(o => {
        o.t = String(o.t || '').trim();
        if (o.conts) { o.conts = o.conts.map(t => t.trim()).filter(Boolean); if (!o.conts.length) delete o.conts; }
      });
      const cods = s.opcoes.map(o => o.c);
      if (s.padrao && !cods.includes(s.padrao)) delete s.padrao;
      if (s.normal && !cods.includes(s.normal)) { delete s.normal; delete s.normalCont; }
    });
    return l;
  }
  async function salvar(){
    const erros = validar();
    if (erros.length) { alert('Corrija antes de salvar:\n\n• ' + erros.slice(0, 12).join('\n• ') + (erros.length > 12 ? `\n… e mais ${erros.length - 12}.` : '')); return; }
    try {
      carregando(true);
      const l = limpo();
      await DB.modelos.salvar(MODELO_LAUDO.CHAVE, l, APP.eu.id);
      MODELO_LAUDO.definir(l);
      rasc = clone(l);
      marcarSujo(false);
      carregar();
      toast('Modelo salvo. Os próximos laudos já usam estas frases.');
    } catch (err) { toast('Erro ao salvar: ' + err.message, 'err'); }
    finally { carregando(false); }
  }
  function descartar(){
    if (sujo && !confirm('Descartar as alterações que ainda não foram salvas?')) return;
    marcarSujo(false); carregar();
  }
  async function restaurar(){
    if (!confirm('Voltar ao modelo original (MODELO LAUDAR)?\n\nSuas seções e frases personalizadas serão apagadas. Laudos já salvos não mudam.')) return;
    try {
      carregando(true);
      await DB.modelos.excluir(MODELO_LAUDO.CHAVE);
      MODELO_LAUDO.voltarOriginal();
      marcarSujo(false); sel = 0; carregar();
      toast('Modelo original restaurado.');
    } catch (err) { toast('Erro: ' + err.message, 'err'); }
    finally { carregando(false); }
  }

  window.addEventListener('beforeunload', ev => { if (sujo) { ev.preventDefault(); ev.returnValue = ''; } });

  return { carregar, escolher, setSec, setParte, setNormal, novaSecao, excluirSecao, moverSecao, novaFrase, setOp, setVeia, excluirFrase,
           moverFrase, novaCont, setCont, removerCont, salvar, descartar, restaurar, sujo: () => sujo };
})();
