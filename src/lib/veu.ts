/**
 * Bloco 3 · "A câmera fica" (The Seat Issue). O contorno do assento da peça 14, medido no original
 * (2880 × 1620: caixa x 1003 a 1876, y 233 a 1296), em unidades: 0 a 100 na largura, 0 a 121,8 na
 * altura. Metade esquerda, de cima para baixo; a direita é o espelho. Função pura (sem Astro): o
 * Peca.astro desenha o véu com ela e o teste confere a geometria.
 */
export const TAMPA_ESQ: readonly (readonly [number, number])[] = [
  [50, 0], [27.1, 5.4], [19.9, 10], [15.1, 14.6], [11.7, 19.1], [9, 23.7], [6.9, 28.3], [4.9, 32.9],
  [3.4, 37.5], [2.2, 42], [1.3, 46.6], [0.5, 51.2], [0.1, 55.8], [0, 60.4], [0, 64.9], [0.2, 69.5],
  [0.6, 74.1], [1.3, 78.7], [2.1, 83.3], [3, 87.9], [4, 92.5], [5.3, 97], [6.5, 101.6], [7.8, 106.2],
  [9.7, 110.8], [11.9, 115.4], [15, 119.9], [19.1, 121.8],
];
export const TAMPA_ALTURA = 121.8;
/** O véu fecha em volta deste ponto: o meio da largura, a 35% da altura do contorno (o assento). */
const ORIGEM_Y = 0.35;
/** Folga do furo aberto além do mínimo que já cobre o quadro inteiro. */
const FOLGA = 0.5;

/** Onde o furo fica na peça, em % da peça: canto de cima à esquerda da caixa do contorno e a largura. */
export interface Veu {
  x: number;
  y: number;
  largura: number;
}

/** O contorno inteiro (55 pontos): a metade esquerda e, de baixo para cima, o espelho dela. */
export function contornoTampa(): [number, number][] {
  const esq = TAMPA_ESQ.map(([x, y]): [number, number] => [x, y]);
  return [...esq, ...esq.slice(1).reverse().map(([x, y]): [number, number] => [100 - x, y])];
}

/** Ponto dentro do polígono (par ou ímpar). */
export function dentro(pts: readonly (readonly [number, number])[], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]!;
    const [xj, yj] = pts[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/**
 * O véu de uma peça de w × h px: `d` (o quadro inteiro menos o furo, para fill-rule evenodd, no
 * viewBox 0 0 w h), `origem` (transform-origin, em %) e `escala` (de quanto o furo parte: a menor,
 * em passos de 0,25, com que os quatro cantos do quadro caem dentro do furo, mais a folga).
 */
export function veuDe(
  v: Veu,
  w: number,
  h: number,
): { d: string; origem: string; escala: number; pontos: [number, number][] } {
  const u = ((v.largura / 100) * w) / 100;
  const x0 = (v.x / 100) * w;
  const y0 = (v.y / 100) * h;
  const pontos = contornoTampa().map(([x, y]) => [x0 + x * u, y0 + y * u] as [number, number]);
  const ox = x0 + 50 * u;
  const oy = y0 + ORIGEM_Y * TAMPA_ALTURA * u;
  const cantos = [
    [0, 0],
    [w, 0],
    [0, h],
    [w, h],
  ] as const;
  let minima = 0;
  for (let k = 1.5; k <= 8; k += 0.25) {
    if (cantos.every(([cx, cy]) => dentro(pontos, ox + (cx - ox) / k, oy + (cy - oy) / k))) {
      minima = k;
      break;
    }
  }
  if (!minima) throw new Error(`véu: o furo (${v.x}%, ${v.y}%, ${v.largura}%) não chega a cobrir o quadro`);
  const r = Math.round;
  const d = `M0 0H${w}V${h}H0Z M${pontos.map(([x, y]) => `${r(x)} ${r(y)}`).join('L')}Z`;
  return {
    d,
    origem: `${((ox / w) * 100).toFixed(2)}% ${((oy / h) * 100).toFixed(2)}%`,
    escala: minima + FOLGA,
    pontos,
  };
}
