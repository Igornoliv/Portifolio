import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { publishedInOrder } from './routes';

/**
 * EXP-05 · Prensa (Bloco 2, passos 1 a 3), no navegador: a peça do case no muro da home e na capa de
 * Todas as faixas. Nunca ampliada, com a caixa 16:9 reservada, o selo no canto do case, o
 * enquadramento do case, a retícula na luva, o link da capa por cima da peça e a placa de registro
 * do muro. A revelação na rolagem está em tests/e2e/revela.spec.ts.
 * A leitura do código está em tests/unit/prensa.test.ts.
 */

const ordem = publishedInOrder();

/** Largura do original (cabeçalho WebP) e zoom do enquadramento de cada case, lidos dos arquivos. */
function dadosDoCase(slug: string): { original: number; zoom: number } {
  const md = join(process.cwd(), 'src/content/cases', `${slug}.md`);
  const texto = readFileSync(md, 'utf8');
  const cover = texto.match(/^cover:[ \t]*"?([^"\r\n]+)"?/m)![1]!;
  const b = readFileSync(resolve(dirname(md), cover));
  const tag = b.toString('ascii', 12, 16);
  const original =
    tag === 'VP8X' ? 1 + b.readUIntLE(24, 3) : tag === 'VP8 ' ? b.readUInt16LE(26) & 0x3fff : 1 + (b.readUInt32LE(21) & 0x3fff);
  const zoom = Number(texto.match(/^capaEnquadramento:.*zoom:\s*([\d.]+)/m)?.[1] ?? 1);
  return { original, zoom };
}
/** As peças servidas pelo Astro (o único avif e webp da rota). */
const PECAS = /\/_astro\/.+\.(avif|webp)$/;
const DADOS = Object.fromEntries(ordem.map((c) => [c.slug, dadosDoCase(c.slug)]));

interface Medida {
  slug: string;
  /** Largura da imagem em CSS (a caixa dentro da moldura, sem o zoom). */
  css: number;
  /** Largura do arquivo que o navegador escolheu (o descritor w do srcset). */
  arquivo: number;
}

