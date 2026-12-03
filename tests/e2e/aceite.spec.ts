import { expect, test } from '@playwright/test';
import { allRoutes, publishedInOrder, type CaseMeta } from './routes';

// Aceite da onda 1 (navegação entre faixas): AC-03, AC-04, AC-05 e o que garante a barra e o card
// do fim. Regra nº 1: o DC nunca fica sem a próxima faixa. Roda no projeto "site"; a navegação suave
// com o Umami fica em analytics.spec.ts (projeto "analytics", que tem os scripts de analytics).
// Os testes não dependem uns dos outros: rodam em paralelo para a suíte não esperar por este arquivo.
test.describe.configure({ mode: 'parallel' });

const published = publishedInOrder();
const first = published[0]!;
const last = published.at(-1)!;
const sideB = published.filter((c) => c.side === 'B');

const DESKTOP = { width: 1440, height: 900 };
const CELULAR = { width: 390, height: 844 };
const DEITADO = { width: 844, height: 390 };
const BARRA = '#faixas-nav';
/** O link de avanço da barra: "Próxima" ou, na última faixa, "Do começo". */
const AVANCO = '#faixas-nav [data-faixa-link]';
const ROUTER_READY = () => !!history.state && 'index' in history.state;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Código da faixa ("A1", "B3"): a posição no lado, na ordem da tracklist. */
const code = (c: CaseMeta) => `${c.side}${published.filter((p) => p.side === c.side).indexOf(c) + 1}`;

/** Vizinhos de uma faixa no disco (o mesmo critério de buildTrackNav). */
function vizinhos(i: number) {
  const c = published[i]!;
  const prev = published[i - 1] ?? null;
  const next = published[i + 1] ?? null;
  return { c, prev, next, ultimaDoA: c.side === 'A' && next?.side === 'B', fimDoDisco: next === null };
}

/** Para onde o link de avanço da barra leva: a próxima faixa ou, na última, o começo do disco. */
const avancoDe = (i: number) => vizinhos(i).next ?? first;

/**
 * Texto que aparece na tela dentro de um link: ignora o que está em aria-hidden (as setas, que são
 * decoração), em [hidden] (o "Carregando…" guardado) e o que é só para leitor de tela (sr-only,
 * recortado em 1 px). É o "rótulo visível" do WCAG 2.5.3.
 */
function textoVisivel(link: Element): string {
  let texto = '';
  const walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const no = walker.currentNode;
    let escondido = false;
    for (let el = no.parentElement; el && el !== link.parentElement; el = el.parentElement) {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (
        el.getAttribute('aria-hidden') === 'true' ||
        (el as HTMLElement).hidden ||
        cs.display === 'none' ||
        cs.visibility === 'hidden' ||
        (cs.position === 'absolute' && r.width <= 1 && r.height <= 1)
      ) {
        escondido = true;
        break;
      }
    }
    if (!escondido) texto += no.textContent;
  }
  return texto.replace(/\s+/g, ' ').trim();
}

for (const vp of [DESKTOP, CELULAR]) {
  test.describe(`AC-03 em ${vp.width}x${vp.height}: o avanço nunca sai da tela`, () => {
    test.use({ viewport: vp });

    for (const [i, c] of published.entries()) {
      test(`${c.slug}: do topo ao fim, o link de avanço da barra fica inteiro na tela`, async ({ page }) => {
        const { next } = vizinhos(i);
        await page.goto(`/${c.slug}/`);
        const avanco = page.locator(AVANCO);
        await expect(avanco).toHaveCount(1);
        await expect(avanco).toHaveAttribute('href', `/${avancoDe(i).slug}/`);
        await expect(avanco).toHaveAttribute('data-faixa-link', next ? 'proxima' : 'do-comeco');

        // Rola de 100 em 100 px até o fim (a última parada é o fim exato) e mede a cada passo.
        const r = await page.evaluate((sel) => {
          const link = document.querySelector(sel)!;
          const fora: number[] = [];
          let passos = 0;
          for (let y = 0; ; y += 100) {
            const max = document.documentElement.scrollHeight - innerHeight;
            window.scrollTo({ top: Math.min(y, max), behavior: 'instant' });
            passos++;
            const b = link.getBoundingClientRect();
            const inteiro =
              b.width > 0 && b.height > 0 && b.top >= 0 && b.left >= 0 && b.bottom <= innerHeight && b.right <= innerWidth;
            if (!inteiro) fora.push(Math.round(scrollY));
            if (y >= max) break;
          }
          return { fora, passos };
        }, AVANCO);
        expect(r.fora, 'posições de rolagem com o link de avanço fora da tela').toEqual([]);
        expect(r.passos).toBeGreaterThan(5);
      });
    }
  });
}

