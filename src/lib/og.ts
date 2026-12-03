import { linhaPublica, nomePublico, type Track } from './cases';
import { seloDoPremio, tamanhoDoNome, type TamanhoNome } from './capa';
import { TRACO_D, TRACO_VIEWBOX } from './traco';

/**
 * Imagem de compartilhamento (1200×630): os dados e o desenho, sem pixel. Quem transforma em PNG é
 * src/pages/og/[slug].png.ts (satori + resvg). Fica separado para o teste ler a árvore: o OG diz o
 * mesmo nome da capa, da barra e do h1 (AC-07), traz a linha e o rótulo curto, e o nome sai em 900.
 *
 * O desenho é um só para todo cartão (CAP-02, OG-01 a OG-05, R20): a capa-single no quadrado do
 * meio (630×630, de x 285 a 915) e um painel de cada lado. Tudo que importa mora na capa: app que
 * corta a prévia em quadrado mostra a capa inteira, com o rótulo ("Projeto de curso, não
 * veiculado"); o cartão circula sozinho e não pode passar por campanha real.
 * Nunca foto: rosto sobre rosa num retângulo é o que mais lembra a capa do disco.
 * O satori só entende flexbox e posição absoluta, sem container query: aqui tudo é px.
 */

// Mesmos tokens do site (global.css, TC-05; OG-05: a tinta é #18110F).
export const OG = {
  largura: 1200,
  altura: 630,
  /** A capa: o quadrado do meio. */
  capa: 630,
  /** Cada painel lateral: (1200 - 630) / 2. */
  painel: 285,
  papel: '#E9B3C2',
  tinta: '#18110F',
  tintaSuave: '#4A383E',
  papelFundo: '#DE9DB2',
  adesivo: '#F04A3A',
} as const;

/** Respiro da capa e largura útil do texto dentro dela. */
const CAPA_PAD = 44;
const CAPA_UTIL = OG.capa - 2 * CAPA_PAD;
const PAINEL_PAD = 36;

export interface CartaoDaCapa {
  lado: 'A' | 'B';
  code: string;
  nome: string;
  /** Pode vir vazia. */
  linha: string;
  /** "marca · ano · rótulo curto", como no pé da capa. */
  pe: string;
  /** As partes do pé, para o desenho: "marca · ano" numa linha, o rótulo curto na outra. */
  marcaEAno: string;
  rotuloCurto: string;
  /** Selo curto do prêmio ("Ouro"); sem prêmio, sem adesivo. */
  premio?: string;
  tamanho: TamanhoNome;
}

export function cartaoDaCapa({ entry, code }: Track): CartaoDaCapa {
  const c = entry.data;
  const nome = nomePublico(entry);
  return {
    lado: c.side,
    code,
    nome,
    linha: linhaPublica(entry),
    pe: [c.brand, String(c.year), c.rotuloCurto].filter(Boolean).join(' · '),
    marcaEAno: `${c.brand} · ${c.year}`,
    rotuloCurto: c.rotuloCurto ?? '',
    premio: seloDoPremio(c.recognition),
    tamanho: tamanhoDoNome(nome),
  };
}

/** Uma linha do título da capa. `sublinhada` desenha o traço como <path> (SVG). */
export interface LinhaDoTitulo {
  texto: string;
  sublinhada?: boolean;
}

/** Quem assina o cartão: o nome e o papel de site.ts. */
export interface Assinatura {
  nome: string;
  papel: string;
}

/**
 * O cartão pronto para desenhar.
 * tema A: capa em papel entre painéis de tinta. tema B: o negativo (capa em tinta, painéis em
 * papel). tema papel: tudo rosa, capa com filete (home, Sobre, Todas as faixas, Contato).
 */
export interface Cartao {
  tema: 'A' | 'B' | 'papel';
  /** Painel da esquerda: o código da faixa (ou o ✳) em cima, uma frase curta embaixo. */
  esquerda: { grande?: string; texto: string };
  capa: {
    /** IGOR✳ no topo (só a home). */
    logo?: boolean;
    /** Rótulo pequeno do topo ("Créditos"). */
    rotulo?: string;
    /** Adesivo do prêmio ("Ouro"). */
    adesivo?: string;
    titulo: LinhaDoTitulo[];
    /** Corpo do título, em px. */
    corpo: number;
    linha?: string;
    /** Uma ou duas linhas do pé. */
    pe: string[];
  };
  /** Painel da direita: quem assina e onde fica. Igual em todo cartão. */
  direita: { nome: string; papel: string; endereco: string };
}