/** Rola até cada peça, espera a imagem carregar e lê a largura do arquivo escolhido. */
async function medirPecas(page: Page, seletor: string, hover = false): Promise<Medida[]> {
  const n = await page.locator(seletor).count();
  const saida: Medida[] = [];
  for (let i = 0; i < n; i++) {
    const peca = page.locator(seletor).nth(i);
    await peca.scrollIntoViewIfNeeded();
    if (hover) await peca.locator('xpath=ancestor::*[@data-case-card]').hover();
    await expect.poll(() => peca.locator('img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    saida.push(
      await peca.evaluate((el) => {
        const img = el.querySelector('img')!;
        const url = img.currentSrc;
        let arquivo = Number(img.getAttribute('width'));
        for (const s of [...el.querySelectorAll('source'), img]) {
          for (const parte of (s.getAttribute('srcset') ?? '').split(',')) {
            const [u, w] = parte.trim().split(/\s+/);
            if (u && w && url.endsWith(u)) arquivo = parseInt(w, 10);
          }
        }
        const href = el.closest('[data-case-card]')!.querySelector('a')!.getAttribute('href')!;
        // offsetWidth: a largura de layout, sem o scale do enquadramento (o zoom entra na conta à parte).
        return { slug: href.replace(/\//g, ''), css: img.offsetWidth, arquivo };
      }),
    );
  }
  return saida;
}

function conferirSemAmpliar(medidas: Medida[], dpr: number, onde: string) {
  expect(medidas.length, onde).toBe(ordem.length);
  for (const m of medidas) {
    const { original, zoom } = DADOS[m.slug]!;
    // O arquivo cobre a peça na tela (com o zoom do enquadramento) e nunca passa do original.
    expect(m.arquivo, `${onde} · ${m.slug}: ${m.arquivo}w para ${Math.round(m.css * zoom * dpr)} px físicos`).toBeGreaterThanOrEqual(m.css * zoom * dpr * 0.98);
    expect(m.arquivo, `${onde} · ${m.slug}`).toBeLessThanOrEqual(original);
  }
}

async function contexto(browser: Browser, largura: number, altura: number, dpr: number, toque: boolean) {
  return browser.newContext({ viewport: { width: largura, height: altura }, deviceScaleFactor: dpr, hasTouch: toque, isMobile: toque });
}

test.describe('Prensa · sem ampliar, por contexto', () => {
  test('1440, tela 2x, mouse: a peça do muro no hover e a de Todas as faixas', async ({ browser }) => {
    const ctx = await contexto(browser, 1440, 900, 2, false);
    const page = await ctx.newPage();
    await page.goto('/');
    conferirSemAmpliar(await medirPecas(page, '[data-muro] [data-capa-foto]', true), 2, 'muro 1440');
    await page.goto('/trabalhos/');
    conferirSemAmpliar(await medirPecas(page, '[data-parede-capas] [data-capa-foto]'), 2, 'parede 1440');
    await ctx.close();
  });

  test('390, tela 3x, toque: muro e Todas as faixas', async ({ browser }) => {
    const ctx = await contexto(browser, 390, 844, 3, true);
    const page = await ctx.newPage();
    await page.goto('/');
    conferirSemAmpliar(await medirPecas(page, '[data-muro] [data-capa-foto]'), 3, 'muro 390');
    await page.goto('/trabalhos/');
    conferirSemAmpliar(await medirPecas(page, '[data-parede-capas] [data-capa-foto]'), 3, 'parede 390');
    await ctx.close();
  });

  for (const largura of [820, 1024]) {
    test(`${largura}, tela 2x, toque: Todas as faixas`, async ({ browser }) => {
      const ctx = await contexto(browser, largura, 1180, 2, true);
      const page = await ctx.newPage();
      await page.goto('/trabalhos/');
      conferirSemAmpliar(await medirPecas(page, '[data-parede-capas] [data-capa-foto]'), 2, `parede ${largura}`);
      await ctx.close();
    });
  }

  test('1024, tela 2x, toque: o Lado B do muro (já em duas colunas)', async ({ browser }) => {
    const ctx = await contexto(browser, 1024, 768, 2, true);
    const page = await ctx.newPage();
    await page.goto('/');
    const medidas = await medirPecas(page, '[data-muro="B"] [data-capa-foto]');
    for (const m of medidas) {
      const { original, zoom } = DADOS[m.slug]!;
      expect(m.arquivo, m.slug).toBeGreaterThanOrEqual(m.css * zoom * 2 * 0.98);
      expect(m.arquivo, m.slug).toBeLessThanOrEqual(original);
    }
    expect(medidas.length).toBe(ordem.filter((c) => c.side === 'B').length);
    await ctx.close();
  });

  // O `sizes` do muro no toque a partir de 48rem descreve o layout do tablet (passo 3, §5.2): a peça
  // do Lado A ao lado da ficha, em metade da faixa, e o Lado B em duas colunas.
  test('820 e 1024, tela 2x, toque: o muro inteiro (layout do tablet)', async ({ browser }) => {
    for (const largura of [820, 1024]) {
      const ctx = await contexto(browser, largura, 1180, 2, true);
      const page = await ctx.newPage();
      await page.goto('/');
      conferirSemAmpliar(await medirPecas(page, '[data-muro] [data-capa-foto]'), 2, `muro ${largura}`);
      await ctx.close();
    }
  });
});

test.describe('Prensa · Todas as faixas com imagem', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('imagens preguiçosas com dimensões; a caixa 16:9 existe antes da imagem; CLS < 0,01; fileiras da mesma altura', async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { cls: number }).cls = 0;
      new PerformanceObserver((lista) => {
        for (const e of lista.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
          if (!e.hadRecentInput) (window as unknown as { cls: number }).cls += e.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    // As peças ficam presas na rede até a primeira medida: a caixa tem de existir sem a imagem.
    let soltar!: () => void;
    const presas = new Promise<void>((r) => (soltar = r));
    await page.route(PECAS, async (rota) => {
      await presas;
      await rota.continue();
    });
    await page.goto('/trabalhos/', { waitUntil: 'domcontentloaded' });
    const imgs = page.locator('[data-parede-capas] [data-case-card] img');
    await expect(imgs).toHaveCount(ordem.length);
    for (const img of await imgs.all()) {
      await expect(img).toHaveAttribute('loading', 'lazy');
      await expect(img).toHaveAttribute('width', /^\d+$/);
      await expect(img).toHaveAttribute('height', /^\d+$/);
    }
    // Sem nenhuma imagem baixada, toda janela já é 16:9.
    const caixas = await page.locator('[data-parede-capas] .prensa__janela').evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        // Imagem que ainda não baixou: naturalWidth 0.
        return { w: r.width, h: r.height, carregada: (el.querySelector('img') as HTMLImageElement).naturalWidth > 0 };
      }),
    );
    expect(caixas.filter((c) => c.carregada)).toEqual([]);
    for (const c of caixas) expect(Math.abs(c.h - (c.w * 9) / 16)).toBeLessThanOrEqual(1);
    // Solta as presas; as próximas passam direto (a promessa já resolveu). Sem unroute: ele
    // resolveria as pendentes por conta própria e o continue() delas falharia.
    soltar();
    // Rola a página inteira, devagar, e soma os deslocamentos.
    const altura = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y <= altura; y += 400) {
      await page.evaluate((top) => window.scrollTo(0, top), y);
      await page.waitForTimeout(60);
    }
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => (window as unknown as { cls: number }).cls)).toBeLessThan(0.01);
    // As capas da mesma fileira têm a mesma altura (a mais alta manda).
    const capas = await page.locator('[data-parede-capas] .capa').evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top + scrollY), h: r.height };
      }),
    );
    const fileiras = new Map<number, number[]>();
    for (const c of capas) fileiras.set(c.top, [...(fileiras.get(c.top) ?? []), c.h]);
    expect(fileiras.size).toBe(Math.ceil(ordem.length / 3));
    for (const [top, hs] of fileiras) expect(Math.max(...hs) - Math.min(...hs), `fileira em ${top}`).toBeLessThanOrEqual(1);
  });

  test('a retícula na luva; com cores forçadas, só o contorno', async ({ page }) => {
    await page.goto('/trabalhos/');
    const luva = page.locator('[data-parede-capas] .luva').first();
    expect(await luva.evaluate((el) => getComputedStyle(el, '::before').backgroundImage)).toMatch(/^radial-gradient\(.+\), radial-gradient\(/);
    await page.emulateMedia({ forcedColors: 'active' });
    expect(await luva.evaluate((el) => getComputedStyle(el, '::before').backgroundImage)).toBe('none');
  });
});

