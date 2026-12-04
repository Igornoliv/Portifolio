/**
 * Montador do encarte: a página de case com muitas peças.
 * Spec: D:/Projetos/igornoliv-assets/onda-casos/spec-layout-movimento.md (§2, §3, §4.2).
 *
 * Função pura, sem astro:content nem astro:assets: recebe o fio (`story`), a `gallery` e a `cover`
 * de um case e devolve a sequência de módulos que a página desenha. A página não decide nada:
 * só percorre `modulos`, põe a banda em `bandaIndice` e a `parede` no fim.
 * Também é importada pelo src/content.config.ts (conferirCase), por isso não pode importar nada do
 * Astro.
 */

/** Peças grandes no palco, contando a principal. */
export const PALCO = 8;
/** O palco só passa de 8 com peças que não podem sair dele (vídeo ou `layout` explícito). */
export const TETO_PALCO = 10;
/** Sangradas além da principal. A panorâmica não conta. */
export const TETO_SANGRADAS = 2;
/** Peças por case, contando a `cover`. */
export const TETO_PECAS = 16;
/** Peças numa fileira. */
export const FILEIRA_MAX = 4;
/** Com menos takes do que isso, o bloco dos takes não aparece. */
export const TAKES_MIN = 3;
/** Palavras da cinta (problema + ideia + resultado + papel). */
export const CINTA_MAX_PALAVRAS = 75;

export const CANTOS = ['topo-esq', 'topo-dir', 'pe-esq', 'pe-dir'] as const;
/** Canto do selo "Imagem com IA" / "Simulado" sobre a imagem. */
export type Canto = (typeof CANTOS)[number];
export const SELO_PADRAO: Canto = 'topo-esq';

export const LAYOUTS = ['sangrada', 'solo', 'meia', 'fileira', 'dupla', 'panoramica', 'parede', 'virada'] as const;
/** Layout pedido no case (o Igor manda); sem ele, o montador escolhe. */
export type Layout = (typeof LAYOUTS)[number];

/** Bloco 3 · moldura de uma fileira: o cartaz dentro de um gabarito de relógio de rua (Piraquê). */
export const MOLDURAS = ['relogio'] as const;
export type Moldura = (typeof MOLDURAS)[number];

export const PESOS = ['abre', 'grande', 'media', 'detalhe'] as const;
/** Peso como vem do case. `abre` é o peso da `cover` nos textos; na galeria vale como `grande`. */
export type PesoEntrada = (typeof PESOS)[number];
/** Peso que o montador usa. */
export type Peso = Exclude<PesoEntrada, 'abre'>;

export const TIPOS_VIDEO = ['loop', 'filme'] as const;
/** `loop`: animação curta, muda, que toca com Pausar. `filme`: com som, nunca toca sozinho. */
export type TipoVideo = (typeof TIPOS_VIDEO)[number];

export type Formato = 'larga' | 'horizontal' | 'quadrada' | 'vertical' | 'story';
export type TipoModulo =
  | 'principal'
  | 'texto'
  | 'meia'
  | 'sangrada'
  | 'solo'
  | 'fileira'
  | 'dupla'
  | 'panoramica'
  | 'parede'
  | 'virada';
/** Papel da peça dentro do módulo: decide `sizes` e larguras. */
export type Papel =
  | 'principal'
  | 'meia'
  | 'sangrada'
  | 'solo'
  | 'fileira'
  | 'dupla-grande'
  | 'dupla-pequena'
  | 'panoramica'
  | 'parede'
  | 'virada';
/** Lado da peça em `meia` e `dupla` (`data-lado`). */
export type Lado = 'dir' | 'esq';
/** Fileira no celular (`data-celular`): horizontais empilhadas ou trilho com rolagem lateral. */
export type Celular = 'pilha' | 'trilho';

// ---------------------------------------------------------------------------------------------
// Entrada
// ---------------------------------------------------------------------------------------------

/** O mínimo de uma imagem que o montador lê. No site, é o ImageMetadata do astro:assets. */
export interface Dimensoes {
  width: number;
  height: number;
}

export interface VideoEntrada {
  /** Sem tipo, `loop` (o esquema já preenche). */
  tipo?: TipoVideo;
  mp4: string;
  webm: string;
}

/** Uma peça da `gallery`, como sai do esquema do case. `src` é o pôster quando há `video`. */
export interface PecaEntrada {
  src: Dimensoes;
  alt: string;
  caption?: string;
  simulated?: boolean;
  ai?: boolean;
  video?: VideoEntrada;
  /** Depois de qual bloco do fio a peça entra (0 = o primeiro). */
  bloco?: number;
  peso?: PesoEntrada;
  layout?: Layout;
  /** Nome curto para o "Na ordem:" da parede. */
  titulo?: string;
  selo?: Canto;
  /** Só em `layout: 'fileira'`: a fileira inteira ganha a moldura (todas do bloco iguais). */
  moldura?: Moldura;
  /** Bloco 3 · véu com furo de tampa (The Seat Issue). Em % da peça. */
  veu?: { x: number; y: number; largura: number };
}