test.describe('AC-03, tela baixa (844x390): a barra não fica fixa', () => {
  test.use({ viewport: DEITADO });

  for (const [i, c] of published.entries()) {
    test(`${c.slug}: barra static no fim do case, sem folga extra no body`, async ({ page }) => {
      // Folga do body numa página sem barra, na mesma tela: a referência do "sem padding extra".
      await page.goto('/sobre/');
      const semBarra = await page.evaluate(() => getComputedStyle(document.body).paddingBottom);

      await page.goto(`/${c.slug}/`);
      const s = await page.evaluate((sel) => ({
        position: getComputedStyle(document.querySelector(sel)!).position,
        body: getComputedStyle(document.body).paddingBottom,
        scrollPadding: getComputedStyle(document.documentElement).scrollPaddingBottom,
      }), BARRA);
      expect(s.position).toBe('static');
      expect(s.body).toBe(semBarra);
      expect(['auto', '0px']).toContain(s.scrollPadding);
      // O avanço continua lá, no fim do case.
      const avanco = page.locator(AVANCO);
      await avanco.scrollIntoViewIfNeeded();
      await expect(avanco).toBeInViewport({ ratio: 1 });
      await expect(avanco).toHaveAttribute('href', `/${avancoDe(i).slug}/`);
    });
  }
});

for (const vp of [DESKTOP, CELULAR]) {
  test.describe(`AC-04 em ${vp.width}x${vp.height}: de um case a qualquer outro em 2 ações`, () => {
    test.use({ viewport: vp });

    for (const [i, c] of published.entries()) {
      // Uma faixa longe desta (no meio do disco à frente, dando a volta), para não ser a "Próxima".
      const alvo = published[(i + Math.ceil(published.length / 2)) % published.length]!;
      test(`${c.slug}: "Todas as faixas" na barra, depois ${alvo.slug} na lista`, async ({ page }) => {
        test.skip(alvo === c, 'disco com um case só');
        await page.goto(`/${c.slug}/`);
        await page.waitForFunction(ROUTER_READY);

        // Ação 1: "Todas as faixas" na barra leva à lista, já na tela.
        await page.getByRole('navigation', { name: 'Faixas' }).getByRole('link', { name: 'Todas as faixas', exact: true }).click();
        await expect(page).toHaveURL(/\/trabalhos\/#faixas$/);
        const lista = page.getByRole('region', { name: 'Lista das faixas' });
        await expect(lista).toBeInViewport();
        await expect(lista.getByRole('link').first()).toBeInViewport({ ratio: 1 });

        // Ação 2: a faixa na lista abre o case.
        await lista.getByRole('link', { name: new RegExp(`^${code(alvo)} · ${escapeRe(alvo.nome)} · `) }).click();
        await expect(page).toHaveURL(new RegExp(`/${alvo.slug}/$`));
        await expect(page.locator('h1')).toBeVisible();
        await expect(page.locator('main')).toContainText(`Faixa ${code(alvo)}`);
      });
    }
  });
}

test.describe('AC-05 (1440x900): pular para as faixas pelo teclado', () => {
  test.use({ viewport: DESKTOP });

  // Primeiro, um do meio e o último.
  const amostra = [...new Set([first, published[Math.floor((published.length - 1) / 2)]!, last])];
  for (const c of amostra) {
    test(`${c.slug}: 1º Tab pula para o conteúdo, 2º para as faixas, Enter leva à barra`, async ({ page }) => {
      await page.goto(`/${c.slug}/`);
      await page.waitForFunction(ROUTER_READY);

      await page.keyboard.press('Tab');
      await expect(page.getByRole('link', { name: 'Pular para o conteúdo', exact: true })).toBeFocused();

      await page.keyboard.press('Tab');
      const pulo = page.getByRole('link', { name: 'Pular para as faixas', exact: true });
      await expect(pulo).toBeFocused();
      await expect(pulo).toHaveAttribute('href', '#faixas-nav');
      // Visível no foco: caixa inteira dentro da tela, sem recorte e sem nada por cima.
      const caixa = await pulo.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const noCentro = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return {
          left: r.left,
          top: r.top,
          right: r.right,
          bottom: r.bottom,
          width: r.width,
          height: r.height,
          vw: innerWidth,
          vh: innerHeight,
          clipPath: cs.clipPath,
          sobra: Math.max(el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight),
          porCima: !!noCentro && !el.contains(noCentro),
        };
      });
      expect(caixa.width).toBeGreaterThanOrEqual(24);
      expect(caixa.height).toBeGreaterThanOrEqual(24);
      expect(caixa.left).toBeGreaterThanOrEqual(0);
      expect(caixa.top).toBeGreaterThanOrEqual(0);
      expect(caixa.right).toBeLessThanOrEqual(caixa.vw);
      expect(caixa.bottom).toBeLessThanOrEqual(caixa.vh);
      expect(caixa.clipPath).toBe('none');
      expect(caixa.sobra).toBeLessThanOrEqual(0);
      expect(caixa.porCima).toBe(false);

      await page.keyboard.press('Enter');
      await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('faixas-nav');

      await page.keyboard.press('Tab');
      await expect(page.locator(`${BARRA} a`).first()).toBeFocused();
    });
  }

  test('fora dos cases nada muda: sem o segundo pulo e sem a barra', async ({ page }) => {
    // As páginas que não são case, mais a 404 (uma rota que não existe).
    const rotas = [...allRoutes().filter((r) => !published.some((c) => r === `/${c.slug}/`)), '/esta-faixa-nao-existe/'];
    for (const route of rotas) {
      const res = await page.goto(route, { waitUntil: 'domcontentloaded' });
      if (route === rotas.at(-1)) expect(res?.status(), route).toBe(404);
      await expect(page.getByRole('link', { name: 'Pular para o conteúdo', exact: true }), route).toHaveCount(1);
      await expect(page.getByRole('link', { name: 'Pular para as faixas', exact: true }), route).toHaveCount(0);
      await expect(page.locator(BARRA), route).toHaveCount(0);
    }
  });
});

