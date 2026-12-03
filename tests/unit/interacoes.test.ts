import { getCollection } from 'astro:content';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { encarte as copy } from '../../src/content/site';
import { conferirCase, conferirSinal, montarEncarte, sizesDe } from '../../src/lib/encarte';
import { contornoTampa, dentro, TAMPA_ALTURA, TAMPA_ESQ, veuDe } from '../../src/lib/veu';

/**
 * Bloco 3 · uma interação por case, lida nos dados e no código (spec-bloco3 §7.2). Cresce a cada
 * passo: 1 Piraquê (rua de relógios), 2 The Seat Issue (a câmera fica), 3 Petfishing (reservar), 4
 * TransPlanet (sinal de 2047). O que se vê no navegador está em tests/e2e/relogio.spec.ts,
 * veu.spec.ts, virada.spec.ts e sinal.spec.ts.
 */

const ler = (rel: string) => readFileSync(rel, 'utf8').replace(/\r\n/g, '\n');
const semComentario = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** O corpo de um bloco `{ … }` que começa no primeiro `{` depois de `inicio`. */
function blocoDe(css: string, inicio: number): string {
  const abre = css.indexOf('{', inicio);
  let nivel = 0;
  for (let i = abre; i < css.length; i++) {
    if (css[i] === '{') nivel++;
    else if (css[i] === '}' && --nivel === 0) return css.slice(abre + 1, i);
  }
  throw new Error('bloco sem fim');
}

/** Mesma normalização da AC-08 (tests/unit/encarte.test.ts). */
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

const cases = (await getCollection('cases')).filter((c) => c.filePath?.startsWith('src/content/cases/'));
const piraque = cases.find((c) => c.data.slug === 'piraque')!;

// ------------------------------------------------------------------------------------------------
// Passo 1 · Piraquê, rua de relógios
// ------------------------------------------------------------------------------------------------

