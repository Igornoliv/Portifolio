import { expect, test, type Page } from '@playwright/test';

// Página de case com muitas peças (spec-layout-movimento §8.3), contra as fixtures do build de
// teste (PORTFOLIO_FIXTURES=1, projeto "analytics" do Playwright, porta 8788):
// - /faixa-de-teste/ (12 peças: KV + 7 no palco + 4 na parede, com vídeo em loop e takes);
// - /faixa-de-teste-16/ (a irmã de 16 peças: as 4 a mais vão para a parede, e o vídeo da dupla
//   vira um filme, para o teste do preload none).
// Os testes não dependem uns dos outros: rodam em paralelo.
test.describe.configure({ mode: 'parallel' });

const FIX = '/faixa-de-teste/';
const FIX16 = '/faixa-de-teste-16/';
const TOTAL = 12;
const BARRA_H = 56;

const DESKTOP = { viewport: { width: 1440, height: 900 } };
const CELULAR = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const TELAS = [
  { nome: 'desktop 1440x900', use: DESKTOP },
  { nome: 'celular 390x844', use: CELULAR },
] as const;

/** A sequência de módulos que o montador devolve para a fixture (conferida no vitest). */
const MODULOS = 'principal meia texto sangrada fileira texto panoramica banda texto dupla texto critica parede';

/** Dois quadros de animação: o tempo das animações de rolagem anda depois de um scroll. */
const quadros = (page: Page) =>
  page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));

/** Rola a página inteira em passos, para as lazy carregarem, e espera todas as imagens. */
async function carregarTudo(page: Page, passo = 400) {
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= h; y += passo) {
    await page.evaluate((y) => window.scrollTo(0, y), y);
    await page.waitForTimeout(30);
  }
  await page.evaluate(async () => {
    await Promise.all(
      [...document.images].map((i) => (i.complete ? null : new Promise((r) => (i.onload = i.onerror = r)))),
    );
  });
  await page.evaluate(() => window.scrollTo(0, 0));
  await quadros(page);
}

/** Põe o topo de um elemento em `y` px a partir do topo da janela. */
async function topoEm(page: Page, seletor: string, y: number) {
  await page.evaluate(
    ({ seletor, y }) => {
      const el = document.querySelector(seletor)!;
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - y);
    },
    { seletor, y },
  );
  await quadros(page);
}

/** Escala (a) e giro (graus) do `transform` calculado de um elemento. */
const leTransform = (page: Page, seletor: string) =>
  page.evaluate((seletor) => {
    const t = getComputedStyle(document.querySelector(seletor)!).transform;
    if (t === 'none') return { t, escala: 1, giro: 0 };
    const m = new DOMMatrixReadOnly(t);
    return { t, escala: Math.hypot(m.a, m.b), giro: (Math.atan2(m.b, m.a) * 180) / Math.PI };
  }, seletor);

// ------------------------------------------------------------------------------------------------
// 1-3 · Ordem, módulos e sangria
// ------------------------------------------------------------------------------------------------

for (const tela of TELAS) {
  test.describe(`estrutura em ${tela.nome}`, () => {
    test.use(tela.use);

    test('ordem dos blocos: h1 → KV → cinta → fio → banda → crítica → parede → créditos → sentinel → fim → barra', async ({ page }) => {
      await page.goto(FIX);
      const ordem = await page.evaluate(() => {
        const sel = [
          '[data-case] h1',
          '[data-case-cover]',
          '[data-cinta]',
          '[data-gallery] > [data-modulo]:not([data-modulo="principal"])',
          '[data-modulo="banda"]',
          '[data-modulo="critica"]',
          '[data-modulo="parede"]',
          '[aria-labelledby="creditos"]',
          '[data-read-sentinel]',
          'nav[aria-label="Fim da faixa"]',
          '#faixas-nav',
        ];
        const els = sel.map((s) => document.querySelector(s));
        const faltam = sel.filter((_, i) => !els[i]);
        const fora = [];
        for (let i = 1; i < els.length; i++) {
          if (!els[i - 1] || !els[i]) continue;
          if (!(els[i - 1]!.compareDocumentPosition(els[i]!) & Node.DOCUMENT_POSITION_FOLLOWING)) fora.push(`${sel[i - 1]} → ${sel[i]}`);
        }
        return { faltam, fora };
      });
      expect(ordem).toEqual({ faltam: [], fora: [] });

      // A banda entra depois do 3º bloco do fio (n = 5 → floor(5/2) = 2, o 3º).
      const blocosAntes = await page.evaluate(() => {
        const banda = document.querySelector('[data-modulo="banda"]')!;
        return [...document.querySelectorAll('[data-gallery] .fio')].filter(
          (f) => f.compareDocumentPosition(banda) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).length;
      });
      expect(blocosAntes).toBe(3);

      const h1 = (await page.locator('[data-case] h1').boundingBox())!;
      const kv = (await page.locator('[data-case-cover]').boundingBox())!;
      const cinta = (await page.locator('[data-cinta]').boundingBox())!;
      if (tela.use.viewport.width >= 1024) {
        expect(cinta.x).toBeGreaterThanOrEqual(h1.x + h1.width - 1);
        expect(cinta.y + cinta.height).toBeLessThanOrEqual(kv.y + 1);
      } else {
        expect(cinta.y).toBeGreaterThanOrEqual(kv.y + kv.height - 1);
      }
    });

    test('módulos: a sequência do montador, palco com até 8 peças, parede com 4, <details> só no accordion das linhas', async ({ page }) => {
      await page.goto(FIX);
      const mods = await page.locator('[data-modulo]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.modulo).join(' '));
      expect(mods).toBe(MODULOS);
      const palco = await page.locator('[data-case] figure.peca').evaluateAll((els) => els.filter((e) => !e.closest('[data-modulo="parede"]')).length);
      expect(palco).toBeLessThanOrEqual(8);
      await expect(page.locator('[data-modulo="parede"] figure')).toHaveCount(4);
      await expect(page.locator('[data-case] details:not(.ficaram__mais)')).toHaveCount(0);
      await expect(page.locator('[data-case] figure.peca')).toHaveCount(TOTAL);
    });

    test('sangria: principal, sangrada e panorâmica de borda a borda, sem rolagem lateral', async ({ page }) => {
      await page.goto(FIX);
      await carregarTudo(page);
      const r = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const caixas = ['[data-modulo="principal"] .quadro', '[data-modulo="sangrada"] .quadro', '[data-modulo="panoramica"] .moldura'].map((s) => {
          const b = document.querySelector(s)!.getBoundingClientRect();
          return { s, x: Math.round(b.x), w: Math.round(b.width), vw };
        });
        return { caixas, scroll: document.documentElement.scrollWidth, inner: window.innerWidth };
      });
      for (const c of r.caixas) expect(c, c.s).toEqual({ s: c.s, x: 0, w: c.vw, vw: c.vw });
      expect(r.scroll).toBeLessThanOrEqual(r.inner);
    });
  });
}

