import { expect, test } from '@playwright/test';
import { publishedInOrder } from './routes';

const EMAIL = 'oliveiraigor54@gmail.com';
const slug = publishedInOrder()[0]!.slug;

// Sem JavaScript e com os domínios de analytics bloqueados, o site continua inteiro.
test.describe('sem JS e sem analytics', () => {
  test.use({ javaScriptEnabled: false });

  test.beforeEach(async ({ page }) => {
    await page.route(/(cloudflareinsights\.com|umami\.is)/, (route) => route.abort());
  });

  // A tracklist saiu da capa (HOM-04): sem JS, a capa mostra a chamada e o link da A1, e as capas do Lado A abrem.
  test('home renderiza com a capa, o link da A1 e as capas-single', async ({ page }) => {
    await page.goto('/');
    // TC-03: o IGOR gigante é o logotipo desenhado (SVG com nome), não texto.
    await expect(page.locator('[data-capa-logo]').getByRole('img', { name: 'IGOR' })).toBeVisible();
    // A chamada é texto do HTML, inteira, sem depender de script.
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Um Igor virou novela. Outro virou disco. Este virou redator.');
    // Sem script, o letreiro fica parado e o botão de pausa (que não teria função) não aparece.
    await expect(page.locator('[data-letreiro-botao]')).toBeHidden();
    // HOM-03 e AC-12: a nota da capa leva ao colofão, que existe sem JS.
    await expect(page.locator('[data-nota-da-capa]')).toHaveAttribute('href', '#colofao');
    await expect(page.locator('#colofao')).toContainText('Homenagem declarada a IGOR (2019)');
    await expect(page.locator('[data-capa-cta]')).toBeVisible();
    await expect(page.getByRole('region', { name: /^Lado A/ }).locator('[data-case-card] a').first()).toBeVisible();
  });

  // Bloco 2: a revelação das capas é só um enfeite com JS. Sem script, data-revela fica vazio e
  // todas as capas de Todas as faixas aparecem com a peça, de uma vez.
  test('Todas as faixas mostra todas as capas com imagem, todas à vista', async ({ page }) => {
    await page.goto('/trabalhos/');
    const cards = page.locator('[data-parede-capas] [data-case-card]');
    // Pelo menos as doze publicadas (o build de teste deste arquivo soma os cases de fixture).
    expect(await cards.count()).toBeGreaterThanOrEqual(publishedInOrder().length);
    const estado = await cards.evaluateAll((els) =>
      els.map((el) => ({ revela: el.getAttribute('data-revela'), opacidade: getComputedStyle(el).opacity, imagem: !!el.querySelector('[data-capa-foto] img') })),
    );
    for (const e of estado) expect(e).toEqual({ revela: '', opacidade: '1', imagem: true });
  });

  test('case renderiza com a linha de ficha e os créditos da faixa', async ({ page }) => {
    await page.goto(`/${slug}/`);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('[data-ficha]')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Créditos da faixa' })).toBeVisible();
  });

  // Bloco 3 · "A câmera fica": o véu é um gesto com JS. Sem script, o alvo fica com data-revela
  // vazio mesmo depois de rolar a página inteira, e a peça aparece limpa, sem véu.
  test('Seat Issue: o véu não aparece e a peça fica limpa', async ({ page }) => {
    await page.goto('/the-seat-issue/');
    const alvo = page.locator('[data-peca="7"] .veu__alvo');
    await alvo.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(alvo).toHaveAttribute('data-revela', '');
    const pano = page.locator('[data-peca="7"] .veu__pano');
    expect(await pano.evaluate((el) => getComputedStyle(el).visibility)).toBe('hidden');
    expect(await pano.evaluate((el) => el.getAnimations().length)).toBe(0);
  });

  test('Petfishing: "Reservar" troca a tela sem JS (só CSS)', async ({ page }) => {
    await page.goto('/petfishing/');
    const antes = page.locator('[data-modulo="virada"] .peca[data-tela="antes"]');
    const depois = page.locator('[data-modulo="virada"] .peca[data-tela="depois"]');
    await antes.scrollIntoViewIfNeeded();
    await expect(page.getByRole('radio', { name: 'Anúncio' })).toBeChecked();
    expect(await depois.evaluate((el) => getComputedStyle(el).visibility)).toBe('hidden');
    await page.locator('.virada__opcao', { hasText: 'Reservar' }).click();
    await expect(page.getByRole('radio', { name: 'Reservar' })).toBeChecked();
    expect(await depois.evaluate((el) => getComputedStyle(el).visibility)).toBe('visible');
    expect(await antes.evaluate((el) => getComputedStyle(el).visibility)).toBe('hidden');
  });

  // Bloco 3 · "Sinal de 2047": sem script, o painel fica com data-revela vazio e as três linhas à vista.
  test('TransPlanet: as linhas do sinal ficam à vista, sem animação', async ({ page }) => {
    await page.goto('/transplanet/');
    const sinal = page.locator('.sinal');
    await sinal.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(sinal).toHaveAttribute('data-revela', '');
    const linhas = await page.locator('.sinal__linha').evaluateAll((els) =>
      els.map((el) => ({ opacidade: getComputedStyle(el).opacity, animacoes: el.getAnimations().length })),
    );
    expect(linhas).toEqual(Array.from({ length: 3 }, () => ({ opacidade: '1', animacoes: 0 })));
  });

  test('contato renderiza e os links têm href correto', async ({ page }) => {
    await page.goto('/contato/');
    // CTT-01: o h1 é o convite; a aba segue "Contato".
    await expect(page.locator('h1')).toHaveText('Bora fazer alguma coisa?');
    await expect(page).toHaveTitle(/^Contato · /);
    const main = page.locator('main');
    // Sem JS não há o que copiar: o botão não aparece, e o e-mail segue como texto e link.
    await expect(main.locator('button[data-copiar-email]')).toBeHidden();
    // Bloco 5 · P2: a linha do botão só se reserva com JS; sem ele, nada fica vazio no lugar.
    expect(await main.locator('p:has(> button[data-copiar-email])').evaluate((el) => getComputedStyle(el).minHeight)).toBe('0px');
    await expect(main.locator('[data-email-texto]')).toHaveText(`Escrever para ${EMAIL}`);
    await expect(main.locator('a[href^="mailto:"]')).toHaveAttribute('href', `mailto:${EMAIL}`);
    await expect(main.locator('a[href*="linkedin.com"]')).toHaveAttribute('href', 'https://www.linkedin.com/in/igornoliv/');
    await expect(main.locator('a[href*="instagram.com"]')).toHaveAttribute('href', 'https://www.instagram.com/igornoliv/');
  });

  // 404-02: sem script, o take fica escondido e a página segue com o título e as duas saídas.
  test('404 renderiza com o título e as saídas, sem o take', async ({ page }) => {
    const res = await page.goto('/nao-existe/');
    expect(res!.status()).toBe(404);
    await expect(page.locator('h1')).toHaveText('Esse take não entrou');
    await expect(page.locator('[data-take-perdido]')).toBeHidden();
    await expect(page.locator('[data-perdido-saidas] a')).toHaveCount(2);
  });

  // Bloco 4: sem script nada marca a caneta dos takes; ela fica parada, já riscada.
  test('takes sem JS: a caneta já vem riscada', async ({ page }) => {
    await page.goto('/the-seat-issue/');
    const canetas = await page
      .locator('.take .caneta')
      .evaluateAll((els) => els.map((e) => ({ visto: e.getAttribute('data-visto'), t: getComputedStyle(e).transform })));
    expect(canetas.length).toBeGreaterThan(0);
    for (const c of canetas) expect(c).toEqual({ visto: null, t: 'none' });
  });
});