/**
 * Largura aproximada de um texto em caixa-alta na Archivo 900, em em. Serve para a palavra mais
 * longa do nome caber inteira numa linha da capa (o satori não quebra palavra nem encolhe letra).
 * Valores conferidos no cartão pronto ("PETFISHING" mede 6,6 em; aqui dá 6,7) e um pouco por
 * cima: melhor sobrar do que estourar.
 */
export function larguraEm(texto: string): number {
  let em = 0;
  for (const ch of texto.toUpperCase()) {
    if (ch === ' ') em += 0.24;
    else if ('MW'.includes(ch)) em += 0.95;
    else if ('IJ1'.includes(ch)) em += 0.42;
    else if (".,;:!'’-·".includes(ch)) em += 0.34;
    else em += 0.74;
  }
  return em;
}

/** Corpo do título: o teto do tamanho, ou menos, até a maior palavra (ou linha) caber na capa. */
export function corpoDoTitulo(linhas: readonly string[], teto: number, inteiras = false): number {
  const pedacos = inteiras ? linhas : linhas.flatMap((l) => l.split(/\s+/));
  const maior = Math.max(...pedacos.map(larguraEm));
  return Math.min(teto, Math.floor(CAPA_UTIL / maior));
}

/** Quebra uma frase em linhas de título, sem passar de `maxEm` por linha (a palavra nunca parte). */
export function emLinhas(texto: string, maxEm = 7): LinhaDoTitulo[] {
  const linhas: string[] = [];
  for (const palavra of texto.split(/\s+/).filter(Boolean)) {
    const ultima = linhas[linhas.length - 1];
    if (ultima !== undefined && larguraEm(`${ultima} ${palavra}`) <= maxEm) linhas[linhas.length - 1] = `${ultima} ${palavra}`;
    else linhas.push(palavra);
  }
  return linhas.map((l) => ({ texto: l }));
}

/** Três tamanhos de nome, como no card (src/lib/capa.ts): grande, médio e pequeno. */
const NOME_PX: Record<TamanhoNome, number> = { g: 92, m: 78, p: 64 };

const assina = (quem: Assinatura) => ({
  nome: quem.nome,
  papel: quem.papel.toLowerCase(),
  endereco: 'igornoliv.com',
});

/** OG-02: o cartão de uma faixa é a capa-single dela. */
export function cartaoDaFaixa(c: CartaoDaCapa, quem: Assinatura, tiraDaCapa: string): Cartao {
  const corpo = corpoDoTitulo([c.nome], NOME_PX[c.tamanho]);
  return {
    tema: c.lado,
    esquerda: { grande: c.code, texto: `${tiraDaCapa}.` },
    capa: {
      adesivo: c.premio,
      // O nome quebra aqui, em linhas inteiras, e não no satori (que parte "GAI-CO." (a 1ª versão da GEICO) no hífen).
      titulo: emLinhas(c.nome, CAPA_UTIL / corpo),
      corpo,
      linha: c.linha || undefined,
      pe: [c.marcaEAno, c.rotuloCurto].filter(Boolean),
    },
    direita: assina(quem),
  };
}

/** OG-01: a home. Rosa, IGOR✳ e a chamada, com a última linha sublinhada em <path>. */
export function cartaoDaHome(d: {
  /** A chamada da capa, linha a linha; a última vem sublinhada, como na home. */
  chamada: readonly string[];
  /** "12 faixas", contado da coleção. */
  faixas: string;
  quem: Assinatura;
}): Cartao {
  const titulo: LinhaDoTitulo[] = d.chamada.map((texto, i) =>
    i === d.chamada.length - 1 ? { texto, sublinhada: true } : { texto },
  );
  return {
    tema: 'papel',
    esquerda: { texto: d.faixas },
    capa: { logo: true, titulo, corpo: corpoDoTitulo(titulo.map((l) => l.texto), 64, true), pe: [] },
    direita: assina(d.quem),
  };
}

/** Sobre (OG-03), Todas as faixas e Contato: a mesma capa, com o que a página diz. */
export function cartaoDaPagina(d: {
  esquerda: string;
  rotulo?: string;
  titulo: LinhaDoTitulo[];
  linha?: string;
  pe: string;
  quem: Assinatura;
}): Cartao {
  return {
    tema: 'papel',
    esquerda: { texto: d.esquerda },
    capa: {
      rotulo: d.rotulo,
      titulo: d.titulo,
      corpo: corpoDoTitulo(d.titulo.map((l) => l.texto), 124, true),
      linha: d.linha,
      pe: [d.pe],
    },
    direita: assina(d.quem),
  };
}