test.describe('Prensa · selo e enquadramento do case', () => {
  test('390 com toque: o selo no canto do case, por dentro da moldura; a A1 sem selo', async ({ browser }) => {
    const ctx = await contexto(browser, 390, 844, 3, true);
    const page = await ctx.newPage();
    for (const rota of ['/', '/trabalhos/']) {
      await page.goto(rota);
      const canto = async (slug: string) =>
        page.locator(`[data-case-card]:has(a[href="/${slug}/"]) [data-capa-foto]`).evaluate((el) => {
          const j = el.querySelector('.prensa__janela')!.getBoundingClientRect();
          const s = el.querySelector('[data-badge]')?.getBoundingClientRect();
          if (!s) return null;
          return { esq: s.left - j.left, dir: j.right - s.right, topo: s.top - j.top };
        });
      const a3 = await canto('transplanet');
      expect(a3, rota).not.toBeNull();
      expect(a3!.dir, `${rota} A3`).toBeLessThanOrEqual(3);
      expect(a3!.topo, `${rota} A3`).toBeLessThanOrEqual(3);
      for (const slug of ['petfishing', 'dupla-surpresa']) {
        const m = await canto(slug);
        expect(m, `${rota} ${slug}`).not.toBeNull();
        expect(m!.esq, `${rota} ${slug}`).toBeLessThanOrEqual(3);
        expect(m!.topo, `${rota} ${slug}`).toBeLessThanOrEqual(3);
      }
      expect(await canto('the-seat-issue'), rota).toBeNull();
    }
    await ctx.close();
  });

  test('o enquadramento: A5 com zoom 1,6 em 0% 45%; B5 inteira; A1 sem zoom', async ({ page }) => {
    for (const rota of ['/', '/trabalhos/']) {
      await page.goto(rota);
      const img = (slug: string) => page.locator(`[data-case-card]:has(a[href="/${slug}/"]) [data-capa-foto] img`);
      const estilo = (slug: string) =>
        img(slug).evaluate((el) => {
          const s = getComputedStyle(el);
          return { scale: s.scale, posicao: s.objectPosition, fit: s.objectFit };
        });
      expect(await estilo('old-spice'), rota).toEqual({ scale: '1.6', posicao: '0% 45%', fit: 'cover' });
      expect((await estilo('piraque')).fit, rota).toBe('contain');
      expect((await estilo('hotmart')).fit, rota).toBe('contain');
      expect((await estilo('the-seat-issue')).scale, rota).toMatch(/^(1|none)$/);
    }
  });
});

