/**
 * O único contador do site (HOM-14), no colofão do rodapé: "1ª prensagem · 12 faixas". Calculado
 * da coleção, nunca escrito à mão. Os takes riscados só entram a partir de 10 (decisão da onda
 * final): com 3, o número diminui a ideia em vez de provar volume.
 */
export const TAKES_MINIMO_NO_COLOFAO = 10;

interface ComTakes {
  takes?: { itens: readonly unknown[]; publicar?: boolean | undefined; ilustrativo?: boolean | undefined } | undefined;
}

/** Takes riscados que estão no ar: só dos blocos publicados (`publicar: false` e `ilustrativo: true` ficam fora). */
export function takesRiscados(casos: readonly ComTakes[]): number {
  return casos.reduce((s, c) => s + (c.takes && c.takes.publicar !== false && !c.takes.ilustrativo ? c.takes.itens.length : 0), 0);
}

export function contagemDaPrensagem(n: { prensagem: number; faixas: number; takes: number }): string {
  const partes = [`${n.prensagem}ª prensagem`, `${n.faixas} ${n.faixas === 1 ? 'faixa' : 'faixas'}`];
  if (n.takes >= TAKES_MINIMO_NO_COLOFAO) partes.push(`${n.takes} takes riscados`);
  return partes.join(' · ');
}
