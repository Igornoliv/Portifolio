import { getCollection } from 'astro:content';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { separarEstado } from '../../src/lib/bonus';

/**
 * Bloco 4 da experiência: as bônus em fichas de encarte, sempre abertas (decisão do Igor: nada de
 * accordion). O selo da ficha é o fim do crédito que já existe; nenhum texto novo. A caneta que
 * risca os takes e o 404 é a Traco, forma risca.
 */

const ler = (p: string) => readFileSync(p, 'utf8');

describe('Bônus · o selo é o fim do crédito, e os dois juntos são o crédito do YAML', () => {
  it('separarEstado em cada bônus da coleção', async () => {
    const bonus = await getCollection('bonus');
    expect(bonus.length).toBeGreaterThan(0);
    for (const b of bonus) {
      const { credito, estado } = separarEstado(b.data.credits);
      expect(estado, b.id).toMatch(/^spec.*não veiculado$/);
      expect(`${credito} · ${estado}`, b.id).toBe(b.data.credits);
      expect(credito, b.id).not.toContain('spec');
    }
  });

  it('sem " · spec", nada se separa', () => {
    expect(separarEstado('Igor Oliveira · Redhook School, 2026')).toEqual({
      credito: 'Igor Oliveira · Redhook School, 2026',
      estado: null,
    });
  });
});

describe('Bônus · sem accordion', () => {
  it('BonusTracks.astro sem <details>, aVista, maisBonus nem summary; com o selo e a guarda de vazio', () => {
    const c = ler('src/components/BonusTracks.astro');
    for (const proibido of ['<details', 'aVista', 'maisBonus', 'summary']) expect(c).not.toContain(proibido);
    for (const exigido of ['separarEstado', 'data-bonus-selo', 'tracks.length > 0 && (']) expect(c).toContain(exigido);
  });

  it('"Mais faixas bônus" saiu do site.ts e .bonus__mais do home.css', () => {
    expect(ler('src/content/site.ts')).not.toContain('Mais faixas bônus');
    expect(ler('src/styles/home.css')).not.toContain('.bonus__mais');
  });
});

describe('A caneta que risca: takes e 404 usam a Traco, forma risca', () => {
  const semComentarios = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

  it('Takes.astro usa a caneta com gatilho "visto", sem o .risco antigo', () => {
    const t = ler('src/components/encarte/Takes.astro');
    expect(t).toContain('<Traco forma="risca" gatilho="visto" texto={t.texto} />');
    expect(t).not.toContain('class="risco"');
  });

  it('404.astro usa a caneta com gatilho "carga", sem curva desenhada à mão', () => {
    const p = ler('src/pages/404.astro');
    expect(p).toContain('<Traco forma="risca" gatilho="carga" />');
    expect(p).not.toContain('<path');
  });

  it('perdido.css sem o take-risca nem svg; encarte.css sem encarte-risca, --take nem .risco', () => {
    const perdido = ler('src/styles/perdido.css');
    expect(perdido).not.toContain('take-risca');
    expect(perdido).not.toContain('svg');
    const encarte = semComentarios(ler('src/styles/encarte.css'));
    expect(encarte).not.toContain('encarte-risca');
    expect(encarte).not.toMatch(/--take\b/);
    expect(encarte).not.toContain('.risco');
  });
});

describe('Créditos da faixa no formato de créditos de TV, sem nome destacado', () => {
  // Tira /* */ (pega também o miolo dos {/* */}) e <!-- -->: o comentário do topo cita o Igor de
  // propósito, para explicar a decisão.
  const semComentarios = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '');

  it('Creditos.astro não cita o Igor fora dos comentários', () => {
    const c = ler('src/components/encarte/Creditos.astro');
    expect(c).toContain('nem o do Igor');
    expect(semComentarios(c)).not.toMatch(/igor/i);
  });

  it('o CSS dos créditos não tem seletor de destaque', () => {
    const css = semComentarios(ler('src/styles/encarte.css'));
    const inicio = css.indexOf('.creditos {');
    const fim = css.indexOf('.vdp {', inicio);
    expect(inicio).toBeGreaterThan(-1);
    expect(fim).toBeGreaterThan(inicio);
    const bloco = css.slice(inicio, fim);
    expect(bloco).toContain('text-align: end');
    const seletores = [...bloco.matchAll(/([^{}]+)\{/g)].map((m) => m[1]!.trim()).filter((s) => s.includes('.creditos'));
    expect(seletores.length).toBeGreaterThan(0);
    for (const s of seletores) expect(s).not.toMatch(/igor|autor|destaque|strong/i);
  });

  it('no nome do crédito, o espaço antes do "·" não quebra (nenhuma linha começa com "·")', () => {
    const c = ler('src/components/encarte/Creditos.astro');
    expect(c).toContain(`replaceAll(' · ', '\\u00a0· ')`);
    expect(c).toMatch(/texto: juntaPonto\(m\[1\]!\)/);
    expect(c).toMatch(/texto: juntaPonto\(nome\)/);
  });
});