// Também a 320 e 375 px: a barra é fixa, e o que vaza de um elemento fixo não entra no scrollWidth
// do documento (o teste de rolagem horizontal não pegaria). Quem garante é a caixa de cada link.
for (const vp of [DESKTOP, CELULAR, { width: 320, height: 568 }, { width: 375, height: 667 }]) {
  const celular = vp.width < 768;
  test.describe(`barra em ${vp.width}x${vp.height}`, () => {
    test.use({ viewport: vp });

    for (const [i, c] of published.entries()) {
      test(`${c.slug}: até 56 px, alvos de toque, nomes com a faixa, sem rolagem horizontal`, async ({ page }) => {
        const { prev, next } = vizinhos(i);
        await page.goto(`/${c.slug}/`);
        const barra = page.getByRole('navigation', { name: 'Faixas' });
        const caixaBarra = (await barra.boundingBox())!;
        expect(caixaBarra.height).toBeLessThanOrEqual(56);

        // Nome acessível de cada link, na ordem da barra: anterior | todas | avanço.
        const nomes = [
          ...(prev ? [`Faixa anterior: ${code(prev)} · ${prev.nome}`] : []),
          'Todas as faixas',
          ...(next
            ? [`Próxima: ${code(next)} · ${next.nome}`]
            : first !== c
              ? [`Do começo: ${code(first)} · ${first.nome}`]
              : []),
        ];
        const links = await barra.getByRole('link').all();
        expect(links).toHaveLength(nomes.length);
        for (const [k, link] of links.entries()) {
          await expect(link).toHaveAccessibleName(nomes[k]!);
          const b = (await link.boundingBox())!;
          if (celular) {
            expect(b.height, nomes[k]).toBeGreaterThanOrEqual(44);
          } else {
            expect(b.width, nomes[k]).toBeGreaterThanOrEqual(24);
            expect(b.height, nomes[k]).toBeGreaterThanOrEqual(24);
          }
          expect(b.x, nomes[k]).toBeGreaterThanOrEqual(0);
          expect(b.x + b.width, nomes[k]).toBeLessThanOrEqual(vp.width);
          // E inteiro dentro da barra, também na altura (mesmo com "Todas as faixas" em 2 linhas).
          expect(b.y, nomes[k]).toBeGreaterThanOrEqual(caixaBarra.y);
          expect(b.y + b.height, nomes[k]).toBeLessThanOrEqual(caixaBarra.y + caixaBarra.height + 0.5);
          // WCAG 2.5.3: o que aparece na tela está contido no nome acessível.
          const visivel = await link.evaluate(textoVisivel);
          expect(visivel.length, nomes[k]).toBeGreaterThan(0);
          await expect(link).toHaveAccessibleName(new RegExp(escapeRe(visivel), 'iu'));
        }

        const { scroll, inner } = await page.evaluate(() => ({
          scroll: document.documentElement.scrollWidth,
          inner: window.innerWidth,
        }));
        expect(scroll).toBeLessThanOrEqual(inner);
      });
    }
  });
}

