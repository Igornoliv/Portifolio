import { expect, test, type Page } from '@playwright/test';
import { allRoutes } from './routes';

const CURSOR = '[data-album-cursor]';
const ROUTER_READY = () => !!history.state && 'index' in history.state;

/** Registra, durante uma navegação do ClientRouter, as animações de ::view-transition. */
async function trackViewTransitions(page: Page) {
  await page.waitForFunction(ROUTER_READY);
  await page.evaluate(() => {
    const w = window as unknown as { __vt: { duration: number; end: number }[]; __vtDone: boolean };
    w.__vt = [];
    w.__vtDone = false;
    const sample = () => {
      for (const a of document.getAnimations()) {
        const pseudo = (a.effect as KeyframeEffect | null)?.pseudoElement ?? '';
        if (!pseudo.startsWith('::view-transition')) continue;
        const t = a.effect!.getTiming();
        w.__vt.push({ duration: Number(t.duration), end: Number(t.delay ?? 0) + Number(t.duration) });
      }
      if (!w.__vtDone) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
    document.addEventListener('astro:after-swap', () => requestAnimationFrame(() => requestAnimationFrame(() => (w.__vtDone = true))), { once: true });
  });
}

async function viewTransitionTimings(page: Page) {
  await page.waitForFunction(() => (window as unknown as { __vtDone: boolean }).__vtDone);
  return page.evaluate(() => (window as unknown as { __vt: { duration: number; end: number }[] }).__vt);
}

test.describe('com reduzir movimento', () => {
  test.use({ reducedMotion: 'reduce' });

  // O site não tem cursor próprio (decisão da onda final, R8): nem o ✳ que seguia o mouse, nem
  // ilha para hidratar. O ponteiro é o do sistema, com ou sem reduzir movimento.
  test('não existe cursor próprio', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-menu-ready]').waitFor({ state: 'attached' });
    await page.mouse.move(200, 200);
    await page.mouse.move(320, 260);
    await expect(page.locator(CURSOR)).toHaveCount(0);
    await expect(page.locator('astro-island')).toHaveCount(0);
    expect(await page.evaluate(() => getComputedStyle(document.body).cursor)).toBe('auto');
    expect(await page.locator('a[href="/sobre/"]').first().evaluate((a) => getComputedStyle(a).cursor)).toBe('pointer');
  });

  for (const route of allRoutes()) {
    // Regra nova (MOV-00 e R7, onda 5): o título que subia ao entrar saiu do site (data-animate não
    // existe mais). A régua olha o que se mexeria com movimento permitido: na home, a chamada e a
    // abertura em três atos (EXP-03: as tarjas são pseudo-elementos das linhas e entram na conta
    // de document.getAnimations(), com a caneta); no Sobre, a caneta que assina o nome nos créditos (MOM-02) e a foto; no Contato, o título, o
    // e-mail e o botão; em Todas as faixas, a capa que desliza, o rótulo e a revelação do card
    // (MOV-09, Bloco 2); no muro da home, a peça que chega na rolagem (Bloco 2); na faixa, o título e
    // a peça principal; nos cases do Bloco 3, o relógio, o véu, a troca da virada e o sinal. E, em
    // toda rota, nenhuma animação viva.
    test(`o momento da página fica parado em ${route}`, async ({ page }) => {
      await page.goto(route);
      await expect(page.locator('[data-animate]')).toHaveCount(0);
      const momentos: Record<string, string> = {
        '/': '.bordao, .bordao *, [data-capa-logo], [data-capa-cta], [data-muro] [data-capa-foto]',
        '/trabalhos/': 'h1, [data-parede-capas] .capa, [data-parede-capas] [data-tira-da-capa], [data-parede-capas] [data-case-card]',
        '/sobre/': 'h1, [data-creditos-autor], [data-creditos-autor] *, [data-foto-sobre]',
        '/contato/': 'h1, [data-email-texto], button[data-copiar-email]',
        '/piraque/': 'h1, .cabeca img, .relogio__visor, [data-moldura="relogio"] .moldura',
        '/the-seat-issue/': 'h1, .cabeca img, .veu__pano',
        '/petfishing/': 'h1, .cabeca img, [data-modulo="virada"] .moldura',
        '/transplanet/': 'h1, .cabeca img, .sinal__linha',
      };
      const animated = await page.locator(momentos[route] ?? 'h1, .cabeca img').evaluateAll((els) =>
        els.map((el) => {
          const s = getComputedStyle(el);
          return { name: s.animationName, transition: s.transitionDuration };
        }),
      );
      expect(animated.length).toBeGreaterThan(0);
      for (const s of animated) {
        expect(s.name).toBe('none');
        expect(s.transition).toBe('0s');
      }
      expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    });
  }

  test('cards não se inclinam no hover', async ({ page }) => {
    await page.goto('/');
    const card = page.locator('[data-case-card]').first();
    await card.hover();
    const s = await card.evaluate((el) => {
      const c = getComputedStyle(el);
      return { transform: c.transform, transition: c.transitionDuration };
    });
    expect(s.transform).toBe('none');
    expect(s.transition).toBe('0s');
  });

  test('navegar entre páginas não dispara ::view-transition com duração', async ({ page }) => {
    await page.goto('/');
    await trackViewTransitions(page);
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Sobre' }).click();
    await expect(page).toHaveURL(/\/sobre\/$/);
    const timings = await viewTransitionTimings(page);
    expect(timings.filter((t) => t.duration > 0)).toEqual([]);
  });
});

