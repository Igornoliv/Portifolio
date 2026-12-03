import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { allRoutes, publishedInOrder, type CaseMeta } from './routes';

/**
 * Onda 6 (estágio e4), no site pronto: os metadados que só existem depois do build.
 * META-01 (a aba de cada rota, sem o ✳ como caractere, igual no og:title), META-04 (llms.txt),
 * META-05 (JSON-LD com o nome público), o manifest e o sitemap. O desenho do cartão de
 * compartilhamento (CAP-02, OG-01 a OG-05) é conferido na árvore, em tests/unit/onda6.test.ts;
 * aqui fica a prova de que o PNG servido tem a capa no meio.
 */

const ORIGIN = 'https://igornoliv.com';
const ordem = publishedInOrder();
const ladoA = ordem.filter((c) => c.side === 'A');
const ladoB = ordem.filter((c) => c.side === 'B');
const code = (c: CaseMeta) => `${c.side}${(c.side === 'A' ? ladoA : ladoB).indexOf(c) + 1}`;
/** O ✳ e os parentes dele (U+2731 a U+273A): nenhum entra em texto que leitor de tela anuncia. */
const ASTERISCO = /[✱-✺]/u;

// A aba esperada, escrita aqui de novo de propósito (src/content/site.ts não carrega fora do Astro).
// SEO (03/12/2026): cada página e cada faixa tem o seu título; nas faixas, o seoTitle do frontmatter.
const ABAS: Record<string, string> = {
  '/': 'Igor Oliveira, redator publicitário · Portfólio · IGOR',
  '/trabalhos/': 'Trabalhos de Igor Oliveira, redator · Campanhas e roteiros',
  '/sobre/': 'Sobre Igor Oliveira, redator em Mogi das Cruzes · Currículo',
  '/contato/': 'Contato · Fale com Igor Oliveira, redator em Mogi das Cruzes',
  '/the-seat-issue/': 'The Seat Issue, revista para o Grupo Tigre · Igor Oliveira',
  '/petfishing/': 'Petfishing, ação de PR para a Petlove · Igor Oliveira',
  '/transplanet/': 'TransPlanet Festival, manifesto e roteiro · Igor Oliveira',
  '/geico/': 'Vai de GEICO, plano de 12 meses no Brasil · Igor Oliveira',
  '/old-spice/': 'A caçada ao Sovaco Infinito, Old Spice · Igor Oliveira',
  '/the-energy-heist/': 'The Energy Heist, uma live para a Geely · Igor Oliveira',
  '/lispoa/': 'Levemente tropical, Brazilian Ale da LisPoa · Igor Oliveira',
  '/hotmart/': 'Isso também é ouro, campanha para a Hotmart · Igor Oliveira',
  '/liquid-death/': 'A pior influência do Brasil, Liquid Death · Igor Oliveira',
  '/dupla-surpresa/': 'Dupla Surpresa, McLanche Feliz do McDonald’s · Igor Oliveira',
  '/piraque/': 'Terror com jeitinho, Halloween da Piraquê · Igor Oliveira',
  '/mamba/': 'Era só o que faltava, campanha para a Mamba · Igor Oliveira',
};

