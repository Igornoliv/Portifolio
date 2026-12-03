import { expect, test } from '@playwright/test';
import { problemasImagem } from './metadados';

// SOB-09: a foto do Sobre. Desde a onda final é o retrato do jardim (recorte A, quadrado), em cor,
// na moldura de cópia em papel; substitui a selfie do trem. Tem que aparecer com alt e legenda,
// chegar ao navegador sem metadado nenhum e ficar parada com "reduzir movimento".
const FOTO = '[data-foto-sobre]';
const ALT = 'Igor Oliveira sorrindo, de óculos redondos, camisa marrom aberta sobre camiseta vinho, num jardim.';
const LEGENDA = 'Fora do caderno';
const CREDITO = 'Foto: Pedro Chavedar';

test('a foto aparece no Sobre com alt, legenda e width/height', async ({ page }) => {
  await page.goto('/sobre/');
  const figura = page.locator(FOTO);
  await figura.scrollIntoViewIfNeeded();
  const img = figura.getByRole('img', { name: ALT, exact: true });
  await expect(img).toBeVisible();
  await expect(img).toHaveAttribute('width', /^\d+$/);
  await expect(img).toHaveAttribute('height', /^\d+$/);
  // Recorte quadrado.
  expect(await img.getAttribute('width')).toBe(await img.getAttribute('height'));
  // Já aparece na primeira tela (390x844 e 1440x900): eager, mas sem fetchpriority alta (o LCP é o texto).
  await expect(img).toHaveAttribute('loading', 'eager');
  await expect(img).not.toHaveAttribute('fetchpriority', 'high');
  await expect(figura.locator('figcaption')).toContainText(LEGENDA);
  await expect(figura.locator('[data-foto-credito]')).toHaveText(CREDITO);
  // Cor (nada de filtro P&B ou duotone) e em AVIF/WebP.
  expect(await img.evaluate((el) => getComputedStyle(el).filter)).toBe('none');
  await expect(figura.locator('source[type="image/avif"]')).toHaveCount(1);
  await expect(figura.locator('source[type="image/webp"]')).toHaveCount(1);
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
});

test('a selfie do trem saiu: nem o arquivo, nem a legenda, nem o alt antigo', async ({ page }) => {
  await page.goto('/sobre/');
  const html = await page.content();
  expect(html).not.toContain('igor-trem');
  expect(html).not.toContain('No caminho.');
  expect(html).not.toMatch(/selfie/i);
  await expect(page.locator(`${FOTO} img`)).toHaveCount(1);
});

