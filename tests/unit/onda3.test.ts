import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { getCollection } from 'astro:content';
import { describe, expect, it } from 'vitest';
import { getPublishedCases, linhaPublica, nomePublico, trackLine, type CaseEntry } from '../../src/lib/cases';
import {
  CATEGORIA_MAX,
  LINHA_MAX,
  NOME_MAX,
  NOME_MAX_PALAVRAS,
  ROTULO_CURTO_MAX,
  conferirCapa,
  nomeAcessivelDaCapa,
  tamanhoDoNome,
} from '../../src/lib/capa';
import { PALAVRAS_POR_MINUTO, duracaoDeLeitura, minutosDeLeitura, palavrasDoCase } from '../../src/lib/duracao';
import { conferirTakes, formulaDeCredito } from '../../src/lib/takes';
import { capa as copyCapa, site } from '../../src/content/site';

/**
 * Onda 3 (estágio e2): um nome só por faixa (BASE-05), campos novos (BASE-06), tempo de leitura
 * (BASE-08), capa-single (CAP-01) e a trava dos takes (TAK-03).
 */

const publicados = await getPublishedCases();
const reais = publicados.filter((c) => !c.data.slug.startsWith('faixa-de-teste'));
const porSlug = (slug: string) => publicados.find((c) => c.data.slug === slug)!;
const fake = (data: Record<string, unknown>) => ({ data }) as unknown as CaseEntry;

// D04 (conteudo.md §2.1): nome e linha de cada faixa. Mudar aqui é decisão do Igor.
const D04: Record<string, [nome: string, linha: string]> = {
  'the-seat-issue': ['The Seat Issue', 'O design não termina na porta do banheiro.'],
  petfishing: ['Petfishing', 'Pet não é acessório de perfil.'],
  transplanet: ['TransPlanet', 'The future doesn’t just happen. We build it.'],
  geico: ['Vai de GEICO', 'De um nome novo a um conselho conhecido.'],
  'old-spice': ['A caçada ao Sovaco Infinito', 'O céu é o limite. O cecê, não.'],
  lispoa: ['Levemente tropical', ''],
  hotmart: ['Isso também é ouro', 'Você não virou astronauta. Mas passou 20 anos aprendendo sobre o céu.'],
  'liquid-death': ['A pior influência do Brasil', 'A água não é sem graça. A publicidade dela que é.'],
  'dupla-surpresa': ['Dupla Surpresa', '1998 ligou. Mandou você ir pro Méqui.'],
  piraque: ['Terror com jeitinho', 'Por aqui, até assombração vira piada.'],
  'the-energy-heist': ['The Energy Heist', 'O saque vai direto pra bateria.'],
  mamba: ['Era só o que faltava', 'Mamba Protein. Até na água.'],
};

describe('BASE-05 · um nome público por faixa', () => {
  it('nomePublico usa `nome` e, sem ele, o `title`; nunca o `project`', () => {
    expect(nomePublico(fake({ nome: 'Nome', title: 'Título', project: 'Projeto' }))).toBe('Nome');
    expect(nomePublico(fake({ title: 'Título', project: 'Projeto' }))).toBe('Título');
  });

  it('linhaPublica usa `linha` e, sem ela, o `tagline`', () => {
    expect(linhaPublica(fake({ linha: 'Linha', tagline: 'Tagline' }))).toBe('Linha');
    expect(linhaPublica(fake({ tagline: 'Tagline' }))).toBe('Tagline');
  });

  it('trackLine (card do fim) é a linha da faixa: nunca um segundo nome', () => {
    expect(trackLine(fake({ title: 'Título', project: 'Projeto', tagline: 'Tagline' }))).toBe('Tagline');
  });

  it.each(Object.entries(D04))('%s tem o nome e a linha do D04', (slug, [nome, linha]) => {
    expect(nomePublico(porSlug(slug))).toBe(nome);
    expect(linhaPublica(porSlug(slug))).toBe(linha);
  });

  it('os doze cases reais estão no D04, e nenhum nome se repete', () => {
    expect(reais.map((c) => c.data.slug).sort()).toEqual(Object.keys(D04).sort());
    expect(new Set(publicados.map(nomePublico)).size).toBe(publicados.length);
  });

  it('autoria sem prova não vira nome nem linha (D04)', () => {
    const tudo = publicados.map((c) => `${nomePublico(c)} ${linhaPublica(c)}`).join('\n');
    expect(tudo).not.toMatch(/Signal from 2047|Tejo e o Guaíba|Transform the space between/);
  });

  it('nenhum componente, página ou lib lê `project` (virou campo interno)', () => {
    const fora: string[] = [];
    const varre = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, e.name);
        if (e.isDirectory()) varre(p);
        else if (/\.(astro|ts)$/.test(e.name) && /\.project\b/.test(readFileSync(p, 'utf8'))) fora.push(p);
      }
    };
    for (const d of ['src/components', 'src/pages', 'src/layouts', 'src/lib']) varre(d);
    expect(fora).toEqual([]);
  });
});

