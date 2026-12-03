import { expect, test, type Browser, type Page } from '@playwright/test';

/**
 * Bloco 3, passo 3 · Petfishing, "Reservar" (spec-bloco3 §3 e §7.2). Dois botões nativos (rádio),
 * "Anúncio" e "Reservar", trocam a tela do aluguel (peça 06 / 08) pela da operação cancelada
 * (07 / 08) no mesmo lugar, só com CSS (:has). O grupo tem o nome do h2 do bloco; sem aviso
 * automático. Só a tela "Reservar" entra, com 0,98 → 1 em 150 ms; "reduzir movimento", corte seco.
 * A leitura do código está em tests/unit/interacoes.test.ts (11 a 15).
 */

const URL = '/petfishing/';
const MOD = '[data-modulo="virada"]';
const ANTES = `${MOD} .peca[data-tela="antes"]`;
const DEPOIS = `${MOD} .peca[data-tela="depois"]`;
const GRUPO = 'Quem aperta reservar não leva o pet';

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
  await page.locator(MOD).scrollIntoViewIfNeeded();
  return page;
}

const visibilidade = (page: Page, sel: string) => page.locator(sel).evaluate((el) => getComputedStyle(el).visibility);
const caixa = (page: Page, sel: string) =>
  page.locator(sel).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  });
const perto = (a: { x: number; y: number; w: number; h: number }, b: typeof a) =>
  Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1 && Math.abs(a.w - b.w) <= 1 && Math.abs(a.h - b.h) <= 1;
/** As animações vivas de qualquer coisa dentro do módulo. */
const animacoesNoModulo = (page: Page) =>
  page.evaluate(
    (mod) => document.getAnimations().filter((a) => {
      const alvo = (a.effect as KeyframeEffect | null)?.target;
      return alvo instanceof Element && alvo.closest(mod) !== null;
    }).length,
    MOD,
  );

