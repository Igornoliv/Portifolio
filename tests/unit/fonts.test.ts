import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const dist = resolve('dist');
const files = existsSync(dist) ? walk(dist) : [];
const textFiles = files.filter((f) => /\.(css|html|js)$/.test(f));
const css = readFileSync(resolve('src/styles/global.css'), 'utf8');
const fonteDoSite = walk(resolve('src')).filter((f) => /\.(astro|ts|css)$/.test(f));
const ler = (f: string) => readFileSync(f, 'utf8');

describe('fontes e tokens', () => {
  it('TC-05: global.css define o rosa e a tinta nova', () => {
    expect(css).toContain('--color-paper: #E9B3C2');
    expect(css).toContain('--color-ink: #18110F');
    expect(css).not.toContain('oklch(0.13 0 0)');
  });

  it('TC-01: título e texto são a Archivo variável; o título tem o peso 900 preso ao token', () => {
    expect(css).toMatch(/--font-display:\s*'Archivo Variable'/);
    expect(css).toMatch(/--font-body:\s*'Archivo Variable'/);
    expect(css).toContain('--font-weight-display: 900');
    expect(css).toMatch(/\.font-display\s*\{\s*font-weight:\s*var\(--font-weight-display\)/);
    expect(css).toContain("@import '@fontsource-variable/archivo/wght.css'");
    // Só o eixo de peso: o de largura (wdth, 90 KB) não entra.
    expect(css).not.toMatch(/archivo\/(wdth|standard|index)/);
  });

  it('TC-01: a reserva da Archivo tem tamanho e altura ajustados nos três pesos', () => {
    const reservas = css.match(/@font-face\s*\{[^}]*'Archivo reserva'[^}]*\}/g) ?? [];
    expect(reservas).toHaveLength(3);
    for (const r of reservas) {
      expect(r).toMatch(/src:\s*local\(/);
      expect(r).toMatch(/size-adjust:\s*[\d.]+%/);
      expect(r).toMatch(/ascent-override:\s*[\d.]+%/);
      expect(r).toMatch(/descent-override:\s*[\d.]+%/);
    }
    expect(css).toMatch(/--font-body:[^;]*'Archivo reserva'/);
  });

  it('TC-02: Courier Prime só no token do narrador, com itálico; as fontes antigas saíram', () => {
    expect(css).toMatch(/--font-narrador:\s*'Courier Prime'/);
    expect(css).toContain("@import '@fontsource/courier-prime/400-italic.css'");
    expect(css).toContain("@import '@fontsource/courier-prime/400.css'");
    expect(css).toContain("@import '@fontsource/courier-prime/700.css'");
    expect(css).not.toMatch(/--font-mono/);
    for (const antiga of ['Roboto', 'IBM Plex Mono', 'Archivo Black', 'Anton', 'Bricolage']) {
      expect(css, antiga).not.toContain(antiga);
    }
    const pkg = JSON.parse(ler(resolve('package.json'))) as { dependencies: Record<string, string> };
    const fontes = Object.keys(pkg.dependencies).filter((d) => d.startsWith('@fontsource'));
    expect(fontes.sort()).toEqual(['@fontsource-variable/archivo', '@fontsource/archivo', '@fontsource/courier-prime']);
  });

  it('TC-02: nenhum componente usa font-mono; a Courier só entra por font-narrador', () => {
    const comMono = fonteDoSite.filter((f) => /font-mono|--font-mono/.test(ler(f)));
    expect(comMono).toEqual([]);
    const comNarrador = fonteDoSite.filter((f) => /font-narrador/.test(ler(f)) && !f.endsWith('global.css'));
    // Onda 4: as quatro falas do narrador (entre os lados e fim do disco na home, fim da última
    // faixa, Sobre e 404), o roteiro das bônus (bonus.css, em Todas as faixas) e, no Bloco 1, a nota "REDAÇÃO" da
    // abertura da capa (também em home.css, a Courier itálica que a home já carrega). O sinal de 2047
    // da TransPlanet passou para a Archivo (decisão do Igor). Nenhum outro lugar.
    expect(comNarrador.map((f) => f.replace(/\\/g, '/').split('/src/')[1]).sort()).toEqual([
      'components/FimDoDisco.astro',
      'components/ProximaFaixa.astro',
      'pages/404.astro',
      'pages/index.astro',
      'pages/sobre/index.astro',
      'styles/bonus.css',
      'styles/home.css',
    ]);
  });

  it('TC-01: a pré-carga é um arquivo só, a Archivo de peso variável, com até 35 KB', () => {
    const pre = ler(resolve('src/components/FontPreload.astro'));
    expect(pre.match(/rel="preload"/g)).toHaveLength(1);
    expect(pre).toContain('archivo-latin-wght-normal.woff2');
    expect(pre).not.toMatch(/import[^\n]*courier/i);
    const html = ler(join(dist, 'index.html'));
    const links = [...html.matchAll(/<link[^>]+rel="preload"[^>]+as="font"[^>]*>/g)].map((m) => m[0].match(/href="([^"]+)"/)![1]!);
    expect(links).toHaveLength(1);
    expect(statSync(join(dist, links[0]!)).size).toBeLessThanOrEqual(35_840);
  });

  it('BASE-11: o build não tem /fontes/ nem arquivo das fontes que saíram', () => {
    expect(existsSync(join(dist, 'fontes'))).toBe(false);
    expect(existsSync(resolve('src/pages/fontes.astro'))).toBe(false);
    const woff = files.filter((f) => /\.woff2?$/.test(f)).map((f) => f.split(/[\\/]/).pop()!);
    expect(woff.length).toBeGreaterThan(0);
    for (const f of woff) expect(f).toMatch(/^(archivo|courier-prime)-/);
    expect(ler(join(dist, 'sitemap-0.xml'))).not.toContain('/fontes/');
  });

  it('BASE-12: as licenças das duas fontes vão no build, inteiras, e o rodapé aponta para elas', () => {
    for (const [arquivo, familia] of [
      ['OFL-archivo.txt', 'Archivo Project Authors'],
      ['OFL-courier-prime.txt', 'Courier Prime Project Authors'],
    ] as const) {
      const txt = ler(join(dist, 'fonts', arquivo));
      expect(txt).toContain(familia);
      expect(txt).toContain('SIL OPEN FONT LICENSE Version 1.1');
      expect(txt).toContain('PERMISSION & CONDITIONS');
      expect(ler(join(dist, 'index.html'))).toContain(`href="/fonts/${arquivo}"`);
    }
    // É o texto do pacote instalado, sem redigir de memória.
    expect(ler(resolve('public/fonts/OFL-archivo.txt'))).toBe(ler(resolve('node_modules/@fontsource-variable/archivo/LICENSE')));
    expect(ler(resolve('public/fonts/OFL-courier-prime.txt'))).toBe(ler(resolve('node_modules/@fontsource/courier-prime/LICENSE')));
  });

  it('o OG usa a Archivo estática (900, 600, 500) e a tinta nova', () => {
    const og = ler(resolve('src/pages/og/[slug].png.ts'));
    for (const peso of [900, 600, 500]) expect(og).toContain(`archivo-latin-${peso}-normal.woff`);
    // A tinta do OG mora com o desenho, em src/lib/og.ts (OG-05).
    const desenho = ler(resolve('src/lib/og.ts'));
    expect(desenho).toContain("tinta: '#18110F'");
    expect(og + desenho).not.toMatch(/Plex|Archivo Black|#070707|courier-prime/);
    expect(ler(resolve('public/favicon.svg'))).toContain('#18110F');
  });

  it('o build tem CSS e nenhuma fonte vem de CDN externo', () => {
    expect(files.some((f) => f.endsWith('.css'))).toBe(true);
    for (const f of textFiles) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
    }
  });

  it('nenhum conteudo do build menciona noka', () => {
    for (const f of textFiles) {
      expect(readFileSync(f, 'utf8').toLowerCase(), f).not.toContain('noka');
    }
  });

  it('nenhum arquivo do build tem noka no nome', () => {
    expect(files.filter((f) => /noka/i.test(f))).toEqual([]);
  });

  it('as fontes do build sao woff2 locais com font-display swap', () => {
    expect(files.some((f) => f.endsWith('.woff2'))).toBe(true);
    const cssDoBuild = files
      .filter((f) => f.endsWith('.css'))
      .map((f) => readFileSync(f, 'utf8'))
      .join('\n');
    expect(cssDoBuild).toContain('font-display:swap');
    // Todo @font-face que baixa arquivo usa swap (a reserva local não baixa nada).
    for (const face of cssDoBuild.match(/@font-face\{[^}]*\}/g) ?? []) {
      if (face.includes('url(')) expect(face).toContain('font-display:swap');
    }
  });
});