// Com a fonte padrão do navegador maior, o rem cresce e a barra inteira cresce junto: mesmo assim
// nenhum link passa da borda da tela nem da barra, e a barra não alarga a página. (Alguns cases já
// passam da tela sem a barra com 24 px a 320; por isso a conta é com e sem a barra.)
for (const { fonte, vp } of [
  { fonte: 20, vp: { width: 320, height: 568 } },
  { fonte: 24, vp: { width: 320, height: 568 } },
  { fonte: 24, vp: { width: 390, height: 844 } },
]) {
  test.describe(`barra com a fonte padrão em ${fonte} px, em ${vp.width}x${vp.height}`, () => {
    test.use({ viewport: vp });

    test('nenhum link sai da tela nem da barra, e a barra não alarga a página', async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium', 'a fonte padrão muda pelo CDP (só Chromium)');
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Page.setFontSizes', { fontSizes: { standard: fonte } });
      for (const c of published) {
        await page.goto(`/${c.slug}/`);
        const r = await page.evaluate((sel) => {
          const barra = document.querySelector<HTMLElement>(sel)!;
          const bb = barra.getBoundingClientRect();
          const vw = document.documentElement.clientWidth;
          const fora = [...barra.querySelectorAll('a')]
            .map((a) => ({ a, b: a.getBoundingClientRect() }))
            .filter(({ b }) => b.left < -0.5 || b.right > vw + 0.5 || b.top < bb.top - 0.5 || b.bottom > bb.bottom + 0.5)
            .map(({ a, b }) => `${(a.textContent ?? '').trim()} [${Math.round(b.left)}..${Math.round(b.right)}]`);
          const comBarra = document.documentElement.scrollWidth;
          barra.style.display = 'none';
          const semBarra = document.documentElement.scrollWidth;
          barra.style.display = '';
          return { rem: getComputedStyle(document.documentElement).fontSize, fora, comBarra, semBarra };
        }, BARRA);
        expect(r.rem, c.slug).toBe(`${fonte}px`);
        expect(r.fora, c.slug).toEqual([]);
        expect(r.comBarra, c.slug).toBe(r.semBarra);
      }
    });
  });
}

for (const vp of [DESKTOP, CELULAR]) {
  test.describe(`foco não fica escondido (WCAG 2.4.11) em ${vp.width}x${vp.height}`, () => {
    test.use({ viewport: vp });

    for (const c of published) {
      test(`${c.slug}: tabulando pelo main, nenhum foco fica embaixo da barra`, async ({ page }) => {
        await page.goto(`/${c.slug}/`);
        await page.locator('main').focus();
        await page.evaluate(() => {
          (window as unknown as { __focados: Set<Element> }).__focados = new Set();
        });
        const escondidos: string[] = [];
        let focos = 0;
        for (let n = 0; n < 200; n++) {
          await page.keyboard.press('Tab');
          const r = await page.evaluate((sel) => {
            const el = document.activeElement;
            if (!el || !el.closest('main')) return { saiu: true as const };
            if (el.closest(sel)) return { barra: true as const };
            (window as unknown as { __focados: Set<Element> }).__focados.add(el);
            const b = el.getBoundingClientRect();
            return {
              texto: (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 50),
              top: b.top,
              bottom: b.bottom,
              topoDaBarra: document.querySelector(sel)!.getBoundingClientRect().top,
            };
          }, BARRA);
          if ('saiu' in r) break;
          if ('barra' in r) continue;
          focos++;
          if (r.top < -0.5 || r.bottom > r.topoDaBarra + 0.5) {
            escondidos.push(`${r.texto} (${Math.round(r.top)}–${Math.round(r.bottom)}, barra em ${Math.round(r.topoDaBarra)})`);
          }
        }
        expect(escondidos).toEqual([]);
        expect(focos).toBeGreaterThan(0);
        // Passou por todos os links visíveis do main (fora os da própria barra). Bloco 3 · a tela
        // escondida da virada (Petfishing, visibility: hidden) tem caixa mas fica fora do Tab, de
        // propósito: visível é ter caixa e visibility visible.
        const pulados = await page.evaluate((sel) => {
          const focados = (window as unknown as { __focados: Set<Element> }).__focados;
          return [...document.querySelectorAll('main a[href]')]
            .filter(
              (a) => !a.closest(sel) && a.getClientRects().length > 0 && getComputedStyle(a).visibility === 'visible' && !focados.has(a),
            )
            .map((a) => a.getAttribute('href'));
        }, BARRA);
        expect(pulados).toEqual([]);
      });
    }
  });
}

