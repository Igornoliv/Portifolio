// Partes puras do Worker de /media/, separadas para os testes unitários.

/** Um trecho de bytes já resolvido contra o tamanho do arquivo: do início ao fim, inclusive. */
export interface Trecho {
  inicio: number;
  fim: number;
}

/**
 * Lê o cabeçalho Range (RFC 9110, só "bytes" e um trecho só).
 * - `null`: sem Range utilizável; a resposta é o arquivo inteiro (200). Vale para unidade que não seja
 *   bytes, sintaxe que não dá para ler e pedido de vários trechos (o Safari pede um por vez).
 * - `'fora'`: o trecho não cabe no arquivo (416).
 * - `Trecho`: responder 206 com esses bytes.
 */
export function lerTrecho(range: string | null, tamanho: number): Trecho | 'fora' | null {
  if (!range) return null;
  const m = /^\s*bytes\s*=\s*(\d*)\s*-\s*(\d*)\s*$/i.exec(range);
  if (!m) return null;
  const [, a, b] = m;
  if (a === '' && b === '') return null;
  if (a === '') {
    // Sufixo: os últimos N bytes.
    const n = Number(b);
    if (n === 0 || tamanho === 0) return 'fora';
    return { inicio: Math.max(0, tamanho - n), fim: tamanho - 1 };
  }
  const inicio = Number(a);
  const fim = b === '' ? tamanho - 1 : Math.min(Number(b), tamanho - 1);
  if (!Number.isSafeInteger(inicio) || inicio >= tamanho || (b !== '' && Number(b) < inicio)) return 'fora';
  return { inicio, fim };
}

/** Regras do `_headers` (formato da Cloudflare): caminho sem recuo, cabeçalhos recuados embaixo. */
export interface Regra {
  padrao: RegExp;
  cabecalhos: [string, string][];
}

export function lerHeaders(texto: string): Regra[] {
  const regras: Regra[] = [];
  for (const linha of texto.split(/\r?\n/)) {
    if (!linha.trim() || linha.trim().startsWith('#')) continue;
    if (!/^\s/.test(linha)) {
      const fonte = linha.trim().replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
      regras.push({ padrao: new RegExp(`^${fonte}$`), cabecalhos: [] });
      continue;
    }
    const i = linha.indexOf(':');
    const atual = regras.at(-1);
    if (i > 0 && atual) atual.cabecalhos.push([linha.slice(0, i).trim(), linha.slice(i + 1).trim()]);
  }
  return regras;
}

/** Aplica, na ordem do arquivo, as regras cujo caminho casa com `caminho`. */
export function aplicarHeaders(regras: Regra[], caminho: string, h: Headers): void {
  for (const r of regras) if (r.padrao.test(caminho)) for (const [nome, valor] of r.cabecalhos) h.set(nome, valor);
}
