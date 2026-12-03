import { expect, test, type Page } from '@playwright/test';
import { publishedInOrder, type CaseMeta } from './routes';

/**
 * Onda 3 (estágio e2): capa da home (HOM-01, HOM-04), capa-single (CAP-01), Todas as faixas
 * (TRB-01), um nome só (BASE-05) e os critérios AC-01, AC-02, AC-07 e AC-11, medidos aqui dentro
 * (BASE-10): não há ferramenta de medida fora do repositório.
 */

const ordem = publishedInOrder();
const ladoA = ordem.filter((c) => c.side === 'A');
const ladoB = ordem.filter((c) => c.side === 'B');
const code = (c: CaseMeta) => `${c.side}${(c.side === 'A' ? ladoA : ladoB).indexOf(c) + 1}`;
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const a1 = ordem[0]!;

const pronta = async (page: Page, rota: string) => {
  await page.goto(rota);
  await page.evaluate(() => document.fonts.ready);
};

test.describe('AC-01 · home, primeira tela, sem rolar', () => {
  for (const [largura, altura] of [
    [1440, 900],
    [390, 844],
    [360, 740],
  ] as const) {
    test(`${largura}×${altura}: quem é, a chamada, o complemento, um prêmio e o link da A1`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: altura });
      await pronta(page, '/');
      const capa = page.locator('[data-capa-home]');
      // Quem é: o papel por extenso e o nome no h1.
      await expect(capa.locator('[data-capa-papel]')).toHaveText('Redator · Mogi das Cruzes');
      await expect(capa.locator('[data-capa-papel]')).toBeInViewport({ ratio: 1 });
      await expect(capa.locator('[data-capa-logo]')).toBeInViewport({ ratio: 1 });
      const h1 = page.getByRole('heading', { level: 1 });
      await expect(h1).toHaveAccessibleName('Um Igor virou novela. Outro virou disco. Este virou redator.');
      // A chamada inteira, com o destaque, na primeira tela.
      await expect(h1).toBeInViewport({ ratio: 1 });
      await expect(capa.locator('[data-capa-destaque]')).toBeInViewport({ ratio: 1 });
      // O complemento, um prêmio e o link da A1.
      await expect(capa.locator('[data-capa-objetivo]')).toHaveText('Ideias primeiro. Depois a gente discute a vírgula.');
      await expect(capa.locator('[data-capa-objetivo]')).toBeInViewport({ ratio: 1 });
      const prova = capa.locator('[data-capa-prova]');
      await expect(prova).toBeInViewport({ ratio: 1 });
      // R11: sem o parêntese da escola e sem o código da faixa (os dois seguem no case).
      await expect(prova).toHaveAccessibleName('Ouro · Bluehook Creative Hackathon #46 · TransPlanet');
      await expect(prova).toHaveAttribute('href', '/transplanet/');
      const cta = capa.locator('[data-capa-cta]');
      await expect(cta).toBeInViewport({ ratio: 1 });
      await expect(cta).toHaveAccessibleName(`Comece pela ${code(a1)} · ${a1.nome}`);
      await expect(cta).toHaveAttribute('href', `/${a1.slug}/`);
      expect((await cta.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      // META-01 (onda 6, SEO de 03/12/2026): a aba da home leva o nome inteiro e o selo, sem o ✳ como caractere.
      await expect(page).toHaveTitle('Igor Oliveira, redator publicitário · Portfólio · IGOR');
    });
  }

  test('1440×900: o topo da faixa A1 já aparece (R3)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await pronta(page, '/');
    const primeira = page.getByRole('region', { name: /^Lado A/ }).locator('[data-muro]').first();
    await expect(primeira).toBeInViewport();
  });

  test('a prova da capa é o reconhecimento que o case já declara: nada novo', async ({ page }) => {
    await pronta(page, '/transplanet/');
    await expect(page.locator('[data-ficha]')).toContainText('Ouro · Bluehook Creative Hackathon #46 (Redhook School)');
  });
});