/** Um bloco do fio (o texto do case). */
export interface FioEntrada {
  /** Rótulo pequeno do bloco (micro). */
  heading: string;
  /** h2 do bloco; sem ele, o heading vira o h2. */
  titulo?: string;
  /** Língua do h2 (`titulo`), quando não é a do site (Bloco 5, A2). */
  idioma?: 'en' | undefined;
  body: string;
  /** Bloco 3 · TransPlanet: linhas projetadas, copiadas do coverAlt (o build confere). */
  sinal?: readonly string[];
}

export interface TakesEntrada {
  itens: readonly { texto: string; nota?: string }[];
  ficou: string;
  criterio?: string;
  /** Não aparece no site. */
  fonte?: string;
  /** false segura o bloco fora do site (autoria pendente); sem o campo, publica. */
  publicar?: boolean;
}

/** O que o montador lê de um case. `entry.data` serve direto. */
export interface EntradaEncarte<G extends PecaEntrada = PecaEntrada> {
  slug: string;
  story: readonly FioEntrada[];
  cover: G['src'];
  coverAlt: string;
  coverAi?: boolean;
  /** Sem selo de IA sobre as imagens (a nota depois dos créditos diz). */
  semSeloIa?: boolean;
  /** Peça principal simulada (mock, app que não existe): leva o selo "Simulado". */
  coverSimulated?: boolean;
  coverCaption?: string;
  coverSelo?: Canto;
  gallery: readonly G[];
  lines?: readonly string[];
  takes?: TakesEntrada;
}

// ---------------------------------------------------------------------------------------------
// Saída
// ---------------------------------------------------------------------------------------------

export interface VideoMontado {
  tipo: TipoVideo;
  mp4: string;
  webm: string;
}

export interface PecaMontada<G extends PecaEntrada = PecaEntrada> {
  /** Índice na `gallery`; -1 é a peça principal (`cover`). */
  origem: number;
  /** A entrada da galeria como veio do case; null na principal. */
  item: G | null;
  src: G['src'];
  alt: string;
  /** Legenda (`caption`, ou `coverCaption` na principal). */
  caption?: string;
  ai: boolean;
  simulated: boolean;
  video?: VideoMontado;
  titulo?: string;
  selo: Canto;
  w: number;
  h: number;
  /** w / h, sem arredondar. No `style`, use `--r:${r.toFixed(4)}`. */
  r: number;
  formato: Formato;
  peso: Peso;
  /** Layout pedido no case; undefined = automático. */
  layout?: Layout;
  /** Bloco do fio do grupo da peça; null na principal e na parede. */
  bloco: number | null;
  /** Número na ordem da página: principal 1, depois o palco, depois a parede. */
  num: number;
  /** "07 / 12" (para a legenda; o leitor de tela ouve "Peça 7 de 12"). */
  rotulo: string;
  papel: Papel;
  sizes: string;
  /** Larguras do srcset, já cortadas na largura da fonte. */
  larguras: number[];
}

/** Um bloco do fio já no lugar, com o índice dele no `story`. */
export interface Fio extends FioEntrada {
  indice: number;
}

interface ModuloBase<G extends PecaEntrada> {
  /** Bloco do fio a que o módulo pertence (0 no case sem `story`). */
  bloco: number;
  /** As peças do módulo, na ordem da página (vazio em `texto`). */
  pecas: PecaMontada<G>[];
}

export interface ModuloTexto<G extends PecaEntrada = PecaEntrada> extends ModuloBase<G> {
  tipo: 'texto';
  fio: Fio;
}

export interface ModuloMeia<G extends PecaEntrada = PecaEntrada> extends ModuloBase<G> {
  tipo: 'meia';
  fio: Fio;
  peca: PecaMontada<G>;
  lado: Lado;
}

export interface ModuloUnico<G extends PecaEntrada = PecaEntrada> extends ModuloBase<G> {
  tipo: 'sangrada' | 'solo' | 'panoramica';
  peca: PecaMontada<G>;
}

export interface ModuloFileira<G extends PecaEntrada = PecaEntrada> extends ModuloBase<G> {
  tipo: 'fileira';
  /** Soma das proporções (`--soma`). */
  soma: number;
  celular: Celular;
  /** Bloco 3 · a fileira em gabaritos de relógio de rua (`data-moldura`). */
  moldura?: Moldura;
}

