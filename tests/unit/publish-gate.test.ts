import { getCollection } from 'astro:content';
import { describe, expect, it } from 'vitest';
import { conferirCapa } from '../../src/lib/capa';
import { conferirTakes } from '../../src/lib/takes';

// Trava de publicação: nenhum case vai ao ar (draft: false) sem os fatos mínimos.
const FORBIDDEN = ['lorem', 'Irgor', 'GRATEST', 'MANU CIT', 'portifólio'];

const all = await getCollection('cases');
const published = all.filter((c) => !c.data.draft);

describe('trava de publicação', () => {
  it('existe pelo menos um case publicado', () => {
    expect(published.length).toBeGreaterThan(0);
  });

  describe.each(published.map((c) => [c.id, c] as const))('%s', (_id, entry) => {
    const d = entry.data;

    it('tem ano entre 2016 e 2027', () => {
      expect(d.year).toBeGreaterThanOrEqual(2016);
      expect(d.year).toBeLessThanOrEqual(2027);
    });

    it('tem créditos', () => {
      expect(d.credits.length).toBeGreaterThanOrEqual(1);
    });

    it('tem rótulo honesto não vazio', () => {
      expect(d.label.trim()).not.toBe('');
    });

    // BASE-06 (onda 3): o que a capa-single e a lista precisam para dizer a faixa sem inventar.
    it('tem cinta, rótulo curto e categoria; nome e linha dentro do limite', () => {
      expect(d.cinta, 'cinta').toBeTruthy();
      expect(
        conferirCapa({ nome: d.nome ?? d.title, linha: d.linha ?? d.tagline, rotuloCurto: d.rotuloCurto, categoria: d.categoria }),
      ).toEqual([]);
    });

    // TAK-03: take da dupla só com o OK escrito; nota e critério curtos.
    it('os takes, se houver, passam na trava de autoria', () => {
      expect(d.takes ? conferirTakes(d.takes) : []).toEqual([]);
    });

    it('tem capa de verdade (não o placeholder de rascunho)', () => {
      expect(d.cover?.src).toBeTruthy();
      expect(d.cover.src).not.toMatch(/placeholder/);
    });

    it('capa e toda imagem da galeria têm alt com 10+ caracteres', () => {
      expect(d.coverAlt.length).toBeGreaterThanOrEqual(10);
      for (const item of d.gallery) expect(item.alt.length).toBeGreaterThanOrEqual(10);
    });

    it('não contém erros conhecidos nem texto de template', () => {
      const text = (JSON.stringify(d) + '\n' + (entry.body ?? '')).toLowerCase();
      for (const word of FORBIDDEN) expect(text).not.toContain(word.toLowerCase());
    });
  });
});
