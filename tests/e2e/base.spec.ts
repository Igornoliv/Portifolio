import { expect, test, type Page } from '@playwright/test';
import { allRoutes, publishedInOrder } from './routes';

// Onda 2: base, tipografia e cor, conferidas no navegador.

const INK = 'rgb(24, 17, 15)'; // #18110F
const PAPER = 'rgb(233, 179, 194)'; // #E9B3C2
const INK_SOFT = 'rgb(74, 56, 62)'; // #4A383E
const PAPER_DEEP = 'rgb(222, 157, 178)'; // #DE9DB2
const LABEL_INK = 'rgb(143, 29, 20)'; // #8F1D14, só no destaque da capa (4,97:1)

const ordem = publishedInOrder();
const ladoA = ordem.filter((c) => c.side === 'A');
/** Última faixa do Lado A: o card do fim traz a fala do narrador ("ELE VIRA O DISCO."). */
const comNarrador = `/${ladoA.at(-1)!.slug}/`;
const semNarrador = `/${ladoA[0]!.slug}/`;

/** Arquivos de fonte que a página pediu, pelo nome. */
async function fontesPedidas(page: Page, rota: string): Promise<string[]> {
  const pedidas: string[] = [];
  page.on('request', (r) => {
    if (r.resourceType() === 'font' || /\.woff2?(\?|$)/.test(r.url())) pedidas.push(r.url().split('/').pop()!);
  });
  await page.goto(rota);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState('networkidle');
  return pedidas;
}

const estilo = (page: Page, seletor: string) =>
  page
    .locator(seletor)
    .first()
    .evaluate((el) => {
      const s = getComputedStyle(el);
      return { familia: s.fontFamily, peso: s.fontWeight, tamanho: s.fontSize, estilo: s.fontStyle, caixa: s.textTransform, cor: s.color, fundo: s.backgroundColor };
    });