describe('BASE-06 · campos da capa, com limite', () => {
  it.each(publicados.map((c) => [c.data.slug, c] as const))('%s passa na conferência da capa', (_s, c) => {
    expect(
      conferirCapa({
        nome: nomePublico(c),
        linha: linhaPublica(c),
        rotuloCurto: c.data.rotuloCurto,
        categoria: c.data.categoria,
      }),
    ).toEqual([]);
  });

  it('a conferência reprova nome longo, nome com palavras demais, linha longa e campo faltando', () => {
    const ok = { nome: 'The Seat Issue', linha: 'Uma linha.', rotuloCurto: 'Projeto de curso', categoria: 'Casa' };
    expect(conferirCapa(ok)).toEqual([]);
    expect(conferirCapa({ ...ok, nome: 'x'.repeat(NOME_MAX + 1) })).toHaveLength(1);
    expect(conferirCapa({ ...ok, nome: 'um dois três quatro cinco seis' })).toHaveLength(1);
    expect(conferirCapa({ ...ok, linha: 'x'.repeat(LINHA_MAX + 1) })).toHaveLength(1);
    expect(conferirCapa({ ...ok, rotuloCurto: undefined })).toHaveLength(1);
    expect(conferirCapa({ ...ok, rotuloCurto: 'x'.repeat(ROTULO_CURTO_MAX + 1) })).toHaveLength(1);
    expect(conferirCapa({ ...ok, categoria: '' })).toHaveLength(1);
    expect(conferirCapa({ ...ok, categoria: 'x'.repeat(CATEGORIA_MAX + 1) })).toHaveLength(1);
    // Linha vazia passa: a LisPoa está sem linha até o Igor dizer de quem é a frase.
    expect(conferirCapa({ ...ok, linha: '' })).toEqual([]);
  });

  it('os limites contam caracteres, não bytes', () => {
    expect([NOME_MAX, NOME_MAX_PALAVRAS, LINHA_MAX]).toEqual([28, 5, 70]);
    expect(conferirCapa({ nome: 'ç'.repeat(28), linha: 'é'.repeat(70), rotuloCurto: 'ã', categoria: 'ô' })).toEqual([]);
  });

  it('o rótulo curto só resume o que o rótulo longo já declara', () => {
    for (const c of reais) {
      const longo = c.data.label.toLowerCase();
      for (const parte of c.data.rotuloCurto!.toLowerCase().split(', ')) {
        expect(longo, `${c.data.slug}: "${parte}"`).toContain(parte);
      }
    }
  });

  it('nenhum case declara take na capa (D20: em nenhuma)', async () => {
    for (const c of await getCollection('cases')) {
      expect(c.data).not.toHaveProperty('capa');
    }
  });
});

describe('CAP-01 · capa-single', () => {
  it('três tamanhos de nome, pela contagem de caracteres', () => {
    expect(tamanhoDoNome('Petfishing')).toBe('g'); // 10
    expect(tamanhoDoNome('TransPlanet')).toBe('m'); // 11
    expect(tamanhoDoNome('Levemente tropical')).toBe('m'); // 18
    expect(tamanhoDoNome('Isso também é ouro.')).toBe('p'); // 19
    expect(tamanhoDoNome('A caçada ao Sovaco Infinito')).toBe('p'); // 27
    expect(tamanhoDoNome('ÇÇÇÇÇÇÇÇÇÇ')).toBe('g');
  });

  it('o link da capa diz código, nome, marca, rótulo e leitura', () => {
    expect(
      nomeAcessivelDaCapa({
        code: 'A1',
        nome: 'The Seat Issue',
        marca: 'Grupo Tigre',
        rotuloCurto: 'Projeto de curso, não veiculado',
        premio: undefined,
        leitura: '2 minutos de leitura',
      }),
    ).toBe('A1 · The Seat Issue · Grupo Tigre · Projeto de curso, não veiculado · 2 minutos de leitura');
    expect(
      nomeAcessivelDaCapa({ code: 'A3', nome: 'TransPlanet', marca: 'X', rotuloCurto: 'Y', premio: 'Ouro', leitura: 'Z' }),
    ).toBe('A3 · TransPlanet · X · Y · Ouro · Z');
  });

  it('a copy da capa-single é a do plano', () => {
    expect(copyCapa.tiraDaCapa).toBe('Tira da capa');
    // R18: o rótulo do card é outro texto, com chave própria; o OG segue com "Tira da capa".
    expect(copyCapa.abrirFaixa).toBe('Abrir faixa');
  });
});

