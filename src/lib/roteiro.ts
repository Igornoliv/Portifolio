/**
 * Roteiro em formato de roteiro (CASE-08). Por enquanto só as faixas bônus têm texto assim (o spot
 * e o filme com diálogo): cada linha "QUEM: fala" vira fala, o resto é locução ou assinatura.
 * O texto do roteiro é do Igor: fica fora da trava de vocabulário (VOC-01).
 */
const FALA = /^([A-ZÀ-Ý][A-ZÀ-Ý0-9 ]{1,24}):\s+(.+)$/u;

export function ehFala(linha: string): boolean {
  return FALA.test(linha);
}

export function partesDaFala(linha: string): { quem: string | null; texto: string } {
  const m = linha.match(FALA);
  return m ? { quem: m[1]!, texto: m[2]! } : { quem: null, texto: linha };
}
