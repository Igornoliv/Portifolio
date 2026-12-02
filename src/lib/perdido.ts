/**
 * 404-02: o endereço digitado aparece como um take riscado. Sempre texto puro (quem escreve na
 * página é o `textContent`, em src/scripts/take-perdido.ts) e curto, para caber em 320 px.
 */
export const ENDERECO_MAX = 60;

export function enderecoPerdido(pathname: string): string {
  let texto = pathname;
  try {
    texto = decodeURIComponent(pathname);
  } catch {
    // Código de escape quebrado: mostra como veio.
  }
  const letras = [...texto];
  return letras.length > ENDERECO_MAX ? `${letras.slice(0, ENDERECO_MAX - 1).join('')}…` : texto;
}