// ------------------------------------------------------------------------------------------------
// 4 · AC-13 v3: altura da página
// ------------------------------------------------------------------------------------------------

/** Telas: scrollHeight / innerHeight, com tudo carregado e "reduzir movimento". */
async function telas(page: Page, rota: string) {
  await page.goto(rota);
  await carregarTudo(page);
  return page.evaluate(() => ({
    pagina: document.documentElement.scrollHeight / innerHeight,
    caso: document.querySelector('[data-case]')!.getBoundingClientRect().height / innerHeight,
  }));
}

for (const [tela, meta] of [
  [TELAS[0], 10.5],
  [TELAS[1], 10.5],
] as const) {
  test.describe(`AC-13 v3 em ${tela.nome}`, () => {
    test.use({ ...tela.use, reducedMotion: 'reduce' });

    test(`a fixture de 12 peças cabe em ${meta} telas`, async ({ page }, info) => {
      // Teto novo, escolhido pelo Igor em 02/12/2026 (antes: 9,0 e 9,5, com falha esperada). Os 12
      // cases reais são medidos em onda4.spec.ts.
      const t = await telas(page, FIX);
      info.annotations.push({ type: 'telas', description: `${FIX}: ${t.pagina.toFixed(2)} (meta ${meta})` });
      expect(t.pagina).toBeLessThanOrEqual(meta);
    });

    test('de 12 para 16 peças, o case cresce no máximo 0,5 tela', async ({ page }, info) => {
      const t12 = await telas(page, FIX);
      const t16 = await telas(page, FIX16);
      info.annotations.push({
        type: 'telas',
        description: `12 peças: ${t12.pagina.toFixed(2)} · 16 peças: ${t16.pagina.toFixed(2)} (case: +${(t16.caso - t12.caso).toFixed(2)})`,
      });
      // O case (article): o card do fim muda de uma fixture para a outra (fim do disco na irmã).
      expect(t16.caso - t12.caso).toBeLessThanOrEqual(0.5);
    });
  });
}

// ------------------------------------------------------------------------------------------------
// 5-6 · LCP e prioridade
// ------------------------------------------------------------------------------------------------

for (const tela of TELAS) {
  test.describe(`carga em ${tela.nome}`, () => {
    test.use(tela.use);

    test('LCP é a imagem da peça principal, parada e inteira na carga', async ({ page }) => {
      await page.goto(FIX);
      await page.waitForLoadState('load');
      const lcp = await page.evaluate(
        () =>
          new Promise<{ cover: boolean; tag: string }>((resolve) => {
            // O LCP é o último candidato, e o navegador pode soltar o da imagem um quadro depois
            // do `load` (com a máquina ocupada, o h1 chega antes). Em vez de ler só o primeiro
            // lote, o teste espera o candidato da peça principal; se em 4 s ele não vier, vale o
            // último que chegou (e o teste falha dizendo qual foi).
            let ultimo = { cover: false, tag: '' };
            const fim = setTimeout(() => resolve(ultimo), 4000);
            new PerformanceObserver((lista) => {
              const e = lista.getEntries().at(-1) as PerformanceEntry & { element?: Element };
              ultimo = { cover: !!e.element?.closest('[data-case-cover]'), tag: e.element?.tagName ?? '' };
              if (ultimo.cover) {
                clearTimeout(fim);
                // Mais meio segundo: se um candidato maior ainda vier, é ele que vale.
                setTimeout(() => resolve(ultimo), 500);
              }
            }).observe({ type: 'largest-contentful-paint', buffered: true });
          }),
      );
      expect(lcp).toEqual({ cover: true, tag: 'IMG' });
      const img = await page.locator('[data-case-cover] img').evaluate((i) => ({
        opacidade: getComputedStyle(i).opacity,
        // none, ou a identidade (o M0 parado no começo da faixa dele): nada fora do lugar.
        transform: (() => {
          const t = getComputedStyle(i).transform;
          return t === 'none' || new DOMMatrixReadOnly(t).isIdentity ? 'none' : t;
        })(),
        // Nenhuma animação de tempo na carga. O M0 (linha do tempo da rolagem) só começa quando a
        // peça sai pelo topo; até lá, o preenchimento é o próprio estado final (transform: none).
        animacoes: i.getAnimations().filter((a) => a.timeline === document.timeline).length,
      }));
      expect(img).toEqual({ opacidade: '1', transform: 'none', animacoes: 0 });
    });

    test('prioridade: 1 fetchpriority alto, na principal e na 1ª tela; o resto lazy; AVIF presente', async ({ page }) => {
      await page.goto(FIX);
      const altos = page.locator('[fetchpriority="high"]');
      await expect(altos).toHaveCount(1);
      await expect(page.locator('[data-case-cover] img[fetchpriority="high"]')).toHaveCount(1);
      const topo = await altos.evaluate((i) => i.getBoundingClientRect().top);
      expect(topo).toBeLessThan(tela.use.viewport.height - BARRA_H);

      const galeria = await page.locator('[data-gallery] img').evaluateAll((els) => els.map((e) => e.getAttribute('loading')));
      expect(galeria.length).toBeGreaterThan(0);
      expect(galeria.every((l) => l === 'lazy')).toBe(true);
      const eager = await page.locator('img[loading="eager"]').evaluateAll((els) => els.filter((e) => !e.closest('[data-case-cover]')).length);
      expect(eager).toBe(0);
      await expect(page.locator('[data-case-cover] source[type="image/avif"]')).toHaveCount(1);
      await expect(page.locator('[data-gallery] source[type="image/avif"]').first()).toBeAttached();
    });
  });
}

// ------------------------------------------------------------------------------------------------
// 7 · CLS 0 e proporção reservada
// ------------------------------------------------------------------------------------------------

