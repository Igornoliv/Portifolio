import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';

/**
 * Bloco 3, passo 2 · The Seat Issue, "A câmera fica" (spec-bloco3 §2 e §7.2). Na peça 07 / 12
 * (arquivo 10, banheiro de ônix e nogueira), um véu com furo no contorno da tampa (o da peça 14)
 * parte do quadro inteiro, fecha no assento, segura e some, uma vez, em 1.800 ms, quando o topo da
 * tampa entra na tela. No fim, a peça limpa, igual para todos. Sem véu com "reduzir movimento", sem
 * JS, já na tela ao carregar, em cores forçadas e na impressão. A leitura do código está em
 * tests/unit/interacoes.test.ts (6 a 10).
 */

const URL = '/the-seat-issue/';
const PECA = '[data-peca="7"]';
const ALVO = `${PECA} .veu__alvo`;
const PANO = `${PECA} .veu__pano`;

async function abrir(
  browser: Browser,
  largura: number,
  altura: number,
  extra: { toque?: boolean; reduz?: boolean; js?: boolean } = {},
): Promise<Page> {
  const toque = extra.toque ?? false;
  const ctx = await browser.newContext({
    viewport: { width: largura, height: altura },
    hasTouch: toque,
    isMobile: toque,
    reducedMotion: extra.reduz ? 'reduce' : 'no-preference',
    javaScriptEnabled: extra.js ?? true,
  });
  const page = await ctx.newPage();
  await page.goto(URL);
  return page;
}

/** Espera o visto.ts marcar o alvo (quadro a quadro). */
const esperarMarca = (alvo: Locator, valor: string) =>
  alvo.evaluate(
    (el: HTMLElement, v) =>
      new Promise<void>((pronto) => {
        const olhar = () => (el.dataset.revela === v ? pronto() : requestAnimationFrame(olhar));
        olhar();
      }),
    valor,
  );

/**
 * Rola aos poucos até o alvo virar `sim`. No mesmo quadro em que a marca chega, lê onde está o topo
 * do alvo e a animação do pano, pausa a animação a 990 ms (o fim do fechamento) e lê o pano ali.
 */
const rolarAteOGesto = (page: Page) =>
  page.evaluate(
    ([alvoSel, panoSel]) =>
      new Promise<{
        topo: number;
        altura: number;
        animacoes: { nome: string; vezes: number; duracao: number; fill: string }[];
        aos990: { transform: string; opacidade: string };
      }>((pronto, falha) => {
        const alvo = document.querySelector<HTMLElement>(alvoSel)!;
        const pano = document.querySelector<HTMLElement>(panoSel)!;
        let passos = 0;
        const quadro = () => {
          if (alvo.dataset.revela === 'sim') {
            const topo = alvo.getBoundingClientRect().top;
            const as = pano.getAnimations();
            const animacoes = as.map((a) => {
              const t = a.effect!.getTiming();
              return {
                nome: (a as CSSAnimation).animationName,
                vezes: Number(t.iterations),
                duracao: Number(t.duration),
                fill: String(t.fill),
              };
            });
            as.forEach((a) => {
              a.pause();
              a.currentTime = 990;
            });
            const s = getComputedStyle(pano);
            const aos990 = { transform: s.transform, opacidade: s.opacity };
            as.forEach((a) => a.play());
            pronto({ topo, altura: innerHeight, animacoes, aos990 });
            return;
          }
          if (++passos > 2000) return falha(new Error('o véu não disparou'));
          if (passos % 2 === 0) scrollBy({ top: 24, behavior: 'instant' });
          requestAnimationFrame(quadro);
        };
        requestAnimationFrame(quadro);
      }),
    [ALVO, PANO] as const,
  );

const animacoesDo = (l: Locator) => l.evaluate((el) => el.getAnimations().length);
const acabar = (l: Locator) => l.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => undefined));
const estiloDo = (l: Locator) =>
  l.evaluate((el) => {
    const s = getComputedStyle(el);
    return { visibilidade: s.visibility, opacidade: s.opacity, transform: s.transform };
  });

