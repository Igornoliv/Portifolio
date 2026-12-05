import { expect, test, type Browser, type Page } from '@playwright/test';

/**
 * Tablet (Bloco 2, passo 3, spec §5): de 48 a 63,99rem o site tem layout próprio, em vez do celular
 * esticado. Capa da home com o bloco de baixo em duas colunas; muro com a peça do Lado A ao lado da
 * ficha e o Lado B em duas colunas; no encarte, o que põe duas colunas lado a lado (meia, dupla,
 * crítica, créditos) só a partir de 64rem. Hover e prévias seguem a capacidade (hover), não a
 * largura. Alvos de toque de 44 px. E nada novo acima da dobra.
 */

async function tablet(browser: Browser, largura: number, altura: number, toque = true, movel = toque): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, hasTouch: toque, isMobile: movel });
  return ctx.newPage();
}

const caixa = async (page: Page, seletor: string) => (await page.locator(seletor).first().boundingBox())!;

test.describe('Tablet · capa da home', () => {
  for (const [largura, altura] of [
    [820, 1180],
    [768, 1024],
  ] as const) {
    test(`${largura}×${altura} com toque: prova | apoio e CTA, cada um do tamanho do conteúdo; capa na primeira tela`, async ({ browser }) => {
      const page = await tablet(browser, largura, altura);
      await page.goto('/');
      const prova = await caixa(page, '[data-capa-prova]');
      const apoio = await caixa(page, '[data-capa-apoio]');
      const cta = await caixa(page, '[data-capa-cta]');
      expect(prova.x + prova.width).toBeLessThanOrEqual(apoio.x + 0.5);
      // A coluna da grade: metade do bloco de baixo, menos o vão.
      const coluna = await page.locator('[data-capa-prova]').evaluate((el) => {
        const grade = el.parentElement!;
        const cs = getComputedStyle(grade);
        return (grade.clientWidth - parseFloat(cs.columnGap)) / 2;
      });
      // Cada um com a largura do próprio conteúdo (justify-items: start), no máximo a da coluna: a
      // prova e o CTA não viram barras esticadas. (A 768 e 820 o texto dos dois já enche a coluna.)
      for (const s of ['[data-capa-prova]', '[data-capa-cta]']) {
        const { largura: l, conteudo } = await page.locator(s).evaluate((el: HTMLElement) => {
          const largura = el.getBoundingClientRect().width;
          const antes = el.style.width;
          el.style.width = 'max-content';
          const conteudo = el.getBoundingClientRect().width;
          el.style.width = antes;
          return { largura, conteudo };
        });
        expect(l, s).toBeLessThanOrEqual(coluna + 0.5);
        expect(Math.abs(l - Math.min(conteudo, coluna)), s).toBeLessThanOrEqual(1);
      }
      expect(cta.width).toBeLessThanOrEqual(coluna + 0.5);
      expect(cta.x).toBeGreaterThanOrEqual(apoio.x - 0.5);
      const capa = await caixa(page, '[data-capa-home]');
      expect(capa.y + capa.height).toBeLessThanOrEqual(altura + 0.5);
      const nota = await caixa(page, '[data-nota-da-capa]');
      expect(nota.height).toBeGreaterThanOrEqual(44);
      await page.context().close();
    });
  }
});

