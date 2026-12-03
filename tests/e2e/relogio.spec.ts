import { expect, test, type Browser, type Page } from '@playwright/test';

/**
 * Bloco 3, passo 1 · Piraquê, "Rua de relógios" (spec-bloco3 §1 e §7.2): os 4 cartazes da fileira
 * do bloco 2, na ordem de sempre, em gabaritos de relógio de rua desenhados em traço (gabinete, visor
 * com o número da peça, poste). Desktop numa fileira dentro da margem, tablet 2 × 2, celular no
 * trilho de sempre. Nenhum cartaz ampliado; cores forçadas com as linhas do sistema.
 */

const URL = '/piraque/';
const MODULO = '[data-modulo="fileira"][data-moldura="relogio"]';
const LEGENDA = 'Formato proposto para relógio de rua. Não foi para os relógios.';
const ALTS = [
  'Cartaz da Piraquê: um biscoito de chocolate no lugar da lua cheia',
  'Cartaz da Piraquê: um biscoito de chocolate no centro de um círculo',
  'Cartaz da Piraquê com fundo vermelho e rosa',
  'Cartaz roxo',
];

async function abrir(
  browser: Browser,
  largura: number,
  altura: number,
  extra: { toque?: boolean; dpr?: number; reduz?: boolean } = {},
): Promise<Page> {
  const toque = extra.toque ?? false;
  const ctx = await browser.newContext({
    viewport: { width: largura, height: altura },
    hasTouch: toque,
    isMobile: toque,
    deviceScaleFactor: extra.dpr ?? 1,
    reducedMotion: extra.reduz ? 'reduce' : 'no-preference',
  });
  const page = await ctx.newPage();
  await page.goto(URL);
  await page.locator(MODULO).scrollIntoViewIfNeeded();
  return page;
}

/** Caixas das 4 figuras, sem a rolagem da página. */
const caixas = (page: Page) =>
  page.locator(`${MODULO} figure.peca`).evaluateAll((fs) =>
    fs.map((f) => {
      const r = f.getBoundingClientRect();
      return { top: r.top + scrollY, left: r.left, right: r.right, width: r.width, height: r.height };
    }),
  );

