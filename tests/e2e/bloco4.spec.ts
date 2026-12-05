import { readdirSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { publishedInOrder } from './routes';

/**
 * Bloco 4 da experiência, no navegador: as bônus em fichas de encarte, sempre abertas, com o selo
 * do estado (o fim do crédito) em cima do fio da ficha; a caneta que risca os takes e o 404.
 */

// O crédito de cada bônus lido do YAML, na ordem do campo `order`: o teste confere o que foi ao ar
// contra o conteúdo, sem passar pelo código que separa o selo.
const bonusDoYaml = readdirSync('src/content/bonus')
  .filter((f) => f.endsWith('.yaml'))
  .map((f) => {
    const y = readFileSync(`src/content/bonus/${f}`, 'utf8');
    return { credits: /^credits: "(.*)"$/m.exec(y)![1]!, order: Number(/^order: (\d+)$/m.exec(y)![1]) };
  })
  .sort((a, b) => a.order - b.order);

const TINTA = 'rgb(24, 17, 15)';

async function fichas(page: Page) {
  return page.locator('[data-bonus-faixa]').evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      const selo = el.querySelector<HTMLElement>('[data-bonus-selo]');
      const s = selo?.getBoundingClientRect();
      return {
        selo: selo?.textContent ?? null,
        credito: el.querySelector('[data-bonus-credito]')?.textContent ?? null,
        borda: getComputedStyle(el).borderTopWidth,
        top: r.top + scrollY,
        seloTop: s ? s.top + scrollY : NaN,
        seloBottom: s ? s.bottom + scrollY : NaN,
      };
    }),
  );
}

test.describe('Bloco 4 · bônus em fichas de encarte', () => {
  test('1 · selo e crédito somam o crédito do YAML, moldura de 2 px, sem rolagem lateral, em 1440, 820, 390 e 320', async ({ page }) => {
    for (const [w, h] of [[1440, 900], [820, 1180], [390, 844], [320, 640]] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/trabalhos/');
      const fs = await fichas(page);
      expect(fs.length, `${w}`).toBe(bonusDoYaml.length);
      fs.forEach((f, i) => {
        const yaml = bonusDoYaml[i]!.credits;
        expect(f.selo, `${w} bônus ${i + 1}`).toBeTruthy();
        expect(yaml.endsWith(f.selo!), `${w} bônus ${i + 1}`).toBe(true);
        expect(yaml.startsWith(f.credito!), `${w} bônus ${i + 1}`).toBe(true);
        expect(`${f.credito} · ${f.selo}`, `${w} bônus ${i + 1}`).toBe(yaml);
        expect(f.borda, `${w} bônus ${i + 1}`).toBe('2px');
      });
      const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(sobra, `${w}`).toBeLessThanOrEqual(0);
    }
  });

  test('2 · o selo fica em cima do fio da ficha e longe do fio do h2', async ({ page }) => {
    for (const [w, h] of [[1440, 900], [390, 844]] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/trabalhos/');
      const fs = await fichas(page);
      for (const [i, f] of fs.entries()) {
        expect(f.seloTop, `${w} bônus ${i + 1}`).toBeLessThan(f.top);
        expect(f.top, `${w} bônus ${i + 1}`).toBeLessThan(f.seloBottom);
      }
      const h2Fundo = await page.locator('#faixas-bonus').evaluate((el) => el.getBoundingClientRect().bottom + scrollY);
      expect(fs[0]!.seloTop - h2Fundo, `${w}`).toBeGreaterThanOrEqual(8);
    }
  });

  test('3 · cores forçadas: o selo mantém o contorno', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto('/trabalhos/');
    const selos = await page.locator('[data-bonus-selo]').evaluateAll((els) =>
      els.map((el) => ({ estilo: getComputedStyle(el).borderTopStyle, cor: getComputedStyle(el).borderTopColor })),
    );
    expect(selos.length).toBeGreaterThan(0);
    for (const s of selos) {
      expect(s.estilo).toBe('solid');
      expect(s.cor).not.toBe('rgba(0, 0, 0, 0)');
    }
  });

  test('4 · impressão: selo em contorno de tinta, fundo branco imprimido (tampa o fio sem gastar tinta)', async ({ page }) => {
    await page.emulateMedia({ media: 'print' });
    await page.goto('/trabalhos/');
    const { selos } = await page.evaluate(() => ({
      selos: [...document.querySelectorAll('[data-bonus-selo]')].map((el) => {
        const c = getComputedStyle(el);
        return {
          cor: c.color,
          borda: c.borderTopColor,
          fundo: c.backgroundColor,
          ajuste: c.getPropertyValue('print-color-adjust') || c.getPropertyValue('-webkit-print-color-adjust'),
        };
      }),
    }));
    expect(selos.length).toBeGreaterThan(0);
    for (const s of selos) {
      expect(s.cor).toBe(TINTA);
      expect(s.borda).toBe(TINTA);
      expect(s.fundo).toBe('rgb(255, 255, 255)');
      expect(s.ajuste).toBe('exact');
    }
  });
});

