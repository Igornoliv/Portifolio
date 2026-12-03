import { expect, test, type Locator, type Page } from '@playwright/test';
import { allRoutes, publishedInOrder } from './routes';

/**
 * Onda 5 (estágio e4), no navegador: movimento.
 * MOV-03 (o disco só vira entre o Lado A e o Lado B; no resto, troca curta; cabeçalho parado),
 * MOV-09 (o deslize "Tira da capa", só em Todas as faixas e só com mouse), MIC-02 (seleção),
 * MIC-03 (o botão encolhe ao apertar) e a régua geral do AC-06 (nada se mexe sozinho além do
 * gesto do momento). A leitura do código (tokens, só transform e opacity) está em
 * tests/unit/onda5.test.ts.
 */

const ordem = publishedInOrder();
const ladoA = ordem.filter((c) => c.side === 'A');
const ladoB = ordem.filter((c) => c.side === 'B');
const ultimaDoA = ladoA.at(-1)!;
const primeiraDoB = ladoB[0]!;
const ultimaDoB = ladoB.at(-1)!;

const DESKTOP = { width: 1440, height: 900 };
const DEITADO = { width: 844, height: 390 };
const AVANCO = '#faixas-nav [data-faixa-link]';
const ROUTER_READY = () => !!history.state && 'index' in history.state;
const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`;
};
const TINTA = rgb('#18110F');
const PAPEL = rgb('#E9B3C2');

interface Troca {
  /** data-vt do <html> na página nova. */
  marca: string | null;
  /** "pseudo-elemento nome-da-animação fim-em-ms", de cada animação da troca. */
  animacoes: { pseudo: string; nome: string; fim: number }[];
}

/** Em cada troca de página, guarda as animações dos ::view-transition quando a transição começa. */
async function escutarTrocas(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __trocas: unknown[] };
    w.__trocas = [];
    document.addEventListener('astro:before-swap', (e) => {
      const vt = (e as unknown as { viewTransition?: ViewTransition }).viewTransition;
      if (!vt) return void w.__trocas.push({ marca: 'sem view transition', animacoes: [] });
      vt.ready
        .then(() =>
          w.__trocas.push({
            marca: document.documentElement.getAttribute('data-vt'),
            animacoes: document.getAnimations().flatMap((a) => {
              const pseudo = (a.effect as KeyframeEffect | null)?.pseudoElement ?? '';
              if (!pseudo.startsWith('::view-transition')) return [];
              const t = a.effect!.getComputedTiming();
              return [{ pseudo, nome: (a as CSSAnimation).animationName ?? '', fim: Number(t.endTime) }];
            }),
          }),
        )
        .catch(() => w.__trocas.push({ marca: 'transição pulada', animacoes: [] }));
    });
  });
}
const trocas = (page: Page) => page.evaluate(() => (window as unknown as { __trocas: Troca[] }).__trocas);
const esperarTrocas = (page: Page, n: number) => expect.poll(async () => (await trocas(page)).length).toBe(n);
const doRoot = (t: Troca) => t.animacoes.filter((a) => /-(old|new)\(root\)$/.test(a.pseudo)).map((a) => `${a.pseudo.replace('::view-transition-', '')} ${a.nome}`).sort();
const fim = (t: Troca) => Math.max(0, ...t.animacoes.map((a) => a.fim));

test.describe('MOV-03 · o disco só vira entre os lados', () => {
  test.use({ viewport: DESKTOP, reducedMotion: 'no-preference' });
  test.skip(ladoA.length < 2 || ladoB.length < 1, 'precisa de 2 faixas no Lado A e 1 no Lado B');

  test('cada faixa diz o lado no <html data-disco>; as outras páginas não dizem nada', async ({ page }) => {
    for (const c of ordem) {
      await page.goto(`/${c.slug}/`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('data-disco', c.side);
    }
    for (const rota of ['/', '/trabalhos/', '/sobre/', '/contato/', '/nao-existe/']) {
      await page.goto(rota, { waitUntil: 'domcontentloaded' });
      expect(await page.locator('html').getAttribute('data-disco'), rota).toBeNull();
    }
  });

  test('do Lado A para o Lado B a página gira, em até 400 ms; dentro do mesmo lado, a faixa desliza e não gira', async ({ page }) => {
    await escutarTrocas(page);
    await page.goto(`/${ladoA[0]!.slug}/`);
    await page.waitForFunction(ROUTER_READY);

    // A1 → A2: mesmo lado. Troca de faixa: desliza para a frente, sem giro.
    await page.locator(AVANCO).click();
    await expect(page).toHaveURL(new RegExp(`/${ladoA[1]!.slug}/$`));
    await esperarTrocas(page, 1);
    let t = (await trocas(page))[0]!;
    expect(t.marca).toBe('proxima');
    expect(doRoot(t)).toEqual(['new(root) faixa-entra', 'old(root) faixa-sai']);
    expect(fim(t)).toBeLessThanOrEqual(200);

    // A2 → A1 pelo histórico: desliza para o outro lado.
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`/${ladoA[0]!.slug}/$`));
    await esperarTrocas(page, 2);
    t = (await trocas(page))[1]!;
    expect(t.marca).toBe('anterior');
    expect(doRoot(t)).toEqual(['new(root) faixa-entra-volta', 'old(root) faixa-sai-volta']);

    // Última do A → primeira do B: o disco vira.
    await page.goto(`/${ultimaDoA.slug}/`);
    await page.waitForFunction(ROUTER_READY);
    await page.locator(AVANCO).click();
    await expect(page).toHaveURL(new RegExp(`/${primeiraDoB.slug}/$`));
    await esperarTrocas(page, 1);
    t = (await trocas(page))[0]!;
    expect(t.marca).toBe('virar');
    expect(doRoot(t)).toEqual(['new(root) disc-in', 'old(root) disc-out']);
    expect(fim(t)).toBeGreaterThan(200);
    expect(fim(t)).toBeLessThanOrEqual(400);
    // A página nova chegou inteira, do lado certo.
    await expect(page.locator('html')).toHaveAttribute('data-disco', 'B');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toBeVisible();
  });

  // Bloco 1 · o giro é só do A para o B. A volta é um passo atrás no disco: desliza como "anterior".
  test('do Lado B de volta para o A não gira: desliza para trás, pelo link e pelo botão de voltar do navegador', async ({ page }) => {
    await escutarTrocas(page);
    // Pelo link: na última faixa do disco, "Do começo" leva à A1.
    await page.goto(`/${ultimaDoB.slug}/`);
    await page.waitForFunction(ROUTER_READY);
    await page.locator(AVANCO).click();
    await expect(page).toHaveURL(new RegExp(`/${ladoA[0]!.slug}/$`));
    await esperarTrocas(page, 1);
    let t = (await trocas(page))[0]!;
    expect(t.marca).toBe('anterior');
    expect(doRoot(t)).toEqual(['new(root) faixa-entra-volta', 'old(root) faixa-sai-volta']);
    expect(t.animacoes.filter((a) => /disc-/.test(a.nome))).toEqual([]);
    expect(fim(t)).toBeLessThanOrEqual(200);

    // Pelo histórico: A → B gira; voltar desliza para trás, sem giro.
    await page.goto(`/${ultimaDoA.slug}/`);
    await page.waitForFunction(ROUTER_READY);
    await page.locator(AVANCO).click();
    await expect(page).toHaveURL(new RegExp(`/${primeiraDoB.slug}/$`));
    await esperarTrocas(page, 1);
    expect((await trocas(page))[0]!.marca).toBe('virar');
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`/${ultimaDoA.slug}/$`));
    await esperarTrocas(page, 2);
    t = (await trocas(page))[1]!;
    expect(t.marca).toBe('anterior');
    expect(doRoot(t)).toEqual(['new(root) faixa-entra-volta', 'old(root) faixa-sai-volta']);
    expect(t.animacoes.filter((a) => /disc-/.test(a.nome))).toEqual([]);
    expect(fim(t)).toBeLessThanOrEqual(200);
    await expect(page.locator('html')).toHaveAttribute('data-disco', 'A');
  });

  test('entrar em Todas as faixas, sair para uma faixa e andar pelo menu: nunca gira', async ({ page }) => {
    await escutarTrocas(page);
    await page.goto('/');
    await page.waitForFunction(ROUTER_READY);
    // Home → Todas as faixas.
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Trabalhos' }).click();
    await expect(page).toHaveURL(/\/trabalhos\/$/);
    await esperarTrocas(page, 1);
    // Todas as faixas → uma faixa do Lado B (a página de lista não tem lado: não é virada).
    await page.locator(`#faixas a[href="/${primeiraDoB.slug}/"]`).click();
    await expect(page).toHaveURL(new RegExp(`/${primeiraDoB.slug}/$`));
    await esperarTrocas(page, 2);
    // Da faixa de volta para a lista, pela barra.
    await page.getByRole('navigation', { name: 'Faixas' }).getByRole('link', { name: 'Todas as faixas', exact: true }).click();
    await expect(page).toHaveURL(/\/trabalhos\/#faixas$/);
    await esperarTrocas(page, 3);
    // E para o Sobre.
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Sobre' }).click();
    await expect(page).toHaveURL(/\/sobre\/$/);
    await esperarTrocas(page, 4);
    for (const [i, t] of (await trocas(page)).entries()) {
      expect(t.marca, `troca ${i + 1}`).toBeNull();
      expect(doRoot(t), `troca ${i + 1}`).toEqual(['new(root) troca-entra', 'old(root) troca-sai']);
      expect(t.animacoes.filter((a) => /disc-/.test(a.nome)), `troca ${i + 1}`).toEqual([]);
      expect(fim(t), `troca ${i + 1}`).toBeLessThanOrEqual(200);
    }
    // A marca do giro não fica presa de uma página para a outra.
    expect(await page.locator('html').getAttribute('data-vt')).toBeNull();
  });

  test('o cabeçalho e a barra de faixas ficam parados enquanto o disco vira', async ({ page }) => {
    await escutarTrocas(page);
    await page.goto(`/${ultimaDoA.slug}/`);
    await page.waitForFunction(ROUTER_READY);
    await page.locator(AVANCO).click();
    await expect(page).toHaveURL(new RegExp(`/${primeiraDoB.slug}/$`));
    await esperarTrocas(page, 1);
    const t = (await trocas(page))[0]!;
    expect(t.marca).toBe('virar');
    // Só o miolo da página (root) gira: nenhuma animação no cabeçalho nem na barra.
    expect(t.animacoes.filter((a) => /\((cabecalho|faixas)\)/.test(a.pseudo))).toEqual([]);
    expect(t.animacoes.map((a) => a.pseudo).sort()).toEqual(['::view-transition-new(root)', '::view-transition-old(root)']);
    // E os dois têm nome próprio na troca (senão girariam junto com a página).
    const nomes = await page.evaluate(() =>
      ['body > header', '#faixas-nav'].map((sel) => getComputedStyle(document.querySelector(sel)!).viewTransitionName),
    );
    expect(nomes).toEqual(['cabecalho', 'faixas']);
  });

  test('o nome do cabeçalho aparece uma vez só por página (nome repetido cancela a transição)', async ({ page }) => {
    for (const rota of allRoutes()) {
      await page.goto(rota, { waitUntil: 'domcontentloaded' });
      const nomes = await page.evaluate(() =>
        [...document.querySelectorAll('*')].map((el) => getComputedStyle(el).viewTransitionName).filter((n) => n && n !== 'none'),
      );
      expect(new Set(nomes).size, `${rota}: ${nomes.join(', ')}`).toBe(nomes.length);
      expect(nomes, rota).toContain('cabecalho');
    }
  });

  test('em tela baixa (celular deitado) a virada também acontece, com a barra dentro da página', async ({ page }) => {
    await page.setViewportSize(DEITADO);
    await escutarTrocas(page);
    await page.goto(`/${ultimaDoA.slug}/`);
    await page.waitForFunction(ROUTER_READY);
    await page.locator(AVANCO).click();
    await expect(page).toHaveURL(new RegExp(`/${primeiraDoB.slug}/$`));
    await esperarTrocas(page, 1);
    const t = (await trocas(page))[0]!;
    expect(t.marca).toBe('virar');
    expect(doRoot(t)).toEqual(['new(root) disc-in', 'old(root) disc-out']);
    expect(fim(t)).toBeLessThanOrEqual(400);
    await expect(page.locator('h1')).toBeVisible();
  });

  test('com "reduzir movimento", nem a virada de lado se anima', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await escutarTrocas(page);
    await page.goto(`/${ultimaDoA.slug}/`);
    await page.waitForFunction(ROUTER_READY);
    await page.locator(AVANCO).click();
    await expect(page).toHaveURL(new RegExp(`/${primeiraDoB.slug}/$`));
    await esperarTrocas(page, 1);
    const t = (await trocas(page))[0]!;
    expect(t.animacoes.filter((a) => a.fim > 0)).toEqual([]);
    await expect(page.locator('html')).toHaveAttribute('data-disco', 'B');
  });
});

