// ══════════════════════════════════════════════════════
// CIRURGIA PLÁSTICA — módulo só para médicos com o recurso
// 'cirurgia_plastica' (Configurações > Equipe).
//  - Ficha estruturada: perguntas específicas, barra do que falta e texto
//    gerado para o prontuário.
//  - Desenhos sobre contornos do corpo (js/desenho.js).
//  - Fotos (pré/pós/retorno, por região; do computador ou pelo celular) e exames.
//  - Termos de consentimento: modelos editáveis (tela "Termos de
//    consentimento") e o termo de cada paciente (entregue/assinado).
// ══════════════════════════════════════════════════════

const PL_REGIOES = ['Face', 'Pálpebras', 'Nariz', 'Orelhas', 'Pescoço', 'Mamas', 'Abdome', 'Braços', 'Costas e flancos', 'Glúteos', 'Coxas',
                    'Genitália', 'Lesão de pele', 'Cicatriz', 'Outra'];
const PL_PHQ = ['Nenhuma vez', 'Vários dias', 'Mais da metade dos dias', 'Quase todos os dias'];
const PL_PROCEDIMENTOS = ['Abdominoplastia clássica', 'Abdominoplastia em âncora', 'Miniabdominoplastia', 'Lipoaspiração', 'Lipoabdominoplastia',
  'Mamoplastia redutora', 'Mastopexia', 'Mastopexia com prótese', 'Prótese de mama (aumento)', 'Troca de prótese mamária', 'Ginecomastia',
  'Reconstrução mamária', 'Blefaroplastia superior', 'Blefaroplastia inferior', 'Blefaroplastia superior e inferior', 'Correção de ptose palpebral',
  'Rinoplastia', 'Rinosseptoplastia', 'Otoplastia', 'Ritidoplastia', 'Lifting cervical', 'Braquioplastia', 'Cruroplastia', 'Dermolipectomia',
  'Gluteoplastia', 'Ninfoplastia', 'Exérese de lesão de pele', 'Exérese de lesão com reconstrução', 'Exérese de lipoma', 'Exérese de cisto',
  'Revisão de cicatriz', 'Tratamento de queloide'];
const PL_EXAMES = ['Hemograma', 'Coagulograma', 'Glicemia', 'Hemoglobina glicada', 'Ureia e creatinina', 'Sódio e potássio', 'TSH e T4 livre',
  'Beta-HCG', 'EAS', 'ECG', 'Raio-X de tórax', 'Mamografia', 'USG de mamas', 'Risco cirúrgico'];

