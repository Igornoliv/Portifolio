import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as copia from '../../src/content/site';
import { capa, colofao, contato, encarte, faixas, site, sobre } from '../../src/content/site';
import { buildTracks, getPublishedCases, linhaPublica, nomePublico } from '../../src/lib/cases';
import {
  arvoreDoCartao,
  cartaoDaCapa,
  cartaoDaFaixa,
  corpoDoTitulo,
  emLinhas,
  larguraEm,
  nosDaArvore,
  OG,
  textosDaArvore,
  type No,
} from '../../src/lib/og';
import { breadcrumbJsonLd, cartoesDasPaginas, caseJsonLd, personJsonLd, SELO_DA_ABA, tituloDaAba, tituloDoCase } from '../../src/lib/seo';
import { GET as llmsTxt } from '../../src/pages/llms.txt';

/**
 * Onda 6 (estágio e4): compartilhar. O cartão (CAP-02, OG-01 a OG-05, R20) é conferido na árvore
 * que vira PNG: imagem não tem texto para ler. Depois, os metadados (META-01 a META-07).
 * O que só existe no site pronto (a aba de cada rota, o sitemap) está em tests/e2e/onda6.spec.ts.
 */

const raiz = process.cwd();
const ler = (rel: string) => readFileSync(join(raiz, rel), 'utf8');
const andar = (dir: string): string[] =>
  readdirSync(join(raiz, dir)).flatMap((nome) => {
    const rel = `${dir}/${nome}`;
    return statSync(join(raiz, rel)).isDirectory() ? andar(rel) : [rel];
  });

const publicados = await getPublishedCases();
const tracks = buildTracks(publicados);
const quem = { nome: site.name, papel: site.role };
const ASTERISCO = /[✳✱✲✺✴-✹]/u;
const CAPA_UTIL = OG.capa - 2 * 44;

const estilo = (no: No) => no.props.style ?? {};
const filhos = (no: No) => no.props.children as No[];
const CORES = new Set<string>([OG.papel, OG.tinta, OG.tintaSuave, OG.papelFundo, OG.adesivo]);

/** O que vale para todo cartão, de faixa ou de página. */
function conferirDesenho(arvore: No, rotulo: string) {
  // 1200×630, três colunas: painel, capa quadrada de 630 no meio (de x 285 a 915), painel.
  expect(estilo(arvore).width, rotulo).toBe(1200);
  expect(estilo(arvore).height, rotulo).toBe(630);
  const colunas = filhos(arvore);
  expect(colunas.map((c) => estilo(c).width), rotulo).toEqual([285, 630, 285]);
  for (const c of colunas) expect(estilo(c).height, rotulo).toBe(630);
  const nos = nosDaArvore(arvore);
  // Só flexbox e posição absoluta (o satori não entende mais que isso).
  for (const n of nos.filter((x) => x.type === 'div')) expect(estilo(n).display, rotulo).toBe('flex');
  // Nunca foto: toda imagem do cartão é desenho em SVG (o ✳ e os traços).
  const imagens = nos.filter((x) => x.type === 'img');
  expect(imagens.length, rotulo).toBeGreaterThan(0);
  for (const i of imagens) expect(i.props.src, rotulo).toMatch(/^data:image\/svg\+xml;utf8,/);
  expect(nos.filter((x) => !['div', 'img'].includes(x.type)), rotulo).toEqual([]);
  // Cor: só os tokens do site. A tinta é #18110F (OG-05).
  for (const n of nos) {
    for (const prop of ['color', 'background'] as const) {
      const v = estilo(n)[prop];
      if (typeof v === 'string') expect(CORES.has(v), `${rotulo}: ${prop} ${v}`).toBe(true);
    }
  }
  // Tipo: só Archivo, nos pesos 900, 600 e 500 (OG-04). Sem Courier: o narrador não aparece aqui.
  for (const n of nos) {
    if (estilo(n).fontFamily !== undefined) expect(estilo(n).fontFamily, rotulo).toBe('Archivo');
    if (estilo(n).fontWeight !== undefined) expect([900, 600, 500], rotulo).toContain(estilo(n).fontWeight);
  }
  // Sem o ✳ como caractere: ele é desenho.
  for (const t of textosDaArvore(arvore)) expect(t, rotulo).not.toMatch(ASTERISCO);
}