// DECISOES.md: a cópia tem 18rem no celular e 21rem no desktop; em tela estreita encolhe para caber.
for (const [nome, viewport, largura] of [
  ['celular 390', { width: 390, height: 844 }, 288],
  ['desktop 1440', { width: 1440, height: 900 }, 336],
] as const) {
  test(`a cópia mede ${largura} px de largura no ${nome}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/sobre/');
    // offsetWidth: a largura do layout, sem a inclinação de -2° (o boundingBox cresce com ela).
    expect(await page.locator(FOTO).evaluate((el: HTMLElement) => el.offsetWidth)).toBe(largura);
  });
}

test('em 320 px a cópia encolhe e não cria rolagem lateral', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/sobre/');
  const largura = await page.locator(FOTO).evaluate((el: HTMLElement) => el.offsetWidth);
  expect(largura).toBeLessThan(288);
  expect(largura).toBeGreaterThan(220);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

// CON-05 e CON-06: os fatos do Sobre. Nada de cargo ou "atual" que dependa de confirmação (D10),
// nada de nome de casa ou de marca (D11): período, função e categoria.
// Onda 4 (SOB-05, CON-19): a experiência virou as sessões de estúdio ("Por onde passei"), lidas da
// coleção `sessoes`, da mais antiga para a mais nova, com o período na frente e uma nota curta.
test('sessões sem casa, sem marca, sem cargo a confirmar e sem "atual"', async ({ page }) => {
  await page.goto('/sobre/');
  await expect(page.getByRole('region', { name: 'Experiência' })).toHaveCount(0);
  const exp = page.getByRole('region', { name: 'Por onde passei' });
  await expect(exp).toHaveAttribute('id', 'sessoes');
  const linhas = await exp.locator('[data-creditos] > li').allInnerTexts();
  expect(linhas.map((l) => l.replace(/\s+/g, ' ').trim())).toEqual([
    '2021 a 2022 Conteúdo · agência',
    '2022 a 2025 Conteúdo e SEO · turismo de luxo Viagem de luxo pra quem não tem pressa.',
    '2025 Marketing e copy · consultoria imobiliária B2B que precisava parecer gente.',
    '2025 Copy e roteiro · agência · tecnologia e embalagem Celular, embalagem, casa e carro.',
    '2026 Comunidade, conteúdo e redação · agências · telecom, bebida e varejo Bebida alcoólica tem regra pra tudo.',
  ]);
  // D11: nenhuma amostra, nenhum link para fora, nenhuma imagem, nenhum número de alcance.
  await expect(exp.locator('a, img, picture, svg image')).toHaveCount(0);
  expect(await exp.innerText()).not.toMatch(/\d[\d.,]*\s*(mil|k|milh)/i);
  // Empresas, cargos e marcas só no currículo (OK do Igor, 02/12/2026); as sessões seguem sem nome.
  // O resto do Sobre também: tudo, menos o resumo do currículo e a janela.
  const resto = await page.locator('main').evaluate((el) => {
    const copia = el.cloneNode(true) as HTMLElement;
    for (const cv of copia.querySelectorAll('[data-curriculo-resumo], dialog[data-curriculo]')) cv.remove();
    return copia.textContent!.replace(/\s+/g, ' ');
  });
  expect(resto).toContain('Por onde passei');
  for (const fora of ['Saliva', 'Tech and Soul', 'CMLO', 'Colliers', 'Teresa Perez', 'Euphoria', 'Starmkt', 'atual', 'Community Manager', '—']) {
    expect(resto, fora).not.toContain(fora);
  }
  expect(await exp.innerText()).not.toMatch(/redator/i);
});

test('formação: o curso de criação pelo nome e o MBA com as datas que o Igor confirmou', async ({ page }) => {
  await page.goto('/sobre/');
  const form = page.getByRole('region', { name: 'Formação' });
  const linhas = (await form.getByRole('listitem').allInnerTexts()).map((l) => l.replace(/\s+/g, ' ').trim());
  expect(linhas).toEqual([
    'Redfull Creative Process (Criação Publicitária) · Redhook School 2026 a 2027',
    'MBA em Marketing · USP/Esalq out/2025 a abr/2027',
    'Roteiro e Storytelling · AIC 2026',
    'Publicidade e Propaganda · UNICSUL 2016 a 2019',
  ]);
});

test('a meta description não cita agência nem cargo atual (CON-06)', async ({ page }) => {
  await page.goto('/sobre/');
  const meta = await page.locator('meta[name="description"]').getAttribute('content');
  expect(meta).toBe(
    'Currículo de Igor Oliveira, redator em Mogi das Cruzes (SP). Escreve para marcas desde 2021, é formado em Publicidade e levou Ouro e Bronze no Bluehook em 2026.',
  );
  expect(meta!.length).toBeLessThanOrEqual(160);
});

test('os arquivos servidos da foto não têm EXIF, GPS nem outro metadado', async ({ page, request }) => {
  await page.goto('/sobre/');
  const figura = page.locator(FOTO);
  // Todas as variantes: cada largura de cada formato, mais o src de reserva.
  const urls = await figura.evaluate((fig) => {
    const set = new Set<string>();
    const img = fig.querySelector('img')!;
    set.add(new URL(img.getAttribute('src')!, location.href).href);
    for (const el of fig.querySelectorAll('source, img')) {
      const srcset = el.getAttribute('srcset') ?? '';
      for (const parte of srcset.split(',')) {
        const url = parte.trim().split(/\s+/)[0];
        if (url) set.add(new URL(url, location.href).href);
      }
    }
    return [...set];
  });
  expect(urls.length).toBeGreaterThan(2);
  for (const url of urls) {
    const res = await request.get(url);
    expect(res.status(), url).toBe(200);
    const bytes = await res.body();
    expect(bytes.length, url).toBeGreaterThan(1000);
    // A estrutura do arquivo (blocos do RIFF, caixas do AVIF), não texto solto nos bytes: "GPS" e
    // "Exif" aparecem por acaso dentro de imagem comprimida (tests/e2e/metadados.ts).
    expect(problemasImagem(bytes), url).toEqual([]);
  }
});

test.describe('com reduzir movimento', () => {
  test.use({ reducedMotion: 'reduce' });

  test('a cópia fica parada, inclinada em -2°', async ({ page }) => {
    await page.goto('/sobre/');
    const figura = page.locator(FOTO);
    await figura.scrollIntoViewIfNeeded();
    const antes = await figura.evaluate((el) => {
      const s = getComputedStyle(el);
      return { rotate: s.rotate, animation: s.animationName, anims: el.getAnimations().length };
    });
    expect(antes).toEqual({ rotate: '-2deg', animation: 'none', anims: 0 });
    // Rolar não muda nada.
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(150);
    expect(await figura.evaluate((el) => getComputedStyle(el).rotate)).toBe('-2deg');
  });

  // MOM-02 v2 com "reduzir movimento": a linha do autor já vem assinada, parada. Nada é marcado
  // pelo "já visto" (scripts/visto.ts sai cedo) e a caneta fica no estado final.
  test('os créditos ficam parados: o nome já vem assinado pela caneta', async ({ page }) => {
    await page.goto('/sobre/');
    const autor = page.locator('[data-creditos-autor]');
    const estado = () =>
      autor.evaluate((el) => {
        const caneta = el.querySelector<HTMLElement>('.creditos__nome .caneta')!;
        const svg = caneta.querySelector('svg')!;
        return {
          janela: getComputedStyle(caneta).transform,
          tinta: getComputedStyle(svg).transform,
          visto: caneta.dataset.visto ?? null,
          anims: [caneta, svg].reduce((s, e) => s + e.getAnimations().length, 0),
        };
      });
    const parado = { janela: 'none', tinta: 'none', visto: null, anims: 0 };
    expect(await estado()).toEqual(parado);
    await autor.scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    expect(await estado()).toEqual(parado);
    await expect(page.locator('[data-narrador]')).toHaveText('ELE PEGA A CANETA.');
  });
});

test.describe('com movimento', () => {
  test.use({ reducedMotion: 'no-preference' });

  // Regra nova (SOB-07, MOM-02): a coluna da foto fica fixa no desktop, então a foto não atravessa
  // mais a tela e o giro dela saiu. O momento do Sobre é um só: o momento da página é a caneta, que assina o nome.
  test('a cópia fica parada em -2° também com movimento: o momento da página é o dos créditos', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/sobre/');
    const figura = page.locator(FOTO);
    const grau = () => figura.evaluate((el) => ({ rotate: getComputedStyle(el).rotate, anims: el.getAnimations().length }));
    expect(await grau()).toEqual({ rotate: '-2deg', anims: 0 });
    await page.evaluate(() => window.scrollTo(0, 700));
    await page.waitForTimeout(100);
    expect(await grau()).toEqual({ rotate: '-2deg', anims: 0 });
  });

  test('SOB-07: no desktop a coluna da frase e da foto fica fixa enquanto a direita rola', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/sobre/');
    const coluna = page.locator('[data-sobre-esquerda]');
    expect(await coluna.evaluate((el) => getComputedStyle(el).position)).toBe('sticky');
    // A foto fica na coluna esquerda, embaixo da frase grande.
    const ordem = await coluna.evaluate((el) => [...el.children].map((c) => (c.matches('[data-sobre-frase]') ? 'frase' : c.matches('[data-foto-sobre]') ? 'foto' : c.tagName)));
    expect(ordem).toEqual(['frase', 'foto']);
    await page.evaluate(() => window.scrollTo(0, 900));
    await page.waitForTimeout(100);
    const topo = await coluna.evaluate((el) => el.getBoundingClientRect().top);
    expect(topo).toBeGreaterThanOrEqual(0);
    expect(topo).toBeLessThan(60);
    // E a coluna inteira cabe na tela: nada dela fica inalcançável.
    expect(await coluna.evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(900);
  });

  // A frase mede também pela altura da janela: em toda janela em que a coluna gruda, ela cabe.
  for (const [w, h] of [[1024, 832], [1024, 900], [1280, 832], [1440, 900], [1920, 1080]] as const) {
    test(`SOB-07 em ${w}×${h}: a coluna fixa cabe inteira na janela, da frase à legenda da foto`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/sobre/');
      await page.evaluate(() => document.fonts.ready);
      const coluna = page.locator('[data-sobre-esquerda]');
      expect(await coluna.evaluate((el) => getComputedStyle(el).position)).toBe('sticky');
      await page.evaluate(() => window.scrollTo(0, 1000));
      await page.waitForTimeout(100);
      const caixa = await coluna.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const legenda = el.querySelector('figcaption')!.getBoundingClientRect();
        return { topo: r.top, pe: Math.max(r.bottom, legenda.bottom) };
      });
      expect(caixa.topo).toBeGreaterThanOrEqual(0);
      expect(caixa.pe).toBeLessThanOrEqual(h);
      // A frase segue grande: nunca abaixo de 28 px.
      expect(await page.locator('[data-sobre-frase]').evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(28);
    });
  }

  test('SOB-07: no celular, no tablet e em janela baixa a coluna não gruda', async ({ page }) => {
    for (const tela of [{ width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 820, height: 1180 }, { width: 1280, height: 700 }]) {
      await page.setViewportSize(tela);
      await page.goto('/sobre/');
      expect(await page.locator('[data-sobre-esquerda]').evaluate((el) => getComputedStyle(el).position), JSON.stringify(tela)).toBe('static');
    }
  });

  test('MOM-02 v2: a caneta passa uma vez sob o nome e não volta', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/sobre/');
    const autor = page.locator('[data-creditos-autor]');
    const caneta = autor.locator('.creditos__nome .caneta');
    const identidade = () =>
      caneta.evaluate((el) =>
        [el, el.querySelector('svg')!].every((e) => new DOMMatrix(getComputedStyle(e).transform).isIdentity),
      );
    // O texto e o nome nunca mudam de tamanho nem se mexem: quem anda é só a caneta.
    const parados = () =>
      autor.evaluate((el) =>
        ['.creditos__autor-texto', '.creditos__nome'].map((s) => {
          const e = el.querySelector(s)!;
          return { s, transform: getComputedStyle(e).transform, anims: e.getAnimations().length };
        }),
      );
    const semMovimento = [
      { s: '.creditos__autor-texto', transform: 'none', anims: 0 },
      { s: '.creditos__nome', transform: 'none', anims: 0 },
    ];
    const altura = () => autor.evaluate((el: HTMLElement) => el.offsetHeight);
    // Fora da tela, antes de rolar: espera escondida.
    await expect(caneta).toHaveAttribute('data-visto', 'nao');
    const alturaAntes = await altura();
    expect(await parados()).toEqual(semMovimento);
    // Rolando até a linha: desenha uma vez e termina na identidade.
    await autor.scrollIntoViewIfNeeded();
    await expect(caneta).toHaveAttribute('data-visto', 'sim');
    await page.waitForTimeout(800);
    expect(await identidade()).toBe(true);
    expect(await parados()).toEqual(semMovimento);
    // De volta ao topo e de novo à linha: continua "sim", sem gesto novo.
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(150);
    await autor.scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    await expect(caneta).toHaveAttribute('data-visto', 'sim');
    const vivas = await caneta.evaluate((el) =>
      [el, el.querySelector('svg')!].flatMap((e) => e.getAnimations()).filter((a) => a.playState !== 'finished').length,
    );
    expect(vivas).toBe(0);
    expect(await identidade()).toBe(true);
    expect(await parados()).toEqual(semMovimento);
    // Nenhum vão: a linha tem a mesma altura antes e depois.
    expect(await altura()).toBe(alturaAntes);
    // Texto real, uma vez só, como antes.
    expect((await autor.innerText()).replace(/\s+/g, ' ').trim().toLowerCase()).toBe('2026 · ideias · igor oliveira');
  });
});
