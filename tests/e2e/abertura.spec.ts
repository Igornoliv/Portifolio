import { expect, test, type Page } from '@playwright/test';

/**
 * Bloco 1, passo 2 (EXP-03): a abertura em três atos da home. Cada linha da chamada ganha a tarja
 * da sua função (NOVELA, DISCO, REDAÇÃO), desenhada como conteúdo gerado fora do texto lido; a
 * linha nunca se mexe. Desktop: tarjas e caneta, tudo em 900 ms. Tablet: tarjas paradas e a
 * caneta em 500 ms. Celular: só a caneta. Uma vez por visita (scripts/visto.ts).
 */

// O h1DaCapa de site.ts, escrito de novo aqui (site.ts lê import.meta.env, não carrega fora do Astro).
const FRASE = 'Um Igor virou novela. Outro virou disco. Este virou redator.';
const TARJAS = ['Novela', 'Disco', 'Redação'];
const DA_ABERTURA = /^(tarja|caneta)-/;

/** As animações de relógio da abertura (tarjas e caneta), com nome, voltas e fim. */
const daAbertura = (page: Page) =>
  page.evaluate(
    (padrao) =>
      document
        .getAnimations()
        .filter((a) => a.timeline instanceof DocumentTimeline)
        .filter((a) => new RegExp(padrao).test((a as CSSAnimation).animationName ?? ''))
        .map((a) => {
          const t = a.effect!.getComputedTiming();
          return { nome: (a as CSSAnimation).animationName, vezes: t.iterations, fim: Number(t.endTime), estado: a.playState };
        }),
    DA_ABERTURA.source,
  );

/** O que cada linha da chamada pinta em volta dela (as tarjas), lido do estilo computado. */
const tarjas = (page: Page) =>
  page.locator('h1#capa .bordao__linha').evaluateAll((els) =>
    els.map((el) => {
      const s = getComputedStyle(el);
      const depois = getComputedStyle(el, '::after');
      const antes = getComputedStyle(el, '::before');
      return {
        ato: (el as HTMLElement).dataset.ato,
        conteudo: depois.content,
        antes: antes.content,
        anim: depois.animationName,
        animAntes: antes.animationName,
        opacidade: depois.opacity,
        // Quanto a tarja desce para dentro da caixa da linha (negativo: fica acima dela).
        desce: el.getBoundingClientRect().height - parseFloat(depois.bottom),
        fonte: parseFloat(getComputedStyle(el.closest('h1')!).fontSize),
        rotate: depois.rotate,
        recuo: parseFloat(s.marginInlineStart),
        contorno: depois.outlineStyle,
      };
    }),
  );

/** A caneta da última linha: janela e tinta na identidade, e quantas animações tem agora. */
const caneta = (page: Page) =>
  page.locator('[data-capa-destaque] .caneta').evaluate((el) => {
    const svg = el.querySelector('svg')!;
    return {
      janela: new DOMMatrix(getComputedStyle(el).transform).isIdentity,
      tinta: new DOMMatrix(getComputedStyle(svg).transform).isIdentity,
    };
  });