describe('Bloco 3 · Piraquê, rua de relógios', () => {
  it('1 · a fileira do bloco 2 vira relógios: peças 03 a 06, na ordem da gallery, com o sizes do relógio', () => {
    const e = montarEncarte(piraque.data);
    const fileiras = e.modulos.flatMap((m) => (m.tipo === 'fileira' ? [m] : []));
    expect(fileiras).toHaveLength(1);
    const f = fileiras[0]!;
    expect(f.bloco).toBe(2);
    expect(f.moldura).toBe('relogio');
    expect(f.celular).toBe('trilho');
    expect(f.pecas.map((p) => p.num)).toEqual([3, 4, 5, 6]);
    const inicios = [
      'Cartaz da Piraquê: um biscoito de chocolate no lugar da lua cheia',
      'Cartaz da Piraquê: um biscoito de chocolate no centro de um círculo',
      'Cartaz da Piraquê com fundo vermelho e rosa',
      'Cartaz roxo',
    ];
    f.pecas.forEach((p, i) => expect(p.alt.startsWith(inicios[i]!), p.alt).toBe(true));
    // A ordem da página é a da gallery (nenhuma peça trocou de lugar).
    expect(f.pecas.map((p) => p.origem)).toEqual([1, 2, 3, 4]);
    for (const p of f.pecas) {
      expect(p.sizes).toBe('(min-width: 64rem) calc(25vw - 2rem), (min-width: 48rem) calc(50vw - 3rem), min(calc(86vw - 1rem), 265px)');
      expect(p.sizes).toBe(sizesDe('fileira', p.r, { soma: f.soma, celular: f.celular, relogio: true }));
    }
    // Só essa fileira tem moldura no site inteiro.
    for (const c of cases) {
      for (const m of montarEncarte(c.data).modulos) {
        if (m.tipo === 'fileira' && m.moldura) expect(c.data.slug).toBe('piraque');
      }
    }
  });

  it('2 · conferirCase: moldura só em fileira, e a fileira do bloco não mistura', () => {
    expect(conferirCase({ slug: 'x', story: [{}], gallery: [{ layout: 'meia', moldura: 'relogio' }] })).toEqual([
      'x: gallery[0]: moldura relogio só vale em fileira',
    ]);
    expect(conferirCase({ slug: 'x', story: [{}], gallery: [{ moldura: 'relogio' }] })).toEqual([
      'x: gallery[0]: moldura relogio só vale em fileira',
    ]);
    expect(
      conferirCase({
        slug: 'x',
        story: [{}, {}],
        gallery: [
          { bloco: 1, layout: 'fileira', moldura: 'relogio' },
          { bloco: 1, layout: 'fileira' },
        ],
      }),
    ).toEqual(['x: a fileira do bloco 1 mistura moldura e peça sem moldura']);
    expect(
      conferirCase({
        slug: 'x',
        story: [{}, {}],
        gallery: [
          { bloco: 0, layout: 'fileira' },
          { bloco: 1, layout: 'fileira', moldura: 'relogio' },
          { bloco: 1, layout: 'fileira', moldura: 'relogio' },
        ],
      }),
    ).toEqual([]);
  });

  it('3 · a legenda só diz o que o case já diz (exceção registrada à AC-08 na 2ª frase)', () => {
    const comRelogio = cases.filter((c) => c.data.gallery.some((g) => g.moldura === 'relogio'));
    expect(comRelogio.map((c) => c.data.slug)).toEqual(['piraque']);
    for (const c of comRelogio) expect(c.data.label).toContain('não veiculado');

    const [primeira, segunda, ...resto] = frases(copy.relogio);
    expect(resto).toEqual([]);
    const d = piraque.data;
    const doCase = [
      ...Object.values(d.cinta ?? {}),
      ...d.story.flatMap((s) => [s.titulo ?? '', s.body]),
      d.coverCaption ?? '',
      ...d.gallery.map((g) => g.caption ?? ''),
      ...d.lines,
    ].flatMap(frases);
    // 1ª frase: nova, mas apoiada no case ("relógio de rua", piraque.md:26 e :33).
    expect(doCase).not.toContain(primeira);
    expect(norm(d.cinta!.problema)).toContain('relogio de rua');
    expect(norm(d.story[0]!.body)).toContain('relogios de rua');
    // 2ª frase: igual a uma frase do bloco "O resultado" (piraque.md:42), de propósito. Se o Igor
    // escolher a alternativa (", não veiculado."), esta linha passa a exigir nenhuma repetição.
    expect(frases(d.story[3]!.body)).toContain(segunda);
    // Sem travessão nem meia-risca.
    expect(copy.relogio).not.toMatch(/[—–]/);
  });

  it('4 · marcação: visor e poste fora do leitor de tela; a legenda descreve o grupo', () => {
    const peca = ler('src/components/encarte/Peca.astro');
    expect(peca).toMatch(/<span class="relogio__visor" aria-hidden="true">\{doisDigitos\(p\.num\)\}<\/span>/);
    expect(peca).toMatch(/<span class="relogio__poste" aria-hidden="true"><\/span>/);
    // O visor vem antes do Quadro; o poste, depois dos Selos.
    expect(peca.indexOf('relogio__visor')).toBeLessThan(peca.indexOf('<Quadro'));
    expect(peca.indexOf('relogio__poste')).toBeGreaterThan(peca.indexOf('<Selos'));
    const fileira = ler('src/components/encarte/Fileira.astro');
    expect(fileira).toContain('aria-describedby={relogio ? `${id}-relogio` : undefined}');
    expect(fileira).toMatch(/<p class="relogio__legenda" id=\{`\$\{id\}-relogio`\} data-ui>\{copy\.relogio\}<\/p>/);
  });

  it('5 · CSS: o relógio não se move; 2 × 2 só no tablet; cores forçadas com CanvasText', () => {
    const css = semComentario(ler('src/styles/encarte.css'));
    const ini = css.indexOf('.peca[data-relogio] > .moldura {');
    const fim = css.indexOf("[data-modulo='dupla']", ini);
    expect(ini).toBeGreaterThan(0);
    const bloco = css.slice(ini, fim);
    expect(bloco).not.toMatch(/\banimation|\btransition/);
    // flex-wrap só dentro da faixa do tablet.
    const tablet = '@media (min-width: 48rem) and (max-width: 63.999rem)';
    const iTablet = bloco.indexOf(tablet);
    expect(iTablet).toBeGreaterThan(0);
    const dentro = blocoDe(bloco, iTablet);
    expect(dentro).toMatch(/flex-wrap:\s*wrap/);
    expect(dentro).toMatch(/flex:\s*0 0 calc\(50% - 0\.25rem\)/);
    expect(bloco.replace(dentro, '')).not.toMatch(/flex-wrap/);
    // Cores forçadas: gabinete, visor, poste e pé com CanvasText.
    const forcadas = [...css.matchAll(/@media \(forced-colors: active\)/g)].map((m) => blocoDe(css, m.index!));
    const doRelogio = forcadas.find((b) => b.includes('.relogio__visor'));
    expect(doRelogio).toBeDefined();
    for (const sel of ['.peca[data-relogio] > .moldura', '.relogio__visor', '.relogio__poste', '.relogio__poste::after']) {
      expect(doRelogio).toContain(sel);
    }
    expect(doRelogio).toMatch(/border-color:\s*CanvasText/);
  });
});