export interface ModuloDupla<G extends PecaEntrada = PecaEntrada> extends ModuloBase<G> {
  tipo: 'dupla';
  grande: PecaMontada<G>;
  pequena: PecaMontada<G>;
  lado: Lado;
}

/** Bloco 3 · virada (1 por case): duas telas no mesmo lugar, trocadas por dois botões (CSS). */
export interface ModuloVirada<G extends PecaEntrada = PecaEntrada> extends ModuloBase<G> {
  tipo: 'virada';
  /** A tela de antes (o botão "Anúncio", marcado ao carregar). */
  antes: PecaMontada<G>;
  /** A tela de depois (o botão "Reservar"). */
  depois: PecaMontada<G>;
}

export type Modulo<G extends PecaEntrada = PecaEntrada> =
  | ModuloTexto<G>
  | ModuloMeia<G>
  | ModuloUnico<G>
  | ModuloFileira<G>
  | ModuloDupla<G>
  | ModuloVirada<G>;

export interface Encarte<G extends PecaEntrada = PecaEntrada> {
  /** A peça 01 (`cover`), de borda a borda. */
  principal: PecaMontada<G>;
  /** Fio + palco, na ordem da página. */
  modulos: Modulo<G>[];
  /** "Mais peças", na ordem original da galeria. Vazia com até 8 peças. */
  parede: PecaMontada<G>[];
  /** Bloco do fio depois do qual entra a banda ("As que ficaram" + takes); null sem banda. */
  bandaDepoisDe: number | null;
  /** Quantos módulos vêm antes da banda: modulos.slice(0, i), banda, modulos.slice(i). null sem banda. */
  bandaIndice: number | null;
  /** Os takes aparecem (3 ou mais, e sem `publicar: false`). */
  temTakes: boolean;
  /** Peças no case (cover + gallery). */
  total: number;
}

// ---------------------------------------------------------------------------------------------
// Utilidades puras
// ---------------------------------------------------------------------------------------------

/**
 * Formato pela proporção real (largura / altura).
 * 21:9 e 2:1 → larga · 16:9, 3:2, 4:3 → horizontal · 1:1 → quadrada · 4:5 → vertical · 9:16 → story
 */
export const formato = (w: number, h: number): Formato => {
  const r = w / h;
  return r >= 1.9 ? 'larga' : r >= 1.25 ? 'horizontal' : r >= 0.9 ? 'quadrada' : r >= 0.62 ? 'vertical' : 'story';
};

/** Peso sem marcação: larga e horizontal valem `grande`; o resto, `media`. `abre` vale `grande`. */
export function pesoDe(peso: PesoEntrada | undefined, f: Formato): Peso {
  if (peso === 'abre') return 'grande';
  if (peso) return peso;
  return f === 'larga' || f === 'horizontal' ? 'grande' : 'media';
}

/** Palavras de um texto (o que a cinta conta). */
export function contaPalavras(texto: string): number {
  return texto.split(/\s+/).filter(Boolean).length;
}

/** 7 → "07". */
export const doisDigitos = (n: number): string => String(n).padStart(2, '0');

/** "07 / 12". */
export const rotuloPeca = (num: number, total: number): string => `${doisDigitos(num)} / ${doisDigitos(total)}`;

/**
 * Nome curto de uma peça da parede, para o "Na ordem: 09 · Ecobag; …": o `titulo`; sem ele, a
 * legenda (ou o alt) até o primeiro ":" ou ".", com até 40 caracteres (corta na palavra, com "…").
 */
export function nomeCurto(p: { titulo?: string; caption?: string; alt: string }): string {
  if (p.titulo) return p.titulo.trim();
  const base = (p.caption ?? p.alt).split(/[:.]/)[0]!.trim();
  if (base.length <= 40) return base;
  const corte = base.slice(0, 39);
  const espaco = corte.lastIndexOf(' ');
  return `${(espaco > 0 ? corte.slice(0, espaco) : corte).replace(/[\s,;–—-]+$/, '')}…`;
}

/** Divide `n` em pedaços equilibrados de no máximo `max`, os maiores primeiro (7 → 4+3, 9 → 3+3+3). */
export function equilibra(n: number, max = FILEIRA_MAX): number[] {
  if (n <= 0) return [];
  const k = Math.ceil(n / max);
  const base = Math.floor(n / k);
  const sobra = n % k;
  return Array.from({ length: k }, (_, i) => base + (i < sobra ? 1 : 0));
}

const LARGURAS = [480, 800, 1200, 1600];
const LARGURAS_BORDA = [480, 800, 1200, 1600, 2000];
const LARGURAS_PAREDE = [240, 360, 480, 720];

