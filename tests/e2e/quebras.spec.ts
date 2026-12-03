import { expect, test } from '@playwright/test';
import { publishedInOrder } from './routes';

/** Auditoria de 02/12/2026: nenhum título parte uma palavra, em nenhuma largura. */
const partidas = (els: Element[]) => {
  const fora: string[] = [];
  for (const el of els) {
    const nos = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let no = nos.nextNode(); no; no = nos.nextNode()) {
      if ((no.parentElement as Element).closest('.sr-only')) continue;
      for (const m of (no.textContent ?? '').matchAll(/[^\s-]+/g)) {
        const r = document.createRange();
        r.setStart(no, m.index!);
        r.setEnd(no, m.index! + m[0].length);
        const tops = [...r.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top / 4));
        if (new Set(tops).size > 1) fora.push(m[0]);
      }
    }
  }
  return fora;
};

for (const largura of [320, 360, 390, 768, 820, 1024]) {
  test(`${largura} px: h1 e h2 das faixas e do Sobre sem palavra partida`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: largura, height: 900 });
    for (const rota of [...publishedInOrder().map((c) => `/${c.slug}/`), '/sobre/']) {
      await page.goto(rota);
      await page.evaluate(() => document.fonts.ready);
      expect(await page.locator('main :is(h1, h2):visible').evaluateAll(partidas), rota).toEqual([]);
    }
  });
}

for (const largura of [1024, 1280, 1366, 1440]) {
  test(`${largura} px: a chamada da capa tem três linhas`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 900 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const alturas = await page.locator('.bordao__linha').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight))));
    expect(alturas).toEqual([1, 1, 1]);
  });
}

test('na impressão, os takes saem riscados e legíveis', async ({ page }) => {
  await page.goto('/petfishing/');
  await page.emulateMedia({ media: 'print', reducedMotion: 'no-preference' });
  // Bloco 4: a caneta some na impressão (o navegador não imprime o fundo dela) e o <del> volta ao
  // line-through.
  const canetas = await page.locator('.take .caneta').evaluateAll((els) => els.map((el) => getComputedStyle(el).display));
  expect(canetas.length).toBeGreaterThan(0);
  for (const d of canetas) expect(d).toBe('none');
  const dels = await page.locator('del.take__texto').evaluateAll((els) => els.map((el) => getComputedStyle(el).textDecorationLine));
  expect(dels.length).toBeGreaterThan(0);
  for (const l of dels) expect(l).toContain('line-through');
});