describe('BASE-08 · tempo de leitura', () => {
  it('arredonda, com mínimo de 1 minuto', () => {
    expect(PALAVRAS_POR_MINUTO).toBe(200);
    expect(minutosDeLeitura(0)).toBe(1);
    expect(minutosDeLeitura(90)).toBe(1);
    expect(minutosDeLeitura(299)).toBe(1);
    expect(minutosDeLeitura(300)).toBe(2);
    expect(minutosDeLeitura(499)).toBe(2);
    expect(minutosDeLeitura(500)).toBe(3);
  });

  it('sempre com "de leitura", e por extenso para leitor de tela', () => {
    const d = (palavras: number) =>
      duracaoDeLeitura({ story: [{ heading: 'x', body: Array(palavras).fill('a').join(' ') }], gallery: [], lines: [] });
    expect(d(10)).toEqual({ minutos: 1, texto: '1 min de leitura', leitor: '1 minuto de leitura' });
    expect(d(400)).toEqual({ minutos: 2, texto: '2 min de leitura', leitor: '2 minutos de leitura' });
  });

  it('conta o que se lê na página: fio, cinta, linhas, legendas e takes publicados', () => {
    const base = { story: [{ heading: 'Rótulo', titulo: 'Um título', body: 'um dois três' }], gallery: [], lines: [] };
    expect(palavrasDoCase(base)).toBe(5);
    expect(palavrasDoCase({ ...base, cinta: { problema: 'a b', ideia: 'c', papel: 'd' } })).toBe(9);
    expect(palavrasDoCase({ ...base, lines: ['uma linha'] })).toBe(7);
    expect(palavrasDoCase({ ...base, coverCaption: 'legenda', gallery: [{ caption: 'outra legenda' }, {}] })).toBe(8);
    const takes = { itens: [{ texto: 'um' }, { texto: 'dois' }, { texto: 'três' }], ficou: 'quatro' };
    expect(palavrasDoCase({ ...base, takes })).toBe(9);
    expect(palavrasDoCase({ ...base, takes: { ...takes, publicar: false } })).toBe(5);
  });

  it.each(reais.map((c) => [c.data.slug, c] as const))('%s tem duração entre 1 e 6 minutos', (_s, c) => {
    const { minutos, texto } = duracaoDeLeitura(c.data);
    expect(minutos).toBeGreaterThanOrEqual(1);
    expect(minutos).toBeLessThanOrEqual(6);
    expect(texto).toMatch(/^\d min de leitura$/);
  });

  it('nenhum arquivo do site escreve uma duração sem "leitura" ("1:00", "2 min")', () => {
    const fora: string[] = [];
    const varre = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, e.name);
        if (e.isDirectory()) varre(p);
        else if (/\.astro$/.test(e.name) || p.endsWith('site.ts')) {
          const texto = readFileSync(p, 'utf8');
          // "4 min-h-11" é classe do Tailwind, não duração: o que vem depois de "min" não pode ser hífen.
          if (/\b\d+\s?min\b(?![-\w(])(?! de leitura)/.test(texto) || />\s*\d:\d\d\s*</.test(texto)) fora.push(p);
        }
      }
    };
    for (const d of ['src/components', 'src/pages', 'src/content']) varre(d);
    expect(fora).toEqual([]);
  });
});

