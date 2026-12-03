import { expect, test, type Page } from '@playwright/test';

// Bloco 1, passo 3 (EXP-04): a agulha de leitura. Um segundo fio dentro da barra de faixas, papel
// sobre tinta, que cresce da esquerda para a direita conforme a faixa toca e enche quando o
// <article data-case> termina. Só CSS (animation-timeline); some com "reduzir movimento", na tela
// baixa e sem suporte. Só existe nos cases.

const CASE = '/the-seat-issue/';

const suporta = (page: Page) => page.evaluate(() => CSS.supports('animation-timeline: scroll()'));
const fio = (page: Page) =>
  page.locator('#faixas-nav .agulha__fio').evaluate((el: HTMLElement) => ({
    e: new DOMMatrix(getComputedStyle(el).transform).e,
    largura: el.offsetWidth,
  }));
const rolarPara = (page: Page, y: number) => page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
/** As duas pontas da faixa: o topo do artigo no topo da tela; o pé do artigo no topo da barra. */
const pontas = (page: Page) =>
  page.evaluate(() => {
    const a = document.querySelector('[data-case]')!.getBoundingClientRect();
    const barra = document.querySelector('#faixas-nav')!.getBoundingClientRect();
    return { inicio: a.top + scrollY, fim: a.bottom + scrollY - barra.top };
  });

test.describe('EXP-04 · agulha de leitura', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('1440×900: aparece dentro da barra, sem cobrir nada, e no topo da faixa está vazia', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(CASE);
    test.skip(!(await suporta(page)), 'o navegador não tem animation-timeline: sem agulha, a barra fica como sempre');
    const agulha = page.locator('#faixas-nav .agulha');
    await expect(agulha).toHaveCount(1);
    await expect(agulha).toHaveAttribute('aria-hidden', 'true');
    expect(await agulha.evaluate((el) => getComputedStyle(el).display)).toBe('block');
    // Dentro da barra: logo abaixo do fio claro (2 px de tinta entre os dois) e sem pegar clique.
    const caixa = await page.evaluate(() => {
      const a = document.querySelector('#faixas-nav .agulha')!;
      const b = document.querySelector('#faixas-nav')!.getBoundingClientRect();
      const r = a.getBoundingClientRect();
      return { topo: r.top - b.top, base: r.bottom, barraBase: b.bottom, esq: r.left, dir: r.right, larg: innerWidth, ponteiro: getComputedStyle(a).pointerEvents };
    });
    expect(caixa.topo).toBe(4);
    expect(caixa.base).toBeLessThanOrEqual(caixa.barraBase);
    expect(caixa.esq).toBe(0);
    expect(caixa.dir).toBe(caixa.larg);
    expect(caixa.ponteiro).toBe('none');
    await expect.poll(async () => {
      const f = await fio(page);
      return Math.abs(f.e + f.largura);
    }).toBeLessThanOrEqual(2);
  });

  test('1440×900: no meio da faixa, meio cheia; no fim do artigo, cheia; e volta ao subir', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(CASE);
    test.skip(!(await suporta(page)), 'o navegador não tem animation-timeline');
    const { inicio, fim } = await pontas(page);
    expect(fim).toBeGreaterThan(inicio);

    await rolarPara(page, (inicio + fim) / 2);
    await expect.poll(async () => {
      const f = await fio(page);
      return f.e / f.largura;
    }).toBeGreaterThan(-0.7);
    const meio = await fio(page);
    expect(meio.e / meio.largura).toBeLessThan(-0.3);

    await rolarPara(page, fim + 10);
    await expect.poll(async () => Math.abs((await fio(page)).e)).toBeLessThanOrEqual(2);

    // É medidor, não gesto: subindo, esvazia de novo.
    await rolarPara(page, 0);
    await expect.poll(async () => {
      const f = await fio(page);
      return Math.abs(f.e + f.largura);
    }).toBeLessThanOrEqual(2);
  });

  for (const [w, h, ponta] of [
    [1440, 900, true],
    [820, 1180, false],
    [390, 844, false],
  ] as const) {
    test(`${w}×${h}: o fio aparece; a ponta ${ponta ? 'existe (desktop)' : 'não existe'}`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto(CASE);
      test.skip(!(await suporta(page)), 'o navegador não tem animation-timeline');
      const m = await page.locator('#faixas-nav .agulha__fio').evaluate((el: HTMLElement) => ({
        display: getComputedStyle(el.parentElement!).display,
        altura: el.offsetHeight,
        ponta: getComputedStyle(el, '::after').content,
      }));
      expect(m.display).toBe('block');
      expect(m.altura).toBe(2);
      if (ponta) expect(m.ponta).not.toBe('none');
      else expect(m.ponta).toBe('none');
    });
  }

  test('em tela baixa (1280×460), a barra deixa de ser fixa e a agulha não aparece', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 460 });
    await page.goto(CASE);
    expect(await page.locator('#faixas-nav .agulha').evaluate((el) => getComputedStyle(el).display)).toBe('none');
  });

  test('com cores forçadas, o fio é CanvasText', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'no-preference' });
    await page.goto(CASE);
    test.skip(!(await suporta(page)), 'o navegador não tem animation-timeline');
    const cores = await page.evaluate(() => {
      const ref = document.createElement('div');
      ref.style.cssText = 'forced-color-adjust:none;background:CanvasText';
      document.body.append(ref);
      const esperado = getComputedStyle(ref).backgroundColor;
      ref.remove();
      const el = document.querySelector('#faixas-nav .agulha__fio')!;
      return { esperado, fio: getComputedStyle(el).backgroundColor, ponta: getComputedStyle(el, '::after').backgroundColor };
    });
    expect(cores.fio).toBe(cores.esperado);
    expect(cores.ponta).toBe(cores.esperado);
  });
});

test.describe('EXP-04 · com "reduzir movimento"', () => {
  test.use({ reducedMotion: 'reduce' });

  test('a agulha não aparece', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(CASE);
    expect(await page.locator('#faixas-nav .agulha').evaluate((el) => getComputedStyle(el).display)).toBe('none');
  });
});

test('EXP-04 · fora dos cases não existe agulha', async ({ page }) => {
  for (const rota of ['/', '/trabalhos/', '/sobre/', '/contato/']) {
    await page.goto(rota, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.agulha'), rota).toHaveCount(0);
  }
});