/**
 * Larguras do srcset por papel, cortadas na largura da fonte (sem
 * nenhuma que caiba, fica a da fonte). 2000 só em principal, sangrada, panorâmica e virada.
 */
export function largurasDe(papel: Papel, larguraFonte: number): number[] {
  const base =
    papel === 'parede'
      ? LARGURAS_PAREDE
      : papel === 'principal' || papel === 'sangrada' || papel === 'panoramica' || papel === 'virada'
        ? LARGURAS_BORDA
        : LARGURAS;
  const cabem = base.filter((w) => w <= larguraFonte);
  return cabem.length > 0 ? cabem : [larguraFonte];
}

/**
 * `sizes` de cada papel (spec §3, passo 6). Tela de referência 1440×900.
 * `soma` e `celular` só valem na fileira.
 */
export function sizesDe(
  papel: Papel,
  r: number,
  fileira?: { soma: number; celular: Celular; relogio?: boolean },
): string {
  const md = '(min-width: 48rem)';
  // Bloco 2: o que põe duas colunas lado a lado (meia, dupla) só abre a partir de 64rem; no tablet
  // a peça vai de borda a borda, como no celular.
  const lg = '(min-width: 64rem)';
  switch (papel) {
    case 'principal':
    case 'sangrada':
      return '100vw';
    case 'meia':
      return `${lg} ${Math.round(Math.min(0.6, (0.7 * 900 * r) / 1440) * 100)}vw, 100vw`;
    case 'solo':
      return `${md} ${Math.round(Math.min(1, (0.82 * 900 * r) / 1440) * 100)}vw, 100vw`;
    case 'fileira': {
      if (!fileira) throw new Error('sizesDe("fileira") precisa de soma e celular');
      const celular = fileira.celular === 'pilha' ? '100vw' : `min(86vw, ${Math.round(384 * r)}px)`;
      const pct = `${Math.round((r / fileira.soma) * 100)}vw`;
      if (!fileira.relogio) return `${md} ${pct}, ${celular}`;
      // Relógio: o navegador escolhe o arquivo pelo sizes, então ele desconta a margem e o gabinete
      // (~2,5rem por cartaz no desktop; 2rem deixa folga). 2 × 2 no tablet (encarte.css); os quatro
      // numa fileira só a partir de 64rem. No trilho, o cartaz é o da fileira menos o gabinete (16 px).
      const trilho = `min(calc(86vw - 1rem), ${Math.round(384 * r) - 16}px)`;
      return `${lg} calc(${pct} - 2rem), ${md} calc(50vw - 3rem), ${trilho}`;
    }
    case 'dupla-grande':
      return `${lg} 60vw, 100vw`;
    case 'dupla-pequena':
      return `${lg} 34vw, 72vw`;
    case 'panoramica':
      return `${md} 100vw, ${Math.round(352 * r)}px`;
    case 'parede':
      return `${md} ${Math.round(192 * r * 1.4)}px, ${Math.round(120 * r * 1.4)}px`;
    case 'virada':
      // Bloco 3: a partir de 48rem o módulo é min(100%, r × 70svh) (encarte.css), dentro do <main>
      // com 3rem de cada lado (md:px-12). O sizes repete essa regra com a altura da tela, para não
      // ampliar a imagem em telas mais estreitas ou mais altas que 1440×900. No celular, de borda a borda.
      return `${md} min(calc(100vw - 6rem), ${(70 * r).toFixed(1)}vh), 100vw`;
  }
}

// ---------------------------------------------------------------------------------------------
// Conferência do case (usada pelo esquema e pelo montador)
// ---------------------------------------------------------------------------------------------

/** O mínimo que a conferência lê. Não precisa das dimensões: roda no esquema, antes das imagens. */
export interface CaseParaConferir {
  slug: string;
  story: readonly unknown[];
  gallery: readonly {
    bloco?: number;
    layout?: Layout;
    video?: unknown;
    selo?: Canto;
    /** Bloco 3 · Piraquê. */
    moldura?: Moldura;
    /** Bloco 3 · Seat Issue (passo 2). */
    veu?: unknown;
  }[];
}

/**
 * Quantas peças ficam no palco (contando a principal) depois de a parede levar o que pode.
 * Só vídeo e peça com `layout` explícito seguram o palco acima de 8.
 */
export function pecasNoPalco(gallery: CaseParaConferir['gallery']): number {
  const candidatas = gallery.filter((g) => g.layout !== 'parede');
  const fixas = candidatas.filter((g) => g.layout !== undefined || g.video !== undefined).length;
  return 1 + Math.max(Math.min(candidatas.length, PALCO - 1), fixas);
}