test.describe('HOM-01 e HOM-04 · capa enxuta', () => {
  test('um link de ação só; sem tracklist, sem linha de crédito e sem o que saiu', async ({ page }) => {
    await pronta(page, '/');
    const capa = page.locator('[data-capa-home]');
    // Quatro links: a nota da capa (HOM-03, onda 4), a prova (o prêmio), o Sobre (os cinco anos)
    // e a ação. Um só com cara de botão.
    await expect(capa.getByRole('link')).toHaveCount(4);
    await expect(capa.locator('[data-capa-cta]')).toHaveCount(1);
    await expect(capa.getByRole('link', { name: 'Cinco anos escrevendo pra marca.' })).toHaveAttribute('href', '/sobre/#sessoes');
    await expect(capa.getByRole('list')).toHaveCount(0);
    const texto = await capa.innerText();
    for (const fora of [/boa ideia/i, /não fica quieta/i, /Vol\. 01/i, /Vamos conversar/i, /Sobre mim/i, /gente boa nos créditos/i, /Ideias para ver/i, /Redação & conceito/i, /defendida/i]) {
      expect(texto, String(fora)).not.toMatch(fora);
    }
    // O logo do cabeçalho não se repete na home.
    await expect(page.getByRole('banner').locator('[data-mark]')).toHaveCount(0);
    // E os títulos dos lados não levam subtítulo.
    await expect(page.locator('#lado-a')).toHaveText('Lado A');
    await expect(page.locator('#lado-b')).toHaveText('Lado B');
  });

  test('o destino dos "cinco anos" existe no Sobre', async ({ page }) => {
    // Onda 4: a experiência virou as sessões (CON-19), em #sessoes, e a mais antiga começa em 2021.
    await pronta(page, '/sobre/');
    await expect(page.locator('#sessoes h2')).toHaveText('Por onde passei');
    await expect(page.locator('#sessoes [data-creditos] li').first()).toContainText('2021');
  });

  // Briefing de 30/11: a chamada são três linhas num h1 só, sem nada riscado; a última leva o
  // destaque em vermelho-tinta e o sublinhado de caneta (não depende só da cor). Bloco 1 (EXP-03):
  // as tarjas da abertura são conteúdo gerado, fora do h1 lido; o texto do h1 continua a frase.
  test('a chamada: três linhas, um h1 lido como frase, destaque com cor e traço, nada riscado', async ({ page }) => {
    await pronta(page, '/');
    const h1 = page.locator('h1#capa');
    await expect(h1.locator('.bordao__linha')).toHaveCount(3);
    // O h1DaCapa de site.ts, escrito de novo aqui (site.ts lê import.meta.env, não carrega fora do Astro).
    expect(await h1.evaluate((el) => el.textContent!.replace(/\s+/g, ' ').trim())).toBe(
      'Um Igor virou novela. Outro virou disco. Este virou redator.',
    );
    await expect(h1.locator('del, ins, [aria-hidden="true"]:not(svg)')).toHaveCount(0);
    await expect(h1.locator('.sr-only')).toHaveCount(0);
    const destaque = h1.locator('[data-capa-destaque]');
    await expect(destaque).toHaveText('Este virou redator.');
    expect(await destaque.evaluate((el) => getComputedStyle(el).color)).toBe('rgb(143, 29, 20)');
    await expect(destaque.locator('svg path')).toHaveCount(1);
    // O "1 riscado · 1 ficou" saiu, e nada ficou no lugar.
    await expect(page.locator('.bordao__conta')).toHaveCount(0);
    expect(await page.locator('[data-capa-home]').innerText()).not.toMatch(/riscado|ficou/i);
    // A capa não fala de caneta (TAK-02: sem o scan). A fala do narrador mora só no Sobre.
    expect(await page.locator('main').innerText()).not.toMatch(/caneta/i);
  });

  for (const largura of [320, 360, 390, 768, 1024, 1440]) {
    test(`${largura} px: a chamada cabe na coluna, quebra sem nowrap e o traço fica sob o destaque`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await pronta(page, '/');
      const m = await page.locator('h1#capa').evaluate((h1) => {
        const coluna = h1.closest('.bordao-coluna')!.getBoundingClientRect();
        const corpo = parseFloat(getComputedStyle(h1).fontSize);
        const linhas = [...h1.querySelectorAll('.bordao__linha')].map((el) => {
          const r = el.getBoundingClientRect();
          return { cabe: r.right <= coluna.right + 0.5 && r.left >= coluna.left - 0.5, nowrap: getComputedStyle(el).whiteSpace === 'nowrap' };
        });
        const d = h1.querySelector('[data-capa-destaque]')!.getBoundingClientRect();
        const t = h1.querySelector('[data-capa-destaque] svg')!.getBoundingClientRect();
        return {
          corpo,
          linhas,
          tracoEmbaixo: t.top >= d.top + d.height * 0.7 && t.left <= d.left + 1 && t.right >= d.right - 1,
        };
      });
      expect(m.linhas).toHaveLength(3);
      for (const l of m.linhas) expect(l).toEqual({ cabe: true, nowrap: false });
      expect(m.tracoEmbaixo).toBe(true);
      expect(m.corpo).toBeGreaterThanOrEqual(26);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    });
  }
});

