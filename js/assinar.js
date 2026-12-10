// ══════════════════════════════════════════════════════
// Página do paciente (assinar.html?t=<código>): lê o termo, confirma a
// identidade (CPF ou data de nascimento), tira uma selfie, informa a
// localização, desenha a assinatura e assina. Sem login: quem protege é o
// código, que vale 72 horas e só serve para ESTE termo.
// "?demo=1" usa o localStorage (teste no mesmo navegador do sistema).
// ══════════════════════════════════════════════════════
(() => {
  const qs = new URLSearchParams(location.search);
  const token = (qs.get('t') || '').trim();
  const demo = qs.has('demo') || !(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);
  const sb = demo ? null : supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const PFX = 'clinica-demo:';
  const app = document.getElementById('app');
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const lerL = t => JSON.parse(localStorage.getItem(PFX + t) || '[]');

  let termo = null, selfie = null, geo = null, tracos = [], atual = null;

  function fim(titulo, texto, extra = ''){
    app.innerHTML = `<div class="marca">Assinatura eletrônica</div><div class="cartao fim"><h1>${esc(titulo)}</h1><p class="sub" style="margin:0">${esc(texto)}</p>${extra}</div>`;
    window.scrollTo(0, 0);
  }

  async function carregar(){
    if (!token) return null;
    if (demo) {
      const tp = lerL('termos_paciente').find(x => x.assinatura_token === token && x.assinatura_status === 'pendente' && x.assinatura_expira > new Date().toISOString());
      if (!tp) return null;
      const p = lerL('pacientes').find(x => x.id === tp.paciente_id) || {};
      const m = lerL('membros').find(x => x.id === tp.autor_id) || {};
      return { titulo: tp.titulo, procedimento: tp.procedimento, texto: tp.texto, primeiro_nome: (p.nome || '').split(' ')[0],
               clinica: lerL('clinicas')[0]?.nome, medico: m.nome, expira: tp.assinatura_expira, pede: p.cpf ? 'cpf' : 'nascimento' };
    }
    const { data, error } = await sb.rpc('termo_para_assinar', { t: token });
    if (error) throw new Error(error.message);
    return data?.[0] || null;
  }

  function textoHtml(t){
    return t.split(/\n{2,}/).map(par => par.trim() === '[ASSINATURAS]'
      ? '<p class="ass">— aqui entram a sua assinatura e os dados desta assinatura eletrônica —</p>'
      : '<p>' + esc(par).replace(/\n/g, '<br>') + '</p>').join('');
  }

  function mostrar(){
    const doc = termo.pede === 'cpf'
      ? `<label>CPF<input type="tel" id="as-doc" inputmode="numeric" autocomplete="off" placeholder="000.000.000-00"></label>`
      : `<label>Data de nascimento<input type="tel" id="as-doc" inputmode="numeric" autocomplete="off" placeholder="dd/mm/aaaa"></label>`;
    app.innerHTML = `
      <div class="marca">${esc(termo.clinica || '')} · assinatura eletrônica</div>
      <h1>${esc(termo.titulo)}</h1>
      <p class="sub">Olá, <b>${esc(termo.primeiro_nome)}</b>. ${termo.procedimento ? 'Procedimento: <b>' + esc(termo.procedimento) + '</b>. ' : ''}Leia com atenção e siga os passos abaixo.</p>

      <div class="cartao"><h2><span class="n">1</span>Leia o termo</h2>
        <div class="texto" id="as-texto">${textoHtml(termo.texto)}</div>
        <p class="nota">Role até o fim do texto. Em caso de dúvida, fale com a equipe antes de assinar.</p></div>

      <div class="cartao"><h2><span class="n">2</span>Confirme quem é você</h2>
        <label>Nome completo<input type="text" id="as-nome" autocomplete="name"></label>
        ${doc}</div>

      <div class="cartao"><h2><span class="n" id="n-selfie">3</span>Tire uma selfie</h2>
        <p class="nota" style="margin:0 0 10px">Rosto de frente e bem iluminado. A foto fica guardada junto com a assinatura, como prova de que foi você quem assinou.</p>
        <label class="btn sec" style="margin:0">Tirar selfie<input type="file" accept="image/*" capture="user" onchange="ASSINAR.selfie(this)"></label>
        <img id="as-selfie" class="selfie" alt="Selfie"></div>

      <div class="cartao"><h2><span class="n" id="n-geo">4</span>Localização</h2>
        <p class="nota" style="margin:0 0 10px">A localização do aparelho no momento da assinatura também fica registrada. Toque no botão e permita o acesso quando o celular perguntar.</p>
        <button type="button" class="btn sec" onclick="ASSINAR.localizar()">Informar localização</button>
        <div class="estado" id="as-geo"></div></div>

      <div class="cartao"><h2><span class="n">5</span>Assine com o dedo</h2>
        <canvas id="as-pad" class="pad"></canvas>
        <div class="linha2" style="margin-top:8px"><button type="button" class="btn sec" onclick="ASSINAR.limpar()">Limpar</button></div>
        <label class="check" style="margin-top:14px"><input type="checkbox" id="as-ok"> Li e compreendi o termo, tive a oportunidade de tirar minhas dúvidas e concordo com o procedimento.</label>
        <button type="button" class="btn" id="as-btn" onclick="ASSINAR.assinar()">Assinar termo</button>
        <div class="estado" id="as-msg"></div></div>`;
    prepararPad();
  }

  function prepararPad(){
    const cv = $('as-pad'), r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    cv.width = r.width * dpr; cv.height = r.height * dpr;
    const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
    const pt = ev => { const b = cv.getBoundingClientRect(); return [ev.clientX - b.left, ev.clientY - b.top]; };
    const desenhar = () => {
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.strokeStyle = '#0d2a5c'; ctx.lineWidth = 2.4; ctx.lineCap = ctx.lineJoin = 'round';
      tracos.forEach(t => { ctx.beginPath(); t.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); if (t.length === 1) ctx.lineTo(t[0][0] + .1, t[0][1]); ctx.stroke(); });
    };
    cv.onpointerdown = ev => { ev.preventDefault(); cv.setPointerCapture(ev.pointerId); atual = [pt(ev)]; tracos.push(atual); desenhar(); };
    cv.onpointermove = ev => { if (!atual) return; ev.preventDefault(); atual.push(pt(ev)); desenhar(); };
    cv.onpointerup = cv.onpointercancel = () => { atual = null; };
    ASSINAR._desenhar = desenhar;
  }

  function reduzir(file, max){
    return new Promise((ok, falha) => {
      const im = new Image(), src = URL.createObjectURL(file);
      im.onload = () => {
        const f = Math.min(1, max / Math.max(im.width, im.height));
        const cv = document.createElement('canvas'); cv.width = Math.round(im.width * f); cv.height = Math.round(im.height * f);
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(src);
        cv.toBlob(b => b ? ok(b) : falha(new Error('Falha ao processar a foto.')), 'image/jpeg', 0.85);
      };
      im.onerror = () => { URL.revokeObjectURL(src); falha(new Error('Não foi possível ler a foto.')); };
      im.src = src;
    });
  }
  async function tirarSelfie(inp){
    const f = inp.files[0]; inp.value = ''; if (!f) return;
    try { selfie = await reduzir(f, 900); const im = $('as-selfie'); im.src = URL.createObjectURL(selfie); im.style.display = 'block'; $('n-selfie').classList.add('ok'); }
    catch (err) { alert(err.message); }
  }
  function localizar(){
    const st = $('as-geo');
    if (!navigator.geolocation) { geo = { indisponivel: true }; st.className = 'estado erro'; st.textContent = 'Este aparelho não informa a localização. Você pode assinar mesmo assim.'; return; }
    st.className = 'estado'; st.textContent = 'Obtendo localização…';
    navigator.geolocation.getCurrentPosition(
      p => { geo = { lat: +p.coords.latitude.toFixed(6), lon: +p.coords.longitude.toFixed(6), precisao_m: Math.round(p.coords.accuracy), em: new Date(p.timestamp).toISOString() };
             st.className = 'estado ok'; st.textContent = `Localização registrada (precisão de ${geo.precisao_m} m).`; $('n-geo').classList.add('ok'); },
      e => { geo = { recusada: true, motivo: e.code === 1 ? 'permissão negada' : 'não obtida' };
             st.className = 'estado erro'; st.textContent = e.code === 1 ? 'Você não permitiu a localização. A recusa fica registrada; você pode assinar mesmo assim ou permitir nas configurações do navegador e tocar de novo.' : 'Não foi possível obter a localização agora. Tente de novo ou assine assim mesmo.'; },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  }

  async function enviar(blob, nome){
    const caminho = `assinaturas/${token}/${Date.now()}-${nome}`;
    if (demo) {
      const d = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
      localStorage.setItem(PFX + 'arq:' + caminho, d); return caminho;
    }
    const { error } = await sb.storage.from('anamneses').upload(caminho, blob, { contentType: blob.type, upsert: false });
    if (error) throw new Error(/row-level|policy|403/i.test(error.message) ? 'O link venceu ou já foi usado.' : error.message);
    return caminho;
  }
  async function sha256(t){
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
    return Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
  }

  async function assinar(){
    const msg = $('as-msg'); const erro = t => { msg.className = 'estado erro'; msg.textContent = t; };
    const nome = $('as-nome').value.trim(), docv = $('as-doc').value.trim();
    if (nome.split(/\s+/).length < 2) return erro('Escreva o seu nome completo.');
    if (!docv) return erro(termo.pede === 'cpf' ? 'Informe o seu CPF.' : 'Informe a sua data de nascimento.');
    if (!selfie) return erro('Tire a selfie antes de assinar.');
    if (!tracos.length || tracos.reduce((n, t) => n + t.length, 0) < 12) return erro('Desenhe a sua assinatura no quadro.');
    if (!$('as-ok').checked) return erro('Marque que leu e concorda com o termo.');
    if (!geo && !confirm('Você ainda não informou a localização. Assinar mesmo assim? (A falta da localização fica registrada.)')) return;
    const btn = $('as-btn'); btn.disabled = true; msg.className = 'estado'; msg.textContent = 'Enviando…';
    try {
      // assinatura em PNG com fundo branco
      const cv = $('as-pad'), out = document.createElement('canvas'); out.width = cv.width; out.height = cv.height;
      const c2 = out.getContext('2d'); c2.fillStyle = '#fff'; c2.fillRect(0, 0, out.width, out.height); c2.drawImage(cv, 0, 0);
      const assinaturaBlob = await new Promise(ok => out.toBlob(ok, 'image/png'));
      const [cAss, cSelfie] = await Promise.all([enviar(assinaturaBlob, 'assinatura.png'), enviar(selfie, 'selfie.jpg')]);
      const aparelho = { plataforma: navigator.platform || '', idioma: navigator.language || '', tela: `${screen.width}x${screen.height}`,
                         fuso: Intl.DateTimeFormat().resolvedOptions().timeZone || '', hora_local: new Date().toString() };
      let res;
      if (demo) {
        const l = lerL('termos_paciente'); const i = l.findIndex(x => x.assinatura_token === token);
        const p = lerL('pacientes').find(x => x.id === l[i].paciente_id) || {};
        const dig = docv.replace(/\D/g, '');
        const okId = p.cpf ? dig === p.cpf : p.data_nasc && (dig === p.data_nasc.split('-').reverse().join('') || dig === p.data_nasc.replace(/-/g, ''));
        if (!okId) throw new Error('Os dados de identificação não conferem com o cadastro.');
        const agora = new Date().toISOString(), h = await sha256(l[i].texto);
        l[i] = { ...l[i], assinatura_status: 'assinado', hash_texto: h, caminho_assinatura: cAss, caminho_selfie: cSelfie, assinado_em: agora.slice(0, 10),
                 assinatura: { nome, documento: p.cpf ? 'CPF ***.***.***-' + p.cpf.slice(-2) : 'data de nascimento', assinado_em: agora, ip: 'demonstração',
                               user_agent: navigator.userAgent, aparelho, geo: geo || { recusada: true }, hash_sha256: h, token } };
        localStorage.setItem(PFX + 'termos_paciente', JSON.stringify(l));
        res = { assinado_em: agora, hash: h };
      } else {
        const { data, error } = await sb.rpc('assinar_termo', { t: token, nome, documento: docv, geo: geo || { recusada: true }, aparelho, caminho_assinatura: cAss, caminho_selfie: cSelfie });
        if (error) throw new Error(error.message);
        res = data;
      }
      const quando = new Date(res.assinado_em).toLocaleString('pt-BR');
      fim('Termo assinado', `Obrigado, ${termo.primeiro_nome}. A sua assinatura foi registrada em ${quando}.`,
        `<p class="nota">Código de verificação do documento (SHA-256):</p><p class="hash">${esc(res.hash)}</p><p class="nota">Você pode fechar esta página. Uma cópia fica com a clínica.</p>`);
    } catch (err) { btn.disabled = false; erro(err.message); }
  }

  window.ASSINAR = { selfie: tirarSelfie, localizar, assinar, limpar: () => { tracos = []; ASSINAR._desenhar?.(); } };
  carregar()
    .then(t => { if (!t) return fim('Link inválido, vencido ou já usado', 'Peça à clínica um novo link para assinar o termo.'); termo = t; mostrar(); })
    .catch(err => fim('Não foi possível abrir o termo', err.message));
})();