test.describe('MOV-09 · o deslize "Tira da capa", só em Todas as faixas', () => {
  const PRIMEIRA = '[data-parede-capas] [data-case-card]';
  const parada = (el: Element) => getComputedStyle(el).transform;
  // Bloco 2: o card chega uma vez na rolagem (visto.ts, prensa.css). Antes de medir, a chegada acaba.
  const revelada = async (card: Locator) => {
    await expect(card).toHaveAttribute('data-revela', /^(sim|pronto)$/);
    await card.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  };

  test.describe('com mouse', () => {
    test.use({ viewport: DESKTOP, reducedMotion: 'no-preference' });

    test('no hover a capa desliza 16 px para fora da luva e o rótulo aparece; saindo, volta', async ({ page }) => {
      await page.goto('/trabalhos/');
      const card = page.locator(PRIMEIRA).first();
      await card.scrollIntoViewIfNeeded();
      await revelada(card);
      const capa = card.locator('.capa');
      const rotulo = card.locator('[data-tira-da-capa]');
      // Parada: capa no lugar, rótulo invisível (mas no HTML).
      await page.mouse.move(5, 5);
      await expect(rotulo).toHaveText(/^Abrir faixa\s→$/);
      await expect(rotulo).toHaveCSS('opacity', '0');
      expect(await capa.evaluate(parada)).toBe('none');
      const antes = (await capa.boundingBox())!;

      await capa.hover();
      await expect(capa).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 16, 0)');
      await expect(rotulo).toHaveCSS('opacity', '1');
      const depois = (await capa.boundingBox())!;
      expect(depois.x - antes.x).toBeCloseTo(16, 0);
      expect(depois.y).toBeCloseTo(antes.y, 0);
      // A luva ficou no lugar, atrás: é o contorno que aparece na borda esquerda.
      const luva = await card.locator('.luva').evaluate((el) => {
        const cs = getComputedStyle(el, '::before');
        const r = el.getBoundingClientRect();
        return { x: r.x, largura: r.width, borda: cs.borderLeftWidth, cor: cs.borderLeftColor, pos: cs.position };
      });
      expect(luva.x).toBeCloseTo(antes.x, 0);
      expect(luva.largura).toBeCloseTo(antes.width, 0);
      expect(luva).toMatchObject({ borda: '2px', cor: TINTA, pos: 'absolute' });

      // O deslize dura o token de interface (200 ms), só em transform.
      expect(await capa.evaluate((el) => [getComputedStyle(el).transitionProperty, getComputedStyle(el).transitionDuration])).toEqual(['transform', '0.2s']);

      await page.mouse.move(5, 5);
      await expect(capa).toHaveCSS('transform', 'none');
      await expect(rotulo).toHaveCSS('opacity', '0');
    });

    test('com o rótulo escondido, a categoria fica logo abaixo de toda capa, sempre à esquerda (sem buraco)', async ({ page }) => {
      for (const largura of [1440, 1024, 768]) {
        await page.setViewportSize({ width: largura, height: 900 });
        await page.goto('/trabalhos/');
        await page.evaluate(() => document.fonts.ready);
        await page.mouse.move(5, 5);
        const medidas = await page.locator(PRIMEIRA).evaluateAll((cards) =>
          cards.map((card) => {
            const capa = card.querySelector('.capa')!.getBoundingClientRect();
            const leitura = card.querySelector('[data-capa-leitura]')!.getBoundingClientRect();
            const rotulo = card.querySelector('[data-tira-da-capa]')!.getBoundingClientRect();
            return { vao: Math.round(leitura.top - capa.bottom), recuo: Math.round(leitura.left - capa.left), rotuloAbaixo: rotulo.top >= leitura.bottom - 1 };
          }),
        );
        expect(medidas.length, `${largura} px`).toBe(ordem.length);
        for (const m of medidas) expect(m, `${largura} px`).toEqual({ vao: medidas[0]!.vao, recuo: 0, rotuloAbaixo: true });
        expect(medidas[0]!.vao).toBeLessThanOrEqual(12);
      }
    });

    test('a luva nunca cobre texto: em cima da capa, quem responde ao ponteiro é a própria capa', async ({ page }) => {
      await page.goto('/trabalhos/');
      const cards = page.locator(PRIMEIRA);
      const n = await cards.count();
      expect(n).toBe(ordem.length);
      for (let i = 0; i < n; i++) {
        const card = cards.nth(i);
        await card.scrollIntoViewIfNeeded();
        await revelada(card);
        await card.locator('.capa').hover();
        await expect(card.locator('.capa')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 16, 0)');
        const coberto = await card.evaluate((el) => {
          const capa = el.querySelector('.capa')!;
          // Cada texto da capa: o ponto do meio dele pertence à capa (e não a algo por cima).
          return [...capa.querySelectorAll('.capa__nome a, .capa__linha, .capa__pe span')].flatMap((alvo) => {
            const r = alvo.getBoundingClientRect();
            if (!r.width) return [];
            const topo = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return topo && capa.contains(topo) ? [] : [alvo.className || alvo.tagName];
          });
        });
        expect(coberto, `capa ${i + 1}`).toEqual([]);
      }
    });

    test('com o teclado, o foco na capa faz o mesmo que o hover', async ({ page }) => {
      await page.goto('/trabalhos/');
      await page.mouse.move(5, 5);
      const card = page.locator(PRIMEIRA).first();
      // Chega no link da primeira capa da parede pelo Tab (foco de teclado, não de clique). Bloco 1:
      // entre a lista e a parede fica o índice por formato (NAV-09); o Tab parte do último link dele.
      const ultimoAntesDaParede = page.locator('[data-indice-formatos] a').last();
      await ultimoAntesDaParede.focus();
      await page.keyboard.press('Tab');
      await expect(card.locator('.capa__nome a')).toBeFocused();
      // O foco mostra o card na hora, sem esperar a chegada (prensa.css, [data-revela='nao']:focus-within).
      await expect(card).toHaveCSS('opacity', '1');
      await revelada(card);
      await expect(card.locator('.capa')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 16, 0)');
      await expect(card.locator('[data-tira-da-capa]')).toHaveCSS('opacity', '1');
      // A capa vizinha, sem foco, segue no lugar.
      expect(await page.locator(PRIMEIRA).nth(1).locator('.capa').evaluate(parada)).toBe('none');
    });

    test('a capa da última coluna desliza sem criar rolagem lateral', async ({ page }) => {
      // Abaixo de 48rem a capa não desliza (não há margem: tests/e2e/qa.spec.ts); aqui, onde desliza.
      for (const largura of [1440, 1024, 768]) {
        await page.setViewportSize({ width: largura, height: 900 });
        await page.goto('/trabalhos/');
        const cards = page.locator(PRIMEIRA);
        const n = await cards.count();
        // A capa mais à direita da parede.
        const caixas = await cards.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().right));
        const i = caixas.indexOf(Math.max(...caixas));
        expect(i).toBeLessThan(n);
        await cards.nth(i).scrollIntoViewIfNeeded();
        await revelada(cards.nth(i));
        await cards.nth(i).locator('.capa').hover();
        await expect(cards.nth(i).locator('.capa')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 16, 0)');
        const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(sobra, `${largura} px`).toBeLessThanOrEqual(0);
      }
    });

    test('na home nada desliza: não há luva nem "Abrir faixa"', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('.luva, [data-tira-da-capa]')).toHaveCount(0);
    });
  });

  test.describe('com "reduzir movimento"', () => {
    test.use({ viewport: DESKTOP, reducedMotion: 'reduce' });

    test('sem deslize; o rótulo fica parado e à vista', async ({ page }) => {
      await page.goto('/trabalhos/');
      const card = page.locator(PRIMEIRA).first();
      await card.scrollIntoViewIfNeeded();
      await expect(card.locator('[data-tira-da-capa]')).toHaveCSS('opacity', '1');
      await card.locator('.capa').hover();
      await page.waitForTimeout(300);
      expect(await card.locator('.capa').evaluate(parada)).toBe('none');
      await expect(card.locator('[data-tira-da-capa]')).toHaveCSS('opacity', '1');
      await expect(card.locator('[data-tira-da-capa]')).toBeVisible();
    });
  });

  test.describe('no toque', () => {
    test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });

    test('o rótulo fica sempre visível e a capa não desliza, nem depois de tocar', async ({ page }) => {
      await page.goto('/trabalhos/');
      const cards = page.locator(PRIMEIRA);
      for (let i = 0; i < (await cards.count()); i++) {
        await expect(cards.nth(i).locator('[data-tira-da-capa]'), `capa ${i + 1}`).toHaveCSS('opacity', '1');
      }
      const card = cards.first();
      await card.scrollIntoViewIfNeeded();
      await revelada(card);
      await expect(card.locator('[data-tira-da-capa]')).toBeVisible();
      expect(await card.locator('.capa').evaluate(parada)).toBe('none');
      // Toque longo o bastante para valer como hover em navegador de toque, sem navegar.
      const caixa = (await card.locator('.capa').boundingBox())!;
      await page.touchscreen.tap(caixa.x + caixa.width - 4, caixa.y + caixa.height + 30);
      expect(await card.locator('.capa').evaluate(parada)).toBe('none');
      await expect(page).toHaveURL(/\/trabalhos\/$/);
    });
  });
});