test.describe('CAP-01 · capa-single', () => {
  for (const rota of ['/trabalhos/']) {
    test(`${rota}: doze capas, cada uma com a peça do case (Prensa); Lado A em papel, Lado B em negativo; adesivo só com prêmio`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await pronta(page, rota);
      const capas = page.locator('[data-case-card] [data-capa]');
      await expect(capas).toHaveCount(ordem.length);
      // Bloco 2: a capa leva a peça do case (uma imagem, nenhum vídeo) e deixa de ser quadrada.
      await expect(page.locator('[data-case-card]').locator('img')).toHaveCount(ordem.length);
      await expect(page.locator('[data-case-card]').locator('video')).toHaveCount(0);
      const vistas = await capas.evaluateAll((els) =>
        els.map((el) => {
          const s = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return {
            lado: el.getAttribute('data-capa'),
            fundo: s.backgroundColor,
            cor: s.color,
            imagem: s.backgroundImage,
            // A peça mora dentro da capa, entre a linha e o pé, sem passar da borda.
            pecaDentro: (() => {
              const p = el.querySelector('[data-capa-foto]')?.getBoundingClientRect();
              const pe = el.querySelector('.capa__pe')!.getBoundingClientRect();
              return !!p && p.left >= r.left && p.right <= r.right && p.bottom <= pe.top + 0.5;
            })(),
            adesivo: el.querySelector('[data-adesivo]')?.textContent ?? null,
            href: el.querySelector('a')!.getAttribute('href'),
            inclinada: s.transform !== 'none' || getComputedStyle(el.querySelector('.capa__nome')!).fontStyle !== 'normal',
          };
        }),
      );
      const PAPEL = 'rgb(233, 179, 194)';
      const TINTA = 'rgb(24, 17, 15)';
      expect(vistas.map((v) => v.href)).toEqual(ordem.map((c) => `/${c.slug}/`));
      for (const [i, v] of vistas.entries()) {
        const c = ordem[i]!;
        expect(v.lado, c.slug).toBe(c.side);
        expect([v.fundo, v.cor], c.slug).toEqual(c.side === 'A' ? [PAPEL, TINTA] : [TINTA, PAPEL]);
        expect(v.imagem, c.slug).toBe('none');
        expect(v.pecaDentro, c.slug).toBe(true);
        expect(v.inclinada, c.slug).toBe(false);
      }
      expect(Object.fromEntries(vistas.filter((v) => v.adesivo).map((v) => [v.href, v.adesivo]))).toEqual({
        '/transplanet/': 'Ouro',
        '/lispoa/': 'Bronze',
        '/piraque/': 'Shortlist',
      });
      // O adesivo: fundo do adesivo com tinta por cima; o vermelho nunca é letra.
      const adesivo = page.locator('[data-adesivo]').first();
      await expect(adesivo).toHaveCSS('background-color', 'rgb(240, 74, 58)');
      await expect(adesivo).toHaveCSS('color', TINTA);
    });
  }

  test('o link da capa diz o nome completo; fora dela, "Abrir faixa" e a categoria com a leitura', async ({ page }) => {
    await pronta(page, '/trabalhos/');
    const card = page.locator('[data-case-card]').first();
    await expect(card.getByRole('link')).toHaveCount(1);
    await expect(card.getByRole('link')).toHaveAccessibleName(
      /^A1 · The Seat Issue · Grupo Tigre · Projeto de curso, não veiculado · \d minutos? de leitura$/,
    );
    await expect(card.getByRole('heading', { level: 3 })).toHaveCount(1);
    await expect(card.locator('.capa__linha')).toHaveText('O design não termina na porta do banheiro.');
    await expect(card.locator('.capa__pe')).toContainText('Grupo Tigre · 2026 · Projeto de curso, não veiculado');
    const fora = card.locator('.capa-fora');
    await expect(fora).toContainText('Abrir faixa');
    // R18: o rótulo é link para o mesmo case, só para o mouse (fora do Tab e da árvore de acessibilidade).
    const abrir = fora.locator('[data-tira-da-capa]');
    await expect(abrir).toHaveAttribute('href', '/the-seat-issue/');
    await expect(abrir).toHaveAttribute('tabindex', '-1');
    await expect(abrir).toHaveAttribute('aria-hidden', 'true');
    await expect(fora.locator('[data-capa-leitura]')).toHaveText(/^Casa · \d min de leitura$/);
    // O premiado diz o prêmio no nome do link.
    await expect(page.locator('[data-case-card]').nth(2).getByRole('link')).toHaveAccessibleName(/^A3 · TransPlanet · .+ · Ouro · \d minutos? de leitura$/);
    // A LisPoa está sem linha (autoria em aberto): a capa não inventa uma.
    await expect(page.locator('[data-case-card]', { has: page.locator('a[href="/lispoa/"]') }).locator('.capa__linha')).toHaveCount(0);
    // Nenhuma duração sem "leitura".
    expect(await page.locator('main').innerText()).not.toMatch(/\b\d+ min\b(?! de leitura)/i);
  });

  for (const largura of [320, 375, 768, 1024, 1440]) {
    test(`${largura} px: o texto cabe na capa, nenhuma palavra do nome quebra e a linha tem até 3 linhas`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      for (const rota of ['/trabalhos/']) {
        await pronta(page, rota);
        const problemas = await page.locator('[data-capa]').evaluateAll((capas) => {
          const fora: string[] = [];
          for (const capa of capas) {
            const quem = capa.querySelector('a')!.getAttribute('href');
            const c = capa.getBoundingClientRect();
            if (capa.scrollWidth > capa.clientWidth + 1) fora.push(`${quem}: passa da largura`);
            for (const el of capa.querySelectorAll('.capa__topo, .capa__nome, .capa__linha, .capa__pe')) {
              const r = el.getBoundingClientRect();
              if (r.left < c.left - 0.5 || r.right > c.right + 0.5 || r.top < c.top - 0.5 || r.bottom > c.bottom + 0.5) {
                fora.push(`${quem}: ${el.className} sai da capa`);
              }
            }
            const a = capa.querySelector('.capa__nome a')!;
            const no = [...a.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim())!;
            for (const m of (no.textContent ?? '').matchAll(/\S+/g)) {
              const r = document.createRange();
              r.setStart(no, m.index!);
              r.setEnd(no, m.index! + m[0].length);
              if (new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size > 1) fora.push(`${quem}: "${m[0]}" quebra`);
            }
            const linha = capa.querySelector<HTMLElement>('.capa__linha');
            if (linha) {
              const s = getComputedStyle(linha);
              const linhas = Math.round(linha.getBoundingClientRect().height / parseFloat(s.lineHeight));
              if (linhas > 3) fora.push(`${quem}: linha em ${linhas} linhas`);
              if (parseFloat(s.fontSize) < 15) fora.push(`${quem}: linha com ${s.fontSize}`);
            }
            if (parseFloat(getComputedStyle(capa.querySelector('.capa__pe')!).fontSize) < 12) fora.push(`${quem}: pé menor que 12 px`);
          }
          return fora;
        });
        expect(problemas, rota).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), rota).toBeLessThanOrEqual(0);
      }
    });
  }

  for (const rota of ['/', '/trabalhos/'])
  test(`${rota} · foco de teclado na faixa: anel de 3 px, tinta no Lado A e papel no Lado B`, async ({ page }) => {
    await pronta(page, rota);
    for (const [slug, cor] of [
      [ladoA[0]!.slug, 'rgb(24, 17, 15)'],
      [ladoB[0]!.slug, 'rgb(233, 179, 194)'],
    ] as const) {
      // Em Todas as faixas, "Abrir faixa →" também leva ao case, mas fica fora do Tab.
      const link = page.locator(`[data-case-card] a[href="/${slug}/"]:not([data-tira-da-capa])`);
      await link.focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      await expect(link).toBeFocused();
      await expect(link).toHaveCSS('outline-style', 'solid');
      await expect(link).toHaveCSS('outline-width', '3px');
      await expect(link).toHaveCSS('outline-color', cor);
    }
  });

  test('a capa inteira leva ao case', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await pronta(page, '/trabalhos/');
    const capa = page.locator('[data-parede-capas] [data-capa]').nth(4);
    await capa.scrollIntoViewIfNeeded();
    const r = (await capa.boundingBox())!;
    // Um canto vazio da capa, longe do nome.
    await page.mouse.click(r.x + r.width - 24, r.y + r.height * 0.6);
    await expect(page).toHaveURL(new RegExp(`/${ordem[4]!.slug}/$`));
  });
});

