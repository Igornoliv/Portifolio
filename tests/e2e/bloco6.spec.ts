import { expect, test, type Browser, type Page } from '@playwright/test';

/**
 * Bloco 6. Item 1: no toque a 1024 (iPad Pro), a prova, o apoio e o CTA descem para o pé da capa da
 * home; a 820 e 768, no mouse e no celular nada muda. Item 2: no toque a partir de 48rem, as duas
 * fichas de cada fileira do Lado B ficam na mesma altura (subgrid, só onde o navegador suporta).
 */

async function abrir(browser: Browser, largura: number, altura: number, toque: boolean): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, hasTouch: toque, isMobile: toque });
  const page = await ctx.newPage();
  await page.goto('/');
  return page;
}

const caixa = async (page: Page, seletor: string) => (await page.locator(seletor).first().boundingBox())!;

test.describe('Item 1 · capa da home no toque a 1024', () => {
  for (const [largura, altura] of [
    [1024, 1366],
    [1024, 768],
  ] as const) {
    test(`${largura}×${altura} com toque: prova, apoio e CTA no pé da capa, a chamada em cima`, async ({ browser }) => {
      const page = await abrir(browser, largura, altura, true);
      const capa = await caixa(page, '[data-capa-home]');
      const h1 = await caixa(page, '#capa');
      const prova = await caixa(page, '[data-capa-prova]');
      const apoio = await caixa(page, '[data-capa-apoio]');
      const cta = await caixa(page, '[data-capa-cta]');
      // Embaixo do CTA sobra só o respiro da capa (pb-8 e a borda de 4 px): nada de vão.
      expect(capa.y + capa.height - (cta.y + cta.height)).toBeLessThanOrEqual(40);
      // A ordem continua: prova, apoio, CTA, na coluna da direita.
      expect(prova.y + prova.height).toBeLessThanOrEqual(apoio.y + 0.5);
      expect(apoio.y + apoio.height).toBeLessThanOrEqual(cta.y + 0.5);
      expect(prova.x).toBeGreaterThan(h1.x + h1.width / 2);
      // A chamada fica no alto (logo abaixo do IGOR✳), e a capa inteira na primeira tela.
      const logo = await caixa(page, '[data-capa-logo]');
      expect(h1.y - (logo.y + logo.height)).toBeLessThanOrEqual(60);
      expect(capa.y + capa.height).toBeLessThanOrEqual(altura + 0.5);
      // Alvos de toque.
      expect(cta.height).toBeGreaterThanOrEqual(44);
      expect(prova.height).toBeGreaterThanOrEqual(44);
      await page.context().close();
    });
  }

  test('1024×1366 com mouse: a prova segue no alto, ao lado da chamada (nada muda)', async ({ browser }) => {
    const page = await abrir(browser, 1024, 1366, false);
    const h1 = await caixa(page, '#capa');
    const prova = await caixa(page, '[data-capa-prova]');
    const capa = await caixa(page, '[data-capa-home]');
    const cta = await caixa(page, '[data-capa-cta]');
    expect(prova.y).toBeLessThan(h1.y + h1.height);
    // Com mouse a capa tem a altura do conteúdo, não a da tela.
    expect(capa.y + capa.height).toBeLessThan(1366 / 2 + 100);
    expect(capa.y + capa.height - (cta.y + cta.height)).toBeLessThanOrEqual(40);
    await page.context().close();
  });

  test('820 e 768 com toque: a grade de baixo continua em duas colunas, com a prova ao lado do apoio', async ({ browser }) => {
    for (const [largura, altura] of [
      [820, 1180],
      [768, 1024],
    ] as const) {
      const page = await abrir(browser, largura, altura, true);
      // Bloco 8: abaixo de 64rem a capa não estica até o pé da tela; a grade fica no tamanho do conteúdo.
      const grade = await page.locator('[data-capa-prova]').evaluate((el) => getComputedStyle(el.closest('.grid')!).alignContent);
      expect(grade, `${largura}`).toBe('normal');
      const prova = await caixa(page, '[data-capa-prova]');
      const apoio = await caixa(page, '[data-capa-apoio]');
      expect(Math.abs(prova.y - apoio.y), `${largura}`).toBeLessThanOrEqual(0.5);
      await page.context().close();
    }
  });
});

test.describe('Item 2 · Lado B com as fichas alinhadas no toque', () => {
  for (const [largura, altura] of [
    [820, 1180],
    [768, 1024],
    [1024, 1366],
  ] as const) {
    test(`${largura}×${altura} com toque: nomes e peças de cada fileira na mesma altura; a letra da frase igual`, async ({ browser }) => {
      const page = await abrir(browser, largura, altura, true);
      const suporta = await page.evaluate(() => CSS.supports('grid-template-rows', 'subgrid'));
      test.skip(!suporta, 'sem subgrid o Lado B fica como era');
      const faixas = await page.locator('.muro__faixa[data-muro="B"]').evaluateAll((els) =>
        els.map((el) => {
          const topo = (s: string) => el.querySelector(s)!.getBoundingClientRect().top + scrollY;
          const cs = getComputedStyle(el);
          const util = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
          return {
            celula: el.getBoundingClientRect().top + scrollY,
            nome: topo('.muro__nome'),
            peca: topo('[data-capa-foto]'),
            linhas: (cs.gridTemplateRows ?? '').startsWith('subgrid'),
            // A letra da frase continua medida pela largura útil da célula (o cqi não mudou).
            letra: [...el.querySelectorAll<HTMLElement>('.muro__linha')].map(
              (l) => parseFloat(getComputedStyle(l).fontSize) - (parseFloat(l.style.getPropertyValue('--f')) * util) / 100,
            ),
          };
        }),
      );
      expect(faixas.length).toBeGreaterThan(0);
      expect(faixas.length % 2).toBe(0);
      for (const f of faixas) {
        expect(f.linhas).toBe(true);
        for (const d of f.letra) expect(Math.abs(d)).toBeLessThanOrEqual(0.05);
      }
      for (let i = 0; i < faixas.length; i += 2) {
        const [a, b] = [faixas[i]!, faixas[i + 1]!];
        const fileira = `fileira ${i / 2 + 1}`;
        expect(Math.abs(b.celula - a.celula), `${fileira}: célula`).toBeLessThanOrEqual(0.5);
        expect(Math.abs(b.nome - a.nome), `${fileira}: nome`).toBeLessThanOrEqual(0.5);
        expect(Math.abs(b.peca - a.peca), `${fileira}: peça`).toBeLessThanOrEqual(0.5);
        // O nome vem depois da frase mais alta da fileira e antes da peça.
        expect(a.nome, fileira).toBeLessThan(a.peca);
      }
      await page.context().close();
    });
  }

  test('1440 com mouse: o Lado B segue como era (faixa em coluna flex, contêiner da letra na faixa)', async ({ browser }) => {
    const page = await abrir(browser, 1440, 900, false);
    const estilos = await page.locator('.muro__faixa[data-muro="B"]').evaluateAll((els) =>
      els.map((el) => ({ display: getComputedStyle(el).display, contem: getComputedStyle(el).containerType })),
    );
    for (const e of estilos) expect(e).toEqual({ display: 'flex', contem: 'inline-size' });
    await page.context().close();
  });

  test('390 com toque: no celular o Lado B segue em uma coluna, sem subgrid', async ({ browser }) => {
    const page = await abrir(browser, 390, 844, true);
    const displays = await page.locator('.muro__faixa[data-muro="B"]').evaluateAll((els) => els.map((el) => getComputedStyle(el).display));
    for (const d of displays) expect(d).toBe('flex');
    await page.context().close();
  });
});
