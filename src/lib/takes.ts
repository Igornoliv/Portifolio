/**
 * Os takes: trava de honestidade e autoria (TAK-03) e a fórmula de crédito do fim do bloco
 * (D17, opção a). Funções puras, sem Astro: o esquema (src/content.config.ts) usa a mesma trava.
 *
 * Regras: ordem real, nada inventado, salvo o bloco marcado `ilustrativo: true`, que sai com o
 * rótulo [ILUSTRATIVO] à vista, sem fórmula de crédito e fora da contagem do colofão. Take da dupla só vai ao ar com o OK escrito dela (`ok: true`)
 * e sai marcado como "take da dupla". Nota com até 6 palavras, critério com até 20.
 */

export const NOTA_MAX_PALAVRAS = 6;
export const CRITERIO_MAX_PALAVRAS = 20;
export const AUTORIAS = ['igor', 'dupla'] as const;
export type Autoria = (typeof AUTORIAS)[number];

export interface TakeItem {
  texto: string;
  nota?: string;
  /** Sem o campo, o take é do Igor. */
  autoria?: Autoria;
  /** OK escrito da dupla para publicar um take dela. */
  ok?: boolean;
}

export interface TakesParaConferir {
  itens: readonly TakeItem[];
  ficou: string;
  criterio?: string;
  publicar?: boolean;
}

const palavras = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** Problemas dos takes que derrubam o build. Vazio = tudo certo. */
export function conferirTakes(t: TakesParaConferir): string[] {
  const erros: string[] = [];
  t.itens.forEach((item, i) => {
    // Bloco segurado (publicar: false) não vai ao ar: a autoria ainda está em aberto por inteiro.
    if (t.publicar !== false && item.autoria === 'dupla' && item.ok !== true) {
      erros.push(`takes.itens[${i}]: take da dupla sem o OK escrito (ok: true)`);
    }
    if (item.nota !== undefined && palavras(item.nota) > NOTA_MAX_PALAVRAS) {
      erros.push(`takes.itens[${i}]: nota com ${palavras(item.nota)} palavras; o máximo é ${NOTA_MAX_PALAVRAS}`);
    }
  });
  if (t.criterio !== undefined && palavras(t.criterio) > CRITERIO_MAX_PALAVRAS) {
    erros.push(`takes.criterio com ${palavras(t.criterio)} palavras; o máximo é ${CRITERIO_MAX_PALAVRAS}`);
  }
  return erros;
}

const AUTOR = 'Igor Oliveira';

export interface Formula {
  /** "Escrita, cortada e defendida por Igor Oliveira." */
  formula: string;
  /** "Direção de arte: Estela Alves.", montada dos créditos; null se o case não tem esse crédito. */
  arte: string | null;
}

/**
 * A fórmula só aparece onde a redação é só dele: existe um crédito de redação com o nome dele
 * sozinho, nenhum outro crédito de redação, e nenhum take da dupla na lista. Senão, null.
 */
export function formulaDeCredito(
  credits: readonly { role: string; name: string }[],
  takes: { itens: readonly TakeItem[]; ilustrativo?: boolean | undefined },
): Formula | null {
  if (takes.ilustrativo) return null;
  const redacao = credits.filter((c) => /^redação\b/i.test(c.role));
  if (redacao.length !== 1 || redacao[0]!.name.trim() !== AUTOR) return null;
  if (takes.itens.some((t) => t.autoria === 'dupla')) return null;
  const arte = credits.find((c) => /^direção de arte$/i.test(c.role.trim()));
  return {
    formula: `Escrita, cortada e defendida por ${AUTOR}.`,
    arte: arte ? `Direção de arte: ${arte.name}.` : null,
  };
}
