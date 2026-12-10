// ══════════════════════════════════════════════════════
// FOTOS PELO CELULAR — janela com QR code, aberta pela ficha:
//  - destino 'perfil'   (clique na foto do paciente): a foto que chegar vira
//    a foto de identificação do paciente.
//  - destino 'anamnese' (botão "Pelo celular" da anamnese): as imagens que
//    chegarem entram na anamnese que está sendo escrita.
// Cada abertura gera um código novo, de 15 minutos, só para aquele paciente
// e aquele destino. Ao fechar, o código é apagado.
// ══════════════════════════════════════════════════════
const CELULAR = (() => {
  const el = id => document.getElementById(id);
  const VALIDADE_MS = 15 * 60000;
  let sessao = null;   // { token, destino, paciente, ate, vistas:Set, timer, relogio, recebidas:[] }

  function endereco(token){
    const base = location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '');
    return `${base}foto.html?t=${token}${DB.online ? '' : '&demo=1'}`;
  }
  function desenharQr(url){
    const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
    el('cel-qr').innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  }

  async function abrir(paciente, destino){
    if (!paciente?.id) return;
    await fechar(true);
    const perfil = destino === 'perfil', galeria = destino === 'galeria';
    el('cel-titulo').textContent = perfil ? 'Foto do paciente' : galeria ? 'Fotos pelo celular — cirurgia plástica' : 'Imagens da anamnese pelo celular';
    el('cel-sub').textContent = paciente.nome;
    el('cel-passo').innerHTML = perfil
      ? 'Aponte a câmera do celular para o código, toque no link e tire a foto do paciente. Ela aparece aqui em seguida.'
      : galeria
      ? `Aponte a câmera do celular para o código, toque no link e tire as fotos. Elas entram em <b>${esc(document.getElementById('pl-foto-regiao')?.value || '')}</b> · <b>${esc(document.getElementById('pl-foto-momento')?.selectedOptions[0]?.text || '')}</b>.`
      : 'Aponte a câmera do celular para o código, toque no link e tire as fotos. Elas entram na anamnese que você está escrevendo.';
    el('cel-recebidas').innerHTML = '';
    el('cel-status').textContent = 'Aguardando fotos do celular…';
    el('cel-pc').hidden = !perfil;
    el('cel-remover').hidden = !(perfil && paciente.foto);
    el('cel-qr').innerHTML = '<div class="cel-qr-vazio">Gerando código…</div>';
    el('cel-modal').showModal();
    try {
      const token = await DB.celular.criar(paciente.id, destino, APP.eu.clinica_id, APP.eu.id);
      sessao = { token, destino, paciente, ate: Date.now() + VALIDADE_MS, vistas: new Set(), recebidas: [] };
      const url = endereco(token);
      desenharQr(url);
      el('cel-link').value = url;
      relogio();
      sessao.timer = setInterval(buscar, 2500);
    } catch (err) {
      el('cel-qr').innerHTML = `<div class="cel-qr-vazio erro">Não foi possível gerar o código.<br>${esc(err.message)}</div>`;
    }
  }

  function relogio(){
    if (!sessao) return;
    const s = Math.max(0, Math.round((sessao.ate - Date.now()) / 1000));
    el('cel-tempo').textContent = s ? `Código vale mais ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : 'Código vencido';
    if (!s) { clearInterval(sessao.timer); el('cel-qr').classList.add('vencido'); el('cel-novo').hidden = false; return; }
    sessao.relogio = setTimeout(relogio, 1000);
  }

  async function buscar(){
    const s = sessao; if (!s) return;
    let lista;
    try { lista = await DB.celular.chegaram(s.token); } catch { return; }
    for (const { caminho } of lista) {
      if (s.vistas.has(caminho) || sessao !== s) continue;
      s.vistas.add(caminho);
      try {
        const blob = await DB.celular.baixar(caminho);
        const url = URL.createObjectURL(blob);
        if (s.destino === 'galeria') {
          await PLASTICA.receberFotos([{ blob, url }]);
          DB.arquivos.excluir([caminho]).catch(() => {});
          s.recebidas.push(url);
          el('cel-recebidas').insertAdjacentHTML('beforeend', `<div class="foto" style="background-image:url('${url}')"></div>`);
          el('cel-status').innerHTML = `<b>${s.recebidas.length} ${s.recebidas.length > 1 ? 'fotos salvas' : 'foto salva'}</b> nas fotos do paciente.`;
        } else if (s.destino === 'anamnese') {
          FICHA.receberFotos([{ blob, url }]);
          DB.arquivos.excluir([caminho]).catch(() => {});
          s.recebidas.push(url);
          el('cel-recebidas').insertAdjacentHTML('beforeend', `<div class="foto" style="background-image:url('${url}')"></div>`);
          el('cel-status').innerHTML = `<b>${s.recebidas.length} ${s.recebidas.length > 1 ? 'imagens adicionadas' : 'imagem adicionada'}</b> à anamnese. Para guardar, clique em “Salvar anamnese”.`;
        } else {
          // Perfil: mostra a última que chegou e espera a confirmação.
          s.recebidas.push({ blob, url, caminho });
          el('cel-recebidas').innerHTML = `<div class="cel-perfil"><div class="foto g" style="background-image:url('${url}')"></div>
            <div><b>Foto recebida.</b><br>Se não ficou boa, tire outra no celular: a última é a que aparece aqui.
            <div class="acoes"><button type="button" class="btn" onclick="CELULAR.usarFoto()">Usar esta foto</button></div></div></div>`;
          el('cel-status').textContent = '';
        }
      } catch (err) { toast('Erro ao receber a foto: ' + err.message, 'err'); }
    }
  }

  // Perfil: grava a última foto recebida (ou um arquivo do computador) como foto do paciente.
  async function usarFoto(blob = null){
    const s = sessao; if (!s && !blob) return;
    const ultima = blob ? { blob } : s.recebidas.at(-1); if (!ultima) return;
    try {
      carregando(true);
      await FICHA.definirFoto(ultima.blob);
      toast('Foto do paciente atualizada.');
      await fechar();
    } catch (err) { toast('Erro ao salvar a foto: ' + err.message, 'err'); }
    finally { carregando(false); }
  }
  async function doComputador(inp){
    const f = inp.files[0]; inp.value = ''; if (!f) return;
    try { const r = await reduzirFoto(f, 900); await usarFoto(r.blob); } catch (err) { toast(err.message, 'err'); }
  }
  async function remover(){
    if (!confirm('Remover a foto deste paciente?')) return;
    try { carregando(true); await FICHA.definirFoto(null); toast('Foto removida.'); await fechar(); }
    catch (err) { toast('Erro ao remover: ' + err.message, 'err'); }
    finally { carregando(false); }
  }

  function copiar(){
    navigator.clipboard.writeText(el('cel-link').value).then(() => toast('Link copiado. Envie para o celular por WhatsApp, se preferir.'));
  }
  function novoCodigo(){ const s = sessao; if (s) abrir(s.paciente, s.destino); el('cel-novo').hidden = true; el('cel-qr').classList.remove('vencido'); }

  // Fecha a janela e apaga o código (e as fotos temporárias que sobraram).
  async function fechar(silencioso = false){
    const s = sessao; sessao = null;
    if (s) {
      clearInterval(s.timer); clearTimeout(s.relogio);
      DB.celular.chegaram(s.token).then(l => l.length && DB.arquivos.excluir(l.map(x => x.caminho))).catch(() => {})
        .finally(() => DB.celular.encerrar(s.token).catch(() => {}));
    }
    el('cel-novo').hidden = true; el('cel-qr').classList.remove('vencido');
    if (!silencioso && el('cel-modal').open) el('cel-modal').close();
  }

  return { abrir, fechar, usarFoto, doComputador, remover, copiar, novoCodigo };
})();