test.describe('card do fim', () => {
  for (const [i, c] of published.entries()) {
    test(`${c.slug}: narrador, próxima faixa ou fim do disco, sem "faixa N de M"`, async ({ page }) => {
      const { prev, next, ultimaDoA, fimDoDisco } = vizinhos(i);
      await page.goto(`/${c.slug}/`);
      const fim = page.getByRole('navigation', { name: 'Fim da faixa' });
      const narrador = fim.locator('[data-narrador]');

      if (ultimaDoA) {
        await expect(narrador).toHaveText(['ELE VIRA O DISCO.']);
        await expect(fim.getByRole('link', { name: /^Próxima faixa · B1 / })).toHaveAttribute('href', `/${sideB[0]!.slug}/`);
      } else if (fimDoDisco) {
        await expect(narrador).toHaveText(['ELE FECHA O CADERNO. QUASE.']);
        await expect(fim.getByText('Tentei riscar mais uma. Não deu. Quer saber qual?', { exact: true })).toBeVisible();
        // Três frases, uma por linha (D05).
        await expect(fim.getByText('Tentei riscar mais uma. Não deu. Quer saber qual?', { exact: true }).locator('span.block')).toHaveText(['Tentei riscar mais uma.', 'Não deu.', 'Quer saber qual?']);
        const contato = fim.getByRole('link', { name: 'Contato', exact: true });
        await expect(contato).toHaveAttribute('href', '/contato/');
        await expect(contato).toHaveText(/^\s*Contato\s*→\s*$/);
        await expect(contato.locator('[aria-hidden="true"]')).toHaveText('→');
        if (first !== c) {
          const comeco = fim.getByRole('link', { name: `Do começo: ${code(first)} · ${first.nome}`, exact: true });
          await expect(comeco).toHaveAttribute('href', `/${first.slug}/`);
          await expect(comeco).toBeVisible();
        }
        await expect(fim.locator('[data-faixa-link="proxima"]')).toHaveCount(0);
      } else {
        await expect(narrador).toHaveCount(0);
      }
      if (next) {
        await expect(fim.getByRole('link', { name: new RegExp(`^Próxima faixa · ${code(next)} ${escapeRe(next.nome)}`) })).toHaveAttribute(
          'href',
          `/${next.slug}/`,
        );
      }

      // Embaixo, sempre: a faixa anterior (se houver) e a lista.
      await expect(fim.getByRole('link', { name: 'Todas as faixas', exact: true })).toHaveAttribute('href', '/trabalhos/#faixas');
      if (prev) {
        await expect(fim.getByRole('link', { name: `Faixa anterior: ${code(prev)} · ${prev.nome}`, exact: true })).toHaveAttribute(
          'href',
          `/${prev.slug}/`,
        );
      }

      // Nenhuma "faixa N de M" (nem no texto só para leitor de tela) e nada de copy sobre navegação.
      const texto = await page.evaluate(() => document.body.textContent ?? '');
      expect(texto).not.toMatch(/faixa\s+\d+\s+de\s+\d+/i);
      expect(texto).not.toMatch(/Curtiu essa faixa/i);
      expect(texto).not.toMatch(/CORTA\./);
    });
  }
});