for (const tela of TELAS) {
  test.describe(`CLS em ${tela.nome}`, () => {
    test.use(tela.use);

    test('CLS 0: rolando de 100 em 100 px até o fim, a soma dos deslocamentos fica abaixo de 0,001', async ({ page }) => {
      await page.addInitScript(() => {
        (window as unknown as { __cls: number }).__cls = 0;
        new PerformanceObserver((lista) => {
          for (const e of lista.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
            if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value;
          }
        }).observe({ type: 'layout-shift', buffered: true });
      });
      await page.goto(FIX);
      await page.waitForLoadState('load');
      let h = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y <= h; y += 100) {
        await page.evaluate((y) => window.scrollTo(0, y), y);
        await page.waitForTimeout(20);
        h = await page.evaluate(() => document.documentElement.scrollHeight);
      }
      await page.evaluate(async () => {
        await Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => (i.onload = i.onerror = r)))));
      });
      await page.waitForTimeout(300);
      const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
      expect(cls).toBeLessThan(0.001);
    });

    test('com as imagens presas na rede, cada quadro já tem altura e a proporção da peça (± 1%)', async ({ page }) => {
      // As imagens nunca respondem: o navegador só tem width/height do HTML para reservar o lugar.
      await page.route(/\.(avif|webp)(\?|$)/, () => {});
      await page.goto(FIX, { waitUntil: 'domcontentloaded' });
      const quadros = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('[data-case] .quadro')].map((q) => {
          const m = q.querySelector('img, video')!;
          const w = Number(m.getAttribute('width'));
          const h = Number(m.getAttribute('height'));
          // offsetWidth/Height: a caixa de layout, sem o giro do balanço (o cartão que espia no trilho).
          return { peca: q.closest('figure')?.dataset.peca, h: q.offsetHeight, razao: q.offsetWidth / q.offsetHeight, esperada: w / h };
        }),
      );
      expect(quadros).toHaveLength(TOTAL);
      for (const q of quadros) {
        expect(q.h, `peça ${q.peca}`).toBeGreaterThan(0);
        expect(Math.abs(q.razao / q.esperada - 1), `peça ${q.peca}`).toBeLessThanOrEqual(0.01);
      }
    });
  });
}

// ------------------------------------------------------------------------------------------------
// 8-10 · Texto parado, tetos do movimento e a barra
// ------------------------------------------------------------------------------------------------

test.describe('movimento (desktop, sem reduzir)', () => {
  test.use(DESKTOP);

  // Bloco 3 · a exceção dita por nome: as linhas do sinal de 2047 (TransPlanet) acendem uma vez.
  test('texto parado: legendas, fio, cinta, dica, linhas da banda e takes nunca animam, fora as linhas do sinal', async ({ page }) => {
    await page.goto(FIX);
    await carregarTudo(page);
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    for (const f of [0, 0.2, 0.4, 0.6, 0.85]) {
      await page.evaluate((y) => window.scrollTo(0, y), Math.round(h * f));
      await quadros(page);
      const mexendo = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            '[data-case] figcaption, [data-case] figcaption *, .fio, .fio *:not(.sinal__linha), [data-cinta], [data-cinta] *, .dica, .dica__texto, .ficaram li, .take__texto, .take__nota, .takes__criterio, .takes__contador, [data-case] h2',
          ),
        ]
          .filter((el) => el.getAnimations().length > 0 || getComputedStyle(el).transform !== 'none')
          .map((el) => `${el.tagName}.${el.className}`),
      );
      expect(mexendo, `em ${Math.round(f * 100)}% da página`).toEqual([]);
    }
  });

  test('tetos: só transform e opacity, escala ≤ 1,06, giro ≤ 1,5°, deslize ≤ 6% ou 3rem', async ({ page }) => {
    await page.goto(FIX);
    await carregarTudo(page);
    const r = await page.evaluate(() => {
      const erros: string[] = [];
      let vistas = 0;
      const decoracao = new Set(['encarte-rastro', 'encarte-traco', 'caneta-janela', 'caneta-tinta']);
      for (const a of document.getAnimations()) {
        if (!(a instanceof CSSAnimation)) continue;
        const alvo = (a.effect as KeyframeEffect).target as Element | null;
        if (!alvo?.closest('[data-case]') || decoracao.has(a.animationName)) continue;
        if (!alvo.matches('img, video, .moldura')) continue;
        vistas++;
        for (const k of (a.effect as KeyframeEffect).getKeyframes()) {
          for (const p of Object.keys(k)) {
            if (!['offset', 'computedOffset', 'easing', 'composite', 'transform', 'opacity'].includes(p)) erros.push(`${a.animationName}: ${p}`);
          }
          const t = String(k.transform ?? 'none');
          for (const m of t.matchAll(/scale[XY]?\(([^)]+)\)/g)) for (const v of m[1]!.split(',')) if (parseFloat(v) > 1.0601) erros.push(`${a.animationName}: ${t}`);
          for (const m of t.matchAll(/rotate\(([-\d.]+)deg\)/g)) if (Math.abs(parseFloat(m[1]!)) > 1.501) erros.push(`${a.animationName}: ${t}`);
          for (const m of t.matchAll(/translate(?:3d|X|Y)?\(([^)]+)\)/g)) {
            for (const v of m[1]!.split(',').map((s) => s.trim())) {
              const n = Math.abs(parseFloat(v));
              if (v.endsWith('%') && n > 6.001) erros.push(`${a.animationName}: ${t}`);
              if (v.endsWith('rem') && n > 3.001) erros.push(`${a.animationName}: ${t}`);
              if (v.endsWith('px') && n > 48.01) erros.push(`${a.animationName}: ${t}`);
            }
          }
        }
      }
      return { erros, vistas };
    });
    expect(r.vistas).toBeGreaterThan(0);
    expect(r.erros).toEqual([]);
  });

  test('a sangrada abre de 1,06 para 1, a partir do pé que a barra deixa livre', async ({ page }) => {
    await page.goto(FIX);
    await carregarTudo(page);
    const img = '[data-modulo="sangrada"] .quadro img';
    const vh = DESKTOP.viewport.height;
    // Topo 20 px acima da barra: com o inset, a faixa acabou de começar (≈ 1,058); sem o inset,
    // ela teria começado no pé da janela, 76 px antes (≈ 1,054).
    await topoEm(page, '[data-modulo="sangrada"] .quadro', vh - BARRA_H - 20);
    const entrando = await leTransform(page, img);
    expect(entrando.escala).toBeGreaterThan(1.056);
    expect(entrando.escala).toBeLessThanOrEqual(1.0601);
    // Bem depois de cover 45%: no lugar.
    await topoEm(page, '[data-modulo="sangrada"] .quadro', 0);
    expect((await leTransform(page, img)).escala).toBeCloseTo(1, 3);
  });

  test('o selo não escala com a imagem (M1) e fica por cima dela no meio do movimento', async ({ page }) => {
    await page.goto(FIX);
    await carregarTudo(page);
    const selo = '[data-modulo="sangrada"] [data-badge]';
    await topoEm(page, '[data-modulo="sangrada"] .quadro', DESKTOP.viewport.height - BARRA_H - 200);
    const a = (await page.locator(selo).boundingBox())!;
    expect((await leTransform(page, '[data-modulo="sangrada"] .quadro img')).escala).toBeGreaterThan(1.01);
    const topo = await noTopo(page, selo);
    expect(topo).toBe(true);
    await topoEm(page, '[data-modulo="sangrada"] .quadro', 100);
    const b = (await page.locator(selo).boundingBox())!;
    expect(Math.abs(a.width - b.width)).toBeLessThan(0.5);
    expect(Math.abs(a.height - b.height)).toBeLessThan(0.5);
    expect(await noTopo(page, selo)).toBe(true);
  });
});

