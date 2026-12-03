import { expect, test } from '@playwright/test';
import { SECTION_ROUTES, allRoutes } from './routes';

const EMAIL = 'oliveiraigor54@gmail.com';
const NAV = [
  { name: 'Trabalhos', href: '/trabalhos/' },
  { name: 'Sobre', href: '/sobre/' },
  { name: 'Contato', href: '/contato/' },
];

for (const route of allRoutes()) {
  test.describe(`casca em ${route}`, () => {
    test('tem 1 h1, link de pular e nav com 3 links', async ({ page }) => {
      await page.goto(route);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.getByRole('link', { name: 'Pular para o conteúdo' })).toHaveAttribute('href', '#conteudo');
      await expect(page.locator('main#conteudo')).toHaveCount(1);
      const nav = page.getByRole('navigation', { name: 'Principal' });
      for (const item of NAV) {
        await expect(nav.getByRole('link', { name: item.name })).toHaveAttribute('href', item.href);
      }
    });

    // NAV-07: na própria página, aria-current=page; num case, Trabalhos fica com aria-current=true
    // (o item atual do grupo). Na home, nada marcado. Um item só, sempre.
    test('marca só o item atual com aria-current', async ({ page }) => {
      await page.goto(route);
      const nav = page.getByRole('navigation', { name: 'Principal' });
      const current = nav.locator('[aria-current]');
      if (SECTION_ROUTES.includes(route)) {
        await expect(current).toHaveCount(1);
        await expect(current).toHaveAttribute('href', route);
        await expect(current).toHaveAttribute('aria-current', 'page');
      } else if (route === '/') {
        await expect(current).toHaveCount(0);
      } else {
        await expect(current).toHaveCount(1);
        await expect(current).toHaveAttribute('href', '/trabalhos/');
        await expect(current).toHaveAttribute('aria-current', 'true');
      }
    });

    // Regra nova (HOM-13, HOM-14, CTT-02): o rodapé traz a frase do Igor, o colofão com a nota da
    // capa e o único contador do site. Saem "Fim do lado B" e "Começo de uma conversa". O e-mail
    // aparece no rodapé, menos na home e no Contato, que já mostram o e-mail na página.
    test('rodapé com a frase, o colofão e o contador; e-mail público uma vez só por página', async ({ page }) => {
      await page.goto(route);
      const footer = page.getByRole('contentinfo');
      await expect(footer).not.toContainText('Fim do lado B');
      await expect(footer).not.toContainText('Começo de uma conversa');
      await expect(footer.locator('[data-rodape-frase]')).toHaveText('Prestando atenção desde 1997. Às vezes dá campanha.');
      const colofao = footer.locator('#colofao');
      await expect(colofao).toContainText('Homenagem declarada a IGOR (2019), de Tyler, the Creator.');
      await expect(colofao).toContainText('Sem relação com o artista, a gravadora ou as marcas dele.');
      await expect(colofao.locator('[data-prensagem]')).toHaveText(/^1ª prensagem · \d+ faixas( · \d+ takes riscados)?$/);
      await expect(colofao.locator('[data-cookies]')).toHaveText('Esta pasta não usa cookies.');
      // Sem ano de copyright: os únicos anos do rodapé são o da frase e o do disco homenageado.
      const anos = (await footer.innerText()).match(/\b(19|20)\d{2}\b/g) ?? [];
      expect(anos.sort()).toEqual(['1997', '2019']);
      expect(await footer.innerText()).not.toMatch(/©|copyright/i);
      const noRodape = footer.getByRole('link', { name: EMAIL });
      if (route === '/' || route === '/contato/') {
        await expect(noRodape).toHaveCount(0);
        await expect(page.locator(`main a[href="mailto:${EMAIL}"]`)).toHaveCount(1);
      } else {
        await expect(noRodape).toHaveAttribute('href', `mailto:${EMAIL}`);
      }
      // O IGOR✳ do pé é enfeite: sem nome e sem nada focável dentro.
      const logo = footer.locator('[data-rodape-logo]');
      await expect(logo).toHaveAttribute('aria-hidden', 'true');
      await expect(logo.locator('a, button, [tabindex]')).toHaveCount(0);
    });
  });
}