const PL_FICHA = (() => {
  const sim = d => v => d[v];
  const temRegiao = (d, ...r) => (d.regioes || []).some(x => r.includes(x));
  const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : null; };
  const imc = d => {
    const p = num(d.peso); let a = num(d.altura); if (!p || !a) return null;
    if (a > 3) a /= 100; return p / (a * a);
  };
  const classeImc = v => v < 18.5 ? 'baixo peso' : v < 25 ? 'eutrofia' : v < 30 ? 'sobrepeso' : v < 35 ? 'obesidade grau I' : v < 40 ? 'obesidade grau II' : 'obesidade grau III';
  const phq = d => {
    const v = ['phq1', 'phq2', 'phq3', 'phq4'].map(k => PL_PHQ.indexOf(d[k]));
    if (v.some(x => x < 0)) return null;
    const t = v.reduce((a, b) => a + b, 0), ans = v[0] + v[1], dep = v[2] + v[3];
    const grau = t <= 2 ? 'normal' : t <= 5 ? 'leve' : t <= 8 ? 'moderado' : 'grave';
    return `${t}/12 (${grau}); ansiedade ${ans}/6${ans >= 3 ? ' — rastreio positivo' : ''}; depressão ${dep}/6${dep >= 3 ? ' — rastreio positivo' : ''}`;
  };

  // tipos: texto, area, num, data, um (uma opção), varios (várias), calc (calculado)
  // imp: entra na lista "o que falta"; se: só aparece quando a condição vale; col: largura (2 ou 4 de 4)
  const SECOES = [
    { id: 'consulta', titulo: 'Consulta e queixa', campos: [
      { id: 'tipo', tipo: 'um', rotulo: 'Tipo de consulta', op: ['Primeira vez', 'Retorno', 'Pós-operatório', 'Interconsulta'], imp: true },
      { id: 'encaminhamento', tipo: 'texto', rotulo: 'Encaminhado por', col: 2 },
      { id: 'regioes', tipo: 'varios', rotulo: 'Regiões de interesse', op: PL_REGIOES, imp: true, col: 4 },
      { id: 'queixa', tipo: 'area', rotulo: 'Queixa principal (nas palavras do paciente)', imp: true, col: 4 },
      { id: 'tempo_queixa', tipo: 'texto', rotulo: 'Há quanto tempo', col: 2 },
      { id: 'expectativa', tipo: 'area', rotulo: 'O que espera da cirurgia', col: 4 },
    ]},
    { id: 'antecedentes', titulo: 'Antecedentes', campos: [
      { id: 'comorbidades', tipo: 'varios', rotulo: 'Comorbidades', imp: true, col: 4, op: ['Nega', 'Hipertensão', 'Diabetes', 'Dislipidemia', 'Hipotireoidismo',
        'Cardiopatia', 'Arritmia', 'Asma/DPOC', 'Apneia do sono', 'Doença renal', 'Doença hepática', 'Doença autoimune', 'Neoplasia prévia',
        'Depressão', 'Ansiedade', 'Outra'] },
      { id: 'comorb_obs', tipo: 'texto', rotulo: 'Detalhes das comorbidades', col: 4, se: d => (d.comorbidades || []).some(x => x !== 'Nega') },
      { id: 'tvp', tipo: 'um', rotulo: 'Trombose venosa ou embolia pulmonar prévia', op: ['Não', 'TVP', 'TEP', 'Não sabe'], imp: true, col: 2 },
      { id: 'tvp_obs', tipo: 'texto', rotulo: 'Quando e como foi tratada', col: 2, se: d => ['TVP', 'TEP'].includes(d.tvp) },
      { id: 'trombofilia', tipo: 'um', rotulo: 'Trombofilia conhecida', op: ['Não', 'Sim', 'Não sabe'] },
      { id: 'tvp_familia', tipo: 'um', rotulo: 'Trombose na família', op: ['Não', 'Sim', 'Não sabe'] },
      { id: 'alergias', tipo: 'texto', rotulo: 'Alergias (substância e reação)', ph: 'Nega alergias', imp: true, col: 4 },
      { id: 'medicamentos', tipo: 'area', rotulo: 'Medicamentos em uso (dose e frequência)', ph: 'Nega uso contínuo', imp: true, col: 4 },
      { id: 'med_atencao', tipo: 'varios', rotulo: 'Medicamentos que pedem atenção', col: 4, op: ['Nenhum', 'Anticoagulante', 'Antiagregante (AAS, clopidogrel)',
        'Anticoncepcional ou reposição hormonal', 'GLP-1 (Ozempic, Mounjaro, Saxenda)', 'Isotretinoína', 'Corticoide', 'Fitoterápicos (ginkgo, castanha-da-índia)'] },
      { id: 'glp1', tipo: 'texto', rotulo: 'GLP-1: qual, dose e data da última aplicação', col: 4, se: d => (d.med_atencao || []).some(x => x.startsWith('GLP-1')) },
      { id: 'cirurgias', tipo: 'area', rotulo: 'Cirurgias prévias (qual e quando)', ph: 'Nega cirurgias prévias', imp: true, col: 4 },
      { id: 'intercorrencias', tipo: 'texto', rotulo: 'Intercorrências cirúrgicas ou anestésicas', col: 4 },
      { id: 'queloide', tipo: 'um', rotulo: 'Queloide ou cicatriz hipertrófica', op: ['Não', 'Sim', 'Não sabe'], imp: true, col: 2 },
    ]},
    { id: 'habitos', titulo: 'Hábitos', campos: [
      { id: 'tabagismo', tipo: 'um', rotulo: 'Tabagismo', op: ['Nunca fumou', 'Ex-tabagista', 'Fumante', 'Cigarro eletrônico'], imp: true, col: 4 },
      { id: 'fumo_anos', tipo: 'num', rotulo: 'Anos que fumou', se: d => d.tabagismo && d.tabagismo !== 'Nunca fumou' },
      { id: 'fumo_macos', tipo: 'num', rotulo: 'Maços por dia', se: d => d.tabagismo && d.tabagismo !== 'Nunca fumou' },
      { id: 'carga', tipo: 'calc', rotulo: 'Carga tabágica', se: d => d.tabagismo && d.tabagismo !== 'Nunca fumou',
        calc: d => { const a = num(d.fumo_anos), m = num(d.fumo_macos); return a && m ? `${(a * m).toFixed(1).replace('.', ',')} maços-ano` : ''; } },
      { id: 'fumo_parou', tipo: 'texto', rotulo: 'Parou há quanto tempo', se: d => d.tabagismo === 'Ex-tabagista' },
      { id: 'alcool', tipo: 'um', rotulo: 'Álcool', op: ['Não bebe', 'Socialmente', 'Frequente'], col: 2 },
      { id: 'drogas', tipo: 'texto', rotulo: 'Outras substâncias', col: 2 },
      { id: 'atividade', tipo: 'um', rotulo: 'Atividade física', op: ['Sedentário', 'Irregular', 'Regular'], col: 2 },
    ]},
    { id: 'gineco', titulo: 'História ginecológica e obstétrica', se: d => d._feminino, campos: [
      { id: 'gestacoes', tipo: 'num', rotulo: 'Gestações' },
      { id: 'partos_normais', tipo: 'num', rotulo: 'Partos normais' },
      { id: 'cesareas', tipo: 'num', rotulo: 'Cesáreas' },
      { id: 'abortos', tipo: 'num', rotulo: 'Abortos' },
      { id: 'gestacao_futura', tipo: 'um', rotulo: 'Deseja engravidar no futuro', op: ['Não', 'Sim', 'Indecisa'], col: 2 },
      { id: 'amamentacao', tipo: 'um', rotulo: 'Amamentou', op: ['Não', 'Sim'], col: 2 },
      { id: 'dum', tipo: 'data', rotulo: 'Data da última menstruação' },
    ]},
    { id: 'medidas', titulo: 'Peso e medidas', campos: [
      { id: 'peso', tipo: 'num', rotulo: 'Peso (kg)', imp: true },
      { id: 'altura', tipo: 'num', rotulo: 'Altura (cm)', imp: true },
      { id: 'imc', tipo: 'calc', rotulo: 'IMC', calc: d => { const v = imc(d); return v ? `${v.toFixed(1).replace('.', ',')} kg/m² (${classeImc(v)})` : ''; } },
      { id: 'bariatrica', tipo: 'um', rotulo: 'Cirurgia bariátrica', op: ['Não', 'Sim'], col: 2 },
      { id: 'bari_data', tipo: 'texto', rotulo: 'Quando (mês/ano)', se: d => d.bariatrica === 'Sim' },
      { id: 'peso_max', tipo: 'num', rotulo: 'Peso máximo (kg)', se: d => d.bariatrica === 'Sim' },
      { id: 'peso_estavel', tipo: 'num', rotulo: 'Peso estável há (meses)', se: d => d.bariatrica === 'Sim' },
    ]},
    { id: 'questionarios', titulo: 'Questionários', campos: [
      { id: 'phq_nota', tipo: 'nota', texto: 'PHQ-4 — nas últimas 2 semanas, com que frequência o paciente se incomodou com:' },
      { id: 'phq1', tipo: 'um', rotulo: 'Sentir-se nervoso(a), ansioso(a) ou muito tenso(a)', op: PL_PHQ, col: 4, fora: true },
      { id: 'phq2', tipo: 'um', rotulo: 'Não conseguir impedir ou controlar as preocupações', op: PL_PHQ, col: 4, fora: true },
      { id: 'phq3', tipo: 'um', rotulo: 'Pouco interesse ou pouco prazer em fazer as coisas', op: PL_PHQ, col: 4, fora: true },
      { id: 'phq4', tipo: 'um', rotulo: 'Sentir-se para baixo, deprimido(a) ou sem perspectiva', op: PL_PHQ, col: 4, fora: true },
      { id: 'phq', tipo: 'calc', rotulo: 'PHQ-4', col: 4, calc: phq },
      { id: 'dismorfia', tipo: 'um', rotulo: 'Dismorfia corporal', op: ['Sem sinais', 'Suspeita — investigar', 'Encaminhado(a) à psicologia/psiquiatria'], col: 4 },
    ]},
    { id: 'exame', titulo: 'Exame físico', campos: [
      { id: 'exame_geral', tipo: 'area', rotulo: 'Estado geral e achados gerais', imp: true, col: 4 },
      { id: 'mamas_nota', tipo: 'nota', texto: 'Mamas', se: d => temRegiao(d, 'Mamas') },
      { id: 'mama_volume', tipo: 'um', rotulo: 'Volume', op: ['Pequeno', 'Médio', 'Grande'], se: d => temRegiao(d, 'Mamas'), col: 2 },
      { id: 'mama_simetria', tipo: 'um', rotulo: 'Simetria', op: ['Simétricas', 'Maior à direita', 'Maior à esquerda'], se: d => temRegiao(d, 'Mamas'), col: 2 },
      { id: 'ptose_d', tipo: 'um', rotulo: 'Ptose — direita', op: ['Sem ptose', 'Grau I', 'Grau II', 'Grau III', 'Pseudoptose'], se: d => temRegiao(d, 'Mamas'), col: 2 },
      { id: 'ptose_e', tipo: 'um', rotulo: 'Ptose — esquerda', op: ['Sem ptose', 'Grau I', 'Grau II', 'Grau III', 'Pseudoptose'], se: d => temRegiao(d, 'Mamas'), col: 2 },
      { id: 'fm_d', tipo: 'num', rotulo: 'Fúrcula–mamilo D (cm)', se: d => temRegiao(d, 'Mamas') },
      { id: 'fm_e', tipo: 'num', rotulo: 'Fúrcula–mamilo E (cm)', se: d => temRegiao(d, 'Mamas') },
      { id: 'sm_d', tipo: 'num', rotulo: 'Sulco–mamilo D (cm)', se: d => temRegiao(d, 'Mamas') },
      { id: 'sm_e', tipo: 'num', rotulo: 'Sulco–mamilo E (cm)', se: d => temRegiao(d, 'Mamas') },
      { id: 'dim', tipo: 'num', rotulo: 'Distância intermamilar (cm)', se: d => temRegiao(d, 'Mamas') },
      { id: 'mama_palpacao', tipo: 'texto', rotulo: 'Palpação (nódulos, descarga)', se: d => temRegiao(d, 'Mamas'), col: 2 },
      { id: 'abd_nota', tipo: 'nota', texto: 'Abdome', se: d => temRegiao(d, 'Abdome', 'Costas e flancos') },
      { id: 'abd_flacidez', tipo: 'um', rotulo: 'Flacidez de pele', op: ['Leve', 'Moderada', 'Acentuada'], se: d => temRegiao(d, 'Abdome', 'Costas e flancos'), col: 2 },
      { id: 'abd_excesso', tipo: 'um', rotulo: 'Excesso de pele', op: ['Ausente', 'Infraumbilical', 'Supra e infraumbilical'], se: d => temRegiao(d, 'Abdome'), col: 2 },
      { id: 'abd_diastase', tipo: 'um', rotulo: 'Diástase dos retos', op: ['Ausente', 'Presente'], se: d => temRegiao(d, 'Abdome'), col: 2 },
      { id: 'abd_hernia', tipo: 'um', rotulo: 'Hérnia', op: ['Ausente', 'Umbilical', 'Incisional', 'Outra'], se: d => temRegiao(d, 'Abdome'), col: 2 },
      { id: 'abd_cicatrizes', tipo: 'texto', rotulo: 'Cicatrizes e lipodistrofia', se: d => temRegiao(d, 'Abdome', 'Costas e flancos'), col: 4 },
      { id: 'palp_nota', tipo: 'nota', texto: 'Pálpebras', se: d => temRegiao(d, 'Pálpebras') },
      { id: 'palp_sup', tipo: 'um', rotulo: 'Excesso de pele superior', op: ['Ausente', 'Leve', 'Moderado', 'Acentuado'], se: d => temRegiao(d, 'Pálpebras'), col: 2 },
      { id: 'palp_inf', tipo: 'um', rotulo: 'Excesso de pele inferior', op: ['Ausente', 'Leve', 'Moderado', 'Acentuado'], se: d => temRegiao(d, 'Pálpebras'), col: 2 },
      { id: 'palp_bolsas', tipo: 'varios', rotulo: 'Bolsas de gordura', op: ['Superior medial', 'Superior central', 'Inferior medial', 'Inferior central', 'Inferior lateral'], se: d => temRegiao(d, 'Pálpebras'), col: 4 },
      { id: 'palp_ptose', tipo: 'um', rotulo: 'Ptose palpebral', op: ['Ausente', 'À direita', 'À esquerda', 'Bilateral'], se: d => temRegiao(d, 'Pálpebras'), col: 2 },
      { id: 'palp_snap', tipo: 'um', rotulo: 'Snap-back test', op: ['Normal', 'Lento à direita', 'Lento à esquerda', 'Lento bilateral'], se: d => temRegiao(d, 'Pálpebras'), col: 2 },
      { id: 'nariz_nota', tipo: 'nota', texto: 'Nariz', se: d => temRegiao(d, 'Nariz') },
      { id: 'nariz_resp', tipo: 'um', rotulo: 'Queixa respiratória', op: ['Não', 'Sim'], se: d => temRegiao(d, 'Nariz'), col: 2 },
      { id: 'nariz_dorso', tipo: 'um', rotulo: 'Dorso', op: ['Retilíneo', 'Giba', 'Em sela', 'Largo'], se: d => temRegiao(d, 'Nariz'), col: 2 },
      { id: 'nariz_ponta', tipo: 'um', rotulo: 'Ponta', op: ['Adequada', 'Bulbosa', 'Caída', 'Projetada demais'], se: d => temRegiao(d, 'Nariz'), col: 2 },
      { id: 'nariz_desvio', tipo: 'um', rotulo: 'Desvio', op: ['Ausente', 'Septal', 'Laterorrinia'], se: d => temRegiao(d, 'Nariz'), col: 2 },
      { id: 'face_obs', tipo: 'texto', rotulo: 'Face e pescoço: flacidez, sulcos, outros achados', se: d => temRegiao(d, 'Face', 'Pescoço', 'Orelhas'), col: 4 },
      { id: 'lesoes', tipo: 'area', rotulo: 'Lesões: uma por linha (local, tamanho, aspecto)', se: d => temRegiao(d, 'Lesão de pele', 'Cicatriz'), col: 4 },
      { id: 'exame_outros', tipo: 'area', rotulo: 'Outros achados por região', col: 4 },
    ]},
    { id: 'plano', titulo: 'Diagnóstico e plano', campos: [
      { id: 'diagnostico', tipo: 'texto', rotulo: 'Diagnóstico / indicação', imp: true, col: 4 },
      { id: 'cirurgia', tipo: 'texto', rotulo: 'Cirurgia proposta', lista: 'pl-procs', imp: true, col: 2 },
      { id: 'associadas', tipo: 'texto', rotulo: 'Cirurgias associadas', lista: 'pl-procs', col: 2 },
      { id: 'tecnica', tipo: 'texto', rotulo: 'Técnica planejada', col: 4 },
      { id: 'anestesia', tipo: 'varios', rotulo: 'Anestesia', op: ['Local', 'Sedação', 'Raqui/peridural', 'Geral'], col: 2 },
      { id: 'regime', tipo: 'um', rotulo: 'Regime', op: ['Ambulatorial', 'Hospital-dia', 'Internação'], col: 2 },
      { id: 'exames_pedidos', tipo: 'varios', rotulo: 'Exames pedidos', op: PL_EXAMES, col: 4 },
      { id: 'exames_outros', tipo: 'texto', rotulo: 'Outros exames', col: 4 },
      { id: 'fotos_pedidas', tipo: 'um', rotulo: 'Documentação fotográfica', op: ['Feita na consulta', 'Pedida', 'Não necessária'], col: 2 },
      { id: 'termo', tipo: 'um', rotulo: 'Termo de consentimento', op: ['Entregue e explicado', 'A entregar', 'Assinado'], imp: true, col: 2 },
      { id: 'conduta', tipo: 'area', rotulo: 'Conduta e orientações', imp: true, col: 4 },
      { id: 'retorno', tipo: 'texto', rotulo: 'Retorno', ph: 'Ex.: com exames e risco cirúrgico', col: 2 },
    ]},
  ];

  const preenchido = v => Array.isArray(v) ? v.length > 0 : v != null && String(v).trim() !== '';
  const visivel = (c, d) => !c.se || c.se(d);
  function faltam(d){
    const l = [];
    SECOES.forEach(s => { if (s.se && !s.se(d)) return; s.campos.forEach(c => { if (c.imp && visivel(c, d) && !preenchido(d[c.id])) l.push({ s, c }); }); });
    return l;
  }
  function progresso(d){
    let total = 0, ok = 0;
    SECOES.forEach(s => { if (s.se && !s.se(d)) return; s.campos.forEach(c => { if (c.imp && visivel(c, d)) { total++; if (preenchido(d[c.id])) ok++; } }); });
    return total ? Math.round(ok / total * 100) : 0;
  }
  // Texto corrido para o prontuário: só o que foi preenchido.
  function texto(d){
    const blocos = [];
    SECOES.forEach(s => {
      if (s.se && !s.se(d)) return;
      const linhas = [];
      s.campos.forEach(c => {
        if (!visivel(c, d) || c.fora || c.tipo === 'nota') return;
        let v = c.tipo === 'calc' ? c.calc(d) : d[c.id];
        if (!preenchido(v)) return;
        if (Array.isArray(v)) v = v.join(', ');
        if (c.tipo === 'data') v = fmtData(v);
        if (c.tipo === 'num') v = String(v).replace('.', ',');
        linhas.push(`${c.rotulo}: ${String(v).trim()}`);
      });
      if (linhas.length) blocos.push(s.titulo.toUpperCase() + '\n' + linhas.join('\n'));
    });
    return blocos.join('\n\n');
  }
  return { SECOES, faltam, progresso, texto, preenchido, visivel };
})();