/**
 * O selo está por cima de tudo no centro dele? Os selos têm `pointer-events: none` (o clique vai
 * para a peça), então o teste liga o ponteiro só neles para o `elementFromPoint` enxergá-los.
 */
const noTopo = (page: Page, seletor: string) =>
  page.evaluate((seletor) => {
    const s = document.querySelector<HTMLElement>(seletor)!;
    const caixa = s.closest<HTMLElement>('.selos')!;
    caixa.style.setProperty('pointer-events', 'auto');
    s.style.setProperty('pointer-events', 'auto');
    const b = s.getBoundingClientRect();
    const el = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
    caixa.style.removeProperty('pointer-events');
    s.style.removeProperty('pointer-events');
    return !!el && (el === s || s.contains(el));
  }, seletor);

// ------------------------------------------------------------------------------------------------
// 11 · Reduzir movimento
// ------------------------------------------------------------------------------------------------

for (const tela of TELAS) {
  test.describe(`reduzir movimento em ${tela.nome}`, () => {
    test.use({ ...tela.use, reducedMotion: 'reduce' });

    test('nada se move: peças, molduras, risco dos takes, traço e fio de posição, em toda a rolagem', async ({ page }) => {
      await page.goto(FIX);
      await carregarTudo(page);
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y <= h; y += Math.round(tela.use.viewport.height * 0.6)) {
        await page.evaluate((y) => window.scrollTo(0, y), y);
        await quadros(page);
        const mexendo = await page.evaluate(() =>
          [...document.querySelectorAll('[data-case] :is(img, video, .moldura, .take .caneta, .take .caneta__tinta, .traco svg, .rastro > span)')]
            .filter((el) => el.getAnimations().length > 0 || getComputedStyle(el).transform !== 'none')
            .map((el) => `${el.tagName}.${el.className}`),
        );
        expect(mexendo, `em y = ${y}`).toEqual([]);
      }
      // Os takes já vêm riscados: a caneta parada, sem transform e sem marca do "já visto".
      const riscos = await page
        .locator('.take .caneta')
        .evaluateAll((els) => els.map((e) => ({ t: getComputedStyle(e).transform, visto: e.getAttribute('data-visto') })));
      expect(riscos).toHaveLength(3);
      expect(riscos.every((r) => r.t === 'none' && r.visto === null)).toBe(true);
    });

    test('o vídeo nasce parado, com "Tocar"', async ({ page }) => {
      await page.goto(FIX);
      const video = page.locator('video[data-loop]');
      await video.scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
      expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
      await expect(page.locator('[data-pausar]')).toBeVisible();
      await expect(page.locator('[data-pausar] [data-texto]')).toHaveText('Tocar');
    });
  });
}

// ------------------------------------------------------------------------------------------------
// 12-13 · Selo e legenda
// ------------------------------------------------------------------------------------------------

for (const tela of TELAS) {
  test.describe(`selo e legenda em ${tela.nome}`, () => {
    test.use({ ...tela.use, reducedMotion: 'reduce' });

    test('toda peça com IA ou simulada mostra o selo sobre a imagem; o canto pedido é respeitado', async ({ page }) => {
      await page.goto(FIX);
      await carregarTudo(page);
      // Na fixture: 2 com IA (a sangrada e o 2º cartão do trilho) e 3 simuladas (a principal,
      // com coverSimulated, a panorâmica e a dupla).
      await expect(page.locator('[data-case] [data-badge]')).toHaveCount(5);
      await expect(page.locator('[data-case] [data-badge]', { hasText: 'Imagem com IA' })).toHaveCount(2);
      await expect(page.locator('[data-case] [data-badge]', { hasText: 'Simulado' })).toHaveCount(3);
      // A peça principal também leva o selo "Simulado" (coverSimulated).
      await expect(page.locator('[data-case-cover] [data-badge]', { hasText: 'Simulado' })).toHaveCount(1);

      const selos = page.locator('[data-case] .selos');
      for (let i = 0; i < (await selos.count()); i++) {
        const s = selos.nth(i);
        const moldura = s.locator('xpath=..');
        await moldura.scrollIntoViewIfNeeded();
        // O trilho do celular: traz o cartão para dentro do trilho antes de medir.
        await s.evaluate((el) => el.closest('.peca')?.scrollIntoView({ block: 'center', inline: 'center' }));
        await quadros(page);
        const midia = moldura.locator('img, video').first();
        for (const badge of await s.locator('[data-badge]').all()) {
          await expect(badge).toBeVisible();
          const b = (await badge.boundingBox())!;
          const m = (await midia.boundingBox())!;
          expect(b.x).toBeGreaterThanOrEqual(m.x - 1);
          expect(b.y).toBeGreaterThanOrEqual(m.y - 1);
          expect(b.x + b.width).toBeLessThanOrEqual(m.x + m.width + 1);
          expect(b.y + b.height).toBeLessThanOrEqual(m.y + m.height + 1);
        }
      }

      // `selo: 'topo-dir'` na sangrada: encostado no canto de cima à direita.
      const canto = page.locator('[data-modulo="sangrada"] .selos');
      await expect(canto).toHaveAttribute('data-canto', 'topo-dir');
      await canto.scrollIntoViewIfNeeded();
      const b = (await canto.boundingBox())!;
      const q = (await page.locator('[data-modulo="sangrada"] .quadro').boundingBox())!;
      expect(q.x + q.width - (b.x + b.width)).toBeLessThanOrEqual(16);
      expect(b.y - q.y).toBeLessThanOrEqual(16);
      expect(b.x - q.x).toBeGreaterThan(q.width / 2);
    });

    test('legenda: dentro da própria figure, Archivo ≥ 15 px em caixa normal, "NN / 12" e "Peça N de 12"', async ({ page }) => {
      await page.goto(FIX);
      const legendas = await page.locator('[data-case] figure.peca > figcaption').evaluateAll((els) =>
        els.map((f) => {
          const cs = getComputedStyle(f);
          return {
            peca: Number((f.closest('figure') as HTMLElement).dataset.peca),
            pai: f.parentElement?.tagName,
            fonte: cs.fontFamily,
            tamanho: parseFloat(cs.fontSize),
            caixa: cs.textTransform,
            num: f.querySelector('.num')?.textContent?.trim(),
            numOculto: f.querySelector('.num')?.getAttribute('aria-hidden'),
            sr: f.querySelector('.sr-only')?.textContent?.trim(),
          };
        }),
      );
      // Palco: 8 peças com legenda (a principal e as 7 do palco); a parede não tem legenda por peça.
      expect(legendas).toHaveLength(8);
      for (const l of legendas) {
        const nn = String(l.peca).padStart(2, '0');
        expect(l).toMatchObject({ pai: 'FIGURE', caixa: 'none', num: `${nn} / ${TOTAL}`, numOculto: 'true', sr: `Peça ${l.peca} de ${TOTAL}.` });
        expect(l.fonte).not.toMatch(/mono/i);
        expect(l.fonte).toMatch(/Archivo Variable/);
        expect(l.tamanho).toBeGreaterThanOrEqual(15);
      }
      // Nenhuma figcaption solta, fora de uma figure.
      const soltas = await page.locator('[data-case] figcaption').evaluateAll((els) => els.filter((f) => f.parentElement?.tagName !== 'FIGURE').length);
      expect(soltas).toBe(0);
    });
  });
}

