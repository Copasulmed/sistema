// ══════════════════════════════════════════════════════
// RECEITUÁRIO — abre pela ficha do paciente (só médicos).
// Itens: medicamento, quantidade, uso (via) e posologia; na impressão os
// itens são agrupados por uso ("USO ORAL", "USO TÓPICO"…).
// Tipos: simples, ou controle especial (2 vias, modelo da Portaria 344/98).
// ══════════════════════════════════════════════════════
const RECEITA = (() => {
  const USOS = ['Uso oral','Uso tópico','Uso sublingual','Uso injetável','Uso inalatório','Uso oftálmico','Uso otológico','Uso nasal','Uso retal','Uso vaginal','Uso externo'];
  const el = id => document.getElementById(id);
  let paciente = null;
  let atual = null;        // receita aberta (null = nova)
  let itens = [];

  const vazio = () => ({ medicamento: '', quantidade: '', uso: 'Uso oral', posologia: '' });
  const ehAutor = () => !atual || atual.medico_id === APP.eu.id;

  function nova(p, base = null){
    paciente = p; atual = null;
    itens = base ? base.itens.map(i => ({ ...i })) : [vazio()];
    el('rx-tipo').value = base?.tipo || 'simples';
    el('rx-orientacoes').value = base?.orientacoes || '';
    el('rx-data').value = hojeISO();
    mostrar();
  }
  async function abrir(id, p = null){
    try {
      const r = await DB.receitas.obter(id);
      if (!r) { toast('Receita não encontrada.', 'err'); return; }
      paciente = p || await DB.pacientes.obter(r.paciente_id);
      atual = r;
      itens = (r.itens || []).map(i => ({ ...i }));
      if (!itens.length) itens = [vazio()];
      el('rx-tipo').value = r.tipo; el('rx-orientacoes').value = r.orientacoes || ''; el('rx-data').value = r.data;
      mostrar();
    } catch (err) { toast('Erro ao abrir a receita: ' + err.message, 'err'); }
  }
  // Nova receita com os mesmos itens (ex.: renovar medicação contínua).
  function repetir(){ const base = atual; nova(paciente, base); toast('Cópia criada com data de hoje — confira e salve.'); }

  function mostrar(){
    const autor = atual ? APP.equipe.find(m => m.id === atual.medico_id) : null;
    el('rx-titulo').textContent = (atual ? 'Receita' : 'Nova receita') + ' — ' + paciente.nome;
    el('rx-info').textContent = atual ? `De ${fmtData(atual.data)}${autor ? ' · ' + autor.nome : ''}${ehAutor() ? '' : ' (só o autor altera)'}` : '';
    el('rx-excluir').hidden = !atual || !(ehAutor() || APP.eu.admin);
    el('rx-repetir').hidden = !atual;
    el('rx-salvar').hidden = !ehAutor();
    el('rx-usos').innerHTML = USOS.map(u => `<option value="${u}">`).join('');
    render();
    el('rx-modal').showModal();
  }
  function render(){
    el('rx-itens').innerHTML = itens.map((i, k) => `
      <div class="rx-ed-item">
        <div class="rx-ed-num">${k + 1}</div>
        <div class="rx-ed-campos">
          <div class="rx-ed-linha">
            <input placeholder="Medicamento e concentração (ex.: Losartana 50 mg)" value="${esc(i.medicamento)}" oninput="RECEITA.set(${k},'medicamento',this.value)">
            <input class="rx-ed-qtd" placeholder="Quantidade (ex.: 30 comprimidos)" value="${esc(i.quantidade)}" oninput="RECEITA.set(${k},'quantidade',this.value)">
            <input class="rx-ed-uso" list="rx-usos" value="${esc(i.uso)}" oninput="RECEITA.set(${k},'uso',this.value)" title="Via / uso">
          </div>
          <textarea rows="2" placeholder="Posologia (ex.: Tomar 1 comprimido pela manhã, uso contínuo.)" oninput="RECEITA.set(${k},'posologia',this.value)">${esc(i.posologia)}</textarea>
        </div>
        <button type="button" class="btn-icone" title="Remover item" onclick="RECEITA.remover(${k})"><i class="ti ti-trash"></i></button>
      </div>`).join('');
  }
  function set(k, campo, v){ itens[k][campo] = v; }
  function adicionar(){ itens.push(vazio()); render(); el('rx-itens').lastElementChild?.querySelector('input')?.focus(); }
  function remover(k){ itens.splice(k, 1); if (!itens.length) itens.push(vazio()); render(); }
  function fechar(){ el('rx-modal').close(); }

  function lerTela(){
    return { id: atual?.id, paciente_id: paciente.id, data: el('rx-data').value || hojeISO(), tipo: el('rx-tipo').value,
             itens: itens.filter(i => i.medicamento.trim()).map(i => ({ medicamento: i.medicamento.trim(), quantidade: i.quantidade.trim(), uso: (i.uso || 'Uso oral').trim(), posologia: i.posologia.trim() })),
             orientacoes: el('rx-orientacoes').value.trim() };
  }
  async function salvar(imprimirDepois = false){
    const r = lerTela();
    if (!r.itens.length && !r.orientacoes) { toast('Inclua pelo menos um medicamento ou orientação.', 'err'); return; }
    if (!ehAutor()) { if (imprimirDepois) imprimir(); return; }
    try {
      carregando(true);
      atual = await DB.receitas.salvar(r);
      toast('Receita salva.');
      mostrarInfo();
      FICHA.recarregar();
      if (imprimirDepois) imprimir();
    } catch (err) { toast('Erro ao salvar: ' + err.message, 'err'); }
    finally { carregando(false); }
  }
  function mostrarInfo(){ el('rx-titulo').textContent = 'Receita — ' + paciente.nome; el('rx-excluir').hidden = false; el('rx-repetir').hidden = false; }
  function imprimir(){
    const r = lerTela();
    if (!r.itens.length && !r.orientacoes) { toast('A receita está vazia.', 'err'); return; }
    IMPRESSAO.imprimirReceita(r, paciente, APP.perfilImpressao(atual?.medico_id || APP.eu.id));
  }
  async function excluir(){
    if (!atual) return;
    if (!confirm(`Excluir a receita de ${fmtData(atual.data)}?\n\nIsso não pode ser desfeito.`)) return;
    try { await DB.receitas.excluir(atual.id); fechar(); toast('Receita excluída.'); FICHA.recarregar(); }
    catch (err) { toast('Erro ao excluir: ' + err.message, 'err'); }
  }

  return { nova, abrir, repetir, set, adicionar, remover, fechar, salvar, imprimir, excluir };
})();