describe('CAP-02 e OG-02 · o cartão de cada faixa é a capa-single', () => {
  it('há faixas publicadas', () => {
    expect(tracks.length).toBeGreaterThan(0);
  });

  it.each(tracks.map((t) => [t.entry.data.slug, t] as const))('%s', (_slug, t) => {
    const d = t.entry.data;
    const dados = cartaoDaCapa(t);
    const cartao = cartaoDaFaixa(dados, quem, capa.tiraDaCapa);
    const arvore = arvoreDoCartao(cartao);
    conferirDesenho(arvore, d.slug);
    const [esquerda, meio, direita] = filhos(arvore) as [No, No, No];
    const textoDe = (no: No) => textosDaArvore(no);

    // A capa: o nome público (o mesmo do h1, da barra e da aba), a linha e o rótulo curto.
    const nome = nomePublico(t.entry);
    expect(cartao.capa.titulo.map((l) => l.texto).join(' ')).toBe(nome);
    for (const l of cartao.capa.titulo) expect(textoDe(meio)).toContain(l.texto);
    const linha = linhaPublica(t.entry);
    if (linha) expect(textoDe(meio)).toContain(linha);
    else expect(cartao.capa.linha).toBeUndefined();
    expect(d.rotuloCurto, 'toda faixa publicada tem rótulo curto').toBeTruthy();
    expect(textoDe(meio)).toContain(d.rotuloCurto);
    expect(textoDe(meio)).toContain(`${d.brand} · ${d.year}`);
    // O nome sai em 900, em caixa-alta, e cada linha cabe na capa sem quebrar.
    const titulo = nosDaArvore(meio).find((n) => estilo(n).fontSize === cartao.capa.corpo && estilo(n).fontWeight === 900)!;
    expect(titulo, 'o bloco do nome').toBeDefined();
    expect(estilo(titulo).textTransform).toBe('uppercase');
    for (const l of cartao.capa.titulo) expect(larguraEm(l.texto) * cartao.capa.corpo, l.texto).toBeLessThanOrEqual(CAPA_UTIL);
    expect(cartao.capa.titulo.length).toBeLessThanOrEqual(4);
    expect(cartao.capa.corpo).toBeGreaterThanOrEqual(48);

    // Lado A em papel entre painéis de tinta; Lado B em negativo.
    expect(estilo(meio).background).toBe(d.side === 'A' ? OG.papel : OG.tinta);
    expect(estilo(meio).color).toBe(d.side === 'A' ? OG.tinta : OG.papel);
    for (const painel of [esquerda, direita]) expect(estilo(painel).background).toBe(d.side === 'A' ? OG.tinta : OG.papel);

    // À esquerda, o código e "Tira da capa."; à direita, quem assina e o endereço.
    expect(textoDe(esquerda)).toEqual([t.code, `${capa.tiraDaCapa}.`]);
    expect(textoDe(direita)).toEqual([site.name, site.role.toLowerCase(), 'igornoliv.com']);

    // Adesivo só com prêmio, com a tinta por cima do vermelho.
    const adesivo = nosDaArvore(meio).filter((n) => estilo(n).background === OG.adesivo);
    expect(adesivo).toHaveLength(dados.premio ? 1 : 0);
    if (dados.premio) {
      expect(textosDaArvore(adesivo[0])).toEqual([dados.premio]);
      expect(estilo(adesivo[0]!).color).toBe(OG.tinta);
    }
    // O nome de trabalho antigo não vai para o cartão.
    if (d.project !== nome && !d.brand.includes(d.project)) expect(textosDaArvore(arvore).join(' | ')).not.toContain(d.project);
  });

  it('quem corta a prévia em quadrado ainda lê nome, linha e rótulo: tudo isso mora na coluna do meio', () => {
    for (const t of tracks) {
      const arvore = arvoreDoCartao(cartaoDaFaixa(cartaoDaCapa(t), quem, capa.tiraDaCapa));
      const [esquerda, , direita] = filhos(arvore) as [No, No, No];
      const lados = [...textosDaArvore(esquerda), ...textosDaArvore(direita)].join(' | ');
      expect(lados, t.entry.data.slug).not.toContain(t.entry.data.rotuloCurto);
      expect(lados, t.entry.data.slug).not.toContain(nomePublico(t.entry));
    }
  });

  it('o nome quebra em linhas inteiras, sem partir palavra nem hífen', () => {
    expect(emLinhas('Vai de GAI-CO.', 7).map((l) => l.texto)).toEqual(['Vai de', 'GAI-CO.']);
    expect(emLinhas('Petfishing', 3).map((l) => l.texto)).toEqual(['Petfishing']);
    expect(emLinhas('  A   caçada ao  Sovaco Infinito ', 9).map((l) => l.texto).join(' ')).toBe('A caçada ao Sovaco Infinito');
    // O corpo desce até a maior palavra caber; nunca passa do teto.
    expect(corpoDoTitulo(['Oi'], 92)).toBe(92);
    const corpo = corpoDoTitulo(['Transplanetariamente'], 92);
    expect(corpo).toBeLessThan(92);
    expect(larguraEm('Transplanetariamente') * corpo).toBeLessThanOrEqual(CAPA_UTIL);
  });

  it('OG-04: o desenho carrega a Archivo estática em 900, 600 e 500, e mais nenhuma fonte', () => {
    const og = ler('src/pages/og/[slug].png.ts');
    const fontes = [...og.matchAll(/font\('([^']+)', '([^']+)'\)/g)].map((m) => `${m[1]}/${m[2]}`);
    expect(fontes).toEqual([
      '@fontsource/archivo/archivo-latin-900-normal.woff',
      '@fontsource/archivo/archivo-latin-600-normal.woff',
      '@fontsource/archivo/archivo-latin-500-normal.woff',
    ]);
    expect(og).not.toMatch(/courier|plex|archivo-black/i);
    // E a licença vai junto com o site (BASE-12).
    expect(ler('public/fonts/OFL-archivo.txt')).toMatch(/SIL OPEN FONT LICENSE/i);
  });

  it('o desenho lê o cartão da capa: nem project, nem title, nem imagem do case, nem foto', () => {
    const fontes = ['src/pages/og/[slug].png.ts', 'src/lib/og.ts'].map(ler).join('\n');
    expect(fontes).not.toMatch(/data\.(project|title|cover)\b/);
    expect(fontes).not.toMatch(/\.(webp|jpe?g|avif)\b/);
    expect(fontes).not.toMatch(/assets\/(sobre|cases)/);
  });
});

