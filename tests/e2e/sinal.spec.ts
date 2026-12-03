import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';

/**
 * Bloco 3, passo 4 · TransPlanet, "Sinal de 2047" (spec-bloco3 §4 e §7.2). No fim do bloco "A cidade
 * pergunta", um painel em tinta com as três perguntas das fachadas em texto (cópia do coverAlt), na
 * Courier Prime 400 do roteiro, com o rótulo "Proposta · simulado". As linhas acendem uma a uma
 * (300, 600 e 900 ms), uma vez, quando o painel entra (data-revela, visto.ts). Sem JS, com "reduzir
 * movimento", já na tela, em cores forçadas e na impressão: as três à vista. Nada sobre a capa. As
 * fontes da rota estão em base.spec.ts (TC-01 e TC-02); a leitura do código, em
 * tests/unit/interacoes.test.ts (16 a 18).
 */

const URL = '/transplanet/';
const PERGUNTAS = [
  'What part of yourself are you ready to transform?',
  'Is the life you’re building the one you want?',
  'Is 2047 becoming what you dreamed it would be?',
];
const INK = 'rgb(24, 17, 15)';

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

/** Espera o visto.ts marcar o painel (quadro a quadro). */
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
 * Rola aos poucos até o painel virar `sim` e, no mesmo quadro, lê as animações das linhas (nome,
 * atraso, duração, vezes) e a opacidade do rótulo.
 */
const rolarAteOSinal = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<{ animacoes: { nome: string; atraso: number; duracao: number; vezes: number }[]; rotulo: string }>((pronto, falha) => {
        const sinal = document.querySelector<HTMLElement>('.sinal')!;
        let passos = 0;
        const quadro = () => {
          if (sinal.dataset.revela === 'sim') {
            const animacoes = [...sinal.querySelectorAll('.sinal__linha')].flatMap((li) =>
              li.getAnimations().map((a) => {
                const t = a.effect!.getTiming();
                // calc(n * 900ms / 18) chega com resto de ponto flutuante (300,00000000000006).
                return {
                  nome: (a as CSSAnimation).animationName,
                  atraso: Math.round(Number(t.delay)),
                  duracao: Math.round(Number(t.duration)),
                  vezes: Number(t.iterations),
                };
              }),
            );
            pronto({ animacoes, rotulo: getComputedStyle(sinal.querySelector('.sinal__rotulo')!).opacity });
            return;
          }
          if (++passos > 3000) return falha(new Error('o sinal não disparou'));
          if (passos % 2 === 0) scrollBy({ top: 24, behavior: 'instant' });
          requestAnimationFrame(quadro);
        };
        requestAnimationFrame(quadro);
      }),
  );

const opacidades = (page: Page) =>
  page.locator('.sinal__linha').evaluateAll((els) => els.map((el) => getComputedStyle(el).opacity));
const animacoesNasLinhas = (page: Page) =>
  page.locator('.sinal__linha').evaluateAll((els) => els.reduce((n, el) => n + el.getAnimations().length, 0));
const acabar = (page: Page) =>
  page.evaluate(() =>
    Promise.all([...document.querySelectorAll('.sinal__linha')].flatMap((el) => el.getAnimations().map((a) => a.finished))).then(() => undefined),
  );

