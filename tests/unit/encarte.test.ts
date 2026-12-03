import { getCollection, type CollectionEntry } from 'astro:content';
import { describe, expect, it } from 'vitest';
import { encarte as copy } from '../../src/content/site';
import { criticasDoCase } from '../../src/lib/cases';
import {
  PALCO,
  TETO_PALCO,
  conferirCase,
  contaPalavras,
  equilibra,
  formato,
  largurasDe,
  montarEncarte,
  nomeCurto,
  pecasNoPalco,
  pesoDe,
  rotuloPeca,
  sizesDe,
  type Encarte,
  type EntradaEncarte,
  type FioEntrada,
  type PecaEntrada,
} from '../../src/lib/encarte';

// ------------------------------------------------------------------------------------------------
// Peças sintéticas
// ------------------------------------------------------------------------------------------------

type Extra = Partial<Omit<PecaEntrada, 'src'>>;
const peca = (w: number, h: number) => (extra: Extra = {}): PecaEntrada => ({
  src: { width: w, height: h },
  alt: `Peça de teste ${w}x${h}`,
  ...extra,
});
/** 16:9 (grande por padrão). */
const H = peca(1600, 900);
/** 3:2. */
const W = peca(1500, 1000);
/** 4:5. */
const V = peca(800, 1000);
/** 1:1. */
const Q = peca(1000, 1000);
/** 9:16. */
const S = peca(900, 1600);
/** 2:1 (larga). */
const L = peca(2000, 1000);
/** Vídeo em loop, 4:5. */
const VID = (extra: Extra = {}) =>
  V({ video: { mp4: '/media/teste/loop.mp4', webm: '/media/teste/loop.webm' }, ...extra });

const fio = (n: number): FioEntrada[] =>
  Array.from({ length: n }, (_, i) => ({ heading: `Bloco ${i}`, body: `Texto do bloco ${i}.` }));

function caso(
  gallery: PecaEntrada[],
  opts: { n?: number; lines?: string[]; takes?: EntradaEncarte['takes']; slug?: string } = {},
): EntradaEncarte {
  return {
    slug: opts.slug ?? 'teste',
    story: fio(opts.n ?? 1),
    cover: { width: 1600, height: 900 },
    coverAlt: 'Capa de teste',
    gallery,
    lines: opts.lines ?? ['Uma linha que ficou.'],
    takes: opts.takes,
  };
}

/** Grupos explícitos: cada lista é um bloco do fio. */
const porGrupos = (...grupos: PecaEntrada[][]) =>
  caso(
    grupos.flatMap((g, b) => g.map((p) => ({ ...p, bloco: b }))),
    { n: grupos.length },
  );

/** Sequência de módulos, com o celular da fileira ("fileira/pilha"). */
const tipos = (e: Encarte) => e.modulos.map((m) => (m.tipo === 'fileira' ? `fileira/${m.celular}` : m.tipo));
const palcoDe = (e: Encarte) => e.modulos.flatMap((m) => m.pecas);
const tipoDoGrupo = (...g: PecaEntrada[]) => tipos(montarEncarte(caso(g)));

// ------------------------------------------------------------------------------------------------

describe('formato', () => {
  it('bordas: 1,9 · 1,25 · 0,9 · 0,62', () => {
    expect(formato(190, 100)).toBe('larga');
    expect(formato(189, 100)).toBe('horizontal');
    expect(formato(125, 100)).toBe('horizontal');
    expect(formato(124, 100)).toBe('quadrada');
    expect(formato(90, 100)).toBe('quadrada');
    expect(formato(89, 100)).toBe('vertical');
    expect(formato(62, 100)).toBe('vertical');
    expect(formato(61, 100)).toBe('story');
  });

  it('as proporções de referência', () => {
    expect([formato(21, 9), formato(2, 1)]).toEqual(['larga', 'larga']);
    expect([formato(16, 9), formato(3, 2), formato(4, 3)]).toEqual(['horizontal', 'horizontal', 'horizontal']);
    expect([formato(1, 1), formato(4, 5), formato(9, 16)]).toEqual(['quadrada', 'vertical', 'story']);
  });

  it('peso padrão: larga e horizontal são grandes; abre vale grande; detalhe só marcado', () => {
    expect(pesoDe(undefined, 'larga')).toBe('grande');
    expect(pesoDe(undefined, 'horizontal')).toBe('grande');
    expect(pesoDe(undefined, 'quadrada')).toBe('media');
    expect(pesoDe(undefined, 'vertical')).toBe('media');
    expect(pesoDe(undefined, 'story')).toBe('media');
    expect(pesoDe('abre', 'vertical')).toBe('grande');
    expect(pesoDe('detalhe', 'horizontal')).toBe('detalhe');
  });
});

