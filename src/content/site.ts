/** Dados do site. Contato público: Gmail pessoal, LinkedIn e Instagram (sem e-mail @igornoliv.com). */
export const site = {
  name: 'Igor Oliveira',
  role: 'Redator',
  /** A frase do rodapé (HOM-13, META-07). */
  tagline: 'Prestando atenção desde 1997. Às vezes dá campanha.',
  specialties: ['Ideias', 'Campanhas', 'Roteiros', 'Conteúdo'],
  /**
   * O letreiro do topo (briefing de 30/11): os pilares e duas piadas. Só enfeite: nada essencial
   * (menu, contato) mora aqui. Sem ponto final, porque o ✳ separa.
   */
  letreiro: ['Ideias', 'Campanhas', 'Roteiros', 'Conteúdo', 'Ouvido de fofoqueiro', 'Faro de redator'],
  letreiroPausar: 'Pausar letreiro',
  city: 'Mogi das Cruzes',
  url: 'https://igornoliv.com',
  lang: 'pt-BR',
  email: 'oliveiraigor54@gmail.com',
  linkedin: 'https://www.linkedin.com/in/igornoliv/',
  instagram: 'https://www.instagram.com/igornoliv/',
  /** WhatsApp com a mensagem pronta (pedido do Igor, 02/12/2026). O número não aparece escrito. */
  whatsapp: `https://wa.me/5511989588240?text=${encodeURIComponent('Oi, Igor! Vi o seu portfólio e quero falar sobre um trabalho.')}`,
  /** Currículo em PDF (em public/), gerado por scripts/gerar-curriculo.mjs. */
  curriculo: '/igor-oliveira-redator-curriculo.pdf',
  /** Meta description da home (de 140 a 160 caracteres; também abre o llms.txt). */
  description:
    'Portfólio de Igor Oliveira, redator em Mogi das Cruzes (SP). Cinco anos escrevendo para marcas e, desde 2026, ideias de campanha. Ouro no Bluehook #46.',
  /**
   * Analytics sem cookies. Vazio = o script não renderiza.
   * Preencher com os valores do Cloudflare Web Analytics (token do beacon) e do Umami Cloud (website id).
   * As variáveis PUBLIC_* só existem para os testes e2e (build com IDs falsos).
   */
  cfBeaconToken: import.meta.env.PUBLIC_CF_BEACON_TOKEN ?? '',
  umamiWebsiteId: import.meta.env.PUBLIC_UMAMI_WEBSITE_ID ?? '',
} as const;

/**
 * Copy da capa da home (HOM-01) e da capa-single (CAP-01).
 * Desde 30/11 a capa não risca nada: a chamada são três linhas num h1 só (o leitor de tela lê uma
 * frase contínua) e a última ganha o destaque, em cor e com o sublinhado de caneta.
 */
export const capa = {
  /** A chamada da capa (briefing de 30/11): três linhas num h1 só; a última leva o destaque. */
  chamada: ['Um Igor virou novela.', 'Outro virou disco.', 'Este virou redator.'],
  /** As tarjas da abertura (EXP-03), uma por linha: a função em cima, como crédito de TV. Só enfeite,
      fora do texto lido. A caixa alta vem do CSS. Nenhum nome de novela, emissora ou personagem. */
  tarjas: ['Novela', 'Disco', 'Redação'],
  /** Apoio (D09). A primeira frase leva ao trabalho de mercado, no Sobre. */
  apoioAnos: 'Cinco anos escrevendo pra marca.',
  apoioVirada: 'Em 2026, virei o disco.',
  /** Linha de objetivo (D02), sem cargo desejado. */
  objetivo: 'Ideias primeiro. Depois a gente discute a vírgula.',
  /** CTA único da capa: "Comece pela A1 · The Seat Issue →". */
  comece: 'Comece pela',
  /** Rótulo do cartão de compartilhamento (OG) de cada faixa. O card de Todas as faixas usa `abrirFaixa`. */
  tiraDaCapa: 'Tira da capa',
  /** Fora da capa-single, embaixo dela, num link só para o mouse (o link da capa já diz o nome inteiro). */
  abrirFaixa: 'Abrir faixa',
  /** Topo de Todas as faixas (motivo 5: a nota do disco, invertida). */
  podePular: 'Pode pular faixa.',
} as const;

