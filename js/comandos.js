// ══════════════════════════════════════════════════════
// BUSCA GLOBAL (Ctrl+K / ⌘K), ATALHOS DE TECLADO E TEMA CLARO/ESCURO
// ══════════════════════════════════════════════════════

// ── Tema ──
const TEMA = (() => {
  const atual = () => document.documentElement.dataset.tema === 'escuro' ? 'escuro' : 'claro';
  function aplicar(t){
    document.documentElement.dataset.tema = t;
    try { localStorage.setItem('tema', t); } catch {}
    const ico = document.getElementById('tema-ico');
    if (ico) ico.className = 'ti ' + (t === 'escuro' ? 'ti-sun' : 'ti-moon');
  }
  const alternar = () => aplicar(atual() === 'escuro' ? 'claro' : 'escuro');
  document.addEventListener('DOMContentLoaded', () => aplicar(atual()));
  return { aplicar, alternar, atual };
})();

// ── Paleta de comandos ──
const CMD = (() => {
  const el = id => document.getElementById(id);
  const normal = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  let itens = [];       // { grupo, rotulo, detalhe, ico, atalho, acao }
  let sel = 0;
  let timer = null;
  let pedido = 0;

  // Ações disponíveis (as de médico só aparecem para médico).
  function acoes(){
    const med = APP.ehMedico();
    const l = [
      { rotulo: 'Novo agendamento', ico: 'calendar-plus', acao: () => { APP.irPara('agenda'); AGENDA.novo(); } },
      { rotulo: 'Novo paciente', ico: 'user-plus', acao: () => { FICHA.lista(); FICHA.novo(); } },
      APP.temLaudo() && { rotulo: 'Novo laudo por frases', ico: 'file-plus', acao: () => { APP.irPara('laudo'); LAUDO.limpar(); } },
      { rotulo: 'Hoje', detalhe: 'Ir para', ico: 'layout-dashboard', acao: () => APP.irPara('inicio') },
      { rotulo: 'Agenda', detalhe: 'Ir para', ico: 'calendar', acao: () => APP.irPara('agenda') },
      { rotulo: 'Pacientes', detalhe: 'Ir para', ico: 'users', acao: () => FICHA.lista() },
      med && { rotulo: 'Laudos salvos', detalhe: 'Ir para', ico: 'files', acao: () => APP.irPara('laudos') },
      APP.temLaudo() && { rotulo: 'Frases do laudo', detalhe: 'Editar modelo', ico: 'text-plus', acao: () => APP.irPara('frases') },
      { rotulo: 'Configurações', detalhe: 'Ir para', ico: 'settings', acao: () => APP.irPara('config') },
      APP.eu?.admin && { rotulo: 'Equipe', detalhe: 'Configurações', ico: 'users-group', acao: () => { APP.irPara('config'); AJUSTES.aba('equipe'); } },
      { rotulo: TEMA.atual() === 'escuro' ? 'Usar tema claro' : 'Usar tema escuro', ico: TEMA.atual() === 'escuro' ? 'sun' : 'moon', acao: () => TEMA.alternar() },
    ];
    return l.filter(Boolean).map(a => ({ grupo: 'Ações', ...a }));
  }

  function abrir(){
    if (!APP.eu || document.getElementById('tela-app').hidden) return;
    const d = el('cmd');
    if (d.open) { el('cmd-q').select(); return; }
    el('cmd-q').value = '';
    d.showModal();
    el('cmd-q').focus();
    filtrar();
  }
  function fechar(){ el('cmd').close(); }

  function filtrar(){
    const q = el('cmd-q').value.trim();
    const nq = normal(q);
    const lista = acoes().filter(a => !nq || normal(a.rotulo + ' ' + (a.detalhe || '')).includes(nq));
    // Sem busca: mostra os pacientes abertos por último.
    const recentes = !q ? INICIO.lerRecentes().slice(0, 5).map(p => ({ grupo: 'Abertos recentemente', rotulo: p.nome, avatar: p.nome, foto: p.foto, acao: () => FICHA.abrir(p.id) })) : [];
    itens = [...recentes, ...lista];
    sel = 0;
    render();
    clearTimeout(timer);
    if (q.length >= 2) {
      const meu = ++pedido;
      timer = setTimeout(async () => {
        try {
          const ps = await DB.pacientes.listar(q, 7);
          if (meu !== pedido) return;
          const pacs = ps.map(p => ({ grupo: 'Pacientes', rotulo: p.nome, avatar: p.nome, foto: p.foto,
            detalhe: [p.data_nasc ? idadeDe(p.data_nasc) : '', p.cpf ? fmtCpf(p.cpf) : '', p.convenio || ''].filter(Boolean).join(' · '),
            acao: () => FICHA.abrir(p.id) }));
          itens = [...pacs, ...lista];
          sel = 0;
          render();
        } catch {}
      }, 160);
    }
  }

  function render(){
    const box = el('cmd-lista');
    if (!itens.length) { box.innerHTML = `<div class="cmd-vazio">Nada encontrado. Tente o nome completo ou o CPF.</div>`; return; }
    let grupo = '', h = '';
    itens.forEach((it, i) => {
      if (it.grupo !== grupo) { grupo = it.grupo; h += `<div class="cmd-grupo">${esc(grupo)}</div>`; }
      h += `<button type="button" role="option" class="cmd-item${i === sel ? ' sel' : ''}" aria-selected="${i === sel}" data-i="${i}"
              onmousemove="CMD.marcar(${i})" onclick="CMD.executar(${i})">
        ${it.avatar ? avatar(it.avatar, 'p', it.foto) : `<span class="cmd-ico"><i class="ti ti-${it.ico}"></i></span>`}
        <span class="cmd-rot">${esc(it.rotulo)}</span>
        ${it.detalhe ? `<span class="cmd-det">${esc(it.detalhe)}</span>` : ''}
      </button>`;
    });
    box.innerHTML = h;
    box.querySelector('.sel')?.scrollIntoView({ block: 'nearest' });
  }
  function marcar(i){ if (i !== sel) { sel = i; render(); } }
  function executar(i){
    const it = itens[i]; if (!it) return;
    fechar();
    // Fecha qualquer outra janela aberta antes de mudar de tela.
    document.querySelectorAll('dialog[open]').forEach(d => d.close());
    it.acao();
  }
  function tecla(ev){
    if (ev.key === 'ArrowDown') { ev.preventDefault(); sel = Math.min(itens.length - 1, sel + 1); render(); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); sel = Math.max(0, sel - 1); render(); }
    else if (ev.key === 'Enter') { ev.preventDefault(); executar(sel); }
  }

  // ── atalhos globais ──
  const digitando = t => t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  document.addEventListener('keydown', ev => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); abrir(); return; }
    if (ev.ctrlKey || ev.metaKey || ev.altKey || digitando(ev.target) || document.querySelector('dialog[open]')) return;
    if (ev.key === '/') { ev.preventDefault(); abrir(); return; }
    // Agenda: ← → muda o período, T = hoje, D/S = dia/semana, N = novo agendamento.
    if (!document.getElementById('tela-agenda').hidden) {
      const k = ev.key.toLowerCase();
      if (ev.key === 'ArrowLeft') AGENDA.mover(-1);
      else if (ev.key === 'ArrowRight') AGENDA.mover(1);
      else if (k === 't') AGENDA.hoje();
      else if (k === 'd') AGENDA.setVisao('dia');
      else if (k === 's') AGENDA.setVisao('semana');
      else if (k === 'n') AGENDA.novo();
    }
  });

  return { abrir, fechar, filtrar, tecla, marcar, executar };
})();