test.describe('MIC-03 · o botão principal encolhe ao apertar', () => {
  test.use({ viewport: DESKTOP });
  const ALVOS: [string, string][] = [
    ['/', '[data-capa-cta]'],
    ['/contato/', 'button[data-copiar-email]'],
  ];

  for (const [rota, seletor] of ALVOS) {
    test(`${rota} ${seletor}: apertado, encolhe para 0,97; solto, volta`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto(rota);
      const botao = page.locator(seletor);
      await expect(botao).toBeVisible();
      await expect(botao).toHaveAttribute('data-botao', '');
      const caixa = (await botao.boundingBox())!;
      await page.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
      expect(await botao.evaluate((el) => getComputedStyle(el).transform)).toBe('none');
      await page.mouse.down();
      await expect(botao).toHaveCSS('transform', 'matrix(0.97, 0, 0, 0.97, 0, 0)');
      // Resposta ao toque: o token micro (150 ms), só em transform.
      expect(await botao.evaluate((el) => [getComputedStyle(el).transitionProperty, getComputedStyle(el).transitionDuration])).toEqual(['transform', '0.15s']);
      // Solta fora do botão: não clica, e ele volta ao tamanho.
      await page.mouse.move(5, 5);
      await page.mouse.up();
      await expect(botao).toHaveCSS('transform', 'none');
      await expect(page).toHaveURL(new RegExp(`${rota}$`));
    });
  }

  test('com "reduzir movimento", o botão não encolhe', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const botao = page.locator('[data-capa-cta]');
    const caixa = (await botao.boundingBox())!;
    await page.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(250);
    expect(await botao.evaluate((el) => getComputedStyle(el).transform)).toBe('none');
    await page.mouse.move(5, 5);
    await page.mouse.up();
  });

  test('os links da barra de faixas não encolhem (a área de toque não muda no meio do gesto)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(`/${ordem[0]!.slug}/`);
    const link = page.locator(AVANCO);
    await expect(link).not.toHaveAttribute('data-botao', '');
    const caixa = (await link.boundingBox())!;
    await page.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(250);
    expect(await link.evaluate((el) => getComputedStyle(el).transform)).toBe('none');
    await page.mouse.move(5, 5);
    await page.mouse.up();
  });
});