/** O h1 da home, como o leitor de tela ouve: "Um Igor virou novela. Outro virou disco. Este virou redator." */
export const h1DaCapa = capa.chamada.join(' ');

/**
 * Copy da navegação entre faixas (barra fixa e card do fim de cada case, lista de /trabalhos/).
 * Aqui ficam só os textos-base: o código da faixa (A1, B3), o nome público (nomePublico), as setas e as
 * reticências entram nos componentes (BarraFaixas, ProximaFaixa, Tracklist).
 * Regra: nenhum texto fala da navegação, e não existe "faixa N de M".
 */
export const faixas = {
  /** Segundo link de pulo, só nos cases (leva à barra). */
  pularFaixas: 'Pular para as faixas',
  /** aria-label do nav da barra fixa. */
  barraLabel: 'Faixas',
  /** Link para a lista em /trabalhos/#faixas (barra e card do fim). */
  todas: 'Todas as faixas',
  /** "Próxima: B1 · LisPoa →" (abaixo de 768 px, só "Próxima: B1 →"). */
  proxima: 'Próxima',
  /** Na barra aparece só "← A5"; o nome acessível é "Faixa anterior: A5 · A caçada ao Sovaco Infinito". */
  anterior: 'Faixa anterior',
  /** Na última faixa do disco: "Do começo: A1 · The Seat Issue →". */
  doComeco: 'Do começo',
  /** "Carregando B1…" (só aparece se a próxima faixa demorar mais de 300 ms). */
  carregando: 'Carregando',
  /** aria-label do nav do card do fim. */
  fimLabel: 'Fim da faixa',
  /** aria-label do bloco do fim do disco, na home. */
  fimLabelDisco: 'Fim do disco',
  /** Rótulo do card do fim: "Próxima faixa · B1". */
  proximaFaixa: 'Próxima faixa',
  /** Narrador, no fim do Lado A. */
  viraDisco: 'ELE VIRA O DISCO.',
  /** Narrador, no fim do disco. */
  fechaCaderno: 'ELE FECHA O CADERNO. QUASE.',
  /** Pergunta do fim do disco (decisão D05): três frases, uma por linha (ProximaFaixa). */
  perguntaFim: 'Tentei riscar mais uma. Não deu. Quer saber qual?',
  /** "Contato →", no fim do disco. */
  contato: 'Contato',
  /** h1 de /trabalhos/ e o nome do caminho no JSON-LD (só o menu diz "Trabalhos"; a aba mora em `seo`). */
  trabalhosH1: 'Todas as faixas',
  /** aria-label da lista de faixas no topo de /trabalhos/. */
  listaLabel: 'Lista das faixas',
  /** Rótulo de cada coluna da lista de /trabalhos/: "Lado A", "Lado B". */
  lado: 'Lado',
  /** h2 da parede de capas-single, embaixo da lista de /trabalhos/. */
  capas: 'As capas',
  /** Índice por formato em /trabalhos/ (NAV-09): título e a linha que diz a regra. */
  porFormato: 'Por formato',
  porFormatoNota: 'Para ir direto ao tipo de peça. Cada faixa entra só no formato que o próprio case nomeia.',
  /** Marca da lista, só nas faixas que têm o bloco "Os takes" no ar (R18). */
  comTakes: 'com takes',
} as const;

export const nav = [
  { href: '/trabalhos/', label: 'Trabalhos' },
  { href: '/sobre/', label: 'Sobre' },
  { href: '/contato/', label: 'Contato' },
] as const;

/**
 * Copy da página de case com muitas peças (o encarte: spec-layout-movimento §6).
 * Os componentes (src/components/encarte/) montam o resto: o número da peça ("07 / 12") e os nomes
 * curtos da parede saem de src/lib/encarte.ts. Passa na trava de vocabulário (VOC-01): nada de
 * teatro, cinema, show, era, laboratório nem jargão de vinil. "Tira da capa" é só o nome da cinta (e do cartão OG).
 */