test.describe('selo na panorâmica do celular', () => {
  test.use(CELULAR);

  test('com a prancha rolada de lado, o selo fica parado no mesmo x', async ({ page }) => {
    await page.goto(FIX);
    const pan = page.locator('[data-modulo="panoramica"] .pan');
    await pan.scrollIntoViewIfNeeded();
    const selo = page.locator('[data-modulo="panoramica"] [data-badge]');
    const antes = (await selo.boundingBox())!;
    await pan.evaluate((el) => (el.scrollLeft = 300));
    await quadros(page);
    expect(await pan.evaluate((el) => el.scrollLeft)).toBeGreaterThan(100);
    const depois = (await selo.boundingBox())!;
    expect(Math.abs(depois.x - antes.x)).toBeLessThan(1);
    await expect(selo).toBeVisible();
  });
});

// ------------------------------------------------------------------------------------------------
// 14 · Dupla e fileira
// ------------------------------------------------------------------------------------------------

test.describe('dupla e fileira (desktop, reduzir movimento)', () => {
  test.use({ ...DESKTOP, reducedMotion: 'reduce' });

  test('dupla sem vão: os pés dos quadros quase iguais e os topos perto', async ({ page }) => {
    await page.goto(FIX);
    await carregarTudo(page);
    const g = (await page.locator('[data-modulo="dupla"] .grande .quadro').boundingBox())!;
    const p = (await page.locator('[data-modulo="dupla"] .pequena .quadro').boundingBox())!;
    expect(Math.abs(g.y + g.height - (p.y + p.height))).toBeLessThanOrEqual(8);
    expect(Math.abs(g.y - p.y)).toBeLessThanOrEqual(200);
  });

  test('fileira: todos os quadros com a mesma altura (± 2 px), até 82% da janela', async ({ page }) => {
    await page.goto(FIX);
    await carregarTudo(page);
    const alturas = await page.locator('[data-modulo="fileira"] .quadro').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    expect(alturas.length).toBeGreaterThanOrEqual(2);
    for (const a of alturas) {
      expect(Math.abs(a - alturas[0]!)).toBeLessThanOrEqual(2);
      expect(a).toBeLessThanOrEqual(0.82 * DESKTOP.viewport.height + 1);
    }
  });
});

// ------------------------------------------------------------------------------------------------
// 15 · Vídeo em loop (Pausar) e filme (preload none)
// ------------------------------------------------------------------------------------------------

for (const tela of TELAS) {
  test.describe(`vídeo em ${tela.nome}`, () => {
    test.use(tela.use);

    test('toca com metade na tela; Pausar pausa, e ele não volta a tocar sozinho', async ({ page }) => {
      const pedidos: string[] = [];
      page.on('request', (r) => /\/media\/.+\.(mp4|webm)/.test(r.url()) && pedidos.push(r.url()));
      await page.goto(FIX);
      await page.waitForLoadState('load');
      await page.waitForTimeout(300);
      expect(pedidos, 'fora da tela, nenhum byte do vídeo').toEqual([]);

      const video = page.locator('video[data-loop]');
      const botao = page.locator('[data-pausar]');
      await expect(video).not.toHaveAttribute('autoplay');
      await expect(video).toHaveAttribute('preload', 'none');
      // Centro do vídeo no meio da área livre (acima da barra).
      await page.evaluate((barra) => {
        const v = document.querySelector('video[data-loop]')!;
        const b = v.getBoundingClientRect();
        window.scrollTo(0, window.scrollY + b.top + b.height / 2 - (innerHeight - barra) / 2);
      }, BARRA_H);
      await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused), { timeout: 8000 }).toBe(false);
      await expect(botao.locator('[data-texto]')).toHaveText('Pausar');
      expect(await video.evaluate((v: HTMLVideoElement) => v.controls)).toBe(false);

      const antes = (await botao.boundingBox())!;
      // 43,9999…: ruído de subpixel da rolagem.
      expect(Math.round(antes.height * 100) / 100).toBeGreaterThanOrEqual(44);
      await botao.click();
      await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
      await expect(botao.locator('[data-texto]')).toHaveText('Tocar');
      const depois = (await botao.boundingBox())!;
      expect(Math.abs(depois.width - antes.width)).toBeLessThan(0.5);

      // Rolar para longe e voltar: continua parado.
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(400);
      await video.evaluate((v) => v.scrollIntoView({ block: 'center' }));
      await page.waitForTimeout(800);
      expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
      await expect(botao.locator('[data-texto]')).toHaveText('Tocar');

      // Tocar de novo pelo botão volta a tocar.
      await botao.click();
      await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(false);
      await expect(botao.locator('[data-texto]')).toHaveText('Pausar');
    });

    test('filme: preload none e nenhum byte antes do clique, mesmo na tela', async ({ page }) => {
      const pedidos: string[] = [];
      page.on('request', (r) => /teste-filme-4x5\.(mp4|webm)/.test(r.url()) && pedidos.push(r.url()));
      await page.goto(FIX16);
      const filme = page.locator('video[data-filme]');
      await expect(filme).toHaveCount(1);
      await expect(filme).toHaveAttribute('preload', 'none');
      await expect(filme).toHaveAttribute('controls', '');
      await expect(filme).not.toHaveAttribute('autoplay');
      await expect(filme).not.toHaveAttribute('data-loop');
      await filme.evaluate((v) => v.scrollIntoView({ block: 'center' }));
      await page.waitForTimeout(1500);
      expect(pedidos).toEqual([]);
      expect(await filme.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
      // O filme não ganha botão Pausar (só o loop tem).
      await expect(filme.locator('xpath=ancestor::*[contains(@class,"moldura")][1]').locator('[data-pausar]')).toHaveCount(0);
      // O clique no play é a pessoa decidindo: aí, sim, o arquivo desce.
      await filme.evaluate((v: HTMLVideoElement) => v.play().catch(() => undefined));
      await expect.poll(() => pedidos.length, { timeout: 8000 }).toBeGreaterThan(0);
    });
  });
}

