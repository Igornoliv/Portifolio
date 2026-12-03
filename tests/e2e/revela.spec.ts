import { expect, test, type Locator, type Page } from '@playwright/test';
import { publishedInOrder } from './routes';

/**
 * EXP-05 · Prensa (Bloco 2, passo 2), no navegador: a revelação das capas na rolagem. O mesmo
 * observador do "já visto" (scripts/visto.ts) marca data-revela: "" (do servidor, à vista), "nao"
 * (fora da tela na carga), "sim" (entrou e chega uma vez, 300 ms) e "pronto" (já estava na tela, ou
 * entrou com o foco dentro). Nunca volta para "nao". Sem JS e com "reduzir movimento", tudo à vista.
 * A leitura do código está em tests/unit/prensa.test.ts; a caneta, em tests/e2e/traco.spec.ts.
 */

const ordem = publishedInOrder();
const PAREDE = '[data-parede-capas] [data-case-card]';
const PECA_DO_MURO = '[data-muro] [data-capa-foto]';

/** Espera a marca quadro a quadro: a chegada (300 ms) não pode acabar antes da leitura. */
const esperarMarca = (alvo: Locator, valor: string) =>
  alvo.evaluate(
    (el: HTMLElement, v) =>
      new Promise<void>((pronto) => {
        const olhar = () => (el.dataset.revela === v ? pronto() : requestAnimationFrame(olhar));
        olhar();
      }),
    valor,
  );
const animacoes = (alvo: Locator) =>
  alvo.evaluate((el) =>
    el.getAnimations().map((a) => ({ nome: (a as CSSAnimation).animationName, vezes: a.effect!.getComputedTiming().iterations })),
  );
const acabar = (alvo: Locator) => alvo.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
const estilo = (alvo: Locator) => alvo.evaluate((el) => ({ opacidade: getComputedStyle(el).opacity, transform: getComputedStyle(el).transform }));
const aoTopo = (page: Page) => page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));

