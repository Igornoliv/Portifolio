import { expect, test, type Locator, type Page } from '@playwright/test';
import { firstCredit, publishedInOrder } from './routes';

const TRANSPLANET_AWARD =
  'Ouro · Bluehook Creative Hackathon #46 (Redhook School)';
const TRANSPLANET_JURY = 'Criatividade liderando a estratégia.';

const published = publishedInOrder();
const sideA = published.filter((c) => c.side === 'A');
const sideB = published.filter((c) => c.side === 'B');

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function linkHrefs(scope: Locator): Promise<string[]> {
  return scope.getByRole('link').evaluateAll((els) => els.map((e) => e.getAttribute('href') ?? ''));
}

test.describe('home (álbum)', () => {
  // Regra nova (HOM-01, HOM-04): o IGOR✳ gigante é o logotipo, fora do h1; o h1 é o nome, o papel
  // e o bordão. A tracklist saiu da capa: as faixas do Lado A são as capas-single, em ordem.
  test('capa IGOR✳, capas do Lado A em ordem e Lado B; as faixas bônus moram em Todas as faixas', async ({ page }) => {
    await page.goto('/');
    const logo = page.locator('[data-capa-logo]');
    // TC-03: o IGOR é o logotipo desenhado (contorno em SVG, com nome "IGOR"), não texto em vw.
    await expect(logo.getByRole('img', { name: 'IGOR' })).toBeVisible();
    await expect(logo.locator('svg[data-logotipo] path')).toHaveCount(1);
    await expect(logo.locator('svg[data-logotipo] text')).toHaveCount(0);
    await expect(logo.locator('svg[data-mark]')).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Um Igor virou novela. Outro virou disco. Este virou redator.');

    const ladoA = page.getByRole('region', { name: /^Lado A/ });
    await expect(ladoA.getByRole('heading', { name: /^Lado A/ })).toBeVisible();
    expect(await ladoA.locator('[data-case-card] a').evaluateAll((els) => els.map((e) => e.getAttribute('href')))).toEqual(
      sideA.map((c) => `/${c.slug}/`),
    );
    for (const [i, c] of sideA.entries()) {
      await expect(ladoA.getByRole('link', { name: new RegExp(`^A${i + 1} · ${escapeRe(c.nome)} · `) })).toBeVisible();
    }
    const ladoB = page.getByRole('region', { name: /^Lado B/ });
    for (const [i, c] of sideB.entries()) {
      await expect(ladoB.getByRole('link', { name: new RegExp(`^B${i + 1} · ${escapeRe(c.nome)} · `) })).toBeVisible();
    }

    // Bloco 8 (decisão do Igor): as bônus saíram da home e ficam embaixo de "As capas".
    await expect(page.getByRole('region', { name: /Faixas bônus/ })).toHaveCount(0);
    await page.goto('/trabalhos/');
    const bonus = page.getByRole('region', { name: /Faixas bônus/ });
    await expect(bonus.getByRole('heading', { name: /Faixas bônus/ })).toBeVisible();
    await expect(bonus).toContainText('O maior segredo de julho.');
    const depoisDasCapas = await page.evaluate(() => !!(document.querySelector('[data-parede-capas]')!.compareDocumentPosition(document.querySelector('[data-bonus]')!) & Node.DOCUMENT_POSITION_FOLLOWING));
    expect(depoisDasCapas).toBe(true);
  });

  // A capa não tem tracklist (HOM-04): no celular, o que fica à vista na capa é o link da A1.
  test('no celular a capa não tem tracklist, e o link da A1 fica visível', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await expect(page.locator('[data-capa-home]').getByRole('list')).toHaveCount(0);
    const cta = page.locator('[data-capa-cta]');
    await expect(cta).toHaveAttribute('href', `/${sideA[0]!.slug}/`);
    await expect(cta).toBeInViewport({ ratio: 1 });
  });
});

test('case: capa com prioridade, galeria lazy, AVIF/WebP', async ({ page }) => {
  await page.goto(`/${published[0]!.slug}/`);
  const cover = page.locator('[data-case-cover] img');
  await expect(cover).toHaveAttribute('loading', 'eager');
  await expect(cover).toHaveAttribute('fetchpriority', 'high');
  await expect(page.locator('[data-case-cover] source[type="image/avif"]')).toHaveCount(1);
  const loading = await page.locator('[data-gallery] img').evaluateAll((els) => els.map((e) => e.getAttribute('loading')));
  expect(loading.length).toBeGreaterThan(0);
  expect(new Set(loading)).toEqual(new Set(['lazy']));
});

