// ══════════════════════════════════════════════════════
// IMPRESSÃO / PDF — laudo e receita
//
// Monta a folha A4 num iframe escondido e abre a janela de impressão do
// navegador (lá dá para escolher a impressora ou "Salvar como PDF").
//
// Cabeçalho (Configurações > Clínica e impressão), igual para laudo e receita:
//  - Papel timbrado: imagem da folha A4 inteira atrás de todas as páginas,
//    com margens de topo/rodapé para o texto não cair em cima do desenho.
//  - Logo: logo + nome da clínica/médico no topo e texto de rodapé.
// Cabeçalho e rodapé repetem em todas as páginas (thead/tfoot de tabela).
// ══════════════════════════════════════════════════════
const IMPRESSAO = (() => {
  // Título de seção: linha curta toda em maiúsculas (vale para seções criadas pelo médico).
  const ehTitulo = t => t.length <= 70 && /[A-ZÁ-Ú]/.test(t) && t === t.toUpperCase() && /^[A-ZÀ-Ü0-9 ()\-–\/:.,]+$/.test(t);
  const crmTxt = pf => pf.crm ? 'CRM ' + String(pf.crm).replace(/^CRM\s*/i, '') : '';

  function corpoHtml(texto){
    return texto.split(/\n{2,}/).map(par => '<p>' + par.split('\n').map(linha => {
      const t = linha.trim();
      return t && ehTitulo(t) ? `<b>${esc(t)}</b>` : esc(linha);
    }).join('<br>') + '</p>').join('');
  }
  function assinaturaHtml(pf){
    return `<div class="assin">
      ${pf.assinatura ? `<img src="${pf.assinatura}" alt="">` : '<div style="height:16mm"></div>'}
      <div class="linha"></div>
      <div class="nome">${esc(pf.nome || '')}</div>
      <div>${esc([crmTxt(pf), pf.especialidade || ''].filter(Boolean).join(' — '))}</div>
    </div>`;
  }

  // Folha com cabeçalho/rodapé da clínica em volta do conteúdo.
  function folha(tituloDoc, conteudo, pf, cssExtra = ''){
    const timbrado = !!pf.papel_timbrado;
    const topo   = timbrado ? (pf.margem_topo_mm ?? 40) : 10;
    // Sem timbrado, o rodapé da clínica fica fixo no pé de cada página; o espaço reservado evita que o texto passe por baixo dele.
    const rodape = timbrado ? (pf.margem_rodape_mm ?? 30) : (pf.rodape ? 22 : 8);
    const cab = timbrado ? '' : `<div class="cab">
        ${pf.logo ? `<img src="${pf.logo}" alt="">` : ''}
        <div class="cab-txt"><div class="cab-nome">${esc(pf.clinica || pf.nome || '')}</div>${pf.clinica && pf.nome ? `<div>${esc(pf.nome)}${pf.crm ? ' — ' + esc(crmTxt(pf)) : ''}</div>` : ''}</div>
      </div>`;
    const rod = timbrado || !pf.rodape ? '' : `<div class="rod">${esc(pf.rodape)}</div>`;
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(tituloDoc)}</title>
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 11pt; color: #111; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .fundo { position: fixed; top: 0; left: 0; width: 210mm; height: 297mm; z-index: -1; }
  table.folha { width: 100%; border-collapse: collapse; }
  table.folha > thead td, table.folha > tfoot td { padding: 0; }
  .esp-topo { height: ${topo}mm; } .esp-rod { height: ${rodape}mm; }
  .miolo { padding: 0 18mm; }
  .cab { display: flex; align-items: center; gap: 6mm; padding: 0 18mm 4mm; margin-bottom: 4mm; border-bottom: 1.2px solid #155e63; }
  .cab img { max-height: 20mm; max-width: 60mm; object-fit: contain; }
  .cab-txt { font-size: 9.5pt; color: #333; line-height: 1.4; }
  .cab-nome { font-size: 13pt; font-weight: bold; color: #0e4649; }
  .rod { position: fixed; left: 0; right: 0; bottom: 0; padding: 2.5mm 18mm 6mm; background: #fff; font-size: 8.5pt; color: #555; text-align: center; white-space: pre-line; }
  .rod::before { content: ''; position: absolute; top: 0; left: 18mm; right: 18mm; border-top: 1px solid #bbb; }
  .pagina + .pagina { break-before: page; page-break-before: always; }
  table.pac { width: 100%; border-collapse: collapse; margin: 2mm 0 6mm; border: 1px solid #999; }
  table.pac td { border: 1px solid #999; padding: 1.6mm 2.5mm; font-size: 10pt; vertical-align: top; }
  table.pac span { display: block; font-size: 7.5pt; color: #555; text-transform: uppercase; letter-spacing: .3px; }
  .tit { text-align: center; font-weight: bold; font-size: 12pt; margin: 0 0 5mm; letter-spacing: .3px; }
  .corpo p { margin: 0 0 3.2mm; text-align: justify; line-height: 1.45; }
  .assin { margin-top: 14mm; text-align: center; font-size: 10pt; break-inside: avoid; page-break-inside: avoid; }
  .assin img { max-height: 22mm; max-width: 70mm; display: block; margin: 0 auto -2mm; }
  .assin .linha { width: 70mm; border-top: 1px solid #333; margin: 0 auto 1.5mm; }
  .assin .nome { font-weight: bold; }
  ${cssExtra}
</style></head><body>
${timbrado ? `<img class="fundo" src="${pf.papel_timbrado}" alt="">` : ''}${rod}
<table class="folha">
  <thead><tr><td><div class="esp-topo"></div>${cab}</td></tr></thead>
  <tfoot><tr><td><div class="esp-rod"></div></td></tr></tfoot>
  <tbody><tr><td><div class="miolo">${conteudo}</div></td></tr></tbody>
</table>
</body></html>`;
  }

  // ── laudo ──
  function htmlLaudo(d, pf){
    const pac = `<table class="pac"><tr>
        <td style="width:46%"><span>Paciente</span>${esc(d.paciente_nome || '')}</td>
        <td><span>Data do exame</span>${d.data_exame ? fmtData(d.data_exame) : ''}</td>
        <td><span>Idade</span>${esc(d.idade || '')}</td>
        <td><span>Convênio</span>${esc(d.convenio || '')}</td>
      </tr></table>`;
    const paginas = d.unidades.map((u, i) => `
      <section class="pagina">${pac}
        <div class="tit">${esc(u.titulo)}</div>
        <div class="corpo">${corpoHtml(u.corpo)}</div>
        ${i === d.unidades.length - 1 ? assinaturaHtml(pf) : ''}
      </section>`).join('');
    return folha('Laudo — ' + (d.paciente_nome || ''), paginas, pf);
  }

  // ── receita ──
  // r = { data, tipo, itens:[{medicamento, quantidade, uso, posologia}], orientacoes }
  // p = paciente (nome, endereço…)
  const CSS_RECEITA = `
  .rx-pac { font-size: 11pt; margin: 0 0 6mm; line-height: 1.6; }
  .rx-uso { font-weight: bold; text-decoration: underline; margin: 5mm 0 2.5mm; font-size: 10.5pt; letter-spacing: .4px; }
  .rx-item { margin: 0 0 4mm; break-inside: avoid; page-break-inside: avoid; }
  .rx-linha { display: flex; align-items: baseline; gap: 2mm; font-weight: bold; }
  .rx-linha .pontos { flex: 1; border-bottom: 1px dotted #777; transform: translateY(-1mm); }
  .rx-linha .qtd { white-space: nowrap; font-weight: normal; }
  .rx-pos { margin: 1mm 0 0 6mm; white-space: pre-wrap; line-height: 1.45; }
  .rx-orient { margin-top: 7mm; white-space: pre-wrap; line-height: 1.5; }
  .rx-orient b { display: block; margin-bottom: 1mm; }
  .rx-data { margin-top: 10mm; text-align: right; }
  .rx-via { text-align: right; font-size: 9pt; font-weight: bold; color: #444; margin-bottom: 2mm; }
  .rx-box { border: 1px solid #555; padding: 2.5mm 3mm; font-size: 9.5pt; line-height: 1.55; margin-bottom: 5mm; }
  .rx-box .rx-box-tit { font-weight: bold; font-size: 8.5pt; letter-spacing: .4px; margin-bottom: 1mm; }
  .rx-rodape-ce { display: grid; grid-template-columns: 1fr 1fr; gap: 4mm; margin-top: 8mm; break-inside: avoid; page-break-inside: avoid; }
  .rx-rodape-ce .rx-box { min-height: 34mm; margin: 0; }
  .rx-campo { border-bottom: 1px solid #999; height: 5.2mm; }`;

  function prescricaoHtml(r){
    const ordem = [];
    const grupos = {};
    (r.itens || []).filter(i => (i.medicamento || '').trim()).forEach(i => {
      const u = (i.uso || 'Uso oral').trim();
      if (!grupos[u]) { grupos[u] = []; ordem.push(u); }
      grupos[u].push(i);
    });
    let n = 0;
    return ordem.map(u => `<div class="rx-uso">${esc(u.toUpperCase())}</div>` + grupos[u].map(i => `
      <div class="rx-item">
        <div class="rx-linha"><span>${++n}. ${esc(i.medicamento)}</span><span class="pontos"></span><span class="qtd">${esc(i.quantidade || '')}</span></div>
        ${i.posologia ? `<div class="rx-pos">${esc(i.posologia)}</div>` : ''}
      </div>`).join('')).join('') +
      (r.orientacoes ? `<div class="rx-orient"><b>Orientações:</b>${esc(r.orientacoes)}</div>` : '');
  }
  function dataExtenso(iso, pf){
    const d = new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
    return (pf.cidade ? pf.cidade + ', ' : '') + d + '.';
  }
  function enderecoPac(p){
    return [[p.endereco, p.numero].filter(Boolean).join(', '), p.complemento, p.bairro, [p.cidade, p.uf].filter(Boolean).join('/'), p.cep ? 'CEP ' + p.cep : '']
      .filter(Boolean).join(' — ');
  }

  function htmlReceita(r, p, pf){
    if (r.tipo === 'controle_especial') {
      // Modelo da Portaria SVS/MS 344/98: duas vias (farmácia e paciente).
      const via = (rotulo) => `
        <section class="pagina">
          <div class="tit">RECEITUÁRIO DE CONTROLE ESPECIAL</div>
          <div class="rx-via">${rotulo}</div>
          <div class="rx-box"><div class="rx-box-tit">IDENTIFICAÇÃO DO EMITENTE</div>
            ${esc(pf.nome || '')}${pf.crm ? ' — ' + esc(crmTxt(pf)) : ''}<br>
            ${esc(pf.clinica || '')}${pf.rodape ? '<br>' + esc(pf.rodape).replace(/\n/g, ' — ') : ''}${pf.cidade ? '<br>' + esc(pf.cidade) : ''}</div>
          <div class="rx-pac"><b>Paciente:</b> ${esc(p.nome || '')}<br><b>Endereço:</b> ${esc(enderecoPac(p)) || '______________________________________________'}</div>
          <div class="rx-prescricao">${prescricaoHtml(r)}</div>
          <div class="rx-data">${esc(dataExtenso(r.data, pf))}</div>
          ${assinaturaHtml(pf)}
          <div class="rx-rodape-ce">
            <div class="rx-box"><div class="rx-box-tit">IDENTIFICAÇÃO DO COMPRADOR</div>
              Nome:<div class="rx-campo"></div>Ident.: ______________ Órg. emissor: ______<br>End.:<div class="rx-campo"></div>Cidade: ______________ UF: ____ Tel.: ____________</div>
            <div class="rx-box"><div class="rx-box-tit">IDENTIFICAÇÃO DO FORNECEDOR</div>
              <br><br><div class="rx-campo"></div>Assinatura do farmacêutico<br><br>Data: ____/____/______</div>
          </div>
        </section>`;
      return folha('Receita — ' + (p.nome || ''), via('1ª via — Farmácia') + via('2ª via — Paciente'), pf, CSS_RECEITA);
    }
    const conteudo = `
      <section class="pagina">
        <div class="tit">RECEITUÁRIO</div>
        <div class="rx-pac"><b>Paciente:</b> ${esc(p.nome || '')}</div>
        <div class="rx-prescricao">${prescricaoHtml(r)}</div>
        <div class="rx-data">${esc(dataExtenso(r.data, pf))}</div>
        ${assinaturaHtml(pf)}
      </section>`;
    return folha('Receita — ' + (p.nome || ''), conteudo, pf, CSS_RECEITA);
  }

  function abrirImpressao(html){
    const antigo = document.getElementById('frame-impressao');
    if (antigo) antigo.remove();
    const fr = document.createElement('iframe');
    fr.id = 'frame-impressao';
    fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(fr);
    const doc = fr.contentDocument;
    doc.open(); doc.write(html); doc.close();
    // Espera as imagens (timbrado, logo, assinatura) antes de imprimir.
    Promise.all(Array.from(doc.images).map(im => im.complete ? 0 : new Promise(ok => { im.onload = im.onerror = ok; })))
      .then(() => setTimeout(() => { fr.contentWindow.focus(); fr.contentWindow.print(); }, 50));
  }

  return {
    imprimir: (d, pf) => abrirImpressao(htmlLaudo(d, pf || {})),
    imprimirReceita: (r, p, pf) => abrirImpressao(htmlReceita(r, p, pf || {})),
    html: htmlLaudo, htmlReceita,
    // Documentos de outros módulos (cirurgia plástica): mesma folha da clínica.
    folha, corpoHtml, dataExtenso, assinaturaHtml,
    imprimirDoc: (titulo, conteudo, pf, css = '') => abrirImpressao(folha(titulo, conteudo, pf || {}, css)),
  };
})();
