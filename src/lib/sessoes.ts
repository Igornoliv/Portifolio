/**
 * Sessões de estúdio (CON-19): o trabalho de mercado, uma sessão por casa. Funções puras; o
 * esquema (src/content.config.ts) usa a mesma trava.
 *
 * Regras (D10, D11): sem autorização da casa, a sessão sai só com período, função e categoria
 * ("agência · telecom e bebida"). Nome de marca só com `marcasAutorizadas: true`. Amostra só com
 * `confirmado: true` e produzida dentro do período. Nunca logo, embed ou número de alcance.
 */
export interface Amostra {
  titulo: string;
  url: string;
  confirmado: boolean;
  /** Ano em que a peça foi produzida (a publicação pode ser depois). */
  produzidoEm: number;
}

export interface Sessao {
  inicio: number;
  fim: number;
  /** A função que as provas mostram, sem rótulo de cargo (D10). */
  funcao: string;
  /** O tipo de casa ("agência"), nunca o nome. */
  casa?: string | undefined;
  categorias: readonly string[];
  /** Nota curta, no tom dele. Rascunho até o Igor reescrever. */
  nota?: string | undefined;
  marcas: readonly string[];
  marcasAutorizadas: boolean;
  amostras: readonly Amostra[];
  order: number;
}

const lista = (itens: readonly string[]) =>
  itens.length <= 1 ? itens.join('') : `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`;

/** "2025" ou "2022 a 2025". */
export function periodoDaSessao(s: Pick<Sessao, 'inicio' | 'fim'>): string {
  return s.inicio === s.fim ? String(s.inicio) : `${s.inicio} a ${s.fim}`;
}

/** "Copy e roteiro · agência · tecnologia e embalagem". Com autorização, as marcas no fim. */
export function linhaDaSessao(s: Sessao): string {
  const partes = [s.funcao];
  if (s.casa) partes.push(s.casa);
  if (s.categorias.length) partes.push(lista(s.categorias));
  if (s.marcasAutorizadas && s.marcas.length) partes.push(lista(s.marcas));
  return partes.join(' · ');
}

/** Só as amostras que podem ir ao ar. */
export function amostrasPublicaveis(s: Sessao): Amostra[] {
  return s.amostras.filter((a) => a.confirmado && a.produzidoEm >= s.inicio && a.produzidoEm <= s.fim);
}

/** Problemas que derrubam o build. Vazio = tudo certo. */
export function conferirSessao(s: Sessao): string[] {
  const erros: string[] = [];
  if (s.fim < s.inicio) erros.push(`sessão ${s.order}: fim (${s.fim}) antes do início (${s.inicio})`);
  if (s.marcasAutorizadas && s.marcas.length === 0) erros.push(`sessão ${s.order}: marcasAutorizadas sem marca nenhuma`);
  s.amostras.forEach((a, i) => {
    if (a.confirmado && (a.produzidoEm < s.inicio || a.produzidoEm > s.fim)) {
      erros.push(`sessão ${s.order}: amostras[${i}] produzida em ${a.produzidoEm}, fora do período ${periodoDaSessao(s)}`);
    }
  });
  return erros;
}

/** "5 sessões · 2021 a 2026": a contagem do bloco, calculada. Vazio sem sessão. */
export function resumoDasSessoes(sessoes: readonly Pick<Sessao, 'inicio' | 'fim'>[]): string {
  if (sessoes.length === 0) return '';
  const inicio = Math.min(...sessoes.map((s) => s.inicio));
  const fim = Math.max(...sessoes.map((s) => s.fim));
  return `${sessoes.length} ${sessoes.length === 1 ? 'sessão' : 'sessões'} · ${periodoDaSessao({ inicio, fim })}`;
}