test('trabalhos lista todos os cases publicados', async ({ page }) => {
  await page.goto('/trabalhos/');
  // Cada faixa aparece duas vezes: na lista do topo e na parede de capas, com o mesmo nome.
  for (const scope of [page.getByRole('region', { name: 'Lista das faixas' }), page.locator('[data-parede-capas]')]) {
    for (const c of published) {
      await expect(scope.getByRole('link', { name: new RegExp(`^[AB]\\d+ · ${escapeRe(c.nome)} · `) })).toHaveAttribute('href', `/${c.slug}/`);
    }
  }
});

for (const [i, c] of published.entries()) {
  // A última faixa não volta mais à A1 sem aviso: no lugar da próxima, a barra e o card oferecem
  // "Do começo" (onda 1).
  const next = published[i + 1];
  const first = published[0]!;
  test(`case ${c.slug}: rótulo, ano, créditos e próxima faixa`, async ({ page }) => {
    await page.goto(`/${c.slug}/`);
    const main = page.locator('main');
    await expect(main).toContainText(c.label);
    await expect(main.getByText(String(c.year), { exact: true }).first()).toBeVisible();
    const credit = firstCredit(c.slug);
    // A ficha vertical virou a linha de ficha do cabeçalho; os créditos ficam em "Créditos da faixa".
    await expect(page.locator('[data-ficha]')).toContainText(c.label);
    const creditos = page.getByRole('region', { name: 'Créditos da faixa' });
    await expect(creditos).toContainText(credit.role);
    await expect(creditos).toContainText(credit.name);
    const fim = page.getByRole('navigation', { name: 'Fim da faixa' });
    const barra = page.getByRole('navigation', { name: 'Faixas' });
    if (next) {
      const nome = escapeRe(next.nome);
      await expect(fim.getByRole('link', { name: new RegExp(`^Próxima faixa · [AB]\\d+ ${nome}(\\s|$)`) })).toHaveAttribute(
        'href',
        `/${next.slug}/`,
      );
      await expect(barra.getByRole('link', { name: new RegExp(`^Próxima: [AB]\\d+ · ${nome}$`) })).toHaveAttribute(
        'href',
        `/${next.slug}/`,
      );
    } else {
      const nome = escapeRe(first.nome);
      for (const nav of [fim, barra]) {
        await expect(nav.getByRole('link', { name: new RegExp(`^Do começo: [AB]1 · ${nome}$`) })).toHaveAttribute(
          'href',
          `/${first.slug}/`,
        );
      }
      await expect(barra.getByRole('link', { name: /^Próxima/ })).toHaveCount(0);
    }
  });
}

test('TransPlanet mostra o prêmio exato e frases do júri', async ({ page }) => {
  await page.goto('/transplanet/');
  await expect(page.getByText(TRANSPLANET_AWARD, { exact: true }).first()).toBeVisible();
  await expect(page.getByText(TRANSPLANET_JURY)).toBeVisible();
});

