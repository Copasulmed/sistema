// ══════════════════════════════════════════════════════
// BANCO DE FRASES — Doppler venoso de membros inferiores
//
// Transcrito do "MODELO LAUDAR.pdf" do Dr. Ednei Abertoni. Para mudar uma
// frase, edite só este arquivo.
//
// Como escrever as frases:
//  - "(a/b/c)"  → escolha dentro da frase (vira botões na tela).
//                 Parênteses SEM barra, ex. "(varizes pélvicas?)", são texto normal.
//  - conts:[…]  → a frase para em "apresenta-se…" e o médico escolhe a
//                 continuação ("… ectasiada", "… pouco compressível").
//  - veias:[…]  → sistema profundo: o médico marca as veias insuficientes e
//                 a frase é montada sozinha (estas vêm marcadas de início).
//
// Seção:
//  - porLado: true  → um bloco por membro (direito/esquerdo).
//  - padrao: 'A'    → já vem escolhida ao abrir um laudo novo.
//  - normal: 'A'    → usada pelo botão "Exame normal" (normalCont = continuação).
//  - final: true    → vai no fim do laudo (depois dos membros).
//  - grupo          → cabeçalho comum de seções seguidas (Sistema Superficial).
// ══════════════════════════════════════════════════════

const VEIAS_PROFUNDAS = ['femoral comum','femoral superficial','poplítea','tibiais anteriores','tibiais posteriores','fibulares','gastrocnêmicas','soleares'];