/**
 * Problemas do case que quebram o build (o `superRefine` do esquema). Vazio = tudo certo.
 * - `bloco` dentro do fio; no máximo 1 `dupla` explícita;
 * - Bloco 3: no máximo 1 `virada` explícita; vídeo nunca em virada; véu nunca em vídeo nem em
 *   parede; moldura só em fileira;
 * - vídeo nunca em `parede` nem `panoramica`, e o selo dele nunca em `pe-dir` (lá fica o Pausar);
 * - de 1 a 16 peças (cover + gallery); no máximo 10 no palco.
 */
export function conferirCase(c: CaseParaConferir): string[] {
  const erros: string[] = [];
  const n = c.story.length;
  c.gallery.forEach((g, i) => {
    const onde = `${c.slug}: gallery[${i}]`;
    if (g.bloco !== undefined && (g.bloco < 0 || g.bloco >= n)) {
      erros.push(`${onde}: bloco ${g.bloco} não existe (o fio tem ${n} ${n === 1 ? 'bloco' : 'blocos'}; o primeiro é o 0)`);
    }
    if (g.video !== undefined && (g.layout === 'parede' || g.layout === 'panoramica')) {
      erros.push(`${onde}: vídeo não entra em ${g.layout}`);
    }
    if (g.video !== undefined && g.selo === 'pe-dir') {
      erros.push(`${onde}: o selo de vídeo não vai em pe-dir (lá fica o Pausar)`);
    }
    if (g.moldura !== undefined && g.layout !== 'fileira') {
      erros.push(`${onde}: moldura ${g.moldura} só vale em fileira`);
    }
    if (g.veu !== undefined && (g.video !== undefined || g.layout === 'parede')) {
      erros.push(`${onde}: véu não entra em vídeo nem em parede`);
    }
    if (g.layout === 'virada' && g.video !== undefined) {
      erros.push(`${onde}: vídeo não entra em virada`);
    }
  });
  // Bloco 3 · "A câmera fica": um véu por case, no máximo.
  const veus = c.gallery.filter((g) => g.veu !== undefined).length;
  if (veus > 1) erros.push(`${c.slug}: ${veus} peças com véu; o máximo é 1`);
  // Bloco 3 · a moldura vale para a fileira inteira: no mesmo bloco, ou todas com ou nenhuma.
  const molduras = new Map<number | undefined, Set<string>>();
  for (const g of c.gallery) {
    if (g.layout !== 'fileira') continue;
    const s = molduras.get(g.bloco) ?? new Set<string>();
    s.add(g.moldura ?? '');
    molduras.set(g.bloco, s);
  }
  for (const [bloco, s] of molduras) {
    if (s.size > 1) erros.push(`${c.slug}: a fileira do bloco ${bloco ?? '?'} mistura moldura e peça sem moldura`);
  }
  const duplas = c.gallery.filter((g) => g.layout === 'dupla').length;
  if (duplas > 1) erros.push(`${c.slug}: ${duplas} peças com layout dupla; o máximo é 1 (ela já leva a seguinte)`);
  // Bloco 3 · "Reservar": uma virada por case (ela já leva a seguinte).
  const viradas = c.gallery.filter((g) => g.layout === 'virada').length;
  if (viradas > 1) erros.push(`${c.slug}: ${viradas} peças com layout virada; o máximo é 1 (ela já leva a seguinte)`);
  const total = 1 + c.gallery.length;
  if (total > TETO_PECAS) erros.push(`${c.slug}: ${total} peças (cover + gallery); o máximo é ${TETO_PECAS}`);
  const palco = pecasNoPalco(c.gallery);
  if (palco > TETO_PALCO) erros.push(`${c.slug}: ${palco} peças no palco; o teto é ${TETO_PALCO}`);
  return erros;
}

/** Bloco 3 · toda linha do `sinal` está no coverAlt, entre aspas curvas, sem mudar uma letra. */
export function conferirSinal(slug: string, story: readonly { sinal?: readonly string[] }[], coverAlt: string): string[] {
  return story.flatMap((s, i) =>
    (s.sinal ?? []).filter((l) => !coverAlt.includes(`“${l}”`)).map((l) => `${slug}: story[${i}].sinal: "${l}" não está no coverAlt`),
  );
}

// ---------------------------------------------------------------------------------------------
// O montador
// ---------------------------------------------------------------------------------------------

/** Peça em montagem (antes do papel e da numeração). */
interface Bruta<G extends PecaEntrada> {
  origem: number;
  item: G | null;
  src: G['src'];
  alt: string;
  caption?: string;
  ai: boolean;
  simulated: boolean;
  video?: VideoMontado;
  titulo?: string;
  selo: Canto;
  w: number;
  h: number;
  r: number;
  formato: Formato;
  peso: Peso;
  layout?: Layout;
  blocoPedido?: number;
  bloco: number | null;
}