// CON-18: a crítica vem da coleção `criticas` e diz de quem é. Do júri do Bluehook não se sabe o
// autor de cada frase: a atribuição é o júri, uma vez só, embaixo das frases.
for (const [slug, frases, fonte] of [
  ['transplanet', 3, 'Júri do Bluehook #46'],
  ['lispoa', 1, 'Júri do Bluehook #43'],
] as const) {
  test(`crítica de ${slug}: ${frases} frase(s), atribuída a "${fonte}"`, async ({ page }) => {
    await page.goto(`/${slug}/`);
    const critica = page.getByRole('region', { name: 'Crítica' });
    await expect(critica.locator('blockquote')).toHaveCount(frases);
    const atribuicao = critica.locator('[data-critica-fonte]');
    await expect(atribuicao).toHaveCount(1);
    await expect(atribuicao).toHaveText(fonte);
    await atribuicao.scrollIntoViewIfNeeded();
    await expect(atribuicao).toBeVisible();
    // Aspas de fora duplas, de dentro simples: nunca aspas duplas dentro de aspas duplas.
    for (const q of await critica.locator('blockquote').allInnerTexts()) {
      expect(q.startsWith('“') && q.endsWith('”'), q).toBe(true);
      expect(q.slice(1, -1), q).not.toMatch(/[“”"]/);
    }
  });
}

test('case sem crítica não mostra o bloco', async ({ page }) => {
  await page.goto('/old-spice/');
  await expect(page.locator('[data-modulo="critica"]')).toHaveCount(0);
});

// CON-15 (D03): a ordem do disco, escrita por extenso. Mudar aqui é decisão do Igor.
test('Todas as faixas: The Seat Issue é a A1 e o TransPlanet toca no Lado A', async ({ page }) => {
  await page.goto('/trabalhos/');
  const lista = page.getByRole('region', { name: 'Lista das faixas' });
  expect(await linkHrefs(lista.getByRole('list', { name: 'Lado A' }))).toEqual(
    ['the-seat-issue', 'petfishing', 'transplanet', 'geico', 'old-spice', 'the-energy-heist'].map((s) => `/${s}/`),
  );
  expect(await linkHrefs(lista.getByRole('list', { name: 'Lado B' }))).toEqual(
    ['lispoa', 'hotmart', 'liquid-death', 'dupla-surpresa', 'piraque', 'mamba'].map((s) => `/${s}/`),
  );
  await expect(lista.getByRole('link', { name: /^A1 · The Seat Issue/ })).toHaveAttribute('href', '/the-seat-issue/');
});

test('a última do Lado A (The Energy Heist) vira o disco para a B1 (LisPoa)', async ({ page }) => {
  await page.goto('/the-energy-heist/');
  const fim = page.getByRole('navigation', { name: 'Fim da faixa' });
  await expect(fim).toContainText('ELE VIRA O DISCO.');
  await expect(fim.getByRole('link', { name: /^Próxima faixa · B1 / })).toHaveAttribute('href', '/lispoa/');
});

// CON-01 e CON-14: as faixas bônus no ar.
test('faixas bônus: seis, numeradas sem buraco, sem a Mamba (é a B6) e sem a StepSafe', async ({ page }) => {
  await page.goto('/trabalhos/');
  const bonus = page.getByRole('region', { name: /Faixas bônus/ });
  await expect(bonus.getByRole('article')).toHaveCount(6);
  await expect(bonus).toContainText('Burger King');
  const texto = await bonus.innerText();
  for (const fora of ['StepSafe', 'Mamba', '30"', 'Ah...', ' – ']) {
    expect(texto, fora).not.toContain(fora);
  }
});

async function expectBadgeOverImage(page: Page, imgAlt: RegExp, label: string) {
  const img = page.getByAltText(imgAlt);
  const figure = page.locator('figure', { has: img }).first();
  await figure.scrollIntoViewIfNeeded();
  const badge = figure.locator('[data-badge]');
  await expect(badge).toBeVisible();
  await expect(badge).toHaveText(label);
  await expect(img).toBeVisible();
  const b = (await badge.boundingBox())!;
  const m = (await img.boundingBox())!;
  expect(b.x).toBeGreaterThanOrEqual(m.x - 1);
  expect(b.y).toBeGreaterThanOrEqual(m.y - 1);
  expect(b.x + b.width).toBeLessThanOrEqual(m.x + m.width + 1);
  expect(b.y + b.height).toBeLessThanOrEqual(m.y + m.height + 1);
}

test('mídia simulada traz selo sobre a imagem', async ({ page }) => {
  await page.goto('/petfishing/');
  await expectBadgeOverImage(page, /^Jornal simulado O Diário do Pet/, 'Simulado');
});

// Pedido do Igor (02/12/2026): nenhum case com selo de IA sobre a imagem; a nota e a ficha dizem.
for (const slug of ['geico', 'hotmart', 'the-seat-issue', 'transplanet', 'the-energy-heist', 'lispoa', 'dupla-surpresa', 'piraque', 'mamba']) {
  test(`${slug}: sem selo de IA sobre a imagem, com a nota depois dos créditos e o rótulo na ficha`, async ({ page }) => {
    await page.goto(`/${slug}/`);
    await expect(page.locator('[data-badge="ia"]')).toHaveCount(0);
    await expect(page.locator('[data-nota-ia]')).toHaveText('Nota: há imagens geradas com IA nesta faixa.');
    expect(await page.locator('[data-ficha]').innerText()).toMatch(/IA\b/);
    await page.goto('/');
    await expect(page.locator('[data-muro] [data-badge="ia"]')).toHaveCount(0);
  });
}

// Capas marcadas como simuladas nos textos aprovados (coverSimulated): o selo vai na peça principal.
for (const slug of ['petfishing', 'dupla-surpresa', 'transplanet']) {
  test(`capa simulada traz o selo Simulado: ${slug}`, async ({ page }) => {
    await page.goto(`/${slug}/`);
    const capa = page.locator('figure[data-case-cover]');
    await expect(capa.locator('[data-badge]', { hasText: 'Simulado' })).toHaveCount(1);
    await expect(capa.locator('[data-badge]', { hasText: 'Simulado' })).toBeVisible();
  });
}

test('imagens sem marcação não trazem selo', async ({ page }) => {
  // Old Spice: o Igor confirmou em 29/11/2026 que nenhuma imagem é de IA; e nada ali é simulado.
  await page.goto('/old-spice/');
  await expect(page.locator('[data-badge]')).toHaveCount(0);
});

// IA: os quatro grupos confirmados pelo Igor em 29/11/2026 ficam sem o selo "Imagem com IA".
// (O selo "Simulado" é outra coisa e continua onde a mídia é montagem.)
for (const slug of ['old-spice', 'petfishing', 'liquid-death']) {
  test(`${slug}: nenhuma imagem com selo de IA, e o rótulo não fala em IA`, async ({ page }) => {
    await page.goto(`/${slug}/`);
    await expect(page.locator('main img').first()).toBeAttached();
    await expect(page.locator('[data-badge]', { hasText: 'Imagem com IA' })).toHaveCount(0);
    expect(await page.locator('[data-ficha]').innerText()).not.toMatch(/IA/i);
  });
}

test('lispoa: ilustração, garrafas, rótulo e postais no ar; o rótulo diz "parte das imagens"', async ({ page }) => {
  await page.goto('/lispoa/');
  for (const alt of [/^Ilustração vertical em cores fortes/, /^Duas garrafas de Brazilian Ale cruzadas/, /^Rótulo planificado da Brazilian Ale/, /^Dois cartões-postais/]) {
    const figura = page.locator('figure', { has: page.getByAltText(alt) }).first();
    await expect(figura).toBeAttached();
  }
  await expect(page.locator('[data-ficha]')).toContainText('parte das imagens com IA');
});

// Regra nova (404-02): o take que não entrou. As saídas são "Comece pela A1" e "Todas as faixas"
// (que leva a /trabalhos/); saem "Ver os Trabalhos" e "Voltar para a capa".
test('404 em português, com status 404, a A1 e o link para Todas as faixas', async ({ page }) => {
  const res = await page.goto('/esta-pagina-nao-existe/');
  expect(res!.status()).toBe(404);
  await expect(page).toHaveTitle(/^Take perdido · /);
  await expect(page.locator('h1')).toHaveText('Esse take não entrou');
  const main = page.locator('main');
  await expect(main.getByRole('link', { name: /Todas as faixas/ })).toHaveAttribute('href', '/trabalhos/');
  await expect(main.getByRole('link', { name: new RegExp(`^Comece pela A1 · ${escapeRe(sideA[0]!.nome)}`) })).toHaveAttribute('href', `/${sideA[0]!.slug}/`);
  await expect(main).not.toContainText(/Erro 404|faixa escondida|Voltar para a capa/);
});

// Revisão do e0: "TransPlanet" foi para o Lado A (CON-15) e quebrava em "TRANSPLAN / ET" no card
// grande. Regra: nenhuma palavra de título de card ocupa duas linhas.
for (const rota of ['/', '/trabalhos/']) {
  for (const largura of [768, 1024, 1280, 1440]) {
    test(`${rota} em ${largura} px: nenhum título de card quebra no meio da palavra`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto(rota);
      await page.evaluate(() => document.fonts.ready);
      const quebradas = await page.locator('[data-case-card] :is(h2, h3) a').evaluateAll((links) => {
        const fora: string[] = [];
        for (const a of links) {
          // O nome que se vê é o nó de texto solto do link (o código e o resto ficam em sr-only).
          const no = [...a.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim());
          if (!no) continue;
          const texto = no.textContent ?? '';
          for (const m of texto.matchAll(/\S+/g)) {
            const r = document.createRange();
            r.setStart(no, m.index!);
            r.setEnd(no, m.index! + m[0].length);
            const linhas = new Set([...r.getClientRects()].map((q) => Math.round(q.top)));
            if (linhas.size > 1) fora.push(m[0]);
          }
        }
        return fora;
      });
      expect(quebradas).toEqual([]);
      expect(await page.locator('[data-case-card] :is(h2, h3) a').count()).toBeGreaterThanOrEqual(9);
    });
  }
}

// Revisão do e0: com uma fonte só, a atribuição fica junto do rótulo, antes das frases, e não
// embaixo da última (onde parecia assinar só aquela).
test('crítica do TransPlanet: a atribuição única vem antes das frases, na linha do rótulo', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/transplanet/');
  const critica = page.getByRole('region', { name: 'Crítica' });
  const fonte = critica.locator('[data-critica-fonte]');
  await fonte.scrollIntoViewIfNeeded();
  const [yFonte, yRotulo, yFrase] = await Promise.all([
    fonte.boundingBox().then((b) => b!),
    critica.getByRole('heading', { name: 'Crítica' }).boundingBox().then((b) => b!),
    critica.locator('blockquote').first().boundingBox().then((b) => b!),
  ]);
  expect(yFonte.y + yFonte.height).toBeLessThanOrEqual(yFrase.y);
  expect(Math.abs(yFonte.y - yRotulo.y)).toBeLessThan(4);
});