// ------------------------------------------------------------------------------------------------
// O desenho: uma árvore de nós no formato que o satori aceita ({ type, props }).
// ------------------------------------------------------------------------------------------------

export interface No {
  type: string;
  props: { style?: Record<string, unknown>; children?: unknown; src?: string; width?: number; height?: number };
}

const svg = (corpo: string, viewBox: string, atributos = '') =>
  'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"${atributos}>${corpo}</svg>`);

/** O ✳ desenhado (nunca o caractere: o glifo muda de aparelho para aparelho). */
const marca = (cor: string) =>
  svg(
    `<g stroke="${cor}" stroke-width="3.2"><line x1="12" y1="1.5" x2="12" y2="22.5"/><line x1="1.5" y1="12" x2="22.5" y2="12"/>` +
      '<line x1="4.6" y1="4.6" x2="19.4" y2="19.4"/><line x1="19.4" y1="4.6" x2="4.6" y2="19.4"/></g>',
    '0 0 24 24',
  );

/** O mesmo traço de caneta do site (lib/traco.ts, EXP-02): o sublinhado, à mão. */
const TRACO = {
  sublinhado: { d: TRACO_D, viewBox: TRACO_VIEWBOX },
} as const;
const traco = (qual: keyof typeof TRACO, cor: string) =>
  svg(
    `<path d="${TRACO[qual].d}" fill="none" stroke="${cor}" stroke-width="5" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`,
    TRACO[qual].viewBox,
    ' preserveAspectRatio="none"',
  );

const div = (style: Record<string, unknown>, children?: unknown): No => ({
  type: 'div',
  props: { style: { display: 'flex', ...style }, children },
});
const img = (src: string, width: number, height: number, style: Record<string, unknown> = {}): No => ({
  type: 'img',
  props: { src, width, height, style },
});

const FAMILIA = 'Archivo';
/** Rótulo: Archivo 600 em caixa-alta, como no site (sem Courier no OG: o narrador não aparece aqui). */
const rotulo = (px: number) => ({
  fontFamily: FAMILIA,
  fontWeight: 600,
  fontSize: px,
  lineHeight: 1.25,
  textTransform: 'uppercase',
  letterSpacing: 1.2,
});

function linhaDoTitulo(l: LinhaDoTitulo, corpo: number, cor: string, suave: string): No {
  const largura = Math.ceil(larguraEm(l.texto) * corpo);
  const filhos: No[] = [div({ color: cor, whiteSpace: 'nowrap' }, l.texto)];
  // O traço vai por cima do texto, na largura da frase, como <path>: nada de text-decoration.
  if (l.sublinhada) {
    filhos.push(img(traco('sublinhado', cor), Math.ceil(largura * 1.04), Math.round(corpo * 0.2), { position: 'absolute', left: -4, top: Math.round(corpo * 0.96) }));
  }
  return div({ position: 'relative', marginBottom: l.sublinhada ? Math.round(corpo * 0.16) : 0 }, filhos);
}