// ------------------------------------------------------------------------------------------------
// Passo 2 · The Seat Issue, a câmera fica
// ------------------------------------------------------------------------------------------------

describe('Bloco 3 · The Seat Issue, a câmera fica', () => {
  const FURO = { x: 23.62, y: 39.06, largura: 47.24 };

  it('6 · veuDe da peça 10: origem, escala, caminho; o vaso dentro do furo, a bancada fora', () => {
    const v = veuDe(FURO, 2752, 1536);
    expect(v.origem).toBe('47.24% 75.14%');
    expect(v.escala).toBe(3.75);
    expect(v.d.startsWith('M0 0H2752V1536H0Z M1300 600L1002 670L909 730')).toBe(true);
    const dentroDoFuro = (x: number, y: number) => dentro(v.pontos, x, y);
    for (const [x, y] of [
      [734, 1150],
      [1866, 1230],
      [1009, 709],
      [780, 900],
      [760, 1500],
      [1850, 1500],
    ] as const) {
      expect(dentroDoFuro(x, y), `${x}×${y}`).toBe(true);
    }
    for (const [x, y] of [
      [150, 300],
      [2600, 600],
      [2000, 300],
    ] as const) {
      expect(dentroDoFuro(x, y), `${x}×${y}`).toBe(false);
    }
    // Com a escala do começo, os 4 cantos do quadro caem dentro do furo (o quadro inteiro claro).
    const [ox, oy] = v.origem.split(' ').map((s) => parseFloat(s) / 100);
    const cx = ox! * 2752;
    const cy = oy! * 1536;
    const cantos = [
      [0, 0],
      [2752, 0],
      [0, 1536],
      [2752, 1536],
    ] as const;
    const cobre = (k: number) => cantos.every(([x, y]) => dentroDoFuro(cx + (x - cx) / k, cy + (y - cy) / k));
    expect(cobre(v.escala)).toBe(true);
    // Abaixo da mínima (3,25), algum canto fica fora.
    expect(cobre(3)).toBe(false);
  });

  it('7 · um furo pequeno demais não chega a cobrir o quadro', () => {
    expect(() => veuDe({ x: 45, y: 45, largura: 5 }, 2752, 1536)).toThrow('não chega a cobrir o quadro');
  });

  it('8 · o contorno da tampa: 55 pontos, simétrico, caixa 0 a 100 × 0 a 121,8', () => {
    const c = contornoTampa();
    expect(c).toHaveLength(55);
    expect(TAMPA_ESQ).toHaveLength(28);
    for (const [x, y] of c) {
      expect(c.some(([x2, y2]) => y2 === y && Math.abs(x + x2 - 100) < 1e-9), `${x}, ${y}`).toBe(true);
    }
    const xs = c.map(([x]) => x);
    const ys = c.map(([, y]) => y);
    expect(Math.min(...xs)).toBe(0);
    expect(Math.max(...xs)).toBe(100);
    expect(Math.min(...ys)).toBe(0);
    expect(Math.max(...ys)).toBe(TAMPA_ALTURA);
    expect(TAMPA_ALTURA).toBe(121.8);
  });

  it('9 · só a peça 10 do Seat Issue tem véu; conferirCase barra dois véus, vídeo e parede', () => {
    const comVeu = cases.flatMap((c) => c.data.gallery.filter((g) => g.veu).map((g) => ({ slug: c.data.slug, g })));
    expect(comVeu).toHaveLength(1);
    expect(comVeu[0]!.slug).toBe('the-seat-issue');
    expect(comVeu[0]!.g.src.src).toContain('10-banheiro-onix-nogueira');
    expect(comVeu[0]!.g.veu).toEqual(FURO);
    // Na página, é a peça 07 (fileira do bloco 4, ao lado da 14).
    const seat = cases.find((c) => c.data.slug === 'the-seat-issue')!;
    const e = montarEncarte(seat.data);
    const pecas = e.modulos.flatMap((m) => ('pecas' in m ? m.pecas : []));
    const p = pecas.find((x) => x.item?.veu)!;
    expect(p.num).toBe(7);

    expect(conferirCase({ slug: 'x', story: [{}], gallery: [{ veu: FURO }, { veu: FURO }] })).toEqual([
      'x: 2 peças com véu; o máximo é 1',
    ]);
    expect(conferirCase({ slug: 'x', story: [{}], gallery: [{ veu: FURO, video: {} }] })).toEqual([
      'x: gallery[0]: véu não entra em vídeo nem em parede',
    ]);
    expect(conferirCase({ slug: 'x', story: [{}], gallery: [{ veu: FURO, layout: 'parede' }] })).toEqual([
      'x: gallery[0]: véu não entra em vídeo nem em parede',
    ]);
  });

  it('10 · marcação e CSS do véu', () => {
    const peca = ler('src/components/encarte/Peca.astro');
    expect(peca).toMatch(/class="veu"\s+aria-hidden="true"/);
    expect(peca).toContain(
      'style={`--furo-x:${veu.furo.x}%;--furo-y:${veu.furo.y}%;--furo-l:${veu.furo.largura}%;--origem:${veu.origem};--escala:${veu.escala}`}',
    );
    // O alvo vem logo antes do pano: irmãos (o seletor é de irmão, sem :has()).
    expect(peca).toMatch(/<span class="veu__alvo" data-revela=""><\/span>\s*<span class="veu__pano">/);
    expect(peca).toContain('preserveAspectRatio="none"');
    expect(peca).toContain('fill-rule="evenodd"');
    expect(peca).not.toContain('<script');
    // Entre o Quadro e os Selos.
    const iVeu = peca.indexOf('class="veu"');
    expect(iVeu).toBeGreaterThan(peca.lastIndexOf('<Quadro'));
    expect(iVeu).toBeLessThan(peca.indexOf('<Selos'));

    const css = semComentario(ler('src/styles/encarte.css'));
    const regra = (sel: string) => {
      const i = css.indexOf(`${sel} {`);
      expect(i, sel).toBeGreaterThan(0);
      return blocoDe(css, i);
    };
    const opacidade = Number(regra('.veu path').match(/fill-opacity:\s*([\d.]+)/)![1]);
    expect(opacidade).toBeLessThanOrEqual(0.5);
    const veu = regra('.veu');
    expect(veu).toMatch(/z-index:\s*2;/);
    expect(veu).toMatch(/pointer-events:\s*none/);
    expect(veu).toMatch(/overflow:\s*hidden/);
    expect(veu).not.toMatch(/clip/);
    const alvo = regra('.veu__alvo');
    expect(alvo).toMatch(/top:\s*var\(--furo-y\)/);
    expect(alvo).toMatch(/left:\s*var\(--furo-x\)/);
    expect(alvo).toMatch(/width:\s*var\(--furo-l\)/);
    expect(alvo).toMatch(/bottom:\s*0;/);
    expect(regra('.veu__pano')).toMatch(/visibility:\s*hidden/);

    const kf = blocoDe(css, css.indexOf('@keyframes veu-fecha'));
    const props = [...kf.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]);
    expect(new Set(props)).toEqual(new Set(['transform', 'opacity']));
    expect(kf).toMatch(/100%\s*\{\s*opacity:\s*0;\s*\}/);

    const gesto = regra(".veu__alvo[data-revela='sim'] + .veu__pano");
    expect(gesto).toMatch(/opacity:\s*0;/);
    expect(gesto).toMatch(/animation:\s*veu-fecha var\(--dur-gesto\) var\(--ease-saida\) backwards;/);
    // A regra do gesto mora no no-preference.
    const iGesto = css.indexOf(".veu__alvo[data-revela='sim'] + .veu__pano");
    const noPref = [...css.matchAll(/@media \(prefers-reduced-motion: no-preference\) \{/g)].map((m) => ({
      i: m.index!,
      b: blocoDe(css, m.index!),
    }));
    expect(noPref.some(({ i, b }) => iGesto > i && iGesto < i + b.length + 60)).toBe(true);

    // A imagem da peça do véu não abre: dentro do @supports (animation-timeline: view()).
    const iView = css.indexOf('@supports (animation-timeline: view())');
    expect(blocoDe(css, iView)).toMatch(/\.peca\[data-veu\] \.quadro img \{\s*animation-name:\s*none;\s*\}/);

    // Some em cores forçadas, na impressão e com "reduzir movimento".
    for (const q of ['@media (forced-colors: active)', '@media print', '@media (prefers-reduced-motion: reduce)']) {
      const blocos = [...css.matchAll(new RegExp(q.replace(/[()]/g, '\\$&'), 'g'))].map((m) => blocoDe(css, m.index!));
      expect(
        blocos.some((b) => /(^|[\s}])\.veu \{\s*display:\s*none;\s*\}/.test(b)),
        q,
      ).toBe(true);
    }
  });
});