test.describe('TRB-01 · Todas as faixas', () => {
  test('"Pode pular faixa.", a lista com linha, categoria, leitura e rótulo curto, e a parede de capas', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await pronta(page, '/trabalhos/');
    await expect(page.locator('h1')).toHaveText('Todas as faixas');
    await expect(page.locator('[data-pode-pular]')).toHaveText('Pode pular faixa.');
    await expect(page.locator('[data-pode-pular]')).toBeInViewport({ ratio: 1 });
    const texto = await page.locator('main').innerText();
    expect(texto).not.toMatch(/Seleção \//);
    expect(texto).not.toMatch(/tensão de partida/);

    const lista = page.getByRole('region', { name: 'Lista das faixas' });
    await expect(lista.getByRole('link')).toHaveCount(ordem.length);
    const primeira = lista.getByRole('link').first();
    await expect(primeira).toBeInViewport({ ratio: 1 });
    await expect(primeira).toHaveAccessibleName(
      // R18 (onda 6): a A1 tem "Os takes" no ar, e a lista avisa.
      /^A1 · The Seat Issue · O design não termina na porta do banheiro\. · Grupo Tigre · Casa · \d minutos? de leitura · Projeto de curso, não veiculado · com takes$/,
    );
    await expect(primeira.locator('[data-faixa-linha]')).toBeVisible();
    await expect(primeira.locator('[data-faixa-leitura]')).toContainText(/\d min de leitura/);
    await expect(primeira.locator('[data-faixa-rotulo]')).toHaveText('Projeto de curso, não veiculado');
    await expect(lista.getByRole('link', { name: /^A3 · TransPlanet · .* · Ouro$/ })).toHaveCount(1);
    for (const linha of await lista.locator('[data-faixa-rotulo]').allInnerTexts()) expect(linha.trim()).not.toBe('');

    // A parede: as doze capas numa grade só, depois da lista. Nada dos cards grandes da home.
    const parede = page.locator('[data-parede-capas]');
    await expect(parede.getByRole('heading', { level: 2 })).toHaveText('As capas');
    await expect(parede.locator('[data-capa]')).toHaveCount(ordem.length);
    const yLista = (await lista.boundingBox())!;
    const yParede = (await parede.boundingBox())!;
    expect(yParede.y).toBeGreaterThanOrEqual(yLista.y + yLista.height);
    // Compacta: três capas por linha no desktop.
    const tops = await parede.locator('[data-capa]').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(Math.ceil(ordem.length / 3));
  });

  // Bloco 2 (Prensa): com a peça 16:9 dentro, a capa do celular passa da largura em altura. O que
  // continua valendo é a "faixa": nenhum quadrado imposto, a altura é a do conteúdo (texto e peça),
  // sem sobra embaixo do pé.
  test('no celular a capa da parede vira faixa: a altura é a do conteúdo (texto e peça), sem quadrado imposto', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await pronta(page, '/trabalhos/');
    const medidas = await page.locator('[data-parede-capas] [data-capa]').evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        const dentro = e.querySelector('.capa__dentro')!;
        const pe = e.querySelector('.capa__pe')!.getBoundingClientRect();
        const s = getComputedStyle(e);
        const sobra = r.bottom - parseFloat(s.borderBottomWidth) - parseFloat(getComputedStyle(dentro).paddingBottom) - pe.bottom;
        return { proporcao: s.aspectRatio, sobra };
      }),
    );
    expect(medidas).toHaveLength(ordem.length);
    for (const m of medidas) {
      expect(m.proporcao).toBe('auto');
      expect(Math.abs(m.sobra)).toBeLessThanOrEqual(1);
    }
  });
});

