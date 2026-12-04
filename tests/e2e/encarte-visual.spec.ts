import { expect, test, type Page } from '@playwright/test';
import { publishedSlugs } from './routes';

// Conferências de geometria do encarte nos cases de verdade, no celular estreito, onde a revisão
// visual da onda dos cases achou colisões (onda-casos/revisao/correcoes.md, visual-1 a visual-4).
const CELULARES = [
  { nome: '320', use: { viewport: { width: 320, height: 700 }, isMobile: true, hasTouch: true } },
  { nome: '390', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
] as const;

const slugs = publishedSlugs();

for (const tela of CELULARES) {
  test.describe(`encarte no celular ${tela.nome}`, () => {
    test.use({ ...tela.use, reducedMotion: 'reduce' });

    test('visual-2: na parede, nenhum selo sobre a miniatura; "Na ordem" diz o que é simulado ou feito com IA', async ({ page }) => {
      let marcadas = 0;
      for (const slug of slugs) {
        await page.goto(`/${slug}/`);
        const parede = page.locator('[data-modulo="parede"]');
        if (!(await parede.count())) continue;
        await expect(parede.locator('[data-badge]'), slug).toHaveCount(0);
        // O selo segue no Ver de perto (data-selo do link); o texto da lista tem de dizer o mesmo.
        const selos = await parede.locator('a[data-vdp]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.selo ?? ''));
        // Peça a peça: o nome na lista diz exatamente as marcas do selo, nem mais nem menos.
        const nomes = (await parede.locator('.na-ordem').innerText()).toLowerCase().split('; ');
        expect(nomes.length, slug).toBe(selos.length);
        for (const [i, s] of selos.entries()) {
          if (s) marcadas++;
          expect(/simulad[oa]/.test(nomes[i]!), `${slug}: ${nomes[i]}`).toBe(/simulado/i.test(s));
          expect(nomes[i]!.includes('imagem com ia'), `${slug}: ${nomes[i]}`).toBe(/imagem com ia/i.test(s));
        }
      }
      expect(marcadas).toBeGreaterThan(0);
    });

    test('visual-1: o círculo do take que ficou não passa por cima das letras', async ({ page }) => {
      let vistos = 0;
      for (const slug of slugs) {
        await page.goto(`/${slug}/`);
        const ficou = page.locator('.take--ficou .take__texto');
        if (!(await ficou.count())) continue;
        await ficou.scrollIntoViewIfNeeded();
        vistos++;
        // Cada linha do texto (retângulos do Range) tem que ficar dentro da forma interna do traço:
        // a caixa do .circulo menos a borda, com os cantos arredondados.
        const fora = await ficou.evaluate((el) => {
          const c = el.querySelector<HTMLElement>('.circulo')!;
          const cs = getComputedStyle(c);
          const borda = parseFloat(cs.borderTopWidth);
          const raio = Math.max(0, parseFloat(cs.borderTopLeftRadius) - borda);
          const r = c.getBoundingClientRect();
          const x0 = r.left + borda, y0 = r.top + borda, x1 = r.right - borda, y1 = r.bottom - borda;
          const rr = Math.min(raio, (x1 - x0) / 2, (y1 - y0) / 2);
          const dentro = (x: number, y: number) => {
            if (x < x0 - 0.5 || x > x1 + 0.5 || y < y0 - 0.5 || y > y1 + 0.5) return false;
            const cx = x < x0 + rr ? x0 + rr : x > x1 - rr ? x1 - rr : x;
            const cy = y < y0 + rr ? y0 + rr : y > y1 - rr ? y1 - rr : y;
            return Math.hypot(x - cx, y - cy) <= rr + 0.5;
          };
          const range = document.createRange();
          const erros: string[] = [];
          for (const no of el.childNodes) {
            if (no.nodeType !== Node.TEXT_NODE || !no.textContent!.trim()) continue;
            range.selectNodeContents(no);
            for (const l of range.getClientRects()) {
              if (l.width < 1) continue;
              for (const [x, y] of [[l.left, l.top], [l.right, l.top], [l.left, l.bottom], [l.right, l.bottom]] as const) {
                if (!dentro(x, y)) erros.push(`(${x.toFixed(1)}, ${y.toFixed(1)})`);
              }
            }
          }
          return erros;
        });
        expect(fora, `${slug}: cantos das linhas fora do círculo`).toEqual([]);
      }
      expect(vistos).toBeGreaterThan(0);
    });

    test('visual-4: o número do take acompanha a primeira linha, e o risco segue o texto', async ({ page }) => {
      let vistos = 0;
      for (const slug of slugs) {
        await page.goto(`/${slug}/`);
        const takes = page.locator('.take');
        const n = await takes.count();
        for (let i = 0; i < n; i++) {
          const t = takes.nth(i);
          await t.scrollIntoViewIfNeeded();
          const r = await t.evaluate((el) => {
            const num = el.querySelector('.take__num')!.getBoundingClientRect();
            const texto = el.querySelector('.take__texto')!;
            const range = document.createRange();
            const linhas: DOMRect[] = [];
            for (const no of texto.childNodes) {
              if (no.nodeType !== Node.TEXT_NODE || !no.textContent!.trim()) continue;
              range.selectNodeContents(no);
              linhas.push(...[...range.getClientRects()].filter((l) => l.width >= 1));
            }
            // Bloco 4: o risco é a caneta (forma risca), filha direta do <del>.
            const caneta = texto.querySelector<HTMLElement>(':scope > .caneta[data-forma="risca"]');
            const tinta = caneta?.querySelector<HTMLElement>('.caneta__tinta');
            const antes = tinta ? getComputedStyle(tinta, '::before') : null;
            return {
              linhas: linhas.length,
              primeira: linhas[0] ? { top: linhas[0].top, bottom: linhas[0].bottom } : null,
              num: { top: num.top, bottom: num.bottom },
              del: texto.tagName === 'DEL',
              risco: caneta
                ? {
                    oculto: caneta.getAttribute('aria-hidden'),
                    texto: tinta?.dataset.texto ?? null,
                    proprio: [...texto.childNodes].filter((c) => c.nodeType === Node.TEXT_NODE).map((c) => c.textContent).join('').trim(),
                    fundo: antes ? antes.getPropertyValue('background-image') : 'none',
                    mascara: antes ? antes.getPropertyValue('mask-image') || antes.getPropertyValue('-webkit-mask-image') || 'none' : 'none',
                    clone: antes ? antes.getPropertyValue('box-decoration-break') || antes.getPropertyValue('-webkit-box-decoration-break') : '',
                  }
                : null,
            };
          });
          if (!r.primeira) continue;
          vistos++;
          // O número fica na altura da primeira linha do take.
          expect(r.num.top, `${slug}, take ${i + 1}`).toBeGreaterThanOrEqual(r.primeira.top - 2);
          expect(r.num.bottom, `${slug}, take ${i + 1}`).toBeLessThanOrEqual(r.primeira.bottom + 2);
          // Todo take cortado leva a caneta; a tinta repete o texto do take e o traço é a curva já
          // pintada, como imagem de fundo, recortada por linha (não uma faixa que cobre a caixa toda).
          // Bloco 5: sem máscara, que o WebKit não pinta em caixa inline quebrada em linhas.
          if (r.del) expect(r.risco, `${slug}, take ${i + 1}`).not.toBeNull();
          if (r.risco) {
            expect(r.risco.oculto).toBe('true');
            expect(r.risco.texto).toBe(r.risco.proprio);
            const fundo = decodeURIComponent(r.risco.fundo);
            expect(fundo, `${slug}, take ${i + 1}`).toContain('M3 8 C 70 3');
            // Nos takes, a curva rosa (paper-deep); a de tinta é a do 404.
            expect(fundo.toUpperCase(), `${slug}, take ${i + 1}`).toContain("STROKE='#DE9DB2'");
            expect(r.risco.mascara).toBe('none');
            expect(r.risco.clone).toBe('clone');
          }
        }
      }
      expect(vistos).toBeGreaterThan(0);
    });
  });
}

test.describe('fio de posição no celular 320', () => {
  test.use({ ...CELULARES[0].use, reducedMotion: 'no-preference' });

  test('visual-3: o fio do trilho e da panorâmica não vira um ponto', async ({ page }) => {
    const suporte = await page.evaluate(() => CSS.supports('timeline-scope: --x'));
    test.skip(!suporte, 'sem timeline-scope, o fio não aparece');
    let vistos = 0;
    for (const slug of slugs) {
      await page.goto(`/${slug}/`);
      const rastros = page.locator('.dica .rastro');
      for (let i = 0; i < (await rastros.count()); i++) {
        const r = rastros.nth(i);
        if (!(await r.isVisible())) continue;
        vistos++;
        const b = (await r.boundingBox())!;
        expect(b.width, `${slug}, fio ${i + 1}`).toBeGreaterThanOrEqual(40);
        // As setas continuam na mesma linha da dica, dentro da tela.
        const setas = (await r.locator('xpath=..').locator('.dica__setas').boundingBox())!;
        expect(setas.x + setas.width).toBeLessThanOrEqual(320);
      }
    }
    expect(vistos).toBeGreaterThan(0);
  });
});