test.describe('sem a preferência (movimento permitido)', () => {
  test.use({ reducedMotion: 'no-preference' });

  // O site não tem cursor próprio (decisão da onda final, R8): nem o ✳ que seguia o mouse, nem
  // ilha para hidratar. O ponteiro é o do sistema também com movimento permitido e ponteiro fino.
  test('não existe cursor próprio', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-menu-ready]').waitFor({ state: 'attached' });
    await page.mouse.move(200, 200);
    await page.mouse.move(320, 260);
    await expect(page.locator(CURSOR)).toHaveCount(0);
    await expect(page.locator('astro-island')).toHaveCount(0);
    expect(await page.evaluate(() => getComputedStyle(document.body).cursor)).toBe('auto');
    expect(await page.locator('a[href="/sobre/"]').first().evaluate((a) => getComputedStyle(a).cursor)).toBe('pointer');
  });

  // Regra nova (MOV-00 e R7, onda 5; MOV-08 cortado): título nenhum sobe ao entrar na tela, nem
  // com movimento permitido. Antes, o h1 de Todas as faixas e o das faixas animavam em até 600 ms.
  test('o título não se anima ao entrar: nem em Todas as faixas, nem na faixa', async ({ page }) => {
    for (const rota of ['/trabalhos/', allRoutes().at(-1)!]) {
      await page.goto(rota);
      await expect(page.locator('[data-animate]')).toHaveCount(0);
      const s = await page.locator('h1').evaluate((el) => {
        const c = getComputedStyle(el);
        return { name: c.animationName, transform: c.transform };
      });
      expect(s, rota).toEqual({ name: 'none', transform: 'none' });
    }
  });

  // Regra nova (CAP-01, R7): a capa-single fica reta. Mesmo com movimento permitido, o card não
  // inclina no hover (antes: -0,6°, e a imagem a 1,02): só o nome ganha sublinhado.
  test('card não inclina nem com movimento permitido; no hover, só o nome sublinha', async ({ page }) => {
    await page.goto('/');
    const card = page.locator('[data-case-card]').first();
    await card.hover();
    await expect(card.locator('.muro__nome a')).toHaveCSS('text-decoration-line', 'underline');
    expect(await card.evaluate((el) => getComputedStyle(el).transform)).toBe('none');
    await expect(card.locator('[data-card-media]')).toHaveCount(0);
  });

  // Regra nova (MOV-03, onda 5): da home para o Sobre a página não vira mais o disco (antes, toda
  // navegação girava, em até 400 ms). É troca curta, de até 200 ms. O giro, que só acontece entre
  // o Lado A e o Lado B, está em onda5.spec.ts.
  test('da home para o Sobre: troca curta, com ::view-transition de até 200 ms', async ({ page }) => {
    await page.goto('/');
    await trackViewTransitions(page);
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Sobre' }).click();
    await expect(page).toHaveURL(/\/sobre\/$/);
    const timings = await viewTransitionTimings(page);
    const root = timings.filter((t) => t.duration > 0);
    expect(root.length).toBeGreaterThan(0);
    for (const t of root) expect(t.end).toBeLessThanOrEqual(200);
  });

  test('navegação suave mantém a página íntegra (1 h1, título visível)', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(ROUTER_READY);
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Contato' }).click();
    await expect(page).toHaveURL(/\/contato\/$/);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText('Bora fazer alguma coisa?');
    await expect(page.locator('h1')).toBeVisible();
  });
});

test.describe('celular (ponteiro grosso)', () => {
  test.use({ viewport: { width: 393, height: 851 }, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });

  test('não existe cursor próprio nem ilha', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.mouse.move(100, 100);
    await expect(page.locator(CURSOR)).toHaveCount(0);
    await expect(page.locator('astro-island')).toHaveCount(0);
  });
});