test.describe('TC-01 e TC-02: fontes', () => {
  test('texto e título em Archivo; o título no peso 900 e o rótulo no 700', async ({ page }) => {
    await page.goto('/sobre/');
    await page.evaluate(() => document.fonts.ready);
    expect((await estilo(page, 'body')).familia).toMatch(/^"?Archivo Variable"?, "?Archivo reserva"?, Arial/);
    const h1 = await estilo(page, 'h1');
    expect(h1.familia).toMatch(/^"?Archivo Variable/);
    expect(h1.peso).toBe('900');
    const h2 = await estilo(page, 'h2');
    expect(h2.peso).toBe('900');
    const menu = await estilo(page, 'nav[aria-label="Principal"] a');
    expect(menu).toMatchObject({ peso: '700', tamanho: '14px', caixa: 'uppercase' });
    expect(menu.familia).toMatch(/^"?Archivo Variable/);
    // A fonte chegou de verdade (não é a reserva).
    expect(await page.evaluate(() => document.fonts.check('900 20px "Archivo Variable"'))).toBe(true);
    // Nenhum texto do site em fonte mono, fora a fala do narrador (onda 4: "ELE PEGA A CANETA.").
    await expect(page.locator('[data-narrador]')).toHaveCount(1);
    const monos = await page.evaluate(() =>
      [...document.querySelectorAll('body *')]
        .filter((el) => /mono|courier|plex/i.test(getComputedStyle(el).fontFamily) && !el.closest('[data-narrador]'))
        .map((el) => el.tagName),
    );
    expect(monos).toEqual([]);
  });

  for (const rota of ['/contato/', semNarrador]) {
    test(`${rota} baixa um arquivo de fonte só: a Archivo de peso variável`, async ({ page }) => {
      const pedidas = await fontesPedidas(page, rota);
      expect([...new Set(pedidas)].map((f) => f.replace(/\.[\w-]+\.woff2$/, '.woff2'))).toEqual(['archivo-latin-wght-normal.woff2']);
    });
  }

  // Bloco 8: as bônus (roteiro em Courier 400 e 700, CASE-08) moram em Todas as faixas.
  test('/trabalhos/ baixa a Archivo e a Courier Prime do roteiro das bônus, sem pré-carregar a Courier', async ({ page }) => {
    const pedidas = [...new Set(await fontesPedidas(page, '/trabalhos/'))].map((f) => f.replace(/\.[\w-]+\.woff2$/, '.woff2')).sort();
    expect(pedidas).toEqual(['archivo-latin-wght-normal.woff2', 'courier-prime-latin-400-normal.woff2', 'courier-prime-latin-700-normal.woff2']);
    const precarga = await page.locator('link[rel="preload"][as="font"]').evaluateAll((ls) => ls.map((l) => l.getAttribute('href') ?? ''));
    expect(precarga).toHaveLength(1);
    expect(precarga[0]).toMatch(/archivo/);
    const outros = await page.evaluate(() =>
      [...document.querySelectorAll('body *')].filter((el) => /courier/i.test(getComputedStyle(el).fontFamily) && !el.closest('[data-roteiro]')).map((el) => el.tagName),
    );
    expect(outros).toEqual([]);
  });

  // A home tem as falas do narrador (Courier itálica). Nenhuma Courier é pré-carregada.
  test('/ baixa a Archivo e a Courier Prime itálica da fala, sem pré-carregar a Courier', async ({ page }) => {
    const pedidas = [...new Set(await fontesPedidas(page, '/'))].map((f) => f.replace(/\.[\w-]+\.woff2$/, '.woff2')).sort();
    expect(pedidas).toEqual([
      'archivo-latin-wght-normal.woff2',
      'archivo-muro.woff2',
      'courier-prime-latin-400-italic.woff2',
    ]);
    const precarga = await page.locator('link[rel="preload"][as="font"]').evaluateAll((ls) => ls.map((l) => l.getAttribute('href') ?? ''));
    expect(precarga).toHaveLength(1);
    expect(precarga[0]).toMatch(/archivo/);
    const outros = await page.evaluate(() =>
      [...document.querySelectorAll('body *')]
        .filter((el) => /courier/i.test(getComputedStyle(el).fontFamily) && !el.closest('[data-narrador], [data-roteiro]'))
        .map((el) => el.tagName),
    );
    expect(outros).toEqual([]);
  });

  test('a Courier Prime só baixa onde o narrador fala, e só o itálico', async ({ page }) => {
    const pedidas = [...new Set(await fontesPedidas(page, comNarrador))].map((f) => f.replace(/\.[\w-]+\.woff2$/, '.woff2')).sort();
    expect(pedidas).toEqual(['archivo-latin-wght-normal.woff2', 'courier-prime-latin-400-italic.woff2']);
    const fala = page.locator('[data-narrador]');
    await expect(fala).toHaveCount(1);
    const s = await estilo(page, '[data-narrador]');
    expect(s.familia).toMatch(/^"?Courier Prime/);
    expect(s).toMatchObject({ estilo: 'italic', caixa: 'uppercase', peso: '400', cor: INK });
    expect(parseFloat(s.tamanho)).toBeGreaterThanOrEqual(14);
    expect(parseFloat(s.tamanho)).toBeLessThanOrEqual(16);
    // Só a fala usa a Courier: menu, rótulos e créditos saíram dela.
    const outros = await page.evaluate(() =>
      [...document.querySelectorAll('body *')]
        .filter((el) => /courier/i.test(getComputedStyle(el).fontFamily) && !el.closest('[data-narrador]'))
        .map((el) => `${el.tagName}.${el.className}`),
    );
    expect(outros).toEqual([]);
  });

  test('pré-carga: um <link>, da Archivo, com até 35 KB; a Courier nunca é pré-carregada', async ({ page, request }) => {
    for (const rota of ['/', comNarrador]) {
      await page.goto(rota);
      const links = await page.locator('link[rel="preload"][as="font"]').evaluateAll((els) =>
        els.map((l) => ({ href: l.getAttribute('href')!, tipo: l.getAttribute('type'), cors: l.hasAttribute('crossorigin') })),
      );
      expect(links, rota).toHaveLength(1);
      expect(links[0]).toMatchObject({ tipo: 'font/woff2', cors: true });
      expect(links[0]!.href).toMatch(/\/_astro\/archivo-latin-wght-normal\.[\w-]+\.woff2$/);
      const corpo = await (await request.get(links[0]!.href)).body();
      expect(corpo.length).toBeLessThanOrEqual(35_840);
    }
  });

  // Bloco 3 · o sinal de 2047 (TransPlanet) passou para a Archivo (decisão do Igor): a rota
  // não baixa mais a Courier Prime e nenhum elemento dela usa essa letra.
  test('a TransPlanet baixa só a Archivo, com uma pré-carga', async ({ page }) => {
    const pedidas = [...new Set(await fontesPedidas(page, '/transplanet/'))].map((f) => f.replace(/\.[\w-]+\.woff2$/, '.woff2')).sort();
    expect(pedidas).toEqual(['archivo-latin-wght-normal.woff2']);
    const precarga = await page.locator('link[rel="preload"][as="font"]').evaluateAll((ls) => ls.map((l) => l.getAttribute('href') ?? ''));
    expect(precarga).toHaveLength(1);
    expect(precarga[0]).toMatch(/archivo/);
    const outros = await page.evaluate(() =>
      [...document.querySelectorAll('body *')]
        .filter((el) => /courier/i.test(getComputedStyle(el).fontFamily))
        .map((el) => `${el.tagName}.${el.className}`),
    );
    expect(outros).toEqual([]);
  });

  test('BASE-12: o rodapé aponta para as duas licenças, e elas respondem com o texto da OFL', async ({ page, request }) => {
    await page.goto('/contato/');
    const rodape = page.getByRole('contentinfo');
    for (const [nome, arquivo] of [
      ['Archivo', '/fonts/OFL-archivo.txt'],
      ['Courier Prime', '/fonts/OFL-courier-prime.txt'],
    ] as const) {
      await expect(rodape.getByRole('link', { name: nome, exact: true })).toHaveAttribute('href', arquivo);
      const r = await request.get(arquivo);
      expect(r.status()).toBe(200);
      expect(await r.text()).toContain('SIL OPEN FONT LICENSE Version 1.1');
    }
    await expect(rodape).toContainText('SIL OFL 1.1');
  });

  test('BASE-11: /fontes/ não existe mais', async ({ request }) => {
    expect((await request.get('/fontes/')).status()).toBe(404);
    expect(await (await request.get('/sitemap-0.xml')).text()).not.toContain('/fontes/');
  });
});

test.describe('TC-05 e TC-06: cor', () => {
  test('tinta nova no rosa, em todas as rotas', async ({ page }) => {
    for (const rota of allRoutes()) {
      await page.goto(rota, { waitUntil: 'domcontentloaded' });
      const s = await estilo(page, 'body');
      expect(s, rota).toMatchObject({ cor: INK, fundo: PAPER });
    }
  });

  test('nenhum texto do site é branco, amarelo ou meio transparente', async ({ page }) => {
    for (const rota of allRoutes()) {
      await page.goto(rota, { waitUntil: 'domcontentloaded' });
      const fora = await page.evaluate(
        ([ink, paper, soft, deep, labelInk]) => {
          const ok = new Set([ink, paper, soft, deep]);
          const achados = new Set<string>();
          for (const el of document.querySelectorAll('body *')) {
            if (!(el as HTMLElement).offsetParent && getComputedStyle(el).position !== 'fixed') continue;
            const temTexto = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
            if (!temTexto) continue;
            const cor = getComputedStyle(el).color;
            // O vermelho-tinta só vale no destaque da capa (briefing de 30/11).
            if (cor === labelInk && el.closest('[data-capa-destaque]')) continue;
            if (!ok.has(cor)) achados.add(`${el.tagName} ${cor}`);
          }
          return [...achados];
        },
        [INK, PAPER, INK_SOFT, PAPER_DEEP, LABEL_INK],
      );
      expect(fora, rota).toEqual([]);
    }
  });

  test('o botão em tinta escurece para ink-soft no hover, sem ficar transparente', async ({ page }) => {
    // Onda 4: o Sobre perdeu os botões cheios (SOB-08); o botão em tinta do site é o da capa.
    await page.goto('/');
    const botao = page.locator('[data-capa-cta]');
    await botao.scrollIntoViewIfNeeded();
    await botao.hover();
    await expect.poll(() => botao.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(INK_SOFT);
    expect(await botao.evaluate((el) => ({ cor: getComputedStyle(el).color, opacidade: getComputedStyle(el).opacity }))).toEqual({ cor: PAPER, opacidade: '1' });
  });

  test('take riscado em paper-deep sobre a tinta', async ({ page }) => {
    let achou = 0;
    for (const c of ordem) {
      await page.goto(`/${c.slug}/`, { waitUntil: 'domcontentloaded' });
      const riscados = page.locator('del.take__texto');
      if (!(await riscados.count())) continue;
      achou++;
      expect(await riscados.first().evaluate((el) => getComputedStyle(el).color), c.slug).toBe(PAPER_DEEP);
    }
    // Basta um case com takes para o teste valer.
    expect(achou).toBeGreaterThan(0);
  });
});

test.describe('TC-07: selo', () => {
  test('todo selo tem 12 px, Archivo 700, em todas as rotas, em 1440 e em 375 px', async ({ page }) => {
    let total = 0;
    for (const largura of [1440, 375]) {
      await page.setViewportSize({ width: largura, height: 900 });
      for (const rota of allRoutes()) {
        await page.goto(rota, { waitUntil: 'domcontentloaded' });
        const selos = await page.locator('[data-badge]').evaluateAll((els) =>
          els.map((el) => {
            const s = getComputedStyle(el);
            return { tamanho: s.fontSize, peso: s.fontWeight, familia: s.fontFamily.split(',')[0]!.replace(/"/g, ''), caixa: s.textTransform, cor: s.color, fundo: s.backgroundColor };
          }),
        );
        total += selos.length;
        for (const s of selos) {
          expect(s, `${rota} em ${largura}`).toEqual({ tamanho: '12px', peso: '700', familia: 'Archivo Variable', caixa: 'uppercase', cor: PAPER, fundo: INK });
        }
      }
    }
    expect(total).toBeGreaterThan(10);
  });

  // Prensa (Bloco 2): a faixa do muro (home) e a capa de Todas as faixas levam a mesma peça do case,
  // e o selo de IA ou de Simulado vai dentro dela, no canto do case. Nas duas, o adesivo do prêmio
  // cabe na capa em uma linha.
  test('em 320 px: toda faixa e toda capa têm a peça, o selo fica dentro dela, no canto do case; o adesivo cabe numa linha', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    for (const rota of ['/', '/trabalhos/']) {
      await page.goto(rota);
      const cards = page.locator('[data-case-card]');
      await expect(cards.locator('[data-capa-foto] img'), rota).toHaveCount(await cards.count());
      // Toda peça marcada como IA ou simulada mostra o selo, dentro da peça (A2, A3, B4).
      for (const selo of await page.locator('[data-case-card] [data-badge]').all()) {
        await expect(selo.locator('xpath=ancestor::*[@data-capa-foto]')).toHaveCount(1);
      }
      expect(await page.locator('[data-case-card] [data-badge]').count(), rota).toBeGreaterThan(0);
      const medidas = await page.locator('[data-case-card] [data-adesivo]').evaluateAll((els) =>
        els.map((el) => {
          const b = el.getBoundingClientRect();
          const m = el.closest('[data-capa], [data-muro]')!.getBoundingClientRect();
          return { altura: b.height, cabe: b.left >= m.left - 0.5 && b.right <= m.right + 0.5, texto: el.textContent };
        }),
      );
      expect(medidas.length, rota).toBeGreaterThan(0);
      for (const m of medidas) {
        expect(m.cabe, `${rota}: ${m.texto}`).toBe(true);
        expect(m.altura, `${rota}: ${m.texto}`).toBeLessThanOrEqual(24);
      }
    }
  });
});

test.describe('TC-08: anel de foco por superfície', () => {
  const anel = (page: Page) =>
    page.evaluate(() => {
      const el = document.activeElement!;
      const s = getComputedStyle(el);
      return { tag: el.tagName, cor: s.outlineColor, largura: s.outlineWidth, estilo: s.outlineStyle, afastamento: parseFloat(s.outlineOffset) };
    });

  test('no rosa, o anel é tinta, com 3 px e afastamento positivo (cabeçalho e cards)', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab'); // pular para o conteúdo
    await expect(page.locator('[data-letreiro][data-letreiro-pronto]')).toHaveCount(1);
    await page.keyboard.press('Tab'); // o botão de pausa do letreiro: na tinta, o anel é papel, por dentro
    expect(await anel(page)).toMatchObject({ tag: 'BUTTON', cor: PAPER, largura: '3px', estilo: 'solid' });
    await page.keyboard.press('Tab'); // primeiro link do cabeçalho (na home não há logo: HOM-01)
    expect(await anel(page)).toMatchObject({ tag: 'A', cor: INK, largura: '3px', estilo: 'solid', afastamento: 3 });
    // Dentro dos cards da home: todo link focado tem o anel por fora.
    let nosCards = 0;
    for (let i = 0; i < 40 && nosCards < 4; i++) {
      await page.keyboard.press('Tab');
      if (!(await page.evaluate(() => !!document.activeElement?.closest('[data-case-card]')))) continue;
      nosCards++;
      const a = await anel(page);
      expect(a).toMatchObject({ cor: INK, largura: '3px', estilo: 'solid' });
      expect(a.afastamento).toBeGreaterThan(0);
    }
    expect(nosCards).toBe(4);
  });

  test('botão em tinta: o anel fica por fora, sobre o rosa, em tinta', async ({ page }) => {
    await page.goto('/');
    const botao = page.locator('[data-capa-cta]');
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab');
      if (await botao.evaluate((el) => el === document.activeElement)) break;
    }
    await expect(botao).toBeFocused();
    const a = await anel(page);
    expect(a).toMatchObject({ cor: INK, largura: '3px', estilo: 'solid' });
    expect(a.afastamento).toBeGreaterThan(0);
  });

  test('na barra de faixas (tinta), o anel é rosa', async ({ page }) => {
    await page.goto(semNarrador);
    const link = page.locator('#faixas-nav a').first();
    await page.getByRole('link', { name: 'Pular para as faixas' }).focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    expect(await anel(page)).toMatchObject({ cor: PAPER, largura: '3px', estilo: 'solid' });
    // O token muda com a superfície, não só a cor do contorno.
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('#faixas-nav')!).getPropertyValue('--focus').trim())).not.toBe('');
    expect(
      await page.evaluate(() => {
        const sonda = document.createElement('i');
        sonda.style.color = 'var(--focus)';
        document.querySelector('#faixas-nav')!.append(sonda);
        const na = getComputedStyle(sonda).color;
        document.body.append(sonda);
        const fora = getComputedStyle(sonda).color;
        sonda.remove();
        return { na, fora };
      }),
    ).toEqual({ na: PAPER, fora: INK });
  });

  // Bloco 5 · A1: o link de avanço é rosa dentro da barra em tinta. Com o anel rosa da barra, o
  // foco sumia (rosa sobre rosa, 1:1); o token dele volta a tinta (10,38:1), ainda por dentro, e
  // entra 6 px: com 3 px de rosa por fora, o anel não se funde com a tinta da barra.
  test('na barra, o link de avanço (fundo rosa) tem anel de tinta, por dentro', async ({ page }) => {
    const ultimo = `/${ordem.at(-1)!.slug}/`;
    for (const [rota, tipo] of [
      [semNarrador, 'proxima'],
      [ultimo, 'do-comeco'],
    ] as const) {
      await page.goto(rota);
      const avanco = page.locator('#faixas-nav [data-faixa-link]');
      await expect(avanco, rota).toHaveAttribute('data-faixa-link', tipo);
      await page.getByRole('link', { name: 'Pular para as faixas' }).focus();
      await page.keyboard.press('Enter');
      for (let i = 0; i < 4; i++) {
        await page.keyboard.press('Tab');
        if (await avanco.evaluate((el) => el === document.activeElement)) break;
      }
      await expect(avanco, rota).toBeFocused();
      const a = await anel(page);
      expect(a, rota).toMatchObject({ cor: INK, largura: '3px', estilo: 'solid', afastamento: -6 });
      // O fundo do link é o rosa: o anel contrasta com ele.
      expect(await avanco.evaluate((el) => getComputedStyle(el).backgroundColor), rota).toBe(PAPER);
    }
  });

  test('no menu do celular (janela em tinta), o anel é rosa', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await page.locator('[data-menu-ready]').waitFor({ state: 'attached' });
    await page.getByRole('button', { name: 'Menu' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
    await page.keyboard.press('Tab');
    const a = await anel(page);
    expect(a).toMatchObject({ cor: PAPER, largura: '3px', estilo: 'solid' });
    expect(await page.evaluate(() => !!document.activeElement?.closest('dialog'))).toBe(true);
  });
});

test.describe('BASE-01: menu sem React', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('o menu marca a página atual e fecha quando a página troca; depois de trocar, abre de novo', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-menu-ready]').waitFor({ state: 'attached' });
    await page.evaluate(() => ((window as unknown as { __marca: string }).__marca = 'viva'));
    const dialogo = page.getByRole('dialog', { name: 'Menu' });

    await page.getByRole('button', { name: 'Menu' }).click();
    await expect(dialogo).toBeVisible();
    await expect(dialogo.locator('[aria-current="page"]')).toHaveCount(0);
    await dialogo.getByRole('link', { name: 'Sobre' }).click();
    await expect(page).toHaveURL(/\/sobre\/$/);
    // Troca suave (sem recarregar): a janela fechou e a rolagem voltou.
    expect(await page.evaluate(() => (window as unknown as { __marca?: string }).__marca)).toBe('viva');
    await expect(dialogo).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('');

    // Na página nova, o botão é outro elemento e o mesmo ouvinte (um só) continua valendo.
    await page.locator('[data-menu-ready]').waitFor({ state: 'attached' });
    const botao = page.getByRole('button', { name: 'Menu' });
    await expect(botao).toHaveAttribute('aria-expanded', 'false');
    await botao.click();
    await expect(dialogo).toBeVisible();
    await expect(botao).toHaveAttribute('aria-expanded', 'true');
    const atual = dialogo.locator('[aria-current="page"]');
    await expect(atual).toHaveCount(1);
    await expect(atual).toHaveAttribute('href', '/sobre/');
    await dialogo.getByRole('button', { name: 'Fechar' }).click();
    await expect(dialogo).toBeHidden();
    await expect(botao).toHaveAttribute('aria-expanded', 'false');
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('');
  });

  test('depois de 10 trocas de página, um clique em Menu abre uma janela só, uma vez', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __aberturas: number };
      w.__aberturas = 0;
      const original = HTMLDialogElement.prototype.showModal;
      HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
        w.__aberturas++;
        return original.call(this);
      };
    });
    await page.goto('/');
    const rotas = ['/sobre/', '/contato/', '/trabalhos/', '/', '/sobre/', '/contato/', '/trabalhos/', '/', '/sobre/', '/contato/'];
    for (const rota of rotas) {
      await page.locator('[data-menu-ready]').waitFor({ state: 'attached' });
      // No celular a navegação do cabeçalho some: a capa pelo logo, o resto pela navegação do rodapé.
      await (rota === '/' ? page.getByRole('link', { name: /página inicial/ }) : page.locator(`#site-nav a[href="${rota}"]`)).click();
      await expect(page).toHaveURL(new RegExp(`${rota.replace(/\//g, '\\/')}$`));
    }
    await page.locator('[data-menu-ready]').waitFor({ state: 'attached' });
    await page.getByRole('button', { name: 'Menu' }).click();
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __aberturas: number }).__aberturas)).toBe(1);
    await expect(page.locator('dialog[data-menu-janela]')).toHaveCount(1);
  });
});

