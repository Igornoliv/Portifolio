/**
 * Trava de vocabulário (VOC-01, plano §3.8): o disco é a única metáfora. Nada de teatro, cinema,
 * show, era, atos ou laboratório no texto de interface (menu, botões, rótulos, títulos de seção,
 * falas, aba e OG). Exceções: o bordão da capa ("gênio"), o 404 e o texto de roteiro. O texto dos
 * cases e das bônus é do Igor e fica fora.
 */
export const PROIBIDAS = [
  'teatro', 'cinema', 'show', 'era', 'ato', 'atos', 'cena', 'cenas', 'rubrica', 'figurino', 'intérprete',
  'programa', 'corta', 'bis', 'turnê', 'setlist', 'gênio', 'cérebro', 'cientista', 'laboratório',
] as const;

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const LISTA = new Set(PROIBIDAS.map(norm));

/** As palavras proibidas que aparecem no texto, na ordem, sem acento e em minúscula. */
/** Nome de campanha em que "era" é verbo: vale no site todo (Igor, 02/12/2026). */
const LIVRES = /\bera so o que faltava\b/g;

export function palavrasProibidas(texto: string): string[] {
  return norm(texto)
    .replace(LIVRES, '')
    .split(' ')
    .filter((p) => LISTA.has(p));
}

/** Achata um objeto de copy em pares [caminho, texto]. Funções são chamadas com (7, 12). */
export function textosDe(valor: unknown, caminho = ''): [string, string][] {
  if (typeof valor === 'string') return valor ? [[caminho, valor]] : [];
  if (typeof valor === 'function') return textosDe((valor as (...a: number[]) => unknown)(7, 12), caminho);
  if (Array.isArray(valor)) return valor.flatMap((v, i) => textosDe(v, `${caminho}[${i}]`));
  if (valor && typeof valor === 'object') {
    return Object.entries(valor).flatMap(([k, v]) => textosDe(v, caminho ? `${caminho}.${k}` : k));
  }
  return [];
}