test.describe('Bloco 4 · a caneta risca os takes e o 404', () => {
  test('5 · com movimento, 1440: a caneta é filha do <del>, desenha uma vez ao entrar e não volta', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/the-seat-issue/');
    const canetas = page.locator('.take .caneta');
    await expect.poll(() => canetas.count()).toBeGreaterThan(0);
    // O visto.ts observa o pai da caneta: ela tem que ser filha direta do <del>.
    expect(await canetas.evaluateAll((els) => els.every((el) => el.parentElement!.matches('del.take__texto')))).toBe(true);
    // Na carga os takes estão longe da dobra: todos esperam escondidos.
    await expect.poll(() => canetas.evaluateAll((els) => els.map((el) => el.getAttribute('data-visto')))).toEqual(
      Array(await canetas.count()).fill('nao'),
    );

    const primeira = canetas.first();
    await page.locator('del.take__texto').first().scrollIntoViewIfNeeded();
    await expect(primeira).toHaveAttribute('data-visto', 'sim');
    const anim = await primeira.evaluate((el) =>
      [el, el.querySelector('.caneta__tinta')!].flatMap((alvo) =>
        alvo.getAnimations().map((a) => ({ nome: (a as CSSAnimation).animationName, fim: Number(a.effect!.getComputedTiming().endTime) })),
      ),
    );
    expect(anim.map((a) => a.nome)).toEqual(['caneta-janela', 'caneta-tinta']);
    for (const a of anim) expect(a.fim).toBeLessThanOrEqual(601);
    await page.waitForTimeout(Math.max(...anim.map((a) => a.fim)) + 150);
    // Terminado o gesto (fill both), janela e tinta ficam na identidade: "none" ou a matriz 1, 0, 0, 1, 0, 0.
    const fim = await primeira.evaluate((el) => [getComputedStyle(el).transform, getComputedStyle(el.querySelector('.caneta__tinta')!).transform]);
    for (const t of fim) expect(['none', 'matrix(1, 0, 0, 1, 0, 0)']).toContain(t);

    // Sobe e volta: continua "sim", sem animação nova.
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(200);
    await page.locator('del.take__texto').first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    await expect(primeira).toHaveAttribute('data-visto', 'sim');
    expect(
      await primeira.evaluate((el) =>
        [el, el.querySelector('.caneta__tinta')!].flatMap((a) => a.getAnimations()).filter((a) => a.playState === 'running').length,
      ),
    ).toBe(0);
  });

  test('6 · takes já na tela ao chegar pela âncora: prontos, sem gesto', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/the-seat-issue/#takes');
    const canetas = page.locator('.take .caneta');
    await expect.poll(() => canetas.evaluateAll((els) => els.some((el) => el.hasAttribute('data-visto')))).toBe(true);
    const inteiros = await canetas.evaluateAll((els) =>
      els
        .filter((el) => {
          const r = el.parentElement!.getBoundingClientRect();
          return r.top >= 0 && r.bottom <= innerHeight;
        })
        .map((el) => ({
          visto: el.getAttribute('data-visto'),
          animacoes: [el, el.querySelector('.caneta__tinta')!].flatMap((a) => a.getAnimations()).length,
        })),
    );
    expect(inteiros.length).toBeGreaterThan(0);
    for (const c of inteiros) expect(c).toEqual({ visto: 'pronto', animacoes: 0 });
  });

  for (const modo of ['cores forçadas', 'impressão'] as const) {
    test(`7 · ${modo}: a caneta some e o <del> volta ao line-through, nos takes e no 404`, async ({ page }) => {
      await page.emulateMedia(modo === 'impressão' ? { media: 'print' } : { forcedColors: 'active' });
      for (const [url, del] of [
        ['/the-seat-issue/', 'del.take__texto'],
        ['/um-take-qualquer/', '[data-take-perdido] del'],
      ] as const) {
        await page.goto(url);
        if (url.startsWith('/um')) await expect(page.locator('[data-take-perdido]')).not.toHaveAttribute('hidden', '');
        const r = await page.locator(del).evaluateAll((els) =>
          els.map((el) => ({
            caneta: getComputedStyle(el.querySelector(':scope > .caneta')!).display,
            linha: getComputedStyle(el).textDecorationLine,
          })),
        );
        expect(r.length, url).toBeGreaterThan(0);
        for (const x of r) {
          expect(x.caneta, url).toBe('none');
          expect(x.linha, url).toContain('line-through');
        }
      }
    });
  }
});