test.describe('Prensa · clicar na peça abre o case', () => {
  const ALVOS = ['the-seat-issue', 'transplanet', 'piraque'];

  for (const [nome, toque, largura, altura] of [
    ['1440 com mouse', false, 1440, 900],
    ['390 com toque', true, 390, 844],
  ] as const) {
    test(`${nome}: o centro da peça é o link da capa`, async ({ browser }) => {
      const ctx = await contexto(browser, largura, altura, 1, toque);
      const page = await ctx.newPage();
      for (const slug of ALVOS) {
        await page.goto('/trabalhos/');
        const janela = page.locator(`[data-parede-capas] [data-case-card]:has(a[href="/${slug}/"]) .prensa__janela`);
        await janela.scrollIntoViewIfNeeded();
        const r = (await janela.boundingBox())!;
        const x = r.x + r.width / 2;
        const y = r.y + r.height / 2;
        const alvo = await page.evaluate(
          ([px, py]) => {
            const el = document.elementFromPoint(px!, py!)!;
            const a = el.closest('a');
            return { href: a?.getAttribute('href') ?? null, cursor: getComputedStyle(el).cursor };
          },
          [x, y],
        );
        expect(alvo, `${nome} · ${slug}`).toEqual({ href: `/${slug}/`, cursor: 'pointer' });
        if (toque) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
        await expect(page).toHaveURL(new RegExp(`/${slug}/$`));
      }
      await ctx.close();
    });
  }
});

// Passo 2 · a placa de registro: a cor do lado atrás da peça do muro, que sai do registro (5 px para
// cima e para a esquerda) só com a peça à vista. Com mouse: no hover e no foco. No toque: só com o
// foco do teclado, e de peça já revelada. Nunca com "reduzir movimento"; some com cores forçadas.
test.describe('Prensa · a placa de registro', () => {
  const ladoB = ordem.find((c) => c.side === 'B')!;
  const peca = (page: Page, slug: string) => page.locator(`[data-muro]:has(a[href="/${slug}/"]) [data-capa-foto]`);
  const placa = (page: Page, slug: string) =>
    peca(page, slug).evaluate((el) => {
      const s = getComputedStyle(el, '::before');
      return { transform: s.transform, fundo: s.backgroundColor, display: s.display };
    });
  const NO_LUGAR = /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/;
  const FORA = 'matrix(1, 0, 0, 1, -5, -5)';

  test('1440 com mouse: parada em repouso, sai no hover da faixa; vermelho no Lado A, rosa no B', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    const a1 = peca(page, 'the-seat-issue');
    await a1.scrollIntoViewIfNeeded();
    await page.mouse.move(5, 5);
    const repouso = await placa(page, 'the-seat-issue');
    expect(repouso.transform).toMatch(NO_LUGAR);
    expect(repouso).toMatchObject({ fundo: 'rgb(240, 74, 58)', display: 'block' });

    await a1.locator('xpath=ancestor::*[@data-case-card]').hover();
    await page.waitForTimeout(250);
    expect((await placa(page, 'the-seat-issue')).transform).toBe(FORA);
    await page.mouse.move(5, 5);
    await expect.poll(async () => (await placa(page, 'the-seat-issue')).transform).toMatch(NO_LUGAR);

    expect((await placa(page, ladoB.slug)).fundo).toBe('rgb(222, 157, 178)');
  });

  test('1440 com "reduzir movimento": a placa não sai no hover', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const a1 = peca(page, 'the-seat-issue');
    await a1.scrollIntoViewIfNeeded();
    await a1.locator('xpath=ancestor::*[@data-case-card]').hover();
    await page.waitForTimeout(250);
    expect((await placa(page, 'the-seat-issue')).transform).toMatch(NO_LUGAR);
  });

  test('com cores forçadas, a placa some', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto('/');
    expect((await placa(page, 'the-seat-issue')).display).toBe('none');
  });

  test('820 com toque: tocar a faixa não tira a placa; o foco do teclado na faixa já revelada, sim', async ({ browser }) => {
    const ctx = await contexto(browser, 820, 1180, 1, true);
    const page = await ctx.newPage();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    const a1 = peca(page, 'the-seat-issue');
    await a1.scrollIntoViewIfNeeded();
    await expect(a1).toHaveAttribute('data-revela', /^(sim|pronto)$/);
    await a1.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));

    // O toque não navega aqui (o teste só quer o efeito do toque na placa).
    await page.evaluate(() => document.addEventListener('click', (e) => e.preventDefault(), { capture: true }));
    const r = (await a1.boundingBox())!;
    await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
    await page.waitForTimeout(250);
    await expect(page).toHaveURL(/\/$/);
    expect((await placa(page, 'the-seat-issue')).transform).toMatch(NO_LUGAR);

    const link = page.locator('[data-muro] a[href="/the-seat-issue/"]');
    await link.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab'); // foco pelo teclado: :focus-visible
    await expect(link).toBeFocused();
    expect(await link.evaluate((el) => el.matches(':focus-visible'))).toBe(true);
    await page.waitForTimeout(250);
    expect((await placa(page, 'the-seat-issue')).transform).toBe(FORA);
    await ctx.close();
  });
});
