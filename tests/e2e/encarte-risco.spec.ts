import { expect, test, type Page } from '@playwright/test';
import { publishedSlugs } from './routes';

// O risco dos takes cortados tem que aparecer em pixels, não só no CSS computado. O .risco tem as
// letras transparentes (-webkit-text-fill-color) e só o line-through à vista; com
// text-decoration-color: currentColor, o Chromium resolvia a cor pelo preenchimento transparente e o
// risco sumia sem nenhum teste notar (visual-4 só confere line-through e data-texto).
//
// Como mede: esconde as letras do take (o texto base) e tira duas fotos do <del>, uma com o .risco
// e outra com o .risco em visibility: hidden. A diferença entre as duas é o traço. Em cada linha do
// take, alguma fileira de pixels na faixa do meio da linha tem que estar riscada em quase toda a
// largura da linha.
const TELAS = [
  { nome: '390', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  { nome: '1440', use: { viewport: { width: 1440, height: 900 } } },
] as const;

/** Fração mínima da largura de uma linha que a fileira mais riscada tem que cobrir. */
const COBERTURA_MINIMA = 0.85;

type Linha = { left: number; top: number; width: number; height: number };

/** Máscara (1 = pixel diferente) entre duas fotos PNG do mesmo elemento, decodificadas na página. */
async function mascaraDiferenca(page: Page, a: Buffer, b: Buffer) {
  return page.evaluate(
    async ([a64, b64]) => {
      const ler = async (b64: string) => {
        // Sem fetch de data: (a CSP do site bloqueia); o PNG vira Blob direto dos bytes.
        const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const blob = new Blob([bytes], { type: 'image/png' });
        const bmp = await createImageBitmap(blob);
        const c = new OffscreenCanvas(bmp.width, bmp.height);
        const ctx = c.getContext('2d')!;
        ctx.drawImage(bmp, 0, 0);
        return ctx.getImageData(0, 0, bmp.width, bmp.height);
      };
      const [ia, ib] = await Promise.all([ler(a64), ler(b64)]);
      const w = Math.min(ia.width, ib.width);
      const h = Math.min(ia.height, ib.height);
      const m: number[] = new Array(w * h).fill(0);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const ja = (y * ia.width + x) * 4;
          const jb = (y * ib.width + x) * 4;
          const d =
            Math.abs(ia.data[ja] - ib.data[jb]) +
            Math.abs(ia.data[ja + 1] - ib.data[jb + 1]) +
            Math.abs(ia.data[ja + 2] - ib.data[jb + 2]);
          if (d > 60) m[y * w + x] = 1;
        }
      }
      return { w, h, m };
    },
    [a.toString('base64'), b.toString('base64')] as const,
  );
}

for (const tela of TELAS) {
  test.describe(`risco dos takes em ${tela.nome}`, () => {
    // Reduzir movimento: o risco já vem inteiro (estado final), sem depender da rolagem.
    test.use({ ...tela.use, reducedMotion: 'reduce' });

    test('cada take cortado mostra o traço por cima de cada linha', async ({ page }) => {
      const comTakes: string[] = [];
      for (const slug of publishedSlugs()) {
        await page.goto(`/${slug}/`);
        const dels = page.locator('del.take__texto');
        const n = await dels.count();
        if (!n) continue;
        comTakes.push(slug);
        await page.evaluate(() => document.fonts.ready);

        for (let i = 0; i < n; i++) {
          const del = dels.nth(i);
          await del.scrollIntoViewIfNeeded();
          const onde = `${slug} (${tela.nome}), take ${i + 1}`;

          // Esconde só as letras do texto base; a cor do <del> (e o currentColor) não muda.
          await del.evaluate((el) => el.style.setProperty('-webkit-text-fill-color', 'transparent'));
          const estado = await del.evaluate((el) => {
            const r = el.getBoundingClientRect();
            const range = document.createRange();
            const linhas: Linha[] = [];
            for (const no of el.childNodes) {
              if (no.nodeType !== Node.TEXT_NODE || !no.textContent!.trim()) continue;
              range.selectNodeContents(no);
              for (const l of range.getClientRects()) {
                if (l.width < 1) continue;
                linhas.push({ left: l.left - r.left, top: l.top - r.top, width: l.width, height: l.height });
              }
            }
            const risco = el.querySelector<HTMLElement>('.risco')!;
            const cs = getComputedStyle(risco);
            return { largura: r.width, linhas, transform: cs.transform, animacao: cs.animationName };
          });
          // Com reduzir movimento, o risco está no estado final.
          expect(estado.transform, onde).toBe('none');
          expect(estado.animacao, onde).toBe('none');
          expect(estado.linhas.length, onde).toBeGreaterThan(0);

          const com = await del.screenshot({ animations: 'disabled' });
          await del.evaluate((el) => (el.querySelector<HTMLElement>('.risco')!.style.visibility = 'hidden'));
          const sem = await del.screenshot({ animations: 'disabled' });
          await del.evaluate((el) => {
            el.style.removeProperty('-webkit-text-fill-color');
            el.querySelector<HTMLElement>('.risco')!.style.removeProperty('visibility');
          });

          const { w, h, m } = await mascaraDiferenca(page, com, sem);
          const escala = w / estado.largura;
          for (const [k, l] of estado.linhas.entries()) {
            // Faixa do meio da linha, onde o line-through passa.
            const y0 = Math.max(0, Math.floor((l.top + l.height * 0.2) * escala));
            const y1 = Math.min(h - 1, Math.ceil((l.top + l.height * 0.8) * escala));
            const x0 = Math.max(0, Math.floor(l.left * escala));
            const x1 = Math.min(w - 1, Math.ceil((l.left + l.width) * escala) - 1);
            let melhor = 0;
            for (let y = y0; y <= y1; y++) {
              let n = 0;
              for (let x = x0; x <= x1; x++) n += m[y * w + x];
              melhor = Math.max(melhor, n / (x1 - x0 + 1));
            }
            expect(melhor, `${onde}, linha ${k + 1}: fração riscada da linha`).toBeGreaterThanOrEqual(COBERTURA_MINIMA);
          }
        }
      }
      expect(comTakes).toContain('the-seat-issue');
    });
  });
}

test.describe('risco dos takes com movimento', () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });

  test('a animação encarte-risca continua e só mexe no transform', async ({ page }) => {
    const suporte = await page.evaluate(() => CSS.supports('animation-timeline: view()'));
    test.skip(!suporte, 'sem animation-timeline, o risco já vem inteiro');
    await page.goto('/the-seat-issue/');
    const r = await page.locator('del.take__texto .risco').first().evaluate((el) => {
      const props = new Set<string>();
      for (const sheet of document.styleSheets) {
        let regras: CSSRuleList;
        try {
          regras = sheet.cssRules;
        } catch {
          continue;
        }
        const visitar = (lista: CSSRuleList) => {
          for (const regra of lista) {
            if (regra instanceof CSSKeyframesRule && regra.name === 'encarte-risca') {
              for (const q of regra.cssRules) {
                const st = (q as CSSKeyframeRule).style;
                for (let i = 0; i < st.length; i++) props.add(st[i]);
              }
            } else if ('cssRules' in regra) {
              visitar((regra as CSSGroupingRule).cssRules);
            }
          }
        };
        visitar(regras);
      }
      return { nome: getComputedStyle(el).animationName, props: [...props] };
    });
    expect(r.nome).toBe('encarte-risca');
    expect(r.props).toEqual(['transform']);
  });
});
