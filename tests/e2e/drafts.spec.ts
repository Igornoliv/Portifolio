import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';
import { draftLeaks } from '../setup/draft-guard';
import { allCases, fixtureCases } from './routes';

// Roda no projeto "analytics": o build de teste (dist-analytics) inclui o rascunho fictício de
// tests/fixtures/cases (PORTFOLIO_FIXTURES=1). Os rascunhos reais moram fora do repositório.
// A faixa-de-teste (draft: false) é publicada nesse build de propósito: não entra na lista.
// O 301 de /jump-odds/ é testado em redirects.spec.
const drafts = [...allCases().filter((c) => c.draft), ...fixtureCases().filter((c) => c.draft)];

test('existem rascunhos para conferir (a fixture)', () => {
  expect(drafts.map((d) => d.slug)).toContain('rascunho-de-teste');
});

for (const route of ['/', '/trabalhos/']) {
  test(`nenhum rascunho aparece em ${route}`, async ({ page }) => {
    await page.goto(route);
    const hrefs = await page.locator('a[href]').evaluateAll((els) => els.map((e) => e.getAttribute('href')));
    // Só os links: uma frase de rascunho pode aparecer de propósito nas Faixas bônus (ex.: EA FC).
    for (const d of drafts) expect(hrefs, d.slug).not.toContain(`/${d.slug}/`);
    const caseHeadings = await page.locator('main [data-case-card] h2, main [data-case-card] h3').allInnerTexts();
    expect(caseHeadings.length).toBeGreaterThan(0);
    // O título do card agora traz o nome público dentro do nome completo do link (em sr-only).
    for (const d of drafts) expect(caseHeadings.join(' | ').toLowerCase(), d.slug).not.toContain(d.nome.toLowerCase());
  });
}

test('nenhum rascunho aparece no sitemap', async ({ request }) => {
  const index = await request.get('/sitemap-index.xml');
  expect(index.status()).toBe(200);
  const locs = [...(await index.text()).matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => new URL(m[1]!).pathname);
  expect(locs.length).toBeGreaterThan(0);
  let all = '';
  for (const loc of locs) all += await (await request.get(loc)).text();
  expect(all).toContain('/transplanet/');
  for (const d of drafts) expect(all, d.slug).not.toContain(`/${d.slug}/`);
});

test('rascunhos não têm página, og:image nem entrada no llms.txt', async ({ request }) => {
  const llms = await (await request.get('/llms.txt')).text();
  for (const d of drafts) {
    expect((await request.get(`/${d.slug}/`)).status(), d.slug).toBe(404);
    expect((await request.get(`/og/${d.slug}.png`)).status(), d.slug).toBe(404);
    expect(llms, d.slug).not.toContain(`/${d.slug}/`);
  }
});

test.describe('arquivos do build', () => {
  test.skip(!!process.env.BASE_URL, 'confere dist/ local; com BASE_URL não há build local');

  test('dist/ (produção) não tem nada de rascunho nem da fixture', () => {
    expect(draftLeaks(resolve('dist'))).toEqual([]);
  });

  test('controle positivo: o guarda acha a mídia da fixture no build de teste', () => {
    const leaks = draftLeaks(resolve('dist-analytics'));
    expect(leaks.some((l) => l.includes('rascunho-de-teste-capa'))).toBe(true);
  });
});