test.describe('sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('a barra e o card aparecem e os links funcionam', async ({ page }) => {
    test.skip(published.length < 3, 'precisa de 3 faixas');
    await page.goto(`/${first.slug}/`);
    const barra = page.getByRole('navigation', { name: 'Faixas' });
    await expect(barra).toBeVisible();
    expect(await barra.evaluate((el) => getComputedStyle(el).position)).toBe('fixed');
    const fim = page.getByRole('navigation', { name: 'Fim da faixa' });
    await fim.scrollIntoViewIfNeeded();
    await expect(fim).toBeVisible();

    // "Próxima" da barra.
    await barra.getByRole('link', { name: /^Próxima: / }).click();
    await expect(page).toHaveURL(new RegExp(`/${published[1]!.slug}/$`));
    // A próxima faixa do card.
    await page.getByRole('navigation', { name: 'Fim da faixa' }).getByRole('link', { name: /^Próxima faixa · / }).click();
    await expect(page).toHaveURL(new RegExp(`/${published[2]!.slug}/$`));
    // "Todas as faixas" da barra.
    await page.getByRole('navigation', { name: 'Faixas' }).getByRole('link', { name: 'Todas as faixas', exact: true }).click();
    await expect(page).toHaveURL(/\/trabalhos\/#faixas$/);
    await expect(page.getByRole('region', { name: 'Lista das faixas' })).toBeInViewport();
    // Na última faixa, "Do começo" da barra.
    await page.goto(`/${last.slug}/`);
    await page.getByRole('navigation', { name: 'Faixas' }).getByRole('link', { name: /^Do começo: / }).click();
    await expect(page).toHaveURL(new RegExp(`/${first.slug}/$`));
  });
});

test('carregamento: com a próxima faixa lenta, o link mostra "Carregando…" depois de ~300 ms', async ({ page }) => {
  // Da última do Lado A para a B1 ("Carregando B1…"); sem Lado B, da primeira para a segunda.
  const i = Math.max(0, published.findIndex((_, k) => vizinhos(k).ultimaDoA));
  const destino = vizinhos(i).next;
  test.skip(!destino, 'disco com um case só');
  const k = published.indexOf(destino!);

  // A resposta HTML da próxima página chega 1 s depois. (Com page.route o cache HTTP fica
  // desligado, então o prefetch não adianta a resposta.)
  await page.route(`**/${destino!.slug}/`, async (route) => {
    await new Promise((r) => setTimeout(r, 1000));
    await route.continue().catch(() => {});
  });
  await page.goto(`/${published[i]!.slug}/`);
  await page.waitForFunction(ROUTER_READY);
  // Marca o momento do clique (início da preparação) e o momento em que a barra fica ocupada.
  await page.evaluate((sel) => {
    const w = window as unknown as { __t: { clique?: number; ocupada?: number } };
    w.__t = {};
    document.addEventListener('astro:before-preparation', () => (w.__t.clique ??= performance.now()), { once: true });
    const barra = document.querySelector(sel)!;
    new MutationObserver(() => {
      if (barra.getAttribute('aria-busy') === 'true') w.__t.ocupada ??= performance.now();
    }).observe(barra, { attributes: true, attributeFilter: ['aria-busy'] });
  }, BARRA);

  const link = page.locator(AVANCO);
  await link.click();
  await expect(link).toHaveAttribute('data-pressionado', '');

  // O estado inteiro, lido de uma vez, ainda na página de origem.
  const estado = await page
    .waitForFunction((sel) => {
      const barra = document.querySelector(sel);
      const a = barra?.querySelector('[data-faixa-link]');
      const aviso = a?.querySelector<HTMLElement>('[data-carregando]');
      if (!barra || !a || !aviso || aviso.hidden || barra.getAttribute('aria-busy') !== 'true') return false;
      const w = window as unknown as { __t: { clique?: number; ocupada?: number } };
      return {
        aviso: aviso.textContent,
        avisoNaTela: aviso.getBoundingClientRect().width > 0,
        rotuloEscondido: a.querySelector<HTMLElement>('[data-rotulo]')!.hidden,
        status: barra.querySelector('[data-faixas-status]')?.textContent,
        caminho: location.pathname,
        ms: (w.__t.ocupada ?? NaN) - (w.__t.clique ?? NaN),
      };
    }, BARRA, { timeout: 5_000 })
    .then((h) => h.jsonValue());
  test.info().annotations.push({ type: 'carregando', description: `aria-busy ${Math.round(estado ? estado.ms : NaN)} ms depois do clique` });
  expect(estado).not.toBe(false);
  if (!estado) return;
  expect(estado.aviso).toBe(`Carregando ${code(destino!)}…`);
  expect(estado.avisoNaTela).toBe(true);
  expect(estado.rotuloEscondido).toBe(true);
  expect(estado.status).toBe(`Carregando ${code(destino!)}…`);
  expect(estado.caminho).toBe(`/${published[i]!.slug}/`);
  expect(estado.ms).toBeGreaterThanOrEqual(280);
  expect(estado.ms).toBeLessThan(1000);

  // Depois da troca: a barra nova (com o avanço da faixa de destino) não está ocupada.
  await expect(page).toHaveURL(new RegExp(`/${destino!.slug}/$`));
  await expect(page.locator(AVANCO)).toHaveAttribute('href', `/${avancoDe(k).slug}/`);
  expect(await page.locator(BARRA).evaluate((el) => el.hasAttribute('aria-busy'))).toBe(false);
  await expect(page.locator(`${BARRA} [data-faixas-status]`)).toHaveText('');
  await expect(page.locator('[data-pressionado]')).toHaveCount(0);
});