type Plano<G extends PecaEntrada> =
  | { tipo: 'texto'; bloco: number; fio: Fio; pecas: [] }
  | { tipo: 'meia'; bloco: number; fio: Fio; pecas: [Bruta<G>] }
  | { tipo: 'sangrada' | 'solo' | 'panoramica'; bloco: number; pecas: [Bruta<G>]; auto: boolean }
  | { tipo: 'fileira'; bloco: number; pecas: Bruta<G>[] }
  | { tipo: 'dupla'; bloco: number; pecas: [Bruta<G>, Bruta<G>] }
  | { tipo: 'virada'; bloco: number; pecas: [Bruta<G>, Bruta<G>] };

const BORDA: ReadonlySet<string> = new Set(['principal', 'sangrada', 'panoramica']);

/** Larga de verdade, que vira panorâmica. Vídeo largo nunca vira: conta como horizontal. */
const ehLarga = (p: Bruta<PecaEntrada>) => p.formato === 'larga' && !p.video;
const ehHorizontal = (p: Bruta<PecaEntrada>) => p.formato === 'horizontal' || (p.formato === 'larga' && !!p.video);
const ehVerticalOuQuadrada = (p: Bruta<PecaEntrada>) => p.formato === 'vertical' || p.formato === 'quadrada';

/**
 * Monta o encarte de um case (spec §3). Pura: não altera a entrada.
 * Lança erro com a mesma mensagem do esquema se o case não passa em `conferirCase`.
 */