test.describe('AC-02 · case, primeira tela, sem rolar', () => {
  for (const [largura, altura] of [
    [1440, 900],
    [390, 844],
  ] as const) {
    for (const c of ordem) {
      test(`${c.slug} em ${largura}×${altura}: código, nome, marca, papel e rótulo por extenso${largura < 768 ? '; 40% da peça principal' : ''}`, async ({ page }) => {
        await page.setViewportSize({ width: largura, height: altura });
        await pronta(page, `/${c.slug}/`);
        const m = await page.evaluate(() => {
          const barra = document.querySelector('#faixas-nav')!.getBoundingClientRect().top;
          const caixa = (q: string) => document.querySelector(q)!.getBoundingClientRect();
          const capa = caixa('[data-case-cover] img');
          return {
            barra,
            micro: document.querySelector('.cabeca__micro')!.textContent,
            microPe: caixa('.cabeca__micro').bottom,
            h1: document.querySelector('.cabeca h1')!.textContent,
            h1Pe: caixa('.cabeca h1').bottom,
            // O espaço antes do "·" é inquebrável (auditoria de 02/12): aqui conta como espaço comum.
            ficha: (document.querySelector('[data-ficha]') as HTMLElement).innerText.replaceAll('\u00a0', ' '),
            fichaPe: caixa('[data-ficha]').bottom,
            peca: Math.max(0, Math.min(capa.bottom, barra) - Math.max(capa.top, 0)) / capa.height,
          };
        });
        // Código da faixa e nome.
        expect(m.micro).toBe(`Lado ${c.side} · Faixa ${code(c)}`);
        expect(m.h1).toBe(c.nome);
        // Marca, papel e rótulo por extenso: tudo na linha de ficha.
        expect(m.ficha).toContain(c.label);
        expect(m.ficha).toContain(String(c.year));
        expect(m.ficha).toMatch(/\S+ · .+ · \d{4}/);
        // Tudo acima da barra das faixas, sem rolar.
        for (const pe of [m.microPe, m.h1Pe, m.fichaPe]) expect(pe).toBeLessThanOrEqual(m.barra);
        // No celular, pelo menos 40% da peça principal à vista.
        if (largura < 768) expect(m.peca).toBeGreaterThanOrEqual(0.4);
      });
    }
  }
});

