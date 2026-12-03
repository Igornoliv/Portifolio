import { expect, test, type Browser, type Page } from '@playwright/test';
import { publishedInOrder } from './routes';

/**
 * NAV-10 · A capa da próxima faixa no fim do case (Bloco 2, passo 3, spec §4). A miniatura é a
 * CapaSingle `mini`: só tipografia (nenhuma imagem baixada), aria-hidden, dentro da luva com a
 * retícula. Com mouse a partir de 48rem desliza 1rem no hover e no foco (o mesmo MOV-09 de Todas as
 * faixas); no toque e com "reduzir movimento" fica parada e à vista. No celular é a capa fechada
 * (código e ✳). A B6 não tem próxima faixa: fica o fim do disco.
 */

const ordem = publishedInOrder();
const comProxima = ordem.slice(0, -1);
const ultima = ordem.at(-1)!;
const codigo = (i: number) => `${ordem[i]!.side}${ordem[i]!.order}`;

const card = (page: Page) => page.locator('[data-proxima]');
const capa = (page: Page) => page.locator('[data-proxima] .capa');

async function contexto(browser: Browser, largura: number, altura: number, toque: boolean, extra: object = {}) {
  return browser.newContext({ viewport: { width: largura, height: altura }, hasTouch: toque, isMobile: toque, ...extra });
}

async function irAoFim(page: Page, url: string) {
  await page.goto(url);
  await card(page).scrollIntoViewIfNeeded();
}