test.describe('Tablet · muro', () => {
  test('820 com toque: no Lado A a ficha e a peça lado a lado (peça em ~50% da faixa); no Lado B, duas por fileira', async ({ browser }) => {
    const page = await tablet(browser, 820, 1180);
    await page.goto('/');
    const faixasA = page.locator('.muro__faixa[data-muro="A"]');
    const n = await faixasA.count();
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      const f = faixasA.nth(i);
      const faixa = (await f.boundingBox())!;
      const ficha = (await f.locator('.muro__ficha').boundingBox())!;
      const peca = (await f.locator('[data-capa-foto]').boundingBox())!;
      expect(ficha.x + ficha.width, `A${i + 1}`).toBeLessThanOrEqual(peca.x + 0.5);
      expect(peca.width / faixa.width, `A${i + 1}`).toBeGreaterThanOrEqual(0.45);
      expect(peca.width / faixa.width, `A${i + 1}`).toBeLessThanOrEqual(0.52);
    }
    const tops = await page.locator('.muro__faixa[data-muro="B"]').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
    expect(tops.length % 2).toBe(0);
    for (let i = 0; i < tops.length; i += 2) expect(tops[i + 1], `fileira ${i / 2 + 1}`).toBe(tops[i]);
    // T-b3 (Bloco 5): as duas peças de cada fileira do Lado B com a mesma largura e o mesmo top. Com
    // a borda dentro da célula par, a peça dela perdia 3 px e descia 1,7 px.
    const pecasB = await page
      .locator('.muro__faixa[data-muro="B"] [data-capa-foto]')
      .evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { w: r.width, top: r.top + scrollY }; }));
    expect(pecasB.length).toBe(tops.length);
    for (let i = 0; i < pecasB.length; i += 2) {
      expect(Math.abs(pecasB[i + 1].w - pecasB[i].w), `fileira ${i / 2 + 1}: largura`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(pecasB[i + 1].top - pecasB[i].top), `fileira ${i / 2 + 1}: top`).toBeLessThanOrEqual(0.5);
    }
    await page.context().close();
  });

  for (const [largura, altura, toque] of [
    [1440, 900, false],
    [820, 1180, true],
  ] as const) {
    test(`${largura} ${toque ? 'com toque' : 'com mouse'}: no Lado B a célula ímpar e a par têm a mesma largura útil; o fio de 3 px fica centrado na divisa`, async ({ browser }) => {
      const page = await tablet(browser, largura, altura, toque);
      await page.goto('/');
      const celulas = await page.locator('.muro__faixa[data-muro="B"]').evaluateAll((els) =>
        els.map((el) => {
          const cs = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          const antes = getComputedStyle(el, '::before');
          const depois = getComputedStyle(el, '::after');
          return {
            util: el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
            borda: cs.borderLeftWidth,
            x: r.left,
            direita: r.right,
            antes: antes.content === 'none' ? null : { largura: antes.borderLeftWidth, esquerda: parseFloat(antes.left) },
            depois: depois.content === 'none' ? null : { largura: depois.borderLeftWidth, direita: parseFloat(depois.right) },
          };
        }),
      );
      expect(celulas.length % 2).toBe(0);
      for (let i = 0; i < celulas.length; i += 2) {
        const [impar, par] = [celulas[i], celulas[i + 1]];
        const f = `fileira ${i / 2 + 1}`;
        expect(Math.abs(par.util - impar.util), `${f}: largura útil`).toBeLessThanOrEqual(0.5);
        expect(par.borda, f).toBe('0px');
        expect(par.antes?.largura, `${f}: fio da par`).toBe('3px');
        expect(impar.depois?.largura, `${f}: o mesmo fio, pela ímpar`).toBe('3px');
        // Os dois desenham o mesmo fio: de 1,5 px antes a 1,5 px depois da divisa.
        expect(par.x + par.antes!.esquerda, f).toBeCloseTo(par.x - 1.5, 1);
        expect(impar.direita - impar.depois!.direita, f).toBeCloseTo(par.x + 1.5, 1);
      }
      await page.context().close();
    });
  }

  test('820×1180 com toque: a home fica mais curta que no celular', async ({ browser }) => {
    const celular = await tablet(browser, 390, 844);
    await celular.goto('/');
    const alturaCelular = await celular.evaluate(() => document.documentElement.scrollHeight);
    await celular.context().close();
    const page = await tablet(browser, 820, 1180);
    await page.goto('/');
    const altura = await page.evaluate(() => document.documentElement.scrollHeight);
    expect(altura).toBeLessThan(alturaCelular);
    // Medido: ~6,5 telas com toque, com o plano B da capa (§5.1). O que sobra é o "Já foi ao ar",
    // as bônus e o rodapé, fora do muro. Teto: 7 telas.
    expect(altura / 1180).toBeLessThanOrEqual(7);
    await page.context().close();
  });

  test('820 com mouse: o modo hover de sempre (a peça escondida em repouso)', async ({ browser }) => {
    const page = await tablet(browser, 820, 1180, false);
    await page.goto('/');
    const peca = page.locator('[data-muro="A"] [data-capa-foto]').first();
    expect(await peca.evaluate((el) => getComputedStyle(el).visibility)).toBe('hidden');
    await page.context().close();
  });
});