describe('palco e parede', () => {
  it('8 peças (capa + 7): nenhuma na parede', () => {
    const e = montarEncarte(caso([H(), V(), H(), V(), H(), Q(), S()], { n: 3 }));
    expect(e.parede).toEqual([]);
    expect(palcoDe(e)).toHaveLength(7);
    expect(e.total).toBe(8);
  });

  it('12 peças: 4 na parede, primeiro os detalhes e depois as médias, do fim para o começo', () => {
    const gallery = [
      H(), // 0 grande
      V(), // 1 media
      H({ peso: 'detalhe' }), // 2
      V(), // 3 media
      H(), // 4 grande
      Q(), // 5 media
      H({ peso: 'detalhe' }), // 6
      V(), // 7 media
      H(), // 8 grande
      S(), // 9 media
      H(), // 10 grande
    ];
    const e = montarEncarte(caso(gallery, { n: 5 }));
    // Saem 6 e 2 (detalhe), depois 9 e 7 (as últimas médias). A parede guarda a ordem original.
    expect(e.parede.map((p) => p.origem)).toEqual([2, 6, 7, 9]);
    expect(palcoDe(e)).toHaveLength(PALCO - 1);
    // Uma a mais (13 peças): a próxima a sair é a última média que sobrou (5).
    const e13 = montarEncarte(caso([...gallery, H()], { n: 5 }));
    expect(e13.parede.map((p) => p.origem)).toEqual([2, 5, 6, 7, 9]);
    // Só grandes sobrando: sai a última grande.
    const grandes = montarEncarte(caso(Array.from({ length: 9 }, () => H()), { n: 3 }));
    expect(grandes.parede.map((p) => p.origem)).toEqual([7, 8]);
  });

  it('vídeo e layout explícito nunca vão para a parede', () => {
    const gallery = [
      H(), H(), H(), H(), // 0-3: as únicas que podem sair
      VID(), VID(), VID(), // 4-6
      V({ layout: 'solo' }), Q({ layout: 'meia' }), S({ layout: 'fileira' }), S({ layout: 'fileira' }), // 7-10
    ];
    const e = montarEncarte(caso(gallery, { n: 5 }));
    expect(e.parede.map((p) => p.origem)).toEqual([0, 1, 2, 3]);
    expect(e.parede.every((p) => !p.video && !p.layout)).toBe(true);
  });

  it('sem nada que possa sair, o palco passa de 8 até o teto de 10', () => {
    const fixas = Array.from({ length: 9 }, () => VID());
    const e = montarEncarte(caso(fixas, { n: 3 }));
    expect(1 + palcoDe(e).length).toBe(TETO_PALCO);
    expect(e.parede).toEqual([]);
  });

  it('11 no palco com layout explícito: erro', () => {
    const gallery = Array.from({ length: 10 }, () => H({ layout: 'solo' }));
    expect(pecasNoPalco(gallery)).toBe(11);
    expect(() => montarEncarte(caso(gallery, { slug: 'cheio', n: 3 }))).toThrow('cheio: 11 peças no palco; o teto é 10');
  });

  it('layout parede vai direto para a parede, mesmo com o palco folgado', () => {
    const e = montarEncarte(caso([H(), V({ layout: 'parede' }), H(), Q({ layout: 'parede' })], { n: 2 }));
    expect(e.parede.map((p) => p.origem)).toEqual([1, 3]);
    expect(palcoDe(e).map((p) => p.origem)).toEqual([0, 2]);
  });
});

describe('bloco de cada peça', () => {
  it('automático: a peça k de m vai para o bloco floor(k · n / m)', () => {
    const e = montarEncarte(caso([H(), V(), H(), V(), H(), Q(), S()], { n: 5 }));
    const blocos = palcoDe(e).sort((a, b) => a.origem - b.origem).map((p) => p.bloco);
    expect(blocos).toEqual([0, 0, 1, 2, 2, 3, 4]);
  });

  it('herdado: sem bloco, a peça herda o da anterior (a primeira herda 0)', () => {
    const e = montarEncarte(caso([V(), H({ bloco: 2 }), V(), Q({ bloco: 1 }), S()], { n: 3 }));
    const blocos = palcoDe(e).sort((a, b) => a.origem - b.origem).map((p) => p.bloco);
    expect(blocos).toEqual([0, 2, 2, 1, 1]);
  });

  it('vindo dos textos (depois_do_bloco): cada peça entra depois do seu bloco', () => {
    // Padrão do lispoa.json: 0, 1, 2, 2, 3, 3, 3 (o -1 é a cover).
    const e = montarEncarte(
      caso(
        [H({ bloco: 0 }), V({ bloco: 1 }), H({ bloco: 2 }), V({ bloco: 2 }), H({ bloco: 3 }), V({ bloco: 3 }), V({ bloco: 3 })],
        { n: 5 },
      ),
    );
    for (const m of e.modulos) for (const p of m.pecas) expect(p.bloco).toBe(m.bloco);
    expect(e.modulos.map((m) => m.bloco)).toEqual([...e.modulos.map((m) => m.bloco)].sort());
    expect(tipos(e)).toEqual(['meia', 'meia', 'texto', 'dupla', 'texto', 'sangrada', 'fileira/trilho', 'texto']);
  });

  it('bloco que não existe no fio: erro claro', () => {
    expect(() => montarEncarte(caso([H({ bloco: 3 })], { slug: 'curto', n: 3 }))).toThrow(
      'curto: gallery[0]: bloco 3 não existe (o fio tem 3 blocos; o primeiro é o 0)',
    );
  });
});