test.describe('menu mobile (375x812)', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('abre diálogo com os 3 links e o e-mail, e Esc fecha', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-menu-ready]').waitFor({ state: 'attached' });
    const button = page.getByRole('button', { name: 'Menu' });
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await button.click();

    const dialog = page.getByRole('dialog', { name: 'Menu' });
    await expect(dialog).toBeVisible();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    for (const item of NAV) {
      const link = dialog.getByRole('link', { name: item.name });
      await expect(link).toHaveAttribute('href', item.href);
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    await expect(dialog.getByRole('link', { name: EMAIL })).toHaveAttribute('href', `mailto:${EMAIL}`);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toBeFocused();
  });

  test('foco fica preso dentro do diálogo', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-menu-ready]').waitFor({ state: 'attached' });
    await page.getByRole('button', { name: 'Menu' }).click();
    const dialog = page.getByRole('dialog', { name: 'Menu' });
    await expect(dialog).toBeVisible();
    for (let i = 0; i < 9; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('dialog'))).toBe(true);
    }
    for (let i = 0; i < 9; i++) {
      await page.keyboard.press('Shift+Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('dialog'))).toBe(true);
    }
  });

  test('botão do menu some em telas largas', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Menu' })).toBeHidden();
  });

  // NAV-08 (Bloco 1): no celular, "Contato" fica ao lado de "Menu", a um toque, em qualquer página.
  test('o link "Contato" do cabeçalho fica ao lado do Menu, com 44 px, e leva ao contato', async ({ page }) => {
    for (const rota of ['/', '/sobre/', allRoutes().at(-1)!]) {
      await page.goto(rota);
      await page.locator('[data-menu-ready]').waitFor({ state: 'attached' });
      const contato = page.getByRole('banner').locator('[data-contato-topo]');
      await expect(contato, rota).toBeVisible();
      await expect(contato, rota).toHaveAttribute('href', '/contato/');
      await expect(contato, rota).toHaveText('Contato');
      const c = (await contato.boundingBox())!;
      expect(c.height, rota).toBeGreaterThanOrEqual(44);
      // À esquerda do Menu, na mesma linha (a ordem de Tab é a mesma: logo, Contato, Menu).
      const m = (await page.getByRole('button', { name: 'Menu' }).boundingBox())!;
      expect(c.x + c.width, rota).toBeLessThanOrEqual(m.x);
      expect(Math.abs(c.y + c.height / 2 - (m.y + m.height / 2)), rota).toBeLessThanOrEqual(2);
    }
    await page.goto('/sobre/');
    await page.getByRole('banner').locator('[data-contato-topo]').click();
    await expect(page).toHaveURL(/\/contato\/$/);
    await expect(page.getByRole('banner').locator('[data-contato-topo]')).toHaveAttribute('aria-current', 'page');
  });

  test('o link "Contato" do cabeçalho some a 1280; o "03 Contato" do menu principal continua', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/sobre/');
    await expect(page.getByRole('banner').locator('[data-contato-topo]')).toBeHidden();
    await expect(page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Contato' })).toBeVisible();
  });

  // Revisão do Bloco 1: a 320 px, o logo "IGOR ✳" não quebra em duas linhas ao lado de Contato e
  // Menu; com o texto a 130% (1.4.4 e 1.4.10), Contato e Menu descem juntos e nada passa da borda.
  test('a 320 o logo fica numa linha; com o texto a 130%, o cabeçalho quebra sem passar da borda', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    for (const rota of ['/sobre/', allRoutes().at(-1)!]) {
      await page.goto(rota);
      const logo = page.getByRole('banner').getByRole('link', { name: /página inicial/ });
      expect((await logo.boundingBox())!.height, rota).toBeLessThanOrEqual(48);
      const c = (await page.getByRole('banner').locator('[data-contato-topo]').boundingBox())!;
      const l = (await logo.boundingBox())!;
      expect(Math.abs(c.y + c.height / 2 - (l.y + l.height / 2)), rota).toBeLessThanOrEqual(2);
    }
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/sobre/');
    await page.locator('[data-menu-ready]').waitFor({ state: 'attached' });
    // Pelo CSSOM (a CSP não deixa injetar <style>): a fonte da raiz a 130%, como o texto grande do sistema.
    await page.evaluate(() => document.documentElement.style.setProperty('font-size', '130%'));
    const larg = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(larg).toBeLessThanOrEqual(360);
    const menu = (await page.getByRole('button', { name: 'Menu' }).boundingBox())!;
    expect(menu.x + menu.width).toBeLessThanOrEqual(360);
    // Contato continua à esquerda do Menu, na mesma linha.
    const c = (await page.getByRole('banner').locator('[data-contato-topo]').boundingBox())!;
    expect(c.x + c.width).toBeLessThanOrEqual(menu.x);
    expect(Math.abs(c.y + c.height / 2 - (menu.y + menu.height / 2))).toBeLessThanOrEqual(2);
  });
});