test.describe('MIC-02 · seleção em tinta com letra rosa', () => {
  test('no papel, tinta com letra rosa; no Lado B (tinta), o inverso', async ({ page }) => {
    await page.goto('/');
    const cores = await page.evaluate(() => {
      const ler = (el: Element) => {
        const cs = getComputedStyle(el, '::selection');
        return [cs.backgroundColor, cs.color];
      };
      return {
        papel: ler(document.querySelector('[data-capa-apoio]')!),
        tinta: ler(document.querySelector('[data-muro="B"] .muro__nome')!),
      };
    });
    expect(cores.papel).toEqual([TINTA, PAPEL]);
    expect(cores.tinta).toEqual([PAPEL, TINTA]);
  });
});

// Exceção (briefing de 30/11): o letreiro do topo anda em loop, com botão de pausa (aria-pressed),
// pausa no hover e no foco, e parado com "reduzir movimento". Ele tem teste próprio abaixo.
// Em /, o gesto do momento é a abertura em três atos (EXP-03, Bloco 1): 6 animações de uma vez
// (as tarjas e a caneta), que terminam em 900 ms.
test.describe('AC-06 · nada se mexe sozinho além do gesto do momento e do letreiro', () => {
  test.use({ viewport: DESKTOP, reducedMotion: 'no-preference' });

  for (const rota of [...allRoutes(), '/nao-existe/']) {
    test(`${rota}: dois segundos depois da carga, nenhuma animação de relógio rodando`, async ({ page }) => {
      await page.goto(rota);
      const animacoes = () =>
        page.evaluate(() =>
          document
            .getAnimations()
            // As que seguem a rolagem (animation-timeline: view()) não contam: sem rolar, ficam paradas.
            .filter((a) => a.timeline instanceof DocumentTimeline)
            .filter((a) => (a as CSSAnimation).animationName !== 'letreiro-anda')
            .map((a) => {
              const t = a.effect!.getComputedTiming();
              return { nome: (a as CSSAnimation).animationName ?? 'transição', estado: a.playState, fim: Number(t.endTime), vezes: t.iterations };
            }),
        );
      // O que roda na carga é gesto de uma vez só e termina em até 1 s depois da espera.
      for (const a of await animacoes()) {
        expect(a.vezes, `${rota}: ${a.nome}`).toBe(1);
        // 500 ms de espera + 900 ms de gesto (a soma vem em ponto flutuante: folga de 1 ms). A
        // abertura da home cabe inteira nos 900 ms, contando as esperas dela.
        expect(a.fim, `${rota}: ${a.nome}`).toBeLessThanOrEqual(1401);
      }
      await page.waitForTimeout(2000);
      expect((await animacoes()).filter((a) => a.estado === 'running'), rota).toEqual([]);
    });
  }

  test('o título não sobe ao entrar: nenhum h1 com animação, em nenhuma rota (MOV-08 cortado)', async ({ page }) => {
    for (const rota of allRoutes()) {
      await page.goto(rota, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('[data-animate]'), rota).toHaveCount(0);
      expect(await page.locator('h1').evaluate((el) => getComputedStyle(el).animationName), rota).toBe('none');
      // Na home, a abertura (EXP-03) mexe nas tarjas, nunca nas linhas da chamada: cada uma
      // parada e inteira desde o primeiro quadro.
      if (rota === '/') {
        const linhas = await page.locator('h1 .bordao__linha').evaluateAll((els) =>
          els.map((el) => [getComputedStyle(el).animationName, getComputedStyle(el).opacity]),
        );
        expect(linhas).toEqual([
          ['none', '1'],
          ['none', '1'],
          ['none', '1'],
        ]);
      }
    }
  });
});