// ------------------------------------------------------------------------------------------------
// Passo 3 · Petfishing, reservar
// ------------------------------------------------------------------------------------------------

describe('Bloco 3 · Petfishing, reservar', () => {
  const petfishing = cases.find((c) => c.data.slug === 'petfishing')!;
  const tipos = (e: ReturnType<typeof montarEncarte>) =>
    e.modulos.map((m) => (m.tipo === 'fileira' ? `fileira/${m.celular}` : m.tipo));
  /** Peça sintética 16:9, só para o montador (sem imagem). */
  const H = (extra: Record<string, unknown> = {}) => ({ src: { width: 1600, height: 900 }, alt: 'Peça de teste', ...extra });
  const sintetico = (gallery: ReturnType<typeof H>[]) => ({
    slug: 'teste',
    story: [{ heading: 'Bloco 0', body: 'Texto do bloco 0.' }],
    cover: { width: 1600, height: 900 },
    coverAlt: 'Capa de teste',
    gallery,
    lines: ['Uma linha que ficou.'],
  });

  it('11 · a virada do bloco 3: aluguel (06) antes, operação cancelada (07) depois; números e ordem iguais', () => {
    const e = montarEncarte(petfishing.data);
    expect(tipos(e)).toEqual(['texto', 'fileira/pilha', 'meia', 'meia', 'texto', 'virada', 'meia']);
    expect(e.bandaIndice).toBe(4);
    const lados = e.modulos.flatMap((m) => (m.tipo === 'meia' ? [m.lado] : []));
    expect(lados).toEqual(['dir', 'esq', 'dir']);
    const v = e.modulos.find((m) => m.tipo === 'virada');
    if (v?.tipo !== 'virada') throw new Error('esperava virada');
    expect(v.bloco).toBe(3);
    expect(v.antes.num).toBe(6);
    expect(v.depois.num).toBe(7);
    expect(v.antes.src.src).toContain('rent-a-pet');
    expect(v.depois.src.src).toContain('operacao-cancelada');
    expect(v.pecas).toEqual([v.antes, v.depois]);
    for (const p of v.pecas) {
      expect(p.papel).toBe('virada');
      expect(p.simulated).toBe(true);
      // As duas telas dividem o módulo, cuja largura vem da proporção da primeira (Virada.astro).
      expect(p.sizes).toBe(`(min-width: 48rem) min(calc(100vw - 6rem), ${(70 * v.antes.r).toFixed(1)}vh), 100vw`);
    }
    // A numeração da página inteira segue a gallery: 02 a 08 na ordem (o jornal continua 05).
    const nums = e.modulos.flatMap((m) => m.pecas.map((p) => [p.num, p.origem]));
    expect(nums).toEqual([2, 3, 4, 5, 6, 7, 8].map((n) => [n, n - 2]));
    const jornal = e.modulos.flatMap((m) => m.pecas).find((p) => p.num === 5)!;
    expect(jornal.src.src).toContain('jornal');
    expect(jornal.papel).toBe('meia');
  });

  it('12 · a virada vem sempre depois do texto do mesmo bloco (o h2 dá nome ao grupo)', () => {
    let viradas = 0;
    for (const c of cases) {
      const { modulos } = montarEncarte(c.data);
      modulos.forEach((m, i) => {
        if (m.tipo !== 'virada') return;
        viradas++;
        const antes = modulos[i - 1];
        expect(antes?.tipo, c.data.slug).toBe('texto');
        expect(antes?.bloco).toBe(m.bloco);
      });
    }
    expect(viradas).toBe(1);
  });

  it('13 · conferirCase barra duas viradas e vídeo em virada; sem seguinte livre, a virada vira solo', () => {
    expect(conferirCase({ slug: 'x', story: [{}], gallery: [{ layout: 'virada' }, {}, { layout: 'virada' }, {}] })).toEqual([
      'x: 2 peças com layout virada; o máximo é 1 (ela já leva a seguinte)',
    ]);
    expect(conferirCase({ slug: 'x', story: [{}], gallery: [{ layout: 'virada', video: {} }, {}] })).toEqual([
      'x: gallery[0]: vídeo não entra em virada',
    ]);
    expect(tipos(montarEncarte(sintetico([H({ layout: 'virada' }), H()])))).toEqual(['texto', 'virada']);
    expect(tipos(montarEncarte(sintetico([H({ layout: 'virada' })])))).toEqual(['texto', 'solo']);
    expect(tipos(montarEncarte(sintetico([H({ layout: 'virada' }), H({ layout: 'solo' })])))).toEqual(['texto', 'solo', 'solo']);
    const comVideo = H({ video: { mp4: '/media/teste/loop.mp4', webm: '/media/teste/loop.webm' } });
    expect(tipos(montarEncarte(sintetico([H({ layout: 'virada' }), comVideo])))[1]).toBe('solo');
  });

  it('14 · marcação: dois rádios nativos, "Anúncio" marcado, nome do h2, sem aviso automático', () => {
    const v = ler('src/components/encarte/Virada.astro');
    const radios = [...v.matchAll(/<input type="radio" name=\{nome\} value="(antes|depois)" autocomplete="off"( checked)? \/>/g)];
    expect(radios.map((m) => [m[1], !!m[2]])).toEqual([
      ['antes', true],
      ['depois', false],
    ]);
    expect(v).toContain('<fieldset class="virada__controle" aria-labelledby={`fio-${m.bloco + 1}`} data-ui>');
    expect(v).toContain('{copy.viradaAntes}');
    expect(v).toContain('{copy.viradaDepois}');
    expect(v).not.toMatch(/aria-live|<script/);
    const iAntes = v.indexOf('data-tela="antes"');
    expect(iAntes).toBeGreaterThan(0);
    expect(v.indexOf('data-tela="depois"')).toBeGreaterThan(iAntes);
    expect(v).toContain('<Peca peca={m.antes} total={total} data-tela="antes" />');
    expect(v).toContain('<Peca peca={m.depois} total={total} data-tela="depois" />');
    expect([copy.viradaAntes, copy.viradaDepois]).toEqual(['Anúncio', 'Reservar']);
    // As duas palavras são do próprio case (petfishing.md:37, :84, :85).
    const texto = norm([petfishing.data.story[2]!.body, ...petfishing.data.gallery.flatMap((g) => [g.alt, g.caption ?? ''])].join(' '));
    expect(texto).toContain('anuncio');
    expect(texto).toContain('reservar');
    expect(ler('src/components/encarte/Modulo.astro')).toContain("{m.tipo === 'virada' && <Virada m={m} total={total} />}");
  });

  it('15 · CSS: botões só com :has(); troca por visibility, sem transição; só "Reservar" abre, 150 ms', () => {
    const css = semComentario(ler('src/styles/encarte.css'));
    const iCtrl = css.indexOf('.virada__controle {');
    expect(blocoDe(css, iCtrl)).toMatch(/display:\s*none;/);
    const suportes = [...css.matchAll(/@supports selector\(:has\(\*\)\) \{/g)].map((m) => blocoDe(css, m.index!));
    expect(suportes.some((b) => /\.virada__controle \{\s*display:\s*flex;\s*\}/.test(b))).toBe(true);
    // display: flex no controle só dentro do @supports.
    const flexFora = css.replace(/@supports selector\(:has\(\*\)\) \{/g, '').match(/\.virada__controle \{\s*display:\s*flex/g);
    expect(flexFora?.length).toBe(1);
    expect(suportes.join('\n')).toMatch(/\.peca\[data-tela='depois'\],[\s\S]*\.peca\[data-tela='antes'\] \{\s*visibility:\s*hidden;\s*\}/);
    // Nenhuma transição de visibility no arquivo.
    expect(css).not.toMatch(/transition[^;]*visibility/);
    const kf = blocoDe(css, css.indexOf('@keyframes virada-abre'));
    expect(kf).toMatch(/from \{\s*transform:\s*scale\(0\.98\);\s*\}/);
    expect([...kf.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1])).toEqual(['transform']);
    // A animação só na tela "depois", com o token do micro, dentro do no-preference.
    const usos = [...css.matchAll(/animation:\s*virada-abre[^;]*;/g)];
    expect(usos).toHaveLength(1);
    expect(usos[0]![0]).toBe('animation: virada-abre var(--dur-micro) var(--ease-saida);');
    const antes = css.slice(0, usos[0]!.index!);
    expect(antes.slice(antes.lastIndexOf('}') + 1)).toMatch(
      /\[data-modulo='virada'\]:has\(\[value='depois'\]:checked\) \.peca\[data-tela='depois'\] > \.moldura \{\s*$/,
    );
    const noPref = [...css.matchAll(/@media \(prefers-reduced-motion: no-preference\) \{/g)].map((m) => ({
      i: m.index!,
      b: blocoDe(css, m.index!),
    }));
    expect(noPref.some(({ i, b }) => usos[0]!.index! > i && usos[0]!.index! < i + b.length)).toBe(true);
    // Alvo de toque: 44 px; hover só com mouse.
    expect(blocoDe(css, css.indexOf('.virada__opcao {'))).toMatch(/min-height:\s*2\.75rem;/);
    const iHover = css.indexOf('.virada__opcao:not(:has(:checked)):hover');
    expect(iHover).toBeGreaterThan(0);
    const comMouse = [...css.matchAll(/@media \(hover: hover\) and \(pointer: fine\) \{/g)].map((m) => ({
      i: m.index!,
      b: blocoDe(css, m.index!),
    }));
    expect(comMouse.some(({ i, b }) => iHover > i && iHover < i + b.length)).toBe(true);
    // Cores forçadas e impressão.
    const forcadas = [...css.matchAll(/@media \(forced-colors: active\)/g)].map((m) => blocoDe(css, m.index!));
    expect(forcadas.some((b) => /\.virada__opcao:has\(:checked\) \{[^}]*background:\s*Highlight;[^}]*color:\s*HighlightText;/.test(b))).toBe(true);
    const impressao = [...css.matchAll(/@media print/g)].map((m) => blocoDe(css, m.index!));
    expect(impressao.some((b) => /\.virada__controle \{\s*display:\s*none;\s*\}/.test(b))).toBe(true);
    expect(impressao.some((b) => /\.virada__palco > \.peca \{\s*grid-area:\s*auto;\s*visibility:\s*visible !important;\s*\}/.test(b))).toBe(true);
  });
});

// ------------------------------------------------------------------------------------------------
// Passo 4 · TransPlanet, sinal de 2047
// ------------------------------------------------------------------------------------------------

describe('Bloco 3 · TransPlanet, sinal de 2047', () => {
  const transplanet = cases.find((c) => c.data.slug === 'transplanet')!;
  const PERGUNTAS = [
    'What part of yourself are you ready to transform?',
    'Is the life you’re building the one you want?',
    'Is 2047 becoming what you dreamed it would be?',
  ];

  it('16 · as 3 perguntas do sinal são cópia do coverAlt, na ordem; conferirSinal acusa uma linha alterada', () => {
    const { story, coverAlt, slug } = transplanet.data;
    expect(story[1]!.heading).toBe('A cidade pergunta');
    expect(story[1]!.sinal).toEqual(PERGUNTAS);
    // Só esse bloco tem sinal, em todos os cases publicados.
    const comSinal = cases.flatMap((c) => c.data.story.filter((b) => b.sinal).map(() => c.data.slug));
    expect(comSinal).toEqual(['transplanet']);
    // Cada uma entre aspas curvas no coverAlt, na mesma ordem.
    const posicoes = PERGUNTAS.map((l) => coverAlt.indexOf(`“${l}”`));
    expect(posicoes.every((i) => i > 0)).toBe(true);
    expect([...posicoes].sort((a, b) => a - b)).toEqual(posicoes);
    expect(conferirSinal(slug, story, coverAlt)).toEqual([]);
    const alterada = [{ sinal: [PERGUNTAS[0]!, 'Is 2047 becoming what you dreamed?'] }];
    expect(conferirSinal('x', alterada, coverAlt)).toEqual([
      'x: story[0].sinal: "Is 2047 becoming what you dreamed?" não está no coverAlt',
    ]);
    // Sem as aspas curvas não vale (o apóstrofo reto também não).
    expect(conferirSinal('x', [{ sinal: ['Is the life you\'re building the one you want?'] }], coverAlt)).toHaveLength(1);
    // O montador leva o sinal até o fio do bloco 1.
    const e = montarEncarte(transplanet.data);
    const fio = e.modulos.find((m) => 'fio' in m && m.fio?.indice === 1) as { fio: { sinal?: readonly string[] } } | undefined;
    expect(fio?.fio.sinal).toEqual(PERGUNTAS);
  });

  it('17 · marcação: figure com data-revela, legenda de interface, lista em inglês com role="list"', () => {
    const fio = ler('src/components/encarte/Fio.astro');
    expect(fio).toContain('<figure class="sinal" data-revela="">');
    expect(fio).toMatch(/<figcaption class="sinal__rotulo" data-ui>\{copy\.sinal\}<\/figcaption>/);
    expect(fio).toContain('<ul class="sinal__linhas" lang="en" role="list">');
    expect(fio).toContain('<li class="sinal__linha">{l}</li>');
    expect(fio).not.toMatch(/aria-live|<script/);
    // A exceção ao "texto nunca se move" dita por nome no comentário do topo.
    expect(fio).toContain('O texto nunca se move; a única exceção são as linhas do sinal (Bloco 3).');
    expect(copy.sinal).toBe('Proposta · simulado');
  });

  it('18 · CSS: Courier do roteiro; só opacity; 300/600/900 ms em passos do gesto; reduzir, impressão e módulo texto', () => {
    const css = semComentario(ler('src/styles/encarte.css'));
    const regra = (sel: string) => {
      const i = css.indexOf(`${sel} {`);
      expect(i, sel).toBeGreaterThan(0);
      return blocoDe(css, i);
    };
    const linhas = regra('.sinal__linhas');
    expect(linhas).toContain('var(--font-narrador)');
    expect(linhas).toContain('var(--text-roteiro)');
    expect(linhas).toMatch(/font:\s*400 /);
    const painel = regra('.sinal');
    expect(painel).toMatch(/background:\s*var\(--color-ink\)/);
    expect(painel).toMatch(/color:\s*var\(--color-paper\)/);
    expect(regra('.sinal__rotulo')).toMatch(/color:\s*var\(--color-paper-deep\)/);

    const kf = blocoDe(css, css.indexOf('@keyframes sinal-chega'));
    expect([...kf.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1])).toEqual(['opacity']);

    const noPref = [...css.matchAll(/@media \(prefers-reduced-motion: no-preference\) \{/g)].map((m) => ({
      i: m.index!,
      b: blocoDe(css, m.index!),
    }));
    const dentroDoNoPref = (i: number) => noPref.some((n) => i > n.i && i < n.i + n.b.length + 60);
    // As regras de "nao" e "sim" só existem dentro do no-preference.
    const usos = [...css.matchAll(/\.sinal\[data-revela='(nao|sim)'\]/g)];
    expect(usos.length).toBeGreaterThanOrEqual(4);
    for (const u of usos) expect(dentroDoNoPref(u.index!), u[0]).toBe(true);
    expect(regra(".sinal[data-revela='nao'] .sinal__linha")).toMatch(/opacity:\s*0;/);
    const anim = regra(".sinal[data-revela='sim'] .sinal__linha");
    const m = anim.match(/animation:\s*sinal-chega calc\((\d+) \* var\(--passo-gesto\)\) var\(--ease-corte\) backwards;/);
    expect(m).not.toBeNull();
    const duracao = Number(m![1]);
    const atraso = (n: number) =>
      Number(regra(`.sinal[data-revela='sim'] .sinal__linha:nth-child(${n})`).match(/animation-delay:\s*calc\((\d+) \* var\(--passo-gesto\)\);/)![1]);
    expect([duracao, atraso(2), atraso(3)]).toEqual([6, 6, 12]);
    expect(atraso(3) + duracao).toBeLessThanOrEqual(18);
    // Nenhum outro uso da animação (o rótulo nunca some).
    expect([...css.matchAll(/sinal-chega/g)]).toHaveLength(2);

    // Reduzir movimento: a trava geral cobre as linhas.
    const reduz = [...css.matchAll(/@media \(prefers-reduced-motion: reduce\)/g)].map((x) => blocoDe(css, x.index!));
    expect(reduz.some((b) => /:is\([^)]*\.sinal__linha[^)]*\) \{\s*animation:\s*none !important;/.test(b))).toBe(true);
    // Impressão: sem fundo, letra em tinta, linhas à vista.
    const impressao = [...css.matchAll(/@media print/g)].map((x) => blocoDe(css, x.index!));
    expect(impressao.some((b) => /\.sinal__linha \{\s*opacity:\s*1 !important;\s*animation:\s*none !important;\s*\}/.test(b))).toBe(true);
    expect(impressao.some((b) => /\.sinal \{\s*background:\s*transparent;\s*color:\s*var\(--color-ink\);\s*\}/.test(b))).toBe(true);
    // Cores forçadas: a borda aparece.
    const forcadas = [...css.matchAll(/@media \(forced-colors: active\)/g)].map((x) => blocoDe(css, x.index!));
    expect(forcadas.some((b) => /\.sinal \{\s*border-color:\s*CanvasText;\s*\}/.test(b))).toBe(true);
    // Módulo texto: coluna 7 a 12, só a partir de 64rem.
    const iTexto = css.indexOf("[data-modulo='texto'] .sinal {");
    expect(blocoDe(css, iTexto)).toMatch(/grid-column:\s*7 \/ span 6;/);
    const largos = [...css.matchAll(/@media \(min-width: 64rem\) \{/g)].map((x) => ({ i: x.index!, b: blocoDe(css, x.index!) }));
    expect(largos.some(({ i, b }) => iTexto > i && iTexto < i + b.length)).toBe(true);
    expect([...css.matchAll(/\[data-modulo='texto'\] \.sinal \{/g)]).toHaveLength(1);
  });
});