test.describe('vídeo sem JS', () => {
  test.use({ ...CELULAR, javaScriptEnabled: false });

  test('controles nativos, botão escondido e nada tocando', async ({ page }) => {
    await page.goto(FIX);
    const video = page.locator('video[data-loop]');
    await video.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await expect(video).toHaveAttribute('controls', '');
    await expect(page.locator('[data-pausar]')).toBeHidden();
    expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    // As setas do trilho também ficam escondidas sem JS.
    await expect(page.locator('[data-rolar]').first()).toBeHidden();
  });
});

// ------------------------------------------------------------------------------------------------
// 16 · Ver de perto
// ------------------------------------------------------------------------------------------------

test.describe('Ver de perto (desktop, ponteiro fino)', () => {
  test.use(DESKTOP);

  test('rolar e passar o mouse em todas as peças não baixa nenhuma imagem grande', async ({ page }) => {
    await page.goto(FIX);
    const hrefs = await page.locator('a[data-vdp]').evaluateAll((els) => els.map((a) => (a as HTMLAnchorElement).href));
    expect(hrefs.length).toBe(TOTAL - 1); // todas menos o vídeo
    const grandes = new Set(hrefs);
    const baixadas: string[] = [];
    page.on('request', (r) => grandes.has(r.url()) && baixadas.push(r.url()));
    const links = page.locator('a[data-vdp]');
    for (let i = 0; i < (await links.count()); i++) {
      const l = links.nth(i);
      await l.evaluate((a) => a.closest('.peca')?.scrollIntoView({ block: 'center', inline: 'center' }));
      await l.hover({ force: true });
      await page.waitForTimeout(80);
    }
    await page.waitForTimeout(500);
    expect(baixadas).toEqual([]);
    for (const a of await links.all()) {
      await expect(a).toHaveAttribute('data-astro-reload', '');
      await expect(a).toHaveAttribute('data-astro-prefetch', 'false');
    }
  });

  test('clique abre; Fechar com foco; Esc fecha e o foco volta; clique no fundo fecha; Enter abre', async ({ page }) => {
    await page.goto(FIX);
    const link = page.locator('[data-modulo="meia"] a[data-vdp]');
    const alt = await link.locator('img').getAttribute('alt');
    const href = await link.evaluate((a) => (a as HTMLAnchorElement).href);
    const dlg = page.locator('dialog[data-ver-de-perto]');

    await link.scrollIntoViewIfNeeded();
    await link.click();
    await expect(dlg).toHaveAttribute('open', '');
    await expect(dlg).toHaveAttribute('aria-label', alt!);
    expect(await dlg.locator('img').evaluate((i) => (i as HTMLImageElement).src)).toBe(href);
    await expect(dlg.getByRole('button', { name: 'Fechar' })).toBeFocused();
    await expect(dlg.locator('figcaption')).toContainText('Primeira peça do fio');

    await page.keyboard.press('Escape');
    await expect(dlg).not.toHaveAttribute('open');
    await expect(link).toBeFocused();

    // Enter no link com foco abre.
    await page.keyboard.press('Enter');
    await expect(dlg).toHaveAttribute('open', '');
    // O clique no fundo (fora da imagem e da legenda) fecha.
    await page.mouse.click(8, DESKTOP.viewport.height - 8);
    await expect(dlg).not.toHaveAttribute('open');
    await expect(link).toBeFocused();

    // "Fechar" fecha.
    await link.click();
    await expect(dlg).toHaveAttribute('open', '');
    await dlg.getByRole('button', { name: 'Fechar' }).click();
    await expect(dlg).not.toHaveAttribute('open');
  });

  test('o selo vai para a janela, antes da legenda', async ({ page }) => {
    await page.goto(FIX);
    const link = page.locator('[data-modulo="sangrada"] a[data-vdp]');
    await link.scrollIntoViewIfNeeded();
    await link.click();
    const leg = page.locator('dialog[data-ver-de-perto] figcaption');
    await expect(leg.locator('.vdp__selo')).toHaveText('Imagem com IA');
    await expect(leg).toContainText('Sangrada de teste');
  });

  test('uma navegação do ClientRouter com a janela aberta fecha a janela', async ({ page }) => {
    // A troca de página tira a janela antiga do DOM e a página nova traz outra, fechada: olhar só a
    // página nova não prova nada. Este observador lê a janela ANTIGA no astro:before-swap, depois do
    // ouvinte do ver-de-perto.ts (ligado no astro:page-load, que vem depois dos módulos da página,
    // então roda por último). Sem o ouvinte do script, a janela antiga ainda estaria aberta.
    await page.addInitScript(() => {
      const w = window as unknown as { __vdpSwap: { aberta: boolean | null; ligada: boolean }[] };
      w.__vdpSwap = [];
      let ligado = false;
      document.addEventListener('astro:page-load', () => {
        if (ligado) return;
        ligado = true;
        document.addEventListener('astro:before-swap', () => {
          const d = document.querySelector<HTMLDialogElement>('dialog[data-ver-de-perto]');
          w.__vdpSwap.push({ aberta: d ? d.open : null, ligada: !!d?.isConnected });
        });
      });
    });
    await page.goto(FIX);
    await page.waitForFunction(() => !!history.state && 'index' in history.state);
    const link = page.locator('[data-modulo="meia"] a[data-vdp]');
    await link.scrollIntoViewIfNeeded();
    await link.click();
    await expect(page.locator('dialog[data-ver-de-perto]')).toHaveAttribute('open', '');
    // A janela modal deixa o resto inerte: o clique no link da barra vem por script.
    await page.evaluate(() => document.querySelector<HTMLAnchorElement>('#faixas-nav [data-faixa-link]')!.click());
    await expect(page).toHaveURL(/\/faixa-de-teste-16\/$/);
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await expect(page.locator('h1')).toHaveCount(1);
    // A janela antiga, ainda no DOM no before-swap, já tinha sido fechada pelo script.
    const swaps = await page.evaluate(() => (window as unknown as { __vdpSwap: unknown[] }).__vdpSwap);
    expect(swaps).toEqual([{ aberta: false, ligada: true }]);
    // O foco não ficou num nó da página velha (origem = null no before-swap).
    expect(await page.evaluate(() => document.activeElement?.isConnected ?? true)).toBe(true);
  });
});

test.describe('Ver de perto no toque', () => {
  test.use(CELULAR);

  test('o toque abre a imagem grande direto, sem janela', async ({ page }) => {
    await page.goto(FIX);
    const link = page.locator('[data-modulo="meia"] a[data-vdp]');
    const href = await link.evaluate((a) => (a as HTMLAnchorElement).href);
    await link.scrollIntoViewIfNeeded();
    await link.tap();
    await page.waitForURL(href);
    expect(page.url()).toBe(href);
  });
});