// ------------------------------------------------------------------------------------------------
// Letreiro do topo (briefing de 30/11)
// ------------------------------------------------------------------------------------------------
test.describe('muro de títulos na home', () => {
  const faixa = (page: Page) => page.locator('[data-muro]');
  const linha = (page: Page) => page.locator('[data-muro] .muro__linha');
  const noLugar = (page: Page, i: number) =>
    linha(page).nth(i).evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).isIdentity);
  const semSobra = async (page: Page) =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

  for (const largura of [768, 1024, 1440, 1920]) {
    test(`${largura} px: toda linha enche a coluna, numa linha só, sem corte`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      await page.evaluate(() => Promise.all([...document.fonts].filter((f) => f.family.includes('Muro')).map((f) => f.load())));
      const medidas = await linha(page).evaluateAll((els) =>
        els.map((el) => {
          const r = document.createRange();
          r.selectNodeContents(el);
          const coluna = el.parentElement!.clientWidth;
          return { texto: el.textContent, razao: r.getBoundingClientRect().width / coluna, quebra: new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size };
        }),
      );
      expect(medidas.length).toBeGreaterThan(ordem.length);
      for (const m of medidas) {
        expect(m.razao, m.texto!).toBeGreaterThan(0.95);
        expect(m.razao, m.texto!).toBeLessThanOrEqual(1.005);
        expect(m.quebra, m.texto!).toBe(1);
      }
      await semSobra(page);
    });
  }

  for (const largura of [320, 390]) {
    test(`${largura} px: a frase quebra sem cortar, a peça fica à vista com o selo, e nada passa da largura`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 844 });
      await page.goto('/');
      await expect(page.locator('[data-muro] [data-capa-foto]')).toHaveCount(ordem.length);
      for (const foto of await page.locator('[data-muro] [data-capa-foto]').all()) await expect(foto).toHaveCSS('visibility', 'visible');
      const cortadas = await linha(page).evaluateAll((els) => els.filter((el) => el.getBoundingClientRect().right > el.closest('[data-muro]')!.getBoundingClientRect().right + 1).length);
      expect(cortadas).toBe(0);
      await semSobra(page);
    });
  }

  test('a frase da parede é a do case, e o nome completo fica no único link da faixa', async ({ page }) => {
    await page.goto('/');
    const a1 = faixa(page).first();
    await expect(a1.locator('[data-muro-frase]')).toHaveText(/O design não termina\s+na porta do banheiro\./);
    await expect(a1.getByRole('link')).toHaveCount(1);
    await expect(a1.getByRole('link')).toHaveAccessibleName(/^A1 · The Seat Issue · Grupo Tigre · Projeto de curso, não veiculado · \d minutos? de leitura$/);
    await expect(faixa(page).nth(2).getByRole('link')).toHaveAccessibleName(/^A3 · TransPlanet · .+ · Ouro · \d minutos? de leitura$/);
    expect(await faixa(page).evaluateAll((els) => els.map((e) => e.querySelector('a')!.getAttribute('href')))).toEqual(ordem.map((c) => `/${c.slug}/`));
    expect(await page.locator('[data-muro] [data-adesivo]').allTextContents()).toEqual(['Ouro', 'Bronze', 'Shortlist']);
    // A faixa inteira é o link: clicar na frase abre o case.
    await a1.locator('.muro__linha').first().click({ force: true }); // o link cobre a frase de propósito
    await expect(page).toHaveURL(new RegExp(`/${ordem[0]!.slug}/$`));
  });

  test('no mouse a peça aparece no hover e no foco; Esc esconde, e ela volta na faixa seguinte', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto('/');
    const peca = (i: number) => faixa(page).nth(i).locator('[data-capa-foto]');
    await expect(peca(1)).toHaveCSS('visibility', 'hidden');
    await faixa(page).nth(1).hover();
    await expect(peca(1)).toHaveCSS('visibility', 'visible');
    await page.keyboard.press('Escape');
    await expect(peca(1)).toHaveCSS('visibility', 'hidden');
    await faixa(page).nth(2).hover();
    await expect(peca(2)).toHaveCSS('visibility', 'visible');
    await page.mouse.move(2, 2);
    await faixa(page).nth(4).getByRole('link').focus();
    await expect(peca(4)).toHaveCSS('visibility', 'visible');
  });

  test('a peça do hover nunca cobre o rótulo da faixa', async ({ page }) => {
    for (const largura of [1024, 1440]) {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto('/');
      const n = await faixa(page).count();
      for (let i = 0; i < n; i++) {
        await faixa(page).nth(i).hover();
        const cruza = await faixa(page).nth(i).evaluate((el) => {
          const a = el.querySelector('.muro__foto')!.getBoundingClientRect();
          const b = el.querySelector('.muro__ficha')!.getBoundingClientRect();
          return a.bottom > b.top + 1 && a.top < b.bottom;
        });
        expect(cruza, `${largura} px, faixa ${i}`).toBe(false);
          const seloCabe = await faixa(page).nth(i).evaluate((el) => {
            const s = el.querySelector('.muro__foto [data-badge]')?.getBoundingClientRect();
            const f = el.querySelector('.muro__foto')!.getBoundingClientRect();
            return !s || (s.right <= f.right && s.bottom <= f.bottom);
          });
          expect(seloCabe, `selo, ${largura} px, faixa ${i}`).toBe(true);
      }
    }
  });

  test('no toque, em tela larga, a peça fica sempre à vista', async ({ browser }) => {
    const contexto = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true });
    const page = await contexto.newPage();
    await page.goto('/');
    for (const foto of await page.locator('[data-muro] [data-capa-foto]').all()) await expect(foto).toHaveCSS('visibility', 'visible');
    await contexto.close();
  });

  test.describe('com movimento', () => {
    test.use({ viewport: DESKTOP, reducedMotion: 'no-preference' });

    test('fora da tela a linha espera deslocada; depois de entrar, fica no lugar, sempre opaca', async ({ page }) => {
      await page.goto('/');
      const n = await linha(page).count();
      expect(await noLugar(page, n - 1)).toBe(false);
      await expect(linha(page).nth(n - 1)).toHaveCSS('opacity', '1');
      for (let i = 0; i < n; i++) {
        await linha(page).nth(i).evaluate((el) => {
          const r = el.closest('[data-muro]')!.getBoundingClientRect();
          scrollTo({ top: scrollY + r.top - 40, behavior: 'instant' });
        });
        await expect.poll(() => noLugar(page, i)).toBe(true);
      }
      await semSobra(page);
    });

    test('a parede de Todas as faixas ganha só a revelação, uma vez por capa', async ({ page }) => {
      // Bloco 2: a entrada das frases do muro não vale na parede; a revelação da Prensa, sim, uma vez.
      await page.goto('/trabalhos/');
      const card = page.locator('[data-parede-capas] [data-case-card]').last();
      await expect(card).toHaveAttribute('data-revela', 'nao');
      expect(await card.evaluate((el) => [getComputedStyle(el).opacity, el.getAnimations().length])).toEqual(['0', 0]);

      await card.scrollIntoViewIfNeeded();
      // Espera a marca quadro a quadro: a chegada (300 ms) não pode acabar antes da leitura.
      await card.evaluate((el: HTMLElement) => new Promise<void>((pronto) => {
        const olhar = () => (el.dataset.revela === 'sim' ? pronto() : requestAnimationFrame(olhar));
        olhar();
      }));
      const chegada = await card.evaluate((el) =>
        el.getAnimations().map((a) => {
          const t = a.effect!.getComputedTiming();
          return { nome: (a as CSSAnimation).animationName, vezes: t.iterations, fill: t.fill, fim: Number(t.endTime) };
        }),
      );
      expect(chegada).toHaveLength(1);
      expect(chegada[0]).toMatchObject({ nome: 'prensa-chega', vezes: 1, fill: 'backwards' });
      expect(chegada[0]!.fim).toBeLessThanOrEqual(301);

      await page.waitForTimeout(400);
      expect(await card.evaluate((el) => [getComputedStyle(el).opacity, getComputedStyle(el).transform, el.getAnimations().length])).toEqual(['1', 'none', 0]);

      // De volta ao topo e de novo ao card: continua 'sim', sem animação nova, sem linha do tempo de rolagem.
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await card.scrollIntoViewIfNeeded();
      await page.waitForTimeout(100);
      await expect(card).toHaveAttribute('data-revela', 'sim');
      expect(await card.evaluate((el) => [el.getAnimations().length, getComputedStyle(el).getPropertyValue('animation-timeline')])).toEqual([0, 'auto']);
    });
  });

  test.describe('com "reduzir movimento"', () => {
    test.use({ viewport: DESKTOP, reducedMotion: 'reduce' });

    test('tudo no lugar, sem animação', async ({ page }) => {
      await page.goto('/');
      for (const l of await linha(page).all()) {
        expect(await l.evaluate((el) => [getComputedStyle(el).animationName, getComputedStyle(el).transform])).toEqual(['none', 'none']);
      }
    });
  });
});