export const encarte = {
  /** Texto oculto no começo do link de cada peça: "Ver de perto: <alt>". */
  verDePerto: 'Ver de perto: ',
  /** Botão do Ver de perto (44 px, com autofocus). */
  fechar: 'Fechar',
  /** Botão do vídeo em loop; o rótulo é o estado (sem aria-pressed). */
  pausar: 'Pausar',
  tocar: 'Tocar',
  /** Dica do trilho e da panorâmica no celular. */
  arraste: 'Arraste para o lado',
  /** aria-label das setas do trilho e da panorâmica. */
  pecaAnterior: 'Peça anterior',
  pecaSeguinte: 'Peça seguinte',
  /** h2 da parede. */
  maisPecas: 'Mais peças',
  /** Começo da lista embaixo da parede: "Na ordem: 09 · Ecobag; 10 · …". */
  naOrdem: 'Na ordem:',
  /** Texto oculto na legenda, antes do texto dela. */
  pecaDe: (n: number, total: number) => `Peça ${n} de ${total}. `,
  /** aria-label do trilho e da panorâmica: "3 peças". */
  pecas: (n: number) => (n === 1 ? '1 peça' : `${n} peças`),
  /** h2 da banda (as linhas da campanha). */
  asQueFicaram: 'As que ficaram',
  /** Rótulo do accordion das linhas: a primeira fica à vista. */
  verOutras: (n: number) => (n === 1 ? 'Ver a outra' : `Ver as outras ${n}`),
  /** h2 da crítica. */
  critica: 'Crítica',
  /** h2 do fim do case. */
  creditos: 'Créditos da faixa',
  /** Nota no fim dos créditos dos cases com imagem de IA, que não leva selo (pedido do Igor, 02/12/2026). */
  notaIa: 'Nota: há imagens geradas com IA nesta faixa.',
  /** A cinta: aria-label e os três rótulos. */
  cinta: 'Tira da capa',
  problema: 'O problema',
  ideia: 'A ideia',
  resultado: 'Até onde foi',
  papel: 'Meu papel',
  /** Os takes (TAK-01, versão simples): h2 e o rótulo pequeno em cima dele. */
  takes: 'Os takes',
  takesRotulo: 'sobras de estúdio',
  /** Rótulo dos takes recriados, sem material real (pedido do Igor, 02/12/2026). */
  takesIlustrativo: '[ILUSTRATIVO] Recriados para mostrar o caminho. Não são rascunhos reais.',
  /** Texto oculto antes de cada take riscado (o riscado em geral não é anunciado). */
  takeCortado: 'Take cortado: ',
  /** Texto oculto antes do take que ficou. */
  takeFicou: 'Ficou: ',
  /** O critério embaixo dos takes, o mesmo em todas as páginas (frase do Igor, 02/12/2026; só ela, pedido de 03/12/2026). */
  takesCriterio: 'Essa que me encantou.',
  /** Contador dos takes, calculado da lista publicada: "7 riscados · 1 ficou". */
  /** Marca do take que não é só dele (TAK-03): só vai ao ar com o OK escrito da dupla. */
  takeDaDupla: 'take da dupla',
  takesContador: (riscados: number) => `${riscados} ${riscados === 1 ? 'riscado' : 'riscados'} · 1 ficou`,
  /**
   * Bloco 3 · legenda da fileira em relógio de rua (Piraquê). 1ª frase: piraque.md:26 e :33.
   * 2ª frase: igual a piraque.md:42, de propósito: exceção registrada à AC-08 (a trava lê só o
   * .md); "não veiculado" no rótulo, :10. [CONFIRMAR a repetição; alternativa: ", não veiculado."]
   * O teste 3 de interacoes.test.ts confere as duas frases contra o case e o rótulo.
   */
  relogio: 'Formato proposto para relógio de rua, não veiculado.',
  /** Bloco 3 · os dois botões da virada (Petfishing): palavras do próprio case (petfishing.md:37, :84, :85). */
  viradaAntes: 'Anúncio',
  viradaDepois: 'Reservar',
  /** Bloco 8 · a chamada ao lado dos botões (a seta vem do CSS). */
  viradaDica: 'Tente reservar',
  /** Bloco 3 · rótulo do sinal de 2047 (TransPlanet): "Na proposta" (transplanet.md:35) e capa simulada (:60). */
  sinal: 'Proposta · simulado',
} as const;