test.describe('Tablet · encarte', () => {
  test('TransPlanet: a 820 meia, crítica e créditos numa coluna; a 1024, lado a lado', async ({ browser }) => {
    const page = await tablet(browser, 820, 1180);
    await page.goto('/transplanet/');
    const meia = page.locator('[data-modulo="meia"]').first();
    const fio = (await meia.locator(':scope > .fio').boundingBox())!;
    const peca = (await meia.locator(':scope > .peca').boundingBox())!;
    const modulo = (await meia.boundingBox())!;
    expect(fio.y + fio.height).toBeLessThanOrEqual(peca.y + 0.5);
    expect(peca.width / modulo.width).toBeGreaterThanOrEqual(0.9);
    const lefts = await page.locator('[data-modulo="critica"] li').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().left)));
    expect(lefts.length).toBeGreaterThan(1);
    expect(new Set(lefts).size).toBe(1);
    const h2 = (await page.locator('.creditos h2').boundingBox())!;
    const dl = (await page.locator('.creditos dl').boundingBox())!;
    expect(h2.y + h2.height).toBeLessThanOrEqual(dl.y + 0.5);

    await page.setViewportSize({ width: 1024, height: 1180 });
    const fio2 = (await meia.locator(':scope > .fio').boundingBox())!;
    const peca2 = (await meia.locator(':scope > .peca').boundingBox())!;
    expect(fio2.x + fio2.width).toBeLessThanOrEqual(peca2.x + 0.5);
    const lefts2 = await page.locator('[data-modulo="critica"] li').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().left)));
    expect(new Set(lefts2).size).toBe(2);
    const h2b = (await page.locator('.creditos h2').boundingBox())!;
    const dlb = (await page.locator('.creditos dl').boundingBox())!;
    expect(h2b.x + h2b.width).toBeLessThanOrEqual(dlb.x + 0.5);
    await page.context().close();
  });
  // A dupla (montada pelo encarte.ts) não aparece em nenhum case publicado hoje: a subida longa da
  // pequena só a partir de 64rem fica no tests/unit/prensa.test.ts.
});

/**
 * Alvos de toque (§5.5): a 820×1180 com toque, todo a, button e summary visível do header, main e
 * footer tem 44 px de altura, menos as duas leituras da WCAG 2.5.8: link no meio de frase, e link
 * cujo ::after cobre um card ou uma faixa (medido pela caixa coberta).
 */
async function alvosBaixos(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const baixos: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('header :is(a, button, summary), main :is(a, button, summary), footer :is(a, button, summary)')) {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (r.width <= 1 || r.height <= 1 || cs.visibility === 'hidden' || cs.display === 'none') continue;
      if (el.closest('[hidden]')) continue;
      // Link no meio de frase: inline, com texto do bloco antes ou depois dele.
      if (cs.display === 'inline') {
        const bloco = el.parentElement!;
        const texto = (bloco.textContent ?? '').replace(/\s+/g, ' ').trim();
        const proprio = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (texto.length > proprio.length + 1) continue;
      }
      // Link que cobre o card ou a faixa pelo ::after: mede a caixa coberta.
      const depois = getComputedStyle(el, '::after');
      let altura = r.height;
      if (depois.content !== 'none' && depois.position === 'absolute') {
        const coberta = el.closest('.capa, .muro__faixa');
        if (coberta) altura = coberta.getBoundingClientRect().height;
      }
      if (altura < 44 - 0.5) baixos.push(`${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 40)}" ${Math.round(altura)} px`);
    }
    return baixos;
  });
}

