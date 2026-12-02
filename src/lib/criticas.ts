/**
 * Crítica (CON-18): as frases que alguém disse sobre um case. Moram na coleção `criticas`
 * (src/content/criticas/, um arquivo por case), não mais no `juryQuotes` do case.
 *
 * Regras (plano CON-18 e D07):
 * - até 15 palavras por frase;
 * - `autor` é opcional: do júri do Bluehook ninguém sabe quem disse cada frase, então a atribuição
 *   é o contexto ("Júri do Bluehook #46");
 * - frase de conversa privada só entra com `autorizada: true`. Sem isso o build falha.
 *
 * Arquivo puro (sem astro:content): o esquema (src/content.config.ts) e os testes usam as mesmas
 * funções. Quem lê a coleção é `criticasDoCase`, em src/lib/cases.ts.
 */
export const FONTES_CRITICA = ['júri', 'pública', 'privada'] as const;
export type FonteCritica = (typeof FONTES_CRITICA)[number];

export const CRITICA_MAX_PALAVRAS = 15;

export interface CriticaItem {
  /** A frase, sem as aspas de fora (o componente põe). Aspas de dentro, simples. */
  texto: string;
  /** Quem disse. Opcional. */
  autor?: string;
  /** Cargo ou papel de quem disse. Só aparece junto do autor. */
  papel?: string;
  /** Onde foi dito: "Júri do Bluehook #46". É a atribuição quando não há autor. */
  contexto: string;
  fonte: FonteCritica;
  /** Só importa com fonte privada: a pessoa autorizou por escrito. */
  autorizada?: boolean;
}

const palavras = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** Problemas de uma crítica; lista vazia = pode publicar. */
export function conferirCritica(c: CriticaItem): string[] {
  const erros: string[] = [];
  const n = palavras(c.texto);
  if (n > CRITICA_MAX_PALAVRAS) {
    erros.push(`Crítica com ${n} palavras (no máximo ${CRITICA_MAX_PALAVRAS}): "${c.texto}"`);
  }
  if (c.fonte === 'privada' && c.autorizada !== true) {
    erros.push(`Crítica de fonte privada sem autorização escrita (autorizada: true): "${c.texto}"`);
  }
  if (c.papel && !c.autor) erros.push(`Crítica com papel e sem autor: "${c.texto}"`);
  return erros;
}

/** A linha de atribuição: "Fulana, diretora de criação · Júri do Bluehook #46" ou só o contexto. */
export function atribuicao(c: Pick<CriticaItem, 'autor' | 'papel' | 'contexto'>): string {
  if (!c.autor) return c.contexto;
  return `${c.papel ? `${c.autor}, ${c.papel}` : c.autor} · ${c.contexto}`;
}