test.describe('AC-07 · um nome público por faixa', () => {
  test('capa-single, lista, cabeçalho, barra, card do fim, aba, caminho e llms.txt dizem o mesmo nome', async ({ page, request }) => {
    test.setTimeout(120_000);
    const llms = await (await request.get('/llms.txt')).text();
    await pronta(page, '/');
    const capasHome = await page.locator('[data-case-card] .muro__nome a').evaluateAll((els) =>
      els.map((a) => [...a.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim())!.textContent!.trim()),
    );
    await pronta(page, '/trabalhos/');
    const lista = await page.locator('[data-faixa-nome]').allInnerTexts();
    const capasParede = await page.locator('[data-parede-capas] .capa__nome a').evaluateAll((els) =>
      els.map((a) => [...a.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim())!.textContent!.trim()),
    );
    const nomes = ordem.map((c) => c.nome);
    expect(capasHome).toEqual(nomes);
    expect(capasParede).toEqual(nomes);
    // A lista sobe para caixa-alta no CSS; o texto do HTML é o mesmo.
    expect(lista.map((t) => t.replace(/\s+/g, ' ').trim().toLowerCase())).toEqual(nomes.map((n) => n.toLowerCase()));

    for (const [i, c] of ordem.entries()) {
      await pronta(page, `/${c.slug}/`);
      // Cabeçalho, aba e caminho (JSON-LD).
      await expect(page.locator('.cabeca h1')).toHaveText(c.nome);
      // A aba é o seoTitle do frontmatter (SEO, 03/12/2026) e começa pelo nome público.
      expect(c.seoTitle.startsWith(c.nome), c.slug).toBe(true);
      await expect(page).toHaveTitle(c.seoTitle);
      const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).flatMap((b) => JSON.parse(b) as Record<string, unknown>[]);
      const obra = ld.find((x) => x['@type'] === 'CreativeWork')!;
      expect(obra.name).toBe(c.nome);
      expect(obra).not.toHaveProperty('alternateName');
      const caminho = ld.find((x) => x['@type'] === 'BreadcrumbList') as { itemListElement: { name: string }[] };
      expect(caminho.itemListElement.at(-1)!.name).toBe(c.nome);
      // Barra e card do fim: a anterior e a próxima pelo nome público.
      const barra = page.getByRole('navigation', { name: 'Faixas' });
      const fim = page.getByRole('navigation', { name: 'Fim da faixa' });
      const anterior = ordem[i - 1];
      const proxima = ordem[i + 1];
      if (anterior) {
        await expect(barra.getByRole('link', { name: `Faixa anterior: ${code(anterior)} · ${anterior.nome}`, exact: true })).toHaveCount(1);
        await expect(fim.getByRole('link', { name: `Faixa anterior: ${code(anterior)} · ${anterior.nome}`, exact: true })).toHaveCount(1);
      }
      if (proxima) {
        await expect(barra.getByRole('link', { name: `Próxima: ${code(proxima)} · ${proxima.nome}`, exact: true })).toHaveCount(1);
        await expect(fim.getByRole('link', { name: new RegExp(`^Próxima faixa · ${code(proxima)} ${escapeRe(proxima.nome)}`) })).toHaveCount(1);
      }
      // llms.txt: uma entrada por faixa, com o código e o nome público como texto do link (META-04).
      expect(llms).toContain(`- [${code(c)} · ${c.nome}](https://igornoliv.com/${c.slug}/)`);
    }
  });

  test('os nomes antigos de trabalho não aparecem na navegação nem no llms.txt', async ({ page, request }) => {
    const antigos = ['Petlove Rent-a-Pet', 'GEICO chega ao Brasil', 'Hotmart Launchpad:', 'Liquid Death chega ao Brasil', 'Dupla Surpresa… de novo', 'Transform the space between', 'Signal from 2047'];
    const llms = await (await request.get('/llms.txt')).text();
    for (const a of antigos) expect(llms, a).not.toContain(a);
    for (const rota of ['/', '/trabalhos/']) {
      await pronta(page, rota);
      const texto = await page.locator('main').innerText();
      for (const a of antigos) expect(texto.toLowerCase(), `${rota}: ${a}`).not.toContain(a.toLowerCase());
    }
    await pronta(page, '/petfishing/');
    for (const nav of ['Faixas', 'Fim da faixa']) {
      const texto = await page.getByRole('navigation', { name: nav }).innerText();
      for (const a of antigos) expect(texto.toLowerCase(), `${nav}: ${a}`).not.toContain(a.toLowerCase());
    }
  });

  test('o card do fim mostra o nome e a linha da faixa seguinte, não dois nomes', async ({ page }) => {
    await pronta(page, `/${a1.slug}/`);
    const card = page.getByRole('navigation', { name: 'Fim da faixa' }).locator('[data-faixa-link="proxima"]');
    await expect(card).toContainText('Petfishing');
    await expect(card).toContainText('Pet não é acessório de perfil.');
    await expect(card).not.toContainText('Rent-a-Pet');
  });
});