test.describe('Piraquê · rua de relógios', () => {
  test('1440 × 900: quatro relógios numa fileira, na ordem, dentro da margem, com a legenda do formato', async ({ browser }) => {
    const page = await abrir(browser, 1440, 900);
    const modulo = page.locator(MODULO);
    const figuras = modulo.locator('figure.peca[data-relogio]');
    await expect(figuras).toHaveCount(4);
    const alts = await figuras.locator('img').evaluateAll((is) => is.map((i) => i.getAttribute('alt') ?? ''));
    alts.forEach((a, i) => expect(a.startsWith(ALTS[i]!), a).toBe(true));

    const visores = modulo.locator('.relogio__visor');
    await expect(visores).toHaveText(['03', '04', '05', '06']);
    for (const v of await visores.all()) await expect(v).toHaveAttribute('aria-hidden', 'true');
    for (const p of await modulo.locator('.relogio__poste').all()) await expect(p).toHaveAttribute('aria-hidden', 'true');

    const cx = await caixas(page);
    for (const c of cx) {
      expect(Math.abs(c.top - cx[0]!.top)).toBeLessThanOrEqual(1);
      expect(Math.abs(c.height - cx[0]!.height)).toBeLessThanOrEqual(1);
    }
    const m = (await modulo.boundingBox())!;
    expect(m.x).toBeGreaterThanOrEqual(48);
    expect(m.x + m.width).toBeLessThanOrEqual(1392);
    // O desenho fica dentro do módulo (nada sangra).
    expect(Math.min(...cx.map((c) => c.left))).toBeGreaterThanOrEqual(m.x - 0.5);
    expect(Math.max(...cx.map((c) => c.right))).toBeLessThanOrEqual(m.x + m.width + 0.5);

    const legenda = modulo.locator('p.relogio__legenda');
    await expect(legenda).toHaveText(LEGENDA);
    const id = await legenda.getAttribute('id');
    await expect(modulo.locator('.trilho')).toHaveAttribute('aria-describedby', id!);
    await expect(page.getByRole('group', { name: '4 peças' })).toHaveAccessibleDescription(LEGENDA);
    await expect(modulo.locator('[data-badge]')).toHaveCount(0);

    // Desenho, não foto: linha de 2 px na cor do texto, sem sombra e sem fundo.
    const gabinete = await modulo.locator('.peca > .moldura').first().evaluate((el) => {
      const cs = getComputedStyle(el);
      return { borda: cs.borderTopWidth, estilo: cs.borderTopStyle, cor: cs.borderTopColor, texto: cs.color, sombra: cs.boxShadow, fundo: cs.backgroundImage };
    });
    expect(gabinete).toMatchObject({ borda: '2px', estilo: 'solid', sombra: 'none', fundo: 'none' });
    expect(gabinete.cor).toBe(gabinete.texto);
    await page.context().close();
  });

  for (const toque of [true, false]) {
    test(`820 × 1180 ${toque ? 'com toque' : 'com mouse'}: 2 × 2, cada relógio com metade do módulo`, async ({ browser }) => {
      const page = await abrir(browser, 820, 1180, { toque });
      const cx = await caixas(page);
      const m = (await page.locator(MODULO).boundingBox())!;
      expect(Math.abs(cx[0]!.top - cx[1]!.top)).toBeLessThanOrEqual(1);
      expect(Math.abs(cx[2]!.top - cx[3]!.top)).toBeLessThanOrEqual(1);
      expect(cx[2]!.top).toBeGreaterThan(cx[0]!.top + cx[0]!.height);
      for (const c of cx) {
        expect(c.width / m.width).toBeGreaterThanOrEqual(0.45);
        expect(c.width / m.width).toBeLessThanOrEqual(0.5);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.context().close();
    });
  }

  test('390 × 844 com toque: o trilho rola por dentro, a página não; o Tab traz o segundo relógio inteiro', async ({ browser }) => {
    // Sem o balanço (M5) só para medir as caixas sem giro; o trilho e o foco são os de sempre.
    const page = await abrir(browser, 390, 844, { toque: true, reduz: true });
    const trilho = page.locator(`${MODULO} .trilho`);
    expect(await trilho.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const dentro = await page.locator(`${MODULO} figure.peca`).evaluateAll((fs) =>
      fs.every((f) => {
        const p = f.getBoundingClientRect();
        return ['.relogio__visor', '.relogio__poste'].every((s) => {
          const r = f.querySelector(s)!.getBoundingClientRect();
          return r.left >= p.left - 0.5 && r.right <= p.right + 0.5 && r.top >= p.top - 0.5 && r.bottom <= p.bottom + 0.5;
        });
      }),
    );
    expect(dentro).toBe(true);
    // A legenda do módulo vem depois das setas.
    const ordem = await page.locator(MODULO).evaluate((m) => [...m.children].map((c) => c.className || c.tagName));
    expect(ordem.at(-1)).toBe('relogio__legenda');

    const segundo = trilho.locator('a[data-vdp]').nth(1);
    await trilho.locator('a[data-vdp]').first().focus();
    await page.keyboard.press('Tab');
    await expect(segundo).toBeFocused();
    await expect
      .poll(() =>
        segundo.evaluate((a) => {
          const t = a.closest('.trilho')!.getBoundingClientRect();
          const f = a.closest('figure')!.getBoundingClientRect();
          return f.left >= t.left - 1 && f.right <= t.right + 1;
        }),
      )
      .toBe(true);
    await page.context().close();
  });

  test('320 × 700: o número cabe no visor e nada rola para o lado', async ({ browser }) => {
    const page = await abrir(browser, 320, 700, { toque: true });
    const cabem = await page.locator('.relogio__visor').evaluateAll((vs) => vs.every((v) => v.scrollWidth <= v.clientWidth));
    expect(cabem).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.context().close();
  });

  for (const [largura, altura, dpr, toque] of [
    [1440, 900, 2, false],
    [820, 1180, 2, true],
    [390, 844, 3, true],
  ] as const) {
    test(`sem ampliar e sem sobrar a ${largura} (DPR ${dpr}): o arquivo de 800`, async ({ browser }) => {
      const page = await abrir(browser, largura, altura, { toque, dpr });
      const figuras = page.locator(`${MODULO} figure.peca`);
      for (let i = 0; i < 4; i++) {
        const img = figuras.nth(i).locator('img');
        await img.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'center' }));
        await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
        const r = await img.evaluate((el: HTMLImageElement) => {
          const de800 = [...el.closest('picture')!.querySelectorAll('source, img')].flatMap((s) =>
            (s.getAttribute('srcset') ?? '')
              .split(',')
              .map((c) => c.trim().split(/\s+/))
              .filter(([, w]) => w === '800w')
              .map(([u]) => new globalThis.URL(u!, location.href).href),
          );
          return { atual: el.currentSrc, de800, largura: el.clientWidth };
        });
        // Sem sobrar: o navegador pediu o de 800, não o de 1200.
        expect(r.de800, r.atual).toContain(r.atual);
        // Sem ampliar: 800 px de arquivo cobrem o cartaz na tela vezes o DPR. (O naturalWidth de uma
        // imagem com srcset vem dividido pela densidade, por isso a conta usa a largura do arquivo.)
        expect(800).toBeGreaterThanOrEqual(r.largura * dpr * 0.98);
      }
      await page.context().close();
    });
  }

  test('cores forçadas: gabinete e visor com borda sólida de 2 px na cor do texto', async ({ browser }) => {
    const page = await abrir(browser, 1440, 900);
    await page.emulateMedia({ forcedColors: 'active' });
    for (const s of [`${MODULO} .peca > .moldura`, `${MODULO} .relogio__visor`]) {
      const b = await page.locator(s).first().evaluate((el) => {
        const cs = getComputedStyle(el);
        return { w: cs.borderTopWidth, estilo: cs.borderTopStyle, cor: cs.borderTopColor, texto: cs.color };
      });
      expect(b.w, s).toBe('2px');
      expect(b.estilo, s).toBe('solid');
      expect(b.cor, s).toBe(b.texto);
    }
    await page.context().close();
  });
});