// ------------------------------------------------------------------------------------------------
// 17 · Parede
// ------------------------------------------------------------------------------------------------

for (const tela of TELAS) {
  test.describe(`parede em ${tela.nome}`, () => {
    test.use({ ...tela.use, reducedMotion: 'reduce' });

    test('aberta, sem recorte, com "Na ordem:" e alvos de 44 px', async ({ page }) => {
      await page.goto(FIX);
      await carregarTudo(page);
      const parede = page.locator('[data-modulo="parede"]');
      await parede.scrollIntoViewIfNeeded();
      await expect(parede.getByRole('heading', { name: 'Mais peças' })).toBeVisible();
      const mini = await parede.locator('.quadro').evaluateAll((els) =>
        els.map((q) => {
          const img = q.querySelector('img')!;
          const b = q.getBoundingClientRect();
          return { razao: b.width / b.height, img: img.naturalWidth / img.naturalHeight, h: b.height, visivel: b.width > 0 };
        }),
      );
      expect(mini).toHaveLength(4);
      for (const m of mini) {
        expect(m.visivel).toBe(true);
        expect(Math.abs(m.razao / m.img - 1)).toBeLessThanOrEqual(0.02);
        expect(m.h).toBeGreaterThanOrEqual(44);
      }
      await expect(parede.locator('.na-ordem')).toHaveText(
        'Na ordem: 09 · Quadro de referência; 10 · Segundo detalhe; 11 · Assento quadrado; 12 · Cartaz vertical que desce para a parede.',
      );
    });
  });
}

for (const [nome, reducedMotion, escala] of [
  ['sem reduzir: a miniatura chega a 1,04', 'no-preference', 1.04],
  ['com reduzir movimento: fica em 1', 'reduce', 1],
] as const) {
  test.describe('parede no hover (desktop)', () => {
    test.use({ ...DESKTOP, reducedMotion });

    test(nome, async ({ page }) => {
      await page.goto(FIX);
      const q = page.locator('[data-modulo="parede"] .quadro').first();
      await q.scrollIntoViewIfNeeded();
      await q.hover();
      await page.waitForTimeout(400);
      const t = await q.locator('img').evaluate((i) => {
        const tr = getComputedStyle(i).transform;
        return tr === 'none' ? 1 : new DOMMatrixReadOnly(tr).a;
      });
      expect(t).toBeCloseTo(escala, 2);
    });
  });
}

// ------------------------------------------------------------------------------------------------
// 18 · Trilho e panorâmica (celular)
// ------------------------------------------------------------------------------------------------

test.describe('trilho e panorâmica no celular', () => {
  test.use(CELULAR);

  for (const [nome, sel] of [
    ['trilho', '[data-celular="trilho"] .trilho'],
    ['panorâmica', '[data-modulo="panoramica"] .pan'],
  ] as const) {
    test(`${nome}: grupo com nome, rola de lado, setas de 44 px que andam ~80%`, async ({ page }) => {
      await page.goto(FIX);
      const alvo = page.locator(sel);
      await alvo.scrollIntoViewIfNeeded();
      await expect(alvo).toHaveAttribute('role', 'group');
      expect(await alvo.getAttribute('aria-label')).toBeTruthy();
      const { sw, cw, id } = await alvo.evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth, id: el.id }));
      expect(sw).toBeGreaterThan(cw);

      const seguinte = page.locator(`[data-rolar="1"][aria-controls="${id}"]`);
      const anterior = page.locator(`[data-rolar="-1"][aria-controls="${id}"]`);
      await expect(seguinte).toBeVisible();
      await expect(anterior).toBeVisible();
      for (const b of [seguinte, anterior]) {
        const caixa = (await b.boundingBox())!;
        expect(caixa.width).toBeGreaterThanOrEqual(44);
        expect(caixa.height).toBeGreaterThanOrEqual(44);
      }
      await seguinte.click();
      await expect.poll(() => alvo.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
      await page.waitForTimeout(800);
      const andou = await alvo.evaluate((el) => el.scrollLeft);
      // O encaixe alinha na peça: o passo fica perto de 80% da largura, ou no fim da rolagem.
      const fim = sw - cw;
      expect(Math.abs(andou - 0.8 * cw) <= 0.25 * cw || Math.abs(andou - fim) <= 2).toBe(true);
    });
  }

  test('trilho: o Tab chega aos links de dentro e o trilho rola até eles', async ({ page }) => {
    await page.goto(FIX);
    const trilho = page.locator('[data-celular="trilho"] .trilho');
    await trilho.scrollIntoViewIfNeeded();
    const ultimo = trilho.locator('a[data-vdp]').last();
    await trilho.locator('a[data-vdp]').first().focus();
    await page.keyboard.press('Tab');
    await expect(ultimo).toBeFocused();
    await page.waitForTimeout(500);
    const r = await ultimo.evaluate((a) => {
      const t = a.closest('.trilho')!.getBoundingClientRect();
      const b = a.getBoundingClientRect();
      return { dentro: b.left >= t.left - 1 && b.right <= t.right + 1, rolou: a.closest('.trilho')!.scrollLeft };
    });
    expect(r.rolou).toBeGreaterThan(0);
    expect(r.dentro).toBe(true);
  });

  test('balanço: o cartão espiando na borda gira entre 0,5° e 1,5°; o alinhado fica em 0°', async ({ page }) => {
    await page.goto(FIX);
    const trilho = page.locator('[data-celular="trilho"] .trilho');
    await trilho.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await trilho.evaluate((el) => (el.scrollLeft = 0));
    await quadros(page);
    const primeiro = await leTransform(page, '[data-celular="trilho"] .trilho > .peca:nth-child(1) > .moldura');
    const segundo = await leTransform(page, '[data-celular="trilho"] .trilho > .peca:nth-child(2) > .moldura');
    expect(Math.abs(primeiro.giro)).toBeLessThan(0.05);
    expect(segundo.giro).toBeGreaterThanOrEqual(0.5);
    expect(segundo.giro).toBeLessThanOrEqual(1.5);
  });
});

// ------------------------------------------------------------------------------------------------
// Takes (TAK-01, plano §4.11)
// ------------------------------------------------------------------------------------------------