test.describe('AC-11 · zoom de 400% em 1280×1024 (tela de 320×256)', () => {
  // O zoom do navegador encolhe a tela em px de CSS: 1280×1024 a 400% vale 320×256; a 200%, 640×512.
  const zoom = (fator: number) => ({ viewport: { width: 1280 / fator, height: 1024 / fator }, deviceScaleFactor: fator });

  for (const fator of [2, 4]) {
    test(`a ${fator * 100}%: o texto da capa-single cresce com o zoom e não corta`, async ({ browser }) => {
      const medir = async (opts: { viewport: { width: number; height: number }; deviceScaleFactor: number }) => {
        const contexto = await browser.newContext(opts);
        const page = await contexto.newPage();
        const saida = [];
        for (const rota of ['/trabalhos/']) {
          await page.goto(rota);
          await page.evaluate(() => document.fonts.ready);
          saida.push(
            ...(await page.locator('[data-capa]').evaluateAll((capas, escala) =>
              capas.map((capa) => {
                const c = capa.getBoundingClientRect();
                const dentro = [...capa.querySelectorAll('.capa__topo, .capa__nome, .capa__linha, .capa__pe')].every((el) => {
                  const r = el.getBoundingClientRect();
                  return r.left >= c.left - 0.5 && r.right <= c.right + 0.5 && r.top >= c.top - 0.5 && r.bottom <= c.bottom + 0.5;
                });
                const corpo = (q: string) => (capa.querySelector(q) ? parseFloat(getComputedStyle(capa.querySelector(q)!).fontSize) * escala : null);
                return {
                  dentro,
                  corta: getComputedStyle(capa).overflow !== 'visible' || capa.scrollWidth > capa.clientWidth + 1,
                  nome: corpo('.capa__nome')!,
                  linha: corpo('.capa__linha'),
                  pe: corpo('.capa__pe')!,
                };
              }),
              opts.deviceScaleFactor,
            )),
          );
          expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
        }
        await contexto.close();
        return saida;
      };
      const normal = await medir(zoom(1));
      const ampliada = await medir(zoom(fator));
      expect(ampliada).toHaveLength(normal.length);
      expect(ampliada.length).toBe(ordem.length);
      const grandes: number[] = [];
      for (const [i, a] of ampliada.entries()) {
        const n = normal[i]!;
        expect(a.dentro, `capa ${i}`).toBe(true);
        expect(a.corta, `capa ${i}`).toBe(false);
        // Em pixel de tela, tudo fica maior do que a 100%: o nome, a linha e o pé.
        // O nome cresce pelo menos 1,2 vez, como antes da onda 4. Exceção (HOM-06, ruling no
        // relato do e3): capa grande, com nome de 48 px ou mais a 100% (a A1 e a A2 da home).
        // Esse nome mede pela capa, e a capa já enche a coluna; com zoom ele não pode encolher na
        // tela e nunca fica abaixo de 20 px de CSS. A linha e o pé, que são texto de leitura,
        // seguem crescendo 1,5 vez em toda capa.
        if (n.nome >= 48) {
          grandes.push(i);
          expect(a.nome, `nome ${i} (capa grande)`).toBeGreaterThan(n.nome);
          expect(a.nome / fator, `nome ${i} em px de CSS`).toBeGreaterThanOrEqual(20);
        } else expect(a.nome, `nome ${i}`).toBeGreaterThan(n.nome * 1.2);
        if (a.linha && n.linha) expect(a.linha, `linha ${i}`).toBeGreaterThan(n.linha * 1.5);
        expect(a.pe, `pé ${i}`).toBeGreaterThan(n.pe * 1.5);
      }
    });
  }

  test('a 400%, no case: a barra deixa de ser fixa, e nenhum link com foco fica escondido nem coberto', async ({ browser }) => {
    test.setTimeout(90_000);
    const contexto = await browser.newContext(zoom(4));
    const page = await contexto.newPage();
    await page.goto(`/${ordem[1]!.slug}/`);
    await page.evaluate(() => document.fonts.ready);
    expect(await page.locator('#faixas-nav').evaluate((el) => getComputedStyle(el).position)).toBe('static');
    let conferidos = 0;
    const escondidos: string[] = [];
    for (let i = 0; i < 45; i++) {
      await page.keyboard.press('Tab');
      const m = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return null;
        const x = Math.min(Math.max(r.left + r.width / 2, 1), innerWidth - 1);
        const y = Math.min(Math.max(r.top + Math.min(r.height / 2, 12), 1), innerHeight - 1);
        const topo = document.elementFromPoint(x, y);
        return {
          quem: (el.textContent ?? '').trim().slice(0, 30) || el.tagName,
          naTela: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth,
          coberto: !(topo && (el.contains(topo) || topo.contains(el))),
        };
      });
      if (!m) continue;
      conferidos++;
      if (!m.naTela || m.coberto) escondidos.push(`${m.quem}: ${m.naTela ? 'coberto' : 'fora da tela'}`);
    }
    expect(escondidos).toEqual([]);
    expect(conferidos).toBeGreaterThan(20);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await contexto.close();
  });

  test('a 400%, na home: a capa não corta nem rola para o lado, e o link da A1 segue com 44 px', async ({ browser }) => {
    const contexto = await browser.newContext(zoom(4));
    const page = await contexto.newPage();
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    const cta = page.locator('[data-capa-cta]');
    const r = (await cta.boundingBox())!;
    expect(r.height).toBeGreaterThanOrEqual(44);
    expect(r.x + r.width).toBeLessThanOrEqual(320);
    const logo = (await page.locator('[data-capa-logo]').evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getBoundingClientRect().right;
    }));
    expect(logo).toBeLessThanOrEqual(320 - 16 + 0.5);
    await contexto.close();
  });
});