test.describe('TransPlanet · sinal de 2047', () => {
  test('1 · 1440 × 900: as três perguntas do coverAlt, em inglês, na Courier 400, no fim do bloco 2 e longe da capa', async ({ browser }) => {
    const page = await abrir(browser, 1440, 900);
    const sinal = page.locator('section[aria-labelledby="fio-2"] .sinal');
    await expect(sinal).toHaveCount(1);
    await expect(page.locator('.sinal')).toHaveCount(1);
    await expect(sinal.locator('figcaption')).toHaveText('Proposta · simulado');
    await expect(sinal.locator('li')).toHaveText(PERGUNTAS);
    await expect(sinal.locator('ul')).toHaveAttribute('lang', 'en');
    // O painel vem depois do texto do bloco, dentro do fio.
    expect(await sinal.evaluate((el) => el.previousElementSibling?.classList.contains('fio__texto') && el.parentElement?.classList.contains('fio'))).toBe(true);
    await sinal.scrollIntoViewIfNeeded();
    await page.evaluate(() => document.fonts.ready);
    const s = await sinal.locator('li').first().evaluate((el) => {
      const c = getComputedStyle(el);
      return { familia: c.fontFamily, peso: c.fontWeight, estilo: c.fontStyle, tamanho: c.fontSize };
    });
    expect(s.familia).toMatch(/^"?Courier Prime/);
    expect(s).toMatchObject({ peso: '400', estilo: 'normal', tamanho: '17px' });
    expect(await page.evaluate(() => document.fonts.check('400 17px "Courier Prime"'))).toBe(true);
    // Abaixo do fim da capa, e fora dela.
    const r = await page.evaluate(() => {
      const capa = document.querySelector('[data-case-cover]')!;
      const sinal = document.querySelector('.sinal')!;
      return { capa: capa.getBoundingClientRect().bottom, sinal: sinal.getBoundingClientRect().top, dentro: capa.contains(sinal) };
    });
    expect(r.sinal).toBeGreaterThanOrEqual(r.capa);
    expect(r.dentro).toBe(false);
  });

  test('2 · as linhas acendem uma a uma (0, 300 e 600 ms de atraso, 300 ms cada), uma vez; o rótulo nunca some', async ({ browser }) => {
    const page = await abrir(browser, 1440, 900);
    const sinal = page.locator('.sinal');
    await esperarMarca(sinal, 'nao');
    expect(await opacidades(page)).toEqual(['0', '0', '0']);
    expect(await sinal.locator('.sinal__rotulo').evaluate((el) => getComputedStyle(el).opacity)).toBe('1');

    const g = await rolarAteOSinal(page);
    expect(g.rotulo).toBe('1');
    expect(g.animacoes).toEqual([
      { nome: 'sinal-chega', atraso: 0, duracao: 300, vezes: 1 },
      { nome: 'sinal-chega', atraso: 300, duracao: 300, vezes: 1 },
      { nome: 'sinal-chega', atraso: 600, duracao: 300, vezes: 1 },
    ]);
    await acabar(page);
    expect(await opacidades(page)).toEqual(['1', '1', '1']);
    expect(await animacoesNasLinhas(page)).toBe(0);

    // Subir e descer de novo: continua "sim" e nada toca outra vez.
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(150);
    await sinal.scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    await expect(sinal).toHaveAttribute('data-revela', 'sim');
    expect(await animacoesNasLinhas(page)).toBe(0);
    expect(await opacidades(page)).toEqual(['1', '1', '1']);
  });

  test('3 · nada novo acima da dobra: o LCP continua a imagem da capa', async ({ browser }) => {
    const page = await abrir(browser, 1440, 900);
    await page.waitForLoadState('load');
    const lcp = await page.evaluate(
      () =>
        new Promise<{ naCapa: boolean; tag: string }>((pronto) => {
          new PerformanceObserver((lista) => {
            const ultimo = lista.getEntries().at(-1) as PerformanceEntry & { element?: Element | null };
            const el = ultimo?.element ?? null;
            pronto({ naCapa: !!el?.closest('[data-case-cover]'), tag: el?.tagName ?? '' });
          }).observe({ type: 'largest-contentful-paint', buffered: true });
        }),
    );
    expect(lcp).toEqual({ naCapa: true, tag: 'IMG' });
  });

  test('4 · "reduzir movimento" e sem JS: as linhas à vista, nenhuma animação', async ({ browser }) => {
    for (const extra of [{ reduz: true }, { js: false }]) {
      const page = await abrir(browser, 1440, 900, extra);
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y <= h; y += 600) {
        await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
        await page.waitForTimeout(30);
      }
      await expect(page.locator('.sinal')).toHaveAttribute('data-revela', '');
      expect(await opacidades(page)).toEqual(['1', '1', '1']);
      expect(await animacoesNasLinhas(page)).toBe(0);
      await page.context().close();
    }
  });

  test('5 · 390 e 320 com toque: o painel na coluna do texto, linhas inteiras, sem rolagem lateral', async ({ browser }) => {
    for (const [w, h] of [
      [390, 844],
      [320, 700],
    ] as const) {
      const page = await abrir(browser, w, h, { toque: true });
      await page.locator('.sinal').scrollIntoViewIfNeeded();
      const r = await page.evaluate(() => {
        const sinal = document.querySelector('.sinal')!.getBoundingClientRect();
        const texto = document.querySelector('.sinal')!.parentElement!.querySelector('.fio__texto')!.getBoundingClientRect();
        const cortadas = [...document.querySelectorAll('.sinal__linha')].filter((li) => li.scrollWidth > li.clientWidth).length;
        return {
          esquerda: Math.round(sinal.left - texto.left),
          dentro: sinal.right <= innerWidth && sinal.left >= 0,
          cortadas,
          scroll: document.documentElement.scrollWidth,
          inner: innerWidth,
        };
      });
      expect(r.esquerda, `${w}`).toBe(0);
      expect(r.dentro, `${w}`).toBe(true);
      expect(r.cortadas, `${w}`).toBe(0);
      expect(r.scroll, `${w}`).toBeLessThanOrEqual(r.inner);
      await page.context().close();
    }
  });

  test('6 · cores forçadas: borda sólida visível; impressão: sem fundo, letra em tinta, linhas à vista', async ({ browser }) => {
    const page = await abrir(browser, 1440, 900);
    const sinal = page.locator('.sinal');
    await page.emulateMedia({ forcedColors: 'active' });
    const f = await sinal.evaluate((el) => {
      const s = getComputedStyle(el);
      return { estilo: s.borderTopStyle, largura: s.borderTopWidth, borda: s.borderTopColor, texto: s.color };
    });
    expect(f).toMatchObject({ estilo: 'solid', largura: '2px' });
    expect(f.borda).toBe(f.texto);
    expect(f.borda).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    await page.emulateMedia({ forcedColors: 'none', media: 'print' });
    const p = await sinal.evaluate((el) => {
      const s = getComputedStyle(el);
      return { fundo: s.backgroundColor, cor: s.color, rotulo: getComputedStyle(el.querySelector('.sinal__rotulo')!).color };
    });
    expect(p).toEqual({ fundo: 'rgba(0, 0, 0, 0)', cor: INK, rotulo: INK });
    expect(await opacidades(page)).toEqual(['1', '1', '1']);
  });

  test('7 · navegação suave de /trabalhos/: o sinal chega igual, sem a entrada da Prensa', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
    const page = await ctx.newPage();
    await page.goto('/trabalhos/');
    const link = page.locator(`a[href="${URL}"]:not([tabindex="-1"])`).first();
    await link.scrollIntoViewIfNeeded();
    await link.click();
    await page.waitForURL(`**${URL}`);
    const sinal = page.locator('.sinal');
    await esperarMarca(sinal, 'nao');
    const g = await rolarAteOSinal(page);
    expect(g.animacoes.map((a) => a.nome)).toEqual(['sinal-chega', 'sinal-chega', 'sinal-chega']);
    expect(await sinal.evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => (a as CSSAnimation).animationName === 'prensa-chega').length)).toBe(0);
    await acabar(page);
    expect(await opacidades(page)).toEqual(['1', '1', '1']);
    await ctx.close();
  });

  test('8 · a lista é lida como lista; rolando a página inteira, nada no fio anima fora as linhas do sinal', async ({ browser }) => {
    const page = await abrir(browser, 1440, 900);
    const lista = page.locator('.sinal').getByRole('list');
    await expect(lista).toHaveCount(1);
    await expect(lista.getByRole('listitem')).toHaveCount(3);
    await expect(page.locator('.sinal ul')).toHaveAttribute('role', 'list');
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y <= h; y += 300) {
      await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
      await page.waitForTimeout(40);
      const mexendo = await page.evaluate(() =>
        [...document.querySelectorAll('.fio, .fio *:not(.sinal__linha)')]
          .filter((el) => el.getAnimations().length > 0 || getComputedStyle(el).transform !== 'none')
          .map((el) => `${el.tagName}.${el.className}`),
      );
      expect(mexendo, `em ${y}`).toEqual([]);
    }
    await expect(page.locator('.sinal')).toHaveAttribute('data-revela', 'sim');
  });
});