describe('regras do grupo', () => {
  it('[H] e [V] viram meia; [L] vira texto + panorâmica; [] vira texto', () => {
    expect(tipoDoGrupo(H())).toEqual(['meia']);
    expect(tipoDoGrupo(V())).toEqual(['meia']);
    expect(tipoDoGrupo(L())).toEqual(['texto', 'panoramica']);
    expect(tipoDoGrupo()).toEqual(['texto']);
  });

  it('[H,V] vira texto + dupla, com a horizontal grande; a segunda vez no case vira fileira', () => {
    const e = montarEncarte(porGrupos([V(), H()], [H(), V()]));
    expect(tipos(e)).toEqual(['texto', 'dupla', 'texto', 'fileira/trilho']);
    const dupla = e.modulos[1]!;
    if (dupla.tipo !== 'dupla') throw new Error('esperava dupla');
    expect(dupla.grande.formato).toBe('horizontal');
    expect(dupla.pequena.formato).toBe('vertical');
    expect(dupla.pecas).toEqual([dupla.grande, dupla.pequena]);
  });

  it('dupla nunca com story; [H,H] vira fileira em pilha; [V,V,V] vira fileira em trilho', () => {
    expect(tipoDoGrupo(H(), S())).toEqual(['texto', 'fileira/trilho']);
    expect(tipoDoGrupo(H(), Q())).toEqual(['texto', 'dupla']);
    expect(tipoDoGrupo(H(), H())).toEqual(['texto', 'fileira/pilha']);
    expect(tipoDoGrupo(V(), V(), V())).toEqual(['texto', 'fileira/trilho']);
  });

  it('[Hg,V,V] vira sangrada + fileira; numa trinca, a 3ª sangrada já não cabe', () => {
    expect(tipoDoGrupo(H(), V(), V())).toEqual(['texto', 'sangrada', 'fileira/trilho']);
    expect(tipoDoGrupo(H(), V(), V(), Q())).toEqual(['texto', 'sangrada', 'fileira/trilho']);
    expect(tipoDoGrupo(H({ peso: 'media' }), V(), V())).toEqual(['texto', 'fileira/trilho']);
    const tres = montarEncarte(porGrupos([H(), V(), V()], [H(), V(), V()], []));
    expect(tipos(tres)).toEqual(['texto', 'sangrada', 'fileira/trilho', 'texto', 'sangrada', 'fileira/trilho', 'texto']);
    // Com o teto já cheio por duas sangradas pedidas, a trinca vira uma fileira só.
    const cheio = montarEncarte(
      porGrupos([H({ layout: 'sangrada' })], [H({ layout: 'sangrada' })], [H(), V(), V()]),
    );
    expect(tipos(cheio)).toEqual(['texto', 'sangrada', 'texto', 'sangrada', 'texto', 'fileira/trilho']);
  });

  it('a 3ª sangrada vira solo', () => {
    const e = montarEncarte(caso([H(), Q({ layout: 'solo' }), H(), Q({ layout: 'solo' }), H()]));
    expect(tipos(e)).toEqual(['texto', 'sangrada', 'solo', 'sangrada', 'solo', 'solo']);
    // Sangrada pedida conta no teto: com duas pedidas, nenhuma automática.
    const pedidas = montarEncarte(
      caso([H({ layout: 'sangrada' }), Q({ layout: 'solo' }), H({ layout: 'sangrada' }), Q({ layout: 'solo' }), H()]),
    );
    expect(tipos(pedidas)).toEqual(['texto', 'sangrada', 'solo', 'sangrada', 'solo', 'solo']);
  });

  it('sangrada ao lado de panorâmica vira solo (dos dois lados)', () => {
    expect(tipoDoGrupo(L(), H(), V(), V())).toEqual(['texto', 'panoramica', 'solo', 'fileira/trilho']);
    expect(tipoDoGrupo(Q({ layout: 'solo' }), H(), L())).toEqual(['texto', 'solo', 'solo', 'panoramica']);
  });

  it('sem fio, a sangrada logo depois da principal também cai para solo', () => {
    const e = montarEncarte(caso([H(), Q({ layout: 'solo' }), H()], { n: 0 }));
    expect(tipos(e)).toEqual(['solo', 'solo', 'sangrada']);
  });

  it('grupo de 7 vira fileiras 4+3; 5 vira 3+2 e a sangrada vale só no primeiro pedaço', () => {
    const sete = montarEncarte(caso(Array.from({ length: 7 }, () => V())));
    expect(tipos(sete)).toEqual(['texto', 'fileira/trilho', 'fileira/trilho']);
    expect(sete.modulos.slice(1).map((m) => m.pecas.length)).toEqual([4, 3]);
    const cinco = montarEncarte(caso([H(), V(), V(), H(), V()]));
    expect(tipos(cinco)).toEqual(['texto', 'sangrada', 'fileira/trilho', 'fileira/trilho']);
    expect(cinco.modulos.slice(1).map((m) => m.pecas.length)).toEqual([1, 2, 2]);
    expect(equilibra(5)).toEqual([3, 2]);
    expect(equilibra(6)).toEqual([3, 3]);
    expect(equilibra(7)).toEqual([4, 3]);
    expect(equilibra(9)).toEqual([3, 3, 3]);
  });

  it('vídeo largo nunca vira panorâmica: conta como horizontal', () => {
    const largo = L({ video: { mp4: '/media/t/a.mp4', webm: '/media/t/a.webm' } });
    expect(tipoDoGrupo(largo)).toEqual(['meia']);
    expect(tipoDoGrupo(largo, V(), V())).toEqual(['texto', 'sangrada', 'fileira/trilho']);
  });
});

