import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { formatos } from '../../src/content/formatos';
import { faixas } from '../../src/content/site';
import { palavrasProibidas } from '../../src/lib/vocabulario';

/**
 * NAV-09 (Bloco 1) · Índice por formato em /trabalhos/. Um formato entra para uma faixa só com
 * prova: um trecho literal do texto visível do case (o alt e os campos de SEO não contam). Se o
 * texto do case mudar e o trecho sumir, este teste avisa antes do índice mentir.
 */

const caminho = (slug: string) => `src/content/cases/${slug}.md`;
const ler = (p: string) => readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const campo = (md: string, nome: string) => md.match(new RegExp(`^${nome}:\\s*"?([^"\\n]*)"?\\s*$`, 'm'))?.[1];
/** O texto que aparece na página: o arquivo sem as linhas de texto alternativo e de SEO. */
const visivel = (md: string) =>
  md
    .split('\n')
    .filter((l) => !/^\s*(-\s*)?(alt|coverAlt|seo\w*):/.test(l))
    .join('\n');
/** Posição no disco: Lado A antes do B e, dentro do lado, por `order`. */
const posicao = (slug: string) => {
  const md = ler(caminho(slug));
  return (campo(md, 'side') === 'A' ? 0 : 100) + Number(campo(md, 'order'));
};

const pares = formatos.flatMap((f) => f.faixas.map((x) => ({ formato: f.nome, ...x })));

describe('NAV-09 · índice por formato', () => {
  it('nove formatos, 30 pares, na ordem combinada (escrita primeiro)', () => {
    expect(formatos.map((f) => f.nome)).toEqual([
      'Manifesto',
      'Títulos',
      'Filme e roteiro',
      'PR e imprensa',
      'Revista e impresso',
      'Redes sociais',
      'Rua (OOH)',
      'Embalagem e rótulo',
      'Ativação e ação',
    ]);
    expect(pares).toHaveLength(30);
  });

  it('todo slug é de um case publicado', () => {
    for (const { slug, formato } of pares) {
      expect(existsSync(caminho(slug)), `${formato}: ${slug}`).toBe(true);
      expect(campo(ler(caminho(slug)), 'draft'), `${formato}: ${slug}`).toBe('false');
    }
  });

  it('toda prova está, literal, no texto visível do case (sem alt, coverAlt e seo*)', () => {
    for (const { slug, prova, formato } of pares) {
      expect(visivel(ler(caminho(slug))), `${formato} · ${slug}: “${prova}”`).toContain(prova);
    }
  });

  it('a prova que só existe no texto alternativo não vale', () => {
    // Guarda do próprio filtro: uma linha de alt some do texto visível.
    expect(visivel('    alt: "Post 1."\ncoverAlt: "x"\nseoTitle: "y"\nfica')).toBe('fica');
  });

  it('todo nome de formato e a copy do índice passam na VOC-01', () => {
    for (const f of formatos) expect(palavrasProibidas(f.nome), f.nome).toEqual([]);
    expect(palavrasProibidas(faixas.porFormato)).toEqual([]);
    expect(palavrasProibidas(faixas.porFormatoNota)).toEqual([]);
  });

  it('nenhum formato vazio, nenhum slug repetido no mesmo formato, faixas na ordem do disco', () => {
    for (const f of formatos) {
      expect(f.faixas.length, f.nome).toBeGreaterThan(0);
      const slugs = f.faixas.map((x) => x.slug);
      expect(new Set(slugs).size, f.nome).toBe(slugs.length);
      const ordem = slugs.map(posicao);
      expect(ordem, f.nome).toEqual([...ordem].sort((a, b) => a - b));
    }
  });

  it('Old Spice fica fora (nenhum formato nomeado como peça; ver spec §7.2)', () => {
    expect(pares.some((p) => p.slug === 'old-spice')).toBe(false);
  });

  it('/trabalhos/ usa o componente sem guarda própria: continuam duas guardas de faixa', () => {
    const t = ler('src/pages/trabalhos/index.astro');
    expect(t).toContain('<IndiceFormatos tracks={tracks} />');
    expect(t.split('tracks.length > 0 && (').length - 1).toBe(2);
    expect(ler('src/components/IndiceFormatos.astro')).toContain('grupos.length > 0 && (');
  });
});