const BANCO = (() => {
  const juntar = l => l.length <= 1 ? (l[0]||'') : l.slice(0,-1).join(', ') + ' e ' + l[l.length-1];
  const VP = juntar(VEIAS_PROFUNDAS);
  const SEM_REFLUXO = 'não demonstram refluxos ao Doppler espectral, com manobras provocativas.';

  return {
    titulo: 'ECOCOLOR DOPPLER VENOSO DOS MEMBROS INFERIORES',
    semRefluxo: SEM_REFLUXO,
    juntar,
    secoes: [
      { id:'indicacao', titulo:'Indicação', cab:'INDICAÇÃO:', porLado:false, padrao:'A', opcoes:[
        { c:'A', t:'Mapeamento venoso / Pesquisa de TVP.' },
      ]},
      { id:'tecnica', titulo:'Técnica', cab:'TÉCNICA:', porLado:false, padrao:'A', opcoes:[
        { c:'A', t:'Estudo com transdutor linear de alta frequência nas modalidades bidimensional, Doppler espectral, Color e Power Doppler, com o paciente em ortostatismo (em pé e sentado) e em decúbito dorsal, incluindo compressões venosas seriadas e avaliação da fasicidade respiratória e da resposta às manobras de compressão distal.\nAvaliação direcionada para pesquisa de TVP e mapeamento venoso.' },
      ]},
      { id:'analise', titulo:'Análise', cab:'ANÁLISE:', porLado:false, padrao:'A', opcoes:[
        { c:'A', t:'Exame realizado sem limitações técnicas.' },
        { c:'B', t:'Exame parcialmente limitado por edema nos membros inferiores.' },
        { c:'C', t:'Exame parcialmente limitado por curativos nos membros inferiores.' },
        { c:'D', t:'Exame parcialmente limitado por biotipo.' },
      ]},
      { id:'perviedade', titulo:'Perviedade', cab:'PERVIEDADE:', porLado:false, normal:'A', opcoes:[
        { c:'A', t:'As veias do sistema superficial e profundo encontram-se de calibres normais, compressíveis, sem trombos visíveis ao mapeamento a cores, com fluxos fásicos à respiração, sendo suas paredes lisas e sem irregularidades parietais.' },
        { c:'B', t:'As veias tributárias de safena (magna/parva) a cerca de 30 cm da região plantar apresentam-se incompressíveis, com material hipoecoico em sua luz e sem fluxo ao Doppler espectral, sugerindo tromboflebite superficial subaguda.' },
        { c:'C', t:'A veia safena (magna/parva) no segmento compreendido entre 20 cm e 64 cm da região plantar apresenta-se', conts:[
          'ectasiada, incompressível, com material hipoecoico em sua luz e sem fluxo ao Doppler espectral, sugerindo tromboflebite superficial subaguda (tromboflebite ascendente).',
          'pouco compressível, com material heterogêneo em sua luz e fluxo de permeio, sugerindo tromboflebite superficial subaguda em fase inicial de recanalização.',
          'pouco compressível, com irregularidades parietais e traves fibrosas em sua luz e com fluxo ao Doppler, sugerindo tromboflebite superficial antiga e recanalizada.',
        ]},
        { c:'D', t:'As veias '+VP+' do membro inferior (direito/esquerdo) apresentam-se', conts:[
          'ectasiadas, incompressíveis, com material (hipoecoico/anecoico) em sua luz e sem fluxo ao Doppler espectral, sugerindo trombose venosa (subaguda/aguda).',
          'ectasiadas, pouco compressíveis, com material hipoecoico em sua luz e com fluxo ao Doppler espectral, sugerindo trombose venosa recente com recanalização parcial (inferior a/em cerca de) 50%.',
          'com irregularidades parietais, traves fibrosas em sua luz e com fluxo ao Doppler espectral, sugerindo trombose venosa antiga e recanalizada.',
        ]},
        { c:'E', t:'As veias '+VP+' do membro inferior (direito/esquerdo) (não foram identificadas/apresentam calibres reduzidos e sem fluxo ao Doppler espectral), sugerindo trombose venosa antiga sem sinais de recanalização.' },
        { c:'F', t:'Demais veias do sistema superficial e profundo encontram-se de calibres normais, compressíveis, sem trombos visíveis ao mapeamento a cores, com fluxos fásicos à respiração, sendo suas paredes lisas e sem irregularidades parietais.' },
      ]},
      // A/B do PDF = veia(s) do profundo insuficiente(s). "N" (todas
      // competentes) não existe no PDF — foi acrescentada para o exame normal.
      { id:'profundo', titulo:'Competência — Sistema Venoso Profundo', cab:'COMPETÊNCIA - SISTEMA VENOSO PROFUNDO:', porLado:true, normal:'N', opcoes:[
        { c:'N', t:'As veias '+VP+' '+SEM_REFLUXO },
        { c:'A', t:'Uma veia insuficiente', veias:['poplítea'] },
        { c:'B', t:'Várias veias insuficientes', veias:['poplítea','tibiais anteriores','tibiais posteriores','fibulares','gastrocnêmicas','soleares'] },
      ]},
      { id:'magna', titulo:'Safena Magna', cab:'SAFENA MAGNA', grupo:'COMPETÊNCIA - SISTEMA SUPERFICIAL:', porLado:true, normal:'A', normalCont:0, opcoes:[
        { c:'A', t:'A veia safena magna apresenta calibre (normal/pouco aumentado), medindo cerca de 5 mm na JSF, 3 mm na coxa e 2 mm na perna,', conts:[
          'sem tortuosidades ou refluxos significativos detectáveis ao Doppler espectral com as manobras provocativas. Também foi observada presença de varicosidades perineais (varizes pélvicas?), além de varicosidades com trajeto paralelo à magna, que se anastomosam com esta a cerca de 64 cm e 35 cm da região plantar.',
          'com refluxo (leve/moderado/severo), (em toda sua extensão/segmentar no segmento suprapatelar/segmentar no segmento infrapatelar/segmentar no segmento distal de coxa e proximal de perna), detectável ao Doppler espectral com as manobras provocativas. Também foi observada presença de varicosidades perineais (varizes pélvicas?), além de varicosidades com trajeto paralelo à magna, que se anastomosam com esta a cerca de 64 cm e 35 cm da região plantar.',
        ]},
        { c:'B', t:'A veia safena magna não foi identificada, sugerindo', conts:[
          '(safenectomia total prévia/tratamento escleroterápico prévio/ablação endovenosa a laser - EVLT). Também foi observada longa e sinuosa tributária insuficiente ao longo do trajeto safeno.',
          '(safenectomia parcial prévia/tratamento escleroterápico prévio/ablação endovenosa a laser - EVLT), com segmento residual (suprapatelar/infrapatelar/no terço distal de coxa e proximal de perna) de safena magna (competente/incompetente), medindo cerca de 5 mm em seu maior diâmetro. Também foi observada longa e sinuosa tributária insuficiente ao longo do trajeto safeno.',
        ]},
        { c:'C', t:'A junção safenofemoral está', conts:[
          'competente.',
          'incompetente e drena refluxo para safena acessória anterior com trajeto sinuoso e paralelo à magna, e para longa e sinuosa tributária insuficiente com trajeto na face anterior e lateral de coxa e lateral e posterior de perna, que está medindo cerca de 5 mm em seu maior diâmetro.',
        ]},
      ]},
      { id:'parva', titulo:'Safena Parva', cab:'SAFENA PARVA', grupo:'COMPETÊNCIA - SISTEMA SUPERFICIAL:', porLado:true, normal:'A', normalCont:0, opcoes:[
        { c:'A', t:'A veia safena parva apresenta calibre (normal/aumentado), medindo cerca de 3 mm,', conts:[
          'sem tortuosidades ou refluxos significativos detectáveis ao Doppler espectral com as manobras provocativas. Também foi observada presença de varicosidades com trajeto sinuoso e paralelo à parva, que se anastomosam com esta a cerca de 29 cm e 24 cm da região plantar.',
          'com refluxo (leve/moderado/severo), (em toda sua extensão/segmentar no segmento proximal da perna/segmentar no segmento médio da perna/segmentar no segmento distal da perna), detectável ao Doppler espectral com as manobras provocativas. Também foi observada presença de varicosidades com trajeto sinuoso e paralelo à parva, que se anastomosam com esta a cerca de 29 cm e 24 cm da região plantar.',
        ]},
        { c:'B', t:'A veia safena parva não foi identificada, sugerindo', conts:[
          '(safenectomia total prévia/tratamento escleroterápico prévio). Também foi observada tributária insuficiente ao longo do trajeto safeno.',
          '(safenectomia parcial prévia/tratamento escleroterápico prévio), com segmento residual (proximal/distal) da safena parva (competente/incompetente), medindo cerca de 5 mm em seu maior diâmetro. Também foi observada tributária insuficiente ao longo do trajeto safeno.',
        ]},
        // No PDF está "junção safeno femoral" — na parva a junção é a safenopoplítea.
        { c:'C', t:'A junção safenopoplítea está (competente/incompetente/não identificada).' },
        { c:'D', t:'A veia safena parva continua em face posterior e medial de coxa como veia de Giacomini, que está (competente/incompetente), medindo cerca de 4 mm em seu maior diâmetro.' },
      ]},
      { id:'perfurantes', titulo:'Perfurantes', cab:'PERFURANTES', porLado:true, normal:'A', opcoes:[
        { c:'A', t:'Não foram visualizadas veias perfurantes incompetentes.' },
        { c:'B', t:'Perfurantes incompetentes localizadas no trajeto safeno a cerca de 17, 29 e 41 cm da região plantar, na face posterior de perna a cerca de 29 e 36 cm da região plantar e na face lateral de perna a cerca de 26 cm da região plantar. Também foi observada perfurante de face póstero-lateral de coxa a cerca de 60 cm da região plantar.' },
      ]},
      { id:'varicosidades', titulo:'Varicosidades', cab:'VARICOSIDADES', porLado:true, opcoes:[
        { c:'A', t:'Há varicosidades conforme ectoscopia.' },
        { c:'B', t:'Telangiectasias e varizes reticulares subcutâneas, visualizadas veias extrafasciais insuficientes na face anterior e lateral e posterior da coxa e perna.' },
      ]},
      { id:'outros', titulo:'Outros achados', cab:'OUTROS ACHADOS', porLado:false, final:true, opcoes:[
        { c:'A', t:'Presença de imagem de subcutâneo, sugestiva de linfedema. Associado a sinais flogísticos (Linfangite?) e lipodermatoesclerose.' },
        { c:'B', t:'Presença de imagem hipoecoica no oco poplíteo, sugestiva de cisto de Baker (no MID/no MIE/no MID e MIE).' },
        { c:'C', t:'Presença de imagem heterogênea subfascial, sem fluxo ao Doppler, sugerindo hematoma em reabsorção.' },
        { c:'D', t:'Presença de imagem nodular isoecoica no subcutâneo, medindo cerca de 30 × 20 mm (lipoma?).' },
        { c:'E', t:'Presença de falha de continuidade da fáscia muscular, sugerindo hérnia muscular.' },
        { c:'F', t:'Presença de infiltrado inflamatório focal no subcutâneo, sugestivo de eritema nodoso.' },
        { c:'G', t:'Presença de imagem de subcutâneo sugestiva de lipedema nodoso.' },
        { c:'H', t:'Sinais compatíveis com linfedema e lipodermatoesclerose.' },
      ]},
      { id:'conclusao', titulo:'Conclusão', cab:'CONCLUSÃO', porLado:false, final:true, normal:'A', opcoes:[
        { c:'A', t:'Ausência de sinais de trombose venosa profunda ou tromboflebite.' },
        { c:'B', t:'Exame compatível com trombose venosa (subaguda/aguda/antiga).' },
        { c:'C', t:'Tromboflebite superficial antiga.' },
        { c:'D', t:'Insuficiência venosa crônica – CEAP (I/II/III/IV/V/VI).' },
        { c:'E', t:'Síndrome de Cockett–May–Thurner.' },
        { c:'F', t:'Linfedema / linfangite.' },
        { c:'G', t:'Cisto de Baker.' },
        { c:'H', t:'Sugiro complementação diagnóstica com Angiotomografia ou Angiorressonância.' },
      ]},
    ],
  };
})();

// Modelos de laudo por frases disponíveis (habilitados por médico em Configurações > Equipe).
const MODELOS = { venoso_mmii: 'Doppler venoso de MMII' };

// Modelo em uso na tela de laudo: o do médico logado, se ele personalizou,
// ou o original acima. Carregado no login (APP) e após salvar no editor.
const MODELO_LAUDO = (() => {
  const CHAVE = 'venoso_mmii';
  let secoes = BANCO.secoes;
  let proprio = false;
  async function carregar(){
    try {
      const m = await DB.modelos.obter(CHAVE);
      if (m && Array.isArray(m.secoes) && m.secoes.length) { secoes = m.secoes; proprio = true; }
      else { secoes = BANCO.secoes; proprio = false; }
    } catch { secoes = BANCO.secoes; proprio = false; }
  }
  return {
    CHAVE, carregar,
    secoes: () => secoes,
    proprio: () => proprio,
    copiaOriginal: () => JSON.parse(JSON.stringify(BANCO.secoes)),
    definir(novas){ secoes = novas; proprio = true; },
    voltarOriginal(){ secoes = BANCO.secoes; proprio = false; },
  };
})();
