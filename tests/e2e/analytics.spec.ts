import { expect, test, type Page } from '@playwright/test';
import { publishedInOrder } from './routes';

// Roda no projeto "analytics" (build com IDs de teste, ver playwright.config.ts).
const CF_BEACON = 'https://static.cloudflareinsights.com/beacon.min.js';
const UMAMI = 'https://cloud.umami.is/script.js';
const slug = publishedInOrder()[0]!.slug;

declare global {
  interface Window {
    __umamiCalls: [string, Record<string, unknown>][];
  }
}

/** Intercepta os dois scripts externos (sem rede) e troca window.umami por um espião. */
async function mockAnalytics(page: Page) {
  const requested: string[] = [];
  for (const url of [CF_BEACON, UMAMI]) {
    await page.route(url, (route) => {
      requested.push(url);
      return route.fulfill({ contentType: 'text/javascript', body: '/* stub */' });
    });
  }
  await page.addInitScript(() => {
    window.__umamiCalls = [];
    (window as unknown as { umami: unknown }).umami = {
      track: (name: string, data: Record<string, unknown>) => window.__umamiCalls.push([name, data]),
    };
  });
  return requested;
}

test('carrega Cloudflare Web Analytics e Umami Cloud, com os IDs configurados', async ({ page }) => {
  const requested = await mockAnalytics(page);
  await page.goto('/');
  await expect.poll(() => requested).toEqual(expect.arrayContaining([CF_BEACON, UMAMI]));
  await expect(page.locator(`script[src="${CF_BEACON}"]`)).toHaveAttribute('data-cf-beacon', /"token":\s*"[^"]+"/);
  await expect(page.locator(`script[src="${UMAMI}"]`)).toHaveAttribute('data-website-id', /.+/);
  // Só conta visitas no domínio de produção (não em workers.dev, localhost ou previews).
  await expect(page.locator(`script[src="${UMAMI}"]`)).toHaveAttribute('data-domains', 'igornoliv.com');
});

test('não grava cookies em nenhuma página', async ({ page }) => {
  await mockAnalytics(page);
  await page.goto('/');
  await page.goto('/trabalhos/');
  await page.goto(`/${slug}/`);
  expect(await page.evaluate(() => document.cookie)).toBe('');
  expect(await page.context().cookies()).toEqual([]);
});

test('links de e-mail, LinkedIn e Instagram têm evento de contato por canal', async ({ page }) => {
  await mockAnalytics(page);
  const canais = {
    email: '^mailto:',
    linkedin: 'linkedin\.com/in/igornoliv',
    instagram: 'instagram\.com/igornoliv',
  };
  for (const route of ['/', '/contato/', '/sobre/']) {
    await page.goto(route);
    for (const [canal, source] of Object.entries(canais)) {
      const found = await page.evaluate(
        (src) =>
          [...document.querySelectorAll('a[href]')]
            .filter((a) => new RegExp(src).test(a.getAttribute('href') ?? ''))
            .map((a) => [a.getAttribute('data-umami-event'), a.getAttribute('data-umami-event-canal')]),
        source,
      );
      for (const [evento, canalAttr] of found) {
        expect(evento, `${route} ${canal}`).toBe('contato');
        expect(canalAttr, `${route} ${canal}`).toBe(canal);
      }
    }
  }
  // Os três canais existem na página de contato (menu, corpo e rodapé podem repetir o e-mail).
  await page.goto('/contato/');
  for (const canal of Object.keys(canais)) {
    await expect(page.locator(`a[data-umami-event="contato"][data-umami-event-canal="${canal}"]`)).not.toHaveCount(0);
  }
});

test('ao rolar até o fim do case dispara case-lido uma única vez', async ({ page }) => {
  await mockAnalytics(page);
  await page.goto(`/${slug}/`);
  const fimDoCase = page.locator('[data-read-sentinel]');
  expect(await page.evaluate(() => window.__umamiCalls)).toEqual([]);
  await fimDoCase.scrollIntoViewIfNeeded();
  await expect.poll(() => page.evaluate(() => window.__umamiCalls.length)).toBe(1);
  // Sobe e desce de novo: continua 1.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await fimDoCase.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.__umamiCalls)).toEqual([['case-lido', { slug }]]);
});