describe('OG-01 · a home', () => {
  const cartao = cartoesDasPaginas({ faixas: tracks.length }).home;
  const arvore = arvoreDoCartao(cartao);

  it('rosa, IGOR e a chamada, com a última linha sublinhada (desenhada)', () => {
    conferirDesenho(arvore, 'home');
    expect(cartao.tema).toBe('papel');
    for (const coluna of filhos(arvore)) expect(estilo(coluna).background).toBe(OG.papel);
    const textos = textosDaArvore(arvore);
    expect(textos).toContain('IGOR');
    // As três linhas da capa; a última vem sublinhada, como na home. Nada riscado.
    expect(cartao.capa.titulo).toEqual([
      { texto: capa.chamada[0] },
      { texto: capa.chamada[1] },
      { texto: capa.chamada[2], sublinhada: true },
    ]);
    for (const l of cartao.capa.titulo) expect(textos).toContain(l.texto);
    // Os traços são <path> dentro de SVG, por cima do texto (posição absoluta): nada de text-decoration.
    const tracos = nosDaArvore(arvore).filter((n) => n.type === 'img' && estilo(n).position === 'absolute');
    expect(tracos).toHaveLength(1);
    for (const t of tracos) expect(decodeURIComponent(t.props.src!)).toMatch(/<path d="M3 /);
    for (const n of nosDaArvore(arvore)) expect(estilo(n).textDecoration).toBeUndefined();
    // Cada linha da chamada cabe inteira na capa.
    for (const l of cartao.capa.titulo) expect(larguraEm(l.texto) * cartao.capa.corpo, l.texto).toBeLessThanOrEqual(CAPA_UTIL);
  });

  it('assina "Igor Oliveira · redator" e conta as faixas da coleção, sem placar de riscos', () => {
    const [esquerda, meio, direita] = filhos(arvore) as [No, No, No];
    expect(textosDaArvore(direita)).toEqual(['Portfólio', site.name, 'redator', 'igornoliv.com']);
    expect(textosDaArvore(esquerda)).toEqual([`${tracks.length} faixas`]);
    expect(textosDaArvore(meio)).not.toContain(encarte.takesContador(1));
  });
});

describe('OG-03 · Sobre, Todas as faixas e Contato', () => {
  const cartoes = cartoesDasPaginas({ faixas: tracks.length });

  it('o Sobre diz "Créditos" e a última linha dos créditos: "2026 · ideias"', () => {
    const arvore = arvoreDoCartao(cartoes.sobre);
    conferirDesenho(arvore, 'sobre');
    const [esquerda, meio, direita] = filhos(arvore) as [No, No, No];
    expect(textosDaArvore(esquerda)).toEqual([sobre.h1]);
    expect(textosDaArvore(meio).slice(0, 3)).toEqual([sobre.rotulo, sobre.autorAno, sobre.autorOQue]);
    expect(textosDaArvore(direita)).toEqual(['Portfólio', site.name, 'redator', 'igornoliv.com']);
  });

  it('Todas as faixas e Contato dizem o que a página diz', () => {
    const trabalhos = arvoreDoCartao(cartoes.trabalhos);
    conferirDesenho(trabalhos, 'trabalhos');
    expect(cartoes.trabalhos.capa.titulo.map((l) => l.texto).join(' ')).toBe(faixas.trabalhosH1);
    expect(textosDaArvore(trabalhos)).toContain(capa.podePular);
    expect(textosDaArvore(trabalhos)).toContain(`${tracks.length} faixas`);

    const contatoArvore = arvoreDoCartao(cartoes.contato);
    conferirDesenho(contatoArvore, 'contato');
    expect(cartoes.contato.capa.titulo.map((l) => l.texto).join(' ')).toBe(contato.h1);
    expect(textosDaArvore(contatoArvore)).toContain(contato.apoio);
    expect(textosDaArvore(contatoArvore)).toContain(site.email);
  });

  it('em todo cartão de página, cada linha do título cabe na capa', () => {
    for (const [nome, c] of Object.entries(cartoes)) {
      for (const l of c.capa.titulo) expect(larguraEm(l.texto) * c.capa.corpo, `${nome}: ${l.texto}`).toBeLessThanOrEqual(CAPA_UTIL);
    }
  });
});

describe('META-01 · títulos de aba', () => {
  // SEO (03/12/2026): cada página e cada faixa tem título e descrição próprios.
  const paginasSeo = Object.entries(copia.seo).map(([nome, p]) => ({ nome, titulo: p.titulo, description: p.description }));
  // Só as faixas do site: a faixa-de-teste (tests/fixtures/cases, PORTFOLIO_FIXTURES=1) não tem seoTitle.
  const doSite = tracks.filter((t) => t.entry.filePath?.startsWith('src/content/cases/'));
  const faixasSeo = doSite.map((t) => ({
    nome: t.entry.data.slug,
    titulo: tituloDoCase(t.entry.data.seoTitle, t.code, nomePublico(t.entry)),
    description: t.entry.data.seoDescription,
  }));
  const todas = [...paginasSeo, ...faixasSeo];

  it('sem seoTitle, a aba do case cai no selo "IGOR", sem o ✳ como caractere', () => {
    expect(SELO_DA_ABA).toBe('IGOR');
    expect(tituloDaAba('A1 · The Seat Issue')).toBe('A1 · The Seat Issue · IGOR');
    expect(tituloDoCase(undefined, 'A1', 'The Seat Issue')).toBe('A1 · The Seat Issue · IGOR');
    expect(tituloDoCase('The Seat Issue, revista para o Grupo Tigre · Igor Oliveira', 'A1', 'The Seat Issue')).toBe(
      'The Seat Issue, revista para o Grupo Tigre · Igor Oliveira',
    );
  });

  it('os títulos das páginas são os aprovados', () => {
    expect(copia.seo.home.titulo).toBe('Igor Oliveira, redator publicitário · Portfólio · IGOR');
    expect(copia.seo.home.description).toBe(site.description);
    expect(copia.seo.trabalhos.titulo).toBe('Trabalhos de Igor Oliveira, redator · Campanhas e roteiros');
    expect(copia.seo.sobre.titulo).toBe('Sobre Igor Oliveira, redator em Mogi das Cruzes · Currículo');
    expect(copia.seo.contato.titulo).toBe('Contato · Fale com Igor Oliveira, redator em Mogi das Cruzes');
    expect(copia.seo.perdido.titulo).toBe('Take perdido · Página não encontrada · Igor Oliveira');
    expect(copia.seo.perdido.description).toBe(copia.perdido.description);
  });

  it('título de 50 a 60 caracteres e descrição de 140 a 160, todos diferentes', () => {
    // Toda faixa publicada tem o seu seoTitle: o "A1 · … · IGOR" é só a rede de proteção.
    expect(doSite.length).toBeGreaterThan(0);
    for (const t of doSite) expect(t.entry.data.seoTitle, t.entry.data.slug).toBeTruthy();
    for (const { nome, titulo, description } of todas) {
      expect(titulo.length, `${nome}: ${titulo}`).toBeGreaterThanOrEqual(50);
      expect(titulo.length, `${nome}: ${titulo}`).toBeLessThanOrEqual(60);
      expect(description.length, `${nome}: ${description}`).toBeGreaterThanOrEqual(140);
      expect(description.length, `${nome}: ${description}`).toBeLessThanOrEqual(160);
    }
    expect(new Set(todas.map((t) => t.titulo)).size).toBe(todas.length);
    expect(new Set(todas.map((t) => t.description)).size).toBe(todas.length);
  });

  it('guia de estilo: sem ✳, travessão, meia-risca, aspas retas, espaço duplo nem ponto final no título', () => {
    for (const { nome, titulo, description } of todas) {
      for (const t of [titulo, description]) {
        expect(t, nome).not.toMatch(ASTERISCO);
        expect(t, nome).not.toMatch(/[—–"']|\s{2}|\s[.,:;]/);
      }
      expect(titulo, nome).not.toMatch(/\.$/);
    }
  });

  it('o título de cada faixa começa pelo nome público (BASE-05)', () => {
    for (const t of doSite) expect(t.entry.data.seoTitle!.startsWith(nomePublico(t.entry)), t.entry.data.slug).toBe(true);
  });

  it('toda página monta a aba pelo mesmo lugar', () => {
    const paginas = andar('src/pages').filter((f) => f.endsWith('.astro'));
    expect(paginas).toHaveLength(6);
    for (const f of paginas) {
      const fonte = ler(f);
      const doCase = f.includes('[slug]');
      expect(fonte, f).toMatch(doCase ? /title=\{tituloDoCase\(/ : /title=\{seo\.\w+\.titulo\}/);
      expect(fonte, f).toMatch(doCase ? /description=\{c\.seoDescription\}/ : /description=\{seo\.\w+\.description\}/);
      expect(fonte, f).not.toMatch(/title=\{`/);
    }
  });

  it('o manifest diz "IGOR", sem símbolo e sem "criativo"', () => {
    const manifest = JSON.parse(ler('public/site.webmanifest')) as { name: string; short_name: string };
    expect(manifest.short_name).toBe('IGOR');
    expect(manifest.name).toBe(`${site.name} · ${site.role}`);
    expect(JSON.stringify(manifest)).not.toMatch(ASTERISCO);
  });
});

describe('META-02 e META-03 · o papel e as descrições', () => {
  it('o papel é "Redator", e nenhuma descrição promete cargo nem cita a agência antiga', () => {
    expect(site.role).toBe('Redator');
    expect(site.description.length).toBeGreaterThanOrEqual(50);
    expect(site.description.length).toBeLessThanOrEqual(160);
    const paginas = andar('src/pages').filter((f) => f.endsWith('.astro')).map(ler).join('\n');
    for (const texto of [site.description, paginas, ler('public/site.webmanifest')]) {
      expect(texto).not.toMatch(/Redator criativo|Saliva/i);
    }
  });
});

describe('META-04 · llms.txt', () => {
  it('uma linha por faixa: código · nome público, a linha e (marca, ano, rótulo por extenso)', async () => {
    const texto = await (await llmsTxt({} as Parameters<typeof llmsTxt>[0])).text();
    for (const t of tracks) {
      const d = t.entry.data;
      const linha = linhaPublica(t.entry);
      expect(texto).toContain(
        `- [${t.code} · ${nomePublico(t.entry)}](https://igornoliv.com/${d.slug}/): ${linha ? `${linha} ` : ''}(${d.brand}, ${d.year}, ${d.label})`,
      );
    }
    // Lado A antes do Lado B, cada um com as suas faixas.
    expect(texto.indexOf('## Lado A')).toBeGreaterThan(0);
    expect(texto.indexOf('## Lado B')).toBeGreaterThan(texto.indexOf('## Lado A'));
  });

  it('traz o colofão (a homenagem declarada) e não usa o ✳ como caractere', async () => {
    const texto = await (await llmsTxt({} as Parameters<typeof llmsTxt>[0])).text();
    expect(texto).toContain('## Colofão');
    expect(texto).toContain(`- ${colofao.titulo}: ${colofao.nota}`);
    expect(texto).toContain(`${colofao.prensagem}ª prensagem · ${tracks.length} faixas`);
    expect(texto).toContain(colofao.cookies);
    expect(texto).not.toMatch(ASTERISCO);
    expect(texto).toContain(`> ${site.description}`);
    // As páginas, pelo nome que o site usa.
    expect(texto).toContain(`- [${faixas.trabalhosH1}](https://igornoliv.com/trabalhos/)`);
    // Nada de e-mail no domínio do site: o contato é o Gmail.
    expect(texto).toContain(`- E-mail: ${site.email}`);
  });
});

describe('META-05 · dados estruturados com o nome público', () => {
  it('a obra e o caminho dizem o nome da capa; sem segundo nome', () => {
    for (const t of tracks) {
      const ld = caseJsonLd(t.entry);
      expect(ld.name).toBe(nomePublico(t.entry));
      expect(ld).not.toHaveProperty('alternateName');
      expect(ld.genre).toBe(t.entry.data.label);
      expect(ld.image).toBe(`https://igornoliv.com/og/${t.entry.data.slug}.png`);
    }
    const caminho = breadcrumbJsonLd([{ name: 'Início', path: '/' }]);
    expect(caminho.itemListElement[0]!.name).toBe('Início');
  });

  it('a pessoa é "Redator", sem adjetivo', () => {
    expect(personJsonLd().jobTitle).toBe('Redator');
  });
});

describe('META-07 · nenhum campo de site.ts sem uso', () => {
  const fonte = andar('src')
    .filter((f) => /\.(astro|ts)$/.test(f) && f !== 'src/content/site.ts')
    .map(ler)
    .join('\n');

  it('cada chave de cada objeto de copy aparece em algum componente, página ou lib', () => {
    const orfas: string[] = [];
    for (const [objeto, valor] of Object.entries(copia)) {
      if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) continue;
      for (const chave of Object.keys(valor)) {
        // Vale "objeto.chave" e também a chave tirada por desestruturação ("const { chave } = site").
        if (!new RegExp(`(\\.|[{,]\\s*)${chave}\\b`).test(fonte)) orfas.push(`${objeto}.${chave}`);
      }
    }
    expect(orfas).toEqual([]);
  });

  it('a frase do rodapé é o tagline, e o footerCta saiu', () => {
    expect(ler('src/components/Footer.astro')).toMatch(/\{site\.tagline\}/);
    expect(ler('src/content/site.ts')).not.toMatch(/footerCta|positioning/);
  });
});
