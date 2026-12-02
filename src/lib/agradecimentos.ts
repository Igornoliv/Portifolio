/**
 * Agradecimentos do Sobre (SOB-06): os nomes saem dos créditos dos cases publicados, nunca
 * digitados à mão. Só entra quem já está creditado num case (nome público, com papel declarado).
 * Funções puras.
 */
const AUTOR = 'Igor Oliveira';
/** Créditos que não são pessoa: curso, escola, cliente, hackathon, briefing, fonte. */
const NAO_E_PESSOA = /^(curso|escola|cliente|hackathon|briefing|fonte)\b/i;
/** Créditos de quem deu a aula, o desafio ou a mentoria. */
const AULA = /\b(aula|desafio|projeto final|mentoria)\b/i;
/** Nome de pessoa: duas ou mais palavras, começando em maiúscula, sem número nem pontuação de frase. */
const PESSOA = /^\p{Lu}[\p{L}.'’-]*(?:\s+(?:d[aeo]s?|\p{Lu}[\p{L}.'’-]*))+$/u;

export interface Credito {
  role: string;
  name: string;
}

function nomes(texto: string): string[] {
  // "Aula 10 de Redação (PR Stunt) · Fernando Christo": o nome é o último pedaço.
  const pedaco = texto.split(' · ').at(-1)!;
  return pedaco
    .split(/,\s*|\s+e\s+/)
    .map((n) => n.trim())
    .filter((n) => PESSOA.test(n) && n !== AUTOR);
}

/** `com`: quem fez junto. `aulas`: quem deu aula, desafio ou mentoria. Sem repetir, na ordem dos cases. */
export function agradecimentos(casos: readonly (readonly Credito[])[]): { com: string[]; aulas: string[] } {
  const com = new Set<string>();
  const aulas = new Set<string>();
  for (const creditos of casos) {
    for (const c of creditos) {
      if (NAO_E_PESSOA.test(c.role.trim())) continue;
      const alvo = AULA.test(c.role) ? aulas : com;
      for (const n of nomes(c.name)) alvo.add(n);
    }
  }
  for (const n of aulas) com.delete(n);
  return { com: [...com], aulas: [...aulas] };
}

/** "A, B e C". */
export function emLista(itens: readonly string[]): string {
  return itens.length <= 1 ? itens.join('') : `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`;
}
