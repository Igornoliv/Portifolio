/**
 * Tipos de faixa bônus (CON-16). "long copy" e "roteiro autoral" já existem no esquema para as
 * próximas prensagens; hoje nenhuma faixa usa.
 */
export const BONUS_KINDS = ['títulos', 'spot', 'roteiro', 'linhas', 'long copy', 'roteiro autoral'] as const;
export type BonusKind = (typeof BONUS_KINDS)[number];