/** O fluxo inteiro do gesto, igual no desktop e no celular. */
async function gestoUmaVez(page: Page) {
  const alvo = page.locator(ALVO);
  const pano = page.locator(PANO);
  await esperarMarca(alvo, 'nao');
  expect((await estiloDo(pano)).visibilidade).toBe('hidden');

  const g = await rolarAteOGesto(page);
  // O topo do alvo (o topo da tampa) já está acima do pé da raiz do observador (88% da tela).
  expect(g.topo).toBeLessThan(g.altura * 0.88);
  expect(g.animacoes).toEqual([{ nome: 'veu-fecha', vezes: 1, duracao: 1800, fill: 'backwards' }]);
  // Aos 990 ms o furo já fechou no assento (escala 1) e o véu ainda está inteiro.
  expect(g.aos990.transform).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
  expect(g.aos990.opacidade).toBe('1');

  await acabar(pano);
  expect((await estiloDo(pano)).opacidade).toBe('0');
  expect(await animacoesDo(pano)).toBe(0);

  // Subir e descer de novo: continua "sim" e nada toca outra vez.
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(150);
  await alvo.scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  await expect(alvo).toHaveAttribute('data-revela', 'sim');
  expect(await animacoesDo(pano)).toBe(0);
}

test.describe('Seat Issue · a câmera fica', () => {
  test('1 · 1440 × 900: o véu fecha no assento uma vez, quando a tampa entra na tela, e a peça termina limpa', async ({ browser }) => {
    const page = await abrir(browser, 1440, 900);
    await gestoUmaVez(page);
  });

  test('2 · a imagem da peça do véu não abre na rolagem; a vizinha (14) abre como sempre', async ({ browser }) => {
    const page = await abrir(browser, 1440, 900);
    await page.locator(PECA).scrollIntoViewIfNeeded();
    const nome = (sel: string) => page.locator(sel).evaluate((el) => getComputedStyle(el).animationName);
    expect(await nome(`${PECA} .quadro img`)).toBe('none');
    const temView = await page.evaluate(() => CSS.supports('animation-timeline: view()'));
    if (temView) expect(await nome('[data-peca="8"] .quadro img')).toBe('encarte-abre');
  });

  test('3 · o véu não pega o clique: o centro do assento é o link, e o Ver de perto abre a imagem limpa', async ({ browser }) => {
    const page = await abrir(browser, 1440, 900);
    const quadro = page.locator(`${PECA} a.quadro`);
    await quadro.scrollIntoViewIfNeeded();
    const ponto = await quadro.evaluate((a) => {
      const r = a.getBoundingClientRect();
      const x = r.left + r.width * 0.47;
      const y = r.top + r.height * 0.8;
      const el = document.elementFromPoint(x, y);
      return { x, y, noLink: !!el?.closest(`a.quadro`) && el.closest('[data-peca]')?.getAttribute('data-peca') === '7' };
    });
    expect(ponto.noLink).toBe(true);
    await page.mouse.click(ponto.x, ponto.y);
    const janela = page.locator('[data-ver-de-perto]');
    await expect(janela).toHaveJSProperty('open', true);
    const href = (await quadro.getAttribute('href'))!;
    expect(await janela.locator('img').evaluate((i: HTMLImageElement) => new globalThis.URL(i.src).pathname)).toBe(href);
    await expect(janela.locator('.veu')).toHaveCount(0);
  });

  test('4 · o anel de foco do teclado fica acima do véu', async ({ browser }) => {
    const page = await abrir(browser, 1440, 900);
    const link = page.locator(`${PECA} a.quadro`);
    await page.locator('[data-peca="6"] a.quadro').focus();
    for (let i = 0; i < 12 && !(await link.evaluate((a) => a === document.activeElement)); i++) {
      await page.keyboard.press('Tab');
    }
    await expect(link).toBeFocused();
    const z = await link.evaluate((a) => {
      const veu = a.closest('.moldura')!.querySelector('.veu')!;
      const depois = getComputedStyle(a, '::after');
      return {
        anel: depois.zIndex,
        sombra: depois.boxShadow,
        veu: getComputedStyle(veu).zIndex,
        // Nenhum dos dois cria contexto de empilhamento: o anel (4) e o véu (2) se comparam direto.
        quadro: getComputedStyle(a).zIndex,
        moldura: getComputedStyle(a.closest('.moldura')!).zIndex,
      };
    });
    expect(z).toMatchObject({ anel: '4', veu: '2', quadro: 'auto', moldura: 'auto' });
    expect(z.sombra).not.toBe('none');
  });

  test('5 · 390 × 844 com toque: o mesmo gesto, uma vez, na pilha', async ({ browser }) => {
    const page = await abrir(browser, 390, 844, { toque: true });
    await gestoUmaVez(page);
  });

  test('6 · já na tela ao carregar: pronto, sem véu e sem animação', async ({ browser }) => {
    const page = await abrir(browser, 1440, 900);
    await page.locator(ALVO).scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    await page.reload();
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
    await esperarMarca(page.locator(ALVO), 'pronto');
    const pano = page.locator(PANO);
    expect((await estiloDo(pano)).visibilidade).toBe('hidden');
    expect(await animacoesDo(pano)).toBe(0);
  });

  test('7 · "reduzir movimento" e sem JS: o alvo fica vazio, o véu não existe e nada anima', async ({ browser }) => {
    for (const extra of [{ reduz: true }, { js: false }]) {
      const page = await abrir(browser, 1440, 900, extra);
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y <= h; y += 600) {
        await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
        await page.waitForTimeout(30);
      }
      await expect(page.locator(ALVO)).toHaveAttribute('data-revela', '');
      const pano = page.locator(PANO);
      expect((await estiloDo(pano)).visibilidade).toBe('hidden');
      expect(await animacoesDo(pano)).toBe(0);
      if (extra.reduz) {
        expect(await page.locator(`${PECA} .veu`).evaluate((el) => getComputedStyle(el).display)).toBe('none');
      }
      await page.context().close();
    }
  });

  test('8 · cores forçadas e impressão: o véu não existe', async ({ browser }) => {
    const page = await abrir(browser, 1440, 900);
    const veu = page.locator(`${PECA} .veu`);
    await page.emulateMedia({ forcedColors: 'active' });
    expect(await veu.evaluate((el) => getComputedStyle(el).display)).toBe('none');
    await page.emulateMedia({ forcedColors: 'none', media: 'print' });
    expect(await veu.evaluate((el) => getComputedStyle(el).display)).toBe('none');
  });

  test('9 · recorte: o pano a 3,75× não pinta fora da peça nem abre rolagem lateral', async ({ browser }) => {
    for (const [w, h, toque] of [
      [1440, 900, false],
      [390, 844, true],
      [320, 700, true],
    ] as const) {
      const page = await abrir(browser, w, h, { toque });
      const veu = page.locator(`${PECA} .veu`);
      const caixa = await veu.evaluate((el) => {
        const m = el.closest('.moldura')!.getBoundingClientRect();
        const v = el.getBoundingClientRect();
        return {
          overflow: getComputedStyle(el).overflow,
          igual: Math.abs(m.left - v.left) < 1 && Math.abs(m.top - v.top) < 1 && Math.abs(m.width - v.width) < 1 && Math.abs(m.height - v.height) < 1,
        };
      });
      expect(caixa).toEqual({ overflow: 'hidden', igual: true });
      // O pano no começo do gesto (escala 3,75), parado ali.
      await page.locator(PANO).evaluate((el) => {
        el.style.visibility = 'visible';
        el.style.transform = `scale(${getComputedStyle(el.parentElement!).getPropertyValue('--escala')})`;
      });
      const r = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: innerWidth }));
      expect(r.scroll, `${w}`).toBeLessThanOrEqual(r.inner);
      await page.context().close();
    }
  });
});
