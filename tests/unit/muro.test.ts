import { readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import muro from '../../src/content/muro.json';

/** Muro de títulos da home: as frases moram nos cases e as medidas em src/content/muro.json. */
const pasta = 'src/content/cases';
const cases = readdirSync(pasta)
  .filter((f) => f.endsWith('.md'))
  .map((f) => {
    const texto = readFileSync(pasta + '/' + f, 'utf8');
    const frase = texto.match(/^frase: (\[.*\])$/m);
    return { slug: f.slice(0, -3), texto, publicado: !/^draft: true/m.test(texto), frase: frase ? (JSON.parse(frase[1]!) as string[]) : [] };
  });
const medidas = muro as Record<string, { largura: number; tamanho: number }>;

describe('muro de títulos', () => {
  it('todo case publicado tem frase, de uma ou duas linhas', () => {
    const publicados = cases.filter((c) => c.publicado);
    expect(publicados.length).toBeGreaterThanOrEqual(12);
    for (const c of publicados) {
      expect(c.frase.length, c.slug).toBeGreaterThanOrEqual(1);
      expect(c.frase.length, c.slug).toBeLessThanOrEqual(2);
    }
  });

  it('muro.json tem exatamente as linhas das frases (rode scripts/gerar-muro.mjs)', () => {
    expect(Object.keys(medidas).sort()).toEqual(cases.flatMap((c) => c.frase).sort());
    for (const [linha, m] of Object.entries(medidas)) {
      expect(m.tamanho, linha).toBeGreaterThan(0);
      expect(m.largura, linha).toBeGreaterThanOrEqual(62);
      expect(m.largura, linha).toBeLessThanOrEqual(125);
    }
  });

  it('a fonte do muro é o recorte, não a Archivo inteira', () => {
    expect(statSync('src/assets/fonts/archivo-muro.woff2').size).toBeLessThanOrEqual(12_000);
  });
});
