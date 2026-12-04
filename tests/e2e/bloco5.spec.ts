import { expect, test, type Page } from '@playwright/test';

/**
 * Bloco 5 (otimizações técnicas), no navegador. Nada aqui muda o que se vê: A2 marca a língua das
 * frases em inglês da TransPlanet para o leitor de tela; P2 reserva a linha do "Copiar e-mail" só
 * quando há JS, para o botão aparecer sem empurrar a lista do /contato/.
 */

test.describe('A2 · lang das frases em inglês', () => {
  test('/transplanet/: linha, takes, h2 em inglês e sinal com lang="en"; o rótulo oculto dos takes em pt-BR', async ({ page }) => {
    await page.goto('/transplanet/');
    const main = page.locator('main');
    await expect(main.locator('.cabeca__linha')).toHaveAttribute('lang', 'en');
    const cortados = main.locator('del.take__texto');
    expect(await cortados.count()).toBeGreaterThan(0);
    for (const del of await cortados.all()) await expect(del).toHaveAttribute('lang', 'en');
    await expect(main.locator('.take--ficou .take__texto')).toHaveAttribute('lang', 'en');
    // Os rótulos "Take cortado:" e "O take que ficou:" moram dentro do <del>/<strong>: voltam ao português.
    const rotulos = main.locator('.take__texto > .sr-only');
    expect(await rotulos.count()).toBe((await cortados.count()) + 1);
    for (const r of await rotulos.all()) await expect(r).toHaveAttribute('lang', 'pt-BR');
    for (const titulo of ['Does this sound natural?', 'Signal from 2047']) {
      await expect(main.locator('h2.fio__titulo', { hasText: titulo })).toHaveAttribute('lang', 'en');
    }
    // O rótulo pequeno do bloco segue em português, sem lang.
    await expect(main.locator('.fio__rotulo', { hasText: 'Em inglês' })).not.toHaveAttribute('lang', /.*/);
    await expect(main.locator('.sinal__linhas')).toHaveAttribute('lang', 'en');

    // Nenhum outro [lang] no main: só os pontos acima.
    const marcados = await main.locator('[lang]').evaluateAll((els) =>
      els.map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}=${el.getAttribute('lang')}`),
    );
    const esperado = [
      'p.cabeca__linha=en',
      ...Array.from({ length: await cortados.count() }, () => ['del.take__texto=en', 'span.sr-only=pt-BR']).flat(),
      'strong.take__texto=en',
      'span.sr-only=pt-BR',
      'h2.fio__titulo=en',
      'h2.fio__titulo=en',
      'ul.sinal__linhas=en',
    ];
    expect([...marcados].sort()).toEqual([...esperado].sort());
  });

  test('/: só a frase do muro da TransPlanet tem lang="en"', async ({ page }) => {
    await page.goto('/');
    const frases = page.locator('.muro__frase');
    expect(await frases.count()).toBeGreaterThan(1);
    const langs = await frases.evaluateAll((els) =>
      els.map((el) => ({ href: el.closest('[data-case-card]')?.querySelector('a[href]')?.getAttribute('href') ?? '', lang: el.getAttribute('lang') })),
    );
    const da = langs.filter((l) => l.href.includes('/transplanet/'));
    expect(da).toHaveLength(1);
    expect(da[0]!.lang).toBe('en');
    for (const l of langs.filter((x) => !x.href.includes('/transplanet/'))) expect(l.lang, l.href).toBeNull();
  });

  test('/trabalhos/: a linha da TransPlanet na lista e na capa com lang="en", as outras sem', async ({ page }) => {
    await page.goto('/trabalhos/');
    for (const seletor of ['[data-faixa-linha]', '.capa__linha']) {
      const langs = await page.locator(seletor).evaluateAll((els) =>
        els.map((el) => ({ href: el.closest('li, [data-capa]')?.querySelector('a[href]')?.getAttribute('href') ?? '', lang: el.getAttribute('lang') })),
      );
      const da = langs.filter((l) => l.href === '/transplanet/');
      expect(da, seletor).toHaveLength(1);
      expect(da[0]!.lang, seletor).toBe('en');
      for (const l of langs.filter((x) => x.href !== '/transplanet/')) expect(l.lang, `${seletor} ${l.href}`).toBeNull();
    }
  });

  test('/petfishing/: a linha da próxima faixa (TransPlanet) com lang="en"', async ({ page }) => {
    await page.goto('/petfishing/');
    await expect(page.locator('[data-proxima]')).toHaveAttribute('href', '/transplanet/');
    await expect(page.locator('.proxima__linha')).toHaveAttribute('lang', 'en');
  });
});

/** Soma do CLS (sem os deslocamentos logo depois de uma entrada do usuário), desde o começo da página. */
async function instalarCls(page: Page) {
  await page.addInitScript(() => {
    (window as unknown as { cls: number }).cls = 0;
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
        if (!e.hadRecentInput) (window as unknown as { cls: number }).cls += e.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
}

test.describe('P2 · /contato/ sem deslocamento', () => {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1440, height: 900 },
  ]) {
    test(`a ${viewport.width}: o "Copiar e-mail" aparece sem empurrar a lista (CLS 0)`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await instalarCls(page);
      // O script do botão fica preso na rede até a primeira medida: a linha tem de existir sem ele.
      let soltar!: () => void;
      const preso = new Promise<void>((r) => (soltar = r));
      await page.route('**/_astro/*.js', async (rota) => {
        const resposta = await rota.fetch();
        if ((await resposta.text()).includes('data-copiar-email')) await preso;
        await rota.fulfill({ response: resposta });
      });
      // O DOMContentLoaded espera o script de módulo (preso): basta o HTML chegar.
      await page.goto('/contato/', { waitUntil: 'commit' });
      const botao = page.locator('main button[data-copiar-email]');
      const redes = page.locator('[data-contato-redes]');
      // Medida só com o CSS aplicado (a linha já reservada) e as fontes resolvidas.
      await page.waitForFunction(() => {
        const p = document.querySelector('main p:has(> button[data-copiar-email])');
        return (
          !!p &&
          !!document.querySelector('[data-contato-redes]') &&
          getComputedStyle(p).minHeight === '48px' &&
          document.fonts.status === 'loaded'
        );
      });
      await expect(botao).toBeHidden();
      const antes = await redes.evaluate((el) => el.getBoundingClientRect().top + scrollY);
      soltar();
      await expect(botao).toBeVisible();
      const depois = await redes.evaluate((el) => el.getBoundingClientRect().top + scrollY);
      expect(depois).toBe(antes);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      expect(await page.evaluate(() => (window as unknown as { cls: number }).cls)).toBe(0);
    });
  }
});
