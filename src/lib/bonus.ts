/**
 * Tipos de faixa bônus (CON-16). "long copy" e "roteiro autoral" já existem no esquema para as
 * próximas prensagens; hoje nenhuma faixa usa.
 */
export const BONUS_KINDS = ['títulos', 'spot', 'roteiro', 'linhas', 'long copy', 'roteiro autoral'] as const;
export type BonusKind = (typeof BONUS_KINDS)[number];

/**
 * R16: o tipo só aparece no cabeçalho da faixa quando o crédito ainda não diz. "spot" some ao lado
 * de "spot de rádio", "títulos" ao lado de "exercício de títulos". Compara a palavra inteira, sem
 * caixa: "roteiro" não casa com "roteirista".
 */
export function tipoNoCabecalho(kind: BonusKind, credits: string): BonusKind | null {
  const palavra = new RegExp(`(^|[^\\p{L}])${kind}($|[^\\p{L}])`, 'iu');
  return palavra.test(credits) ? null : kind;
}

/**
 * O estado da bônus é o fim do crédito: tudo depois do último " · spec" ("spec, não veiculado").
 * A ficha mostra o estado no selo e o resto do crédito embaixo. O texto é o mesmo, em dois lugares:
 * `${credito} · ${estado}` devolve o crédito inteiro. Sem " · spec", nada se separa.
 */
export function separarEstado(credits: string): { credito: string; estado: string | null } {
  const i = credits.lastIndexOf(' · spec');
  return i < 0 ? { credito: credits, estado: null } : { credito: credits.slice(0, i), estado: credits.slice(i + 3) };
}