test.describe('Bloco 4 · créditos da faixa no formato de créditos de TV', () => {
  const cases = publishedInOrder();
  for (const [w, h] of [
    [1440, 900],
    [820, 1180],
    [390, 844],
    [320, 700],
  ] as const) {
    test(`8 · ${w} px: função à direita, nome à esquerda, o eixo igual em todas as linhas, nenhum nome destacado`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width: w, height: h });
      expect(cases.length).toBe(12);
      for (const c of cases) {
        await page.goto(`/${c.slug}/`);
        const r = await page.locator('.creditos').evaluate((sec) => {
          const linhas = [...sec.querySelectorAll<HTMLElement>('dl > div')].map((div) => {
            const dt = div.querySelector<HTMLElement>('dt')!;
            const dd = div.querySelector<HTMLElement>('dd')!;
            const a = dt.getBoundingClientRect();
            const b = dd.getBoundingClientRect();
            const s = getComputedStyle(dd);
            return {
              dtRight: a.right,
              ddLeft: b.left,
              alinha: getComputedStyle(dt).textAlign,
              cabe: dt.scrollWidth <= dt.clientWidth,
              estilo: [s.fontWeight, s.color, s.fontStyle, s.textDecorationLine, s.backgroundColor].join('|'),
              estranhos: dd.querySelectorAll(':not(a, .sr-only)').length,
              // Espaço comum antes do "·" deixaria uma linha começar com "·".
              pontoSolto: (dd.textContent ?? '').includes(' ·'),
            };
          });
          return {
            linhas,
            canetas: sec.querySelectorAll('.caneta').length,
            lateral: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          };
        });
        const tag = `${c.slug} a ${w}`;
        expect(r.linhas.length, tag).toBeGreaterThan(0);
        const [p] = r.linhas;
        for (const l of r.linhas) {
          expect(Math.abs(l.dtRight - p!.dtRight), tag).toBeLessThanOrEqual(1);
          expect(Math.abs(l.ddLeft - p!.ddLeft), tag).toBeLessThanOrEqual(1);
          expect(l.dtRight + 12, tag).toBeLessThanOrEqual(l.ddLeft);
          expect(['end', 'right'], tag).toContain(l.alinha);
          expect(l.estilo, tag).toBe(p!.estilo);
          expect(l.estranhos, tag).toBe(0);
          expect(l.pontoSolto, `${tag}: espaço quebrável antes do "·"`).toBe(false);
          if (w <= 390) expect(l.cabe, `${tag}: a função passa da coluna`).toBe(true);
        }
        expect(r.canetas, tag).toBe(0);
        expect(r.lateral, tag).toBeLessThanOrEqual(0);
      }
    });
  }
});