test('não dispara case-lido na home nem sem rolar', async ({ page }) => {
  await mockAnalytics(page);
  await page.goto('/');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.__umamiCalls)).toEqual([]);
});

test('dispara case-lido quando o Umami carrega com o fim do case já na tela', async ({ page }) => {
  // Umami lento: o script só "chega" depois que o leitor já está no fim do case.
  await page.route(CF_BEACON, (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.route(UMAMI, (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.addInitScript(() => {
    window.__umamiCalls = [];
  });
  await page.goto(`/${slug}/`);
  await page.locator('[data-read-sentinel]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.__umamiCalls)).toEqual([]);
  await page.evaluate(() => {
    (window as unknown as { umami: unknown }).umami = {
      track: (name: string, data: Record<string, unknown>) => window.__umamiCalls.push([name, data]),
    };
  });
  await expect.poll(() => page.evaluate(() => window.__umamiCalls)).toEqual([['case-lido', { slug }]]);
});

// Aceite da onda 1 (o resto está em aceite.spec.ts): com os scripts de analytics na página, a
// "Próxima" da barra continua sendo uma navegação suave do ClientRouter. O Umami só toma o clique
// para si quando existe um data-before-send; aqui não existe nenhum.
test('próxima faixa pela barra: troca sem recarregar, com os atributos do Umami e sem before-send', async ({ page }) => {
  await mockAnalytics(page);
  const disco = publishedInOrder();
  const [origem, destino] = disco;
  test.skip(!destino, 'disco com um case só');
  await page.goto(`/${origem!.slug}/`);
  await page.waitForFunction(() => !!history.state && 'index' in history.state);

  await expect(page.locator(`script[src="${UMAMI}"]`)).toHaveCount(1);
  await expect(page.locator('[data-before-send]')).toHaveCount(0);
  const barra = page.locator('#faixas-nav [data-faixa-link="proxima"]');
  await expect(barra).toHaveAttribute('data-umami-event', 'proxima-faixa');
  await expect(barra).toHaveAttribute('data-umami-event-origem', 'barra');
  const card = page.getByRole('navigation', { name: 'Fim da faixa' }).locator('[data-faixa-link="proxima"]');
  await expect(card).toHaveAttribute('data-umami-event', 'proxima-faixa');
  await expect(card).toHaveAttribute('data-umami-event-origem', 'fim');

  // Um marcador em window só sobrevive se a página não recarregar.
  await page.evaluate(() => ((window as unknown as { __marca: string }).__marca = 'viva'));
  const indice = await page.evaluate(() => history.state.index as number);
  await barra.click();
  await expect(page).toHaveURL(new RegExp(`/${destino!.slug}/$`));
  // A barra já é a da página nova (o avanço aponta para depois do destino).
  await expect(page.locator('#faixas-nav [data-faixa-link]')).toHaveAttribute('href', `/${(disco[2] ?? origem)!.slug}/`);
  expect(await page.evaluate(() => (window as unknown as { __marca?: string }).__marca)).toBe('viva');
  expect(await page.evaluate(() => history.state.index as number)).toBe(indice + 1);
});

test('case-lido funciona depois de uma navegação do ClientRouter', async ({ page }) => {
  await mockAnalytics(page);
  await page.goto('/trabalhos/');
  await page.locator(`main a[href="/${slug}/"]`).first().click();
  await expect(page).toHaveURL(new RegExp(`/${slug}/$`));
  await page.locator('[data-read-sentinel]').scrollIntoViewIfNeeded();
  await expect.poll(() => page.evaluate(() => window.__umamiCalls)).toEqual([['case-lido', { slug }]]);
});