// Na Archivo 900 o e-mail é mais largo que na fonte antiga: em 768 px quebrava em "gmail. / com".
test.describe('contato: cada endereço numa linha só', () => {
  for (const largura of [320, 375, 768, 1024, 1440]) {
    test(`em ${largura} px, e-mail, redes, WhatsApp e currículo não quebram no meio`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 800 });
      await page.goto('/contato/');
      await page.evaluate(() => document.fonts.ready);
      // Onda 4 (CTT-01): o e-mail grande, uma vez, e, em linha menor, as redes, o WhatsApp e o currículo.
      const linhas = await page.locator('main [data-email-endereco], main [data-contato-redes] a .font-bold').evaluateAll((els) =>
        els.map((el) => {
          const r = document.createRange();
          r.selectNodeContents(el);
          const tops = [...r.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top / 4));
          return { texto: el.textContent!.trim(), linhas: new Set(tops).size };
        }),
      );
      expect(linhas).toHaveLength(5);
      for (const l of linhas) expect(l.linhas, l.texto).toBe(1);
    });
  }
});

// Correções da revisão do e1 (cedilha, barra em tela estreita, anel de foco no fio).
test.describe('Revisão do e1', () => {
  /**
   * Título em caixa-alta e peso de título, com Ç numa linha que tem outra embaixo: mede, com a
   * fonte de verdade, quanto sobra entre o pé da cedilha e o topo da maiúscula da linha seguinte.
   * Devolve um registro por Ç nessa situação.
   */
  const cedilhas = () => {
    const ctx = document.createElement('canvas').getContext('2d')!;
    const achados: { texto: string; folgaEm: number; entrelinha: number }[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('body *')) {
      const cs = getComputedStyle(el);
      if (cs.textTransform !== 'uppercase' || Number(cs.fontWeight) < 800) continue;
      const linha = parseFloat(cs.lineHeight);
      const corpo = parseFloat(cs.fontSize);
      if (!linha || !corpo || !el.getClientRects().length) continue;
      const tudo = document.createRange();
      tudo.selectNodeContents(el);
      const tops = [...tudo.getClientRects()].filter((r) => r.width > 0).map((r) => r.top);
      for (const no of el.childNodes) {
        if (no.nodeType !== Node.TEXT_NODE) continue;
        const texto = no.textContent ?? '';
        for (let i = 0; i < texto.length; i++) {
          if (texto[i] !== 'ç' && texto[i] !== 'Ç') continue;
          const r = document.createRange();
          r.setStart(no, i);
          r.setEnd(no, i + 1);
          const caixa = r.getBoundingClientRect();
          if (!caixa.width || !tops.some((t) => t > caixa.top + linha * 0.5)) continue; // última linha: nada embaixo
          // Em 1000 px: no corpo real, o Linux arredonda a tinta para o pixel inteiro.
          ctx.font = `${cs.fontWeight} 1000px ${cs.fontFamily}`;
          const desce = ctx.measureText('Ç').actualBoundingBoxDescent;
          const sobe = ctx.measureText('E').actualBoundingBoxAscent;
          achados.push({ texto: (el.textContent ?? '').trim().slice(0, 40), folgaEm: linha / corpo - (desce + sobe) / 1000, entrelinha: linha / corpo });
        }
      }
    }
    return achados;
  };

  test('a cedilha do título não encosta na linha de baixo (todas as rotas, 320 a 1440 px)', async ({ page }) => {
    test.setTimeout(120_000);
    let conferidos = 0;
    const apertados: string[] = [];
    for (const largura of [320, 375, 768, 1440]) {
      await page.setViewportSize({ width: largura, height: 900 });
      for (const rota of allRoutes()) {
        await page.goto(rota);
        await page.evaluate(() => document.fonts.ready);
        for (const a of await page.evaluate(cedilhas)) {
          conferidos++;
          // 0,1em de ar: em 28 px são 3 px entre o Ç e a letra de baixo.
          if (a.folgaEm < 0.1) apertados.push(`${rota} em ${largura}: "${a.texto}" (entrelinha ${a.entrelinha.toFixed(2)}, folga ${a.folgaEm.toFixed(3)}em)`);
        }
      }
    }
    expect(apertados).toEqual([]);
    // "Começo de uma conversa" quebra depois do Ç no rodapé do celular: a régua não passa vazia.
    expect(conferidos).toBeGreaterThan(0);
  });

  test('controle: com a entrelinha antiga (0,95) a régua da cedilha reprova o rodapé', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    // Onda 4: "Começo de uma conversa" saiu do rodapé. O controle passa a ser o nome da faixa
    // "A caçada ao Sovaco Infinito", que quebra depois do Ç na capa-single de Todas as faixas.
    await page.goto('/trabalhos/');
    await page.evaluate(() => document.fonts.ready);
    await page.addStyleTag({ content: 'main * { line-height: 0.95 !important; }' });
    const rodape = (await page.evaluate(cedilhas)).filter((a) => /ca[çc]ada/i.test(a.texto));
    expect(rodape.length).toBeGreaterThan(0);
    for (const a of rodape) expect(a.folgaEm).toBeLessThan(0.1);
  });

  const umCase = `/${ordem[1]!.slug}/`; // tem anterior e próxima: a barra mais cheia

  /** O que se vê do link do meio da barra: texto fora do sr-only, e em quantas linhas ele cai. */
  const meioDaBarra = (a: Element) => {
    const inicio = a.querySelector<HTMLElement>('[data-todas-inicio]')!;
    const r = inicio.getBoundingClientRect();
    const inicioEscondido = getComputedStyle(inicio).position === 'absolute' && r.width <= 1 && r.height <= 1;
    const range = document.createRange();
    const fim = inicio.parentElement!.lastChild!; // o texto depois do começo: "faixas"
    if (inicioEscondido) range.selectNode(fim);
    else range.selectNodeContents(inicio.parentElement!);
    const linhas = new Set([...range.getClientRects()].filter((c) => c.width > 1).map((c) => Math.round(c.top))).size;
    return { inicioEscondido, linhas, texto: a.textContent, visivel: inicioEscondido ? fim.textContent : a.textContent };
  };
  const linkDoMeio = (page: Page) =>
    page.getByRole('navigation', { name: 'Faixas' }).getByRole('link', { name: 'Todas as faixas', exact: true });

  for (const largura of [320, 360, 367]) {
    test(`barra de faixas em ${largura} px: aparece só "faixas", em uma linha, e o nome do link segue inteiro`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 700 });
      await page.goto(umCase);
      const link = linkDoMeio(page);
      await expect(link).toBeVisible();
      await expect(link).toHaveAccessibleName('Todas as faixas');
      const m = await link.evaluate(meioDaBarra);
      expect(m.texto).toBe('Todas as faixas');
      expect(m.inicioEscondido).toBe(true);
      expect(m.visivel).toBe('faixas');
      expect(m.linhas).toBe(1);
    });
  }

  for (const largura of [368, 375, 390]) {
    test(`barra de faixas em ${largura} px: "Todas as faixas" inteiro, em uma linha`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 700 });
      await page.goto(umCase);
      const m = await linkDoMeio(page).evaluate(meioDaBarra);
      expect(m.inicioEscondido).toBe(false);
      expect(m.visivel).toBe('Todas as faixas');
      expect(m.linhas).toBe(1);
    });
  }

  test('controle: em 320 px o rótulo inteiro quebra em duas linhas (por isso o curto)', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(umCase);
    const link = linkDoMeio(page);
    await link.evaluate((a) => (a.querySelector('[data-todas-inicio]')!.className = ''));
    const m = await link.evaluate(meioDaBarra);
    expect(m.inicioEscondido).toBe(false);
    expect(m.linhas).toBe(2);
  });

  /** Distância, em px, entre a borda de fora do anel de foco do link e o fio (border-bottom) do pai. */
  const folgaDoAnel = (a: Element) => {
    const cs = getComputedStyle(a);
    const pai = a.parentElement!;
    const fio = pai.getBoundingClientRect().bottom - parseFloat(getComputedStyle(pai).borderBottomWidth);
    const anel = a.getBoundingClientRect().bottom + parseFloat(cs.outlineOffset) + parseFloat(cs.outlineWidth);
    return { folga: fio - anel, estilo: cs.outlineStyle, altura: a.getBoundingClientRect().height };
  };

  for (const largura of [375, 768, 1440]) {
    test(`home em ${largura} px: o anel de foco de "Todas as faixas" não encosta no fio da seção`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto('/');
      const link = page.getByRole('link', { name: 'Todas as faixas', exact: true });
      await link.focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab'); // foco pelo teclado: :focus-visible
      await expect(link).toBeFocused();
      const { folga, estilo, altura } = await link.evaluate(folgaDoAnel);
      expect(estilo).toBe('solid');
      expect(folga).toBeGreaterThanOrEqual(4);
      expect(altura).toBeGreaterThanOrEqual(44); // o alvo de toque não encolheu
    });
  }
});