describe('TAK-03 · trava de honestidade e autoria dos takes', () => {
  const tres = [{ texto: 'Um.' }, { texto: 'Dois.' }, { texto: 'Três.' }];

  it('take da dupla sem o OK escrito reprova; com OK, passa', () => {
    expect(conferirTakes({ itens: tres, ficou: 'Um.' })).toEqual([]);
    const dupla = [{ texto: 'Um.', autoria: 'dupla' as const }, ...tres.slice(1)];
    expect(conferirTakes({ itens: dupla, ficou: 'Um.' })).toHaveLength(1);
    expect(conferirTakes({ itens: [{ ...dupla[0]!, ok: true }, ...tres.slice(1)], ficou: 'Um.' })).toEqual([]);
    // Segurado (publicar: false) não vai ao ar: a trava não cobra o OK.
    expect(conferirTakes({ itens: dupla, ficou: 'Um.', publicar: false })).toEqual([]);
  });

  it('nota com mais de 6 palavras e critério com mais de 20 reprovam', () => {
    const nota = [{ texto: 'Um.', nota: 'um dois três quatro cinco seis sete' }, ...tres.slice(1)];
    expect(conferirTakes({ itens: nota, ficou: 'Um.' })).toHaveLength(1);
    const criterio = Array(21).fill('a').join(' ');
    expect(conferirTakes({ itens: tres, ficou: 'Um.', criterio })).toHaveLength(1);
    expect(conferirTakes({ itens: tres, ficou: 'Um.', criterio: Array(20).fill('a').join(' ') })).toEqual([]);
  });

  it.each(publicados.filter((c) => c.data.takes).map((c) => [c.data.slug, c] as const))('%s passa na trava', (_s, c) => {
    expect(conferirTakes(c.data.takes!)).toEqual([]);
  });

  it('o esquema usa a mesma trava (o build cai com take da dupla sem OK)', () => {
    expect(readFileSync('src/content.config.ts', 'utf8')).toMatch(/conferirTakes\(/);
  });

  it('Liquid Death está no ar, sem o rótulo ilustrativo: saiu do doc de copy do Igor (OK dele em 02/12/2026)', () => {
    const t = porSlug('liquid-death').data.takes!;
    expect(t.publicar).not.toBe(false);
    expect(t.ilustrativo).not.toBe(true);
    expect(t.fonte).toMatch(/Doc de copy do Igor/);
  });
});

describe('D17 (a) · fórmula de crédito no fim do bloco dos takes', () => {
  const sozinho = [
    { role: 'Redação e conceito', name: 'Igor Oliveira' },
    { role: 'Direção de arte', name: 'Estela Alves' },
    { role: 'Escola', name: 'Redhook School' },
  ];
  const takes = { itens: [{ texto: 'Um.' }], ficou: 'Um.' };

  it('redação só dele: a fórmula e a direção de arte, tirada dos créditos', () => {
    expect(formulaDeCredito(sozinho, takes)).toEqual({
      formula: `Escrita, cortada e defendida por ${site.name}.`,
      arte: 'Direção de arte: Estela Alves.',
    });
    expect(formulaDeCredito(sozinho.slice(0, 1), takes)).toEqual({
      formula: 'Escrita, cortada e defendida por Igor Oliveira.',
      arte: null,
    });
  });

  it('redação dividida, ou take da dupla na lista: sem fórmula', () => {
    expect(formulaDeCredito([{ role: 'Redação', name: 'Igor Oliveira e Leo Wenceslau' }], takes)).toBeNull();
    expect(
      formulaDeCredito(
        [
          { role: 'Redação', name: 'Igor Oliveira' },
          { role: 'Redação', name: 'Leo Wenceslau' },
        ],
        takes,
      ),
    ).toBeNull();
    expect(formulaDeCredito([{ role: 'Direção de arte', name: 'Estela Alves' }], takes)).toBeNull();
    expect(formulaDeCredito(sozinho, { itens: [{ texto: 'Um.', autoria: 'dupla', ok: true }] })).toBeNull();
  });

  it('The Seat Issue leva a fórmula, com a direção de arte da Estela', () => {
    const seat = porSlug('the-seat-issue');
    expect(formulaDeCredito(seat.data.credits, seat.data.takes!)).toEqual({
      formula: 'Escrita, cortada e defendida por Igor Oliveira.',
      arte: 'Direção de arte: Estela Alves.',
    });
  });

  it('a fórmula mora só no bloco dos takes: nunca na capa, no rodapé nem no card', () => {
    for (const f of ['AlbumCover.astro', 'Footer.astro', 'CapaSingle.astro', 'CaseCard.astro']) {
      expect(readFileSync(join('src/components', f), 'utf8'), f).not.toMatch(/defendida|formulaDeCredito/);
    }
  });
});