test.describe('navegação mobile sem JS (375x812)', () => {
  test.use({ viewport: { width: 375, height: 812 }, javaScriptEnabled: false });

  for (const item of NAV) {
    test(`chega a ${item.href} partindo de um case`, async ({ page }) => {
      await page.goto(allRoutes().at(-1)!);
      // O "Menu" do cabeçalho é um link para a navegação do rodapé até o script do menu ligar.
      // O <dialog> do menu está no HTML, fechado: os links dele não aparecem nem entram no Tab.
      await expect(page.locator('dialog[data-menu-janela]')).toBeHidden();
      await expect(page.getByRole('button', { name: 'Menu' })).toHaveCount(0);
      const menu = page.getByRole('link', { name: 'Menu' });
      await expect(menu).toBeVisible();
      await expect(menu).toHaveAttribute('href', '#site-nav');
      await menu.click();
      const footerNav = page.locator('#site-nav');
      await expect(footerNav).toBeInViewport();
      await footerNav.getByRole('link', { name: item.name }).click();
      await expect(page).toHaveURL(new RegExp(`${item.href}$`));
      await expect(page.locator('h1')).toBeVisible();
    });
  }

  // NAV-08 (Bloco 1): o "Contato" do cabeçalho é um link de verdade; sem JS funciona igual.
  test('o link "Contato" do cabeçalho leva ao contato sem JS', async ({ page }) => {
    await page.goto(allRoutes().at(-1)!);
    const contato = page.getByRole('banner').locator('[data-contato-topo]');
    await expect(contato).toBeVisible();
    await contato.click();
    await expect(page).toHaveURL(/\/contato\/$/);
    await expect(page.locator('h1')).toBeVisible();
  });
});

test.describe('cabeçalho e rodapé', () => {
  // HOM-01: na home o logo do cabeçalho não se repete (a capa já é o IGOR✳); nas outras, segue lá.
  test('o logo tem alvo de toque de 44 px, e não aparece no cabeçalho da home', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await expect(page.getByRole('banner').getByRole('link', { name: /página inicial/ })).toHaveCount(0);
    await page.goto('/sobre/');
    const logo = page.getByRole('link', { name: /página inicial/ });
    expect((await logo.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });

  test('o rodapé tem a navegação com os 3 links', async ({ page }) => {
    await page.goto('/sobre/');
    const nav = page.getByRole('contentinfo').getByRole('navigation', { name: 'Rodapé' });
    for (const item of NAV) {
      await expect(nav.getByRole('link', { name: item.name })).toHaveAttribute('href', item.href);
    }
  });
});

test.describe('menu mobile e mudança de largura', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('fecha o diálogo e libera a rolagem ao passar de 768 px', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-menu-ready]').waitFor({ state: 'attached' });
    await page.getByRole('button', { name: 'Menu' }).click();
    const dialog = page.getByRole('dialog', { name: 'Menu' });
    await expect(dialog).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('hidden');
    await page.setViewportSize({ width: 1024, height: 800 });
    await expect(dialog).toBeHidden();
    await expect.poll(() => page.evaluate(() => document.documentElement.style.overflow)).toBe('');
    expect(await page.evaluate(() => document.querySelector('dialog')!.open)).toBe(false);
  });
});