const PLASTICA = (() => {
  const el = id => document.getElementById(id);
  const ABAS = ['ficha', 'desenhos', 'fotos', 'termos'];
  const MOMENTOS = { pre: 'Pré-operatório', pos: 'Pós-operatório', retorno: 'Retorno', outro: 'Outras' };
  let pac = null, d = {}, fichaId = null, fichaAutor = null, sujo = false, fichas = [], midias = [], termos = [], modelos = [];

  const souAutor = () => !fichaAutor || fichaAutor === APP.eu.id;
  const feminino = () => /^f/i.test(pac?.sexo || '');
  const clinicaId = () => APP.eu.clinica_id || 'demo';

  async function abrir(p){
    if (sujo && pac?.id !== p.id && !confirm('A ficha de cirurgia plástica tem alterações não salvas. Sair mesmo assim?')) return;
    pac = p; sujo = false; fichaId = null; fichaAutor = null; d = {};
    APP.irPara('plastica', true);
    el('pl-pac').textContent = [p.nome, p.data_nasc ? idadeDe(p.data_nasc) : '', p.convenio].filter(Boolean).join(' · ');
    aba('ficha');
    await recarregar();
  }
  function voltar(){
    if (sujo && !confirm('A ficha tem alterações não salvas. Sair mesmo assim?')) return;
    sujo = false;
    if (pac?.id) FICHA.abrir(pac.id); else FICHA.lista();
  }
  function aba(nome){
    ABAS.forEach(a => { el('pl-' + a).hidden = a !== nome; el('pl-ab-' + a).classList.toggle('on', a === nome); });
    if (nome === 'fotos' && pac) prepararFotos();
  }
  async function recarregar(){
    try {
      carregando(true);
      [fichas, midias, termos, modelos] = await Promise.all([
        DB.plastica.fichas.listar({ paciente_id: pac.id }),
        DB.plastica.midias.listar({ paciente_id: pac.id }),
        DB.plastica.termos.listar({ paciente_id: pac.id }),
        DB.plastica.termosModelo.listar(),
      ]);
      const minhaUltima = fichas[0];
      if (minhaUltima && !fichaId) carregarFicha(minhaUltima); else if (!fichaId) novaFicha(true);
      listarFichas(); renderDesenhos(); renderFotos(); renderExames(); renderTermos();
    } catch (err) {
      toast('Erro ao abrir a cirurgia plástica: ' + err.message + (/relation|does not exist|schema cache/i.test(err.message) ? ' (rode o sql/05_cirurgia_plastica.sql no Supabase)' : ''), 'err');
    } finally { carregando(false); }
  }

  // ═══ FICHA ═══
  function campoHtml(c){
    const col = c.col ? ` col-${c.col}` : '';
    const v = d[c.id];
    if (c.tipo === 'nota') return `<div class="pl-campo pl-nota col-4" data-c="${c.id}">${esc(c.texto)}</div>`;
    let inp = '';
    if (c.tipo === 'um' || c.tipo === 'varios') {
      inp = `<div class="chips">${c.op.map(o => `<button type="button" class="chip${(c.tipo === 'um' ? v === o : (v || []).includes(o)) ? ' on' : ''}" data-v="${esc(o)}"
        onclick="PLASTICA.marcar('${c.id}', this.dataset.v)">${esc(o)}</button>`).join('')}</div>`;
    } else if (c.tipo === 'area') {
      inp = `<textarea rows="3" data-i="${c.id}" placeholder="${esc(c.ph || '')}" oninput="PLASTICA.digitou('${c.id}', this.value)">${esc(v || '')}</textarea>`;
    } else if (c.tipo === 'calc') {
      inp = `<div class="pl-calc" data-calc="${c.id}">—</div>`;
    } else {
      const tipo = c.tipo === 'num' ? 'number" step="any' : c.tipo === 'data' ? 'date' : 'text';
      inp = `<input type="${tipo}" data-i="${c.id}" value="${esc(v ?? '')}" placeholder="${esc(c.ph || '')}"${c.lista ? ` list="${c.lista}"` : ''}
        oninput="PLASTICA.digitou('${c.id}', this.value)">`;
    }
    return `<div class="pl-campo${col}" data-c="${c.id}"><span class="pl-rot">${esc(c.rotulo)}${c.imp ? ' <i class="pl-imp" title="Importante">●</i>' : ''}</span>${inp}</div>`;
  }
  function renderFicha(){
    d._feminino = feminino();
    el('pl-form').innerHTML = `<datalist id="pl-procs">${PL_PROCEDIMENTOS.map(p => `<option value="${esc(p)}">`).join('')}</datalist>` +
      PL_FICHA.SECOES.map(s => `<section class="card pl-sec" id="pl-sec-${s.id}">
        <div class="card-hdr"><h2>${esc(s.titulo)}</h2><span class="pl-sec-st" data-st="${s.id}"></span></div>
        <div class="pl-campos">${s.campos.map(campoHtml).join('')}</div></section>`).join('');
    const ro = !souAutor();
    el('pl-form').querySelectorAll('input,textarea,button').forEach(x => x.disabled = ro);
    atualizar();
  }
  // Atualiza visibilidade, calculados, chips e a barra sem redesenhar (o cursor não sai do campo).
  function atualizar(){
    PL_FICHA.SECOES.forEach(s => {
      const sec = el('pl-sec-' + s.id); if (!sec) return;
      sec.hidden = !!(s.se && !s.se(d));
      let tot = 0, ok = 0;
      s.campos.forEach(c => {
        const w = sec.querySelector(`[data-c="${c.id}"]`); if (!w) return;
        const vis = PL_FICHA.visivel(c, d); w.hidden = !vis;
        if (c.tipo === 'calc') w.querySelector('.pl-calc').textContent = c.calc(d) || '—';
        if (c.tipo === 'um' || c.tipo === 'varios') w.querySelectorAll('.chip').forEach(b => b.classList.toggle('on', c.tipo === 'um' ? d[c.id] === b.dataset.v : (d[c.id] || []).includes(b.dataset.v)));
        if (c.imp && vis) { tot++; if (PL_FICHA.preenchido(d[c.id])) ok++; }
        w.classList.toggle('falta', !!(c.imp && vis && !PL_FICHA.preenchido(d[c.id])));
      });
      sec.querySelector('[data-st]').textContent = tot ? `${ok}/${tot}` : '';
      sec.querySelector('[data-st]').classList.toggle('ok', tot > 0 && ok === tot);
    });
    const pct = PL_FICHA.progresso(d);
    el('pl-prog-num').textContent = pct + '%';
    el('pl-prog-barra').style.width = pct + '%';
    const f = PL_FICHA.faltam(d);
    el('pl-falta').innerHTML = f.length
      ? `<div class="pl-falta-tit">Falta preencher</div>` + f.map(({ s, c }) => `<button type="button" onclick="PLASTICA.irCampo('${c.id}')"><span>${esc(s.titulo)}</span>${esc(c.rotulo)}</button>`).join('')
      : `<div class="pl-completo"><i class="ti ti-circle-check"></i> Tudo o que é importante está preenchido.</div>`;
  }
  function marcar(id, v){
    const c = PL_FICHA.SECOES.flatMap(s => s.campos).find(x => x.id === id); if (!c || !souAutor()) return;
    if (c.tipo === 'um') d[id] = d[id] === v ? '' : v;
    else {
      let l = (d[id] || []).slice();
      if (l.includes(v)) l = l.filter(x => x !== v);
      else { l.push(v); if (['Nega', 'Nenhum'].includes(v)) l = [v]; else l = l.filter(x => !['Nega', 'Nenhum'].includes(x)); }
      d[id] = l;
    }
    sujo = true; atualizar();
  }
  function digitou(id, v){ d[id] = v; sujo = true; atualizar(); }
  function irCampo(id){
    const w = el('pl-form').querySelector(`[data-c="${id}"]`); if (!w) return;
    w.scrollIntoView({ behavior: 'smooth', block: 'center' });
    w.classList.add('pisca'); setTimeout(() => w.classList.remove('pisca'), 1400);
    setTimeout(() => w.querySelector('input,textarea,button')?.focus({ preventScroll: true }), 350);
  }
  function carregarFicha(f){
    if (sujo && !confirm('Há alterações não salvas nesta ficha. Abrir outra mesmo assim?')) return;
    fichaId = f.id; fichaAutor = f.autor_id; d = { ...(f.dados || {}) }; sujo = false;
    const autor = APP.equipe.find(m => m.id === f.autor_id);
    el('pl-ficha-info').textContent = `Ficha de ${fmtDataHora(f.criado_em)}${autor ? ' — ' + autor.nome : ''}${souAutor() ? '' : ' (só o autor altera)'}`;
    renderFicha(); listarFichas();
  }
  function novaFicha(silencioso){
    if (!silencioso && sujo && !confirm('Há alterações não salvas. Começar uma ficha nova mesmo assim?')) return;
    // Antecedentes e hábitos costumam se repetir: a ficha nova já vem com os da última.
    const ult = fichas[0]?.dados || {};
    const herda = ['comorbidades', 'comorb_obs', 'tvp', 'tvp_obs', 'trombofilia', 'tvp_familia', 'alergias', 'medicamentos', 'med_atencao', 'cirurgias',
                   'intercorrencias', 'queloide', 'tabagismo', 'fumo_anos', 'fumo_macos', 'fumo_parou', 'alcool', 'drogas', 'gestacoes', 'partos_normais',
                   'cesareas', 'abortos', 'altura', 'bariatrica', 'bari_data', 'peso_max'];
    d = {}; herda.forEach(k => { if (ult[k] != null) d[k] = Array.isArray(ult[k]) ? ult[k].slice() : ult[k]; });
    if (fichas.length) d.tipo = 'Retorno';
    fichaId = null; fichaAutor = null; sujo = false;
    el('pl-ficha-info').textContent = fichas.length ? 'Ficha nova. Antecedentes e hábitos vieram da última ficha: confira.' : 'Ficha nova.';
    renderFicha(); listarFichas();
  }
  function listarFichas(){
    el('pl-fichas').innerHTML = fichas.length ? fichas.map(f => {
      const a = APP.equipe.find(m => m.id === f.autor_id);
      return `<button type="button" class="pl-ficha-it${f.id === fichaId ? ' on' : ''}" onclick="PLASTICA.abrirFicha('${f.id}')">
        <b>${fmtDataHora(f.criado_em)}</b><span>${esc([f.dados?.tipo, f.dados?.cirurgia, a?.nome].filter(Boolean).join(' · '))}</span></button>`;
    }).join('') : '<div class="vazio">Nenhuma ficha salva ainda.</div>';
  }
  async function salvarFicha(){
    if (!souAutor()) { toast('Esta ficha é de outro médico: só o autor altera. Use "Nova ficha".', 'err'); return; }
    const { _feminino, ...dados } = d;
    try {
      carregando(true);
      const salvo = await DB.plastica.fichas.salvar({ id: fichaId, paciente_id: pac.id, dados, texto: PL_FICHA.texto(d),
        ...(fichaId ? { atualizado_em: new Date().toISOString() } : {}) });
      fichaId = salvo.id; fichaAutor = salvo.autor_id || APP.eu.id; sujo = false;
      fichas = await DB.plastica.fichas.listar({ paciente_id: pac.id });
      listarFichas();
      toast('Ficha salva.');
    } catch (err) { toast('Erro ao salvar a ficha: ' + err.message, 'err'); }
    finally { carregando(false); }
  }
  function verTexto(){
    const t = PL_FICHA.texto(d);
    if (!t) { toast('A ficha ainda está vazia.', 'err'); return; }
    const pf = APP.perfilImpressao(fichaAutor || APP.eu.id);
    const conteudo = `<section class="pagina"><div class="tit">FICHA DE CIRURGIA PLÁSTICA</div>
      <p><b>Paciente:</b> ${esc(pac.nome)}${pac.data_nasc ? ' — ' + esc(idadeDe(pac.data_nasc)) : ''}${pac.convenio ? ' — ' + esc(pac.convenio) : ''}</p>
      ${IMPRESSAO.corpoHtml(t)}${IMPRESSAO.assinaturaHtml(pf)}</section>`;
    // Mostra o texto para copiar e oferece imprimir.
    el('tp-titulo').textContent = 'Texto da ficha';
    el('tp-sub').textContent = pac.nome;
    el('tp-texto').value = t; el('tp-texto').readOnly = false;
    el('tp-modal').dataset.modo = 'ficha';
    el('tp-modal').classList.add('so-texto');
    el('tp-modal').showModal();
    PLASTICA._imprimirFicha = () => IMPRESSAO.imprimirDoc('Ficha de cirurgia plástica — ' + pac.nome, conteudo, pf);
  }

  // ═══ DESENHOS ═══
  async function urlsDe(lista){ const c = lista.map(m => m.caminho).filter(Boolean); return c.length ? DB.arquivos.urls(c) : {}; }
  async function renderDesenhos(){
    el('pl-modelos-desenho').innerHTML = Object.entries(DESENHO.MODELOS).map(([id, m]) =>
      `<button type="button" class="pl-modelo" onclick="PLASTICA.desenhar('${id}')">${DESENHO.miniatura(id)}<span>${esc(m.nome)}</span></button>`).join('');
    const ds = midias.filter(m => m.tipo === 'desenho');
    if (!ds.length) { el('pl-lista-desenhos').innerHTML = '<div class="vazio">Nenhum desenho salvo.</div>'; return; }
    const u = await urlsDe(ds).catch(() => ({}));
    el('pl-lista-desenhos').innerHTML = ds.map(m => cartaoMidia(m, u[m.caminho], m.titulo || DESENHO.MODELOS[m.regiao]?.nome || 'Desenho', true)).join('');
  }
  function cartaoMidia(m, url, legenda, imprimir){
    const meu = m.autor_id === APP.eu.id || APP.eu.admin;
    return `<figure class="pl-item">
      <button type="button" class="pl-thumb" style="${url ? `background-image:url('${url}')` : ''}" onclick="verImagem('${url || ''}')"></button>
      <figcaption><b>${esc(legenda)}</b><span>${fmtData(m.data || m.criado_em)}</span></figcaption>
      <div class="pl-item-acoes">${imprimir ? `<button type="button" class="btn-link" onclick="PLASTICA.imprimirMidia('${m.id}')">Imprimir</button>` : ''}
        ${meu ? `<button type="button" class="btn-link perigo" onclick="PLASTICA.excluirMidia('${m.id}')">Excluir</button>` : ''}</div>
    </figure>`;
  }
  function desenhar(id){
    DESENHO.abrir(id, async (blob, legenda, modelo) => {
      const caminho = await DB.arquivos.enviar(blob, clinicaId(), pac.id, 'plastica');
      await DB.plastica.midias.salvar({ paciente_id: pac.id, tipo: 'desenho', regiao: modelo, titulo: legenda || null, data: hojeISO(), caminho, mime: 'image/png' });
      midias = await DB.plastica.midias.listar({ paciente_id: pac.id });
      renderDesenhos(); toast('Desenho salvo.');
    });
  }
  async function imprimirMidia(id){
    const m = midias.find(x => x.id === id); if (!m) return;
    const url = (await DB.arquivos.urls([m.caminho]))[m.caminho];
    const pf = APP.perfilImpressao(m.autor_id);
    IMPRESSAO.imprimirDoc('Desenho — ' + pac.nome, `<section class="pagina"><div class="tit">${esc((m.titulo || DESENHO.MODELOS[m.regiao]?.nome || 'DESENHO').toUpperCase())}</div>
      <p><b>Paciente:</b> ${esc(pac.nome)} — ${fmtData(m.data)}</p>
      <img src="${url}" style="display:block;max-width:100%;max-height:200mm;margin:4mm auto">${IMPRESSAO.assinaturaHtml(pf)}</section>`, pf);
  }
  async function excluirMidia(id){
    const m = midias.find(x => x.id === id); if (!m || !confirm('Excluir este item? Isso não pode ser desfeito.')) return;
    try {
      await DB.plastica.midias.excluir(id);
      if (m.caminho) DB.arquivos.excluir([m.caminho]).catch(() => {});
      midias = midias.filter(x => x.id !== id);
      renderDesenhos(); renderFotos(); renderExames(); toast('Excluído.');
    } catch (err) { toast('Erro ao excluir: ' + err.message, 'err'); }
  }

  // ═══ FOTOS ═══
  function prepararFotos(){
    const sel = el('pl-foto-regiao');
    if (!sel.options.length) sel.innerHTML = PL_REGIOES.map(r => `<option>${esc(r)}</option>`).join('');
    // Região inicial = a primeira da ficha, só uma vez por paciente (depois fica a escolha do médico).
    // (enquanto o médico não escolher outra na lista).
    if (sel.dataset.pac !== pac.id) { sel.dataset.pac = pac.id; sel.dataset.manual = ''; }
    if (!sel.dataset.manual) sel.value = (d.regioes || [])[0] || PL_REGIOES[0];
    if (!el('pl-foto-data').value) el('pl-foto-data').value = hojeISO();
    el('pl-ex-nomes').innerHTML = PL_EXAMES.map(e => `<option value="${esc(e)}">`).join('');
    if (!el('pl-ex-data').value) el('pl-ex-data').value = hojeISO();
  }
  async function guardarFoto(blob){
    const caminho = await DB.arquivos.enviar(blob, clinicaId(), pac.id, 'plastica');
    return DB.plastica.midias.salvar({ paciente_id: pac.id, tipo: 'foto', regiao: el('pl-foto-regiao').value, momento: el('pl-foto-momento').value,
      data: el('pl-foto-data').value || hojeISO(), caminho, mime: 'image/jpeg' });
  }
  async function fotosDoComputador(inp){
    const arq = Array.from(inp.files); inp.value = ''; if (!arq.length) return;
    try {
      carregando(true);
      for (const f of arq) { const r = await reduzirFoto(f, 1600); await guardarFoto(r.blob); }
      midias = await DB.plastica.midias.listar({ paciente_id: pac.id });
      renderFotos(); toast(arq.length > 1 ? `${arq.length} fotos adicionadas.` : 'Foto adicionada.');
    } catch (err) { toast('Erro ao enviar: ' + err.message, 'err'); }
    finally { carregando(false); }
  }
  function fotosCelular(){ CELULAR.abrir(pac, 'galeria'); }
  // Chamado pela janela do QR code a cada foto que chega do celular.
  async function receberFotos(lista){
    for (const f of lista) await guardarFoto(f.blob);
    midias = await DB.plastica.midias.listar({ paciente_id: pac.id });
    renderFotos();
  }
  async function renderFotos(){
    prepararFotos();
    const fs = midias.filter(m => m.tipo === 'foto');
    if (!fs.length) { el('pl-lista-fotos').innerHTML = '<div class="vazio">Nenhuma foto ainda. Escolha a região e o momento acima e adicione.</div>'; return; }
    const u = await urlsDe(fs).catch(() => ({}));
    el('pl-lista-fotos').innerHTML = Object.entries(MOMENTOS).map(([k, nome]) => {
      const l = fs.filter(m => (m.momento || 'outro') === k); if (!l.length) return '';
      return `<div class="pl-grupo"><h3>${nome} <span>${l.length}</span></h3><div class="pl-galeria">${l.map(m => cartaoMidia(m, u[m.caminho], m.regiao || 'Foto')).join('')}</div></div>`;
    }).join('');
  }

  // ═══ EXAMES ═══
  async function salvarExame(){
    const titulo = el('pl-ex-titulo').value.trim();
    if (!titulo) { toast('Informe o nome do exame.', 'err'); el('pl-ex-titulo').focus(); return; }
    const arq = el('pl-ex-arquivo').files[0];
    try {
      carregando(true);
      let caminho = null, mime = null;
      if (arq) {
        if (arq.size > 10 * 1024 * 1024) throw new Error('O arquivo passa de 10 MB.');
        const blob = /^image\//.test(arq.type) ? (await reduzirFoto(arq, 2000)).blob : arq;
        mime = blob.type || arq.type; caminho = await DB.arquivos.enviar(blob, clinicaId(), pac.id, 'plastica');
      }
      await DB.plastica.midias.salvar({ paciente_id: pac.id, tipo: 'exame', titulo, data: el('pl-ex-data').value || hojeISO(),
        resultado: el('pl-ex-resultado').value.trim() || null, caminho, mime });
      el('pl-ex-titulo').value = ''; el('pl-ex-resultado').value = ''; el('pl-ex-arquivo').value = '';
      midias = await DB.plastica.midias.listar({ paciente_id: pac.id });
      renderExames(); toast('Exame adicionado.');
    } catch (err) { toast('Erro ao salvar o exame: ' + err.message, 'err'); }
    finally { carregando(false); }
  }
  function renderExames(){
    const ex = midias.filter(m => m.tipo === 'exame').sort((a, b) => String(b.data).localeCompare(String(a.data)));
    el('pl-lista-exames').innerHTML = ex.length ? `<table class="tabela"><thead><tr><th>Data</th><th>Exame</th><th>Resultado</th><th></th></tr></thead><tbody>
      ${ex.map(m => `<tr><td class="num">${fmtData(m.data)}</td><td class="forte">${esc(m.titulo)}</td><td>${esc(m.resultado || '')}</td>
        <td class="acoes-linha">${m.caminho ? `<button type="button" class="btn sec peq" onclick="PLASTICA.abrirArquivo('${m.id}')">${m.mime === 'application/pdf' ? 'PDF' : 'Imagem'}</button>` : ''}
        ${m.autor_id === APP.eu.id || APP.eu.admin ? `<button type="button" class="btn-icone" title="Excluir" onclick="PLASTICA.excluirMidia('${m.id}')"><i class="ti ti-trash"></i></button>` : ''}</td></tr>`).join('')}
      </tbody></table>` : '<div class="vazio">Nenhum exame registrado.</div>';
  }
  async function abrirArquivo(id){
    const m = midias.find(x => x.id === id); if (!m?.caminho) return;
    const url = (await DB.arquivos.urls([m.caminho]))[m.caminho];
    if (!url) { toast('Arquivo indisponível.', 'err'); return; }
    if (m.mime === 'application/pdf') {
      // data: URL (modo demonstração) não abre direto em nova aba: converte para blob.
      const href = url.startsWith('data:') ? URL.createObjectURL(await (await fetch(url)).blob()) : url;
      window.open(href, '_blank', 'noopener');
    } else verImagem(url);
  }

  // ═══ TERMOS DO PACIENTE ═══
  let termoAtual = null;
  function renderTermos(){
    const ativos = modelos.filter(m => m.ativo !== false).sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'));
    el('pl-tm-modelo').innerHTML = ativos.map(m => `<option value="${m.id}">${esc(m.titulo)}</option>`).join('');
    el('pl-tm-aviso').innerHTML = ativos.length ? '' : 'Nenhum modelo cadastrado. Abra <b>Termos de consentimento</b> no menu e use “Carregar modelos do HUPE” ou crie um modelo.';
    modeloEscolhido();
    el('pl-lista-termos').innerHTML = termos.length ? `<table class="tabela"><thead><tr><th>Termo</th><th>Procedimento</th><th>Preparado</th><th>Entregue</th><th>Assinado</th><th></th></tr></thead><tbody>
      ${termos.map(t => `<tr><td class="forte">${esc(t.titulo)}</td><td>${esc(t.procedimento || '')}</td><td class="num">${fmtData(t.criado_em)}</td>
        <td class="num">${t.entregue_em ? fmtData(t.entregue_em) : '<span class="suave">—</span>'}</td>
        <td class="num">${t.assinado_em ? fmtData(t.assinado_em) : t.assinatura_status === 'pendente' ? '<span class="tag-pend">aguardando</span>' : '<span class="suave">—</span>'}${t.assinatura_status === 'assinado' ? ' <span class="tag-ok">eletrônica</span>' : ''}${t.caminho_assinado ? ' <i class="ti ti-paperclip" title="Termo assinado anexado"></i>' : ''}</td>
        <td class="acoes-linha"><button type="button" class="btn sec peq" onclick="PLASTICA.abrirTermo('${t.id}')">Abrir</button></td></tr>`).join('')}
      </tbody></table>` : '<div class="vazio">Nenhum termo preparado para este paciente.</div>';
  }
  function modeloEscolhido(){
    const m = modelos.find(x => x.id === el('pl-tm-modelo').value);
    el('pl-tm-proc').value = d.cirurgia || m?.procedimento || '';
  }
  // Troca os campos {{…}} pelos dados do paciente, da clínica e do médico.
  function preencher(texto, p, procedimento, medicoId){
    const pf = APP.perfilImpressao(medicoId || APP.eu.id);
    const hoje = new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
    const v = { paciente: p.nome || '____________________', cpf: p.cpf ? fmtCpf(p.cpf) : '____________________', nascimento: p.data_nasc ? fmtData(p.data_nasc) : '____/____/______',
                procedimento: procedimento || '____________________', clinica: pf.clinica || 'clínica', cidade: pf.cidade || '', data: hoje,
                medico: pf.nome || '', crm: pf.crm || '' };
    return texto.replace(/\{\{\s*(\w+)\s*\}\}/g, (x, k) => k in v ? v[k] : x);
  }
  async function novoTermo(){
    const m = modelos.find(x => x.id === el('pl-tm-modelo').value);
    if (!m) { toast('Escolha um modelo de termo.', 'err'); return; }
    const proc = el('pl-tm-proc').value.trim();
    try {
      carregando(true);
      const t = await DB.plastica.termos.salvar({ paciente_id: pac.id, modelo_id: m.id, titulo: m.titulo, procedimento: proc || null,
        texto: preencher(m.texto, pac, proc) });
      termos = await DB.plastica.termos.listar({ paciente_id: pac.id });
      renderTermos(); abrirTermo(t.id);
    } catch (err) { toast('Erro ao preparar o termo: ' + err.message, 'err'); }
    finally { carregando(false); }
  }
  function abrirTermo(id){
    const t = termos.find(x => x.id === id); if (!t) return;
    termoAtual = t;
    const meu = t.autor_id === APP.eu.id;
    el('tp-modal').dataset.modo = 'termo'; el('tp-modal').classList.remove('so-texto');
    el('tp-titulo').textContent = t.titulo;
    el('tp-sub').textContent = [pac.nome, t.procedimento].filter(Boolean).join(' · ');
    el('tp-texto').value = t.texto; el('tp-texto').readOnly = !meu || !!t.assinatura_status;
    el('tp-entregue').value = t.entregue_em || ''; el('tp-assinado').value = t.assinado_em || ''; el('tp-arquivo').value = '';
    el('tp-salvar').hidden = el('tp-excluir').hidden = !meu;
    el('tp-assinado-ver').innerHTML = t.caminho_assinado ? `<button type="button" class="btn-link" onclick="PLASTICA.verAssinado()"><i class="ti ti-paperclip"></i> Ver termo assinado</button>` : '';
    renderAssinatura();
    if (!el('tp-modal').open) el('tp-modal').showModal();
  }

  // ── assinatura eletrônica do paciente (link/QR; ver assinar.html) ──
  let pollAss = null;
  const linkAssinar = tk => `${location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '')}assinar.html?t=${tk}${DB.online ? '' : '&demo=1'}`;
  async function renderAssinatura(){
    clearInterval(pollAss);
    const t = termoAtual, box = el('tp-assin'); if (!t) { box.innerHTML = ''; return; }
    const meu = t.autor_id === APP.eu.id;
    if (t.assinatura_status === 'assinado') {
      const a = t.assinatura || {};
      const u = await DB.arquivos.urls([t.caminho_assinatura, t.caminho_selfie].filter(Boolean)).catch(() => ({}));
      const g = a.geo || {};
      const geoTxt = g.lat != null ? `<a href="https://www.google.com/maps?q=${g.lat},${g.lon}" target="_blank" rel="noopener">${g.lat}, ${g.lon}</a> (±${g.precisao_m} m)` : 'não autorizada pelo paciente';
      box.innerHTML = `<div class="tp-ok"><div class="tp-ok-tit"><i class="ti ti-shield-check"></i> Assinado eletronicamente em ${esc(fmtDataHora(a.assinado_em))}</div>
        <div class="tp-ok-grade">
          <div class="tp-ok-imgs">${u[t.caminho_selfie] ? `<button type="button" class="tp-selfie" style="background-image:url('${u[t.caminho_selfie]}')" onclick="verImagem('${u[t.caminho_selfie]}')" title="Selfie"></button>` : ''}
            ${u[t.caminho_assinatura] ? `<img class="tp-rubrica" src="${u[t.caminho_assinatura]}" alt="Assinatura">` : ''}</div>
          <dl><dt>Nome informado</dt><dd>${esc(a.nome || '')}</dd><dt>Identificação</dt><dd>${esc(a.documento || '')}</dd>
            <dt>IP</dt><dd>${esc(a.ip || '—')}</dd><dt>Localização</dt><dd>${geoTxt}</dd>
            <dt>Aparelho</dt><dd>${esc([a.aparelho?.plataforma, a.aparelho?.tela, a.aparelho?.fuso].filter(Boolean).join(' · ') || '—')}</dd>
            <dt>Hash SHA-256</dt><dd class="hash">${esc(a.hash_sha256 || t.hash_texto || '')}</dd></dl>
        </div><p class="nota">O texto do termo ficou travado no momento da assinatura. O impresso traz a assinatura e uma página de comprovação.</p></div>`;
      return;
    }
    if (t.assinatura_status === 'pendente') {
      const url = linkAssinar(t.assinatura_token);
      const vencido = new Date(t.assinatura_expira) < new Date();
      const tel = String(pac.whatsapp || pac.telefone || '').replace(/\D/g, '');
      const msg = encodeURIComponent(`Olá, ${pac.nome.split(' ')[0]}! Segue o link para ler e assinar o ${t.titulo.replace(/^Termo de consentimento\s*[—-]\s*/i, 'termo de consentimento — ')}${t.procedimento ? ' (' + t.procedimento + ')' : ''}: ${url}`);
      box.innerHTML = `<div class="tp-pend"><div class="tp-pend-qr" id="tp-qr"></div>
        <div><b>${vencido ? 'O link venceu.' : 'Aguardando a assinatura do paciente.'}</b>
          <p class="nota">${vencido ? 'Gere um novo link para o paciente assinar.' : `O paciente lê o QR code ou abre o link no celular, confere a identidade, tira uma selfie, informa a localização e assina com o dedo. Link válido até ${esc(fmtDataHora(t.assinatura_expira))}.`}</p>
          <div class="cel-link"><input readonly value="${esc(url)}" onclick="this.select()"><button type="button" class="btn sec" onclick="navigator.clipboard.writeText('${esc(url)}').then(() => toast('Link copiado.'))">Copiar</button></div>
          <div class="acoes">${tel ? `<a class="btn sec" target="_blank" rel="noopener" href="https://wa.me/${tel.length <= 11 ? '55' + tel : tel}?text=${msg}"><i class="ti ti-brand-whatsapp"></i>Enviar por WhatsApp</a>` : ''}
            ${meu ? `<button type="button" class="btn sec" onclick="PLASTICA.enviarAssinatura()">Gerar novo link</button><button type="button" class="btn sec perigo" onclick="PLASTICA.cancelarAssinatura()">Cancelar envio</button>` : ''}</div></div></div>`;
      const qr = qrcode(0, 'M'); qr.addData(url); qr.make(); el('tp-qr').innerHTML = qr.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
      if (!vencido) pollAss = setInterval(async () => {
        if (!el('tp-modal').open || termoAtual?.id !== t.id) { clearInterval(pollAss); return; }
        const n = await DB.plastica.termos.obter(t.id).catch(() => null);
        if (n?.assinatura_status === 'assinado') {
          clearInterval(pollAss); termos = await DB.plastica.termos.listar({ paciente_id: pac.id }); renderTermos();
          termoAtual = termos.find(x => x.id === t.id); abrirTermo(t.id); toast('O paciente assinou o termo.');
        }
      }, 4000);
      return;
    }
    box.innerHTML = meu ? `<div class="tp-enviar"><div><b>Assinatura eletrônica</b><p class="nota">Gera um link e um QR code para o paciente assinar no celular, com selfie, localização e assinatura com o dedo. Depois de enviado, o texto fica travado.</p></div>
      <button type="button" class="btn" onclick="PLASTICA.enviarAssinatura()"><i class="ti ti-signature"></i>Enviar para assinatura</button></div>` : '';
  }
  async function enviarAssinatura(){
    const t = termoAtual; if (!t) return;
    if (el('tp-texto').value !== t.texto && !confirm('O texto foi alterado. Salvar as alterações e enviar este texto para assinatura?')) return;
    try {
      carregando(true);
      const tk = crypto.randomUUID ? crypto.randomUUID() : ([1e7]+-1e3+-4e3+-8e3+-1e11).replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
      await DB.plastica.termos.salvar({ id: t.id, texto: el('tp-texto').value, assinatura_status: 'pendente', assinatura_token: tk,
        assinatura_expira: new Date(Date.now() + 72 * 3600e3).toISOString(), entregue_em: t.entregue_em || hojeISO() });
      termos = await DB.plastica.termos.listar({ paciente_id: pac.id }); renderTermos(); abrirTermo(t.id);
    } catch (err) { toast('Erro ao gerar o link: ' + err.message, 'err'); }
    finally { carregando(false); }
  }
  async function cancelarAssinatura(){
    const t = termoAtual; if (!t || !confirm('Cancelar o envio? O link deixa de funcionar e o texto volta a poder ser editado.')) return;
    try { await DB.plastica.termos.salvar({ id: t.id, assinatura_status: null, assinatura_token: null, assinatura_expira: null });
      termos = await DB.plastica.termos.listar({ paciente_id: pac.id }); renderTermos(); abrirTermo(t.id); }
    catch (err) { toast('Erro: ' + err.message, 'err'); }
  }
  async function verAssinado(){
    const c = termoAtual?.caminho_assinado; if (!c) return;
    const url = (await DB.arquivos.urls([c]))[c];
    if (/\.pdf$/i.test(c)) window.open(url.startsWith('data:') ? URL.createObjectURL(await (await fetch(url)).blob()) : url, '_blank', 'noopener');
    else verImagem(url);
  }
  async function salvarTermo(){
    if (el('tp-modal').dataset.modo === 'ficha') return;
    const t = termoAtual; if (!t) return;
    try {
      carregando(true);
      let caminho = t.caminho_assinado;
      const arq = el('tp-arquivo').files[0];
      if (arq) {
        const blob = /^image\//.test(arq.type) ? (await reduzirFoto(arq, 2000)).blob : arq;
        caminho = await DB.arquivos.enviar(blob, clinicaId(), pac.id, 'plastica');
        if (t.caminho_assinado) DB.arquivos.excluir([t.caminho_assinado]).catch(() => {});
      }
      const assinado = el('tp-assinado').value || (arq && !t.assinado_em ? hojeISO() : null);
      await DB.plastica.termos.salvar({ id: t.id, texto: el('tp-texto').value, entregue_em: el('tp-entregue').value || null,
        assinado_em: assinado, caminho_assinado: caminho || null });
      termos = await DB.plastica.termos.listar({ paciente_id: pac.id });
      renderTermos(); el('tp-modal').close(); toast('Termo salvo.');
    } catch (err) { toast('Erro ao salvar o termo: ' + err.message, 'err'); }
    finally { carregando(false); }
  }
  async function excluirTermo(){
    const t = termoAtual; if (!t || !confirm(`Excluir o termo "${t.titulo}" deste paciente?`)) return;
    try { await DB.plastica.termos.excluir(t.id); if (t.caminho_assinado) DB.arquivos.excluir([t.caminho_assinado]).catch(() => {});
      termos = termos.filter(x => x.id !== t.id); renderTermos(); el('tp-modal').close(); toast('Termo excluído.'); }
    catch (err) { toast('Erro ao excluir: ' + err.message, 'err'); }
  }
  function imprimirTermo(){
    if (el('tp-modal').dataset.modo === 'ficha') { PLASTICA._imprimirFicha?.(); return; }
    const t = termoAtual; if (!t) return;
    if (t.assinatura_status === 'assinado') {
      DB.arquivos.urls([t.caminho_assinatura, t.caminho_selfie]).then(u =>
        TERMOS.imprimir(t.titulo, t.texto, pac, t.procedimento, t.autor_id, { ...t.assinatura, img: u[t.caminho_assinatura], selfie: u[t.caminho_selfie] }));
      return;
    }
    TERMOS.imprimir(t.titulo, el('tp-texto').value, pac, t.procedimento, t.autor_id);
  }

  return { abrir, voltar, aba, recarregar, marcar, digitou, irCampo, novaFicha, salvarFicha, verTexto, preencher,
           abrirFicha: id => { const f = fichas.find(x => x.id === id); if (f) carregarFicha(f); },
           desenhar, imprimirMidia, excluirMidia, fotosDoComputador, fotosCelular, receberFotos, salvarExame, abrirArquivo,
           modeloEscolhido, novoTermo, abrirTermo, verAssinado, salvarTermo, excluirTermo, imprimirTermo, enviarAssinatura, cancelarAssinatura,
           sujo: () => sujo, paciente: () => pac };
})();

