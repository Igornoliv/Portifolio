import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildTracks, getPublishedCases, linhaPublica, nomePublico } from '../../src/lib/cases';
import { cartaoDaCapa } from '../../src/lib/og';
import { capa as copyCapa, h1DaCapa, seo, site } from '../../src/content/site';

/**
 * Onda 3 (estágio e2), segunda parte: o OG como capa-single (AC-07), a copy da capa da home
 * (HOM-01, HOM-04) e as guardas de estado vazio (BASE-09).
 */

const publicados = await getPublishedCases();
const tracks = buildTracks(publicados);
const ler = (p: string) => readFileSync(p, 'utf8');

describe('AC-07 · o OG de cada case é a capa-single, com o mesmo nome', () => {
  it.each(tracks.map((t) => [t.entry.data.slug, t] as const))('%s', (_s, t) => {
    const d = t.entry.data;
    const c = cartaoDaCapa(t);
    expect(c.nome).toBe(nomePublico(t.entry));
    expect(c.linha).toBe(linhaPublica(t.entry));
    expect(c.code).toBe(t.code);
    expect(c.lado).toBe(d.side);
    // O OG de todo case com rótulo contém o rótulo (curto), a marca e o ano.
    expect(c.pe).toBe([d.brand, d.year, d.rotuloCurto].join(' · '));
    // Onde o nome de trabalho era outro, ele não vai para o cartão.
    if (d.project !== c.nome && !c.pe.includes(d.project)) expect(JSON.stringify(c)).not.toContain(d.project);
  });

  it('o desenho do OG lê o cartão da capa, não o project nem o title', () => {
    const og = ler('src/pages/og/[slug].png.ts');
    expect(og).toContain('cartaoDaCapa(');
    expect(og).not.toMatch(/data\.(project|title)\b/);
  });

  it('só os premiados levam adesivo no OG', () => {
    const comPremio = tracks.filter((t) => cartaoDaCapa(t).premio).map((t) => [t.entry.data.slug, cartaoDaCapa(t).premio]);
    expect(comPremio).toEqual([
      ['transplanet', 'Ouro'],
      ['lispoa', 'Bronze'],
      ['piraque', 'Shortlist'],
    ]);
  });
});

describe('HOM-01 · a copy da capa', () => {
  it('o h1 é a chamada em três linhas, lida como uma frase só (briefing de 30/11)', () => {
    expect(copyCapa.chamada).toEqual(['Um Igor virou novela.', 'Outro virou disco.', 'Este virou redator.']);
    expect(h1DaCapa).toBe('Um Igor virou novela. Outro virou disco. Este virou redator.');
    expect(site.role).toBe('Redator');
  });

  it('apoio (D09) e objetivo (D02) como decididos; a description cabe em 160 caracteres', () => {
    expect([copyCapa.apoioAnos, copyCapa.apoioVirada].join(' ')).toBe('Cinco anos escrevendo pra marca. Em 2026, virei o disco.');
    expect(copyCapa.objetivo).toBe('Ideias primeiro. Depois a gente discute a vírgula.');
    expect(site.description.length).toBeLessThanOrEqual(160);
    expect(site.description).not.toMatch(/criativo/i);
  });

  it('os "cinco anos" batem com o Sobre: a experiência de lá começa em 2021', () => {
    // Onda 4: a experiência do Sobre vem da coleção `sessoes` (CON-19); a mais antiga começa em 2021
    // e o link da capa leva a ela (#sessoes).
    const sobre = ler('src/pages/sobre/index.astro');
    expect(ler('src/content/sessoes/sessao-05.yaml')).toMatch(/^inicio: 2021\r?$/m);
    // A description do Sobre (SEO, 03/12/2026) diz o ano em que os cinco anos começam.
    expect(seo.sobre.description).toMatch(/para marcas desde 2021/);
    expect(sobre).toMatch(/id="sessoes"/);
    expect(ler('src/components/AlbumCover.astro')).toContain('href="/sobre/#sessoes"');
  });

  it('nenhuma copy da capa tem travessão nem fala de caneta', () => {
    const tudo = JSON.stringify(copyCapa);
    expect(tudo).not.toMatch(/[—–]/);
    expect(tudo).not.toMatch(/caneta/i);
  });

  it('a capa não tem tracklist, e a variante de capa da Tracklist saiu (HOM-04)', () => {
    expect(ler('src/components/AlbumCover.astro')).not.toMatch(/Tracklist/);
    expect(ler('src/components/Tracklist.astro')).not.toMatch(/variant/);
  });

  it('nada de desenho de vinil: a capa não tem disco, sulco nem imagem', () => {
    const capa = ler('src/components/AlbumCover.astro') + ler('src/styles/home.css');
    expect(capa).not.toMatch(/<img|<Picture|<circle|radial-gradient|conic-gradient|vinil|sulco/i);
  });
});

describe('BASE-09 · guardas de estado vazio', () => {
  it('home: lado sem faixa não aparece, e a capa aguenta o disco vazio', () => {
    const home = ler('src/pages/index.astro');
    expect(home).toContain('ladoA.length > 0 &&');
    expect(home).toContain('ladoB.length > 0 &&');
    expect(home).toContain('tracks[0] ?? null');
    const capa = ler('src/components/AlbumCover.astro');
    expect(capa).toContain('primeira && (');
    expect(capa).toContain('premiada && premio && (');
  });

  it('Todas as faixas: sem faixa, sem lista e sem parede; lado vazio não ganha coluna', () => {
    const t = ler('src/pages/trabalhos/index.astro');
    expect(t.split('tracks.length > 0 && (').length - 1).toBe(2);
    expect(t).toContain('.filter((l) => l.tracks.length > 0)');
  });

  it('bônus vazio: a seção some', () => {
    expect(ler('src/components/BonusTracks.astro')).toContain('tracks.length > 0 && (');
  });

  it('capa-single sem linha não desenha a linha; card do fim sem linha não deixa um vazio', () => {
    expect(ler('src/components/CapaSingle.astro')).toContain('{linha && <p class="capa__linha" lang={c.idioma}>');
    expect(ler('src/components/ProximaFaixa.astro')).toContain('trackLine(next.entry) && <');
  });
});
