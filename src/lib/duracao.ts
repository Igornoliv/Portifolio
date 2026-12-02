/**
 * Tempo de leitura de uma faixa (BASE-08): um número só, calculado no build, sempre com
 * "de leitura" ("2 min de leitura"). "1:00" sozinho, para quem é de criação, é filme de 60 segundos.
 * Função pura, sem Astro.
 *
 * Conta o texto que a página do case mostra para ler: o fio (título e corpo de cada bloco), a
 * cinta, as linhas que ficaram, as legendas e os takes publicados. Rótulos, créditos e alt ficam
 * fora. A constante é a de leitura corrida em tela; o plano pede calibrar cronometrando 2 ou 3
 * pessoas, e isso ainda não foi feito.
 */

export const PALAVRAS_POR_MINUTO = 200;

export interface TextoDoCase {
  story: readonly { heading: string; titulo?: string; body: string }[];
  cinta?: { problema: string; ideia: string; resultado?: string | undefined; papel: string };
  lines?: readonly string[];
  coverCaption?: string;
  gallery: readonly { caption?: string }[];
  takes?: { itens: readonly { texto: string; nota?: string }[]; ficou: string; criterio?: string; publicar?: boolean };
}

const conta = (texto?: string) => (texto ?? '').split(/\s+/).filter(Boolean).length;

/** Palavras que a página do case mostra para ler. */
export function palavrasDoCase(d: TextoDoCase): number {
  const takes =
    d.takes && d.takes.publicar !== false
      ? [...d.takes.itens.flatMap((t) => [t.texto, t.nota]), d.takes.ficou, d.takes.criterio]
      : [];
  return [
    ...d.story.flatMap((s) => [s.titulo, s.body]),
    ...(d.cinta ? [d.cinta.problema, d.cinta.ideia, d.cinta.resultado, d.cinta.papel] : []),
    ...(d.lines ?? []),
    d.coverCaption,
    ...d.gallery.map((g) => g.caption),
    ...takes,
  ].reduce((soma, t) => soma + conta(t), 0);
}

/** Arredonda para o minuto mais próximo; nunca menos de 1. */
export function minutosDeLeitura(palavras: number): number {
  return Math.max(1, Math.round(palavras / PALAVRAS_POR_MINUTO));
}

export interface Duracao {
  minutos: number;
  /** O que aparece: "2 min de leitura". */
  texto: string;
  /** Para leitor de tela: "2 minutos de leitura". */
  leitor: string;
}

export function duracaoDeLeitura(d: TextoDoCase): Duracao {
  const minutos = minutosDeLeitura(palavrasDoCase(d));
  return {
    minutos,
    texto: `${minutos} min de leitura`,
    leitor: `${minutos} ${minutos === 1 ? 'minuto' : 'minutos'} de leitura`,
  };
}
