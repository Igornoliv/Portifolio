import { expect, test, type Page } from '@playwright/test';
import { curriculo } from '../../src/content/curriculo';

/** Currículo no Sobre (02/12/2026): seção visível, janela na própria página e PDF de texto real. */
// site.ts lê import.meta.env e não abre no Playwright: o caminho do PDF é repetido aqui.
const PDF = '/igor-oliveira-redator-curriculo.pdf';
const LINK = '[data-curriculo-abrir]';
const JANELA = 'dialog[data-curriculo]';
const abrir = async (page: Page) => {
  await page.goto('/sobre/');
  await page.locator(LINK).click();
  await expect(page.locator(JANELA)).toBeVisible();
};

test('a seção mostra toda a experiência em HTML, com cargo, empresa e período', async ({ page }) => {
  await page.goto('/sobre/');
  const secao = page.getByRole('region', { name: 'Currículo', exact: true });
  const linhas = (await secao.locator('li').allInnerTexts()).map((l) => l.replace(/\s+/g, ' ').trim());
  expect(linhas).toEqual(curriculo.experiencias.map((e) => `${e.periodo} ${e.cargo} · ${e.empresa}`));
  for (const c of curriculo.competencias) await expect(secao).toContainText(c);
  // O botão de baixar leva ao PDF do site.
  await expect(secao.getByRole('link', { name: /^Baixar currículo/ })).toHaveAttribute('href', PDF);
});

test('abre na mesma página, com texto selecionável e sem iframe; Esc fecha e devolve o foco', async ({ page, context }) => {
  await abrir(page);
  expect(new URL(page.url()).pathname).toBe('/sobre/');
  expect(context.pages()).toHaveLength(1);
  await expect(page.locator('iframe, embed, object')).toHaveCount(0);
  const janela = page.locator(JANELA);
  await expect(janela).toHaveAccessibleName(/Currículo: Igor Oliveira/);
  await expect(janela.locator('[data-curriculo-fechar]')).toBeFocused();
  for (const e of curriculo.experiencias) await expect(janela).toContainText(e.empresa);
  expect(await janela.evaluate((el) => {
    const s = getSelection()!;
    s.selectAllChildren(el.querySelector('article')!);
    return s.toString().includes('Teresa Perez');
  })).toBe(true);
  expect(await janela.evaluate((el) => getComputedStyle(el).userSelect)).not.toBe('none');
  await page.keyboard.press('Escape');
  await expect(janela).toBeHidden();
  await expect(page.locator(LINK)).toBeFocused();
  // O evento `close` pode vir depois de a janela sumir: espera por ele.
  await expect.poll(() => page.evaluate(() => document.documentElement.style.overflow)).toBe('');
});

test('"Fechar" e o clique no fundo fecham; reabrir funciona', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  await page.locator('[data-curriculo-fechar]').click();
  await expect(page.locator(JANELA)).toBeHidden();
  await page.locator(LINK).click();
  await expect(page.locator(JANELA)).toBeVisible();
  await page.mouse.click(20, 400);
  await expect(page.locator(JANELA)).toBeHidden();
});

test('arrastar a seleção do texto para fora da folha não fecha a janela', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  const p = (await page.locator('#cv-perfil + div p').first().boundingBox())!;
  await page.mouse.move(p.x + 400, p.y + 10);
  await page.mouse.down();
  await page.mouse.move(100, p.y + 10, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator(JANELA)).toBeVisible();
  expect(await page.evaluate(() => getSelection()!.toString().length)).toBeGreaterThan(0);
});

test('/sobre/#curriculo-completo já abre a janela; fechar devolve o foco ao link', async ({ page }) => {
  await page.goto('/sobre/#curriculo-completo');
  await expect(page.locator(JANELA)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator(JANELA)).toBeHidden();
  await expect(page.locator(LINK)).toBeFocused();
});

