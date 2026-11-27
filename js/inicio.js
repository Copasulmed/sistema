// ══════════════════════════════════════════════════════
// HOJE — tela inicial: poucos números do dia, a agenda de hoje e os
// pacientes abertos por último (guardados neste navegador, por usuário).
// Médico vê a própria agenda; secretária vê a da clínica toda.
// ══════════════════════════════════════════════════════
const INICIO = (() => {
  const el = id => document.getElementById(id);
  const chaveRecentes = () => 'recentes:' + (APP.eu?.id || 'x');
  const hhmm = d => `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;

  function saudacao(){
    const h = new Date().getHours();
    const primeiro = (APP.eu?.nome || '').replace(/^(dra?\.?)\s+/i, '').split(' ')[0];
    const tit = APP.eu?.papel === 'medico' ? (/^dra/i.test(APP.eu.nome) ? 'Dra. ' : 'Dr. ') : '';
    return `${h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}, ${tit}${primeiro}`;
  }

  function kpi(rotulo, valor, detalhe = ''){
    return `<div class="kpi"><div class="kpi-rot">${esc(rotulo)}</div><div class="kpi-val">${valor}</div>${detalhe ? `<div class="kpi-det">${detalhe}</div>` : ''}</div>`;
  }

  async function carregar(){
    const hoje = new Date();
    const data = hoje.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    el('hj-data').textContent = data.charAt(0).toUpperCase() + data.slice(1);
    el('hj-ola').textContent = saudacao();
    const meus = APP.eu.papel === 'medico';
    el('hj-lista-tit').textContent = meus ? 'Sua agenda de hoje' : 'Agenda da clínica hoje';
    el('hj-kpis').innerHTML = Array.from({ length: 4 }, () => `<div class="kpi"><span class="sk" style="width:50%"></span><span class="sk alto" style="width:30%"></span></div>`).join('');
    el('hj-lista').innerHTML = esqueleto(4, 3);
    recentes();

    try {
      const d0 = new Date(hoje); d0.setHours(0,0,0,0);
      const d1 = new Date(d0); d1.setDate(d1.getDate() + 1);
      const s0 = new Date(d0); s0.setDate(s0.getDate() - ((s0.getDay() + 6) % 7));
      const s1 = new Date(s0); s1.setDate(s1.getDate() + 7);
      const filtro = meus ? APP.eu.id : null;
      const [doDia, daSemana, laudos] = await Promise.all([
        DB.agenda.listar(d0.toISOString(), d1.toISOString(), filtro),
        DB.agenda.listar(s0.toISOString(), s1.toISOString(), filtro),
        meus ? DB.laudos.listar({ limite: 500 }).catch(() => []) : Promise.resolve(null),
      ]);
      const agora = Date.now();
      const proximo = doDia.find(a => new Date(a.inicio).getTime() + a.duracao_min * 60000 > agora);
      const restantes = doDia.filter(a => new Date(a.inicio).getTime() > agora).length;
      let prox = '—', proxDet = 'Nenhum horário pela frente hoje';
      if (proximo) {
        const ini = new Date(proximo.inicio), min = Math.round((ini.getTime() - agora) / 60000);
        prox = hhmm(ini);
        proxDet = esc(proximo.paciente?.nome || '') + (min > 0 ? ` · em ${min < 60 ? min + ' min' : Math.floor(min / 60) + ' h ' + (min % 60 ? (min % 60) + ' min' : '')}` : ' · em andamento');
      }
      const mes = hoje.toISOString().slice(0, 7);
      el('hj-kpis').innerHTML =
        kpi('Agendamentos hoje', doDia.length, restantes ? `${restantes} ainda por vir` : (doDia.length ? 'Todos já passaram' : 'Dia livre')) +
        kpi('Próximo', prox, proxDet) +
        kpi('Nesta semana', daSemana.length, 'segunda a domingo') +
        (laudos ? kpi('Seus laudos no mês', laudos.filter(l => l.medico_id === APP.eu.id && (l.data_exame || '').startsWith(mes)).length, hoje.toLocaleDateString('pt-BR', { month: 'long' }))
                : kpi('Equipe', APP.equipe.filter(m => m.ativo && m.papel === 'medico').length, 'médicos ativos'));
      el('hj-kpis').removeAttribute('aria-busy');

      el('hj-lista').innerHTML = doDia.length ? `<ul class="hj-ag">${doDia.map(a => {
        const ini = new Date(a.inicio), fim = ini.getTime() + a.duracao_min * 60000;
        const estado = fim < agora ? 'passou' : ini.getTime() <= agora ? 'agora' : '';
        const m = AGENDA.medico(a.medico_id);
        return `<li class="${estado}">
          <div class="hj-hora"><b>${hhmm(ini)}</b><span>${a.duracao_min} min</span></div>
          <span class="hj-cor" style="background:${esc(m?.cor || 'var(--acento)')}"></span>
          <div class="hj-quem">${avatar(a.paciente?.nome, '', a.paciente?.foto)}<div><b>${esc(a.paciente?.nome || 'Paciente')}</b>
            <span>${esc([a.tipo, meus ? '' : m?.nome, a.observacao].filter(Boolean).join(' · ') || '—')}</span></div></div>
          ${estado === 'agora' ? '<span class="selo">agora</span>' : ''}
          <button type="button" class="btn sec peq" onclick="FICHA.abrir('${a.paciente_id}')">Ficha</button>
        </li>`;
      }).join('')}</ul>` : `<div class="vazio-grande"><b>Nenhum agendamento hoje.</b><span>Use “Novo agendamento” ou abra a agenda para marcar.</span></div>`;
    } catch (err) {
      el('hj-kpis').innerHTML = '';
      el('hj-lista').innerHTML = `<div class="vazio erro">Erro ao carregar o dia: ${esc(err.message)}</div>`;
    }
  }

  // ── pacientes abertos por último ──
  function lembrar(p){
    try {
      const l = JSON.parse(localStorage.getItem(chaveRecentes()) || '[]').filter(x => x.id !== p.id);
      l.unshift({ id: p.id, nome: p.nome, foto: p.foto || null, quando: Date.now() });
      localStorage.setItem(chaveRecentes(), JSON.stringify(l.slice(0, 8)));
    } catch {}
  }
  function lerRecentes(){ try { return JSON.parse(localStorage.getItem(chaveRecentes()) || '[]'); } catch { return []; } }
  function recentes(){
    const l = lerRecentes();
    el('hj-recentes').innerHTML = l.length ? `<ul class="hj-rec">${l.map(p => `
      <li><button type="button" onclick="FICHA.abrir('${p.id}')">${avatar(p.nome, '', p.foto)}<span class="nome">${esc(p.nome)}</span>
        <small>${tempoAtras(p.quando)}</small></button></li>`).join('')}</ul>`
      : `<div class="vazio">As fichas que você abrir aparecem aqui.</div>`;
  }
  function tempoAtras(t){
    const min = Math.round((Date.now() - t) / 60000);
    if (min < 1) return 'agora';
    if (min < 60) return `há ${min} min`;
    const h = Math.round(min / 60);
    if (h < 24) return `há ${h} h`;
    const d = Math.round(h / 24);
    return d === 1 ? 'ontem' : `há ${d} dias`;
  }

  return { carregar, lembrar, lerRecentes };
})();