test.describe('Petfishing · reservar', () => {
  test('1 · 1440 × 900: o grupo com o nome do h2, "Anúncio" marcado, as duas telas na mesma caixa', async ({ browser }) => {
    const page = await abrir(browser, 1440, 900);
    const grupo = page.getByRole('group', { name: GRUPO });
    await expect(grupo).toBeVisible();
    await expect(grupo.getByRole('radio')).toHaveCount(2);
    await expect(grupo.getByRole('radio', { name: 'Anúncio' })).toBeChecked();
    await expect(grupo.getByRole('radio', { name: 'Reservar' })).not.toBeChecked();
    expect(perto(await caixa(page, ANTES), await caixa(page, DEPOIS))).toBe(true);
    expect(await visibilidade(page, ANTES)).toBe('visible');
    expect(await visibilidade(page, DEPOIS)).toBe('hidden');
    await expect(page.locator('figure.peca')).toHaveCount(8);
    // No HTML, a 06 antes da 07 (a ordem das peças não muda).
    const ordem = await page.locator(`${MOD} figure.peca`).evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.peca));
    expect(ordem).toEqual(['6', '7']);
    expect(await page.locator(`${ANTES} .num`).textContent()).toBe('06 / 08');
    expect(await page.locator(`${DEPOIS} .num`).textContent()).toBe('07 / 08');
    // Desktop: o módulo centrado, dentro da margem.
    const m = await caixa(page, MOD);
    expect(m.x).toBeGreaterThanOrEqual(48);
    expect(m.x + m.w).toBeLessThanOrEqual(1392);
    await page.context().close();
  });

  test('2 · "Reservar": a 07 no mesmo lugar, abre em 150 ms e termina parada; nada pula', async ({ browser }) => {
    const page = await abrir(browser, 1440, 900);
    // A imagem da tela escondida baixa junto ao chegar perto (a caixa existe: visibility).
    await expect.poll(() => page.locator(`${DEPOIS} img`).evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    const altura = (await caixa(page, MOD)).h;
    const animacoes = await page.evaluate(
      ([mod, depois]) => {
        const input = document.querySelector<HTMLInputElement>(`${mod} input[value="depois"]`)!;
        input.click();
        const moldura = document.querySelector(`${depois} > .moldura`)!;
        return moldura.getAnimations().map((a) => ({
          nome: (a as CSSAnimation).animationName,
          duracao: Number(a.effect!.getTiming().duration),
        }));
      },
      [MOD, DEPOIS],
    );
    expect(animacoes).toEqual([{ nome: 'virada-abre', duracao: 150 }]);
    await expect(page.getByRole('radio', { name: 'Reservar' })).toBeChecked();
    expect(await visibilidade(page, DEPOIS)).toBe('visible');
    expect(await visibilidade(page, ANTES)).toBe('hidden');
    await page.locator(`${DEPOIS} > .moldura`).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    expect(await page.locator(`${DEPOIS} > .moldura`).evaluate((el) => getComputedStyle(el).transform)).toBe('none');
    expect(await animacoesNoModulo(page)).toBe(0);
    expect(Math.abs((await caixa(page, MOD)).h - altura)).toBeLessThanOrEqual(1);
    // "Simulado" à vista na tela escolhida.
    await expect(page.locator(`${DEPOIS} [data-badge="simulado"]`)).toBeVisible();
    await expect(page.locator(`${ANTES} [data-badge="simulado"]`)).toBeHidden();
    await page.context().close();
  });

  test('3 · teclado: Tab chega em "Anúncio" com contorno, a seta troca, o Tab seguinte vai à tela à vista', async ({ browser }) => {
    const page = await abrir(browser, 1440, 900);
    // O ponto de partida do Tab: o último elemento focável antes do grupo, na ordem do documento.
    await page.evaluate((mod) => {
      const radio = document.querySelector(`${mod} input[value="antes"]`)!;
      const focaveis = [...document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, summary, [tabindex]')].filter(
        (el) => el.tabIndex >= 0 && el.checkVisibility({ visibilityProperty: true }),
      );
      focaveis[focaveis.indexOf(radio as HTMLElement) - 1]!.focus();
    }, MOD);
    await page.keyboard.press('Tab');
    const anuncio = page.getByRole('radio', { name: 'Anúncio' });
    await expect(anuncio).toBeFocused();
    const contorno = await anuncio.evaluate((el) => {
      const s = getComputedStyle(el.closest('label')!);
      return { estilo: s.outlineStyle, largura: s.outlineWidth };
    });
    expect(contorno).toEqual({ estilo: 'solid', largura: '3px' });
    await page.keyboard.press('ArrowRight');
    const reservar = page.getByRole('radio', { name: 'Reservar' });
    await expect(reservar).toBeChecked();
    await expect(reservar).toBeFocused();
    expect(await visibilidade(page, DEPOIS)).toBe('visible');
    await page.keyboard.press('Tab');
    const foco = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      return { vdp: el.hasAttribute('data-vdp'), peca: el.closest('figure')?.dataset.peca };
    });
    expect(foco).toEqual({ vdp: true, peca: '7' });
    await page.context().close();
  });

  test('4 · sem aviso automático; voltar para "Anúncio" é corte seco', async ({ browser }) => {
    const page = await abrir(browser, 1440, 900);
    await expect(page.locator(`${MOD} [aria-live]`)).toHaveCount(0);
    await expect(page.locator('[aria-live]').filter({ has: page.locator(MOD) })).toHaveCount(0);
    await page.locator('.virada__opcao', { hasText: 'Reservar' }).click();
    await page.locator(`${DEPOIS} > .moldura`).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    const depoisDeVoltar = await page.evaluate((mod) => {
      document.querySelector<HTMLInputElement>(`${mod} input[value="antes"]`)!.click();
      return document.getAnimations().filter((a) => {
        const alvo = (a.effect as KeyframeEffect | null)?.target;
        return alvo instanceof Element && alvo.closest(mod) !== null;
      }).length;
    }, MOD);
    expect(depoisDeVoltar).toBe(0);
    expect(await visibilidade(page, ANTES)).toBe('visible');
    expect(await visibilidade(page, DEPOIS)).toBe('hidden');
    await page.context().close();
  });

  test('5 · 390 × 844 com toque: alvos de 44 px, o controle na largura do conteúdo, o toque troca', async ({ browser }) => {
    const page = await abrir(browser, 390, 844, { toque: true });
    const opcoes = page.locator('.virada__opcao');
    for (const r of await opcoes.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect))) {
      expect(r.width).toBeGreaterThanOrEqual(44);
      expect(r.height).toBeGreaterThanOrEqual(44);
    }
    const ctrl = await caixa(page, '.virada__controle');
    expect(ctrl.x).toBeCloseTo(16, 0);
    expect(ctrl.w).toBeCloseTo(390 - 32, 0);
    // A tela de borda a borda.
    const tela = await caixa(page, `${ANTES} .quadro`);
    expect(tela.x).toBeCloseTo(0, 0);
    expect(tela.w).toBeCloseTo(390, 0);
    await opcoes.filter({ hasText: 'Reservar' }).tap();
    await expect(page.getByRole('radio', { name: 'Reservar' })).toBeChecked();
    expect(await visibilidade(page, DEPOIS)).toBe('visible');
    await page.context().close();
  });

  test('6 · "reduzir movimento": a troca sem animação', async ({ browser }) => {
    const page = await abrir(browser, 1440, 900, { reduz: true });
    await page.locator('.virada__opcao', { hasText: 'Reservar' }).click();
    expect(await visibilidade(page, DEPOIS)).toBe('visible');
    expect(await page.locator(`${DEPOIS} > .moldura`).evaluate((el) => el.getAnimations().length)).toBe(0);
    expect(await animacoesNoModulo(page)).toBe(0);
    await page.context().close();
  });

  test('7 · sem JS: a troca funciona igual', async ({ browser }) => {
    const page = await abrir(browser, 1440, 900, { js: false });
    expect(await visibilidade(page, DEPOIS)).toBe('hidden');
    await page.locator('.virada__opcao', { hasText: 'Reservar' }).click();
    await expect(page.getByRole('radio', { name: 'Reservar' })).toBeChecked();
    expect(await visibilidade(page, DEPOIS)).toBe('visible');
    expect(await visibilidade(page, ANTES)).toBe('hidden');
    await page.context().close();
  });

  test('8 · cores forçadas: o marcado em outra cor e sublinhado; impressão: as duas telas, sem botões', async ({ browser }) => {
    const page = await abrir(browser, 1440, 900);
    await page.emulateMedia({ forcedColors: 'active' });
    const [marcado, outro] = await page.locator('.virada__opcao').evaluateAll((els) =>
      els.map((el) => {
        const s = getComputedStyle(el);
        return { fundo: s.backgroundColor, sublinhado: s.textDecorationLine };
      }),
    );
    expect(marcado!.fundo).not.toBe(outro!.fundo);
    expect(marcado!.sublinhado).toBe('underline');
    await page.emulateMedia({ forcedColors: 'none', media: 'print' });
    expect(await page.locator('.virada__controle').evaluate((el) => getComputedStyle(el).display)).toBe('none');
    expect(await visibilidade(page, ANTES)).toBe('visible');
    expect(await visibilidade(page, DEPOIS)).toBe('visible');
    const a = await caixa(page, ANTES);
    const d = await caixa(page, DEPOIS);
    expect(d.y).toBeGreaterThanOrEqual(a.y + a.h);
    await page.context().close();
  });

  test('9 · sem rolagem lateral a 320, 768 e 1440 com "Reservar" marcado', async ({ browser }) => {
    for (const [w, h, toque] of [
      [320, 700, true],
      [768, 1024, true],
      [1440, 900, false],
    ] as const) {
      const page = await abrir(browser, w, h, { toque });
      await page.locator(`${MOD} input[value="depois"]`).check();
      const r = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: innerWidth }));
      expect(r.scroll, `${w}`).toBeLessThanOrEqual(r.inner);
      await page.context().close();
    }
  });

  test('10 · recarregar com "Reservar" marcado abre em "Anúncio", sem animação na carga', async ({ browser }) => {
    const page = await abrir(browser, 1440, 900);
    const autocompletes = await page.locator(`${MOD} input[type="radio"]`).evaluateAll((els) => els.map((el) => el.getAttribute('autocomplete')));
    expect(autocompletes).toEqual(['off', 'off']);
    await page.locator('.virada__opcao', { hasText: 'Reservar' }).click();
    await expect(page.getByRole('radio', { name: 'Reservar' })).toBeChecked();
    await page.reload();
    await expect(page.getByRole('radio', { name: 'Anúncio' })).toBeChecked();
    expect(await visibilidade(page, ANTES)).toBe('visible');
    expect(await visibilidade(page, DEPOIS)).toBe('hidden');
    const nomes = await page.evaluate(() => document.getAnimations().map((a) => (a as CSSAnimation).animationName));
    expect(nomes).not.toContain('virada-abre');
    await page.context().close();
  });
});