test.describe('traço à mão nos links e no botão da capa', () => {
  const escala = (page: Page, seletor: string) =>
    page.locator(seletor).first().evaluate((el) => new DOMMatrix(getComputedStyle(el.querySelector('.traco-mao')!, '::after').transform).a);
  const ALVOS: [string, string][] = [
    ['/', '[data-capa-cta]'],
    ['/', 'header nav a[href="/sobre/"]'],
    ['/', '#site-nav a'],
    ['/contato/', '[data-contato-redes] a'],
  ];

  for (const [rota, seletor] of ALVOS) {
    test(`${rota} ${seletor}: desenha no hover, apaga ao sair e desenha no foco do teclado`, async ({ page }) => {
      await page.setViewportSize(DESKTOP);
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto(rota);
      const link = page.locator(seletor).first();
      await link.scrollIntoViewIfNeeded();
      expect(await escala(page, seletor)).toBe(0);
      await link.hover();
      await expect.poll(() => escala(page, seletor)).toBe(1);
      await page.mouse.move(2, 2);
      await expect.poll(() => escala(page, seletor)).toBe(0);
      // Foco de teclado de verdade: o Tab a partir do elemento anterior.
      await link.focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      await expect(link).toBeFocused();
      await expect.poll(() => escala(page, seletor)).toBe(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    });
  }

  test('a página atual fica só com o sublinhado dela', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto('/sobre/');
    const seletor = 'nav[aria-label="Principal"] a[aria-current]';
    await page.locator(seletor).hover();
    await page.waitForTimeout(300);
    expect(await escala(page, seletor)).toBe(0);
  });

  test('com "reduzir movimento": o traço aparece de uma vez, sem transição', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const seletor = '[data-capa-cta]';
    await page.locator(seletor).hover();
    expect(await escala(page, seletor)).toBe(1);
  });
});

