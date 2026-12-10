// ══════════════════════════════════════════════════════
// DESENHO — contornos do corpo para o médico desenhar por cima
// (marcação de lesões, áreas de lipoaspiração, incisões, medidas).
// Funciona com mouse, caneta e dedo (pointer events). O desenho é salvo como
// imagem PNG (contorno + traços) e fica nas mídias do paciente.
// ══════════════════════════════════════════════════════
const DESENHO = (() => {
  const el = id => document.getElementById(id);
  const W = 800, H = 1000;               // tamanho real da imagem salva
  const CORES = [['#c0262d', 'Vermelho'], ['#1f5fbf', 'Azul'], ['#1d1d1d', 'Preto'], ['#1f7a4a', 'Verde'], ['#d07a00', 'Laranja']];

  // Contornos (viewBox 400 × 500). Traço cinza; o médico desenha por cima.
  const espelho = g => `<g>${g}</g><g transform="translate(400,0) scale(-1,1)">${g}</g>`;
  const CORPO_METADE = `
    <path d="M188 78 L186 96 Q146 100 122 112 Q102 122 99 150 L88 238 L80 318 L74 350 Q66 372 79 378 Q91 376 91 352 L99 322 L111 246 L119 186"/>
    <path d="M124 168 Q119 232 127 272 Q117 300 119 318 Q113 362 126 404 L135 466 Q131 486 149 488 L177 488 Q173 476 168 466 L177 404 Q186 352 197 312"/>`;
  const MODELOS = {
    face: { nome: 'Face (frente)', svg: `
      <ellipse cx="200" cy="225" rx="118" ry="150"/>
      <path d="M96 185 Q110 82 200 74 Q290 82 304 185"/>
      ${espelho(`<path d="M84 212 Q62 212 64 248 Q68 288 94 290"/>
        <path d="M130 188 Q160 174 188 186"/>
        <path d="M134 214 Q160 199 186 214 Q160 228 134 214 Z"/><circle cx="160" cy="213" r="7"/>
        <path d="M194 222 Q188 268 177 288 Q188 300 200 296"/>
        <path d="M160 334 Q180 323 200 330 Q200 350 200 352 Q178 352 160 334"/>
        <path d="M150 362 Q148 420 146 470 Q100 480 40 500"/>`)}
      <path d="M160 334 Q200 342 240 334"/>` },
    perfil: { nome: 'Face (perfil)', svg: `
      <path d="M250 70 Q150 60 122 140 Q113 176 119 202 Q112 214 106 226 Q111 236 113 246 L82 300 Q75 312 89 317 Q101 319 109 312
               Q113 324 107 338 Q101 346 109 352 Q103 362 111 372 Q119 386 113 398 Q109 420 126 432 Q162 442 200 430 Q258 410 280 340"/>
      <path d="M280 340 Q328 250 320 150 Q300 74 250 70"/>
      <ellipse cx="262" cy="250" rx="20" ry="38"/><path d="M150 234 Q162 226 174 236"/><path d="M140 214 Q160 205 182 212"/>
      <path d="M200 430 L204 500 M282 360 L300 500"/>` },
    palpebras: { nome: 'Olhos e pálpebras', svg: `
      ${espelho(`<path d="M30 190 Q100 130 185 170"/>
        <path d="M40 250 Q110 180 180 250 Q110 300 40 250 Z"/>
        <path d="M45 232 Q110 160 178 232"/>
        <circle cx="110" cy="248" r="26"/><circle cx="110" cy="248" r="10"/>
        <path d="M48 280 Q110 330 176 278"/>
        <path d="M185 250 Q192 320 175 380"/>`)}` },
    mamas: { nome: 'Tórax e mamas', svg: `
      ${espelho(`<path d="M170 30 L170 82 Q122 92 60 112 Q40 200 45 330"/>
        <path d="M96 150 Q90 300 110 430"/>
        <path d="M120 106 Q160 116 195 110"/>
        <path d="M104 228 Q108 332 175 336 Q200 330 198 298"/>
        <circle cx="152" cy="286" r="6"/><circle cx="152" cy="286" r="17"/>`)}
      <path d="M200 130 L200 420" stroke-dasharray="6 8"/>
      <ellipse cx="200" cy="452" rx="7" ry="11"/>` },
    abdome: { nome: 'Abdome', svg: `
      ${espelho(`<path d="M102 30 Q90 150 96 240 Q100 330 80 420 Q70 450 72 480"/>
        <path d="M110 40 Q150 82 192 52"/>
        <path d="M100 330 Q112 318 122 340"/>
        <path d="M110 372 Q160 430 192 476"/>`)}
      <ellipse cx="200" cy="222" rx="8" ry="12"/>
      <path d="M200 70 L200 205 M200 240 L200 430" stroke-dasharray="6 8"/>
      <path d="M168 474 Q200 486 232 474"/>` },
    corpo_frente: { nome: 'Corpo inteiro (frente)', svg: `
      <circle cx="200" cy="46" r="30"/>
      ${espelho(CORPO_METADE + `<circle cx="168" cy="150" r="4"/><path d="M200 300 Q186 296 176 282"/>`)}
      <ellipse cx="200" cy="222" rx="4" ry="6"/>` },
    corpo_costas: { nome: 'Corpo inteiro (costas)', svg: `
      <circle cx="200" cy="46" r="30"/>
      ${espelho(CORPO_METADE + `<path d="M150 128 Q140 160 160 184 Q176 176 182 140"/><path d="M200 300 Q170 318 138 304"/>`)}
      <path d="M200 92 L200 300" stroke-dasharray="4 7"/>` },
  };

  let cv, ctx, fundo = null, tracos = [], atual = null, cor = CORES[0][0], larg = 4, texto = false, aoSalvar = null, modeloAtual = '';

  function svgCompleto(id){
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="${W}" height="${H}">
      <rect width="400" height="500" fill="#fff"/>
      <g fill="none" stroke="#9aa3a8" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${MODELOS[id].svg}</g></svg>`;
  }
  // Miniatura para os botões de escolha.
  const miniatura = id => `<svg viewBox="0 0 400 500" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${MODELOS[id].svg}</g></svg>`;

  function redesenhar(){
    ctx.clearRect(0, 0, W, H);
    if (fundo) ctx.drawImage(fundo, 0, 0, W, H);
    for (const t of tracos) {
      if (t.texto) { ctx.fillStyle = t.cor; ctx.font = `600 ${t.tam}px "IBM Plex Sans", sans-serif`; ctx.fillText(t.texto, t.x, t.y); continue; }
      ctx.strokeStyle = t.cor; ctx.lineWidth = t.larg; ctx.lineCap = ctx.lineJoin = 'round';
      ctx.beginPath();
      t.p.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      if (t.p.length === 1) ctx.lineTo(t.p[0][0] + .1, t.p[0][1]);
      ctx.stroke();
    }
  }
  function ponto(ev){
    const r = cv.getBoundingClientRect();
    return [Math.round((ev.clientX - r.left) * W / r.width), Math.round((ev.clientY - r.top) * H / r.height)];
  }
  function iniciar(ev){
    ev.preventDefault();
    if (texto) {
      const [x, y] = ponto(ev);
      const t = prompt('Texto para colocar no desenho:');
      if (t && t.trim()) { tracos.push({ texto: t.trim(), x, y, cor, tam: 14 + larg * 3 }); redesenhar(); }
      modoTexto(false);
      return;
    }
    cv.setPointerCapture(ev.pointerId);
    atual = { cor, larg: larg * (W / 400), p: [ponto(ev)] };
    tracos.push(atual); redesenhar();
  }
  function mover(ev){ if (!atual) return; ev.preventDefault(); atual.p.push(ponto(ev)); redesenhar(); }
  function terminar(){ atual = null; }

  function renderFerramentas(){
    el('dz-cores').innerHTML = CORES.map(([c, n]) => `<button type="button" class="dz-cor${c === cor ? ' on' : ''}" style="--c:${c}" title="${n}" onclick="DESENHO.cor('${c}')"></button>`).join('');
    el('dz-esp').querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.v === larg));
    el('dz-texto-btn').classList.toggle('on', texto);
  }
  function modoTexto(on = !texto){ texto = on; renderFerramentas(); }

  // Abre o editor com um contorno. aoSalvarFn(blob, legenda, modelo) grava onde for preciso.
  function abrir(id, aoSalvarFn){
    if (!MODELOS[id]) return;
    cv = el('dz-canvas'); ctx = cv.getContext('2d');
    tracos = []; atual = null; texto = false; aoSalvar = aoSalvarFn; modeloAtual = id;
    el('dz-titulo').textContent = 'Desenho — ' + MODELOS[id].nome;
    el('dz-legenda').value = '';
    fundo = null; redesenhar();
    const im = new Image();
    im.onload = () => { fundo = im; redesenhar(); };
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgCompleto(id));
    cv.onpointerdown = iniciar; cv.onpointermove = mover; cv.onpointerup = cv.onpointercancel = terminar;
    renderFerramentas();
    el('dz-modal').showModal();
  }
  function fechar(){ el('dz-modal').close(); }
  function fechou(){ tracos = []; aoSalvar = null; }
  async function salvar(){
    if (!tracos.length && !confirm('O desenho está vazio. Salvar só o contorno?')) return;
    const blob = await new Promise(ok => cv.toBlob(ok, 'image/png'));
    try {
      carregando(true);
      await aoSalvar?.(blob, el('dz-legenda').value.trim(), modeloAtual);
      fechar();
    } catch (err) { toast('Erro ao salvar o desenho: ' + err.message, 'err'); }
    finally { carregando(false); }
  }

  return {
    MODELOS, miniatura, abrir, fechar, fechou, salvar, modoTexto,
    cor: c => { cor = c; renderFerramentas(); },
    espessura: v => { larg = v; renderFerramentas(); },
    desfazer: () => { tracos.pop(); redesenhar(); },
    limpar: () => { if (tracos.length && confirm('Apagar todos os traços?')) { tracos = []; redesenhar(); } },
  };
})();