test('navegação suave pela barra: sem violação de CSP e sem ouvinte empilhando a cada troca', async ({ page }) => {
  test.skip(published.length < 2, 'precisa de 2 faixas');
  // Conta os ouvintes ligados em document e window (os { once: true } do roteador se desfazem
  // sozinhos e não contam) e junta as violações de CSP da página inteira.
  await page.addInitScript(() => {
    const w = window as unknown as { __ouvintes: Record<string, number>; __csp: string[] };
    w.__ouvintes = {};
    w.__csp = [];
    const original = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (
      this: EventTarget,
      tipo: string,
      ouvinte: EventListenerOrEventListenerObject | null,
      opcoes?: boolean | AddEventListenerOptions,
    ) {
      const once = typeof opcoes === 'object' && !!opcoes.once;
      if ((this === document || this === window) && !once) {
        const k = `${this === document ? 'document' : 'window'}:${tipo}`;
        w.__ouvintes[k] = (w.__ouvintes[k] ?? 0) + 1;
      }
      return original.call(this, tipo, ouvinte, opcoes);
    };
    document.addEventListener('securitypolicyviolation', (e) => w.__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  const ouvintes = () => page.evaluate(() => ({ ...(window as unknown as { __ouvintes: Record<string, number> }).__ouvintes }));

  await page.goto(`/${first.slug}/`);
  await page.waitForFunction(ROUTER_READY);
  // Sem ilhas (BASE-01): o menu é um módulo comum, que liga os ouvintes uma vez, no topo, e marca
  // a página com data-menu-ready no astro:page-load. Conta depois disso.
  await page.locator('[data-menu-ready]').waitFor({ state: 'attached' });
  await expect(page.locator('astro-island')).toHaveCount(0);
  // A contagem inicial só vale quando para de mudar.
  let antes = await ouvintes();
  for (let n = 0; n < 10; n++) {
    await page.waitForTimeout(300);
    const agora = await ouvintes();
    if (JSON.stringify(agora) === JSON.stringify(antes)) break;
    antes = agora;
  }
  // Sem cursor próprio, ninguém ouve o movimento do ponteiro (o plano pedia no máximo 1 ouvinte).
  expect(antes['document:pointermove'] ?? 0).toBe(0);
  // Os de scripts/menu.ts, desde a carga (o close também é ouvido pelo Ver de perto).
  expect(antes['document:keydown']).toBe(1);
  expect(antes['document:close']).toBeGreaterThanOrEqual(1);
  // Os de scripts/faixas.ts estão lá desde a carga.
  for (const k of ['document:touchstart', 'document:astro:before-preparation', 'document:astro:after-preparation', 'document:astro:after-swap', 'window:pageshow']) {
    expect(antes[k], k).toBeGreaterThanOrEqual(1);
  }
  await page.evaluate(() => ((window as unknown as { __marca: string }).__marca = 'viva'));

  const avancar = async () => {
    const avanco = page.locator(AVANCO);
    const href = (await avanco.getAttribute('href'))!;
    await avanco.click();
    await expect(page).toHaveURL(new RegExp(`${escapeRe(href)}$`));
    await expect(page.locator(AVANCO)).not.toHaveAttribute('href', href);
  };
  // A base é a da carga. A única exceção conhecida é o módulo do vídeo curto (scripts/video-curto.ts),
  // que só entra nas faixas com vídeo em loop (hoje, a TransPlanet; fica fora das outras pelo
  // orçamento de JS da spec §6): ele liga exatamente estes 3 ouvintes em document, uma vez, na
  // primeira faixa com vídeo. Qualquer outro ouvinte novo, ou estes contados mais de uma vez, falha.
  const VIDEO_CURTO = ['document:click', 'document:astro:page-load', 'document:astro:before-swap'];
  const temVideo = () => page.locator('video[data-loop]').count().then((n) => n > 0);
  const videoNaCarga = await temVideo();
  let viuVideo = videoNaCarga;

  // 13 trocas pelo avanço da barra ("Próxima" e, na última faixa, "Do começo"): mais que uma volta
  // inteira no disco, então toda faixa publicada entra na conta.
  expect(13).toBeGreaterThanOrEqual(published.length);
  for (let n = 0; n < 13; n++) {
    await avancar();
    if (!viuVideo) viuVideo = await temVideo();
  }
  expect(await page.evaluate(() => (window as unknown as { __marca?: string }).__marca), 'sem recarregar').toBe('viva');
  const esperado = { ...antes };
  if (viuVideo && !videoNaCarga) for (const k of VIDEO_CURTO) esperado[k] = (esperado[k] ?? 0) + 1;
  expect(await ouvintes()).toEqual(esperado);
  expect(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)).toEqual([]);
});

test.describe('troca de página com a barra (view transition)', () => {
  test.use({ viewport: DESKTOP, reducedMotion: 'no-preference' });

  // Regra nova (MOV-03, onda 5): a página só gira entre o Lado A e o Lado B. Entrando e saindo das
  // faixas, a barra acompanha a troca curta (antes: girava junto com a página).
  test('a barra acompanha a troca curta ao sair e ao entrar nos cases, e fica parada de case para case', async ({ page }) => {
    test.skip(published.length < 3, 'precisa de 3 faixas');
    // Em cada troca, as animações dos pseudo-elementos da barra (faixas), lidas quando a
    // transição começa.
    await page.addInitScript(() => {
      const w = window as unknown as { __vt: string[][] };
      w.__vt = [];
      document.addEventListener('astro:before-swap', (e) => {
        const vt = (e as unknown as { viewTransition?: ViewTransition }).viewTransition;
        if (!vt) return void w.__vt.push(['sem view transition']);
        vt.ready
          .then(() =>
            w.__vt.push(
              document
                .getAnimations()
                .map((a) => `${(a.effect as KeyframeEffect | null)?.pseudoElement ?? ''} ${(a as CSSAnimation).animationName ?? ''}`)
                .filter((s) => s.includes('(faixas)'))
                .sort(),
            ),
          )
          .catch(() => w.__vt.push(['transição pulada']));
      });
    });
    const trocas = (n: number) => expect.poll(() => page.evaluate(() => (window as unknown as { __vt: string[][] }).__vt.length)).toBe(n);
    const vt = () => page.evaluate(() => (window as unknown as { __vt: string[][] }).__vt);

    await page.goto(`/${published[0]!.slug}/`);
    await page.waitForFunction(ROUTER_READY);
    // Saindo do case: a barra só existe na página velha e some com ela (a troca curta do site, não a do navegador).
    await page.getByRole('navigation', { name: 'Faixas' }).getByRole('link', { name: 'Todas as faixas', exact: true }).click();
    await expect(page).toHaveURL(/\/trabalhos\/#faixas$/);
    await trocas(1);
    // Entrando no case: a barra só existe na página nova e aparece com ela.
    await page.locator(`#faixas a[href="/${published[1]!.slug}/"]`).click();
    await expect(page).toHaveURL(new RegExp(`/${published[1]!.slug}/$`));
    await trocas(2);
    // De case para case: a barra fica parada (nenhuma animação nela).
    await page.locator(AVANCO).click();
    await expect(page).toHaveURL(new RegExp(`/${published[2]!.slug}/$`));
    await trocas(3);
    expect(await vt()).toEqual([['::view-transition-old(faixas) troca-sai'], ['::view-transition-new(faixas) troca-entra'], []]);
  });
});

test('NAV-08: nenhum link interno mostra "↗"', async ({ page }) => {
  const achados: string[] = [];
  for (const route of allRoutes()) {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    const nesta = await page.evaluate(() =>
      [...document.querySelectorAll('a[href^="/"], a[href^="#"]')]
        .filter((a) => {
          const pseudo = [a, ...a.querySelectorAll('*')].some((el) =>
            ['::before', '::after'].some((p) => getComputedStyle(el, p).content.includes('↗')),
          );
          return (a.textContent ?? '').includes('↗') || pseudo;
        })
        .map((a) => `${a.getAttribute('href')} "${(a.textContent ?? '').replace(/\s+/g, ' ').trim()}"`),
    );
    achados.push(...nesta.map((x) => `${route}: ${x}`));
  }
  expect(achados).toEqual([]);
});
