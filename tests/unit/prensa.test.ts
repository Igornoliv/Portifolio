import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { enquadramento, largurasDaPeca, MAIOR_PECA, sizesDaPeca, zoomMaximo, type EnquadramentoEntrada } from '../../src/lib/prensa';

/**
 * EXP-05 · Prensa (Bloco 2, passos 1 a 3): a peça do case no muro e em Todas as faixas, a placa de
 * registro e a revelação na rolagem, lidas no código. O que se vê no navegador está em
 * tests/e2e/prensa.spec.ts e tests/e2e/revela.spec.ts.
 */

const ler = (rel: string) => readFileSync(rel, 'utf8');
const semComentario = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** Largura e altura do cabeçalho WebP (VP8, VP8L, VP8X), sem sharp. */
function dimensoesWebp(arquivo: string): [number, number] {
  const b = readFileSync(arquivo);
  const tag = b.toString('ascii', 12, 16);
  if (tag === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (tag === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (tag === 'VP8L') {
    const n = b.readUInt32LE(21);
    return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)];
  }
  throw new Error(`${arquivo}: cabeçalho WebP desconhecido (${tag})`);
}

const pasta = 'src/content/cases';
const cases = readdirSync(pasta)
  .filter((f) => f.endsWith('.md'))
  .map((f) => {
    const texto = ler(join(pasta, f));
    const campo = (k: string) => texto.match(new RegExp(`^${k}:[ \\t]*(.+)$`, 'm'))?.[1]?.trim();
    const cover = campo('cover')!.replace(/^"|"$/g, '');
    const bruto = campo('capaEnquadramento');
    // O campo é YAML de fluxo: "inteira" ou { foco: "x% y%", zoom: n }.
    let entrada: EnquadramentoEntrada | undefined;
    if (bruto === '"inteira"') entrada = 'inteira';
    else if (bruto) {
      const foco = bruto.match(/foco:\s*"([^"]+)"/)?.[1];
      const zoom = bruto.match(/zoom:\s*([\d.]+)/)?.[1];
      entrada = { ...(foco ? { foco } : {}), ...(zoom ? { zoom: Number(zoom) } : {}) };
    }
    return {
      slug: f.slice(0, -3),
      publicado: !/^draft: true/m.test(texto),
      original: dimensoesWebp(resolve(dirname(join(pasta, f)), cover)),
      bruto,
      entrada,
    };
  });

describe('Prensa · larguras servidas, nunca acima do original', () => {
  it('as de sempre quando o original é maior; o original no lugar das que não cabem; com zoom, multiplicadas', () => {
    expect(largurasDaPeca(1920)).toEqual([320, 480, 720, 1080, 1440]);
    expect(largurasDaPeca(1200)).toEqual([320, 480, 720, 1080, 1200]);
    expect(largurasDaPeca(2400, 1.6)).toEqual([512, 768, 1152, 1728, 2304]);
    expect(() => largurasDaPeca(1920, 1.4)).toThrow(/amplia/);
    expect(MAIOR_PECA).toBe(1440);
    expect(zoomMaximo(2880)).toBe(2);
  });

  it('o enquadramento padrão é o centro sem zoom; "inteira" mostra a peça toda', () => {
    expect(enquadramento()).toEqual({ foco: '50% 50%', zoom: 1, inteira: false });
    expect(enquadramento('inteira')).toEqual({ foco: '50% 50%', zoom: 1, inteira: true });
    expect(enquadramento({ foco: '0% 45%', zoom: 1.6 })).toEqual({ foco: '0% 45%', zoom: 1.6, inteira: false });
  });
});

describe('Prensa · sizes pela largura real da peça (§1.6)', () => {
  it('as quatro strings da spec', () => {
    expect(sizesDaPeca('muro-A')).toBe(
      '(hover: hover) and (min-width: 48rem) clamp(9.5rem, 24vw - 1.44rem, 20rem), (min-width: 48rem) calc(50vw - 3.75rem), calc(100vw - 2rem)',
    );
    expect(sizesDaPeca('muro-B')).toBe(
      '(hover: hover) and (min-width: 48rem) clamp(9.5rem, 12vw - 1.2rem, 20rem), (min-width: 48rem) calc(50vw - 5rem), calc(100vw - 4rem)',
    );
    expect(sizesDaPeca('parede')).toBe(
      '(min-width: 64rem) calc(33.33vw - 5.5rem), (min-width: 48rem) calc(50vw - 5.75rem), (min-width: 40rem) calc(50vw - 3.75rem), calc(100vw - 4rem)',
    );
    expect(sizesDaPeca('muro-A', 1.6)).toBe(
      '(hover: hover) and (min-width: 48rem) calc(clamp(9.5rem, 24vw - 1.44rem, 20rem) * 1.6), (min-width: 48rem) calc((50vw - 3.75rem) * 1.6), calc((100vw - 2rem) * 1.6)',
    );
  });
});