describe('layout explícito', () => {
  it('meia pedida fica com o texto, mesmo com outras peças no grupo; a segunda vira solo', () => {
    expect(tipoDoGrupo(H(), V({ layout: 'meia' }), Q({ layout: 'meia' }))).toEqual(['meia', 'sangrada', 'solo']);
    const e = montarEncarte(caso([H(), V({ layout: 'meia' })]));
    expect(e.modulos[0]!.pecas[0]!.formato).toBe('vertical');
  });

  it('NL = 1 com layout contrário: o texto vai sozinho', () => {
    expect(tipoDoGrupo(V({ layout: 'solo' }))).toEqual(['texto', 'solo']);
    expect(tipoDoGrupo(H({ layout: 'sangrada' }), L())).toEqual(['texto', 'sangrada', 'panoramica']);
  });

  it('sangrada, solo e panorâmica pedidas são respeitadas', () => {
    expect(tipoDoGrupo(V({ layout: 'sangrada' }), H({ layout: 'solo' }))).toEqual(['texto', 'sangrada', 'solo']);
    // A horizontal pedida em panorâmica ainda conta no NL (não é larga): o texto vai sozinho.
    expect(tipoDoGrupo(H({ layout: 'panoramica' }), V())).toEqual(['texto', 'panoramica', 'solo']);
  });

  it('fileira pedida junta as vizinhas marcadas (até 4, equilibrada); sozinha vira solo', () => {
    const f = (x: (e?: Extra) => PecaEntrada) => x({ layout: 'fileira' });
    const cinco = montarEncarte(caso([f(H), f(H), f(V), f(V), f(Q), V()]));
    expect(tipos(cinco)).toEqual(['texto', 'fileira/trilho', 'fileira/trilho', 'solo']);
    expect(cinco.modulos.slice(1, 3).map((m) => m.pecas.length)).toEqual([3, 2]);
    expect(tipoDoGrupo(f(H), V(), V())).toEqual(['texto', 'solo', 'fileira/trilho']);
    expect(tipoDoGrupo(f(H), f(H))).toEqual(['texto', 'fileira/pilha']);
  });

  it('dupla pedida leva a seguinte (a mais horizontal é a grande); sem seguinte livre, vira solo', () => {
    const e = montarEncarte(caso([V({ layout: 'dupla' }), W(), H()]));
    expect(tipos(e)).toEqual(['texto', 'dupla', 'sangrada']);
    const dupla = e.modulos[1]!;
    if (dupla.tipo !== 'dupla') throw new Error('esperava dupla');
    expect([dupla.grande.origem, dupla.pequena.origem]).toEqual([1, 0]);
    expect(tipoDoGrupo(V({ layout: 'dupla' }), H({ layout: 'solo' }))).toEqual(['texto', 'solo', 'solo']);
    // A dupla pedida tira a automática do case inteiro.
    const duas = montarEncarte(porGrupos([H(), V()], [V({ layout: 'dupla' }), Q()]));
    expect(tipos(duas)).toEqual(['texto', 'fileira/trilho', 'texto', 'dupla']);
  });

  it('sem fio: um grupo só, sem texto, e a meia pedida vira solo', () => {
    const e = montarEncarte(caso([V({ layout: 'meia' }), V(), V()], { n: 0 }));
    expect(tipos(e)).toEqual(['solo', 'fileira/trilho']);
    expect(e.modulos.every((m) => m.bloco === 0)).toBe(true);
  });
});

