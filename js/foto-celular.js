// ══════════════════════════════════════════════════════
// Página do celular (foto.html?t=<código>): tira ou escolhe fotos e grava
// em celular/<código>/ no storage. Sem login: quem protege é o código, que
// vale 15 minutos e só permite GRAVAR fotos daquele envio.
// "?demo=1" usa o localStorage (teste no mesmo navegador do sistema).
// ══════════════════════════════════════════════════════
(() => {
  const qs = new URLSearchParams(location.search);
  const token = (qs.get('t') || '').trim();
  const demo = qs.has('demo') || !(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);
  const sb = demo ? null : supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const PFX = 'clinica-demo:';
  const app = document.getElementById('app');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const ICO_CAM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7h1a2 2 0 0 0 2-2a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1a2 2 0 0 0 2 2h1a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2"/><circle cx="12" cy="13" r="3"/></svg>';
  const ICO_GAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 8h.01"/><rect x="3" y="3" width="18" height="18" rx="3"/><path d="m3 16l5-5c.93-.9 2.07-.9 3 0l5 5"/><path d="m14 14l1-1c.93-.9 2.07-.9 3 0l3 3"/></svg>';

  let info = null, enviadas = 0;

  function fim(titulo, texto){
    app.innerHTML = `<div class="marca">Sistema da clínica</div><div class="cartao fim"><h1>${esc(titulo)}</h1><p class="sub" style="margin:0">${esc(texto)}</p></div>`;
  }

  async function carregarInfo(){
    if (!token) return null;
    if (demo) {
      const e = JSON.parse(localStorage.getItem(PFX + 'envios') || '[]').find(x => x.token === token && x.expira_em > new Date().toISOString());
      if (!e) return null;
      const p = JSON.parse(localStorage.getItem(PFX + 'pacientes') || '[]').find(x => x.id === e.paciente_id);
      return { destino: e.destino, primeiro_nome: (p?.nome || '').split(' ')[0], expira_em: e.expira_em };
    }
    const { data, error } = await sb.rpc('info_envio', { t: token });
    if (error) throw new Error(error.message);
    return data?.[0] || null;
  }

  function reduzir(file, max){
    return new Promise((ok, falha) => {
      const im = new Image(), src = URL.createObjectURL(file);
      im.onload = () => {
        const f = Math.min(1, max / Math.max(im.width, im.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(im.width * f); cv.height = Math.round(im.height * f);
        const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.drawImage(im, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(src);
        cv.toBlob(b => b ? ok(b) : falha(new Error('Falha ao processar a foto.')), 'image/jpeg', 0.84);
      };
      im.onerror = () => { URL.revokeObjectURL(src); falha(new Error('Não foi possível ler a foto.')); };
      im.src = src;
    });
  }

  async function gravar(blob){
    // Nome começa pela hora: o computador recebe na ordem em que foram tiradas.
    const nome = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const caminho = `celular/${token}/${nome}`;
    if (demo) {
      const d = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
      localStorage.setItem(PFX + 'arq:' + caminho, d);
      return;
    }
    const { error } = await sb.storage.from('anamneses').upload(caminho, blob, { contentType: 'image/jpeg', upsert: false });
    if (error) throw new Error(/row-level|policy|Unauthorized|403/i.test(error.message) ? 'O link venceu. Gere um novo QR code no computador.' : error.message);
  }

  async function escolheu(inp){
    const arquivos = Array.from(inp.files).filter(f => /^image\//.test(f.type)); inp.value = '';
    const perfil = info.destino === 'perfil';
    for (const f of (perfil ? arquivos.slice(-1) : arquivos)) {
      const box = document.createElement('div');
      box.className = 'ft'; box.innerHTML = '<span>Enviando…</span>';
      const lista = document.getElementById('fotos');
      if (perfil) lista.innerHTML = '';
      lista.appendChild(box);
      try {
        const b = await reduzir(f, perfil ? 900 : 1600);
        box.style.backgroundImage = `url('${URL.createObjectURL(b)}')`;
        await gravar(b);
        enviadas++;
        box.classList.add('ok'); box.querySelector('span').textContent = 'Enviada';
      } catch (err) {
        box.classList.add('erro'); box.querySelector('span').textContent = 'Falhou';
        alert(err.message);
      }
    }
    document.getElementById('aviso').textContent = enviadas
      ? (perfil ? 'Pronto. Confira a foto no computador. Se não ficou boa, tire outra: a última enviada é a que vale.'
                : `${enviadas} ${enviadas > 1 ? 'imagens enviadas' : 'imagem enviada'}. Elas já aparecem no computador. Pode tirar mais.`)
      : '';
  }

  function relogio(){
    const el = document.getElementById('tempo'); if (!el) return;
    const s = Math.max(0, Math.round((new Date(info.expira_em) - Date.now()) / 1000));
    if (!s) { fim('Link vencido', 'Este link valia 15 minutos. Para enviar mais fotos, gere um novo QR code no computador.'); return; }
    el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    setTimeout(relogio, 1000);
  }

  function mostrar(){
    const perfil = info.destino === 'perfil';
    app.innerHTML = `
      <div class="marca">Sistema da clínica</div>
      <h1>${perfil ? 'Foto do paciente' : info.destino === 'galeria' ? 'Fotos do paciente' : 'Imagens da anamnese'}</h1>
      <p class="sub">Paciente: <b>${esc(info.primeiro_nome)}</b> · link vale mais <span class="tempo" id="tempo"></span></p>
      <div class="cartao">
        <label class="btn">${ICO_CAM}${perfil ? 'Tirar foto do paciente' : 'Tirar foto'}
          <input type="file" accept="image/*" capture="${perfil ? 'user' : 'environment'}" onchange="FOTO.escolheu(this)"></label>
        <label class="btn sec">${ICO_GAL}Escolher da galeria
          <input type="file" accept="image/*" ${perfil ? '' : 'multiple'} onchange="FOTO.escolheu(this)"></label>
        <div class="fotos" id="fotos"></div>
        <p class="aviso" id="aviso">${perfil ? 'Enquadre o rosto, de frente, com boa luz.' : info.destino === 'galeria' ? 'Fundo neutro, boa luz e o mesmo enquadramento nas fotos de antes e depois.' : 'Pode enviar várias imagens: exames, lesões, documentos.'}</p>
      </div>`;
    relogio();
  }

  window.FOTO = { escolheu };
  carregarInfo()
    .then(i => { if (!i) return fim('Link inválido ou vencido', 'Gere um novo QR code na ficha do paciente, no computador.'); info = i; mostrar(); })
    .catch(err => fim('Não foi possível abrir', err.message));
})();
