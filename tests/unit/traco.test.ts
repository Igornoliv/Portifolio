import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { capa } from '../../src/content/site';
import { TRACO_D, TRACO_VIEWBOX } from '../../src/lib/traco';
import { palavrasProibidas } from '../../src/lib/vocabulario';

/**
 * Bloco 1, passo 1 (EXP-01, EXP-02): a caneta é um desenho só (lib/traco.ts), um componente só
 * (Traco.astro) e um script só para o "já visto" (scripts/visto.ts), fora do arquivo do menu.
 * Passo 2 (EXP-03): a capa da home usa o mesmo Traco, e as tarjas da abertura passam na VOC-01.
 */

const ler = (p: string) => readFileSync(p, 'utf8');
const arquivos = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? arquivos(p) : [p.replaceAll('\\', '/')];
  });
const fonte = arquivos('src').filter((p) => /\.(astro|ts|css|mjs|md|yaml)$/.test(p));

describe('EXP-02 · o traço de caneta mora num lugar só', () => {
  it('a curva é a de sempre, com a caixa de 400×14', () => {
    expect(TRACO_D.startsWith('M3 8 C 70 3')).toBe(true);
    expect(TRACO_VIEWBOX).toBe('0 0 400 14');
  });

  it('a curva aparece em lib/traco.ts e, pintada, em global.css (uma por cor)', () => {
    const com = fonte.filter((p) => ler(p).includes('M3 8 C 70 3'));
    expect(com.sort()).toEqual(['src/lib/traco.ts', 'src/styles/global.css']);
    const global = ler('src/styles/global.css');
    // Bloco 5: a risca é a mesma curva, na mesma caixa, já pintada (sem máscara, que o WebKit não
    // pinta em caixa inline quebrada em linhas). Duas: tinta (404) e rosa (takes).
    const uris = [...global.matchAll(/url\("data:image\/svg\+xml,([^"]+)"\)/g)]
      .map((m) => decodeURIComponent(m[1]!))
      .filter((svg) => svg.includes('M3 8 C 70 3'));
    expect(uris).toHaveLength(2);
    expect(global.split('M3 8 C 70 3')).toHaveLength(3);
    const cor = (nome: string) => global.match(new RegExp(`--color-${nome}:\\s*(#[0-9A-Fa-f]{6})`))?.[1]?.toUpperCase();
    const tinta = cor('ink');
    const rosa = cor('paper-deep');
    expect(tinta).toMatch(/^#[0-9A-F]{6}$/);
    expect(rosa).toMatch(/^#[0-9A-F]{6}$/);
    for (const svg of uris) {
      expect(svg.match(/\bd='([^']+)'/)?.[1]).toBe(TRACO_D);
      expect(svg.match(/viewBox='([^']+)'/)?.[1]).toBe(TRACO_VIEWBOX);
    }
    expect(uris.map((svg) => svg.match(/stroke='([^']+)'/)?.[1]?.toUpperCase()).sort()).toEqual([tinta, rosa].sort());
    // Cada cor no seu nome: a de tinta é o padrão (404), a rosa vai para os takes.
    const curvaDe = (nome: string) =>
      decodeURIComponent(global.match(new RegExp(`--traco-risca-${nome}:\\s*url\\("data:image/svg\\+xml,([^"]+)"\\)`))?.[1] ?? '')
        .match(/stroke='([^']+)'/)?.[1]
        ?.toUpperCase();
    expect(curvaDe('tinta')).toBe(tinta);
    expect(curvaDe('rosa')).toBe(rosa);
    // O ::before pinta a curva como fundo, sem máscara, com a de tinta como padrão.
    const antes = global.match(/\.caneta__tinta::before\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(antes).toMatch(/background:\s*var\(--traco-risca,\s*var\(--traco-risca-tinta\)\)\s+0 58% \/ 100% 0\.36em no-repeat;/);
    expect(antes).toMatch(/(^|\s)box-decoration-break:\s*clone;/);
    expect(antes).not.toMatch(/mask/);
    expect(global).not.toContain('--traco-mascara');
    // Os takes trocam para a rosa; onde o clone só tem prefixo, o take quebra sem balance (N2).
    const encarte = ler('src/styles/encarte.css');
    const delTake = encarte.match(/\ndel\.take__texto\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(delTake).toMatch(/--traco-risca:\s*var\(--traco-risca-rosa\);/);
    expect(encarte).toMatch(
      /@supports not \(box-decoration-break: clone\)\s*\{\s*del\.take__texto\s*\{\s*text-wrap:\s*wrap;\s*\}\s*\}/,
    );
  });

  it('a capa da home não desenha o traço à mão: usa o componente, com gatilho de carga', () => {
    const capaHome = ler('src/components/AlbumCover.astro');
    expect(capaHome).not.toContain('<path');
    expect(capaHome).toMatch(/import Traco from '\.\/Traco\.astro'/);
    expect(capaHome).toMatch(/<Traco forma="sublinha" gatilho="carga" \/>/);
  });

  it('o Sobre não desenha o traço à mão: usa o componente', () => {
    const sobre = ler('src/pages/sobre/index.astro');
    expect(sobre).not.toContain('<path');
    expect(sobre).toMatch(/import Traco from '..\/..\/components\/Traco.astro'/);
    expect(sobre).toMatch(/<Traco forma="sublinha" gatilho="visto" \/>/);
  });

  it('o cartão OG importa a mesma curva', () => {
    const og = ler('src/lib/og.ts');
    expect(og).toMatch(/import \{[^}]*\bTRACO_D\b[^}]*\} from '\.\/traco'/);
    expect(og).not.toContain('M3 8 C 70 3');
  });

  it('em Traco.astro, sublinha: só o <svg> é aria-hidden; risca: só o <span> da caneta', () => {
    const traco = ler('src/components/Traco.astro');
    const marcacao = traco.slice(traco.lastIndexOf('---') + 3);
    // Tudo numa linha só: nenhum espaço em branco vira texto entre o <span>, o <svg> e o <path>.
    expect(marcacao.trim().split('\n')).toHaveLength(1);
    const ocultos = (trecho: string) => [...trecho.matchAll(/<(\w+)[^>]*\baria-hidden=/g)].map((m) => m[0]);
    const [risca, sublinha] = marcacao.split(" : <span class:list={['caneta', extra]} data-forma={forma}");
    expect(risca).toContain("forma === 'risca' ?");
    expect(sublinha).toBeDefined();
    // O <span> da sublinha não tem texto e pode morar dentro do h1: só o <svg> sai da leitura.
    expect(ocultos(sublinha!).map((t) => t.slice(1, 4))).toEqual(['svg']);
    // Na risca a tinta repete o texto do <del>: o <span> inteiro sai da leitura, e nenhum outro.
    const r = ocultos(risca!);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatch(/^<span class:list=\{\['caneta', extra\]\}/);
  });
});

describe('EXP-01 · o "já visto"', () => {
  const visto = ler('src/scripts/visto.ts');
  const codigo = visto.replace(/\/\/.*$/gm, '');

  it('usa IntersectionObserver, sem ouvir rolagem nem redimensionamento', () => {
    expect(codigo).toContain('new IntersectionObserver(');
    expect(codigo).not.toMatch(/['"]scroll['"]/);
    expect(codigo).not.toMatch(/['"]resize['"]/);
    // Bloco 2: o terceiro ouvinte é o focusin das capas da Prensa (o foco deixa a capa pronta).
    expect(codigo.match(/addEventListener\(/g)).toHaveLength(3);
    expect(codigo).toContain("addEventListener('focusin'");
  });

  it('entra pelo cabeçalho, num <script> próprio, que não importa o menu', () => {
    const header = ler('src/components/Header.astro');
    const scripts = [...header.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]!);
    const doVisto = scripts.filter((s) => s.includes("import '../scripts/visto.ts'"));
    expect(doVisto).toHaveLength(1);
    expect(doVisto[0]).not.toMatch(/import '[^']*menu/);
  });
});

describe('EXP-03 · as tarjas da abertura', () => {
  it('são três, uma por linha da chamada: Novela, Disco, Redação', () => {
    expect(capa.tarjas).toEqual(['Novela', 'Disco', 'Redação']);
    expect(capa.tarjas).toHaveLength(capa.chamada.length);
  });

  it('passam na trava de vocabulário (VOC-01)', () => {
    expect(capa.tarjas.flatMap((t) => palavrasProibidas(t))).toEqual([]);
  });

  it('nenhum texto de interface fala em "cigano"', () => {
    const interfaceDoSite = fonte.filter(
      (p) => p === 'src/content/site.ts' || /^src\/(components|pages|layouts)\//.test(p),
    );
    expect(interfaceDoSite.length).toBeGreaterThan(10);
    expect(interfaceDoSite.filter((p) => /cigan/i.test(ler(p)))).toEqual([]);
  });
});
