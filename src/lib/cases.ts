import { getCollection, type CollectionEntry } from 'astro:content';
import type { CriticaItem } from './criticas';

export type CaseEntry = CollectionEntry<'cases'>;
export type Side = 'A' | 'B';

const SIDE_RANK: Record<Side, number> = { A: 0, B: 1 };

/** Ordem da tracklist: Lado A antes do Lado B e, dentro do lado, por `order`. */
function byTrackOrder(a: CaseEntry, b: CaseEntry): number {
  return SIDE_RANK[a.data.side] - SIDE_RANK[b.data.side] || a.data.order - b.data.order;
}

/** Cases publicados (sem rascunhos), Lado A antes do Lado B e, dentro do lado, por `order`. */
export async function getPublishedCases(): Promise<CaseEntry[]> {
  const published = await getCollection('cases', ({ data }) => !data.draft);
  return published.sort(byTrackOrder);
}

/** Cases publicados de um lado do disco, na ordem da tracklist. */
export async function getSide(side: Side): Promise<CaseEntry[]> {
  return (await getPublishedCases()).filter((c) => c.data.side === side);
}

/** Uma faixa do disco: o case e o código dele na tracklist ("A1", "B3"). */
export interface Track {
  entry: CaseEntry;
  /** `${side}${posição no lado}`, contada na ordem de `order` (buracos em `order` não contam). */
  code: string;
}

/** Onde uma faixa está no disco e para onde dá para ir a partir dela. */
export interface TrackNav {
  current: Track;
  /** null na primeira faixa do disco. */
  prev: Track | null;
  /** null na última faixa do disco (não volta mais à A1). */
  next: Track | null;
  /** Primeira faixa do disco (A1, ou B1 se o Lado A estiver vazio). */
  first: Track;
  /** Última do Lado A e existe Lado B depois ("ELE VIRA O DISCO."). */
  endOfSide: boolean;
  /** Última faixa publicada. */
  endOfDisc: boolean;
}

/**
 * Todas as faixas de `list` (os cases publicados) na ordem do disco, cada uma com o seu código.
 * Pura: não altera `list`, ordena uma cópia com o mesmo critério de getPublishedCases e só lê
 * `data.side` e `data.order`. É de onde buildTrackNav e a lista de /trabalhos/ tiram o código.
 */
export function buildTracks(list: readonly CaseEntry[]): Track[] {
  const perSide: Record<Side, number> = { A: 0, B: 0 };
  return [...list].sort(byTrackOrder).map((entry) => ({
    entry,
    code: `${entry.data.side}${++perSide[entry.data.side]}`,
  }));
}

/**
 * Navegação de uma faixa dentro de `list` (os cases publicados). Pura: não altera `list`, ordena
 * uma cópia com o mesmo critério de getPublishedCases e só lê `data.slug`, `data.side` e
 * `data.order`. Lança erro se o slug não estiver na lista (rascunho ou inexistente).
 */
export function buildTrackNav(list: readonly CaseEntry[], slug: string): TrackNav {
  const tracks = buildTracks(list);
  const i = tracks.findIndex((t) => t.entry.data.slug === slug);
  if (i === -1) throw new Error(`Case não publicado ou inexistente: ${slug}`);
  const current = tracks[i]!;
  const next = tracks[i + 1] ?? null;
  return {
    current,
    prev: tracks[i - 1] ?? null,
    next,
    first: tracks[0]!,
    endOfSide: current.entry.data.side === 'A' && next?.entry.data.side === 'B',
    endOfDisc: next === null,
  };
}

/**
 * Para onde o "Do começo" leva (barra e card do fim): a primeira faixa, só na última faixa do
 * disco. null fora do fim do disco e num disco de um case só (o começo seria a própria faixa).
 */
export function restartTrack(nav: TrackNav): Track | null {
  return nav.endOfDisc && nav.first.entry.data.slug !== nav.current.entry.data.slug ? nav.first : null;
}

/** Navegação de uma faixa publicada (ver buildTrackNav). */
export async function getTrackNav(slug: string): Promise<TrackNav> {
  return buildTrackNav(await getPublishedCases(), slug);
}

/** Próximo case publicado na tracklist; null depois da última faixa do disco. */
export async function getNextCase(slug: string): Promise<CaseEntry | null> {
  return (await getTrackNav(slug)).next?.entry ?? null;
}

/** Case publicado anterior na tracklist; null na primeira faixa do disco. */
export async function getPrevCase(slug: string): Promise<CaseEntry | null> {
  return (await getTrackNav(slug)).prev?.entry ?? null;
}

/**
 * O nome público da faixa (BASE-05, D04): um só, em todo lugar (capa-single, lista, h1, barra,
 * card do fim, aba, OG, JSON-LD e llms.txt). É o `nome` e, sem ele, o `title`. O `project` virou
 * campo interno: nenhuma página lê.
 */
export function nomePublico(entry: CaseEntry): string {
  return entry.data.nome ?? entry.data.title;
}

/** A linha da faixa (até 70 caracteres): `linha` e, sem ela, o `tagline`. Pode ser vazia. */
export function linhaPublica(entry: CaseEntry): string {
  return entry.data.linha ?? entry.data.tagline;
}

/** A linha da faixa no card do fim: a mesma da capa-single. Nunca um segundo nome. */
export function trackLine(entry: CaseEntry): string {
  return linhaPublica(entry);
}

/**
 * As críticas de um case (coleção `criticas`, CON-18), na ordem do arquivo. Lista vazia se o case
 * não tem nenhuma: aí o bloco "Crítica" não aparece.
 */
export async function criticasDoCase(slug: string): Promise<CriticaItem[]> {
  const entradas = await getCollection('criticas', ({ data }) => data.case === slug);
  return entradas.flatMap((e) => e.data.itens);
}
