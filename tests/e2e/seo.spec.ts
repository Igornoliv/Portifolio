import { expect, test } from '@playwright/test';
import { allRoutes } from './routes';

const ORIGIN = 'https://igornoliv.com';
const routes = allRoutes();

/** Largura e altura lidas do cabeçalho IHDR de um PNG. */
function pngSize(buf: Buffer) {
  expect(buf.subarray(1, 4).toString('latin1')).toBe('PNG');
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

test('cada página publicada tem title único', async ({ page }) => {
  const seen = new Map<string, string>();
  for (const route of routes) {
    await page.goto(route);
    const title = await page.title();
    expect(title.length, route).toBeGreaterThan(0);
    expect(seen.get(title), `title de ${route} repete o de ${seen.get(title)}`).toBeUndefined();
    seen.set(title, route);
  }
});

for (const route of routes) {
  test.describe(`SEO ${route}`, () => {
    test('description 50-160, canonical, lang e Twitter Card', async ({ page }) => {
      await page.goto(route);
      const description = await page.locator('meta[name="description"]').getAttribute('content');
      expect(description!.length).toBeGreaterThanOrEqual(50);
      expect(description!.length).toBeLessThanOrEqual(160);

      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${ORIGIN}${route}`);
      await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
      await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', `${ORIGIN}${route}`);
    });

    test('og:image responde 200 com PNG 1200x630', async ({ page, request }) => {
      await page.goto(route);
      const og = await page.locator('meta[property="og:image"]').getAttribute('content');
      expect(og).toMatch(new RegExp(`^${ORIGIN}/og/[a-z0-9-]+\\.png$`));
      await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', og!);
      // O HTML aponta para o domínio canônico; o arquivo é pedido ao ambiente em teste.
      const res = await request.get(new URL(og!).pathname);
      expect(res.status()).toBe(200);
      expect(res.headers()['content-type']).toContain('image/png');
      expect(pngSize(await res.body())).toEqual({ width: 1200, height: 630 });
    });

    test('JSON-LD presente e válido', async ({ page }) => {
      await page.goto(route);
      const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
      expect(blocks.length).toBeGreaterThan(0);
      for (const b of blocks) {
        const parsed = JSON.parse(b);
        const list = Array.isArray(parsed) ? parsed : [parsed];
        for (const item of list) expect(item['@context']).toBe('https://schema.org');
        expect(b).not.toContain('lovable.app');
      }
    });
  });
}

test('robots.txt aponta para o sitemap canônico e o sitemap existe', async ({ request }) => {
  const robots = await request.get('/robots.txt');
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain(`Sitemap: ${ORIGIN}/sitemap-index.xml`);
  const sitemap = await request.get('/sitemap-index.xml');
  expect(sitemap.status()).toBe(200);
});

test('llms.txt, favicon, apple-touch-icon e manifest respondem', async ({ request }) => {
  const llms = await request.get('/llms.txt');
  expect(llms.status()).toBe(200);
  expect(await llms.text()).toContain(`${ORIGIN}/`);
  for (const path of ['/favicon.svg', '/apple-touch-icon.png', '/site.webmanifest']) {
    expect((await request.get(path)).status(), path).toBe(200);
  }
  const touch = await request.get('/apple-touch-icon.png');
  expect(pngSize(await touch.body())).toEqual({ width: 180, height: 180 });
});

test('o head declara ícones e manifest', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('link[rel="icon"][href="/favicon.svg"]')).toHaveCount(1);
  await expect(page.locator('link[rel="apple-touch-icon"][href="/apple-touch-icon.png"]')).toHaveCount(1);
  await expect(page.locator('link[rel="manifest"][href="/site.webmanifest"]')).toHaveCount(1);
});
