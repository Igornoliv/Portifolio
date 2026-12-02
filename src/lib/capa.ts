/**
 * Capa-single (CAP-01, plano §4.10): a capa tipográfica de cada faixa, no card da home e de Todas
 * as faixas e na base do OG. Funções puras, sem Astro: o esquema (src/content.config.ts) usa a
 * mesma conferência, para o build cair com a mensagem certa.
 *
 * Os limites contam caracteres (pontos de código), não bytes: "ç" vale 1.
 */

/** Nome da faixa: de 1 a 5 palavras e até 28 caracteres (D04). */
export const NOME_MAX = 28;
export const NOME_MAX_PALAVRAS = 5;
/** Linha da faixa: até 70 caracteres, até 2 linhas na capa. */
export const LINHA_MAX = 70;
/** Rótulo curto do pé da capa ("Projeto de curso, não veiculado"). */
export const ROTULO_CURTO_MAX = 36;
/** Categoria ("Casa", "Fast-food"): uma ou duas palavras. */
export const CATEGORIA_MAX = 16;

const tamanho = (s: string) => [...s].length;

/** Tamanho do nome na capa: grande até 10 caracteres, médio até 18, pequeno até 28. */
export type TamanhoNome = 'g' | 'm' | 'p';
export function tamanhoDoNome(nome: string): TamanhoNome {
  const n = tamanho(nome.trim());
  return n <= 10 ? 'g' : n <= 18 ? 'm' : 'p';
}

export interface CamposDaCapa {
  nome: string;
  /** Pode vir vazia (faixa sem linha confirmada). */
  linha: string;
  rotuloCurto?: string;
  categoria?: string;
}

/** Problemas da capa de um case publicado. Vazio = tudo certo. */
export function conferirCapa(c: CamposDaCapa): string[] {
  const erros: string[] = [];
  const nome = c.nome.trim();
  const palavras = nome.split(/\s+/).filter(Boolean).length;
  if (nome === '' || tamanho(nome) > NOME_MAX || palavras > NOME_MAX_PALAVRAS) {
    erros.push(`nome "${nome}": de 1 a ${NOME_MAX_PALAVRAS} palavras e até ${NOME_MAX} caracteres (tem ${palavras} e ${tamanho(nome)})`);
  }
  if (tamanho(c.linha) > LINHA_MAX) erros.push(`linha com ${tamanho(c.linha)} caracteres; o máximo é ${LINHA_MAX}`);
  const rotulo = c.rotuloCurto?.trim() ?? '';
  if (rotulo === '' || tamanho(rotulo) > ROTULO_CURTO_MAX) {
    erros.push(`rotuloCurto: obrigatório em case publicado, até ${ROTULO_CURTO_MAX} caracteres`);
  }
  const categoria = c.categoria?.trim() ?? '';
  if (categoria === '' || tamanho(categoria) > CATEGORIA_MAX) {
    erros.push(`categoria: obrigatória em case publicado, até ${CATEGORIA_MAX} caracteres`);
  }
  return erros;
}

/** Selo curto do prêmio: a parte antes de " · " ("Ouro · Bluehook…" vira "Ouro"). */
export function seloDoPremio(recognition?: string): string | undefined {
  return recognition?.split(' · ')[0];
}

/** Nome completo do link da capa: código, nome, marca, rótulo, prêmio (se houver) e leitura. */
export function nomeAcessivelDaCapa(c: {
  code: string;
  nome: string;
  marca: string;
  rotuloCurto: string;
  premio?: string;
  leitura: string;
}): string {
  return [c.code, c.nome, c.marca, c.rotuloCurto, c.premio, c.leitura].filter(Boolean).join(' · ');
}
