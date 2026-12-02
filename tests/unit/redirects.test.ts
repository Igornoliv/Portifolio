import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getPublishedCases } from '../../src/lib/cases';

/** Origens dos 301 em public/_redirects (ignora comentários e linhas vazias). */
function redirectSources(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => l.split(/\s+/)[0]!);
}

describe('_redirects', () => {
  it('nenhum redirect esconde um case publicado', async () => {
    const sources = redirectSources(readFileSync('public/_redirects', 'utf8'));
    expect(sources).toContain('/1/');
    const published = (await getPublishedCases()).map((c) => c.data.slug);
    for (const slug of published) {
      expect(sources, `remova o 301 de /${slug}/ de public/_redirects`).not.toContain(`/${slug}/`);
      expect(sources).not.toContain(`/${slug}`);
    }
  });

  it('o parser enxerga o 301 de /jump-odds/ enquanto o case é rascunho', () => {
    expect(redirectSources('# c\n/jump-odds/ /trabalhos/ 301\n')).toEqual(['/jump-odds/']);
  });
});