test.describe('META-01 · títulos de aba', () => {
  test('toda rota publicada tem a aba prevista', () => {
    expect(Object.keys(ABAS).sort()).toEqual(allRoutes().sort());
  });

  for (const [rota, aba] of Object.entries(ABAS)) {
    test(`${rota} → "${aba}"`, async ({ page }) => {
      await page.goto(rota, { waitUntil: 'domcontentloaded' });
      await expect(page).toHaveTitle(aba);
      // O cartão de compartilhamento mostra o mesmo título; o nome do site é o do Igor.
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', aba);
      await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute('content', 'Igor Oliveira');
      // Sem o ✳ como caractere: o roteador anuncia o título a cada troca de página.
      expect(aba).not.toMatch(ASTERISCO);
      expect(aba.length, rota).toBeGreaterThanOrEqual(50);
      expect(aba.length, rota).toBeLessThanOrEqual(60);
      for (const sel of ['title', 'meta[property="og:title"]', 'meta[name="description"]', 'meta[property="og:description"]']) {
        const texto = sel === 'title' ? await page.title() : await page.locator(sel).getAttribute('content');
        expect(texto, `${rota} ${sel}`).not.toMatch(ASTERISCO);
      }
    });
  }

  test('o 404 é "Take perdido · Página não encontrada · Igor Oliveira" e não entra em busca', async ({ page }) => {
    const res = await page.goto('/esta-pagina-nao-existe/');
    expect(res!.status()).toBe(404);
    await expect(page).toHaveTitle('Take perdido · Página não encontrada · Igor Oliveira');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.locator('meta[property="og:image"]')).toHaveCount(0);
  });

  test('o roteador anuncia a aba nova ao trocar de página', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => !!history.state && 'index' in history.state);
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Sobre' }).click();
    await expect(page).toHaveURL(/\/sobre\/$/);
    await expect(page).toHaveTitle(ABAS['/sobre/']!);
    await expect(page.locator('.astro-route-announcer')).toHaveText(ABAS['/sobre/']!);
  });
});

test.describe('manifest', () => {
  test('nome curto "IGOR", sem símbolo, com as cores do disco', async ({ request }) => {
    const res = await request.get('/site.webmanifest');
    expect(res.status()).toBe(200);
    const texto = await res.text();
    expect(texto).not.toMatch(ASTERISCO);
    const m = JSON.parse(texto) as Record<string, string>;
    expect(m.short_name).toBe('IGOR');
    expect(m.name).toBe('Igor Oliveira · Redator');
    expect(m.theme_color).toBe('#E9B3C2');
    expect(m.background_color).toBe('#E9B3C2');
  });
});

test.describe('META-04 · llms.txt', () => {
  test('uma linha por faixa, com código, nome público e rótulo por extenso; colofão; sem ✳', async ({ request }) => {
    const res = await request.get('/llms.txt');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('text/plain');
    const texto = await res.text();
    expect(texto).not.toMatch(ASTERISCO);
    expect(texto.startsWith('# Igor Oliveira\n')).toBe(true);
    const linhas = texto.split('\n').filter((l) => /^- \[[AB]\d+ · /.test(l));
    expect(linhas).toHaveLength(ordem.length);
    for (const [i, c] of ordem.entries()) {
      // Na ordem do disco, e cada uma com o rótulo inteiro do case entre parênteses.
      expect(linhas[i], c.slug).toContain(`- [${code(c)} · ${c.nome}](${ORIGIN}/${c.slug}/): `);
      expect(linhas[i], c.slug).toContain(`, ${c.year}, ${c.label})`);
    }
    for (const titulo of ['## Páginas', '## Lado A', '## Lado B', '## Colofão', '## Contato']) expect(texto).toContain(`\n${titulo}\n`);
    expect(texto).toContain('- Nota da capa: O nome é meu. Homenagem declarada a IGOR (2019), de Tyler, the Creator.');
    expect(texto).toContain(`- 1ª prensagem · ${ordem.length} faixas`);
    expect(texto).toContain('- Esta pasta não usa cookies.');
    // Só o domínio canônico e os canais públicos.
    for (const url of texto.match(/https?:\/\/[^\s)]+/g) ?? []) {
      expect(url).toMatch(/^https:\/\/(igornoliv\.com\/|www\.(linkedin|instagram)\.com\/)/);
    }
  });
});

