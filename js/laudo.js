// ══════════════════════════════════════════════════════
// LAUDO POR FRASES — tela "Novo laudo"
//
// Estado: estado[secaoId][lado] = [ entrada, … ]  (lado 'G' = seção geral)
// entrada = { codigo, cont, vars:{índice:valor}, veias:[…], textoEditado }
// O texto da frase é editável direto; o que for digitado fica em
// textoEditado (trocar a letra/continuação/escolha recomeça da frase-base).
// ══════════════════════════════════════════════════════
const LAUDO = (() => {
  const SEC = () => MODELO_LAUDO.secoes();
  const LADO_NOME = { D:'Membro Inferior Direito', E:'Membro Inferior Esquerdo' };
  const RX_VAR = /\(([^()]*\/[^()]*)\)/g;   // só parênteses COM barra são escolhas
  const RX_PENDENTE = /\.\.\.$|\([^()]*\/[^()]*\)/;

  let lado = 'B';
  const estado = {};
  let laudoId = null;      // laudo salvo aberto (null = novo)
  let laudoMedico = null;  // médico autor do laudo aberto (assina e é o único que altera)
  let nomeSalvo = '';
  let paciente = null;     // paciente da ficha ligado a este laudo
  let timerBusca = null;

  const el = id => document.getElementById(id);
  const getLados = () => lado==='B' ? ['D','E'] : [lado];
  const secao = id => SEC().find(x=>x.id===id);
  const opcao = (sec,codigo) => sec.opcoes.find(o=>o.c===codigo);
  const lista = (secId,l) => { estado[secId] = estado[secId]||{}; return estado[secId][l] = estado[secId][l] || []; };
  const ladoDe = (sec,l) => sec.porLado ? l : 'G';
  const vazia = () => ({ codigo:'', cont:null, vars:{}, veias:[], textoEditado:null });

  // ── texto das frases ──
  function textoBase(sec, e){
    const o = opcao(sec, e.codigo);
    if (!o) return '';
    if (o.veias) {
      const ins = VEIAS_PROFUNDAS.filter(v => (e.veias||[]).includes(v));
      const ok  = VEIAS_PROFUNDAS.filter(v => !ins.includes(v));
      const partes = [];
      if (ok.length)  partes.push(ok.length>1 ? 'As veias '+BANCO.juntar(ok)+' '+BANCO.semRefluxo
                                              : 'A veia '+ok[0]+' '+BANCO.semRefluxo.replace('não demonstram refluxos','não demonstra refluxo'));
      if (ins.length) partes.push(ins.length>1 ? 'As veias '+BANCO.juntar(ins)+' estão insuficientes.' : 'A veia '+ins[0]+' está insuficiente.');
      return partes.join(' ');
    }
    if (o.conts) return (e.cont==null || e.cont==='') ? o.t + ' ...' : o.t + ' ' + o.conts[e.cont];
    return o.t;
  }
  // Sem escolha, o "(a/b)" continua no texto — o médico vê que falta decidir.
  function aplicarVars(texto, vars){
    let i = -1;
    return texto.replace(RX_VAR, m => { i++; const v = vars[i]; return (v!==undefined && v!=='') ? v : m; });
  }
  function varsDe(texto){
    const out = [];
    texto.replace(RX_VAR, (m, inner) => { out.push(inner.split('/').map(a=>a.trim())); return m; });
    return out;
  }
  // "(direito/esquerdo)" já sai escolhido conforme o membro.
  function autoVars(e, sec, l){
    e.vars = {};
    const ref = l==='G' ? lado : l;
    const nomeLado = ref==='D' ? 'direito' : (ref==='E' ? 'esquerdo' : null);
    if (!nomeLado) return;
    varsDe(textoBase(sec,e)).forEach((alts,i) => {
      const auto = alts.find(a => a.toLowerCase() === nomeLado);
      if (auto) e.vars[i] = auto;
    });
  }
  function textoResolvido(sec, e){
    if (!e.codigo) return '';
    if (e.textoEditado != null) return e.textoEditado;
    return aplicarVars(textoBase(sec,e), e.vars||{});
  }
  function novaEntrada(sec, l, codigo, cont){
    const o = opcao(sec, codigo);
    const e = { codigo, cont: cont==null ? (o && o.conts && o.conts.length===1 ? 0 : null) : cont,
                vars:{}, veias: o && o.veias ? o.veias.slice() : [], textoEditado:null };
    autoVars(e, sec, l);
    return e;
  }

  // ── ações das frases ──
  function setCodigo(secId, l, i, codigo){
    const sec = secao(secId), arr = lista(secId,l);
    if (!codigo) arr.splice(i,1); else arr[i] = novaEntrada(sec, l, codigo);
    render();
  }
  function setCont(secId, l, i, cont){
    const sec = secao(secId), e = lista(secId,l)[i];
    e.cont = cont==='' ? null : +cont;
    e.textoEditado = null;
    autoVars(e, sec, l);
    render();
  }
  function setVar(secId, l, i, idx, valor){
    const e = lista(secId,l)[i];
    e.vars[idx] = valor; e.textoEditado = null;
    render();
  }
  function toggleVeia(secId, l, i, veia, on){
    const e = lista(secId,l)[i];
    e.veias = (e.veias||[]).filter(v=>v!==veia);
    if (on) e.veias.push(veia);
    e.textoEditado = null;
    render();
  }
  function setTexto(secId, l, i, valor){ lista(secId,l)[i].textoEditado = valor; }
  function addFrase(secId, l){ lista(secId,l).push(vazia()); render(); }
  function setLado(l){
    lado = l;
    SEC().filter(s=>!s.porLado).forEach(sec => lista(sec.id,'G').forEach(e => { if (e.codigo && e.textoEditado==null) autoVars(e, sec, 'G'); }));
    marcarLado();
    render();
  }
  function marcarLado(){ ['D','E','B'].forEach(x => el('lv-lado-'+x).classList.toggle('on', lado===x)); }

  function aplicarPadroes(){
    SEC().filter(s=>s.padrao).forEach(sec => {
      const arr = lista(sec.id,'G');
      if (!arr.some(e=>e.codigo)) { arr.length = 0; arr.push(novaEntrada(sec, 'G', sec.padrao)); }
    });
  }
  // Preenche as seções ainda vazias com a frase normal. Calibre "(normal/…)"
  // já sai "normal", e a frase "Também foi observada presença de
  // varicosidades…" (que no modelo vem junto da continuação sem refluxo)
  // sai do exame normal.
  function exameNormal(){
    SEC().filter(s=>s.normal).forEach(sec => {
      (sec.porLado ? getLados() : ['G']).forEach(l => {
        const arr = lista(sec.id, l);
        if (arr.some(e=>e.codigo)) return;
        const e = novaEntrada(sec, l, sec.normal, sec.normalCont);
        varsDe(textoBase(sec,e)).forEach((alts,k) => { if (alts.includes('normal')) e.vars[k] = 'normal'; });
        const t = aplicarVars(textoBase(sec,e), e.vars);
        const corte = t.indexOf(' Também foi observada presença de varicosidades');
        if (corte > 0) e.textoEditado = t.slice(0, corte);
        arr.length = 0; arr.push(e);
      });
    });
    render();
  }

  // ── tela ──
  function render(){
    const cont = el('lv-secoes');
    const entrada = (sec, l, e, i) => {
      const o = opcao(sec, e.codigo);
      const a = `'${sec.id}','${l}',${i}`;
      const opts = ['<option value="">— não incluir —</option>'].concat(
        sec.opcoes.map(op => `<option value="${op.c}"${op.c===e.codigo?' selected':''}>${op.c}) ${esc(op.t.slice(0,85))}${op.t.length>85?'…':''}</option>`)
      ).join('');
      let h = `<div class="entrada"><select onchange="LAUDO.setCodigo(${a},this.value)">${opts}</select>`;
      if (o && o.conts) {
        h += `<select class="cont" onchange="LAUDO.setCont(${a},this.value)">` +
          ['<option value="">… escolha a continuação</option>'].concat(
            o.conts.map((t,k) => `<option value="${k}"${e.cont===k?' selected':''}>… ${esc(t.slice(0,95))}${t.length>95?'…':''}</option>`)
          ).join('') + `</select>`;
      }
      if (o && o.veias) {
        h += `<div class="veias"><span class="mini-lbl">Insuficientes:</span>` + VEIAS_PROFUNDAS.map(v =>
          `<label class="check"><input type="checkbox" ${(e.veias||[]).includes(v)?'checked':''} onchange="LAUDO.toggleVeia(${a},'${v}',this.checked)"> ${esc(v)}</label>`
        ).join('') + `</div>`;
      }
      if (o && e.textoEditado == null) {
        const vs = varsDe(textoBase(sec,e));
        if (vs.length) h += `<div class="vars">` + vs.map((alts,k) => `<span class="vargrp">` + alts.map(alt =>
          `<button type="button" class="varbtn${e.vars[k]===alt?' on':''}" data-v="${esc(alt)}" onclick="LAUDO.setVar(${a},${k},this.dataset.v)">${esc(alt)}</button>`
        ).join('') + `</span>`).join('') + `</div>`;
      }
      if (o) h += `<div class="frase" contenteditable="true" spellcheck="true" oninput="LAUDO.setTexto(${a},this.innerText)">${esc(textoResolvido(sec,e))}</div>`;
      return h + `</div>`;
    };
    const bloco = (sec, l) => {
      const arr = lista(sec.id, l);
      if (!arr.length) arr.push(vazia());
      return `<div class="secao"><div class="secao-tit">${esc(sec.titulo)}</div>
        ${arr.map((e,i) => entrada(sec, l, e, i)).join('')}
        ${arr.some(e=>e.codigo) ? `<button type="button" class="link-add" onclick="LAUDO.addFrase('${sec.id}','${l}')">+ outra frase</button>` : ''}
      </div>`;
    };
    let html = '';
    SEC().filter(s=>!s.porLado && !s.final).forEach(sec => { html += bloco(sec,'G'); });
    getLados().forEach(l => {
      html += `<div class="membro"><div class="membro-hdr">${LADO_NOME[l]}</div>`;
      SEC().filter(s=>s.porLado).forEach(sec => { html += bloco(sec,l); });
      html += `</div>`;
    });
    SEC().filter(s=>!s.porLado && s.final).forEach(sec => { html += bloco(sec,'G'); });
    cont.innerHTML = html;
  }

  const linhas = (sec, l) => lista(sec.id, ladoDe(sec,l)).filter(e=>e.codigo).map(e => textoResolvido(sec,e)).filter(Boolean);

  // Ordem do MODELO LAUDAR. Bilateral = uma página por membro, com
  // Indicação/Técnica/Análise/Perviedade na primeira e Outros achados/
  // Conclusão na última.
  function montarUnidades(){
    const par = (cab, ls) => ls.length ? cab + '\n' + ls.join('\n') : '';
    const inicio = SEC().filter(s=>!s.porLado && !s.final).map(sec => par(sec.cab, linhas(sec,'G'))).filter(Boolean);
    const fim    = SEC().filter(s=>!s.porLado &&  s.final).map(sec => par(sec.cab, linhas(sec,'G'))).filter(Boolean);
    const lados = getLados();
    const unidades = [];
    lados.forEach((l, idx) => {
      const membro = [];
      let grupoAberto = null;
      SEC().filter(s=>s.porLado).forEach(sec => {
        const ls = linhas(sec, l);
        if (!ls.length) return;
        const cab = (sec.grupo && sec.grupo !== grupoAberto) ? sec.grupo + '\n' + sec.cab : sec.cab;
        grupoAberto = sec.grupo || null;
        membro.push(par(cab, ls));
      });
      const partes = [];
      if (idx===0) partes.push(...inicio);
      if (membro.length) partes.push(LADO_NOME[l].toUpperCase() + '\n' + membro.join('\n\n'));
      if (idx===lados.length-1) partes.push(...fim);
      if (partes.length) unidades.push({ titulo: APP.eu.clinica?.titulo_laudo || BANCO.titulo, corpo: partes.join('\n\n') });
    });
    return unidades;
  }

  function gerar(){
    const pend = SEC().some(sec => (sec.porLado ? getLados() : ['G']).some(l =>
      lista(sec.id,l).some(e => e.codigo && RX_PENDENTE.test(textoResolvido(sec,e)))));
    const unidades = montarUnidades();
    if (!unidades.length) { toast('Escolha pelo menos uma frase antes de gerar.', 'err'); return; }
    mostrarPreview(unidades);
    if (pend) toast('Atenção: ficou escolha pendente ("..." ou opções entre parênteses) no texto.', 'err');
  }
  function mostrarPreview(unidades){
    el('lv-preview').innerHTML = unidades.map(p => `
      <div class="unit">
        <div class="unit-tit" contenteditable="true">${esc(p.titulo)}</div>
        <div class="unit-corpo" contenteditable="true" spellcheck="true">${esc(p.corpo)}</div>
      </div>`).join('');
    el('lv-preview-wrap').hidden = false;
    el('lv-preview-wrap').scrollIntoView({ behavior:'smooth', block:'start' });
  }
  const lerEditado = () => Array.from(document.querySelectorAll('#lv-preview .unit')).map(u => ({
    titulo: u.querySelector('.unit-tit').innerText.trim(),
    corpo:  u.querySelector('.unit-corpo').innerText.trim(),
  }));

  function dadosTela(){
    const unidades = lerEditado();
    if (!unidades.length) { toast('Gere o texto primeiro.', 'err'); return null; }
    return {
      id: laudoId, paciente_id: paciente?.id || null,
      paciente_nome: el('lv-nome').value.trim(), data_exame: el('lv-data').value || null,
      idade: el('lv-idade').value.trim(), convenio: el('lv-convenio').value.trim(),
      lado, estado: JSON.parse(JSON.stringify(estado)), unidades,
    };
  }
  function copiar(){
    const u = lerEditado(); if (!u.length) return;
    navigator.clipboard.writeText(u.map(x => x.titulo + '\n\n' + x.corpo).join('\n\n\n'))
      .then(() => toast('Texto copiado.')).catch(() => toast('Não foi possível copiar.', 'err'));
  }
  function imprimir(){ const d = dadosTela(); if (d) IMPRESSAO.imprimir(d, APP.perfilImpressao(laudoMedico || APP.eu.id)); }
  function baixarWord(){ const d = dadosTela(); if (d) WORD.baixarLaudo(d, APP.perfilImpressao(laudoMedico || APP.eu.id)); }

  async function salvar(){
    const d = dadosTela(); if (!d) return;
    if (!d.paciente_nome) { toast('Informe o nome do paciente.', 'err'); el('lv-nome').focus(); return; }
    if (laudoMedico && laudoMedico !== APP.eu.id) {
      const autor = APP.equipe.find(m => m.id === laudoMedico)?.nome || 'outro médico';
      if (!confirm(`Este laudo é de ${autor} e só ele(a) pode alterá-lo.

OK = salvar uma cópia como laudo NOVO seu
Cancelar = não salvar`)) return;
      d.id = null; laudoMedico = null;
    }
    if (laudoId && d.paciente_nome !== nomeSalvo) {
      // Trocou o nome com um laudo salvo aberto: quase sempre é o próximo
      // paciente sem ter clicado em Limpar — não sobrescrever o anterior.
      if (confirm(`Este laudo já está salvo para "${nomeSalvo}".\n\nOK = salvar como NOVO laudo de "${d.paciente_nome}"\nCancelar = corrigir o nome no laudo já salvo`)) { d.id = null; }
    }
    try {
      carregando(true);
      // Todo laudo fica numa ficha de paciente: liga a um já cadastrado com o
      // mesmo nome (se o médico confirmar) ou cria a ficha.
      if (!paciente || paciente.nome !== d.paciente_nome) {
        const iguais = (await DB.pacientes.listar(d.paciente_nome, 20)).filter(p => p.nome.trim().toLowerCase() === d.paciente_nome.toLowerCase());
        let p = null;
        if (iguais.length) {
          carregando(false);
          const x = iguais[0];
          if (confirm(`Já existe a ficha de "${x.nome}"${x.data_nasc ? ' (nasc. ' + fmtData(x.data_nasc) + ')' : ''}${x.cpf ? ' — CPF ' + fmtCpf(x.cpf) : ''}.\n\nOK = salvar o laudo nessa ficha\nCancelar = criar uma ficha nova`)) p = x;
          carregando(true);
        }
        paciente = p || await DB.pacientes.salvar({ nome: d.paciente_nome, convenio: d.convenio });
        d.paciente_id = paciente.id;
      }
      const salvo = await DB.laudos.salvar(d);
      laudoId = salvo.id; nomeSalvo = salvo.paciente_nome; laudoMedico = salvo.medico_id || APP.eu.id;
      mostrarEditando(); mostrarPaciente();
      toast(d.id ? 'Laudo atualizado.' : 'Laudo salvo na ficha de ' + paciente.nome + '.');
    } catch (err) {
      toast('Erro ao salvar: ' + err.message, 'err');
    } finally { carregando(false); }
  }

  function mostrarEditando(){
    const b = el('lv-editando');
    b.hidden = !laudoId;
    const autor = laudoMedico && laudoMedico !== APP.eu.id ? APP.equipe.find(m => m.id === laudoMedico)?.nome : '';
    b.innerHTML = !laudoId ? '' : autor
      ? `Laudo de <b>${esc(nomeSalvo)}</b> feito por <b>${esc(autor)}</b> — você pode imprimir; ao salvar, vira um laudo novo seu.`
      : `Laudo salvo — as alterações aqui atualizam o laudo de <b>${esc(nomeSalvo)}</b>. Use “Limpar” para começar outro paciente.`;
    el('lv-titulo').textContent = laudoId ? 'Editar laudo' : 'Novo laudo';
  }
  function mostrarPaciente(){
    const c = el('lv-pac-chip');
    c.hidden = !paciente;
    if (paciente) c.innerHTML = `<i class="ti ti-id"></i> Ficha: <a href="#" onclick="FICHA.abrir('${paciente.id}');return false">${esc(paciente.nome)}</a>`;
  }

  // ── paciente: busca na ficha enquanto digita ──
  function buscarPaciente(){
    if (paciente && el('lv-nome').value.trim() !== paciente.nome) { paciente = null; mostrarPaciente(); }
    clearTimeout(timerBusca);
    const q = el('lv-nome').value.trim();
    const box = el('lv-pac-sug');
    if (q.length < 2 || paciente) { box.hidden = true; return; }
    timerBusca = setTimeout(async () => {
      try {
        const ps = await DB.pacientes.listar(q, 8);
        box.innerHTML = ps.map(p => `<button type="button" onmousedown="LAUDO.escolherPaciente('${p.id}')">
          <b>${esc(p.nome)}</b><span>${[p.data_nasc ? 'nasc. ' + fmtData(p.data_nasc) : '', p.cpf ? 'CPF ' + fmtCpf(p.cpf) : ''].filter(Boolean).join(' · ')}</span></button>`).join('');
        box.hidden = !ps.length;
      } catch { box.hidden = true; }
    }, 200);
  }
  function fecharSugestoes(){ setTimeout(() => { el('lv-pac-sug').hidden = true; }, 150); }
  async function escolherPaciente(id){
    const p = await DB.pacientes.obter(id);
    if (p) usarPaciente(p);
    el('lv-pac-sug').hidden = true;
  }
  function usarPaciente(p){
    paciente = p;
    el('lv-nome').value = p.nome;
    if (p.data_nasc) el('lv-idade').value = idadeDe(p.data_nasc);
    if (p.convenio && !el('lv-convenio').value) el('lv-convenio').value = p.convenio;
    mostrarPaciente();
  }

  // ── ciclo de vida ──
  function limpar(){
    Object.keys(estado).forEach(k => delete estado[k]);
    laudoId = null; laudoMedico = null; nomeSalvo = ''; paciente = null; lado = 'B';
    ['lv-nome','lv-idade','lv-convenio'].forEach(id => { el(id).value = ''; });
    el('lv-data').value = hojeISO();
    el('lv-preview-wrap').hidden = true;
    el('lv-preview').innerHTML = '';
    aplicarPadroes(); marcarLado(); mostrarEditando(); mostrarPaciente(); render();
  }
  // Abrir a tela: continua o laudo em andamento, se houver.
  function init(){
    if (!el('lv-data').value) el('lv-data').value = hojeISO();
    aplicarPadroes(); marcarLado(); mostrarEditando(); mostrarPaciente(); render();
  }
  function novoParaPaciente(p){ limpar(); usarPaciente(p); }

  async function abrir(id){
    try {
      carregando(true);
      const l = await DB.laudos.obter(id);
      if (!l) { toast('Laudo não encontrado.', 'err'); return; }
      Object.keys(estado).forEach(k => delete estado[k]);
      Object.assign(estado, l.estado || {});
      lado = l.lado || 'B';
      laudoId = l.id; nomeSalvo = l.paciente_nome; laudoMedico = l.medico_id || null;
      paciente = l.paciente_id ? await DB.pacientes.obter(l.paciente_id) : null;
      el('lv-nome').value = l.paciente_nome || '';
      el('lv-data').value = l.data_exame || '';
      el('lv-idade').value = l.idade || '';
      el('lv-convenio').value = l.convenio || '';
      APP.irPara('laudo', true);
      marcarLado(); mostrarEditando(); mostrarPaciente(); render();
      if (l.unidades?.length) mostrarPreview(l.unidades);
      FICHA.recarregar();
    } catch (err) { toast('Erro ao abrir o laudo: ' + err.message, 'err'); }
    finally { carregando(false); }
  }

  return { init, limpar, setLado, setCodigo, setCont, setVar, setTexto, toggleVeia, addFrase, exameNormal,
           gerar, copiar, imprimir, baixarWord, salvar, abrir, buscarPaciente, fecharSugestoes, escolherPaciente, novoParaPaciente };
})();
