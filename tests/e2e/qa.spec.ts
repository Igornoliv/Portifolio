import { expect, test } from '@playwright/test';
import { allRoutes } from './routes';

/**
 * QA final (estágio e5, onda 7), no site pronto: o que a leitura das páginas montadas achou e não
 * tinha trava. Console limpo em toda rota, link interno que leva a algum lugar, o caminho (JSON-LD)
 * com o nome da página, o 404 sem endereço canônico, a seleção no botão da capa e o deslize das
 * capas só onde há margem para deslizar.
 */

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`;
};
const TINTA = rgb('#18110F');
const PAPEL = rgb('#E9B3C2');
const ROTAS = allRoutes();
const PERDIDA = '/nao-existe/';

test.describe('console limpo e CSP sem bloqueio em toda rota', () => {
  for (const vp of [
    { width: 1440, height: 900 },
    { width: 375, height: 812 },
  ]) {
    test(`${vp.width} px: nenhuma rota escreve erro no console nem viola a CSP`, async ({ browser }) => {
      test.setTimeout(120_000);
      const contexto = await browser.newContext({ viewport: vp });
      const page = await contexto.newPage();
      const erros: string[] = [];
      let rota = '';
      page.on('console', (m) => {
        if (m.type() !== 'error') return;
        // O próprio documento do 404 responde 404: é o esperado, não um recurso quebrado.
        if (rota === PERDIDA && /status of 404/.test(m.text()) && m.location().url.endsWith(PERDIDA)) return;
        erros.push(`${rota}: ${m.text()}`);
      });
      page.on('pageerror', (e) => erros.push(`${rota}: ${e.message}`));
      await page.addInitScript(() => {
        document.addEventListener('securitypolicyviolation', (e) => {
          console.error(`CSP ${e.violatedDirective} ${e.blockedURI}`);
        });
      });
      for (rota of [...ROTAS, PERDIDA]) {
        await page.goto(rota);
        await page.waitForLoadState('networkidle');
        // Rola até o fim: as imagens de baixo (lazy) também passam pela CSP.
        await page.evaluate(async () => {
          for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight) {
            scrollTo(0, y);
            await new Promise((r) => setTimeout(r, 30));
          }
        });
        await page.waitForLoadState('networkidle');
      }
      await contexto.close();
      expect(erros).toEqual([]);
    });
  }
});

test('todo link interno leva a uma página que existe, e toda âncora tem alvo', async ({ page, request }) => {
  test.setTimeout(120_000);
  const destinos = new Map<string, string>();
  for (const rota of [...ROTAS, PERDIDA]) {
    await page.goto(rota);
    const hrefs = await page.locator('a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
    for (const h of hrefs) {
      if (h.startsWith('#')) destinos.set(rota + h, rota);
      else if (h.startsWith('/')) destinos.set(h, rota);
    }
  }
  expect(destinos.size).toBeGreaterThan(20);
  const quebrados: string[] = [];
  const corpos = new Map<string, string>();
  for (const [destino, origem] of destinos) {
    const [caminho, ancora] = destino.split('#');
    if (!corpos.has(caminho)) {
      const res = await request.get(caminho);
      // A página perdida responde 404 com corpo: as âncoras dela (o pulo, o colofão) valem igual.
      corpos.set(caminho, res.status() === 200 || caminho === PERDIDA ? await res.text() : '');
    }
    const corpo = corpos.get(caminho) ?? '';
    if (!corpo) quebrados.push(`${origem} -> ${destino}`);
    else if (ancora && !corpo.includes(` id="${ancora}"`)) quebrados.push(`${origem} -> ${destino} (sem alvo)`);
  }
  expect(quebrados).toEqual([]);
});

test('o caminho (JSON-LD) chama a lista pelo nome da página: Todas as faixas', async ({ page }) => {
  await page.goto('/trabalhos/');
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).flatMap(
    (b) => JSON.parse(b) as Record<string, unknown>[],
  );
  const caminho = ld.find((x) => x['@type'] === 'BreadcrumbList') as { itemListElement: { name: string }[] };
  expect(caminho.itemListElement.map((i) => i.name)).toEqual(['Início', 'Todas as faixas']);
  await expect(page.locator('h1')).toHaveText('Todas as faixas');
});

test('o 404 não declara endereço canônico nem og:url (a página não tem endereço)', async ({ page }) => {
  await page.goto(PERDIDA);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await expect(page.locator('meta[property="og:url"]')).toHaveCount(0);
  // Controle: página normal segue com os dois.
  await page.goto('/sobre/');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://igornoliv.com/sobre/');
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', 'https://igornoliv.com/sobre/');
});

test('MIC-02 · no botão da capa (fundo de tinta), a seleção inverte e continua visível', async ({ page }) => {
  await page.goto('/');
  const cores = await page.evaluate(() => {
    const ler = (el: Element) => {
      const cs = getComputedStyle(el, '::selection');
      return [cs.backgroundColor, cs.color];
    };
    const cta = document.querySelector('[data-capa-cta]')!;
    return { fundo: getComputedStyle(cta).backgroundColor, cta: ler(cta), dentro: ler(cta.querySelector('span')!) };
  });
  expect(cores.fundo).toBe(TINTA);
  expect(cores.cta).toEqual([PAPEL, TINTA]);
  expect(cores.dentro).toEqual([PAPEL, TINTA]);
});

test.describe('MOV-09 · em janela estreita com mouse, a capa não desliza para a borda', () => {
  test.use({ reducedMotion: 'no-preference' });

  for (const largura of [320, 375, 500, 767]) {
    test(`${largura} px: no hover a capa fica no lugar e o rótulo já está à vista`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 800 });
      await page.goto('/trabalhos/');
      const card = page.locator('[data-parede-capas] [data-case-card]').first();
      await card.scrollIntoViewIfNeeded();
      const capa = card.locator('.capa');
      const antes = await capa.boundingBox();
      await capa.hover();
      await page.waitForTimeout(350);
      const depois = await capa.boundingBox();
      expect(Math.abs(depois!.x - antes!.x)).toBeLessThan(0.5);
      expect(await capa.evaluate((el) => getComputedStyle(el).transform)).toBe('none');
      expect(await card.locator('[data-tira-da-capa]').evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
      const m = await page.evaluate(() => ({
        largura: document.documentElement.clientWidth,
        rolagem: document.documentElement.scrollWidth,
      }));
      expect(m.rolagem).toBe(m.largura);
      // Sobra o respiro da página à direita da capa.
      expect(depois!.x + depois!.width).toBeLessThanOrEqual(m.largura - 12);
    });
  }

  test('controle: em 768 px a capa ainda desliza 16 px', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 900 });
    await page.goto('/trabalhos/');
    const capa = page.locator('[data-parede-capas] [data-case-card]').first().locator('.capa');
    await capa.scrollIntoViewIfNeeded();
    await capa.hover();
    await page.waitForTimeout(350);
    expect(await capa.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41)).toBe(16);
  });
});