test.describe('META-05 · dados estruturados', () => {
  test('a home descreve a pessoa como "Redator"; cada faixa, a obra com o nome público e o caminho', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const pessoa = JSON.parse((await page.locator('script[type="application/ld+json"]').first().textContent())!) as Record<string, unknown>;
    expect(pessoa['@type']).toBe('Person');
    expect(pessoa.jobTitle).toBe('Redator');
    expect(pessoa.name).toBe('Igor Oliveira');

    for (const c of ordem) {
      await page.goto(`/${c.slug}/`, { waitUntil: 'domcontentloaded' });
      const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).flatMap((b) => JSON.parse(b) as Record<string, unknown>[]);
      const obra = ld.find((x) => x['@type'] === 'CreativeWork')!;
      expect(obra.name, c.slug).toBe(c.nome);
      expect(obra.genre, c.slug).toBe(c.label);
      expect(obra.image, c.slug).toBe(`${ORIGIN}/og/${c.slug}.png`);
      expect(obra, c.slug).not.toHaveProperty('alternateName');
      const caminho = ld.find((x) => x['@type'] === 'BreadcrumbList') as { itemListElement: { name: string; item: string }[] };
      expect(caminho.itemListElement.map((i) => i.name), c.slug).toEqual(['Início', 'Todas as faixas', c.nome]);
      expect(caminho.itemListElement.at(-1)!.item, c.slug).toBe(`${ORIGIN}/${c.slug}/`);
      expect(JSON.stringify(ld), c.slug).not.toMatch(ASTERISCO);
    }
  });
});

test.describe('sitemap', () => {
  test('lista as rotas publicadas, e só elas: sem 404, sem imagem, sem rascunho', async ({ request }) => {
    const indice = await (await request.get('/sitemap-index.xml')).text();
    const partes = [...indice.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!);
    expect(partes).toEqual([`${ORIGIN}/sitemap-0.xml`]);
    const mapa = await (await request.get('/sitemap-0.xml')).text();
    const urls = [...mapa.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!).sort();
    expect(urls).toEqual(allRoutes().map((r) => `${ORIGIN}${r}`).sort());
    expect(mapa).not.toMatch(/\/og\/|\/404|llms\.txt/);
    const robots = await (await request.get('/robots.txt')).text();
    expect(robots).toContain(`Sitemap: ${ORIGIN}/sitemap-index.xml`);
  });
});

test.describe('R18 · dá para achar os takes de fora do case', () => {
  /** Faixas com o bloco "Os takes" no ar: tem `takes:` no frontmatter e não está com publicar: false nem é ilustrativo. */
  const comTakes = ordem.filter((c) => {
    const texto = readFileSync(join(process.cwd(), 'src/content/cases', `${c.slug}.md`), 'utf8');
    return /^takes:/m.test(texto) && !/^\s+publicar:\s*false\s*$/m.test(texto) && !/^\s+ilustrativo:\s*true\s*$/m.test(texto);
  });

  test('na lista de Todas as faixas, só a faixa com takes no ar leva a marca "com takes"', async ({ page }) => {
    expect(comTakes.map((c) => c.slug)).toEqual(['the-seat-issue', 'liquid-death']);
    await page.goto('/trabalhos/');
    const lista = page.getByRole('region', { name: 'Lista das faixas' });
    await expect(lista.locator('[data-faixa-takes]')).toHaveCount(comTakes.length);
    for (const c of ordem) {
      const link = lista.locator(`a[href="/${c.slug}/"]`);
      const marca = link.locator('[data-faixa-takes]');
      if (comTakes.includes(c)) {
        await expect(marca).toHaveText('com takes');
        await expect(marca).toBeVisible();
        await expect(link).toHaveAccessibleName(/ · com takes$/);
        // E o bloco existe mesmo na página da faixa.
        await page.goto(`/${c.slug}/`, { waitUntil: 'domcontentloaded' });
        await expect(page.getByRole('heading', { name: 'Os takes' })).toHaveCount(1);
        await page.goto('/trabalhos/');
      } else {
        await expect(marca, c.slug).toHaveCount(0);
        await expect(link, c.slug).not.toHaveAccessibleName(/com takes/);
      }
    }
  });
});

