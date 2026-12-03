/**
 * EXP-05 · Prensa (Bloco 2): a peça do case no muro da home e na capa de Todas as faixas. Funções
 * puras, sem Astro (tests/unit/prensa.test.ts). O enquadramento é só corte em CSS: nenhum arquivo
 * original muda e nada é ampliado.
 */
// O 320 volta (era o menor do MuroFaixa): a peça do Lado B com mouse tem ~154 px de CSS a 1440 e
// pegava o arquivo de 480 em tela 1x.
export const LARGURAS_PECA = [320, 480, 720, 1080, 1440] as const;
/** A maior versão sem zoom: 358 px de CSS em tela 3x pedem 1074; 430 px pedem 1194. */
export const MAIOR_PECA = 1440;

export type EnquadramentoEntrada = 'inteira' | { foco?: string; zoom?: number };
export interface Enquadramento {
  foco: string;
  zoom: number;
  inteira: boolean;
}
export function enquadramento(e?: EnquadramentoEntrada): Enquadramento {
  if (e === 'inteira') return { foco: '50% 50%', zoom: 1, inteira: true };
  return { foco: e?.foco ?? '50% 50%', zoom: e?.zoom ?? 1, inteira: false };
}

/** Zoom máximo sem ampliar: a maior versão (1440 × zoom) cabe no original. */
export const zoomMaximo = (original: number) => original / MAIOR_PECA;

/** Larguras servidas: as de sempre, multiplicadas pelo zoom; nunca acima do original. */
export function largurasDaPeca(original: number, zoom = 1): number[] {
  if (zoom > 1 && zoom > zoomMaximo(original) + 1e-9) {
    throw new Error(`zoom ${zoom} amplia o original de ${original} px (máximo ${zoomMaximo(original).toFixed(2)})`);
  }
  const pedidas = LARGURAS_PECA.map((w) => Math.round(w * zoom));
  const cabem = pedidas.filter((w) => w <= original);
  return cabem.length === pedidas.length ? cabem : [...cabem, original];
}

export type ContextoPeca = 'muro-A' | 'muro-B' | 'parede';
/**
 * Largura da peça em CSS, por contexto (§1.6 da spec do Bloco 2). Com mouse, o muro usa a mesma
 * conta do muro.css (clamp(9.5rem, 24cqi, 20rem), com a faixa de 100vw − 6rem no Lado A e a célula
 * de 50vw − 5rem no B). Na parede, desconta a borda e o padding da capa. Um navegador que não entenda
 * clamp() em `sizes` pula para a regra seguinte, que pede mais pixels: nunca menos.
 */
const LARGURA: Record<ContextoPeca, [string, string][]> = {
  'muro-A': [
    ['(hover: hover) and (min-width: 48rem)', 'clamp(9.5rem, 24vw - 1.44rem, 20rem)'],
    ['(min-width: 48rem)', '50vw - 3.75rem'],
    ['', '100vw - 2rem'],
  ],
  'muro-B': [
    ['(hover: hover) and (min-width: 48rem)', 'clamp(9.5rem, 12vw - 1.2rem, 20rem)'],
    ['(min-width: 48rem)', '50vw - 5rem'],
    ['', '100vw - 4rem'],
  ],
  parede: [
    ['(min-width: 64rem)', '33.33vw - 5.5rem'],
    ['(min-width: 48rem)', '50vw - 5.75rem'],
    ['(min-width: 40rem)', '50vw - 3.75rem'],
    ['', '100vw - 4rem'],
  ],
};
export function sizesDaPeca(c: ContextoPeca, zoom = 1): string {
  return LARGURA[c]
    .map(([mq, w]) => {
      const pronto = !w.includes(' ') || /^(min|max|clamp)\(/.test(w); // já é um valor só
      const valor = zoom === 1 ? (pronto ? w : `calc(${w})`) : `calc(${pronto ? w : `(${w})`} * ${zoom})`;
      return mq ? `${mq} ${valor}` : valor;
    })
    .join(', ');
}