test.describe('com movimento', () => {
  test.use({ reducedMotion: 'no-preference' });

  test.describe('desktop 1440×900', () => {
    test.use({ viewport: { width: 1440, height: 900 } });

    test('a chamada é lida inteira desde o primeiro quadro: nenhuma linha se mexe, as tarjas ficam fora do texto', async ({ page }) => {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      const h1 = page.locator('h1#capa');
      const parados = await h1.evaluate((el) =>
        [el, ...el.querySelectorAll('.bordao__linha')].map((e) => {
          const s = getComputedStyle(e);
          return [s.opacity, s.animationName, s.transform];
        }),
      );
      expect(parados).toEqual(Array(4).fill(['1', 'none', 'none']));
      await expect(h1).toHaveAccessibleName(FRASE);
      const texto = await h1.evaluate((el) => el.textContent!.replace(/\s+/g, ' ').trim());
      expect(texto).toBe(FRASE);
      expect(await h1.innerText()).not.toMatch(/REDAÇÃO/);
      // A tarja é conteúdo gerado do atributo, com texto alternativo vazio.
      await page.waitForLoadState('load');
      const t = await tarjas(page);
      expect(t.map((l) => l.ato)).toEqual(['novela', 'disco', 'redacao']);
      expect(t.map((l) => l.conteudo)).toEqual(TARJAS.map((tarja) => `"${tarja}" / ""`));
      // A barra do GC (o ::before da primeira linha) tem o mesmo texto, para ter a mesma caixa.
      expect(t[0]!.antes).toBe('"Novela" / ""');
      expect(await h1.locator('.bordao__linha').evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.tarja))).toEqual(TARJAS);
    });

    test('seis animações de uma vez (tarjas e caneta), que terminam em 900 ms e acabam no estado final', async ({ page }) => {
      await page.goto('/');
      const anims = await daAbertura(page);
      expect(anims.map((a) => a.nome).sort()).toEqual(['caneta-janela', 'caneta-tinta', 'tarja-corta', 'tarja-corta', 'tarja-desliza', 'tarja-varre']);
      for (const a of anims) {
        expect(a.vezes, a.nome).toBe(1);
        // A soma vem em ponto flutuante: folga de meio milissegundo.
        expect(a.fim, a.nome).toBeLessThanOrEqual(900.5);
      }
      expect(Math.max(...anims.map((a) => a.fim))).toBeGreaterThan(899);
      await page.waitForTimeout(1200);
      expect((await daAbertura(page)).filter((a) => a.estado !== 'finished')).toEqual([]);
      for (const l of await tarjas(page)) expect(l.opacidade, l.ato).toBe('1');
      expect(await caneta(page)).toEqual({ janela: true, tinta: true });
    });

    test('no meio do gesto (700 ms), a caixa do traço já cobre o destaque inteiro', async ({ page }) => {
      await page.goto('/');
      const m = await page.evaluate(() => {
        for (const a of document.getAnimations()) {
          if (/^caneta-/.test((a as CSSAnimation).animationName ?? '')) {
            a.pause();
            a.currentTime = 700;
          }
        }
        const d = document.querySelector('[data-capa-destaque]')!.getBoundingClientRect();
        const janela = document.querySelector('[data-capa-destaque] .caneta')!;
        const t = janela.querySelector('svg')!.getBoundingClientRect();
        return {
          andando: !new DOMMatrix(getComputedStyle(janela).transform).isIdentity,
          tracoEmbaixo: t.top >= d.top + d.height * 0.7 && t.left <= d.left + 1 && t.right >= d.right - 1,
        };
      });
      expect(m).toEqual({ andando: true, tracoEmbaixo: true });
    });
  });

  for (const largura of [1440, 1024]) {
    test(`${largura}×900: a tarja encosta na linha só até 0,1em, sem chegar às maiúsculas; a linha 2 recua e a etiqueta cola torta`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      const t = await tarjas(page);
      for (const l of t) {
        expect(l.desce, l.ato).toBeLessThanOrEqual(0.12 * l.fonte);
        expect(l.desce, l.ato).toBeGreaterThan(0);
      }
      expect(t[1]!.recuo).toBeCloseTo(t[1]!.fonte, 0);
      expect(t[1]!.rotate).toBe('-1.5deg');
      expect([t[0]!.recuo, t[2]!.recuo]).toEqual([0, 0]);
    });
  }

  test('tablet 820×1180: tarjas paradas acima de cada linha, sem recuo nem giro; só a caneta anda, até 500 ms', async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const t = await tarjas(page);
    for (const l of t) {
      expect(l.conteudo, l.ato).not.toBe('none');
      expect([l.anim, l.animAntes], l.ato).toEqual(['none', 'none']);
      expect(l.desce, l.ato).toBeLessThanOrEqual(0);
      expect(l.rotate, l.ato).toBe('none');
      expect(l.recuo, l.ato).toBe(0);
    }
    expect(t[0]!.antes).not.toBe('none');
    const anims = await daAbertura(page);
    expect(anims.map((a) => a.nome).sort()).toEqual(['caneta-janela', 'caneta-tinta']);
    for (const a of anims) expect(a.fim, a.nome).toBeLessThanOrEqual(500.5);
  });

  for (const [w, h] of [[390, 844], [360, 740]] as const) {
    test(`celular ${w}×${h}: sem tarja; só a caneta, de 100 a 500 ms`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/');
      const t = await tarjas(page);
      for (const l of t) expect([l.conteudo, l.antes], l.ato).toEqual(['none', 'none']);
      const anims = await daAbertura(page);
      expect(anims.map((a) => a.nome).sort()).toEqual(['caneta-janela', 'caneta-tinta']);
      for (const a of anims) expect(a.fim, a.nome).toBeLessThanOrEqual(500.5);
    });
  }

  test.describe('uma vez por visita', () => {
    test.use({ viewport: { width: 1440, height: 900 } });

    test('voltando à home pelo roteador, a abertura não repete: tudo já no lugar', async ({ page }) => {
      await page.goto('/');
      await page.waitForTimeout(1000);
      await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: /Trabalhos/ }).click();
      await page.waitForURL('**/trabalhos/');
      await expect(page.locator('html')).toHaveAttribute('data-capa-vista', '');
      await page.getByRole('banner').locator('a[href="/"]').click();
      await page.waitForURL((u) => u.pathname === '/');
      await expect(page.locator('h1#capa')).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-capa-vista', '');
      expect(await daAbertura(page)).toEqual([]);
      const nasLinhas = await page.locator('h1#capa, h1#capa *').evaluateAll((els) => els.reduce((s, el) => s + el.getAnimations().length, 0));
      expect(nasLinhas).toBe(0);
      for (const l of await tarjas(page)) {
        expect([l.anim, l.animAntes, l.opacidade], l.ato).toEqual(['none', 'none', '1']);
        expect(l.conteudo, l.ato).not.toBe('none');
      }
      expect(await caneta(page)).toEqual({ janela: true, tinta: true });
    });

    test('a primeira visita à home, mesmo pelo roteador, toca a abertura', async ({ page }) => {
      await page.goto('/sobre/');
      await page.getByRole('banner').locator('a[href="/"]').click();
      await page.waitForURL((u) => u.pathname === '/');
      await expect(page.locator('h1#capa')).toBeVisible();
      expect(await page.locator('html').getAttribute('data-capa-vista')).toBeNull();
      expect((await daAbertura(page)).map((a) => a.nome).sort()).toEqual(['caneta-janela', 'caneta-tinta', 'tarja-corta', 'tarja-corta', 'tarja-desliza', 'tarja-varre']);
    });
  });

  test('cores forçadas: a caneta some, o destaque ganha sublinhado e a tarja vira texto com moldura', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto('/');
    expect(await page.locator('[data-capa-destaque] .caneta').evaluate((el) => getComputedStyle(el).display)).toBe('none');
    expect(await page.locator('[data-capa-destaque]').evaluate((el) => getComputedStyle(el).textDecorationLine)).toContain('underline');
    const ls = await tarjas(page);
    for (const l of ls) expect(l.contorno, l.ato).toBe('solid');
    // A barra do GC (o ::before com o mesmo texto, transparente) sai: com a cor do texto forçada,
    // ela apareceria dobrada sob o ::after (revisão do Bloco 1).
    expect(ls.find((l) => l.ato === 'novela')!.antes).toBe('none');
  });
});

test.describe('com "reduzir movimento"', () => {
  test.use({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });

  test('a composição final, parada: tarjas no lugar e a linha 3 sublinhada, nenhuma animação', async ({ page }) => {
    await page.goto('/');
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    for (const l of await tarjas(page)) {
      expect(l.conteudo, l.ato).not.toBe('none');
      expect([l.anim, l.animAntes, l.opacidade], l.ato).toEqual(['none', 'none', '1']);
    }
    expect(await caneta(page)).toEqual({ janela: true, tinta: true });
  });
});