describe('lado, banda, numeração e total', () => {
  it('meia e dupla alternam o lado ao longo do case, começando pela direita', () => {
    const e = montarEncarte(porGrupos([H()], [H(), V()], [V()], [L()], [Q()]));
    const lados = e.modulos.flatMap((m) => (m.tipo === 'meia' || m.tipo === 'dupla' ? [`${m.tipo}:${m.lado}`] : []));
    expect(lados).toEqual(['meia:dir', 'dupla:esq', 'meia:dir', 'meia:esq']);
  });

  it('a banda entra depois do bloco floor(n / 2)', () => {
    const banda = (n: number) => {
      const e = montarEncarte(caso(Array.from({ length: n }, () => H()), { n }));
      return [e.bandaDepoisDe, e.bandaIndice];
    };
    expect(banda(1)).toEqual([0, 1]);
    expect(banda(3)).toEqual([1, 2]);
    expect(banda(4)).toEqual([2, 3]);
    expect(banda(5)).toEqual([2, 3]);
    // Com módulos de mais de um tipo, o índice conta todos os módulos dos blocos até a banda.
    const misto = montarEncarte(porGrupos([L()], [H(), V(), V()], [H()]));
    expect(misto.bandaDepoisDe).toBe(1);
    expect(misto.bandaIndice).toBe(5);
  });

  it('sem linhas e sem takes não há banda; takes contam só com 3 ou mais', () => {
    const sem = montarEncarte(caso([H()], { lines: [] }));
    expect([sem.bandaDepoisDe, sem.bandaIndice, sem.temTakes]).toEqual([null, null, false]);
    const dois = { itens: [{ texto: 'Um.' }, { texto: 'Dois.' }], ficou: 'Um.' };
    expect(montarEncarte(caso([H()], { lines: [], takes: dois })).bandaDepoisDe).toBeNull();
    const tres = { ...dois, itens: [...dois.itens, { texto: 'Três.' }] };
    const comTakes = montarEncarte(caso([H()], { lines: [], takes: tres }));
    expect([comTakes.bandaDepoisDe, comTakes.temTakes]).toEqual([0, true]);
    // publicar: false (autoria pendente) segura o bloco, mesmo com 3 ou mais takes.
    const segurado = montarEncarte(caso([H()], { lines: [], takes: { ...tres, publicar: false } }));
    expect([segurado.bandaDepoisDe, segurado.temTakes]).toEqual([null, false]);
    const soLinhas = montarEncarte(caso([H()], { takes: { ...tres, publicar: false } }));
    expect([soLinhas.bandaDepoisDe, soLinhas.temTakes]).toEqual([0, false]);
  });

  it('numeração na ordem da página: principal, palco pelos módulos, parede; e o total', () => {
    // 7 no palco e 2 pedidas na parede: 10 peças.
    const gallery = [V(), H(), ...Array.from({ length: 5 }, () => H()), Q({ layout: 'parede' }), S({ layout: 'parede' })];
    const e = montarEncarte(porGrupos(gallery.slice(0, 2), gallery.slice(2, 5), gallery.slice(5)));
    expect(e.total).toBe(10);
    expect(e.principal.num).toBe(1);
    expect(e.principal.rotulo).toBe('01 / 10');
    const ordem = [e.principal, ...palcoDe(e), ...e.parede];
    expect(ordem.map((p) => p.num)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    // A dupla põe a horizontal (origem 1) antes da vertical (origem 0).
    expect(palcoDe(e).slice(0, 2).map((p) => p.origem)).toEqual([1, 0]);
    expect(e.parede.map((p) => p.rotulo)).toEqual(['09 / 10', '10 / 10']);
    expect(rotuloPeca(7, 12)).toBe('07 / 12');
  });

  it('selo padrão topo-esq; o vídeo sem tipo vira loop; a entrada não muda', () => {
    const gallery = Object.freeze([Object.freeze(H({ selo: 'pe-esq' })), Object.freeze(VID()), Object.freeze(H())]);
    const entrada = caso(gallery as PecaEntrada[], { n: 2 });
    const antes = JSON.stringify(entrada);
    const e = montarEncarte(entrada);
    expect(JSON.stringify(entrada)).toBe(antes);
    const [a, b, c] = palcoDe(e).sort((x, y) => x.origem - y.origem);
    expect([a!.selo, b!.selo, c!.selo, e.principal.selo]).toEqual(['pe-esq', 'topo-esq', 'topo-esq', 'topo-esq']);
    expect(b!.video).toEqual({ tipo: 'loop', mp4: '/media/teste/loop.mp4', webm: '/media/teste/loop.webm' });
    expect(a!.item).toBe(gallery[0]);
    expect(e.principal.item).toBeNull();
    // Sem coverSimulated, a principal não leva o selo "Simulado"; com ele, leva (codigo-1).
    expect(e.principal.simulated).toBe(false);
    expect(montarEncarte({ ...entrada, coverSimulated: true }).principal.simulated).toBe(true);
  });
});

describe('sizesDe e larguras', () => {
  const r169 = 16 / 9;
  it('strings exatas de cada módulo', () => {
    expect(sizesDe('principal', r169)).toBe('100vw');
    expect(sizesDe('sangrada', r169)).toBe('100vw');
    expect(sizesDe('meia', r169)).toBe('(min-width: 64rem) 60vw, 100vw');
    expect(sizesDe('meia', 0.8)).toBe('(min-width: 64rem) 35vw, 100vw');
    expect(sizesDe('solo', r169)).toBe('(min-width: 48rem) 91vw, 100vw');
    expect(sizesDe('solo', 0.8)).toBe('(min-width: 48rem) 41vw, 100vw');
    expect(sizesDe('fileira', 0.8, { soma: 0.8 + 0.5625, celular: 'trilho' })).toBe('(min-width: 48rem) 59vw, min(86vw, 307px)');
    expect(sizesDe('fileira', 0.5625, { soma: 0.8 + 0.5625, celular: 'trilho' })).toBe('(min-width: 48rem) 41vw, min(86vw, 216px)');
    expect(sizesDe('fileira', r169, { soma: 2 * r169, celular: 'pilha' })).toBe('(min-width: 48rem) 50vw, 100vw');
    // Bloco 3 · fileira em relógio de rua (Piraquê): desconta margem e gabinete; 2 × 2 no tablet.
    expect(sizesDe('fileira', 1200 / 1641, { soma: 4 * (1200 / 1641), celular: 'trilho', relogio: true })).toBe(
      '(min-width: 64rem) calc(25vw - 2rem), (min-width: 48rem) calc(50vw - 3rem), min(calc(86vw - 1rem), 265px)',
    );
    expect(sizesDe('dupla-grande', r169)).toBe('(min-width: 64rem) 60vw, 100vw');
    expect(sizesDe('dupla-pequena', 0.8)).toBe('(min-width: 64rem) 34vw, 72vw');
    expect(sizesDe('panoramica', 2)).toBe('(min-width: 48rem) 100vw, 704px');
    expect(sizesDe('panoramica', 21 / 9)).toBe('(min-width: 48rem) 100vw, 821px');
    expect(sizesDe('parede', r169)).toBe('(min-width: 48rem) 478px, 299px');
    expect(sizesDe('parede', 0.8)).toBe('(min-width: 48rem) 215px, 134px');
    // Bloco 3 · virada (Petfishing): a partir de 48rem, a regra do CSS (largura menos a margem do
    // <main>, ou r × 70 de altura de tela, o que for menor); no celular, de borda a borda.
    expect(sizesDe('virada', r169)).toBe('(min-width: 48rem) min(calc(100vw - 6rem), 124.4vh), 100vw');
    expect(() => sizesDe('fileira', 1)).toThrow();
  });

  it('larguras cortadas na fonte; 2000 só em principal, sangrada, panorâmica e virada', () => {
    expect(largurasDe('principal', 2400)).toEqual([480, 800, 1200, 1600, 2000]);
    expect(largurasDe('sangrada', 2400)).toEqual([480, 800, 1200, 1600, 2000]);
    expect(largurasDe('panoramica', 1920)).toEqual([480, 800, 1200, 1600]);
    expect(largurasDe('virada', 2400)).toEqual([480, 800, 1200, 1600, 2000]);
    expect(largurasDe('solo', 2400)).toEqual([480, 800, 1200, 1600]);
    expect(largurasDe('meia', 960)).toEqual([480, 800]);
    expect(largurasDe('fileira', 300)).toEqual([300]);
    expect(largurasDe('parede', 800)).toEqual([240, 360, 480, 720]);
    expect(largurasDe('parede', 400)).toEqual([240, 360]);
  });

  it('cada peça montada traz o sizes do seu papel', () => {
    const e = montarEncarte(porGrupos([H()], [H(), V(), S()], [L()], [W(), Q()]));
    expect(e.principal.sizes).toBe('100vw');
    for (const m of e.modulos) {
      if (m.tipo === 'fileira') {
        for (const p of m.pecas) {
          expect(p.sizes).toBe(sizesDe('fileira', p.r, { soma: m.soma, celular: m.celular, relogio: m.moldura === 'relogio' }));
        }
        expect(m.soma).toBeCloseTo(m.pecas.reduce((s, p) => s + p.r, 0));
      } else {
        for (const p of m.pecas) expect(p.sizes).toBe(sizesDe(p.papel, p.r));
      }
    }
    expect(palcoDe(e).map((p) => p.papel)).toEqual(['meia', 'sangrada', 'fileira', 'fileira', 'panoramica', 'dupla-grande', 'dupla-pequena']);
  });
});

describe('conferência do case (o superRefine do esquema)', () => {
  it('aceita os campos novos ausentes', () => {
    expect(conferirCase({ slug: 'x', story: [], gallery: [] })).toEqual([]);
  });

  it('acusa cada problema com o slug', () => {
    const erros = conferirCase({
      slug: 'ruim',
      story: [{}, {}],
      gallery: [
        { bloco: 2 },
        { layout: 'dupla' },
        { layout: 'dupla' },
        { video: {}, layout: 'parede' },
        { video: {}, layout: 'panoramica' },
        { video: {}, selo: 'pe-dir' },
        ...Array.from({ length: 10 }, () => ({})),
      ],
    });
    expect(erros).toEqual([
      'ruim: gallery[0]: bloco 2 não existe (o fio tem 2 blocos; o primeiro é o 0)',
      'ruim: gallery[3]: vídeo não entra em parede',
      'ruim: gallery[4]: vídeo não entra em panoramica',
      'ruim: gallery[5]: o selo de vídeo não vai em pe-dir (lá fica o Pausar)',
      'ruim: 2 peças com layout dupla; o máximo é 1 (ela já leva a seguinte)',
      'ruim: 17 peças (cover + gallery); o máximo é 16',
    ]);
  });

  it('16 peças passam; o palco fica em 8 e a parede leva as outras 8, na ordem', () => {
    const gallery = Array.from({ length: 15 }, (_, i) => (i % 3 === 0 ? H() : i % 3 === 1 ? V() : Q()));
    expect(conferirCase({ slug: 'cheio', story: fio(5), gallery })).toEqual([]);
    const e = montarEncarte(caso(gallery, { n: 5 }));
    expect(e.total).toBe(16);
    expect(1 + palcoDe(e).length).toBe(PALCO);
    expect(e.parede).toHaveLength(8);
    const origens = e.parede.map((p) => p.origem);
    expect(origens).toEqual([...origens].sort((a, b) => a - b));
    expect(e.parede.map((p) => p.num)).toEqual([9, 10, 11, 12, 13, 14, 15, 16]);
    // As médias (verticais e quadradas) saem antes das grandes.
    expect(e.parede.every((p) => p.peso === 'media')).toBe(true);
  });

  it('nome curto da parede e contagem de palavras', () => {
    expect(nomeCurto({ titulo: 'Ecobag', caption: 'Outra coisa.', alt: 'x' })).toBe('Ecobag');
    expect(nomeCurto({ caption: 'Camiseta, frente e costas: a peça que veste.', alt: 'x' })).toBe('Camiseta, frente e costas');
    expect(nomeCurto({ caption: 'Segundo detalhe. Recorte baixo.', alt: 'x' })).toBe('Segundo detalhe');
    expect(nomeCurto({ alt: 'Cartaz da campanha visto de perto, colado num muro de tijolos' })).toBe(
      'Cartaz da campanha visto de perto…',
    );
    expect(nomeCurto({ alt: 'Cartaz da campanha visto de perto, colado num muro' }).length).toBeLessThanOrEqual(40);
    expect(contaPalavras('  O problema   é   este.\nA ideia. ')).toBe(6);
  });
});

// ------------------------------------------------------------------------------------------------
// Coleção real
// ------------------------------------------------------------------------------------------------

type Caso = CollectionEntry<'cases'>;
const todos = await getCollection('cases');
const reais = todos.filter((c) => c.filePath?.startsWith('src/content/cases/'));
const fixture = todos.find((c) => c.data.slug === 'faixa-de-teste');

describe('compatibilidade com os cases de hoje', () => {
  it('são os 12 cases de src/content/cases', () => {
    expect(reais).toHaveLength(12);
  });

  it.each(reais.map((c) => [c.data.slug, c] as const))('%s: monta sem erro, com palco ≤ 8', (_slug, c: Caso) => {
    const e = montarEncarte(c.data);
    expect(1 + palcoDe(e).length).toBeLessThanOrEqual(PALCO);
    expect(e.total).toBe(1 + c.data.gallery.length);
    const nums = [e.principal, ...palcoDe(e), ...e.parede].map((p) => p.num);
    expect(nums).toEqual(Array.from({ length: e.total }, (_, i) => i + 1));
    for (const p of [e.principal, ...palcoDe(e), ...e.parede]) expect(p.larguras.length).toBeGreaterThan(0);
  });

  it('the-seat-issue da fase 2 (12 peças, 5 blocos): três meias, banda com takes, parede de 4', () => {
    const seat = reais.find((c) => c.data.slug === 'the-seat-issue')!;
    const e = montarEncarte(seat.data);
    expect(e.total).toBe(12);
    expect(tipos(e)).toEqual(['meia', 'meia', 'meia', 'texto', 'fileira/pilha', 'texto', 'fileira/pilha']);
    expect(e.modulos.slice(0, 3).map((m) => (m.tipo === 'meia' ? m.lado : ''))).toEqual(['dir', 'esq', 'dir']);
    expect(e.temTakes).toBe(true);
    expect(e.parede).toHaveLength(4);
    expect(palcoDe(e).map((p) => p.rotulo)).toEqual(['02 / 12', '03 / 12', '04 / 12', '05 / 12', '06 / 12', '07 / 12', '08 / 12']);
  });
});

describe('fixture faixa-de-teste (spec §8.1)', () => {
  it('existe, está publicada só no build de teste e passa na trava', async () => {
    expect(fixture?.filePath).toBe('tests/fixtures/cases/faixa-de-teste.md');
    expect(fixture!.data.draft).toBe(false);
    expect(fixture!.data.label).toBe('Faixa de teste');
    expect(fixture!.data.credits).toHaveLength(5);
    expect(fixture!.data.lines).toHaveLength(3);
    expect(await criticasDoCase('faixa-de-teste')).toHaveLength(2);
    const c = fixture!.data.cinta!;
    expect(contaPalavras(`${c.problema} ${c.ideia} ${c.papel}`)).toBeLessThanOrEqual(60);
  });

  it('12 peças nas proporções pedidas, com 2 ia, 2 simuladas, 1 selo topo-dir e 1 vídeo 4:5', () => {
    const d = fixture!.data;
    const fmt = (s: { width: number; height: number }) => `${(s.width / s.height).toFixed(3)}`;
    expect(fmt(d.cover)).toBe((16 / 9).toFixed(3));
    expect(d.gallery.map((g) => fmt(g.src)).sort()).toEqual(
      ['1.778', '1.778', '1.778', '1.778', '1.500', '1.000', '0.800', '0.800', '0.563', '2.000', '0.800'].sort(),
    );
    expect(d.gallery.filter((g) => g.ai)).toHaveLength(2);
    expect(d.gallery.filter((g) => g.simulated)).toHaveLength(2);
    expect(d.coverSimulated).toBe(true);
    expect(montarEncarte(d).principal.simulated).toBe(true);
    expect(d.gallery.filter((g) => g.selo === 'topo-dir')).toHaveLength(1);
    const videos = d.gallery.filter((g) => g.video);
    expect(videos).toHaveLength(1);
    expect(fmt(videos[0]!.src)).toBe('0.800');
    expect(videos[0]!.video!.tipo).toBe('loop');
    expect(d.story).toHaveLength(5);
    for (const s of d.story) expect(contaPalavras(s.body)).toBeGreaterThanOrEqual(60);
  });

  it('monta todos os módulos que o e2e precisa', () => {
    const e = montarEncarte(fixture!.data);
    expect(tipos(e)).toEqual([
      'meia',
      'texto',
      'sangrada',
      'fileira/trilho',
      'texto',
      'panoramica',
      'texto',
      'dupla',
      'texto',
    ]);
    expect([e.bandaDepoisDe, e.bandaIndice]).toEqual([2, 6]);
    expect(e.total).toBe(12);
    expect(1 + palcoDe(e).length).toBe(PALCO);
    expect(e.parede.map((p) => [p.rotulo, nomeCurto(p)])).toEqual([
      ['09 / 12', 'Quadro de referência'],
      ['10 / 12', 'Segundo detalhe'],
      ['11 / 12', 'Assento quadrado'],
      ['12 / 12', 'Cartaz vertical que desce para a parede'],
    ]);
    const sangrada = e.modulos.find((m) => m.tipo === 'sangrada')!;
    expect(sangrada.pecas[0]!.selo).toBe('topo-dir');
    expect(sangrada.pecas[0]!.ai).toBe(true);
    const dupla = e.modulos.find((m) => m.tipo === 'dupla')!;
    if (dupla.tipo !== 'dupla') throw new Error('esperava dupla');
    expect(dupla.pequena.video?.mp4).toBe('/media/faixa-de-teste/teste-loop-4x5.mp4');
    expect(dupla.lado).toBe('esq');
  });
});

// ------------------------------------------------------------------------------------------------
// AC-08 e VOC-01
// ------------------------------------------------------------------------------------------------

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const frases = (texto: string) =>
  texto
    .split(/(?<=[.!?…])\s+/)
    .map(norm)
    .filter((f) => f.split(' ').length >= 3);

/**
 * AC-08 (spec §8.2.8): nenhuma frase repetida entre cinta, fio, legendas e linhas do mesmo case.
 * Rótulos (heading) não contam. Duas linhas podem dividir a assinatura ("… Vai de GAI-CO."): é a
 * forma da campanha, não repetição da página. Pega a frase igual e a de 5+ palavras contida em outra.
 * O plano (AC-08 v2) também olha capa e takes; aqui vale a spec.
 */
function repeticoes(d: Pick<Caso['data'], 'cinta' | 'story' | 'coverCaption' | 'gallery' | 'lines'>): string[] {
  const lugares: [string, string][] = [
    ...(d.cinta ? Object.entries(d.cinta).map(([k, v]): [string, string] => [`cinta.${k}`, v]) : []),
    ...d.story.flatMap((s, i): [string, string][] => [
      [`fio ${i} (título)`, s.titulo ?? ''],
      [`fio ${i}`, s.body],
    ]),
    ['coverCaption', d.coverCaption ?? ''],
    ...d.gallery.map((g, i): [string, string] => [`legenda ${i}`, g.caption ?? '']),
    ...d.lines.map((l, i): [string, string] => [`linha ${i}`, l]),
  ];
  const todas = lugares.flatMap(([onde, texto]) => [...new Set(frases(texto))].map((f) => ({ onde, f })));
  const erros: string[] = [];
  for (let i = 0; i < todas.length; i++) {
    for (let j = i + 1; j < todas.length; j++) {
      const a = todas[i]!;
      const b = todas[j]!;
      if (a.onde === b.onde || (a.onde.startsWith('linha') && b.onde.startsWith('linha'))) continue;
      const [curta, longa] = a.f.length <= b.f.length ? [a.f, b.f] : [b.f, a.f];
      const contida = curta.split(' ').length >= 5 && ` ${longa} `.includes(` ${curta} `);
      if (a.f === b.f || contida) erros.push(`"${curta}": ${a.onde} e ${b.onde}`);
    }
  }
  return erros;
}

describe('AC-08 · nenhuma frase repetida no mesmo case', () => {
  // Vale para os cases que já estão no fio novo (com cinta ou com título nos blocos): hoje, só a
  // fixture. Os textos da fase 2 entram com titulo no story e ligam a trava sozinhos.
  const novos = todos.filter((c) => !c.data.draft && (c.data.cinta || c.data.story.some((s) => s.titulo)));

  it('existe pelo menos um case no fio novo para conferir', () => {
    expect(novos.map((c) => c.data.slug)).toContain('faixa-de-teste');
  });

  it.each(novos.map((c) => [c.data.slug, c] as const))('%s', (_slug, c: Caso) => {
    expect(repeticoes(c.data)).toEqual([]);
  });

  it('controle: a conferência acha a frase repetida e a contida; a assinatura entre linhas passa', () => {
    const d = {
      ...fixture!.data,
      lines: ['O design não termina na porta do banheiro.'],
      story: [{ heading: 'Ideia', body: 'Porque o design não termina na porta do banheiro. E segue.' }],
    };
    expect(repeticoes(d)).toEqual(['"o design nao termina na porta do banheiro": fio 0 e linha 0']);
    const igual = { ...fixture!.data, coverCaption: fixture!.data.lines[0] };
    expect(repeticoes(igual)).toEqual(['"a imagem anda o texto espera": coverCaption e linha 0']);
    const assinatura = {
      ...fixture!.data,
      lines: ['Vai chover? Farol aceso. Vai de GAI-CO.', 'Vai pegar estrada? Calibra antes. Vai de GAI-CO.'],
    };
    expect(repeticoes(assinatura)).toEqual([]);
  });
});

/** VOC-01 (plano §3.8): palavras fora do texto de interface. */
const PROIBIDAS = [
  'teatro', 'cinema', 'show', 'era', 'ato', 'atos', 'cena', 'cenas', 'rubrica', 'figurino', 'intérprete',
  'programa', 'corta', 'bis', 'turnê', 'setlist', 'gênio', 'cérebro', 'cientista', 'laboratório',
].map(norm);
const proibidasEm = (texto: string) => norm(texto).split(' ').filter((p) => PROIBIDAS.includes(p));

describe('VOC-01 · textos de interface do encarte', () => {
  const textos = Object.entries(copy).map(([k, v]): [string, string] => [
    k,
    typeof v === 'function' ? (v as (...a: number[]) => string)(7, 12) : v,
  ]);

  it('estão todos em site.ts', () => {
    expect(textos.map(([, t]) => t)).toEqual(
      expect.arrayContaining([
        'Ver de perto: ', 'Fechar', 'Pausar', 'Tocar', 'Arraste para o lado', 'Peça anterior', 'Peça seguinte',
        'Mais peças', 'Na ordem:', 'Peça 7 de 12. ', 'As que ficaram', 'Crítica', 'Créditos da faixa',
        'O problema', 'A ideia', 'Até onde foi', 'Meu papel', 'Tira da capa', 'Essa que me encantou.',
        'Formato proposto para relógio de rua. Não foi para os relógios.', 'Anúncio', 'Reservar',
        'Proposta · simulado',
      ]),
    );
    expect(copy.pecas(1)).toBe('1 peça');
    expect(copy.pecas(3)).toBe('3 peças');
  });

  it.each(textos)('%s', (_k, t) => {
    expect(proibidasEm(t)).toEqual([]);
  });

  it('controle: a trava acha a palavra proibida', () => {
    expect(proibidasEm('CORTA. Fim da cena e do show.')).toEqual(['corta', 'cena', 'show']);
  });
});
