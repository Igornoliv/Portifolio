import { expect, test, type Page } from '@playwright/test';

// Bloco 1, passo 1 (EXP-01, EXP-02, MOM-02 v2): a caneta no Sobre. O nome na linha do autor fica
// entre os créditos e o h2, a caneta passa uma vez (scripts/visto.ts) e, sem JS, com cores
// forçadas ou já na tela, o nome aparece assinado. No tablet, o Sobre empilha.

const NOME = '[data-creditos-autor] .creditos__nome';
const CANETA = `${NOME} .caneta`;

const estadoDaCaneta = (page: Page) =>
  page.locator(CANETA).evaluate((el: HTMLElement) => {
    const svg = el.querySelector('svg')!;
    return {
      visto: el.dataset.visto ?? null,
      janela: new DOMMatrix(getComputedStyle(el).transform).isIdentity,
      tinta: new DOMMatrix(getComputedStyle(svg).transform).isIdentity,
      anims: [el, svg].reduce((s, e) => s + e.getAnimations().length, 0),
    };
  });

for (const [w, h] of [[1440, 900], [820, 1180], [390, 844], [320, 640]] as const) {
  test(`Sobre ${w}×${h}: o nome fica entre os créditos (14 px) e o h2, numa linha só`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/sobre/');
    await page.evaluate(() => document.fonts.ready);
    const tam = await page.evaluate((nome) => {
      const px = (s: string) => parseFloat(getComputedStyle(document.querySelector(s)!).fontSize);
      return { nome: px(nome), h2: px('#sessoes-titulo'), creditos: px('[data-creditos] > li') };
    }, NOME);
    expect(tam.creditos).toBe(14);
    expect(tam.nome).toBeGreaterThan(tam.creditos);
    expect(tam.nome).toBeLessThan(tam.h2);
    // "IGOR OLIVEIRA" numa linha e dentro da coluna (nada de rolagem lateral).
    const caixa = await page.locator(NOME).evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { altura: r.height, fonte: parseFloat(getComputedStyle(el).fontSize), direita: r.right };
    });
    expect(caixa.altura).toBeLessThan(caixa.fonte * 1.6);
    expect(caixa.direita).toBeLessThanOrEqual(w);
  });
}

test.describe('com movimento', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('chegando direto em /sobre/#sessoes, com a linha na tela: já assinado, sem gesto', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/sobre/#sessoes');
    await expect(page.locator(CANETA)).toHaveAttribute('data-visto', 'pronto');
    // A linha está mesmo na tela.
    const r = await page.locator('[data-creditos-autor]').evaluate((el) => el.getBoundingClientRect().toJSON());
    expect(r.bottom).toBeLessThanOrEqual(900);
    expect(r.top).toBeGreaterThanOrEqual(0);
    expect(await estadoDaCaneta(page)).toEqual({ visto: 'pronto', janela: true, tinta: true, anims: 0 });
  });

  test('cores forçadas: a caneta some e o nome ganha sublinhado comum', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto('/sobre/');
    expect(await page.locator(CANETA).evaluate((el) => getComputedStyle(el).display)).toBe('none');
    expect(await page.locator(NOME).evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe('underline');
  });

  test('impressão: o nome sai assinado, sem gesto pela metade', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/sobre/');
    await expect(page.locator(CANETA)).toHaveAttribute('data-visto', 'nao');
    await page.emulateMedia({ media: 'print' });
    const e = await estadoDaCaneta(page);
    expect({ janela: e.janela, tinta: e.tinta, anims: e.anims }).toEqual({ janela: true, tinta: true, anims: 0 });
  });
});

test.describe('sem JS', () => {
  test.use({ javaScriptEnabled: false, reducedMotion: 'no-preference' });

  test('nada é marcado e o nome aparece assinado', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/sobre/');
    await page.locator('[data-creditos-autor]').scrollIntoViewIfNeeded();
    expect(await estadoDaCaneta(page)).toEqual({ visto: null, janela: true, tinta: true, anims: 0 });
    expect(await page.locator(CANETA).evaluate((el) => getComputedStyle(el).display)).toBe('block');
  });
});

test('Sobre no tablet (820×1180): nada gruda, frase e foto lado a lado, o texto embaixo', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto('/sobre/');
  await page.evaluate(() => document.fonts.ready);
  const m = await page.locator('[data-sobre-esquerda]').evaluate((el) => {
    const s = getComputedStyle(el);
    const caixa = (q: string) => document.querySelector(q)!.getBoundingClientRect();
    return {
      position: s.position,
      display: s.display,
      frase: caixa('[data-sobre-frase]').toJSON(),
      foto: el.querySelector('[data-foto-sobre]')!.getBoundingClientRect().toJSON(),
      esquerda: el.getBoundingClientRect().toJSON(),
      ficha: caixa('[data-ficha-igor]').toJSON(),
      fraseTam: parseFloat(getComputedStyle(document.querySelector('[data-sobre-frase]')!).fontSize),
    };
  });
  expect(m.position).toBe('static');
  expect(m.display).toBe('grid');
  // A foto à direita da frase (a cópia é inclinada em -2°: uma folga de alguns px).
  expect(m.foto.left).toBeGreaterThanOrEqual(m.frase.right - 8);
  // A ficha começa abaixo da coluna da esquerda, na largura inteira.
  expect(m.ficha.top).toBeGreaterThanOrEqual(m.esquerda.bottom);
  expect(m.ficha.width).toBeGreaterThan(820 * 0.8);
  expect(m.fraseTam).toBeGreaterThanOrEqual(28);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});