/** Lê um PNG RGB(A) de 8 bits sem entrelaçamento e devolve a cor de alguns pontos. */
async function coresDoPng(buf: Buffer, pontos: [number, number][]): Promise<string[]> {
  const { inflateSync } = await import('node:zlib');
  const largura = buf.readUInt32BE(16);
  const tipo = buf[25]!;
  const canais = tipo === 6 ? 4 : tipo === 2 ? 3 : 0;
  expect(buf[24], 'PNG de 8 bits').toBe(8);
  expect(canais, 'PNG RGB ou RGBA').toBeGreaterThan(0);
  const idat: Buffer[] = [];
  for (let p = 8; p < buf.length; ) {
    const tamanho = buf.readUInt32BE(p);
    if (buf.subarray(p + 4, p + 8).toString('latin1') === 'IDAT') idat.push(buf.subarray(p + 8, p + 8 + tamanho));
    p += 12 + tamanho;
  }
  const bruto = inflateSync(Buffer.concat(idat));
  const passo = largura * canais;
  const linhas: Uint8Array[] = [];
  let anterior = new Uint8Array(passo);
  const maxY = Math.max(...pontos.map(([, y]) => y));
  for (let y = 0; y <= maxY; y++) {
    const filtro = bruto[y * (passo + 1)]!;
    const linha = Uint8Array.from(bruto.subarray(y * (passo + 1) + 1, (y + 1) * (passo + 1)));
    for (let i = 0; i < passo; i++) {
      const a = i >= canais ? linha[i - canais]! : 0;
      const b = anterior[i]!;
      const c = i >= canais ? anterior[i - canais]! : 0;
      let soma = 0;
      if (filtro === 1) soma = a;
      else if (filtro === 2) soma = b;
      else if (filtro === 3) soma = (a + b) >> 1;
      else if (filtro === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        soma = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      linha[i] = (linha[i]! + soma) & 255;
    }
    linhas.push(linha);
    anterior = linha;
  }
  return pontos.map(([x, y]) => {
    const l = linhas[y]!;
    return '#' + [0, 1, 2].map((k) => l[x * canais + k]!.toString(16).padStart(2, '0')).join('').toUpperCase();
  });
}

test.describe('CAP-02 · o PNG servido tem a capa-single no meio', () => {
  const PAPEL = '#E9B3C2';
  const TINTA = '#18110F';
  // Um ponto no canto de cada painel e um no canto da capa (fora de qualquer letra).
  const PONTOS: [number, number][] = [
    [8, 300], // painel da esquerda
    [292, 8], // capa, logo depois da borda esquerda (x 285)
    [908, 8], // capa, logo antes da borda direita (x 915)
    [1192, 300], // painel da direita
  ];

  test('Lado A: capa em papel entre painéis de tinta; Lado B: o negativo', async ({ request }) => {
    for (const c of ordem) {
      const res = await request.get(`/og/${c.slug}.png`);
      expect(res.status(), c.slug).toBe(200);
      const [esq, capaEsq, capaDir, dir] = await coresDoPng(await res.body(), PONTOS);
      const capa = c.side === 'A' ? PAPEL : TINTA;
      const painel = c.side === 'A' ? TINTA : PAPEL;
      expect([esq, capaEsq, capaDir, dir], c.slug).toEqual([painel, capa, capa, painel]);
    }
  });

  test('home, Sobre, Todas as faixas e Contato: tudo rosa, nenhuma foto', async ({ request }) => {
    for (const nome of ['home', 'sobre', 'trabalhos', 'contato']) {
      const res = await request.get(`/og/${nome}.png`);
      expect(res.status(), nome).toBe(200);
      const corpo = await res.body();
      expect(await coresDoPng(corpo, PONTOS), nome).toEqual([PAPEL, PAPEL, PAPEL, PAPEL]);
      // Cartão tipográfico pesa pouco; uma foto 1200×630 em PNG passaria fácil de 200 KB.
      expect(corpo.length, nome).toBeLessThan(120 * 1024);
    }
  });
});
