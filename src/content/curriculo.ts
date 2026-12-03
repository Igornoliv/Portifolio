/**
 * Currículo (briefing de 02/12/2026): a fonte única da seção do Sobre, da janela e do PDF.
 * Fatos confirmados pelo Igor em 02/12/2026: empresas, cargos e marcas podem aparecer aqui (a D10 e
 * a D11 seguem valendo para as sessões da home e do Sobre). Datas em conflito: vale a que ele disse;
 * o resto vem do perfil dele no LinkedIn. Sem telefone escrito: o contato é o link do WhatsApp.
 * Mudou algo aqui: `pnpm build && node scripts/gerar-curriculo.mjs` refaz o PDF
 * (tests/unit/curriculo.test.ts avisa se o PDF ficou para trás).
 */
export interface Experiencia {
  periodo: string;
  cargo: string;
  empresa: string;
  texto: string;
  marcas?: string[];
}

export const curriculo = {
  titulo: 'Currículo de Igor Oliveira, redator',
  assunto: 'Currículo de Igor Oliveira, redator: experiência, competências, formação e reconhecimentos',
  local: 'Mogi das Cruzes, SP. Sou de São Paulo e tenho fácil acesso à cidade.',
  perfil: [
    'Redator e publicitário de formação. Desde 2021 escrevo para marcas de tecnologia, telecom, turismo, bebida, entretenimento e mercado imobiliário.',
    'Em 2026, fui estudar criação na Redhook School. No Bluehook, o hackathon criativo da escola, vieram Ouro, Bronze e shortlist. Já escrevi em trio e apresentei com o time uma campanha em inglês.',
  ],
  experiencias: [
    {
      periodo: 'desde dez/2026',
      cargo: 'Redator criativo',
      empresa: 'Euphoria Creative',
      texto: 'Redação para PremieR Pet.',
      marcas: ['PremieR Pet'],
    },
    {
      periodo: 'out a nov/2026',
      cargo: 'Redator freelancer',
      empresa: 'Starmkt, agência in-house no Assaí',
      texto: 'Campanha de Black Friday.',
      marcas: ['Assaí'],
    },
    {
      periodo: 'jun a set/2026',
      cargo: 'Redator',
      empresa: 'Agência Saliva',
      texto: 'Conceitos, títulos, roteiros e apresentações para campanha e social, do briefing à entrega. Para Brutal Fruit, estratégia e conteúdo ligados à Milan Fashion Week.',
      marcas: ['Brutal Fruit'],
    },
    {
      periodo: 'jan a jul/2026',
      cargo: 'Gerente de comunidade, com redação e estratégia de conteúdo',
      empresa: 'Tech and Soul',
      texto: 'Pautas, conceitos, títulos, legendas e roteiros para Reels, TikTok e carrosséis. Tom de voz e calendário editorial.',
      marcas: ['Ligga Telecom', 'Lwart Soluções Ambientais'],
    },
    {
      periodo: 'jul a dez/2025',
      cargo: 'Copywriter pleno e estrategista de conteúdo',
      empresa: 'CMLO&CO',
      texto: 'Campanhas, conceitos, roteiros para vídeo curto e YouTube, títulos, e-mails, landing pages e cases para premiação.',
      marcas: ['Xiaomi', 'POCO', 'Honda', 'Editora Moderna', 'Smurfit Westrock', 'Chaves na Mão', 'Aventora'],
    },
    {
      periodo: 'jan a jun/2025',
      cargo: 'Analista de marketing',
      empresa: 'Colliers',
      texto: 'Campanhas B2B, social, landing pages, artigos e SEO para o mercado imobiliário.',
    },
    {
      periodo: 'out/2022 a jan/2025',
      cargo: 'Analista de marketing',
      empresa: 'Teresa Perez',
      texto: 'Artigos, textos de destino e conteúdo para site, blog e redes sociais, SEO, campanhas e posicionamento de uma marca de viagens de luxo.',
    },
    {
      periodo: 'ago a out/2022',
      cargo: 'Redator publicitário',
      empresa: 'Mr. Da Vinci',
      texto: 'Campanhas, social, e-mails, e-books, materiais institucionais e roteiros para vídeo.',
    },
    {
      periodo: 'fev a ago/2022',
      cargo: 'Analista de conteúdo, copywriting e social',
      empresa: 'Agência Fullen',
      texto: 'Pautas, textos e e-mails para Facebook, Instagram e LinkedIn.',
    },
    {
      periodo: 'abr/2021 a fev/2022',
      cargo: 'Content Creator',
      empresa: 'Agência Canopus',
      texto: 'Posts, e-books, artigos, roteiros e relatórios, da pesquisa à redação, para marcas B2B e B2C.',
    },
  ] as Experiencia[],
  competencias: [
    'Redação publicitária',
    'Conceito e campanha',
    'Títulos',
    'Roteiro',
    'Copywriting',
    'Social e conteúdo',
    'Tom de voz',
    'SEO',
    'Edição e revisão',
    'Apresentação de ideias',
  ],
  idiomas: 'Inglês e espanhol, nível profissional',
  /** `concluidaEm`: o nome por extenso, só nos cursos já terminados (vai para os dados estruturados). */
  formacao: [
    { curso: 'Redfull Creative Process (Criação Publicitária)', lugar: 'Redhook School', periodo: '2026 a 2027' },
    { curso: 'MBA em Marketing', lugar: 'USP/Esalq', periodo: 'out/2025 a abr/2027' },
    { curso: 'Roteiro e Storytelling', lugar: 'AIC', periodo: '2026', concluidaEm: 'Academia Internacional de Cinema' },
    { curso: 'Publicidade e Propaganda', lugar: 'UNICSUL', periodo: '2016 a 2019', concluidaEm: 'Universidade Cruzeiro do Sul' },
  ],
  reconhecimentos: [
    { premio: 'Ouro', onde: 'Bluehook Creative Hackathon #46', caso: 'TransPlanet', href: '/transplanet/', ano: 2026 },
    { premio: 'Bronze', onde: 'Bluehook Creative Hackathon #43', caso: 'Levemente tropical', href: '/lispoa/', ano: 2026 },
    { premio: 'Shortlist', onde: 'Bluehook Creative Hackathon #48', caso: 'Terror com jeitinho', href: '/piraque/', ano: 2026 },
  ],
} as const;
