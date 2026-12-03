import { expect, test, type Page } from '@playwright/test';
import { formatos } from '../../src/content/formatos';
import { publishedInOrder } from './routes';

// Bloco 1, passo 3 (NAV-09): o índice por formato em /trabalhos/. Entre a lista completa e a
// parede de capas, sempre à vista, só links, sem JS. Os dados e as provas estão em
// src/content/formatos.ts (conferidas em tests/unit/formatos.test.ts).

const INDICE = '[data-indice-formatos]';

// Código de cada faixa (A1, B3) na ordem do disco, como em lib/cases.ts (buildTracks).
const porSlug = new Map<string, { code: string; nome: string }>();
const conta = { A: 0, B: 0 };
for (const c of publishedInOrder()) porSlug.set(c.slug, { code: `${c.side}${++conta[c.side]}`, nome: c.nome });
const esperado = formatos
  .map((f) => ({ nome: f.nome, links: f.faixas.filter((x) => porSlug.has(x.slug)).map((x) => ({ href: `/${x.slug}/`, texto: `${porSlug.get(x.slug)!.code} · ${porSlug.get(x.slug)!.nome}` })) }))
  .filter((g) => g.links.length > 0);

const lerIndice = (page: Page) =>
  page.locator(INDICE).evaluate((s) =>
    [...s.querySelectorAll('dl > div')].map((g) => ({
      nome: g.querySelector('dt')!.textContent!.trim(),
      links: [...g.querySelectorAll('dd a')].map((a) => ({ href: a.getAttribute('href')!, texto: a.textContent!.replace(/\s+/g, ' ').trim() })),
    })),
  );

test.describe('NAV-09 · índice por formato', () => {
  test('1440: entre a lista e as capas, h2 "Por formato", formatos na ordem e cada link com código e nome', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/trabalhos/');
    const indice = page.locator(INDICE);
    await expect(indice).toHaveCount(1);
    const ordem = await page.evaluate((sel) => {
      const i = document.querySelector(sel)!;
      const depois = (a: Element, b: Element) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      return { depoisDaLista: depois(document.querySelector('#faixas')!, i), antesDasCapas: depois(i, document.querySelector('[data-parede-capas]')!) };
    }, INDICE);
    expect(ordem).toEqual({ depoisDaLista: true, antesDasCapas: true });
    await expect(indice.getByRole('heading', { level: 2 })).toHaveText('Por formato');
    expect(await indice.getAttribute('aria-labelledby')).toBe('por-formato');
    await expect(indice.locator('p').first()).toHaveText('Para ir direto ao tipo de peça. Cada faixa entra só no formato que o próprio case nomeia.');
    expect(await lerIndice(page)).toEqual(esperado);
    // Nove formatos e 30 links (A5 só na lista completa, logo acima).
    expect(esperado).toHaveLength(9);
    await expect(indice.locator('a')).toHaveCount(30);
    // Três colunas no desktop.
    const colunas = await indice.locator('dl').evaluate((dl) => getComputedStyle(dl).gridTemplateColumns.split(' ').length);
    expect(colunas).toBe(3);
  });

  for (const [w, cols] of [[820, 2], [390, 1]] as const) {
    test(`${w}: ${cols} coluna(s)`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto('/trabalhos/');
      const n = await page.locator(`${INDICE} dl`).evaluate((dl) => getComputedStyle(dl).gridTemplateColumns.split(' ').length);
      expect(n).toBe(cols);
    });
  }
});

test.describe('NAV-09 · índice no toque', () => {
  test.use({ hasTouch: true });

  for (const w of [320, 390, 820]) {
    test(`${w}: sem rolagem lateral, e todo link do índice tem pelo menos 44 px de altura`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 800 });
      await page.goto('/trabalhos/');
      const lados = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, janela: innerWidth }));
      expect(lados.scroll).toBeLessThanOrEqual(lados.janela);
      const alturas = await page.locator(`${INDICE} a`).evaluateAll((as) => as.map((a) => ({ t: a.textContent!.trim(), h: a.getBoundingClientRect().height, dir: a.getBoundingClientRect().right })));
      expect(alturas).toHaveLength(30);
      for (const a of alturas) {
        expect(a.h, a.t).toBeGreaterThanOrEqual(44);
        expect(a.dir, a.t).toBeLessThanOrEqual(w);
      }
    });
  }
});

test.describe('NAV-09 · sem JS', () => {
  test.use({ javaScriptEnabled: false });

  test('o índice está lá, igual', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/trabalhos/');
    expect(await lerIndice(page)).toEqual(esperado);
  });
});