/** A árvore do cartão. Só flexbox e posição absoluta. */
export function arvoreDoCartao(c: Cartao): No {
  const negativo = c.tema === 'B';
  const capaFundo = negativo ? OG.tinta : OG.papel;
  const capaCor = negativo ? OG.papel : OG.tinta;
  const capaSuave = negativo ? OG.papelFundo : OG.tintaSuave;
  // Nas faixas os painéis são o contrário da capa; no tema papel, tudo rosa e a capa leva filete.
  const painelFundo = c.tema === 'A' ? OG.tinta : OG.papel;
  const painelCor = c.tema === 'A' ? OG.papel : OG.tinta;
  const painelSuave = c.tema === 'A' ? OG.papelFundo : OG.tintaSuave;
  const painel = {
    boxSizing: 'border-box',
    width: OG.painel,
    height: OG.altura,
    padding: PAINEL_PAD,
    flexDirection: 'column',
    justifyContent: 'space-between',
    background: painelFundo,
    color: painelCor,
  };

  const esquerda = div({ ...painel }, [
    c.esquerda.grande
      ? div({ fontFamily: FAMILIA, fontWeight: 900, fontSize: 132, lineHeight: 0.9, letterSpacing: -4 }, c.esquerda.grande)
      : c.capa.logo
        ? // Na home o IGOR da capa já traz o ✳: o painel fica sem ele (dois por cartão, nunca três).
          div({ width: 64, height: 64 })
        : img(marca(painelCor), 64, 64),
    // A maior palavra cabe na largura do painel: o corpo desce de 40 px se precisar.
    div(
      {
        fontFamily: FAMILIA,
        fontWeight: 900,
        fontSize: Math.min(40, Math.floor((OG.painel - 2 * PAINEL_PAD) / Math.max(...c.esquerda.texto.split(/\s+/).map(larguraEm)))),
        lineHeight: 1.05,
        letterSpacing: -0.5,
        textTransform: 'uppercase',
      },
      c.esquerda.texto,
    ),
  ]);

  const topo: No[] = [];
  if (c.capa.logo) {
    topo.push(
      div({ alignItems: 'center', marginBottom: 18 }, [
        div({ fontFamily: FAMILIA, fontWeight: 900, fontSize: 128, lineHeight: 0.9, letterSpacing: -3 }, 'IGOR'),
        img(marca(capaCor), 92, 92, { marginLeft: 14 }),
      ]),
    );
  }
  if (c.capa.rotulo) topo.push(div({ ...rotulo(24), marginBottom: 20 }, c.capa.rotulo));
  if (c.capa.adesivo) {
    topo.push(div({ marginBottom: 22 }, [div({ ...rotulo(22), padding: '9px 14px', background: OG.adesivo, color: OG.tinta }, c.capa.adesivo)]));
  }

  const titulo = div(
    {
      flexDirection: 'column',
      fontFamily: FAMILIA,
      fontWeight: 900,
      fontSize: c.capa.corpo,
      lineHeight: 1.02,
      letterSpacing: -1,
      textTransform: 'uppercase',
    },
    c.capa.titulo.map((l) => linhaDoTitulo(l, c.capa.corpo, capaCor, capaSuave)),
  );

  const capa = div(
    {
      boxSizing: 'border-box',
      width: OG.capa,
      height: OG.altura,
      padding: CAPA_PAD,
      flexDirection: 'column',
      justifyContent: 'space-between',
      background: capaFundo,
      color: capaCor,
      ...(c.tema === 'papel' ? { borderLeft: `4px solid ${OG.tinta}`, borderRight: `4px solid ${OG.tinta}` } : {}),
    },
    [
      div({ flexDirection: 'column' }, [
        ...topo,
        titulo,
        ...(c.capa.linha ? [div({ marginTop: 18, fontFamily: FAMILIA, fontWeight: 500, fontSize: 30, lineHeight: 1.22 }, c.capa.linha)] : []),
      ]),
      div({ justifyContent: 'space-between', alignItems: 'flex-end', borderTop: `4px solid ${capaCor}`, paddingTop: 16, color: capaSuave }, [
        div(
          { flexDirection: 'column', fontFamily: FAMILIA, fontWeight: 600, fontSize: 24, lineHeight: 1.3 },
          c.capa.pe.map((l) => div({}, l)),
        ),
        img(marca(capaSuave), 36, 36),
      ]),
    ],
  );

  const direita = div({ ...painel }, [
    c.esquerda.grande ? img(marca(painelCor), 64, 64) : div({ ...rotulo(22), color: painelSuave }, 'Portfólio'),
    div({ flexDirection: 'column' }, [
      div({ fontFamily: FAMILIA, fontWeight: 900, fontSize: 30, lineHeight: 1.1 }, c.direita.nome),
      div({ fontFamily: FAMILIA, fontWeight: 600, fontSize: 24, lineHeight: 1.3 }, c.direita.papel),
      div({ ...rotulo(18), marginTop: 14, color: painelSuave }, c.direita.endereco),
    ]),
  ]);

  return div({ width: OG.largura, height: OG.altura, background: painelFundo }, [esquerda, capa, direita]);
}

/** Todos os textos de uma árvore, na ordem em que aparecem (para os testes). */
export function textosDaArvore(no: unknown): string[] {
  if (typeof no === 'string') return [no];
  if (Array.isArray(no)) return no.flatMap(textosDaArvore);
  if (no && typeof no === 'object' && 'props' in no) return textosDaArvore((no as No).props.children);
  return [];
}

/** Todos os nós de uma árvore (para os testes). */
export function nosDaArvore(no: unknown): No[] {
  if (Array.isArray(no)) return no.flatMap(nosDaArvore);
  if (no && typeof no === 'object' && 'props' in no) return [no as No, ...nosDaArvore((no as No).props.children)];
  return [];
}