test.describe('com movimento', () => {
  test.use({ reducedMotion: 'no-preference' });

  test.describe('muro no toque', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

    test('a peça da A1 espera escondida, chega uma vez ao entrar e não chega de novo', async ({ page }) => {
      await page.goto('/');
      const peca = page.locator(PECA_DO_MURO).first();
      await expect(peca).toHaveAttribute('data-revela', 'nao');
      expect((await estilo(peca)).opacidade).toBe('0');

      await peca.scrollIntoViewIfNeeded();
      await esperarMarca(peca, 'sim');
      expect(await animacoes(peca)).toEqual([{ nome: 'prensa-chega', vezes: 1 }]);
      await acabar(peca);
      expect(await estilo(peca)).toEqual({ opacidade: '1', transform: 'none' });

      await aoTopo(page);
      await page.waitForTimeout(100);
      await peca.scrollIntoViewIfNeeded();
      await page.waitForTimeout(100);
      await expect(peca).toHaveAttribute('data-revela', 'sim');
      expect(await animacoes(peca)).toEqual([]);
    });
  });

  test.describe('muro no tablet com toque', () => {
    test.use({ viewport: { width: 820, height: 1180 }, hasTouch: true });

    // Revisão de movimento do Bloco 2: no muro o link fica na ficha, irmã da peça. O foco numa faixa
    // ainda não rolada deixa a peça pronta na hora; rolar depois não liga a entrada junto com a placa.
    test('o foco numa faixa ainda não rolada deixa a peça pronta; rolar depois não liga a entrada', async ({ page }) => {
      await page.goto('/');
      const faixa = page.locator('[data-muro]').last();
      const peca = faixa.locator('[data-capa-foto]');
      await expect(peca).toHaveAttribute('data-revela', 'nao');
      await faixa.locator('.muro__nome a').evaluate((a: HTMLElement) => a.focus({ preventScroll: true }));
      await expect(peca).toHaveAttribute('data-revela', 'pronto');
      await peca.scrollIntoViewIfNeeded();
      await page.waitForTimeout(100);
      await expect(peca).toHaveAttribute('data-revela', 'pronto');
      expect(await animacoes(peca)).toEqual([]);
      expect((await estilo(peca)).opacidade).toBe('1');
    });
  });

  test.describe('capa alta', () => {
    // Revisão de acessibilidade do Bloco 2: com zoom alto e fonte grande, um card mais alto que 3
    // telas nunca chegaria aos 25% à vista (a raiz perde 12% embaixo). Fica pronto na carga.
    test.use({ viewport: { width: 320, height: 140 } });

    test('um card de Todas as faixas mais alto que 3 telas não se esconde', async ({ page }) => {
      await page.goto('/trabalhos/');
      const altos = await page.locator(PAREDE).evaluateAll((els) =>
        els.filter((el) => el.getBoundingClientRect().height > innerHeight * 3).map((el) => el.getAttribute('data-revela')),
      );
      expect(altos.length).toBeGreaterThan(0);
      for (const r of altos) expect(r).toBe('pronto');
    });
  });

  test.describe('muro com mouse', () => {
    test.use({ viewport: { width: 1440, height: 900 } });

    test('o hover numa faixa ainda não rolada mostra a peça inteira, sem a entrada', async ({ page }) => {
      await page.goto('/');
      const faixa = page.locator('[data-muro]').last();
      const peca = faixa.locator('[data-capa-foto]');
      await expect(peca).toHaveAttribute('data-revela', 'nao');
      await faixa.hover();
      await expect(peca).toHaveCSS('visibility', 'visible');
      expect(await estilo(peca)).toEqual({ opacidade: '1', transform: 'none' });
      expect(await animacoes(peca)).toEqual([]);
    });
  });

  test.describe('Todas as faixas', () => {
    test.use({ viewport: { width: 1440, height: 900 } });

    test('chegando por #capas, as capas na tela ficam prontas, sem a entrada', async ({ page }) => {
      await page.goto('/trabalhos/#capas');
      const cards = page.locator(PAREDE);
      await expect(cards.first()).toHaveAttribute('data-revela', 'pronto');
      const naTela = await cards.evaluateAll((els) =>
        els.filter((el) => {
          const r = el.getBoundingClientRect();
          return r.bottom > 0 && r.top < innerHeight;
        }).map((el) => ({ revela: el.getAttribute('data-revela'), animacoes: el.getAnimations().length })),
      );
      expect(naTela.length).toBeGreaterThan(0);
      for (const c of naTela) expect(c).toEqual({ revela: 'pronto', animacoes: 0 });
    });

    test('pelo Tab, o card escondido aparece na hora e fica pronto, sem a entrada', async ({ page }) => {
      await page.goto('/trabalhos/');
      await page.mouse.move(5, 5);
      const card = page.locator(PAREDE).first();
      await expect(card).toHaveAttribute('data-revela', 'nao');
      await page.locator('[data-indice-formatos] a').last().focus();
      await page.keyboard.press('Tab');
      await expect(card.locator('.capa__nome a')).toBeFocused();
      expect((await estilo(card)).opacidade).toBe('1');
      await expect(card).toHaveAttribute('data-revela', 'pronto');
      expect(await animacoes(card)).toEqual([]);
      expect((await estilo(card)).opacidade).toBe('1');
    });

    test('o foco não repete a entrada: passar o Tab por três cards não faz nenhum piscar', async ({ page }) => {
      await page.goto('/trabalhos/');
      await page.mouse.move(5, 5);
      const cards = page.locator(PAREDE);
      await page.locator('[data-indice-formatos] a').last().focus();
      let anterior: Locator | null = null;
      for (let i = 0; i < 3; i++) {
        // Toda chegada já começada termina antes do próximo Tab: o que se mede é o efeito do foco.
        // (Só as chegadas: o letreiro do topo anda sem fim.)
        await page.evaluate(() =>
          Promise.all(document.getAnimations().filter((a) => (a as CSSAnimation).animationName === 'prensa-chega').map((a) => a.finished)),
        );
        const terminados = await cards.evaluateAll((els) => els.map((el, j) => (/^(sim|pronto)$/.test(el.getAttribute('data-revela') ?? '') ? j : -1)).filter((j) => j >= 0));
        await page.keyboard.press('Tab');
        await expect(cards.nth(i).locator('.capa__nome a')).toBeFocused();
        for (let leitura = 0; leitura < 5; leitura++) {
          if (anterior) {
            expect(await animacoes(anterior), `card ${i}, leitura ${leitura}`).toEqual([]);
            expect((await estilo(anterior)).opacidade, `card ${i}, leitura ${leitura}`).toBe('1');
          }
          const voltaram = await cards.evaluateAll(
            (els, js) => js.filter((j) => els[j]!.getAnimations().some((a) => (a as CSSAnimation).animationName === 'prensa-chega')),
            terminados,
          );
          expect(voltaram, `Tab ${i + 1}, leitura ${leitura}`).toEqual([]);
          await page.waitForTimeout(30);
        }
        anterior = cards.nth(i);
      }
    });
  });
});

test.describe('sem JS', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });

  for (const rota of ['/', '/trabalhos/']) {
    test(`${rota}: nada marcado, toda capa e toda peça à vista`, async ({ page }) => {
      await page.goto(rota);
      const estados = await page.locator('[data-revela]').evaluateAll((els) =>
        els.map((el) => ({ revela: el.getAttribute('data-revela'), opacidade: getComputedStyle(el).opacity })),
      );
      expect(estados.length).toBe(ordem.length);
      for (const e of estados) expect(e).toEqual({ revela: '', opacidade: '1' });
    });
  }
});

test.describe('com "reduzir movimento"', () => {
  test.use({ reducedMotion: 'reduce', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  for (const rota of ['/', '/trabalhos/']) {
    test(`${rota}: nada marcado e nenhuma animação depois de rolar a página inteira`, async ({ page }) => {
      await page.goto(rota);
      const altura = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y <= altura; y += 600) {
        await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
        await page.waitForTimeout(30);
      }
      expect(await page.locator('[data-revela]:not([data-revela=""])').count()).toBe(0);
      expect(await page.evaluate(() => document.getAnimations().map((a) => (a as CSSAnimation).animationName ?? a.constructor.name))).toEqual([]);
      for (const o of await page.locator('[data-revela]').evaluateAll((els) => els.map((el) => getComputedStyle(el).opacity))) expect(o).toBe('1');
    });
  }
});