/**
 * Colofão (plano §3.6): a homenagem declarada, a uma ação da primeira tela (AC-12). Mora no rodapé
 * de toda página (#colofao), no Sobre e no llms.txt; a capa da home leva o link "Nota da capa".
 * A contagem ao lado ("1ª prensagem · 12 faixas") é calculada (src/lib/prensagem.ts, HOM-14).
 */
export const colofao = {
  /** Link da capa e título do bloco no rodapé. */
  titulo: 'Nota da capa',
  /** Complemento do nome do link, só para leitor de tela: "Nota da capa sobre a homenagem". */
  sobreAHomenagem: 'sobre a homenagem',
  nota: 'O nome é meu. Homenagem declarada a IGOR (2019), de Tyler, the Creator. Sem relação com o artista, a gravadora ou as marcas dele.',
  /** Número da prensagem: sobe a cada versão do disco. */
  prensagem: 1,
  /** Verdade hoje: os dois analytics são sem cookie (ver cfBeaconToken e umamiWebsiteId). */
  cookies: 'Esta pasta não usa cookies.',
  letras: 'Letras:',
  licenca: 'Licença aberta, SIL OFL 1.1.',
} as const;

/** Copy da home, abaixo da capa (HOM-09 a HOM-12). */
export const home = {
  /** "Por onde passei" (HOM-11): o trabalho de mercado, só com categoria e função (D11). */
  porOndePassei: 'Por onde passei',
  sobreOIgor: 'Sobre o Igor',
  /** HOM-10: sem subtítulo. */
  bonus: 'Faixas bônus',
  bonusN: (n: number) => `Bônus ${n}`,
} as const;

/**
 * Copy do Sobre (conteudo.md §2.6). O rótulo pequeno é "Créditos"; o menu segue "Sobre".
 * Os traços da ficha saem de frases que o Igor já publicou. O texto é o dele, enxugado.
 * Nada de casa, marca ou cargo (D10, D11): as sessões vêm da coleção `sessoes`.
 */
export const sobre = {
  rotulo: 'Créditos',
  h1: 'Sobre',
  /** SOB-03. "Cinco anos": conteúdo desde 2021. */
  frase: ['Passei cinco anos escrevendo o que as marcas postam.', 'Em 2026, fui aprender a inventar o que elas dizem'],
  fotoAlt: 'Igor Oliveira sorrindo, de óculos redondos, camisa marrom aberta sobre camiseta vinho, num jardim.',
  fotoLegenda: 'Fora do caderno',
  /** Crédito da foto (briefing de 30/11). */
  fotoCredito: 'Foto: Pedro Chavedar',
  /** SOB-02: a ficha (<dl>). */
  ficha: { nome: 'Nome', funcao: 'Função', cidade: 'Cidade', tracos: 'Traços' },
  tracos: [
    'Presta atenção demais.',
    'Não fica quieto.',
    'Fofoca desde 1997.',
    'Guarda referência que parece não servir pra nada.',
  ],
  texto: [
    'Sou redator e publicitário de formação. Meu repertório vem de gente, conversa, música, internet e daquelas referências que parecem não servir para nada até aparecer o briefing certo.',
    'De 2021 para cá, escrevi conteúdo e social para marcas de tecnologia, telecom, turismo, bebida e entretenimento. Aprendi a trocar de linguagem sem trocar o jeito de pensar: entender o contexto, achar uma boa pergunta e descobrir o que fazer com ela.',
    'Na Redhook, estudo criação desde 2026. As ideias desse ano são as faixas do disco.',
  ],
  /** Narrador, em cima dos créditos que a caneta assina (MOM-02). */
  narrador: 'ELE PEGA A CANETA.',
  /** h2 das sessões (#sessoes): o mesmo nome do bloco da home. */
  sessoes: 'Por onde passei',
  /** A última linha dos créditos, a que a caneta assina: "2026 · ideias · Igor Oliveira". */
  autorAno: '2026',
  autorOQue: 'ideias',
  reconhecimentos: 'Reconhecimentos',
  formacao: 'Formação',
  agradecimentos: 'Agradecimentos',
  com: 'Com',
  aulas: 'Aulas e mentoria de',
  todas: 'Todas as faixas',
  /** Currículo: a seção do Sobre, a janela e o PDF (os fatos moram em src/content/curriculo.ts). */
  curriculo: 'Currículo',
  verCurriculo: 'Ver currículo completo',
  fechar: 'Fechar',
  perfil: 'Perfil',
  experiencia: 'Experiência',
  marcas: 'Marcas',
  competencias: 'Competências',
  idiomas: 'Idiomas',
  contato: 'Contato',
} as const;

