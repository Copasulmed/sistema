// ══════════════════════════════════════════════════════
// WORD (.docx) do laudo — mesmo conteúdo da impressão: cabeçalho da clínica
// (papel timbrado ou logo), rodapé, caixa do paciente, texto e assinatura.
// Gerado no próprio navegador com a biblioteca "docx", carregada só na
// primeira vez que alguém baixa um Word.
// ══════════════════════════════════════════════════════
const WORD = (() => {
  const URL_LIB = 'https://cdn.jsdelivr.net/npm/docx@8.5.0/build/index.umd.js';
  // Título de seção: linha curta toda em maiúsculas (vale para seções criadas pelo médico).
  const ehTitulo = t => t.length <= 70 && /[A-ZÁ-Ú]/.test(t) && t === t.toUpperCase() && /^[A-ZÀ-Ü0-9 ()\-–\/:.,]+$/.test(t);
  const FONTE = 'Arial';
  let carregandoLib = null;

  function lib(){
    if (window.docx) return Promise.resolve(window.docx);
    return carregandoLib || (carregandoLib = new Promise((ok, falha) => {
      const s = document.createElement('script');
      s.src = URL_LIB;
      s.onload = () => ok(window.docx);
      s.onerror = () => { carregandoLib = null; falha(new Error('Não foi possível carregar o gerador de Word. Verifique a internet.')); };
      document.head.appendChild(s);
    }));
  }
  const bytes = dataUrl => { const bin = atob(dataUrl.split(',')[1]); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; };
  const tamanho = src => new Promise(ok => { const i = new Image(); i.onload = () => ok({ w: i.naturalWidth || 1, h: i.naturalHeight || 1 }); i.onerror = () => ok({ w: 1, h: 1 }); i.src = src; });
  const twip = mm => Math.round(mm * 56.69);          // medidas de página
  const px = mm => mm * 96 / 25.4;                    // tamanho de imagem
  const crmTxt = pf => pf.crm ? 'CRM ' + String(pf.crm).replace(/^CRM\s*/i, '') : '';
  const nomeArquivo = s => s.replace(/[\\/:*?"<>|]+/g, '').trim();

  // Monta o .docx e devolve o Blob.
  async function gerarBlob(d, pf){
    pf = pf || {};
    const D = await lib();
    const { Document, Packer, Paragraph, TextRun, ImageRun, Header, Footer, Table, TableRow, TableCell, WidthType,
            AlignmentType, BorderStyle, HorizontalPositionRelativeFrom, VerticalPositionRelativeFrom, TextWrappingType, PageBreak } = D;
    const run = (text, o = {}) => new TextRun({ text, font: FONTE, size: o.size || 22, bold: !!o.bold, color: o.color, break: o.quebra ? 1 : undefined });
    const timbrado = !!pf.papel_timbrado;

    // ── cabeçalho e rodapé (repetem em todas as páginas) ──
    const cab = [], rod = [];
    if (timbrado) {
      cab.push(new Paragraph({ children: [new ImageRun({
        data: bytes(pf.papel_timbrado), transformation: { width: px(210), height: px(297) },
        floating: { horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: 0 },
                    verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: 0 },
                    behindDocument: true, allowOverlap: true, wrap: { type: TextWrappingType.NONE } },
      })] }));
    } else {
      const linha1 = [];
      if (pf.logo) {
        const t = await tamanho(pf.logo);
        let h = px(16), w = h * t.w / t.h;
        if (w > px(55)) { w = px(55); h = w * t.h / t.w; }
        linha1.push(new ImageRun({ data: bytes(pf.logo), transformation: { width: Math.round(w), height: Math.round(h) } }), run('   '));
      }
      linha1.push(run(pf.clinica || pf.nome || '', { bold: true, size: 26, color: '0E4649' }));
      if (pf.clinica && pf.nome) linha1.push(run(`${pf.nome}${pf.crm ? ' — ' + crmTxt(pf) : ''}`, { size: 18, color: '333333', quebra: true }));
      cab.push(new Paragraph({ children: linha1, border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: '155E63', space: 4 } } }));
      if (pf.rodape) rod.push(new Paragraph({ alignment: AlignmentType.CENTER, border: { top: { style: BorderStyle.SINGLE, size: 4, color: 'BBBBBB', space: 4 } },
        children: pf.rodape.split('\n').map((l, i) => run(l, { size: 17, color: '555555', quebra: i > 0 })) }));
    }

    // ── caixa do paciente ──
    const borda = { style: BorderStyle.SINGLE, size: 4, color: '999999' };
    const celula = (rotulo, valor, larg) => new TableCell({
      width: { size: larg, type: WidthType.PERCENTAGE },
      borders: { top: borda, bottom: borda, left: borda, right: borda },
      margins: { top: 60, bottom: 60, left: 100, right: 100 },
      children: [new Paragraph({ children: [run(rotulo.toUpperCase(), { size: 14, color: '555555' }), run(valor || ' ', { size: 20, quebra: true })] })],
    });
    const caixaPaciente = () => new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [new TableRow({ children: [
        celula('Paciente', d.paciente_nome, 46), celula('Data do exame', d.data_exame ? fmtData(d.data_exame) : '', 18),
        celula('Idade', d.idade, 14), celula('Convênio', d.convenio, 22),
      ] })],
    });

    // ── corpo ──
    const filhos = [];
    d.unidades.forEach((u, i) => {
      if (i > 0) filhos.push(new Paragraph({ children: [new PageBreak()] }));
      filhos.push(caixaPaciente());
      filhos.push(new Paragraph({ spacing: { before: 240, after: 240 }, alignment: AlignmentType.CENTER, children: [run(u.titulo, { bold: true, size: 24 })] }));
      // Uma linha = um parágrafo. Quebra de linha dentro de parágrafo
      // justificado faz o Word esticar a linha ("MEMBRO     INFERIOR").
      // Títulos ficam à esquerda, em negrito e presos ao texto seguinte.
      u.corpo.split(/\n{2,}/).forEach((bloco, b) => {
        bloco.split('\n').filter(l => l.trim()).forEach((l, k) => {
          const titulo = ehTitulo(l.trim());
          filhos.push(new Paragraph({
            alignment: titulo ? AlignmentType.LEFT : AlignmentType.JUSTIFIED,
            keepNext: titulo,
            spacing: { before: k === 0 && b > 0 ? 200 : 0, after: titulo ? 20 : 60, line: 276 },
            children: [run(l.trim(), { bold: titulo })],
          }));
        });
      });
    });

    // ── assinatura ──
    filhos.push(new Paragraph({ spacing: { before: 600 }, children: [] }));
    if (pf.assinatura) {
      const t = await tamanho(pf.assinatura);
      let h = px(20), w = h * t.w / t.h;
      if (w > px(65)) { w = px(65); h = w * t.h / t.w; }
      filhos.push(new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true,
        children: [new ImageRun({ data: bytes(pf.assinatura), transformation: { width: Math.round(w), height: Math.round(h) } })] }));
    }
    filhos.push(new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, children: [run('_______________________________________')] }));
    filhos.push(new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, children: [run(pf.nome || '', { bold: true, size: 20 })] }));
    const sub = [crmTxt(pf), pf.especialidade || ''].filter(Boolean).join(' — ');
    if (sub) filhos.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [run(sub, { size: 20 })] }));

    const doc = new Document({
      creator: pf.nome || 'Clínica', title: 'Laudo — ' + (d.paciente_nome || ''),
      styles: { default: { document: { run: { font: FONTE, size: 22 } } } },
      sections: [{
        properties: { page: {
          size: { width: twip(210), height: twip(297) },
          margin: { top: twip(timbrado ? (pf.margem_topo_mm ?? 40) : 32), bottom: twip(timbrado ? (pf.margem_rodape_mm ?? 30) : 24),
                    left: twip(18), right: twip(18), header: twip(timbrado ? 0 : 10), footer: twip(timbrado ? 0 : 8) },
        } },
        headers: { default: new Header({ children: cab }) },
        footers: { default: new Footer({ children: rod.length ? rod : [new Paragraph({ children: [] })] }) },
        children: filhos,
      }],
    });
    return Packer.toBlob(doc);
  }

  async function baixarLaudo(d, pf){
    carregando(true);
    try {
      const blob = await gerarBlob(d, pf);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = nomeArquivo(`Laudo - ${d.paciente_nome || 'paciente'} - ${d.data_exame ? fmtData(d.data_exame).replace(/\//g, '-') : hojeISO()}`) + '.docx';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      toast('Arquivo Word gerado.');
    } catch (err) {
      toast('Erro ao gerar o Word: ' + err.message, 'err');
    } finally { carregando(false); }
  }

  return { baixarLaudo, gerarBlob };
})();