// ══════════════════════════════════════════════════════
// TERMOS DE CONSENTIMENTO — modelos da clínica (tela do menu)
// ══════════════════════════════════════════════════════
const TERMOS = (() => {
  const el = id => document.getElementById(id);
  let lista = [], atual = null;

  async function carregar(){
    try {
      lista = (await DB.plastica.termosModelo.listar()).sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'));
      render();
      if (atual) abrir(lista.find(x => x.id === atual.id) || null);
    } catch (err) { el('tm-lista').innerHTML = `<div class="vazio erro">Erro ao carregar os modelos: ${esc(err.message)}${/relation|does not exist|schema cache/i.test(err.message) ? '<br>Rode o sql/05_cirurgia_plastica.sql no Supabase.' : ''}</div>`; }
  }
  function render(){
    const faltam = TERMOS_BASE.filter(b => !lista.some(m => m.chave === b.chave));
    el('tm-base').hidden = !faltam.length;
    el('tm-lista').innerHTML = lista.length ? lista.map(m => `<button type="button" class="pl-ficha-it${atual?.id === m.id ? ' on' : ''}" onclick="TERMOS.abrirId('${m.id}')">
        <b>${esc(m.titulo)}</b><span>${m.ativo === false ? 'Fora de uso · ' : ''}atualizado em ${fmtData(m.atualizado_em)}</span></button>`).join('')
      : '<div class="vazio">Nenhum modelo ainda. Use “Carregar modelos do HUPE” para começar com os termos do Serviço de Cirurgia Plástica do HUPE, e depois ajuste o texto.</div>';
  }
  function abrir(m){
    atual = m;
    el('tm-editor').hidden = !m;
    if (!m) { render(); return; }
    el('tm-titulo').value = m.titulo || ''; el('tm-proc').value = m.procedimento || ''; el('tm-texto').value = m.texto || '';
    el('tm-ativo').checked = m.ativo !== false; el('tm-excluir').hidden = !m.id;
    render();
  }
  function novo(){ abrir({ titulo: 'Termo de consentimento — ', procedimento: '', texto: (TERMOS_BASE[0]?.texto || '') , ativo: true }); el('tm-titulo').focus(); }
  async function salvar(){
    const m = { id: atual?.id, chave: atual?.chave || null, titulo: el('tm-titulo').value.trim(), procedimento: el('tm-proc').value.trim() || null,
                texto: el('tm-texto').value, ativo: el('tm-ativo').checked, atualizado_em: new Date().toISOString() };
    if (!m.titulo) { toast('Dê um título ao modelo.', 'err'); return; }
    if (!m.texto.trim()) { toast('O texto do termo está vazio.', 'err'); return; }
    try { carregando(true); atual = await DB.plastica.termosModelo.salvar(m); toast('Modelo salvo.'); await carregar(); }
    catch (err) { toast('Erro ao salvar: ' + err.message, 'err'); }
    finally { carregando(false); }
  }
  async function excluir(){
    if (!atual?.id || !confirm(`Excluir o modelo "${atual.titulo}"?\n\nOs termos já preparados para pacientes continuam guardados. Se quiser só tirar de uso, desmarque "Modelo em uso".`)) return;
    try { await DB.plastica.termosModelo.excluir(atual.id); atual = null; el('tm-editor').hidden = true; toast('Modelo excluído.'); carregar(); }
    catch (err) { toast('Erro ao excluir: ' + err.message, 'err'); }
  }
  async function carregarBase(){
    const faltam = TERMOS_BASE.filter(b => !lista.some(m => m.chave === b.chave));
    if (!faltam.length) return;
    if (!confirm(`Carregar ${faltam.length} modelo(s) do Serviço de Cirurgia Plástica do HUPE?\n\n${faltam.map(b => '• ' + b.titulo).join('\n')}\n\nDepois é só ajustar o texto de cada um.`)) return;
    try {
      carregando(true);
      for (const b of faltam) await DB.plastica.termosModelo.salvar({ chave: b.chave, titulo: b.titulo, procedimento: b.procedimento || null, texto: b.texto, ativo: true, atualizado_em: new Date().toISOString() });
      toast('Modelos carregados.'); await carregar();
    } catch (err) { toast('Erro ao carregar os modelos: ' + err.message, 'err'); }
    finally { carregando(false); }
  }
  // Folha do termo: identificação, texto e bloco de assinaturas onde estiver [ASSINATURAS].
  function imprimir(titulo, texto, p, procedimento, medicoId, ass = null){
    const pf = APP.perfilImpressao(medicoId || APP.eu.id);
    const linha = (rot, extra = '') => `<div class="tc-ass"><div class="tc-linha"></div><div>${rot}</div>${extra}</div>`;
    const quando = ass ? new Date(ass.assinado_em) : null;
    const local = ass ? `${esc(pf.cidade ? pf.cidade + ', ' : '')}${quando.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}.`
                      : `${esc(pf.cidade || '________________')}, ______ de ____________________ de ________.`;
    const linhaPac = ass
      ? `<div class="tc-ass"><img class="tc-rubrica" src="${ass.img || ''}" alt=""><div class="tc-linha2"></div><div>Assinatura do(a) paciente</div>
          <small>${esc(p.nome || '')} — assinado eletronicamente em ${esc(quando.toLocaleString('pt-BR'))}</small></div>`
      : linha('Assinatura do(a) paciente', `<small>${esc(p.nome || '')}</small>`);
    const assin = `<div class="tc-bloco">
      <p class="tc-local">${local}</p>
      <div class="tc-grade">
        ${linhaPac}
        ${linha('Responsável (se houver)', '<small>Nome: ______________________ CPF: ______________</small>')}
        ${linha('Testemunha 1', '<small>Nome: ______________________ CPF: ______________</small>')}
        ${linha('Testemunha 2', '<small>Nome: ______________________ CPF: ______________</small>')}
        ${linha('Médico(a) responsável', `<small>${esc(pf.nome || '')}${pf.crm ? ' — CRM ' + esc(String(pf.crm).replace(/^CRM\s*/i, '')) : ''}</small>`)}
      </div></div>`;
    const partes = texto.split('[ASSINATURAS]');
    const g = ass?.geo || {};
    const comprovante = ass ? `<section class="pagina tc-comp"><div class="tit">COMPROVANTE DE ASSINATURA ELETRÔNICA</div>
      <table class="tc-id"><tr><td colspan="2"><small>Documento</small>${esc(titulo)}${procedimento ? ' — ' + esc(procedimento) : ''}</td></tr>
        <tr><td><small>Signatário (nome informado)</small>${esc(ass.nome || '')}</td><td><small>Identificação conferida</small>${esc(ass.documento || '')}</td></tr>
        <tr><td><small>Data e hora</small>${esc(quando.toLocaleString('pt-BR'))}</td><td><small>Endereço IP</small>${esc(ass.ip || '—')}</td></tr>
        <tr><td><small>Localização do aparelho</small>${g.lat != null ? `${g.lat}, ${g.lon} (precisão ±${g.precisao_m} m)` : 'não autorizada pelo signatário'}</td>
          <td><small>Aparelho</small>${esc([ass.aparelho?.plataforma, ass.aparelho?.tela, ass.aparelho?.fuso].filter(Boolean).join(' · ') || '—')}</td></tr>
        <tr><td colspan="2"><small>Navegador</small>${esc(ass.user_agent || '')}</td></tr>
        <tr><td colspan="2"><small>Hash SHA-256 do texto assinado</small><span class="tc-hash">${esc(ass.hash_sha256 || '')}</span></td></tr></table>
      <div class="tc-comp-imgs">${ass.selfie ? `<figure><img src="${ass.selfie}" alt=""><figcaption>Selfie no momento da assinatura</figcaption></figure>` : ''}
        ${ass.img ? `<figure><img src="${ass.img}" alt=""><figcaption>Assinatura desenhada</figcaption></figure>` : ''}</div>
      <p class="tc-leg">Assinatura eletrônica realizada por meio de link pessoal e temporário, com confirmação de identidade (CPF ou data de nascimento), selfie,
        localização e registro de IP e aparelho, nos termos do art. 10, § 2º, da MP 2.200-2/2001 e da Lei 14.063/2020. O hash SHA-256 acima identifica o texto
        exato que foi assinado; qualquer alteração no texto produz outro código.</p></section>` : '';
    const corpo = IMPRESSAO.corpoHtml(partes[0].trim()) + assin + (partes[1] ? `<div class="tc-notas">${IMPRESSAO.corpoHtml(partes[1].trim())}</div>` : '');
    const conteudo = `<section class="pagina tc">
      <div class="tit">TERMO DE CONSENTIMENTO INFORMADO</div>
      <div class="tc-sub">${esc(titulo.replace(/^Termo de consentimento\s*[—-]\s*/i, ''))}</div>
      <table class="tc-id"><tr><td><small>Paciente</small>${esc(p.nome || '')}</td><td><small>Nascimento</small>${p.data_nasc ? fmtData(p.data_nasc) : ''}</td>
        <td><small>CPF</small>${p.cpf ? fmtCpf(p.cpf) : ''}</td></tr>
        <tr><td colspan="3"><small>Procedimento</small>${esc(procedimento || '')}</td></tr></table>
      <div class="tc-texto">${corpo}</div></section>${comprovante}`;
    IMPRESSAO.imprimirDoc(titulo + ' — ' + (p.nome || ''), conteudo, pf, CSS_TERMO);
  }
  const CSS_TERMO = `
    .tc .tit { margin-bottom: 1mm; }
    .tc-sub { text-align: center; font-size: 10.5pt; margin-bottom: 4mm; text-transform: uppercase; letter-spacing: .3px; }
    .tc-id { width: 100%; border-collapse: collapse; margin-bottom: 4mm; font-size: 10pt; }
    .tc-id td { border: 1px solid #999; padding: 1.5mm 2.5mm; vertical-align: top; }
    .tc-id small { display: block; font-size: 7.5pt; color: #555; text-transform: uppercase; }
    .tc-texto p { text-align: justify; font-size: 9.5pt; line-height: 1.38; margin: 0 0 2.2mm; }
    .tc-bloco { break-inside: avoid; page-break-inside: avoid; margin: 6mm 0 4mm; }
    .tc-local { text-align: right !important; margin-bottom: 8mm !important; }
    .tc-grade { display: grid; grid-template-columns: 1fr 1fr; gap: 10mm 12mm; }
    .tc-ass { font-size: 9pt; text-align: center; }
    .tc-ass small { display: block; font-size: 8pt; color: #444; margin-top: .5mm; }
    .tc-linha { border-top: 1px solid #000; margin-bottom: 1mm; height: 9mm; border-top-width: 0; border-bottom: 1px solid #000; }
    .tc-notas p { font-size: 7.5pt !important; line-height: 1.3 !important; color: #333; }
    .tc-rubrica { display: block; height: 16mm; max-width: 70mm; margin: 0 auto -2mm; object-fit: contain; }
    .tc-linha2 { border-bottom: 1px solid #000; margin-bottom: 1mm; }
    .tc-comp .tc-id td { font-size: 9.5pt; }
    .tc-hash { font-family: Consolas, monospace; font-size: 8.5pt; word-break: break-all; }
    .tc-comp-imgs { display: flex; gap: 8mm; justify-content: center; margin: 4mm 0; }
    .tc-comp-imgs figure { margin: 0; text-align: center; font-size: 8pt; color: #444; }
    .tc-comp-imgs img { height: 45mm; max-width: 80mm; object-fit: contain; border: 1px solid #bbb; }
    .tc-leg { font-size: 8.5pt; line-height: 1.4; text-align: justify; color: #333; }`;
  function visualizar(){
    if (!atual) return;
    const fake = { nome: 'NOME DO PACIENTE', cpf: '', data_nasc: '' };
    const proc = el('tm-proc').value.trim();
    imprimir(el('tm-titulo').value || 'Termo', PLASTICA.preencher(el('tm-texto').value, fake, proc), fake, proc);
  }

  return { carregar, novo, salvar, excluir, carregarBase, visualizar, imprimir, abrirId: id => abrir(lista.find(x => x.id === id) || null) };
})();