test.describe('Tablet · alvos de toque', () => {
  test.setTimeout(120_000);
  for (const rota of ['/', '/trabalhos/', '/the-seat-issue/']) {
    test(`820×1180 com toque: ${rota}`, async ({ browser }) => {
      const page = await tablet(browser, 820, 1180);
      await page.goto(rota);
      // Rola a página inteira: o que só aparece na rolagem (capas reveladas) entra na conta.
      await page.evaluate(async () => {
        for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) {
          scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 30));
        }
      });
      expect(await alvosBaixos(page)).toEqual([]);
      if (rota === '/trabalhos/') {
        const tira = (await page.locator('[data-tira-da-capa]').first().boundingBox())!;
        expect(tira.height).toBeGreaterThanOrEqual(44);
      }
      await page.context().close();
    });
  }
});

// Bloco 8 (decisão do Igor): de 48 a 64rem a capa não vai mais até o pé da tela. O começo do Lado A
// sobe para a primeira tela (a 820 × 1180 sobravam ~370 px vazios na capa). A 1024 nada mudou.
test.describe('Tablet · o que aparece na primeira tela', () => {
  for (const [largura, altura] of [
    [820, 1180],
    [768, 1024],
    [1024, 1366], // iPad Pro em pé: já é lg, mas o muro do toque põe a peça ao lado da ficha
  ] as const) {
    test(`${largura}×${altura} com toque: ${largura < 1024 ? 'o Lado A começa na primeira tela' : 'a peça da A1 fora da primeira tela'}; o LCP continua sendo texto`, async ({ browser }) => {
      // Toque sem a emulação de celular (isMobile): com ela, o Chromium pinta um primeiro quadro com a
      // janela de 980 px antes de ler o <meta viewport> (980 × 1410 a 820), e o LCP sai desse quadro,
      // que nenhum tablet mostra. Com hasTouch, (pointer: coarse) e (hover: none) valem do mesmo jeito.
      const page = await tablet(browser, largura, altura, true, false);
      expect(await page.evaluate(() => matchMedia('(pointer: coarse) and (hover: none)').matches)).toBe(true);
      await page.addInitScript(() => {
        const w = window as unknown as { lcp: Element | null };
        w.lcp = null;
        new PerformanceObserver((lista) => {
          for (const e of lista.getEntries() as (PerformanceEntry & { element: Element | null })[]) w.lcp = e.element;
        }).observe({ type: 'largest-contentful-paint', buffered: true });
      });
      await page.goto('/');
      await page.waitForLoadState('networkidle');
      const topo = await page.locator('[data-muro] [data-capa-foto]').first().evaluate((el) => el.getBoundingClientRect().top);
      if (largura < 1024) {
        // A capa termina antes do pé da tela e o título do Lado A aparece inteiro.
        const capa = (await page.locator('[data-capa-home]').boundingBox())!;
        const ladoA = (await page.locator('#lado-a').boundingBox())!;
        expect(capa.y + capa.height).toBeLessThan(altura - 100);
        expect(ladoA.y + ladoA.height).toBeLessThan(altura);
      } else {
        expect(topo).toBeGreaterThanOrEqual(altura);
      }
      const lcp = await page.evaluate(() => {
        const el = (window as unknown as { lcp: Element | null }).lcp;
        return el ? { naCapa: !!el.closest('[data-capa-home]'), tag: el.tagName.toLowerCase(), imagem: el.matches('img, picture, video, svg, image') } : null;
      });
      expect(lcp).not.toBeNull();
      // Abaixo de 1024 o maior texto pode ser a primeira frase do muro; imagem, nunca.
      if (largura >= 1024) expect(lcp!.naCapa, JSON.stringify(lcp)).toBe(true);
      expect(lcp!.imagem, JSON.stringify(lcp)).toBe(false);
      await page.context().close();
    });
  }
});
