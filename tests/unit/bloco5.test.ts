import { getCollection } from 'astro:content';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Bloco 5 (otimizações técnicas): nada aqui muda o que se vê. A2 marca a língua das frases em
 * inglês (TransPlanet) com `idioma`, que vira `lang` no HTML; A1, P2 e P3 são travas de código.
 */

const ler = (p: string) => readFileSync(p, 'utf8');

describe('A2 · idioma das frases da campanha', () => {
  it('só a TransPlanet declara idioma, no case e nos h2 em inglês', async () => {
    const cases = await getCollection('cases');
    const noCase = cases.filter((c) => c.data.idioma).map((c) => c.data.slug);
    expect(noCase).toEqual(['transplanet']);
    const naStory = cases.flatMap((c) => c.data.story.filter((s) => s.idioma).map((s) => `${c.data.slug}: ${s.titulo ?? s.heading}`));
    expect(naStory.sort()).toEqual(['transplanet: Does this sound natural?', 'transplanet: Signal from 2047']);
  });

  it('idioma na story só vale com titulo (o heading, rótulo em português, não muda)', async () => {
    for (const c of await getCollection('cases')) {
      for (const s of c.data.story) if (s.idioma) expect(s.titulo, `${c.data.slug}: ${s.heading}`).toBeTruthy();
    }
  });

  it('os pontos que mostram as linhas da campanha passam o lang adiante', () => {
    const pontos: [string, string][] = [
      ['src/pages/[slug]/index.astro', '<p class="cabeca__linha" lang={c.idioma}>'],
      ['src/components/CapaSingle.astro', '<p class="capa__linha" lang={c.idioma}>'],
      ['src/components/Tracklist.astro', 'lang={c.idioma}>{linha}</span>'],
      ['src/components/ProximaFaixa.astro', 'lang={next.entry.data.idioma}'],
      ['src/components/MuroFaixa.astro', 'data-muro-frase lang={c.idioma}'],
      ['src/components/encarte/Takes.astro', '<del class="take__texto" lang={idioma}>'],
      ['src/components/encarte/Takes.astro', '<strong class="take__texto" lang={idioma}>'],
      ['src/components/encarte/Fio.astro', 'lang={fio.titulo ? fio.idioma : undefined}'],
      ['src/components/encarte/Encarte.astro', 'idioma={caso.idioma}'],
      ['src/components/encarte/Banda.astro', '<Takes takes={takes} credits={credits} idioma={idioma} />'],
    ];
    for (const [arquivo, trecho] of pontos) expect(ler(arquivo), arquivo).toContain(trecho);
    // O rótulo oculto dentro do <del>/<strong> volta ao português.
    expect(ler('src/components/encarte/Takes.astro').match(/<span class="sr-only" lang=\{rotuloLang\}>/g)).toHaveLength(2);
  });
});

describe('A1 · anel de foco do link de avanço da barra', () => {
  it('o link de avanço (fundo rosa) troca o token do anel para tinta', () => {
    // Mesma declaração (outline-offset: -6px) pela utilidade que a ProximaFaixa já usa: uma regra a menos no CSS.
    expect(ler('src/components/BarraFaixas.astro')).toMatch(/'group bg-paper[^']*\[--focus:var\(--color-ink\)\] focus-visible:outline-offset-\[-6px\]'/);
  });
  it('com foco de teclado, a seta não anda no hover (não cruza o anel)', () => {
    expect(ler('src/components/BarraFaixas.astro')).toMatch(/motion-safe:group-hover:translate-x-1 motion-safe:group-focus-visible:translate-x-0">→/);
  });
});

describe('P2 · /contato/: a linha do "Copiar e-mail" se reserva só com JS', () => {
  it('o <p> do botão tem min-h-12 sob @media (scripting: enabled)', () => {
    expect(ler('src/pages/contato/index.astro')).toMatch(/<p class="[^"]*\[@media\(scripting:enabled\)\]:min-h-12[^"]*">\s*<button[^>]*data-copiar-email/);
  });
});

/** O contorno em pontos absolutos (M, L, Q, Z), seja qual for a escrita do d. */
function contornoAbsoluto(d: string): string {
  const t = d.match(/[a-zA-Z]|-?\d*\.?\d+/g) ?? [];
  const out: string[] = [];
  let i = 0;
  let c = '';
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  let q: [number, number] | null = null;
  const n = () => Number(t[i++]);
  while (i < t.length) {
    if (/[a-zA-Z]/.test(t[i]!)) c = t[i++]!;
    const r = c === c.toLowerCase();
    const C = c.toUpperCase();
    const ox = r ? x : 0;
    const oy = r ? y : 0;
    if (C === 'Z') {
      out.push('Z');
      x = sx;
      y = sy;
      q = null;
      continue;
    }
    if (C === 'Q' || C === 'T') {
      const ctrl: [number, number] = C === 'Q' ? [n() + ox, n() + oy] : q ? [2 * x - q[0], 2 * y - q[1]] : [x, y];
      const [x1, y1] = ctrl;
      x = n() + ox;
      y = n() + oy;
      q = [x1, y1];
      out.push(`Q${x1},${y1},${x},${y}`);
      continue;
    }
    if (C === 'H') x = n() + ox;
    else if (C === 'V') y = n() + oy;
    else if (C === 'M' || C === 'L') {
      x = n() + ox;
      y = n() + oy;
    } else throw new Error(`comando ${c}`);
    q = null;
    if (C === 'M') {
      sx = x;
      sy = y;
      c = r ? 'l' : 'L';
      out.push(`M${x},${y}`);
    } else out.push(`L${x},${y}`);
  }
  return out.join(' ');
}

describe('P3 · logotipo com d curto e o mesmo desenho', () => {
  it('o d relativo dá os mesmos pontos do contorno gerado da Archivo (sha256 do contorno absoluto)', () => {
    const d = ler('src/components/Logotipo.astro').match(/<path d="([^"]+)"/)![1]!;
    expect(createHash('sha256').update(contornoAbsoluto(d)).digest('hex')).toBe(
      'bc48819278bbd107e364221dbf1bead03f63e0b55a53a8b526f0ab7d78ce8110',
    );
    // A escrita curta é o que tira bytes do HTML de toda página (era 1481 caracteres).
    expect(d.length).toBeLessThan(900);
  });
});