test.describe('letreiro do topo', () => {
  test.use({ viewport: DESKTOP, reducedMotion: 'no-preference' });

  test('anda, e o botão real pausa e retoma (aria-pressed, 44 px, foco visível)', async ({ page }) => {
    await page.goto('/');
    const caixa = page.locator('[data-letreiro]');
    await expect(caixa).toHaveAttribute('data-letreiro-pronto', '');
    const botao = caixa.getByRole('button', { name: 'Pausar letreiro' });
    await expect(botao).toHaveAttribute('aria-pressed', 'false');
    const r = (await botao.boundingBox())!;
    expect(r.width).toBeGreaterThanOrEqual(44);
    expect(r.height).toBeGreaterThanOrEqual(44);
    const estado = () => caixa.locator('.letreiro__trilho').evaluate((el) => el.getAnimations()[0]?.playState);
    await page.mouse.move(5, 600);
    expect(await estado()).toBe('running');
    await botao.click();
    await expect(botao).toHaveAttribute('aria-pressed', 'true');
    await page.mouse.move(5, 600);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    expect(await estado()).toBe('paused');
    // A pausa vale para a sessão: na página seguinte o letreiro chega parado.
    await page.goto('/sobre/');
    await expect(page.locator('[data-letreiro-botao]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-letreiro-botao]').click();
    await expect(page.locator('[data-letreiro-botao]')).toHaveAttribute('aria-pressed', 'false');
    // Foco visível no botão.
    await page.locator('[data-letreiro-botao]').focus();
    const anel = await page.locator('[data-letreiro-botao]').evaluate((el) => getComputedStyle(el).outlineWidth);
    expect(parseFloat(anel)).toBeGreaterThanOrEqual(2);
  });

  test('pausa no hover e com o foco dentro', async ({ page }) => {
    await page.goto('/');
    const caixa = page.locator('[data-letreiro]');
    await expect(caixa).toHaveAttribute('data-letreiro-pronto', '');
    const estado = () => caixa.locator('.letreiro__trilho').evaluate((el) => el.getAnimations()[0]?.playState);
    await caixa.locator('.letreiro__janela').hover();
    expect(await estado()).toBe('paused');
    await page.mouse.move(5, 600);
    await caixa.locator('[data-letreiro-botao]').focus();
    expect(await estado()).toBe('paused');
  });

  test('a cópia do loop é aria-hidden e sem nada focável; nada essencial mora no letreiro', async ({ page }) => {
    await page.goto('/');
    const copia = page.locator('[data-letreiro] .letreiro__copia');
    await expect(copia).toHaveAttribute('aria-hidden', 'true');
    await expect(copia.locator('a, button, input, [tabindex]')).toHaveCount(0);
    await expect(page.locator('[data-letreiro] a')).toHaveCount(0);
  });

  test('com "reduzir movimento": parado, legível, sem botão e sem cópia', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const caixa = page.locator('[data-letreiro]');
    await expect(caixa.locator('.letreiro__trilho')).toHaveCSS('animation-name', 'none');
    await expect(caixa.locator('[data-letreiro-botao]')).toBeHidden();
    await expect(caixa.locator('.letreiro__copia')).toBeHidden();
    await expect(caixa.locator('.letreiro__lista').first()).toBeInViewport({ ratio: 1 });
  });

  test('não entra nas páginas de case: a primeira tela é da peça', async ({ page }) => {
    await page.goto('/the-seat-issue/');
    await expect(page.locator('[data-letreiro]')).toHaveCount(0);
  });
});
