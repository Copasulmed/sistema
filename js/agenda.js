// ══════════════════════════════════════════════════════
// AGENDA — visão de dia (uma coluna por médico) e de semana (seg–sáb).
// Clique num horário livre para agendar; clique num agendamento para editar.
// ══════════════════════════════════════════════════════
const AGENDA = (() => {
  const HORA_INI = 7, HORA_FIM = 20;        // faixa exibida
  const PX_HORA = 64;                       // altura de 1 hora na grade
  const PASSO_MIN = 15;                     // arredondamento do clique
  const TIPOS = ['Consulta','Retorno','Exame','Doppler','Procedimento','Avaliação'];
  const DIAS = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];

  const el = id => document.getElementById(id);
  let visao = 'dia';
  let dataRef = inicioDoDia(new Date());
  let filtroMedico = '';                    // '' = todos
  let itens = [];
  let editando = null;                      // agendamento aberto no modal
  let pacModal = null;                      // paciente escolhido no modal
  let timerBusca = null;

  function inicioDoDia(d){ const x = new Date(d); x.setHours(0,0,0,0); return x; }
  function somaDias(d, n){ const x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function segunda(d){ const x = inicioDoDia(d); const w = x.getDay(); return somaDias(x, w === 0 ? -6 : 1 - w); }
  const isoDia = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const hhmm = d => `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
  const medicos = () => APP.equipe.filter(m => m.papel === 'medico' && m.ativo);
  const medico = id => APP.equipe.find(m => m.id === id);
  const corDe = id => medico(id)?.cor || '#1f6b45';

  function dias(){
    if (visao === 'dia') return [dataRef];
    const s = segunda(dataRef);
    return [0,1,2,3,4,5].map(i => somaDias(s, i));
  }

  // ── navegação ──
  function init(){
    if (!el('ag-medico').options.length) {
      el('ag-medico').innerHTML = `<option value="">Todos os médicos</option>` +
        medicos().map(m => `<option value="${m.id}">${esc(m.nome)}${m.especialidade ? ' — ' + esc(m.especialidade) : ''}</option>`).join('');
      if (APP.eu.papel === 'medico') filtroMedico = APP.eu.id;
      el('ag-medico').value = filtroMedico;
      el('ag-tipos').innerHTML = TIPOS.map(t => `<option value="${t}">`).join('');
    }
    marcarVisao();
    carregar();
  }
  function setVisao(v){ visao = v; marcarVisao(); carregar(); }
  function marcarVisao(){ ['dia','semana'].forEach(v => el('ag-v-' + v).classList.toggle('on', visao === v)); }
  function mover(n){ dataRef = somaDias(dataRef, n * (visao === 'dia' ? 1 : 7)); carregar(); }
  function hoje(){ dataRef = inicioDoDia(new Date()); carregar(); }
  function irData(v){ if (v) { dataRef = new Date(v + 'T00:00:00'); carregar(); } }
  function setMedico(v){ filtroMedico = v; carregar(); }

  async function carregar(){
    const ds = dias();
    const de = ds[0], ate = somaDias(ds[ds.length-1], 1);
    el('ag-data').value = isoDia(dataRef);
    const tit = dataRef.toLocaleDateString('pt-BR', { weekday:'long', day:'2-digit', month:'long', year:'numeric' });
    el('ag-titulo').textContent = visao === 'dia'
      ? tit.charAt(0).toUpperCase() + tit.slice(1)
      : `${de.toLocaleDateString('pt-BR', { day:'2-digit', month:'short' })} – ${ds[ds.length-1].toLocaleDateString('pt-BR', { day:'2-digit', month:'short', year:'numeric' })}`;
    try {
      itens = await DB.agenda.listar(de.toISOString(), ate.toISOString(), filtroMedico || null);
      render();
    } catch (err) { el('ag-grade').innerHTML = `<div class="vazio erro">Erro ao carregar a agenda: ${esc(err.message)}</div>`; }
  }

  // ── grade ──
  // Colunas: no dia com "todos", uma por médico; senão, uma por dia.
  function colunas(){
    const ds = dias();
    if (visao === 'dia' && !filtroMedico) {
      const ms = medicos();
      return (ms.length ? ms : [{ id:'', nome:'—' }]).map(m => ({ dia: ds[0], medicoId: m.id, titulo: m.nome, sub: m.especialidade || '' }));
    }
    return ds.map(d => ({ dia: d, medicoId: filtroMedico, titulo: `${DIAS[d.getDay()]} ${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}`,
                          sub: '', hoje: isoDia(d) === isoDia(new Date()) }));
  }

  // Agendamentos que se sobrepõem ficam lado a lado.
  function faixas(lista){
    const ord = lista.slice().sort((a,b) => a.ini - b.ini);
    const fim = [];
    ord.forEach(a => { let f = fim.findIndex(t => t <= a.ini); if (f < 0) { f = fim.length; fim.push(0); } fim[f] = a.fim; a.faixa = f; });
    ord.forEach(a => { a.nFaixas = Math.max(...ord.filter(b => b.ini < a.fim && b.fim > a.ini).map(b => b.faixa)) + 1; });
    return ord;
  }

  function render(){
    const cols = colunas();
    const altura = (HORA_FIM - HORA_INI) * PX_HORA;
    let h = `<div class="ag-cab"><div class="ag-hcol"></div>` +
      cols.map(c => `<div class="ag-ccab${c.hoje ? ' hoje' : ''}"><b>${esc(c.titulo)}</b>${c.sub ? `<span>${esc(c.sub)}</span>` : ''}</div>`).join('') + `</div>`;
    h += `<div class="ag-corpo"><div class="ag-hcol">` +
      Array.from({ length: HORA_FIM - HORA_INI }, (_, i) => `<div class="ag-hora" style="height:${PX_HORA}px">${String(HORA_INI + i).padStart(2,'0')}:00</div>`).join('') + `</div>`;
    cols.forEach((c, ci) => {
      const doDia = itens.filter(a => isoDia(new Date(a.inicio)) === isoDia(c.dia) && (!c.medicoId || a.medico_id === c.medicoId))
        .map(a => { const d = new Date(a.inicio); const ini = (d.getHours() - HORA_INI) * 60 + d.getMinutes(); return { a, ini, fim: ini + a.duracao_min }; });
      h += `<div class="ag-col" style="height:${altura}px" data-col="${ci}" onclick="AGENDA.cliqueGrade(event, ${ci})">`;
      faixas(doDia).forEach(x => {
        const a = x.a, top = x.ini / 60 * PX_HORA, alt = Math.max(18, a.duracao_min / 60 * PX_HORA - 2);
        const larg = 100 / x.nFaixas, cor = corDe(a.medico_id), d = new Date(a.inicio);
        h += `<div class="ag-item${alt < 44 ? ' curto' : ''}" style="top:${top}px;height:${alt}px;left:calc(${x.faixa * larg}% + 2px);width:calc(${larg}% - 4px);border-left-color:${cor};background:${cor}1a"
                  onclick="event.stopPropagation();AGENDA.abrir('${a.id}')" title="${esc(a.paciente?.nome || '')}">
          <div class="ag-item-h">${hhmm(d)}${a.tipo ? ' · ' + esc(a.tipo) : ''}</div>
          <div class="ag-item-n">${avatar(a.paciente?.nome, 'mini', a.paciente?.foto)}${esc(a.paciente?.nome || 'Paciente')}</div>
          ${visao === 'semana' && !filtroMedico ? `<div class="ag-item-m">${esc(medico(a.medico_id)?.nome || '')}</div>` : ''}
        </div>`;
      });
      h += `</div>`;
    });
    h += `</div>`;
    const g = el('ag-grade');
    g.style.setProperty('--ncols', cols.length);
    g.innerHTML = h;
    // Linha de "agora" no dia de hoje.
    const agora = new Date();
    cols.forEach((c, ci) => {
      if (isoDia(c.dia) !== isoDia(agora)) return;
      const min = (agora.getHours() - HORA_INI) * 60 + agora.getMinutes();
      if (min < 0 || min > (HORA_FIM - HORA_INI) * 60) return;
      const linha = document.createElement('div');
      linha.className = 'ag-agora'; linha.style.top = (min / 60 * PX_HORA) + 'px';
      g.querySelector(`[data-col="${ci}"]`).appendChild(linha);
    });
    el('ag-vazio').hidden = itens.length > 0;
  }

  function cliqueGrade(ev, ci){
    const c = colunas()[ci];
    const y = ev.clientY - ev.currentTarget.getBoundingClientRect().top;
    let min = Math.floor(y / PX_HORA * 60 / PASSO_MIN) * PASSO_MIN;
    const d = new Date(c.dia); d.setHours(HORA_INI, 0, 0, 0); d.setMinutes(d.getMinutes() + min);
    novo({ inicio: d, medico_id: c.medicoId || (APP.eu.papel === 'medico' ? APP.eu.id : '') });
  }

  // ── modal ──
  function preencherMedicos(sel){
    el('agm-medico').innerHTML = `<option value="">— escolha —</option>` + medicos().map(m => `<option value="${m.id}">${esc(m.nome)}</option>`).join('');
    el('agm-medico').value = sel || '';
  }
  function novo({ inicio = null, medico_id = '', paciente = null } = {}){
    editando = null;
    const d = inicio || (() => { const x = new Date(); x.setMinutes(Math.ceil(x.getMinutes() / PASSO_MIN) * PASSO_MIN, 0, 0); return x; })();
    el('agm-titulo').textContent = 'Novo agendamento';
    preencherMedicos(medico_id || filtroMedico || (APP.eu.papel === 'medico' ? APP.eu.id : ''));
    el('agm-data').value = isoDia(d); el('agm-hora').value = hhmm(d);
    el('agm-duracao').value = '30'; el('agm-tipo').value = ''; el('agm-obs').value = '';
    setPaciente(paciente);
    el('agm-excluir').hidden = true; el('agm-ficha').hidden = !paciente;
    el('ag-modal').showModal();
    if (!paciente) el('agm-pac-busca').focus();
  }
  function abrir(id){
    const a = itens.find(x => x.id === id); if (!a) return;
    editando = a;
    const d = new Date(a.inicio);
    el('agm-titulo').textContent = 'Agendamento';
    preencherMedicos(a.medico_id);
    el('agm-data').value = isoDia(d); el('agm-hora').value = hhmm(d);
    el('agm-duracao').value = String(a.duracao_min);
    if (!el('agm-duracao').value) { el('agm-duracao').insertAdjacentHTML('beforeend', `<option value="${a.duracao_min}">${a.duracao_min} min</option>`); el('agm-duracao').value = String(a.duracao_min); }
    el('agm-tipo').value = a.tipo || ''; el('agm-obs').value = a.observacao || '';
    setPaciente(a.paciente || { id: a.paciente_id, nome: 'Paciente' });
    el('agm-excluir').hidden = false; el('agm-ficha').hidden = false;
    el('ag-modal').showModal();
  }
  function fechar(){ el('ag-modal').close(); }

  function setPaciente(p){
    pacModal = p;
    el('agm-pac-escolhido').hidden = !p;
    el('agm-pac-busca-box').hidden = !!p;
    el('agm-pac-sug').hidden = true;
    el('agm-rapido').hidden = true;
    el('agm-pac-busca').value = '';
    if (p) {
      const tel = p.whatsapp || p.telefone;
      el('agm-pac-escolhido').innerHTML = `${avatar(p.nome, 'g', p.foto)}<div style="flex:1;min-width:0"><b>${esc(p.nome)}</b><span>${[p.data_nasc ? idadeDe(p.data_nasc) : '', tel || ''].filter(Boolean).map(esc).join(' · ')}</span></div>
        <button type="button" class="btn-link" onclick="AGENDA.trocarPaciente()">Trocar</button>`;
    }
  }
  function trocarPaciente(){ setPaciente(null); el('agm-pac-busca').focus(); }
  function buscarPaciente(){
    clearTimeout(timerBusca);
    const q = el('agm-pac-busca').value.trim();
    const box = el('agm-pac-sug');
    if (q.length < 2) { box.hidden = true; return; }
    timerBusca = setTimeout(async () => {
      try {
        const ps = await DB.pacientes.listar(q, 8);
        box.innerHTML = ps.map(p => `<button type="button" onclick="AGENDA.escolherPaciente('${p.id}')"><b>${esc(p.nome)}</b>
            <span>${[p.data_nasc ? 'nasc. ' + fmtData(p.data_nasc) : '', p.whatsapp || p.telefone || ''].filter(Boolean).map(esc).join(' · ')}</span></button>`).join('') +
          `<button type="button" class="sug-novo" onclick="AGENDA.cadastroRapido()"><b>+ Cadastrar “${esc(q)}”</b><span>Cria a ficha só com nome e telefone; o resto se completa depois.</span></button>`;
        box.hidden = false;
      } catch { box.hidden = true; }
    }, 200);
  }
  async function escolherPaciente(id){ const p = await DB.pacientes.obter(id); if (p) setPaciente(p); }
  // Cadastro rápido: nome + WhatsApp, o resto da ficha se completa depois.
  function cadastroRapido(){
    el('agm-rap-nome').value = el('agm-pac-busca').value.trim();
    el('agm-rap-tel').value = '';
    el('agm-pac-sug').hidden = true;
    el('agm-rapido').hidden = false;
    el('agm-rap-tel').focus();
  }
  async function criarRapido(){
    const nome = el('agm-rap-nome').value.trim();
    if (!nome) { toast('Informe o nome.', 'err'); return; }
    try {
      setPaciente(await DB.pacientes.salvar({ nome, whatsapp: el('agm-rap-tel').value }));
      el('agm-rapido').hidden = true;
      toast('Ficha criada para ' + nome + '.');
    } catch (err) { toast('Erro ao cadastrar: ' + err.message, 'err'); }
  }

  async function salvar(){
    if (!pacModal?.id) { toast('Escolha o paciente.', 'err'); return; }
    const medicoId = el('agm-medico').value;
    if (!medicoId) { toast('Escolha o médico.', 'err'); return; }
    const data = el('agm-data').value, hora = el('agm-hora').value;
    if (!data || !hora) { toast('Informe data e hora.', 'err'); return; }
    const inicio = new Date(`${data}T${hora}:00`);
    const dur = +el('agm-duracao').value;
    // Aviso de choque de horário com o mesmo médico.
    try {
      const dia0 = inicioDoDia(inicio), dia1 = somaDias(dia0, 1);
      const doDia = await DB.agenda.listar(dia0.toISOString(), dia1.toISOString(), medicoId);
      const fim = inicio.getTime() + dur * 60000;
      const choque = doDia.find(a => a.id !== editando?.id && new Date(a.inicio).getTime() < fim && new Date(a.inicio).getTime() + a.duracao_min * 60000 > inicio.getTime());
      if (choque && !confirm(`${medico(medicoId)?.nome || 'O médico'} já tem ${choque.paciente?.nome || 'um paciente'} às ${hhmm(new Date(choque.inicio))}.\n\nAgendar mesmo assim (encaixe)?`)) return;
      carregando(true);
      await DB.agenda.salvar({ id: editando?.id, paciente_id: pacModal.id, medico_id: medicoId, inicio: inicio.toISOString(), duracao_min: dur,
                               tipo: el('agm-tipo').value.trim(), observacao: el('agm-obs').value.trim() });
      fechar();
      toast(editando ? 'Agendamento atualizado.' : 'Agendado.');
      if (!el('tela-agenda').hidden) { dataRef = visao === 'dia' ? inicioDoDia(inicio) : dataRef; await carregar(); }
      FICHA.recarregar();
    } catch (err) { toast('Erro ao salvar: ' + err.message, 'err'); }
    finally { carregando(false); }
  }
  async function excluir(){
    if (!editando) return;
    if (!confirm(`Desmarcar ${editando.paciente?.nome || 'o paciente'} em ${fmtDataHora(editando.inicio)}?\n\nO agendamento será apagado.`)) return;
    try { await DB.agenda.excluir(editando.id); fechar(); toast('Agendamento desmarcado.'); await carregar(); FICHA.recarregar(); }
    catch (err) { toast('Erro: ' + err.message, 'err'); }
  }
  function abrirFicha(){ const id = pacModal?.id; fechar(); if (id) FICHA.abrir(id); }

  return { init, setVisao, mover, hoje, irData, setMedico, carregar, cliqueGrade, novo, abrir, fechar, salvar, excluir, abrirFicha,
           trocarPaciente, buscarPaciente, escolherPaciente, cadastroRapido, criarRapido, medico };
})();