test.describe('NAV-07 · "Trabalhos" marcado nos cases', () => {
  test('num case, Trabalhos fica marcado para quem vê e para quem ouve, com o sublinhado inteiro', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await pronta(page, `/${a1.slug}/`);
    const nav = page.getByRole('navigation', { name: 'Principal' });
    const item = nav.getByRole('link', { name: 'Trabalhos' });
    await expect(item).toHaveAttribute('aria-current', 'true');
    await expect(nav.locator('[aria-current]')).toHaveCount(1);
    // Um sublinhado só, do número ao fim do rótulo: quem decora é um elemento, com o texto inteiro.
    const m = await item.evaluate((a) => {
      const decorados = [...a.querySelectorAll('*')].filter((el) => getComputedStyle(el).textDecorationLine.includes('underline') && !el.parentElement!.closest('a *'));
      const alvo = decorados[0] as HTMLElement | undefined;
      return { quantos: decorados.length, texto: alvo?.textContent?.replace(/\s+/g, ' ').trim(), largura: alvo?.getBoundingClientRect().width, link: a.getBoundingClientRect().width };
    });
    expect(m.quantos).toBe(1);
    expect(m.texto).toBe('01 Trabalhos');
    expect(m.largura!).toBeGreaterThanOrEqual(m.link - 1);
    // Os outros dois não levam sublinhado.
    for (const outro of ['Sobre', 'Contato']) {
      expect(await nav.getByRole('link', { name: outro }).evaluate((a) => [...a.querySelectorAll('*')].some((el) => getComputedStyle(el).textDecorationLine.includes('underline')))).toBe(false);
    }
  });

  test('no menu do celular, aberto num case, Trabalhos também vem marcado', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await pronta(page, `/${a1.slug}/`);
    await page.locator('[data-menu-ready]').waitFor({ state: 'attached' });
    await page.getByRole('button', { name: 'Menu' }).click();
    const dialogo = page.getByRole('dialog', { name: 'Menu' });
    await expect(dialogo.locator('[aria-current]')).toHaveCount(1);
    await expect(dialogo.getByRole('link', { name: 'Trabalhos' })).toHaveAttribute('aria-current', 'true');
  });
});

test.describe('D17 (a) · a fórmula de crédito no fim do bloco dos takes', () => {
  test('The Seat Issue: a fórmula fecha o bloco, depois do contador, com a direção de arte', async ({ page }) => {
    await pronta(page, '/the-seat-issue/');
    const takes = page.getByRole('region', { name: 'Os takes' });
    const formula = takes.locator('[data-formula]');
    await expect(formula).toHaveText('Escrita, cortada e defendida por Igor Oliveira. Direção de arte: Estela Alves.');
    await formula.scrollIntoViewIfNeeded();
    await expect(formula).toBeVisible();
    // É o último elemento do bloco dos takes, depois do contador.
    expect(await takes.evaluate((el) => el.lastElementChild?.hasAttribute('data-formula'))).toBe(true);
    expect(await takes.evaluate((el) => el.lastElementChild?.previousElementSibling?.className)).toBe('takes__contador');
    // Caixa de frase, Archivo, uma fonte só. O narrador não fala neste bloco.
    await expect(formula).toHaveCSS('text-transform', 'none');
    expect(await formula.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/^"?Archivo/);
    await expect(takes.locator('[data-narrador]')).toHaveCount(0);
    await expect(takes.locator('[data-take-dupla]')).toHaveCount(0);
  });

  test('a fórmula só aparece onde os takes são só do Igor: The Seat Issue e Liquid Death', async ({ page }) => {
    test.setTimeout(90_000);
    for (const rota of ['/', '/trabalhos/', '/sobre/', '/contato/', ...ordem.filter((c) => !['the-seat-issue', 'liquid-death'].includes(c.slug)).map((c) => `/${c.slug}/`)]) {
      await page.goto(rota);
      await expect(page.locator('[data-formula]'), rota).toHaveCount(0);
      expect(await page.locator('body').innerText(), rota).not.toMatch(/defendida por/i);
    }
  });
});
