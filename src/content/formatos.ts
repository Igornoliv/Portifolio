/**
 * Índice por formato (NAV-09, Bloco 1). Só entra o formato que o texto do case nomeia como peça
 * da proposta, e que o próprio texto não atribui a outra pessoa. Cada par leva a prova: um trecho
 * literal do case, conferido em tests/unit/formatos.test.ts. Sem prova, sem entrada.
 * Ficam fora, de propósito: GEICO áudio, redes e Spotify/Waze (geico.md:83, redação do Leo);
 * LisPoa brindes (lispoa.md:40, direção de arte); TransPlanet stories (transplanet.md:16 e :29);
 * Old Spice inteiro (nenhum formato nomeado como peça).
 * Ordem: primeiro os formatos de escrita (é o que quem procura redator procura); dentro de cada
 * formato, a ordem do disco.
 */
export interface Formato {
  nome: string;
  faixas: { slug: string; prova: string }[];
}
export const formatos: Formato[] = [
  { nome: 'Manifesto', faixas: [{ slug: 'transplanet', prova: 'Escrevi o manifesto e o roteiro do filme' }] },
  {
    nome: 'Títulos',
    faixas: [
      { slug: 'dupla-surpresa', prova: 'oito títulos de mídia exterior' },
      { slug: 'piraque', prova: 'Três dos oito títulos.' },
    ],
  },
  {
    nome: 'Filme e roteiro',
    faixas: [
      { slug: 'the-seat-issue', prova: 'Quadro final do storyboard do filme' },
      { slug: 'transplanet', prova: 'Escrevi o manifesto e o roteiro do filme' },
      { slug: 'geico', prova: 'O filme, na sala.' },
      { slug: 'hotmart', prova: 'Storyboard do filme.' },
      { slug: 'dupla-surpresa', prova: 'No roteiro do filme' },
    ],
  },
  {
    nome: 'PR e imprensa',
    faixas: [
      { slug: 'the-seat-issue', prova: 'O PR levaria o assento para a pauta' },
      { slug: 'petfishing', prova: 'Deck de PR apresentado em aula.' },
    ],
  },
  {
    nome: 'Revista e impresso',
    faixas: [
      { slug: 'the-seat-issue', prova: 'Uma revista só para o assento.' },
      { slug: 'mamba', prova: 'uma campanha de print' },
    ],
  },
  {
    nome: 'Redes sociais',
    faixas: [
      { slug: 'the-seat-issue', prova: 'Nas redes, cada post sairia com cara de capa.' },
      { slug: 'the-energy-heist', prova: 'Post 1.' },
      { slug: 'lispoa', prova: 'O post proposto para o feed' },
      { slug: 'hotmart', prova: 'Nos posts, as plantas também contam.' },
    ],
  },
  {
    nome: 'Rua (OOH)',
    faixas: [
      { slug: 'geico', prova: 'o outdoor, o Waze e o Spotify' },
      { slug: 'the-energy-heist', prova: 'O painel digital e o metrô anunciariam' },
      { slug: 'lispoa', prova: 'lambe nos muros de Lisboa' },
      { slug: 'hotmart', prova: 'O painel conta a vida dele para quem espera o ônibus.' },
      { slug: 'liquid-death', prova: 'O cartaz fica num abrigo de ônibus' },
      { slug: 'dupla-surpresa', prova: 'oito títulos de mídia exterior' },
      { slug: 'piraque', prova: 'Halloween no relógio de rua' },
      { slug: 'mamba', prova: 'no relógio de rua' },
    ],
  },
  {
    nome: 'Embalagem e rótulo',
    faixas: [
      { slug: 'lispoa', prova: 'falar baixo no rótulo' },
      { slug: 'liquid-death', prova: 'uma embalagem que confessa uma chatice' },
      { slug: 'dupla-surpresa', prova: 'Na caixinha 98/26 que o trio propôs' },
    ],
  },
  {
    nome: 'Ativação e ação',
    faixas: [
      { slug: 'the-energy-heist', prova: 'A live em três passos.' },
      { slug: 'hotmart', prova: 'Ativação proposta para o Hotmart FIRE.' },
      { slug: 'liquid-death', prova: 'OOH, latas e ações simulados' },
    ],
  },
];