describe('Prensa · o enquadramento de cada case não amplia o original', () => {
  it('todo case publicado: zoom × 1440 ≤ largura do original, foco no formato "x% y%"', () => {
    const publicados = cases.filter((c) => c.publicado);
    expect(publicados.length).toBeGreaterThanOrEqual(12);
    for (const c of publicados) {
      const e = enquadramento(c.entrada);
      expect(e.zoom * MAIOR_PECA, c.slug).toBeLessThanOrEqual(c.original[0]);
      expect(e.foco, c.slug).toMatch(/^\d{1,3}% \d{1,3}%$/);
      expect(() => largurasDaPeca(c.original[0], e.zoom), c.slug).not.toThrow();
      for (const w of largurasDaPeca(c.original[0], e.zoom)) expect(w, c.slug).toBeLessThanOrEqual(c.original[0]);
    }
  });

  it('os enquadramentos propostos (§1.3) estão nos cases, e nenhum outro', () => {
    const comCampo = Object.fromEntries(cases.filter((c) => c.bruto).map((c) => [c.slug, c.entrada]));
    expect(comCampo).toEqual({
      // A2 inteira (revisão visual do Bloco 2): a 100% 50% com zoom 1,6 o corte deixava só "orta." do
      // título, e o original de 2400 px não aguenta o zoom que tiraria o título inteiro (máximo 1,67).
      petfishing: 'inteira',
      transplanet: { foco: '75% 50%', zoom: 1.4 },
      'old-spice': { foco: '0% 45%', zoom: 1.6 },
      hotmart: 'inteira',
      piraque: 'inteira',
    });
  });
});

