/**
 * Cabeçalho do case no encarte (spec-layout-movimento §1 e §7.3). Funções puras, sem Astro.
 *
 * `capaNaPrimeiraTela` decide se a peça principal (o LCP) leva `fetchpriority="high"`: só quando
 * o topo dela fica dentro da primeira tela, acima da barra das faixas, em 390×844 **e** em
 * 1440×900 (CASE-05). O build não mede a página, então a conta estima a altura do cabeçalho pelo
 * tamanho dos textos, sempre para mais (é melhor perder a prioridade do que pô-la numa imagem
 * que não aparece na carga). As constantes saem do CSS do encarte (src/styles/encarte.css) e do
 * Header.astro; se a tipografia do cabeçalho mudar, elas mudam junto.
 */

/** O que o cabeçalho mostra antes da peça principal. */
export interface TextosDaCabeca {
  title: string;
  tagline: string;
  /** As linhas da ficha: "papel · marca · ano", o rótulo e, se houver, o reconhecimento. */
  ficha: readonly string[];
  /** Com cinta, no desktop a coluna do texto perde 24rem + 3rem. */
  temCinta: boolean;
  /** "A ideia" da cinta: no celular com altura (45rem para cima) ela sobe para antes da peça principal (R6). */
  ideia?: string | undefined;
}

interface Tela {
  largura: number;
  altura: number;
  /** Largura da coluna do texto. */
  coluna: number;
  /** Header do site (py + 44 px do logo) + padding de cima do cabeçalho do case. */
  topo: number;
  /** No celular de 45rem de altura para cima, a linha "A ideia" entra antes da peça (R6); em tela baixa e no desktop ela fica na cinta. */
  ideiaNoTexto: boolean;
  /** Tamanho da tagline e da ficha nessa tela. */
  linha: number;
  ficha: number;
}

const REM = 16;
const BARRA = 56;

/** Linhas que um texto ocupa numa coluna, com folga de quebra de palavra. */
function linhas(texto: string, coluna: number, fonte: number, avanco: number): number {
  const porLinha = Math.max(1, Math.floor(coluna / (fonte * avanco)));
  const palavras = texto.split(/\s+/).filter(Boolean);
  let n = 1;
  let atual = 0;
  for (const p of palavras) {
    const tam = p.length + (atual > 0 ? 1 : 0);
    if (atual + tam > porLinha && atual > 0) {
      n++;
      atual = p.length;
    } else atual += tam;
  }
  return n;
}

/** Altura estimada do cabeçalho até o topo da peça principal, em px. */
export function alturaAteACapa(t: TextosDaCabeca, tela: Tela): number {
  // h1: clamp(2.25rem, 11.5cqi, 7.5rem), entrelinha 0.9; Archivo Black em caixa-alta avança ~0.86em.
  const h1 = Math.min(7.5 * REM, Math.max(2.25 * REM, 0.115 * tela.coluna));
  const alturaH1 = linhas(t.title.toUpperCase(), tela.coluna, h1, 0.86) * h1 * 0.9;
  // Tagline em negrito (~0.56em por caractere), entrelinha 1.3, até 34ch.
  const colLinha = Math.min(tela.coluna, 34 * tela.linha * 0.56);
  const alturaLinha = linhas(t.tagline, colLinha, tela.linha, 0.56) * tela.linha * 1.3;
  // Ficha: cada parte começa numa linha; ~0.52em por caractere, entrelinha 1.5, até 60ch.
  const colFicha = Math.min(tela.coluna, 60 * tela.ficha * 0.52);
  const alturaFicha = t.ficha.reduce((s, f) => s + linhas(f, colFicha, tela.ficha, 0.52), 0) * tela.ficha * 1.5;
  // "A ideia" (só no celular): rótulo micro na mesma linha da frase (conta como 8 letras a mais), 17 px, entrelinha 1.4, mais 1rem de respiro.
  const alturaIdeia =
    t.ideia && tela.ideiaNoTexto ? linhas(`A IDEIA ${t.ideia}`, tela.coluna, 1.0625 * REM, 0.52) * 1.0625 * REM * 1.4 + REM : 0;
  const micro = 0.75 * REM * 1.3;
  // Espaços: h1 (.75rem), tagline (1.25rem), ficha (1rem) e o row-gap até a peça (2rem).
  const espacos = (0.75 + 1.25 + 1 + 2) * REM;
  return tela.topo + micro + alturaH1 + alturaLinha + alturaFicha + alturaIdeia + espacos;
}

/** As duas telas de referência da spec (§7.3). */
export function telasDeReferencia(temCinta: boolean): Tela[] {
  return [
    // 390×844: main com px-4; header do site 76 px (py-4 + 44) + pt-8 do cabeçalho.
    { largura: 390, altura: 844, coluna: 390 - 2 * REM, topo: 76 + 2 * REM, ideiaNoTexto: true, linha: 1.25 * REM, ficha: 0.9375 * REM },
    // 1440×900: main com px-12; header 92 px (py-6 + 44) + pt-14; com cinta, a coluna perde 27rem.
    {
      largura: 1440,
      altura: 900,
      coluna: 1440 - 6 * REM - (temCinta ? 27 * REM : 0),
      topo: 92 + 3.5 * REM,
      ideiaNoTexto: false,
      linha: 1.5 * REM,
      ficha: REM,
    },
  ];
}

/** O topo da peça principal fica acima da barra nas duas telas de referência? */
export function capaNaPrimeiraTela(t: TextosDaCabeca): boolean {
  return telasDeReferencia(t.temCinta).every((tela) => alturaAteACapa(t, tela) < tela.altura - BARRA);
}

/** A linha de ficha (CASE-01): "papel · marca · ano", depois o rótulo e o reconhecimento. */
export function linhasDaFicha(c: {
  role: string;
  brand: string;
  year: number;
  label: string;
  recognition?: string;
}): string[] {
  return [`${c.role} · ${c.brand} · ${c.year}`, c.label, ...(c.recognition ? [c.recognition] : [])];
}