/** Copy do Contato (CTT-01 a CTT-03). Sem promessa de prazo de resposta. */
export const contato = {
  h1: 'Bora fazer alguma coisa?',
  apoio: 'Freela, vaga ou campanha. Me escreve.',
  /** Links com verbo e destino (briefing de 30/11). */
  escrever: 'Escrever para',
  verLinkedin: 'Ver LinkedIn',
  verInstagram: 'Ver Instagram',
  chamarWhatsapp: 'Chamar no WhatsApp',
  baixarCurriculo: 'Baixar currículo (PDF)',
  /** O botão diz sempre a mesma coisa; a confirmação vai numa região aria-live. */
  copiar: 'Copiar e-mail',
  copiado: 'Copiado. O primeiro take é seu.',
  novaAba: 'abre em nova aba',
} as const;

/** Copy do 404 (404-02): o take que não entrou. */
export const perdido = {
  aba: 'Take perdido',
  h1: 'Esse take não entrou',
  apoio: 'O endereço que você digitou ficou no caderno.',
  /** Texto oculto antes do endereço riscado (o riscado em geral não é anunciado). */
  takeCortado: 'Take cortado: ',
  narrador: 'ELE RISCA ESSA TAMBÉM.',
  description:
    'Esse endereço não entrou no disco. A página não existe ou mudou de lugar. Volte para todas as faixas do portfólio de Igor Oliveira, redator.',
} as const;

/**
 * Título da aba (que vai também no og:title) e meta description de cada página (SEO, 03/12/2026).
 * Título de 50 a 60 caracteres e descrição de 140 a 160, todos diferentes entre si (um teste
 * confere). Os cases levam os seus no frontmatter: seoTitle e seoDescription.
 * O Contato começa por "Contato · " e o 404 por "Take perdido · ": os testes procuram esse começo.
 */
export const seo = {
  home: {
    titulo: 'Igor Oliveira, redator publicitário · Portfólio · IGOR',
    description: site.description,
  },
  trabalhos: {
    titulo: 'Trabalhos de Igor Oliveira, redator · Campanhas e roteiros',
    description:
      'Todas as faixas do portfólio de Igor Oliveira, redator: campanhas, roteiros e conceitos para marcas, com o problema, a ideia e até onde cada uma foi.',
  },
  /** Sem casa nem cargo atual (CON-06). "Desde 2021" é o que sustenta os cinco anos da capa. */
  sobre: {
    titulo: 'Sobre Igor Oliveira, redator em Mogi das Cruzes · Currículo',
    description:
      'Currículo de Igor Oliveira, redator em Mogi das Cruzes (SP). Escreve para marcas desde 2021, é formado em Publicidade e levou Ouro e Bronze no Bluehook em 2026.',
  },
  contato: {
    titulo: `${faixas.contato} · Fale com Igor Oliveira, redator em Mogi das Cruzes`,
    description:
      'Fale com Igor Oliveira, redator em Mogi das Cruzes, para freela, vaga ou campanha. Escreva por e-mail ou chame no WhatsApp, no LinkedIn ou no Instagram.',
  },
  /** O 404 é noindex; a descrição só aparece se alguém compartilhar o endereço errado. */
  perdido: {
    titulo: `${perdido.aba} · Página não encontrada · Igor Oliveira`,
    description: perdido.description,
  },
} as const;
