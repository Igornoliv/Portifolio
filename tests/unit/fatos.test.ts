import { getCollection } from 'astro:content';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BONUS_KINDS, tipoNoCabecalho } from '../../src/lib/bonus';
import { getPublishedCases } from '../../src/lib/cases';
import { criticasDoCase } from '../../src/lib/cases';
import { CRITICA_MAX_PALAVRAS, atribuicao, conferirCritica } from '../../src/lib/criticas';

/**
 * Fatos da onda final (estágio e0): ordem do disco (CON-15, D03), selos de IA só onde o Igor
 * confirmou, faixas bônus (CON-01, CON-14, CON-16), crítica com atribuição (CON-18) e o fim do
 * `summary` (CASE-04). Um teste por fato: se um deles muda, é decisão do Igor, não acidente.
 */
const reais = (await getPublishedCases()).filter((c) => !c.filePath?.startsWith('tests/'));
const caso = (slug: string) => reais.find((c) => c.data.slug === slug)!;
const DIR_CASES = join(process.cwd(), 'src/content/cases');

describe('ordem do disco (CON-15, D03)', () => {
  it('Lado A: The Seat Issue, Petfishing, TransPlanet, GEICO, Old Spice, The Energy Heist', () => {
    expect(reais.filter((c) => c.data.side === 'A').map((c) => c.data.slug)).toEqual([
      'the-seat-issue',
      'petfishing',
      'transplanet',
      'geico',
      'old-spice',
      'the-energy-heist',
    ]);
  });

  it('Lado B: LisPoa, Hotmart, Liquid Death, Dupla Surpresa, Piraquê, Mamba', () => {
    expect(reais.filter((c) => c.data.side === 'B').map((c) => c.data.slug)).toEqual([
      'lispoa',
      'hotmart',
      'liquid-death',
      'dupla-surpresa',
      'piraque',
      'mamba',
    ]);
  });

  it('order sem buraco nem repetição em cada lado', () => {
    for (const side of ['A', 'B'] as const) {
      const ordens = reais.filter((c) => c.data.side === side).map((c) => c.data.order);
      expect(ordens).toEqual(ordens.map((_, i) => i + 1));
    }
  });
});