test.describe('Próxima faixa · a capa em miniatura', () => {
  test('1440, mouse: uma capa mini aria-hidden na luva, sem imagem e sem link; o nome do card não muda', async ({ browser }) => {
    const ctx = await contexto(browser, 1440, 900, false);
    const page = await ctx.newPage();
    await irAoFim(page, `/${ordem[0]!.slug}/`);
    await expect(card(page)).toHaveCount(1);
    const mini = page.locator('[data-proxima] .luva .capa[data-mini]');
    await expect(mini).toHaveCount(1);
    await expect(mini).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('[data-proxima] .luva')).toHaveAttribute('aria-hidden', 'true');
    await expect(mini.locator('img, picture, a')).toHaveCount(0);
    await expect(mini.locator('.capa__codigo')).toHaveText(codigo(1));
    await expect(card(page)).toHaveAccessibleName(new RegExp(`^Próxima faixa · ${codigo(1)}`));
    // Nenhuma imagem pela miniatura: nem <img>, nem fundo (o ✳ é SVG em linha).
    const fundos = await mini.evaluate((el) =>
      [el, ...el.querySelectorAll('*')].map((n) => getComputedStyle(n).backgroundImage).filter((b) => b !== 'none'),
    );
    expect(fundos).toEqual([]);
    await ctx.close();
  });

  test('1440, mouse: em repouso parada; hover e Tab deslizam 16 px com a transição de 200 ms; saindo, volta', async ({ browser }) => {
    const ctx = await contexto(browser, 1440, 900, false);
    const page = await ctx.newPage();
    await irAoFim(page, `/${ordem[0]!.slug}/`);
    const transformDe = () => capa(page).evaluate((el) => getComputedStyle(el).transform);
    expect(await transformDe()).toBe('none');
    const transicao = await capa(page).evaluate((el) => {
      const cs = getComputedStyle(el);
      return `${cs.transitionProperty} ${cs.transitionDuration}`;
    });
    expect(transicao).toBe('transform 0.2s');

    await card(page).hover();
    await expect.poll(transformDe).toBe('matrix(1, 0, 0, 1, 16, 0)');
    await page.mouse.move(5, 5);
    await expect.poll(transformDe).toBe('none');

    // Foco do teclado: Tab até o card (:focus-visible).
    await card(page).evaluate((el) => {
      const antes = el.previousElementSibling ?? el.parentElement!;
      (antes as HTMLElement).setAttribute('tabindex', '-1');
      (antes as HTMLElement).focus();
    });
    for (let i = 0; i < 5; i++) {
      if (await card(page).evaluate((el) => el === document.activeElement)) break;
      await page.keyboard.press('Tab');
    }
    await expect(card(page)).toBeFocused();
    expect(await card(page).evaluate((el) => el.matches(':focus-visible'))).toBe(true);
    await expect.poll(transformDe).toBe('matrix(1, 0, 0, 1, 16, 0)');
    await page.keyboard.press('Shift+Tab');
    await expect.poll(transformDe).toBe('none');
    await ctx.close();
  });

  test('820 com toque: parada e à vista, à direita do nome, com o nome em bloco', async ({ browser }) => {
    const ctx = await contexto(browser, 820, 1180, true);
    const page = await ctx.newPage();
    await irAoFim(page, `/${ordem[0]!.slug}/`);
    // Toca perto do card (acima do <nav> do fim, fora de qualquer link): nada desliza, nada navega.
    const nav = (await page.locator('nav:has([data-proxima])').boundingBox())!;
    await page.touchscreen.tap(nav.x + 4, nav.y - 24);
    await page.waitForTimeout(300);
    await expect(page).toHaveURL(new RegExp(`/${ordem[0]!.slug}/$`));
    expect(await capa(page).evaluate((el) => getComputedStyle(el).transform)).toBe('none');
    await expect(capa(page)).toBeVisible();
    const nome = (await page.locator('[data-proxima] > .proxima__nome').boundingBox())!;
    const c = (await capa(page).boundingBox())!;
    expect(c.x).toBeGreaterThanOrEqual(nome.x + nome.width - 1);
    expect(await capa(page).locator('.capa__nome').evaluate((el) => getComputedStyle(el).display)).toBe('block');
    await expect(capa(page).locator('.capa__nome')).toBeVisible();
    await ctx.close();
  });

  test('390 com toque: a capa fechada de 96 px à esquerda da etiqueta e acima do nome, só código e ✳', async ({ browser }) => {
    const ctx = await contexto(browser, 390, 844, true);
    const page = await ctx.newPage();
    await irAoFim(page, `/${ordem[2]!.slug}/`); // A3 → A4
    const c = (await capa(page).boundingBox())!;
    expect(Math.round(c.width)).toBe(96);
    const etiqueta = (await page.locator('[data-proxima] [data-proxima-etiqueta]').boundingBox())!;
    const nome = (await page.locator('[data-proxima] > .proxima__nome').boundingBox())!;
    expect(c.x + c.width).toBeLessThanOrEqual(etiqueta.x + 0.5);
    expect(c.y + c.height).toBeLessThanOrEqual(nome.y + 0.5);
    expect(await capa(page).evaluate((el) => getComputedStyle(el).transform)).toBe('none');
    await expect(capa(page).locator('.capa__codigo')).toBeVisible();
    for (const s of ['.capa__meio', '.capa__pe > span', '.capa__adesivo']) {
      for (const el of await capa(page).locator(s).all()) await expect(el).toBeHidden();
    }
    // O ✳ no canto de baixo à direita (borda direita do conteúdo da capa).
    const folga = await capa(page).evaluate((el) => {
      const dentro = el.querySelector('.capa__dentro')!;
      const marca = el.querySelector('.capa__marca')!.getBoundingClientRect();
      const r = dentro.getBoundingClientRect();
      const direita = r.right - parseFloat(getComputedStyle(dentro).paddingRight);
      return direita - marca.right;
    });
    expect(Math.abs(folga)).toBeLessThanOrEqual(2);
    await ctx.close();
  });

  test('"reduzir movimento": o hover não move a capa', async ({ browser }) => {
    const ctx = await contexto(browser, 1440, 900, false, { reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await irAoFim(page, `/${ordem[0]!.slug}/`);
    await card(page).hover();
    await page.waitForTimeout(300);
    expect(await capa(page).evaluate((el) => getComputedStyle(el).transform)).toBe('none');
    await ctx.close();
  });

  test('nada transborda da miniatura (320 a 1440, todas as faixas); o adesivo só a partir de 48rem', async ({ browser }) => {
    test.setTimeout(240_000);
    for (const largura of [320, 390, 768, 1024, 1440]) {
      const ctx = await contexto(browser, largura, 900, largura < 768);
      const page = await ctx.newPage();
      for (const c of comProxima) {
        await page.goto(`/${c.slug}/`);
        const onde = `${largura} · /${c.slug}/`;
        const medida = await capa(page).evaluate((el) => {
          const dentro = el.querySelector('.capa__dentro')!;
          const adesivo = el.querySelector<HTMLElement>('.capa__adesivo');
          const cx = el.getBoundingClientRect();
          const ax = adesivo?.getBoundingClientRect();
          return {
            sobra: dentro.scrollWidth - dentro.clientWidth,
            adesivo: adesivo ? getComputedStyle(adesivo).display : null,
            dentroDaCapa: ax ? ax.left >= cx.left - 0.5 && ax.right <= cx.right + 0.5 && ax.top >= cx.top - 0.5 : null,
          };
        });
        expect(medida.sobra, onde).toBeLessThanOrEqual(0);
        if (medida.adesivo !== null) {
          if (largura < 768) expect(medida.adesivo, onde).toBe('none');
          else expect(medida.dentroDaCapa, onde).toBe(true);
        }
      }
      await ctx.close();
    }
  });

  test('a SHORTLIST da B5 e o BRONZE da B1 somem na capa fechada', async ({ browser }) => {
    const ctx = await contexto(browser, 320, 700, true);
    const page = await ctx.newPage();
    for (const slug of ['dupla-surpresa', 'the-energy-heist']) {
      await page.goto(`/${slug}/`);
      await expect(capa(page).locator('.capa__adesivo')).toHaveCount(1);
      await expect(capa(page).locator('.capa__adesivo')).toBeHidden();
    }
    await ctx.close();
  });

  test('A6 → B1 chega em negativo; a B6 não tem próxima faixa e fica o fim do disco', async ({ page }) => {
    await page.goto('/the-energy-heist/');
    await expect(capa(page)).toHaveAttribute('data-capa', 'B');
    await page.goto(`/${ultima.slug}/`);
    await expect(card(page)).toHaveCount(0);
    await expect(page.locator('[data-pergunta-fim]')).toHaveCount(1);
  });

  test('sem rolagem lateral a 320, 768 e 1440 com a capa deslizada', async ({ browser }) => {
    for (const [largura, toque] of [
      [320, true],
      [768, false],
      [1440, false],
    ] as const) {
      const ctx = await contexto(browser, largura, 900, toque);
      const page = await ctx.newPage();
      await irAoFim(page, `/${ordem[0]!.slug}/`);
      if (!toque) {
        await card(page).hover();
        await expect.poll(() => capa(page).evaluate((el) => getComputedStyle(el).transform)).toBe('matrix(1, 0, 0, 1, 16, 0)');
      }
      const lateral = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(lateral, `${largura}`).toBeLessThanOrEqual(0);
      await ctx.close();
    }
  });

  test('cores forçadas: a luva vira só contorno, sem a retícula', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto(`/${ordem[0]!.slug}/`);
    const fundo = await page.locator('[data-proxima] .luva').evaluate((el) => getComputedStyle(el, '::before').backgroundImage);
    expect(fundo).toBe('none');
  });
});
