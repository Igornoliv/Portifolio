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

  it('"M3 8 C 70 3" aparece uma vez só em src/, em lib/traco.ts', () => {
    const com = fonte.filter((p) => ler(p).includes('M3 8 C 70 3'));
    expect(com).toEqual(['src/lib/traco.ts']);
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

  it('em Traco.astro, só o <svg> é aria-hidden (o <span> pode morar dentro do h1)', () => {
    const traco = ler('src/components/Traco.astro');
    const marcacao = traco.slice(traco.lastIndexOf('---') + 3);
    const ocultos = [...marcacao.matchAll(/<(\w+)[^>]*\baria-hidden=/g)].map((m) => m[1]);
    expect(ocultos).toEqual(['svg']);
    // Tudo numa linha só: nenhum espaço em branco vira texto entre o <span>, o <svg> e o <path>.
    expect(marcacao.trim().split('\n')).toHaveLength(1);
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