test('takes: cada cortado num <del> com "Take cortado:" anunciado, o que ficou e o contador certo', async ({ page }) => {
  await page.goto(FIX);
  const takes = page.getByRole('region', { name: 'Os takes' });
  await expect(takes).toBeAttached();
  const cortados = takes.locator('del.take__texto');
  await expect(cortados).toHaveCount(3);
  for (const d of await cortados.all()) {
    const sr = d.locator('.sr-only');
    await expect(sr).toHaveText('Take cortado:');
    expect(await sr.evaluate((el) => !el.closest('[aria-hidden="true"]'))).toBe(true);
    expect(await d.evaluate((el) => el.textContent!.trim())).toMatch(/^Take cortado:\s+\S/);
  }
  await expect(cortados.first()).toContainText('Toda peça cabe numa coluna só.');
  const ficou = takes.locator('.take--ficou strong');
  await expect(ficou.locator('.sr-only')).toHaveText('Ficou:');
  await expect(ficou).toContainText('A imagem anda, o texto espera.');
  await expect(takes.locator('.take__num')).toHaveText(['01', '02', '03', '04']);
  await expect(takes.locator('.takes__contador')).toHaveText('3 riscados · 1 ficou');
  await expect(takes.locator('.takes__criterio')).toHaveText('Essa que me encantou.');
  // R5: "As que ficaram" não repete a linha que já fecha os takes.
  const ficaram = page.getByRole('region', { name: 'As que ficaram' });
  await expect(ficaram.locator('li')).toHaveText(['Nenhuma peça fica atrás de um clique.', 'Cada formato acha o seu lugar.']);
});

// ------------------------------------------------------------------------------------------------
// 19 · CSP
// ------------------------------------------------------------------------------------------------

// Bloco 3: o véu do Seat Issue leva no style as variáveis do furo e do pano (--furo-x, --furo-y e
// --furo-l em %, --origem com dois %, --escala com número). O teste roda também nessa página.
for (const rota of [FIX, '/the-seat-issue/']) {
  test(`CSP em ${rota}: nenhum erro no console, nenhum script inline além do JSON-LD, style só com --r, --soma e as variáveis do véu`, async ({ page }) => {
    const erros: string[] = [];
    page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
    page.on('pageerror', (e) => erros.push(e.message));
    await page.goto(rota);
    await carregarTudo(page);
    expect(erros.filter((e) => /Content Security Policy|CSP/i.test(e))).toEqual([]);
    // O beacon de analytics com o ID de teste falha por CORS no localhost: não é CSP nem erro da página.
    expect(erros.filter((e) => !/cloudflareinsights|umami|Failed to load resource/i.test(e))).toEqual([]);
    const inline = await page.locator('script:not([src])').evaluateAll((els) =>
      els.filter((s) => s.getAttribute('type') !== 'application/ld+json').map((s) => s.outerHTML.slice(0, 80)),
    );
    // Os scripts inline do Astro levam hash na CSP (plugin do astro.config); os do encarte são módulos.
    const doEncarte = inline.filter((s) => /ver-de-perto|trilho|video-curto/.test(s));
    expect(doEncarte).toEqual([]);
    const estilos = await page.locator('[data-case] [style]').evaluateAll((els) => els.map((e) => e.getAttribute('style')!));
    expect(estilos.length).toBeGreaterThan(0);
    for (const s of estilos) {
      expect(s).toMatch(/^(\s*(--(r|soma|escala):\s*[\d.]+|--furo-[xyl]:\s*[\d.]+%|--origem:\s*[\d.]+%\s+[\d.]+%);?\s*)+$/);
    }
    if (rota !== FIX) expect(estilos.some((s) => s.includes('--furo-x'))).toBe(true);
  });
}

// ------------------------------------------------------------------------------------------------
// Sem transbordo horizontal
// ------------------------------------------------------------------------------------------------

for (const width of [320, 375, 390]) {
  test.describe(`sem rolagem horizontal a ${width} px`, () => {
    test.use({ viewport: { width, height: 740 }, isMobile: true, hasTouch: true });
    for (const rota of [FIX, FIX16]) {
      test(rota, async ({ page }) => {
        await page.goto(rota);
        await carregarTudo(page);
        const r = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: window.innerWidth }));
        expect(r.scroll).toBeLessThanOrEqual(r.inner);
      });
    }
  });
}

// ------------------------------------------------------------------------------------------------
// Onda 1 na fixture: a barra e o card do fim continuam funcionando
// ------------------------------------------------------------------------------------------------

for (const tela of TELAS) {
  test.describe(`barra e card do fim em ${tela.nome}`, () => {
    test.use(tela.use);

    test('do topo ao fim, o avanço da barra fica na tela; o card do fim leva à próxima faixa', async ({ page }) => {
      await page.goto(FIX);
      const barra = page.locator('#faixas-nav');
      const avanco = page.locator('#faixas-nav [data-faixa-link]');
      await expect(barra).toBeVisible();
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      const vh = tela.use.viewport.height;
      for (let y = 0; y <= h; y += Math.round(vh * 0.7)) {
        await page.evaluate((y) => window.scrollTo(0, y), y);
        await quadros(page);
        const b = (await avanco.boundingBox())!;
        expect(b.y, `em y = ${y}`).toBeGreaterThanOrEqual(0);
        expect(b.y + b.height, `em y = ${y}`).toBeLessThanOrEqual(vh + 0.5);
      }
      await expect(avanco).toHaveAttribute('href', FIX16);

      const fim = page.getByRole('navigation', { name: 'Fim da faixa' });
      await fim.scrollIntoViewIfNeeded();
      await expect(fim).toBeVisible();
      const proxima = fim.getByRole('link', { name: /^Próxima faixa · / });
      await expect(proxima).toHaveAttribute('href', FIX16);
      await page.waitForFunction(() => !!history.state && 'index' in history.state);
      await proxima.click();
      await expect(page).toHaveURL(new RegExp(`${FIX16}$`));
      await expect(page.locator('h1')).toHaveText('Mais peças, um fio');
      await expect(page.locator('#faixas-nav')).toBeVisible();
    });
  });
}

// Revisão do e0: o ramo "frase a frase" da crítica (autores diferentes) montado numa página.
test('crítica com dois autores: cada frase leva a sua atribuição', async ({ page }) => {
  await page.goto(FIX16);
  const critica = page.locator('[data-modulo="critica"]');
  await expect(critica.locator('blockquote')).toHaveCount(2);
  const fontes = critica.locator('li [data-critica-fonte]');
  await expect(fontes).toHaveText([
    'Pessoa Fictícia Um, jurada de teste · Júri fictício do teste',
    'Pessoa Fictícia Dois · Júri fictício do teste',
  ]);
  await expect(critica.locator('[data-critica-fonte]')).toHaveCount(2);
});

test('crítica de uma fonte só (fixture): uma atribuição, fora da lista', async ({ page }) => {
  await page.goto('/faixa-de-teste/');
  const critica = page.locator('[data-modulo="critica"]');
  await expect(critica.locator('[data-critica-fonte]')).toHaveCount(1);
  await expect(critica.locator('li [data-critica-fonte]')).toHaveCount(0);
});
