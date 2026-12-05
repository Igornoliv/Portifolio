import { expect, test, type Page } from '@playwright/test';
import { ENDERECO_MAX } from '../../src/lib/perdido';
import { palavrasProibidas } from '../../src/lib/vocabulario';
import { allCases, allRoutes } from './routes';

/**
 * Onda 4, no navegador: a home inteira (MOM-01, HOM-03, HOM-09 a HOM-14, TC-03), "A ideia" antes
 * da peça no celular (R6), o Contato (CTT-01 a CTT-03), o 404 (404-02) e a trava de vocabulário
 * lida da página pronta (VOC-01). O Sobre tem arquivo próprio (sobre.spec.ts).
 */

// A copy esperada, escrita aqui de novo de propósito: src/content/site.ts lê import.meta.env (não
// carrega fora do Astro), e o teste confere o que foi ao ar contra o que a onda decidiu.
const site = { email: 'oliveiraigor54@gmail.com', tagline: 'Prestando atenção desde 1997. Às vezes dá campanha.' };
const capa = {
  comece: 'Comece pela',
  podePular: 'Pode pular faixa.',
};
const colofao = {
  titulo: 'Nota da capa',
  sobreAHomenagem: 'sobre a homenagem',
  nota: 'O nome é meu. Homenagem declarada a IGOR (2019), de Tyler, the Creator. Sem relação com o artista, a gravadora ou as marcas dele.',
  prensagem: 1,
  cookies: 'Esta pasta não usa cookies.',
};
const faixas = { viraDisco: 'ELE VIRA O DISCO.', fechaCaderno: 'ELE FECHA O CADERNO. QUASE.' };
const home = { porOndePassei: 'Por onde passei', bonus: 'Faixas bônus' };
const contato = {
  h1: 'Bora fazer alguma coisa?',
  apoio: 'Freela, vaga ou campanha. Me escreve.',
  copiar: 'Copiar e-mail',
  copiado: 'Copiado. O primeiro take é seu.',
};
const perdido = {
  aba: 'Take perdido',
  h1: 'Esse take não entrou',
  apoio: 'O endereço que você digitou ficou no caderno.',
  narrador: 'ELE RISCA ESSA TAMBÉM.',
};

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`;
};
const TINTA = rgb('#18110F');
const PAPEL = rgb('#E9B3C2');

async function semRolagemLateral(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}

// ------------------------------------------------------------------------------------------------
// MOM-01 · a manchete se reescreve
// ------------------------------------------------------------------------------------------------
// MOM-01 (a manchete que se reescrevia) saiu com a capa riscada, no briefing de 30/11.

test.describe('TC-03 · IGOR✳ como logotipo desenhado', () => {
  for (const largura of [320, 375, 768, 1440]) {
    test(`${largura} px: uma linha só, na largura da capa, sem rolagem lateral`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 800 });
      await page.goto('/');
      const logo = page.locator('[data-capa-logo] [data-logotipo]');
      await expect(logo).toHaveAttribute('role', 'img');
      await expect(logo).toHaveAccessibleName('IGOR');
      const caixa = (await logo.boundingBox())!;
      const marca = (await page.locator('[data-capa-logo] > svg:not([data-logotipo])').boundingBox())!;
      const capaHome = (await page.locator('[data-capa-home]').boundingBox())!;
      // O ✳ fica ao lado das letras, na mesma linha, e os dois juntos enchem a capa.
      expect(marca.y).toBeLessThan(caixa.y + caixa.height);
      expect(marca.x).toBeGreaterThanOrEqual(caixa.x + caixa.width - 1);
      expect(marca.x + marca.width).toBeLessThanOrEqual(capaHome.x + capaHome.width + 1);
      // Enche a capa até 58rem (928 px); daí para cima sobra o canto do adesivo do prêmio.
      expect(caixa.width + marca.width).toBeGreaterThan(Math.min(capaHome.width * 0.9, 900));
      // Desenho, não letra: nenhum texto dentro.
      expect((await logo.textContent())!.trim()).toBe('');
      await semRolagemLateral(page);
    });
  }
});

test('HOM-03 e AC-12: "Nota da capa" leva ao colofão, com a homenagem declarada, a uma ação da primeira tela', async ({ page }) => {
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
    [360, 740],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    const nota = page.locator('[data-nota-da-capa]');
    await expect(nota).toBeInViewport({ ratio: 1 });
    await expect(nota).toHaveAccessibleName(`${colofao.titulo} ${colofao.sobreAHomenagem}`);
    const caixa = (await nota.boundingBox())!;
    expect(caixa.height).toBeGreaterThanOrEqual(24);
    expect(caixa.width).toBeGreaterThanOrEqual(24);
    await nota.click();
    await expect(page).toHaveURL(/#colofao$/);
    await expect(page.locator('#colofao [data-colofao-nota]')).toBeInViewport();
    await expect(page.locator('#colofao [data-colofao-nota]')).toHaveText(colofao.nota);
  }
  // Nenhuma linha de crédito na capa.
  await expect(page.locator('[data-capa-home]')).not.toContainText(/Conceito e redação/i);
});

// ------------------------------------------------------------------------------------------------
// HOM-09 a HOM-14 · do Lado B ao rodapé
// ------------------------------------------------------------------------------------------------
test.describe('home · do Lado B ao rodapé', () => {
  test('HOM-09: entre os lados, a fala "ELE VIRA O DISCO.", lida pelo leitor de tela, e o Lado B em negativo', async ({ page }) => {
    await page.goto('/');
    const fala = page.locator('.fala-entre-lados');
    await expect(fala).toHaveText(faixas.viraDisco);
    await expect(fala).not.toHaveAttribute('aria-hidden', 'true');
    // Fica entre as duas seções.
    const ordem = await page.evaluate(() => {
      const a = document.querySelector('[data-lado-disco="A"]')!;
      const f = document.querySelector('.fala-entre-lados')!;
      const b = document.querySelector('[data-lado-disco="B"]')!;
      const depois = (x: Element, y: Element) => !!(x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING);
      return depois(a, f) && depois(f, b);
    });
    expect(ordem).toBe(true);
    // Lado B: fundo tinta, letra rosa, anel de foco claro. Lado A: papel.
    const capasB = page.locator('[data-lado-disco="B"] [data-muro="B"]');
    expect(await capasB.count()).toBe(allCases().filter((c) => !c.draft && c.side === 'B').length);
    for (const capaB of await capasB.all()) {
      const cor = await capaB.evaluate((el) => ({ fundo: getComputedStyle(el).backgroundColor, letra: getComputedStyle(el).color }));
      expect(cor).toEqual({ fundo: TINTA, letra: PAPEL });
      await expect(capaB).toHaveAttribute('data-surface', 'ink');
    }
    const fundoA = await page.locator('[data-lado-disco="A"] [data-muro="A"]').first().evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(fundoA).not.toBe(TINTA);
  });

  for (const largura of [1440, 1024, 768]) {
    test(`HOM-06 e HOM-09 em ${largura} px: nenhuma fileira do muro termina com buraco`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto('/');
      for (const lado of ['A', 'B']) {
        const grade = page.locator(`[data-lado-disco="${lado}"] [data-muro-lado]`);
        const fimDaGrade = await grade.evaluate((el) => el.getBoundingClientRect().right);
        const linhas = await grade.locator(':scope > *').evaluateAll((els) => {
          const porLinha = new Map<number, number>();
          for (const el of els) {
            const r = el.getBoundingClientRect();
            const y = Math.round(r.top);
            porLinha.set(y, Math.max(porLinha.get(y) ?? 0, r.right));
          }
          return [...porLinha.values()];
        });
        for (const direita of linhas) expect(Math.abs(direita - fimDaGrade)).toBeLessThanOrEqual(1);
      }
    });
  }

  test('HOM-11: "Por onde passei" só com período, função e categoria; sem marca, logo, número de alcance ou amostra', async ({ page }) => {
    await page.goto('/');
    const bloco = page.locator('[data-ja-foi]');
    await expect(bloco.getByRole('heading', { level: 2 })).toHaveText(home.porOndePassei);
    const linhas = bloco.locator('.ja-foi__lista li');
    expect(await linhas.count()).toBeGreaterThan(0);
    // O período do bloco é calculado da lista, sem a contagem de sessões (R13).
    const anos = (await bloco.locator('.ja-foi__periodo').allTextContents()).flatMap((p) => (p.match(/\d{4}/g) ?? []).map(Number));
    await expect(bloco.locator('[data-ja-foi-conta]')).toHaveText(`${Math.min(...anos)} a ${Math.max(...anos)}`);
    await expect(bloco.locator('img, svg, iframe, video')).toHaveCount(0);
    const texto = (await bloco.innerText()).toLowerCase();
    // Sem casa nem marca pelo nome (D11) e sem número de alcance.
    for (const nome of ['saliva', 'suno', 'wmccann', 'ogilvy', 'vivo', 'heineken', 'amstel', 'samsung', 'motorola', 'tim ']) {
      expect(texto, nome).not.toContain(nome);
    }
    expect(texto).not.toMatch(/\b(mil|milh|views|visualiza|seguidores|alcance|impress)/);
    expect(texto).not.toMatch(/\d+\s?%/);
    // Uma saída só, para as sessões do Sobre; depois do Lado B. As bônus saíram da home (Bloco 8).
    await expect(bloco.getByRole('link')).toHaveCount(1);
    await expect(bloco.getByRole('link')).toHaveAttribute('href', '/sobre/#sessoes');
    const ordem = await page.evaluate(() => {
      const depois = (x: Element, y: Element) => !!(x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING);
      const b = document.querySelector('[data-lado-disco="B"]')!;
      const j = document.querySelector('[data-ja-foi]')!;
      return depois(b, j) && !document.querySelector('[data-bonus]');
    });
    expect(ordem).toBe(true);
    await page.goto('/sobre/#sessoes');
    await expect(page.locator('#sessoes')).toBeInViewport();
  });

  for (const largura of [1440, 375]) {
    test(`HOM-10 em ${largura} px: a frase da bônus em display, do tamanho de um h3 para cima; nome e marca pequenos`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 800 });
      await page.goto('/trabalhos/');
      const bonus = page.locator('[data-bonus]');
      await expect(bonus.getByRole('heading', { level: 2 })).toHaveText(home.bonus);
      const h3Token = await page.evaluate(() => {
        const p = document.createElement('p');
        p.style.fontSize = 'var(--text-h3)';
        document.body.append(p);
        const px = parseFloat(getComputedStyle(p).fontSize);
        p.remove();
        return px;
      });
      const frases = bonus.locator('[data-bonus-frases] li');
      expect(await frases.count()).toBeGreaterThan(0);
      for (const f of await frases.all()) {
        const s = await f.evaluate((el) => ({ px: parseFloat(getComputedStyle(el).fontSize), peso: Number(getComputedStyle(el).fontWeight) }));
        expect(s.px).toBeGreaterThanOrEqual(h3Token - 0.01);
        expect(s.peso).toBeGreaterThanOrEqual(800);
      }
      // O nome da bônus é h3 de verdade, mas pequeno e em 700.
      const nomes = bonus.getByRole('heading', { level: 3 });
      expect(await nomes.count()).toBe(await bonus.locator('[data-bonus-faixa]').count());
      const cabeca = await nomes.first().evaluate((el) => ({ px: parseFloat(getComputedStyle(el).fontSize), peso: getComputedStyle(el).fontWeight }));
      expect(cabeca.px).toBeLessThanOrEqual(16);
      expect(cabeca.peso).toBe('700');
      // R16: o tipo sai do cabeçalho quando o crédito já diz ("spot de rádio", "exercício de títulos").
      for (const c of await bonus.locator('.bonus__cabeca').allInnerTexts()) {
        expect(c.trim()).not.toMatch(/· (spot|títulos|roteiro)$/);
      }
      // Roteiro em formato de roteiro (CASE-08): Courier Prime, 17 px, quem fala em negrito.
      const roteiro = bonus.locator('[data-roteiro]').first();
      const fonte = await roteiro.evaluate((el) => ({ familia: getComputedStyle(el).fontFamily, px: getComputedStyle(el).fontSize }));
      expect(fonte.familia).toMatch(/Courier Prime/);
      expect(fonte.px).toBe('17px');
      expect(await roteiro.locator('b').count()).toBeGreaterThan(0);
      // Sem subtítulo antigo e sem StepSafe.
      await expect(bonus).not.toContainText('o redator na frase');
      await expect(bonus).not.toContainText(/stepsafe/i);
      await semRolagemLateral(page);
    });
  }

  test('HOM-10 em 1440 px: com número ímpar de bônus, a última ocupa as duas colunas (sem buraco ao lado)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/trabalhos/');
    const listas = await page.locator('[data-bonus] .bonus__lista').evaluateAll((ls) =>
      ls.map((l) => {
        const itens = [...l.children].map((li) => li.getBoundingClientRect());
        const caixa = l.getBoundingClientRect();
        return { n: itens.length, largura: caixa.width, ultima: itens.at(-1)!.width, primeira: itens[0]!.width };
      }),
    );
    expect(listas.length).toBeGreaterThan(0);
    for (const l of listas) {
      if (l.n % 2 === 1) expect(l.ultima).toBeGreaterThan(l.largura - 2);
      else expect(l.ultima).toBeLessThan(l.largura / 2);
      if (l.n > 1) expect(l.primeira).toBeLessThan(l.largura / 2);
    }
  });

  // Decisão do Igor (Bloco 4): as bônus ficam todas abertas, sem accordion, em qualquer largura.
  test('HOM-10: fichas sempre abertas, sem accordion, em 1440, 820, 390 e 320', async ({ page }) => {
    for (const [w, h] of [[1440, 900], [820, 1180], [390, 844], [320, 640]] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/trabalhos/');
      await expect(page.locator('[data-bonus] :is(details, summary)'), `${w}`).toHaveCount(0);
      const fichas = await page.locator('[data-bonus-faixa]').all();
      expect(fichas.length, `${w}`).toBeGreaterThan(0);
      for (const f of fichas) {
        await f.scrollIntoViewIfNeeded();
        await expect(f, `${w}`).toBeVisible();
        await expect(f.locator('[data-bonus-frases] li, [data-roteiro] li').first(), `${w}`).toBeVisible();
        await expect(f.locator('[data-bonus-selo]'), `${w}`).toBeVisible();
      }
    }
  });

  test('HOM-12: um fechamento só, com a fala, a pergunta do Igor em três linhas, "Contato →" e o e-mail', async ({ page }) => {
    await page.goto('/');
    const fim = page.locator('[data-fim-do-disco]');
    await expect(fim).toHaveCount(1);
    await expect(fim.locator('[data-narrador]')).toHaveText(faixas.fechaCaderno);
    const linhas = fim.locator('[data-pergunta-fim] > span');
    await expect(linhas).toHaveText(['Tentei riscar mais uma.', 'Não deu.', 'Quer saber qual?']);
    await expect(fim.getByRole('link', { name: 'Contato' })).toHaveAttribute('href', '/contato/');
    await expect(fim.getByRole('link', { name: site.email })).toHaveAttribute('href', `mailto:${site.email}`);
    // O bloco "Sobre" antigo e os fechamentos do rodapé saíram.
    const corpo = await page.locator('body').innerText();
    expect(corpo).not.toMatch(/Fim do lado B/i);
    expect(corpo).not.toMatch(/Começo de uma conversa/i);
    // O e-mail aparece uma vez só na home: o rodapé não repete.
    expect(corpo.split(site.email).length - 1).toBe(1);
  });

  test('HOM-13 e HOM-14: rodapé com a frase, o colofão, as licenças, a linha dos cookies e um contador só, calculado', async ({ page }) => {
    await page.goto('/trabalhos/');
    const rodape = page.locator('footer');
    await expect(rodape.locator('[data-rodape-frase]')).toHaveText(site.tagline);
    await expect(rodape.locator('#colofao')).toContainText(colofao.nota);
    await expect(rodape.locator('[data-cookies]')).toHaveText(colofao.cookies);
    const publicadas = allCases().filter((c) => !c.draft).length;
    await expect(rodape.locator('[data-prensagem]')).toHaveText(`${colofao.prensagem}ª prensagem · ${publicadas} faixas`);
    // O IGOR✳ do pé é enfeite: escondido do leitor de tela e sem nada focável dentro.
    const logo = rodape.locator('[data-rodape-logo]');
    await expect(logo).toHaveAttribute('aria-hidden', 'true');
    await expect(logo.locator('a, button, [tabindex]')).toHaveCount(0);
    // As licenças das fontes vão junto com o site.
    for (const arquivo of ['/fonts/OFL-archivo.txt', '/fonts/OFL-courier-prime.txt']) {
      await expect(rodape.locator(`a[href="${arquivo}"]`)).toHaveCount(1);
      const r = await page.request.get(arquivo);
      expect(r.status()).toBe(200);
      expect(await r.text()).toContain('SIL OPEN FONT LICENSE');
    }
    // Nenhuma fórmula de crédito no rodapé.
    await expect(rodape).not.toContainText(/Escrita, cortada e defendida/);
  });

  test('HOM-14: os contadores antigos saíram ("Vol. 01", "Seleção / 01 a NN")', async ({ page }) => {
    for (const rota of ['/', '/trabalhos/']) {
      await page.goto(rota);
      const corpo = await page.locator('body').innerText();
      expect(corpo).not.toMatch(/Vol\.\s*01/i);
      expect(corpo).not.toMatch(/Seleção\s*\//i);
      await expect(page.locator('[data-prensagem]')).toHaveCount(1);
    }
  });

  // Com as fotos nas capas (briefing de 30/11) o celular passou de 10 para ~11,3 telas: o teto do
  // celular subiu para 12. Com doze cases (02/12) foi a 13,5; com o muro de títulos (02/12) voltou a 12.
  test('AC-13 da home: até 7 telas em 1440×900 e até 12 em 390×844 (muro, 02/12)', async ({ page }) => {
    for (const [w, h, max] of [
      [1440, 900, 7],
      [390, 844, 12],
    ] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      const telas = await page.evaluate(() => document.documentElement.scrollHeight / innerHeight);
      expect(telas, `${w}×${h}`).toBeLessThanOrEqual(max);
    }
  });
});

test('AC-13 dos cases: até 10,75 telas em 1440×900 e até 11,25 em 390×844 (teto novo, 02/12)', async ({ page }) => {
  test.setTimeout(120_000);
  for (const [w, h, max] of [[1440, 900, 10.75], [390, 844, 11.25]] as const) {
    await page.setViewportSize({ width: w, height: h });
    for (const c of allCases().filter((x) => !x.draft)) {
      await page.goto(`/${c.slug}/`);
      await page.evaluate(() => document.fonts.ready);
      const telas = await page.evaluate(() => document.documentElement.scrollHeight / innerHeight);
      expect(telas, `${c.slug} em ${w}×${h}`).toBeLessThanOrEqual(max);
    }
  }
});

test('TRB-03: "Pode pular faixa." numa linha só, em Archivo, acima da lista', async ({ page }) => {
  for (const largura of [320, 1440]) {
    await page.setViewportSize({ width: largura, height: 800 });
    await page.goto('/trabalhos/');
    const frase = page.getByText(capa.podePular, { exact: true });
    await expect(frase).toBeVisible();
    const s = await frase.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { linhas: Math.round(r.height / parseFloat(cs.lineHeight)), familia: cs.fontFamily, y: r.top };
    });
    expect(s.linhas).toBe(1);
    expect(s.familia).toMatch(/Archivo/);
    const lista = (await page.locator('#faixas').boundingBox())!;
    expect(s.y).toBeLessThan(lista.y);
  }
});

// ------------------------------------------------------------------------------------------------
// R6 · "A ideia" antes da peça, no celular
// ------------------------------------------------------------------------------------------------
test.describe('R6 · "A ideia" em uma linha antes da peça principal', () => {
  const comCinta = '/the-seat-issue/';

  test('celular: a ideia vem depois do título e antes da peça, e não se repete na cinta', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(comCinta);
    const ideia = page.locator('[data-ideia-antes]');
    await expect(ideia).toBeVisible();
    await expect(ideia).toContainText('A ideia');
    const yIdeia = (await ideia.boundingBox())!;
    const yTitulo = (await page.getByRole('heading', { level: 1 }).boundingBox())!;
    const yPeca = (await page.locator('header.cabeca [data-case-cover]').boundingBox())!;
    expect(yIdeia.y).toBeGreaterThan(yTitulo.y + yTitulo.height - 1);
    expect(yIdeia.y + yIdeia.height).toBeLessThanOrEqual(yPeca.y + 1);
    // A cinta segue com o problema e o papel; a ideia some dela (não se lê duas vezes).
    await expect(page.locator('[data-cinta] [data-cinta-ideia]')).toBeHidden();
    await expect(page.locator('[data-cinta]')).toBeVisible();
    // AC-02: a peça principal ainda aparece na primeira tela.
    await expect(page.locator('header.cabeca [data-case-cover] img').first()).toBeInViewport();
    await semRolagemLateral(page);
  });

  // A peça principal manda (R6, "se a peça sair da primeira tela..."): a linha só sobe para antes
  // dela quando a tela tem altura (45rem para cima). Em tela baixa a ideia fica na cinta, logo
  // depois da peça, e o cabeçalho aperta os respiros. Em qualquer caso a ideia se lê uma vez só e
  // o AC-02 (40% da peça acima da barra fixa) vale nas doze faixas.
  for (const [largura, altura] of [
    [390, 844],
    [360, 740],
    [375, 667],
    [320, 640],
  ] as const) {
    test(`${largura}×${altura}: nas doze faixas, 40% da peça principal na primeira tela e a ideia lida uma vez só`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.setViewportSize({ width: largura, height: altura });
      const casos = allCases().filter((x) => !x.draft);
      expect(casos.length).toBe(12);
      for (const c of casos) {
        await page.goto(`/${c.slug}/`);
        await page.evaluate(() => document.fonts.ready);
        const m = await page.evaluate(() => {
          const barra = document.querySelector('#faixas-nav')!.getBoundingClientRect().top;
          const capa = document.querySelector('header.cabeca [data-case-cover] img')!.getBoundingClientRect();
          const aVista = (q: string) => [...document.querySelectorAll<HTMLElement>(q)].filter((el) => el.getClientRects().length > 0).length;
          return {
            peca: Math.max(0, Math.min(capa.bottom, barra) - Math.max(capa.top, 0)) / capa.height,
            linha: aVista('[data-ideia-antes]'),
            naCinta: aVista('[data-cinta] [data-cinta-ideia]'),
            temCinta: !!document.querySelector('[data-cinta]'),
          };
        });
        expect(m.peca, `${c.slug}: peça à vista`).toBeGreaterThanOrEqual(0.4);
        if (m.temCinta) {
          expect(m.linha + m.naCinta, `${c.slug}: a ideia aparece uma vez`).toBe(1);
          expect(m.linha, `${c.slug}: linha antes da peça`).toBe(altura >= 720 ? 1 : 0);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), c.slug).toBeLessThanOrEqual(0);
      }
    });
  }

  test('320 px de largura, tela alta: a ideia cabe, sem cortar e sem rolagem lateral', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(comCinta);
    const ideia = page.locator('[data-ideia-antes]');
    await expect(ideia).toBeVisible();
    expect(await ideia.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await semRolagemLateral(page);
  });

  test('desktop: a ideia fica na cinta, ao lado do título, e a linha solta some', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(comCinta);
    await expect(page.locator('[data-ideia-antes]')).toBeHidden();
    await expect(page.locator('[data-cinta] [data-cinta-ideia]')).toBeVisible();
  });

  test('em toda faixa com cinta o texto da linha é o mesmo da cinta', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const c of allCases().filter((x) => !x.draft)) {
      await page.goto(`/${c.slug}/`);
      const cinta = page.locator('[data-cinta] [data-cinta-ideia]');
      const ideia = page.locator('[data-ideia-antes]');
      expect(await ideia.count(), c.slug).toBe(await cinta.count());
      if ((await cinta.count()) === 0) continue;
      const naCinta = ((await cinta.textContent()) ?? '').replace(/\s+/g, ' ').trim();
      const naLinha = ((await ideia.textContent()) ?? '').replace(/\s+/g, ' ').trim();
      expect(naCinta, c.slug).toContain(naLinha.replace(/^A ideia\s*/, ''));
    }
  });
});

// ------------------------------------------------------------------------------------------------
// CTT-01 a CTT-03 · Contato
// ------------------------------------------------------------------------------------------------
test.describe('Contato', () => {
  test('CTT-01 e CTT-03: convite no h1, apoio sem promessa de prazo, e-mail em texto uma vez, links com verbo e destino', async ({ page }) => {
    await page.goto('/contato/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(contato.h1);
    await expect(page).toHaveTitle(/^Contato · /);
    await expect(page.locator('[data-contato-apoio]')).toHaveText(contato.apoio);
    const principal = await page.locator('main').innerText();
    expect(principal).not.toMatch(/respondo|mesmo dia|em até|24 ?h|horas|prazo/i);
    // Sem fala do narrador e sem rótulo de navegação em cima do título.
    await expect(page.locator('main [data-narrador]')).toHaveCount(0);
    expect(principal).not.toMatch(/Próxima faixa/i);
    // O e-mail é texto de verdade (dá para selecionar) e link mailto.
    const email = page.locator('main [data-email-texto]');
    await expect(email).toHaveCount(1);
    await expect(email).toHaveAttribute('href', `mailto:${site.email}`);
    // Verbo e destino: "Escrever para" e o endereço visível (briefing de 30/11).
    await expect(email).toHaveAccessibleName(`Escrever para ${site.email}`);
    await expect(email.locator('[data-email-endereco]')).toHaveText(site.email);
    expect(await email.evaluate((el) => getComputedStyle(el).userSelect)).not.toBe('none');
    // CTT-02: o e-mail aparece uma vez na página inteira (o rodapé não repete).
    expect((await page.locator('body').innerText()).split(site.email).length - 1).toBe(1);
    // LinkedIn, Instagram, WhatsApp e currículo, menores que o e-mail; só o currículo fica na mesma aba.
    const pxEmail = await email.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    for (const rede of await page.locator('[data-contato-redes] a').all()) {
      expect(await rede.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeLessThan(pxEmail);
      if ((await rede.getAttribute('download')) !== null) continue;
      await expect(rede).toHaveAttribute('target', '_blank');
      await expect(rede).toHaveAttribute('rel', /noopener/);
    }
    // As redes dizem o verbo; o nome acessível começa pelo texto visível.
    await expect(page.locator('[data-contato-redes] a')).toHaveCount(4);
    await expect(page.locator('[data-contato-redes] a').nth(0)).toHaveAccessibleName(/^Ver LinkedIn/);
    await expect(page.locator('[data-contato-redes] a').nth(1)).toHaveAccessibleName(/^Ver Instagram/);
    // WhatsApp (02/12/2026): o link leva a mensagem pronta; o número não aparece escrito.
    const zap = page.locator('[data-contato-redes] a').nth(2);
    await expect(zap).toHaveAccessibleName(/^Chamar no WhatsApp/);
    await expect(zap).toHaveAttribute('href', /^https:\/\/wa\.me\/5511989588240\?text=Oi/);
    expect(await page.locator('body').innerText()).not.toMatch(/98958/);
    // Currículo: o PDF baixa, na mesma aba.
    const cv = page.getByRole('link', { name: /currículo/i });
    await expect(cv).toHaveCount(1);
    await expect(cv).toHaveAttribute('href', '/igor-oliveira-redator-curriculo.pdf');
    await expect(cv).toHaveAttribute('download', '');
  });

  test('CTT-01: "Copiar e-mail" copia, anuncia numa região viva e o botão não muda de nome', async ({ page, context, baseURL }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL! });
    await page.goto('/contato/');
    const botao = page.getByRole('button', { name: contato.copiar, exact: true });
    await expect(botao).toBeVisible();
    const caixa = (await botao.boundingBox())!;
    expect(caixa.height).toBeGreaterThanOrEqual(44);
    const aviso = page.locator('main [data-copiado]');
    await expect(aviso).toHaveAttribute('aria-live', 'polite');
    await expect(aviso).toHaveText('');
    await botao.click();
    await expect(aviso).toHaveText(contato.copiado);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(site.email);
    await expect(botao).toHaveText(contato.copiar);
    // Pelo teclado também.
    await botao.focus();
    await page.keyboard.press('Enter');
    await expect(aviso).toHaveText(contato.copiado);
  });

  test('CTT-01: se a cópia falhar, nada é anunciado e o e-mail fica selecionado na página', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('negado')) }, configurable: true });
    });
    await page.goto('/contato/');
    await page.getByRole('button', { name: contato.copiar, exact: true }).click();
    await expect.poll(() => page.evaluate(() => getSelection()?.toString().trim())).toBe(site.email);
    await expect(page.locator('main [data-copiado]')).toHaveText('');
  });

  for (const largura of [320, 375, 768, 1440]) {
    test(`${largura} px: o e-mail cabe sem cortar e sem rolagem lateral`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 800 });
      await page.goto('/contato/');
      const email = (await page.locator('main [data-email-texto]').boundingBox())!;
      expect(email.x).toBeGreaterThanOrEqual(0);
      expect(email.x + email.width).toBeLessThanOrEqual(largura + 0.5);
      await semRolagemLateral(page);
    });
  }
});

// ------------------------------------------------------------------------------------------------
// 404-02 · o take que não entrou
// ------------------------------------------------------------------------------------------------
test.describe('404-02 · o take que não entrou', () => {
  test('título, apoio, fala, aba e as duas saídas; a A1 vem do disco', async ({ page }) => {
    const r = await page.goto('/isso-nao-existe/');
    expect(r!.status()).toBe(404);
    await expect(page).toHaveTitle(new RegExp(`^${perdido.aba} · `));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(perdido.h1);
    await expect(page.locator('main')).toContainText(perdido.apoio);
    await expect(page.locator('main [data-narrador]')).toHaveText(perdido.narrador);
    const saidas = page.locator('[data-perdido-saidas] a');
    await expect(saidas).toHaveCount(2);
    const a1 = allCases()
      .filter((c) => !c.draft && c.side === 'A')
      .sort((x, y) => x.order - y.order)[0]!;
    await expect(saidas.nth(0)).toHaveAttribute('href', `/${a1.slug}/`);
    await expect(saidas.nth(0)).toHaveAccessibleName(`${capa.comece} A1 · ${a1.nome}`);
    await expect(saidas.nth(1)).toHaveAttribute('href', '/trabalhos/');
    // Links do sistema, sem botão cheio.
    for (const s of await saidas.all()) {
      expect(await s.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
    }
  });

  test('o endereço digitado aparece como take riscado, em texto puro', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/um-take-qualquer/');
    const take = page.locator('[data-take-perdido]');
    await expect(take).toBeVisible();
    await expect(take.locator('[data-take-texto]')).toHaveText('/um-take-qualquer/');
    await expect(take.locator('del')).toHaveCount(1);
    // Com "reduzir movimento" já vem riscado: a caneta (forma risca) cobre o <del> inteiro, a tinta
    // repete o endereço e nada anima.
    await expect(take.locator('.caneta__tinta')).toHaveAttribute('data-texto', '/um-take-qualquer/');
    const caneta = (await take.locator('.caneta').boundingBox())!;
    const del = (await take.locator('del').boundingBox())!;
    for (const k of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(caneta[k] - del[k]), k).toBeLessThanOrEqual(1);
    expect(await take.locator('.caneta').evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
    expect(await take.locator('.caneta__tinta').evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
  });

  test('nada do endereço vira HTML', async ({ page }) => {
    let alerta = false;
    page.on('dialog', (d) => {
      alerta = true;
      void d.dismiss();
    });
    await page.goto('/%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E%3Cb%3Eoi%3C%2Fb%3E/');
    const take = page.locator('[data-take-perdido]');
    await expect(take).toBeVisible();
    await expect(take.locator('[data-take-texto]')).toContainText('<img src=x onerror=alert(1)>');
    await expect(take.locator('img, b, script')).toHaveCount(0);
    expect(alerta).toBe(false);
  });

  test('endereço longo é cortado e não estoura 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(`/${'endereco-comprido-'.repeat(12)}/`);
    const texto = ((await page.locator('[data-take-texto]').textContent()) ?? '').trim();
    expect([...texto].length).toBeLessThanOrEqual(ENDERECO_MAX);
    expect(texto.endsWith('…')).toBe(true);
    await semRolagemLateral(page);
  });

  test('com movimento: o risco passa uma vez, em até 1 s, e para', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/outro-take/');
    await expect(page.locator('[data-take-perdido]')).toBeVisible();
    // A caneta: a janela e a tinta, cada uma com a sua animação, uma volta, 750 ms no total.
    const anima = (sel: string) =>
      page.locator(sel).evaluate((el) =>
        el.getAnimations().map((a) => {
          const c = a.effect!.getComputedTiming();
          return { nome: (a as CSSAnimation).animationName, fim: Number(c.endTime), vezes: c.iterations };
        }),
      );
    const janela = await anima('[data-take-perdido] .caneta');
    const tinta = await anima('[data-take-perdido] .caneta__tinta');
    expect(janela.map((a) => a.nome)).toEqual(['caneta-janela']);
    expect(tinta.map((a) => a.nome)).toEqual(['caneta-tinta']);
    for (const a of [...janela, ...tinta]) {
      expect(a.fim).toBeLessThanOrEqual(1000);
      expect(a.vezes).toBe(1);
    }
    await page.waitForTimeout(Math.max(...[...janela, ...tinta].map((a) => a.fim)) + 200);
    // O letreiro do topo anda em loop por desenho (tem botão de pausa); o resto para.
    expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && (a as CSSAnimation).animationName !== 'letreiro-anda').length)).toBe(0);
  });
});

// ------------------------------------------------------------------------------------------------
// VOC-01 · trava de vocabulário, lida da página pronta
// ------------------------------------------------------------------------------------------------
test.describe('VOC-01 · vocabulário da interface', () => {
  test('controle: a trava reprova uma página com palavra proibida num rótulo', async ({ page }) => {
    await page.setContent('<p data-ui>Segundo ato</p><h2 data-ui>O show</h2>');
    const textos = await page.locator('[data-ui]').allInnerTexts();
    expect(textos.flatMap(palavrasProibidas)).toEqual(['ato', 'show']);
  });

  for (const rota of [...allRoutes(), '/nao-existe/']) {
    test(`${rota}: menu, botões, rótulos, títulos de seção, falas, aba e OG sem palavra proibida`, async ({ page }) => {
      await page.goto(rota);
      // O que é interface: tudo marcado com data-ui, mais o cabeçalho, as falas e os títulos h2.
      // Fora: o texto do Igor nos cases e nas bônus, e o roteiro (CASE-08).
      const textos = await page
        .locator('[data-ui], header nav, [data-narrador], main h2:not([data-case] h2), footer nav, button, summary')
        .evaluateAll((els) => els.filter((el) => !el.closest('[data-roteiro]')).map((el) => (el as HTMLElement).innerText ?? el.textContent ?? ''));
      expect(textos.length).toBeGreaterThan(5);
      const titulo = await page.title();
      const og = (await page.locator('meta[property="og:title"]').getAttribute('content')) ?? '';
      // Exceções do plano: o h1 da home (o bordão) e o 404.
      const achados = [...textos, titulo, og].flatMap((t) => palavrasProibidas(t).map((p) => `${p}: "${t.trim().slice(0, 60)}"`));
      expect(achados).toEqual([]);
      for (const t of [...textos, titulo, og]) expect(t, rota).not.toMatch(/[—–]/);
    });
  }

  test('o h1 da home não usa palavra da lista (desde 30/11, sem "gênio")', async ({ page }) => {
    await page.goto('/');
    expect(palavrasProibidas((await page.getByRole('heading', { level: 1 }).textContent()) ?? '')).toEqual([]);
    await expect(page.locator('h1[data-ui], h1 [data-ui]')).toHaveCount(0);
  });
});