describe('Prensa · quem importa a peça', () => {
  it('o muro e a capa-single não montam imagem: a peça é a PecaPrensa', () => {
    for (const f of ['src/components/MuroFaixa.astro', 'src/components/CapaSingle.astro']) {
      expect(ler(f), f).not.toMatch(/<Picture|widths=\{\[/);
    }
    expect(ler('src/components/MuroFaixa.astro')).toMatch(/<PecaPrensa c=\{c\} contexto=\{c\.side === 'B' \? 'muro-B' : 'muro-A'\} placa revela /);
  });

  it('o card de Todas as faixas revela inteiro (data-revela vazio no article); a peça dele, não', () => {
    const card = ler('src/components/CaseCard.astro');
    expect(card).toMatch(/<article data-case-card data-revela="">/);
    expect(card).not.toMatch(/<PecaPrensa[^>]*\brevela\b/);
    expect(card).not.toMatch(/<PecaPrensa[^>]*\bplaca\b/);
  });

  it('a capa-single recebe a peça por slot e nunca a importa (ela também vai nos cases)', () => {
    const capa = ler('src/components/CapaSingle.astro');
    expect(capa).not.toMatch(/PecaPrensa|astro:assets/);
    expect(capa).toMatch(/<slot name="peca"/);
    const card = ler('src/components/CaseCard.astro');
    expect(card).toMatch(/import PecaPrensa from '\.\/PecaPrensa\.astro';/);
    expect(card).toMatch(/<PecaPrensa slot="peca" c=\{c\} contexto="parede"/);
  });

  it('só o MuroFaixa e o CaseCard importam a peça; só a peça importa o prensa.css', () => {
    const componentes = readdirSync('src/components').filter((f) => f.endsWith('.astro'));
    const importam = componentes.filter((f) => /import PecaPrensa from/.test(ler(join('src/components', f))));
    expect(importam.sort()).toEqual(['CaseCard.astro', 'MuroFaixa.astro']);
    const css = componentes.filter((f) => /styles\/prensa\.css/.test(ler(join('src/components', f))));
    expect(css).toEqual(['PecaPrensa.astro']);
  });
});

describe('Prensa · cores forçadas', () => {
  it('a placa some; o selo da peça ganha contorno; a luva perde a retícula e vira só contorno', () => {
    const prensa = semComentario(ler('src/styles/prensa.css'));
    expect(prensa).toMatch(/@media \(forced-colors: active\) \{\s*\.prensa\[data-placa\]::before \{\s*display: none;/);
    expect(prensa).toMatch(/@media \(forced-colors: active\) \{[^@]*\.prensa__selo \[data-badge\] \{\s*outline: 1px solid;/);
    const capa = semComentario(ler('src/styles/capa.css'));
    expect(capa).toMatch(/@media \(forced-colors: active\) \{[^@]*:is\(\[data-parede-capas\], \[data-proxima\]\) \.luva::before \{\s*background-image: none;/);
  });
});

describe('Prensa · o link da capa passa por cima da peça', () => {
  it('.capa__nome a::after com z-index 2, como o link da faixa do muro', () => {
    expect(semComentario(ler('src/styles/capa.css'))).toMatch(/\.capa__nome a::after \{[^}]*z-index: 2;/);
    expect(semComentario(ler('src/styles/muro.css'))).toMatch(/\.muro__nome a::after \{[^}]*z-index: 2;/);
  });
});

describe('Prensa · revelação e placa (passo 2)', () => {
  const visto = ler('src/scripts/visto.ts');
  const prensa = semComentario(ler('src/styles/prensa.css'));

  it('visto.ts: um observador só, com os limiares da caneta e da capa, e o foco que não repete a entrada', () => {
    expect(visto).toMatch(/threshold: \[0\.25, 1\]/);
    expect(visto).toContain('[data-revela=""]');
    // O foco do teclado deixa pronta, na hora, a capa ainda escondida (o Tab muitas vezes não rola
    // nada, e ela voltaria a se esconder quando o foco saísse). O foco nunca liga a entrada: a medida
    // que já estava na fila não toca a capa que o foco deixou pronta.
    // No muro o link fica na ficha, irmã da peça: o foco procura a capa no card inteiro
    // ([data-case-card]), que no muro é a faixa e em Todas as faixas é a própria capa.
    expect(visto).toMatch(/addEventListener\('focusin', \(e\) => \{\s*const f = \(e\.target as Element\)\.closest<HTMLElement>\('\[data-case-card\]'\);/);
    expect(visto).toMatch(/const c = f\?\.querySelector<HTMLElement>\('\[data-revela\]'\) \?\? f;/);
    expect(visto).toMatch(/if \(c\?\.dataset\.revela == 'nao'\) c\.dataset\.revela = 'pronto';/);
    // Uma capa mais alta que 3 telas (zoom alto, fonte grande) nunca chegaria aos 25%: fica pronta já.
    expect(visto).toMatch(/\|\| r\.height > innerHeight \* 3;/);
    // Só "nao" passa: 'pronto' e 'sim' vêm depois na ordem das letras, e o traço não tem data-revela.
    expect(visto).toMatch(/if \(capa! > 'nao' \|\|/);
    // A medida espera um quadro depois do page-load: quem chega por âncora já foi rolado.
    expect(visto).toMatch(/addEventListener\('astro:page-load', \(\) => requestAnimationFrame\(ligar\)\);/);
    expect(visto.match(/new IntersectionObserver\(/g)).toHaveLength(1);
    const comObservador = readdirSync('src/scripts')
      .filter((f) => /new IntersectionObserver\(/.test(ler(join('src/scripts', f))))
      .sort();
    expect(comObservador).toEqual(['read-complete.ts', 'video-curto.ts', 'visto.ts']);
  });

  it('prensa.css: a chegada é backwards (não both) e nenhuma regra de foco mexe na animação', () => {
    expect(prensa).toMatch(/\[data-revela='sim'\] \{\s*animation: prensa-chega calc\(6 \* var\(--passo-gesto\)\) var\(--ease-freia\) backwards;\s*\}/);
    expect(prensa).not.toMatch(/prensa-chega[^;]*\bboth\b/);
    const comFoco = [...prensa.matchAll(/([^{}]*:focus-within[^{}]*)\{([^}]*)\}/g)];
    expect(comFoco.length).toBeGreaterThan(0);
    for (const [, seletor, corpo] of comFoco) expect(corpo, seletor!.trim()).not.toMatch(/animation/);
  });

  it('a placa: atrás da janela, só transform com o token de interface e só com movimento', () => {
    expect(prensa).toMatch(/\.prensa\[data-placa\]::before \{[^}]*z-index: -1;[^}]*background: var\(--color-label\);/);
    expect(prensa).toMatch(/\.prensa\[data-placa\]\[data-lado='B'\]::before \{\s*background: var\(--color-paper-deep\);/);
    expect(prensa).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{\s*\.prensa\[data-placa\]::before \{\s*transition: transform var\(--dur-ui\) var\(--ease-saida\);/);
    expect(prensa).toMatch(/@media print \{\s*\.prensa\[data-placa\]::before \{\s*display: none;/);
    const muro = semComentario(ler('src/styles/muro.css'));
    const sai = 'transform: translate(calc(-1 * var(--registro)), calc(-1 * var(--registro)));';
    // Com mouse: no hover e no foco, junto com a peça. Sem hover: só o foco do teclado, e de peça já revelada.
    expect(muro).toContain(`@media (hover: hover) and (min-width: 48rem) and (prefers-reduced-motion: no-preference) {
  .muro__faixa:is(:hover, :focus-within) .prensa[data-placa]::before {
    ${sai}`);
    expect(muro).toContain(`@media (prefers-reduced-motion: no-preference) {
  .muro__faixa:has(:focus-visible) .prensa[data-placa]:not([data-revela='nao'])::before {
    ${sai}`);
    // O modo hover anula a entrada da peça do muro.
    expect(muro).toMatch(/\.muro__foto\[data-revela\] \{\s*opacity: 1;\s*transform: none;\s*animation: none;/);
  });
});

describe('Prensa · próxima faixa e tablet (passo 3)', () => {
  it('a próxima faixa monta a capa em miniatura, sem a peça e sem imagem', () => {
    const proxima = ler('src/components/ProximaFaixa.astro');
    expect(proxima).toMatch(/<CapaSingle track=\{next\} mini \/>/);
    expect(proxima).toMatch(/import CapaSingle from '\.\/CapaSingle\.astro';/);
    expect(proxima).not.toMatch(/PecaPrensa|<Picture|astro:assets/);
    expect(proxima).toMatch(/data-proxima\n/);
  });

  it('o ramo mini da capa-single é todo <span>, aria-hidden, sem link e sem slot', () => {
    const capa = ler('src/components/CapaSingle.astro');
    const mini = capa.slice(capa.indexOf('mini ? ('), capa.indexOf(') : ('));
    expect(mini).toMatch(/<span class="capa"[^>]*data-mini[^>]*aria-hidden="true">/);
    expect(mini).not.toMatch(/<(div|p|a|h\d)\b|<slot|<H\b/);
    // O ramo de sempre fica intacto, com a linha.
    expect(capa).toMatch(/\{linha && <p class="capa__linha" lang=\{c\.idioma\}>\{linha\}<\/p>\}/);
  });

  it('a capa fechada do celular esconde nome, ano e adesivo; o encarte só abre duas colunas em 64rem', () => {
    const capa = semComentario(ler('src/styles/capa.css'));
    expect(capa).toMatch(/@media \(max-width: 47\.999rem\) \{\s*\.capa\[data-mini\] :is\(\.capa__meio, \.capa__pe > span, \.capa__adesivo\) \{\s*display: none;/);
    // No toque a categoria fica na altura do rótulo de 44 px (revisão visual do Bloco 2).
    expect(capa).toMatch(/@media \(pointer: coarse\) \{\s*\.capa-fora \{\s*align-items: center;\s*\}\s*\.capa-fora__tira \{[^}]*min-height: 2\.75rem;/);
    const encarte = semComentario(ler('src/styles/encarte.css'));
    // A subida longa da pequena da dupla só existe junto com a dupla lado a lado.
    expect(encarte).toMatch(/@media \(min-width: 64rem\) \{\s*\[data-modulo='dupla'\] \.pequena > \.moldura \{\s*animation-name: encarte-sobe;/);
    expect(encarte).not.toMatch(/@media \(min-width: 48rem\) \{\s*\[data-modulo='(meia|dupla)'\] \{/);
    expect(encarte).not.toMatch(/@media \(min-width: 48rem\) \{\s*\[data-modulo='critica'\] ul/);
  });

  it('muro: Lado B em duas colunas a partir de 48rem; no toque do tablet a peça do Lado A ao lado da ficha', () => {
    const muro = semComentario(ler('src/styles/muro.css'));
    expect(muro).toMatch(/@media \(min-width: 48rem\) \{\s*\.muro\[data-muro-lado='B'\] \{\s*display: grid;/);
    expect(muro).toMatch(/@media \(hover: none\) and \(min-width: 48rem\) \{\s*\.muro__faixa\[data-muro='A'\] \{\s*display: grid;/);
    expect(muro).not.toMatch(/64rem/);
  });
});