for (const [w, h] of [[360, 225], [320, 256], [390, 844]] as const) {
  test(`${w}×${h}: o link focado nunca fica atrás da barra`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await abrir(page);
    const n = await page.locator(`${JANELA} a`).count();
    for (const tecla of ['Tab', 'Shift+Tab']) {
      for (let i = 0; i < n; i++) {
        await page.keyboard.press(tecla);
        const coberto = await page.locator(JANELA).evaluate((el) => {
          const a = document.activeElement!;
          if (!a.closest('.cv')) return null;
          const barra = el.querySelector('[data-cv-barra]')!.getBoundingClientRect();
          const r = a.getBoundingClientRect();
          return r.top < barra.bottom - 0.5 && r.bottom > barra.top;
        });
        if (coberto !== null) expect(coberto, `${tecla} ${i}`).toBe(false);
      }
    }
  });
}

test('o link de um case dentro da janela leva ao case, com a rolagem solta', async ({ page }) => {
  await abrir(page);
  await page.locator(`${JANELA} a[href="/transplanet/"]`).click();
  await expect(page).toHaveURL(/\/transplanet\/$/);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY)).not.toBe('hidden');
});

for (const [w, h] of [[320, 640], [390, 844], [1440, 900]] as const) {
  test(`${w} px: nada passa da largura, a barra fica à vista e o alvo tem 44 px`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await abrir(page);
    const m = await page.locator(JANELA).evaluate((el) => {
      el.scrollTop = 600;
      const barra = el.querySelector('[data-cv-barra]')!.getBoundingClientRect();
      const alvos = [...el.querySelectorAll('[data-cv-barra] a, [data-cv-barra] button')].map((a) => a.getBoundingClientRect().height);
      const fora = [...el.querySelectorAll('.cv *')].filter((x) => x.getBoundingClientRect().right > el.getBoundingClientRect().right + 1 && !x.classList.contains('sr-only')).length;
      return { sobra: el.scrollWidth - el.clientWidth, topo: barra.top, alvos, fora };
    });
    expect(m.sobra).toBeLessThanOrEqual(0);
    expect(m.fora).toBe(0);
    expect(Math.abs(m.topo)).toBeLessThanOrEqual(1);
    for (const a of m.alvos) expect(a).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
}

test('impressão com a janela aberta: só o currículo, sem a barra', async ({ page }) => {
  await abrir(page);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('[data-cv-barra]')).toBeHidden();
  await expect(page.locator('.cv')).toBeVisible();
  await expect(page.locator('main h1')).toBeHidden();
  await expect(page.locator('footer')).toBeHidden();
});

test('o PDF é servido como PDF, com nome descritivo', async ({ request }) => {
  const r = await request.get(PDF);
  expect(r.status()).toBe(200);
  expect(r.headers()['content-type']).toContain('application/pdf');
  expect((await r.body()).subarray(0, 5).toString()).toBe('%PDF-');
});

test('dados estruturados do Sobre: casa atual, formação e idiomas', async ({ page }) => {
  await page.goto('/sobre/');
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).flatMap((b) => JSON.parse(b) as Record<string, unknown>[]);
  const p = ld.find((x) => x['@type'] === 'Person')!;
  expect(p.jobTitle).toBe('Redator');
  expect(p.worksFor).toMatchObject({ name: curriculo.experiencias[0]!.empresa });
  // Só cursos terminados: o MBA e o Redfull ainda correm.
  expect((p.alumniOf as { name: string }[]).map((a) => a.name)).toEqual(['Academia Internacional de Cinema', 'Universidade Cruzeiro do Sul']);
  expect(p.knowsLanguage).toEqual(['pt-BR', 'en', 'es']);
});

test.describe('sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('o link mostra o currículo na própria página', async ({ page }) => {
    await page.goto('/sobre/');
    await expect(page.locator(JANELA)).toBeHidden();
    await page.locator(LINK).click();
    await expect(page.locator(JANELA)).toBeVisible();
    await expect(page.locator('[data-curriculo-fechar]')).toBeHidden();
  });
});
