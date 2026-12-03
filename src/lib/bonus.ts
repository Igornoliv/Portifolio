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