describe('IA: sem selo nos quatro grupos confirmados pelo Igor em 29/11/2026', () => {
  it('Old Spice, Petfishing e Liquid Death: nenhuma imagem marcada, nem a capa', () => {
    for (const slug of ['old-spice', 'petfishing', 'liquid-death']) {
      const d = caso(slug).data;
      expect(d.coverAi, slug).toBe(false);
      expect(d.gallery.filter((g) => g.ai).map((g) => g.alt), slug).toEqual([]);
    }
  });

  it('LisPoa: ilustração, garrafas, rótulo e postais sem selo', () => {
    const d = caso('lispoa').data;
    const arquivo = readFileSync(join(DIR_CASES, 'lispoa.md'), 'utf8');
    // Cada item da galeria, com o nome do arquivo e se traz `ai: true`.
    const itens = arquivo
      .split(/\n  - src: /)
      .slice(1)
      .map((bloco) => ({ arquivo: bloco.match(/lispoa\/([^"]+)"/)![1]!, ia: /\n    ai: true/.test(bloco) }));
    const semSelo = itens.filter((i) => !i.ia).map((i) => i.arquivo);
    expect(semSelo.sort()).toEqual(['05-ilustracao.webp', 'garrafas.webp', 'postais.webp', 'rotulo.webp']);
    // O KV e as outras oito seguem marcadas (o júri citou o uso de IA): só o Igor tira. Ecobag,
    // bolachas, bottons e adesivos entraram no Bloco 3; o Igor confirmou a IA em 02/12.
    expect(d.coverAi).toBe(true);
    expect(d.gallery.filter((g) => g.ai)).toHaveLength(8);
  });

  it('os rótulos desses cases não dizem mais do que as imagens', () => {
    for (const slug of ['old-spice', 'petfishing', 'liquid-death']) {
      expect(caso(slug).data.label, slug).not.toMatch(/\bIA\b/);
    }
    expect(caso('lispoa').data.label).toContain('· parte das imagens com IA');
    expect(caso('lispoa').data.label).not.toContain('· imagens com IA');
  });

  it('GEICO, Hotmart e The Seat Issue seguem como estavam (pendência para o Igor)', () => {
    for (const slug of ['geico', 'hotmart', 'the-seat-issue']) {
      const d = caso(slug).data;
      expect(d.coverAi, slug).toBe(true);
      expect(d.label, slug).toMatch(/\bIA\b/);
    }
  });
});

describe('faixas bônus (CON-01, CON-14, CON-16)', () => {
  it('são seis: a Mamba virou case (B6), a StepSafe saiu, e nenhuma das seguradas entrou', async () => {
    const bonus = await getCollection('bonus');
    expect(bonus.map((b) => b.id).sort()).toEqual(
      ['amazon-prime-day', 'baer-mate', 'berenice', 'burger-king', 'ea-fc', 'panasonic'].sort(),
    );
    const texto = JSON.stringify(bonus).toLowerCase();
    for (const fora of ['stepsafe', 'piraquê', 'heinz', 'carteiro', 'apilgo']) expect(texto).not.toContain(fora);
  });

  it('order sem buraco: o "Bônus N" da tela bate com a lista', async () => {
    const ordens = (await getCollection('bonus')).map((b) => b.data.order).sort((a, b) => a - b);
    expect(ordens).toEqual(ordens.map((_, i) => i + 1));
  });

  it('todo crédito diz que é spec e que não foi veiculado', async () => {
    for (const b of await getCollection('bonus')) expect(b.data.credits, b.id).toMatch(/spec.*, não veiculado$/);
  });

  it('nenhum crédito traz duração de filme (o 30" saiu)', async () => {
    for (const b of await getCollection('bonus')) expect(b.data.credits, b.id).not.toMatch(/\d+\s?["”″]/);
  });

  it('Panasonic diz que é roteiro de filme com diálogo, e EA FC diz a aula', async () => {
    const bonus = await getCollection('bonus');
    expect(bonus.find((b) => b.id === 'panasonic')!.data.credits).toContain('roteiro, filme com diálogo');
    const ea = bonus.find((b) => b.id === 'ea-fc')!.data.credits;
    expect(ea).toContain('Aula 10 de Direção de Arte (games)');
    expect(ea).toContain('Felipe Mariano');
  });

  it('R16: o tipo sai do cabeçalho quando o crédito já diz, e o crédito separa tipo e escola com ·', async () => {
    const bonus = await getCollection('bonus');
    const tipo = (id: string) => {
      const b = bonus.find((x) => x.id === id)!;
      return tipoNoCabecalho(b.data.kind, b.data.credits);
    };
    for (const id of ['amazon-prime-day', 'burger-king', 'panasonic']) expect(tipo(id), id).toBeNull();
    for (const id of ['baer-mate', 'berenice', 'ea-fc']) expect(tipo(id), id).toBe('linhas');
    expect(tipoNoCabecalho('roteiro', 'roteirista convidado')).toBe('roteiro');
    for (const b of bonus) expect(b.data.credits, b.id).toMatch(/ · Redhook School, (ago\/)?2026 · spec/);
  });

  it('a faixa dos títulos diz a marca do exercício (confirmada pelo Igor em 02/12/2026)', async () => {
    const bk = (await getCollection('bonus')).find((b) => b.id === 'burger-king')!;
    expect(bk.data.brand).toBe('Burger King');
  });

  it('pontuação padronizada: sem três pontos, sem hífen de fala, sem travessão nenhum', async () => {
    for (const b of await getCollection('bonus')) {
      const texto = [b.data.title, ...b.data.lines, b.data.credits].join('\n');
      expect(texto, b.id).not.toContain('...');
      expect(texto, b.id).not.toMatch(/ [–-] /);
      // Regra do site: sem travessão, nem abrindo fala. Fala leva "NOME:" ou "VOZ 1:".
      expect(texto, b.id).not.toMatch(/[—–]/);
    }
  });

  it('o esquema aceita os tipos e campos novos (CON-16)', () => {
    expect(BONUS_KINDS).toEqual(['títulos', 'spot', 'roteiro', 'linhas', 'long copy', 'roteiro autoral']);
    const fonte = readFileSync(join(process.cwd(), 'src/content.config.ts'), 'utf8');
    for (const campo of ['context', 'recognition', 'alternate', 'link']) {
      expect(fonte, campo).toMatch(new RegExp(`\\b${campo}: z\\.`));
    }
  });
});

describe('crítica (CON-18)', () => {
  const pub = { texto: 'Frase curta.', contexto: 'Júri do Bluehook #46', fonte: 'júri' as const };

  it('as frases do júri saíram do case e moram na coleção, com a atribuição', async () => {
    for (const f of readdirSync(DIR_CASES)) {
      expect(readFileSync(join(DIR_CASES, f), 'utf8'), f).not.toMatch(/^juryQuotes:/m);
    }
    const tp = await criticasDoCase('transplanet');
    expect(tp.map((c) => c.texto)).toEqual([
      'Um UAU de criatividade.',
      'Criatividade liderando a estratégia.',
      'Dar ‘voz ao futuro’ para a cidade foi uma sacada excelente (…)',
    ]);
    expect(new Set(tp.map(atribuicao))).toEqual(new Set(['Júri do Bluehook #46']));
    const lp = await criticasDoCase('lispoa');
    expect(lp.map((c) => c.texto)).toEqual(['Um espetáculo. Craft fenomenal!']);
    expect(lp.map(atribuicao)).toEqual(['Júri do Bluehook #43']);
  });

  it('só há crítica nos cases premiados, e toda ela é de júri', async () => {
    const todas = (await getCollection('criticas')).filter((c) => !c.filePath?.startsWith('tests/'));
    expect(todas.map((c) => c.data.case).sort()).toEqual(['lispoa', 'transplanet']);
    for (const c of todas) for (const i of c.data.itens) expect(i.fonte).toBe('júri');
  });

  it('toda crítica aponta para um case que existe', async () => {
    const slugs = new Set((await getCollection('cases')).map((c) => c.data.slug));
    for (const c of await getCollection('criticas')) expect(slugs.has(c.data.case), c.id).toBe(true);
  });

  it('case sem crítica devolve lista vazia', async () => {
    expect(await criticasDoCase('old-spice')).toEqual([]);
  });

  it('o autor é opcional: sem nome, vale só o contexto', () => {
    expect(atribuicao(pub)).toBe('Júri do Bluehook #46');
    expect(atribuicao({ ...pub, autor: 'Fulana de Tal' })).toBe('Fulana de Tal · Júri do Bluehook #46');
    expect(atribuicao({ ...pub, autor: 'Fulana de Tal', papel: 'diretora de criação' })).toBe(
      'Fulana de Tal, diretora de criação · Júri do Bluehook #46',
    );
  });

  it('trava: fonte privada sem autorização não publica', () => {
    expect(conferirCritica(pub)).toEqual([]);
    expect(conferirCritica({ ...pub, fonte: 'pública' })).toEqual([]);
    expect(conferirCritica({ ...pub, fonte: 'privada' }).join(' ')).toMatch(/privada/);
    expect(conferirCritica({ ...pub, fonte: 'privada', autorizada: false }).join(' ')).toMatch(/privada/);
    expect(conferirCritica({ ...pub, fonte: 'privada', autorizada: true })).toEqual([]);
  });

  // A mesma trava, no esquema que o build usa (src/content.config.ts): é ali que o build cai.
  it('trava no esquema da coleção: fonte privada sem autorização não passa na validação do build', async () => {
    const { collections } = await import('../../src/content.config');
    const esquema = collections.criticas.schema as import('astro/zod').ZodTypeAny;
    const arquivo = (item: object) => ({ case: 'transplanet', itens: [{ texto: 'Frase.', contexto: 'Conversa', ...item }] });
    expect(esquema.safeParse(arquivo({ fonte: 'júri' })).success).toBe(true);
    const privada = esquema.safeParse(arquivo({ fonte: 'privada' }));
    expect(privada.success).toBe(false);
    expect(JSON.stringify(privada.error?.issues)).toMatch(/privada sem autorização/);
    expect(esquema.safeParse(arquivo({ fonte: 'privada', autorizada: true })).success).toBe(true);
  });

  it('fixture com dois autores: a atribuição muda de frase para frase', async () => {
    const duas = (await criticasDoCase('faixa-de-teste-16')).map(atribuicao);
    expect(new Set(duas).size).toBe(2);
    const uma = (await criticasDoCase('faixa-de-teste')).map(atribuicao);
    expect(new Set(uma).size).toBe(1);
  });

  it(`trava: no máximo ${CRITICA_MAX_PALAVRAS} palavras`, () => {
    const palavras = (n: number) => Array.from({ length: n }, () => 'ok').join(' ');
    expect(CRITICA_MAX_PALAVRAS).toBe(15);
    expect(conferirCritica({ ...pub, texto: palavras(CRITICA_MAX_PALAVRAS) })).toEqual([]);
    expect(conferirCritica({ ...pub, texto: palavras(CRITICA_MAX_PALAVRAS + 1) }).join(' ')).toMatch(/palavras/);
  });

  it('as críticas publicadas passam na trava', async () => {
    for (const c of await getCollection('criticas')) {
      for (const i of c.data.itens) expect(conferirCritica(i), c.id).toEqual([]);
    }
  });
});

describe('summary (CASE-04)', () => {
  it('nenhum case nem fixture traz mais o campo', () => {
    for (const dir of [DIR_CASES, join(process.cwd(), 'tests/fixtures/cases')]) {
      for (const f of readdirSync(dir).filter((x) => x.endsWith('.md'))) {
        expect(readFileSync(join(dir, f), 'utf8'), f).not.toMatch(/^summary:/m);
      }
    }
  });
});