export function montarEncarte<G extends PecaEntrada>(e: EntradaEncarte<G>): Encarte<G> {
  const erros = conferirCase(e);
  if (erros.length > 0) throw new Error(erros.join('\n'));

  const total = 1 + e.gallery.length;
  const n = e.story.length;
  const grupos = Math.max(n, 1);

  const bruta = (g: G, i: number): Bruta<G> => {
    const { width: w, height: h } = g.src;
    const f = formato(w, h);
    return {
      origem: i,
      item: g,
      src: g.src,
      alt: g.alt,
      caption: g.caption,
      ai: (g.ai ?? false) && !e.semSeloIa,
      simulated: g.simulated ?? false,
      video: g.video ? { tipo: g.video.tipo ?? 'loop', mp4: g.video.mp4, webm: g.video.webm } : undefined,
      titulo: g.titulo,
      selo: g.selo ?? SELO_PADRAO,
      w,
      h,
      r: w / h,
      formato: f,
      peso: pesoDe(g.peso, f),
      layout: g.layout,
      blocoPedido: g.bloco,
      bloco: null,
    };
  };
  const todas = e.gallery.map(bruta);

  // Passo 2 · palco e parede.
  const naParede = new Set<Bruta<G>>(todas.filter((p) => p.layout === 'parede'));
  let palco = todas.filter((p) => !naParede.has(p));
  while (1 + palco.length > PALCO) {
    const saem = palco.filter((p) => !p.video && !p.layout);
    const ultima = (peso: Peso) => saem.findLast((p) => p.peso === peso);
    const alvo = ultima('detalhe') ?? ultima('media') ?? ultima('grande');
    if (!alvo) break;
    naParede.add(alvo);
    palco = palco.filter((p) => p !== alvo);
  }
  // conferirCase já barrou; fica a trava para o caso de as duas contas um dia divergirem.
  if (1 + palco.length > TETO_PALCO) throw new Error(`${e.slug}: ${1 + palco.length} peças no palco; o teto é ${TETO_PALCO}`);

  // Passo 3 · bloco de cada peça do palco.
  const algumBloco = palco.some((p) => p.blocoPedido !== undefined);
  palco.forEach((p, k) => {
    if (n === 0) p.bloco = 0;
    else if (!algumBloco) p.bloco = Math.floor((k * n) / palco.length);
    else p.bloco = p.blocoPedido ?? (k === 0 ? 0 : palco[k - 1]!.bloco!);
  });

  // Passo 4 · módulos de cada grupo.
  const sangradasPedidas = palco.filter((p) => p.layout === 'sangrada').length;
  let sangradasAuto = 0;
  const cabeSangrada = () => sangradasPedidas + sangradasAuto < TETO_SANGRADAS;
  let temDupla = palco.some((p) => p.layout === 'dupla');

  const planos: Plano<G>[] = [];
  for (let b = 0; b < grupos; b++) {
    const doGrupo = palco.filter((p) => p.bloco === b);
    const fio: Fio | undefined = n > 0 ? { ...e.story[b]!, indice: b } : undefined;
    let resto = doGrupo;

    // 4.1 · lugar do texto.
    if (fio) {
      const meiaPedida = doGrupo.find((p) => p.layout === 'meia');
      const naoLargas = doGrupo.filter((p) => !ehLarga(p));
      const daMeia = meiaPedida ?? (naoLargas.length === 1 && !naoLargas[0]!.layout ? naoLargas[0] : undefined);
      if (daMeia) {
        planos.push({ tipo: 'meia', bloco: b, fio, pecas: [daMeia] });
        resto = doGrupo.filter((p) => p !== daMeia);
      } else {
        planos.push({ tipo: 'texto', bloco: b, fio, pecas: [] });
      }
    }

    // 4.2 · o resto, na ordem.
    const unico = (tipo: 'sangrada' | 'solo' | 'panoramica', p: Bruta<G>, auto: boolean): Plano<G> => ({
      tipo,
      bloco: b,
      pecas: [p],
      auto,
    });
    const fileira = (pecas: Bruta<G>[]): Plano<G> =>
      pecas.length === 1 ? unico('solo', pecas[0]!, true) : { tipo: 'fileira', bloco: b, pecas };
    const dupla = (a: Bruta<G>, c: Bruta<G>): Plano<G> => ({
      tipo: 'dupla',
      bloco: b,
      pecas: c.r > a.r ? [c, a] : [a, c], // a mais horizontal é a grande
    });
    const sozinha = (p: Bruta<G>): Plano<G> => {
      if (ehHorizontal(p) && p.peso === 'grande' && cabeSangrada()) {
        sangradasAuto++;
        return unico('sangrada', p, true);
      }
      return unico('solo', p, true);
    };
    /** 3 ou 4 peças: a primeira horizontal grande abre sangrada; o resto vira fileira. */
    const pedaco = (pecas: Bruta<G>[]): Plano<G>[] => {
      const [a, ...outras] = pecas;
      if (ehHorizontal(a!) && a!.peso === 'grande' && cabeSangrada()) {
        sangradasAuto++;
        return [unico('sangrada', a!, true), fileira(outras)];
      }
      return [fileira(pecas)];
    };
    const corrida = (pecas: Bruta<G>[]): Plano<G>[] => {
      if (pecas.length === 1) return [sozinha(pecas[0]!)];
      if (pecas.length === 2) {
        const [a, c] = pecas as [Bruta<G>, Bruta<G>];
        const par = (ehHorizontal(a) && ehVerticalOuQuadrada(c)) || (ehHorizontal(c) && ehVerticalOuQuadrada(a));
        if (par && !temDupla) {
          temDupla = true;
          return [dupla(a, c)];
        }
        return [fileira(pecas)];
      }
      if (pecas.length <= FILEIRA_MAX) return pedaco(pecas);
      const partes: Bruta<G>[][] = [];
      let i = 0;
      for (const t of equilibra(pecas.length)) partes.push(pecas.slice(i, (i += t)));
      return [...pedaco(partes[0]!), ...partes.slice(1).map(fileira)];
    };

    let j = 0;
    while (j < resto.length) {
      const p = resto[j]!;
      if (p.layout) {
        if (p.layout === 'fileira') {
          let k = j;
          while (k < resto.length && resto[k]!.layout === 'fileira') k++;
          const seq = resto.slice(j, k);
          let i = 0;
          for (const t of equilibra(seq.length)) planos.push(fileira(seq.slice(i, (i += t))));
          j = k;
        } else if (p.layout === 'dupla') {
          const seguinte = resto[j + 1];
          if (seguinte && !seguinte.layout) {
            planos.push(dupla(p, seguinte));
            j += 2;
          } else {
            planos.push(unico('solo', p, false));
            j++;
          }
        } else if (p.layout === 'virada') {
          const seguinte = resto[j + 1];
          // Leva a seguinte, como a dupla; sem seguinte livre (ou com vídeo), vira solo.
          if (seguinte && !seguinte.layout && !seguinte.video) {
            planos.push({ tipo: 'virada', bloco: b, pecas: [p, seguinte] });
            j += 2;
          } else {
            planos.push(unico('solo', p, false));
            j++;
          }
        } else {
          // meia que não ficou com o texto (segunda do grupo, ou case sem fio) vira solo.
          const tipo = p.layout === 'sangrada' || p.layout === 'panoramica' ? p.layout : 'solo';
          planos.push(unico(tipo, p, false));
          j++;
        }
        continue;
      }
      if (ehLarga(p)) {
        planos.push(unico('panoramica', p, true));
        j++;
        continue;
      }
      let k = j;
      while (k < resto.length && !resto[k]!.layout && !ehLarga(resto[k]!)) k++;
      planos.push(...corrida(resto.slice(j, k)));
      j = k;
    }
  }

  // 4.3 · duas peças de borda a borda nunca seguidas: a sangrada automática cai para solo.
  for (let i = 0; i < planos.length; i++) {
    const atual = planos[i]!;
    const antes = i === 0 ? 'principal' : planos[i - 1]!.tipo;
    if (!BORDA.has(antes) || !BORDA.has(atual.tipo)) continue;
    const cair = (pl: Plano<G>) => pl.tipo === 'sangrada' && pl.auto;
    if (cair(atual)) planos[i] = { ...(atual as Extract<Plano<G>, { auto: boolean }>), tipo: 'solo' };
    else if (i > 0 && cair(planos[i - 1]!)) {
      planos[i - 1] = { ...(planos[i - 1] as Extract<Plano<G>, { auto: boolean }>), tipo: 'solo' };
    }
  }

  // Passos 5 e 6 · numeração, papel, sizes e larguras.
  let contador = 0;
  const monta = (
    p: Bruta<G>,
    papel: Papel,
    fileira?: { soma: number; celular: Celular; relogio?: boolean },
  ): PecaMontada<G> => {
    const { blocoPedido: _pedido, ...resto } = p;
    const num = ++contador;
    return {
      ...resto,
      num,
      rotulo: rotuloPeca(num, total),
      papel,
      sizes: sizesDe(papel, p.r, fileira),
      larguras: largurasDe(papel, p.w),
    };
  };

  const capaFormato = formato(e.cover.width, e.cover.height);
  const principal = monta(
    {
      origem: -1,
      item: null,
      src: e.cover,
      alt: e.coverAlt,
      caption: e.coverCaption,
      ai: (e.coverAi ?? false) && !e.semSeloIa,
      simulated: e.coverSimulated ?? false,
      selo: e.coverSelo ?? SELO_PADRAO,
      w: e.cover.width,
      h: e.cover.height,
      r: e.cover.width / e.cover.height,
      formato: capaFormato,
      peso: 'grande',
      bloco: null,
    },
    'principal',
  );

  let ladoDir = true;
  const proximoLado = (): Lado => {
    const lado: Lado = ladoDir ? 'dir' : 'esq';
    ladoDir = !ladoDir;
    return lado;
  };

  const modulos: Modulo<G>[] = planos.map((pl): Modulo<G> => {
    switch (pl.tipo) {
      case 'texto':
        return { tipo: 'texto', bloco: pl.bloco, fio: pl.fio, pecas: [] };
      case 'meia': {
        const peca = monta(pl.pecas[0], 'meia');
        return { tipo: 'meia', bloco: pl.bloco, fio: pl.fio, peca, pecas: [peca], lado: proximoLado() };
      }
      case 'sangrada':
      case 'solo':
      case 'panoramica': {
        const peca = monta(pl.pecas[0], pl.tipo);
        return { tipo: pl.tipo, bloco: pl.bloco, peca, pecas: [peca] };
      }
      case 'fileira': {
        const soma = pl.pecas.reduce((s, p) => s + p.r, 0);
        const celular: Celular = pl.pecas.every((p) => p.r >= 1.25) ? 'pilha' : 'trilho';
        const moldura = pl.pecas[0]!.item?.moldura;
        const relogio = moldura === 'relogio';
        const pecas = pl.pecas.map((p) => monta(p, 'fileira', { soma, celular, relogio }));
        return { tipo: 'fileira', bloco: pl.bloco, pecas, soma, celular, moldura };
      }
      case 'dupla': {
        const grande = monta(pl.pecas[0], 'dupla-grande');
        const pequena = monta(pl.pecas[1], 'dupla-pequena');
        return { tipo: 'dupla', bloco: pl.bloco, grande, pequena, pecas: [grande, pequena], lado: proximoLado() };
      }
      case 'virada': {
        const antes = monta(pl.pecas[0], 'virada');
        const depois = monta(pl.pecas[1], 'virada');
        return { tipo: 'virada', bloco: pl.bloco, antes, depois, pecas: [antes, depois] };
      }
    }
  });

  const parede = todas.filter((p) => naParede.has(p)).map((p) => monta(p, 'parede'));

  // Banda ("As que ficaram" + takes): depois do bloco floor(n / 2). Sem linhas e sem takes, nada.
  const temTakes = e.takes?.publicar !== false && (e.takes?.itens.length ?? 0) >= TAKES_MIN;
  const temBanda = temTakes || (e.lines?.length ?? 0) > 0;
  const bandaDepoisDe = temBanda ? Math.floor(n / 2) : null;
  const bandaIndice = bandaDepoisDe === null ? null : modulos.filter((m) => m.bloco <= bandaDepoisDe).length;

  return { principal, modulos, parede, bandaDepoisDe, bandaIndice, temTakes, total };
}
