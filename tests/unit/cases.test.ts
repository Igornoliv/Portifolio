import { getCollection } from 'astro:content';
import { describe, expect, it } from 'vitest';
import {
  buildTrackNav,
  buildTracks,
  getNextCase,
  getPrevCase,
  getPublishedCases,
  getSide,
  getTrackNav,
  nomePublico,
  restartTrack,
  trackLine,
  type CaseEntry,
  type Side,
  type Track,
} from '../../src/lib/cases';

const TRANSPLANET_AWARD =
  'Ouro · Bluehook Creative Hackathon #46 (Redhook School)';
const LISPOA_AWARD = 'Bronze · Bluehook Creative Hackathon #43 (Redhook School)';

// Lista aprovada para a primeira onda (ruling do controlador, Task 2).
const FIRST_WAVE = [
  'the-seat-issue',
  'dupla-surpresa',
  'lispoa',
  'transplanet',
  'petfishing',
  'old-spice',
  'geico',
  'hotmart',
  'liquid-death',
  // Bloco 4 (02/12/2026)
  'piraque',
  'the-energy-heist',
  'mamba',
].sort();

/** Entrada sintética: buildTrackNav só lê slug, side e order. */
function fake(slug: string, side: Side, order: number): CaseEntry {
  return { id: slug, data: { slug, side, order } } as unknown as CaseEntry;
}

/** Entrada sintética para trackLine, que só lê title, project e tagline. */
function fakeLine(title: string, project: string, tagline: string): CaseEntry {
  return { data: { title, project, tagline } } as unknown as CaseEntry;
}

// Disco sintético: Lado A com 3 faixas, Lado B com 2, `order` com buracos.
const DISC = [
  fake('a1', 'A', 1),
  fake('a2', 'A', 2),
  fake('a3', 'A', 5),
  fake('b1', 'B', 1),
  fake('b2', 'B', 3),
];

describe('getPublishedCases', () => {
  it('não devolve rascunhos', async () => {
    // Rascunho fictício de tests/fixtures/cases (PORTFOLIO_FIXTURES=1 no vitest.config.ts).
    const all = await getCollection('cases');
    expect(all.find((c) => c.data.slug === 'rascunho-de-teste')?.data.draft).toBe(true);
    const published = await getPublishedCases();
    expect(published.every((c) => c.data.draft === false)).toBe(true);
    expect(published.map((c) => c.data.slug)).not.toContain('rascunho-de-teste');
  });

  it('publica exatamente a primeira onda aprovada', async () => {
    // A faixa-de-teste (tests/fixtures/cases, draft: false) só existe com PORTFOLIO_FIXTURES=1.
    const published = (await getPublishedCases()).filter((c) => !c.filePath?.startsWith('tests/'));
    expect(published.map((c) => c.data.slug).sort()).toEqual(FIRST_WAVE);
  });

  it('ordena por lado (A antes de B) e depois por order', async () => {
    const published = await getPublishedCases();
    const keys = published.map((c) => `${c.data.side}-${String(c.data.order).padStart(3, '0')}`);
    expect(keys).toEqual([...keys].sort());
  });

  it('o id da entrada é o slug', async () => {
    for (const c of await getCollection('cases')) expect(c.id).toBe(c.data.slug);
  });
});

describe('getSide', () => {
  it('devolve só cases publicados do lado pedido', async () => {
    const a = await getSide('A');
    const b = await getSide('B');
    expect(a.length).toBeGreaterThan(0);
    expect(b.length).toBeGreaterThan(0);
    expect(a.every((c) => c.data.side === 'A' && !c.data.draft)).toBe(true);
    expect(b.every((c) => c.data.side === 'B' && !c.data.draft)).toBe(true);
  });
});

describe('buildTrackNav', () => {
  it('última do Lado A com Lado B depois: vira o disco para a B1', () => {
    const nav = buildTrackNav(DISC, 'a3');
    expect(nav.current.code).toBe('A3');
    expect(nav.endOfSide).toBe(true);
    expect(nav.endOfDisc).toBe(false);
    expect(nav.next?.code).toBe('B1');
    expect(nav.next?.entry.data.slug).toBe('b1');
    expect(nav.prev?.code).toBe('A2');
    expect(nav.prev?.entry.data.slug).toBe('a2');
  });

  it('última do Lado B: fim do disco, sem próxima, e o começo é a A1', () => {
    const nav = buildTrackNav(DISC, 'b2');
    expect(nav.endOfDisc).toBe(true);
    expect(nav.endOfSide).toBe(false);
    expect(nav.next).toBeNull();
    expect(nav.first.code).toBe('A1');
    expect(nav.first.entry.data.slug).toBe('a1');
    expect(nav.prev?.code).toBe('B1');
  });

  it('disco com um case só: sem anterior nem próxima, e o começo é ele mesmo', () => {
    const only = fake('so', 'A', 3);
    const nav = buildTrackNav([only], 'so');
    expect(nav.prev).toBeNull();
    expect(nav.next).toBeNull();
    expect(nav.endOfDisc).toBe(true);
    expect(nav.endOfSide).toBe(false);
    expect(nav.current.code).toBe('A1');
    expect(nav.first.entry).toBe(only);
    expect(nav.first.code).toBe('A1');
  });

  it('última do Lado A sem Lado B: fim do disco, não fim de lado', () => {
    const nav = buildTrackNav([fake('a1', 'A', 1), fake('a2', 'A', 2)], 'a2');
    expect(nav.endOfDisc).toBe(true);
    expect(nav.endOfSide).toBe(false);
    expect(nav.next).toBeNull();
  });

  it('primeira faixa: sem anterior, e o começo é ela mesma', () => {
    const nav = buildTrackNav(DISC, 'a1');
    expect(nav.prev).toBeNull();
    expect(nav.first.entry).toBe(nav.current.entry);
    expect(nav.next?.code).toBe('A2');
    expect(nav.endOfSide).toBe(false);
    expect(nav.endOfDisc).toBe(false);
  });

  it('meio de um lado: nem fim de lado nem fim de disco', () => {
    const nav = buildTrackNav(DISC, 'a2');
    expect(nav.prev?.code).toBe('A1');
    expect(nav.next?.code).toBe('A3');
    expect(nav.endOfSide).toBe(false);
    expect(nav.endOfDisc).toBe(false);
  });

  it('sem Lado A, o disco começa na B1', () => {
    const nav = buildTrackNav([fake('y', 'B', 4), fake('x', 'B', 2)], 'y');
    expect(nav.first.code).toBe('B1');
    expect(nav.first.entry.data.slug).toBe('x');
    expect(nav.current.code).toBe('B2');
    expect(nav.prev?.code).toBe('B1');
  });

  it('códigos por lado na ordem de order, com buracos e com a lista fora de ordem', () => {
    // Embaralhada de propósito, com `order` 1, 3, 5 / 1, 3, 6; congelada para provar que não muda.
    const shuffled = Object.freeze([
      fake('b6', 'B', 6),
      fake('a5', 'A', 5),
      fake('b1', 'B', 1),
      fake('a1', 'A', 1),
      fake('a3', 'A', 3),
      fake('b3', 'B', 3),
    ]);
    const codes = Object.fromEntries(
      shuffled.map((e) => [e.data.slug, buildTrackNav(shuffled, e.data.slug).current.code]),
    );
    expect(codes).toEqual({ a1: 'A1', a3: 'A2', a5: 'A3', b1: 'B1', b3: 'B2', b6: 'B3' });
    expect(shuffled.map((e) => e.data.slug)).toEqual(['b6', 'a5', 'b1', 'a1', 'a3', 'b3']);

    // Andando de next em next a partir do começo, o disco sai na ordem A1..An, B1..Bm.
    const walk: string[] = [];
    let t: Track | null = buildTrackNav(shuffled, 'b3').first;
    while (t) {
      walk.push(t.code);
      t = buildTrackNav(shuffled, t.entry.data.slug).next;
    }
    expect(walk).toEqual(['A1', 'A2', 'A3', 'B1', 'B2', 'B3']);
  });

  it('slug fora da lista lança erro', () => {
    expect(() => buildTrackNav(DISC, 'nao-existe')).toThrow(/não publicado/);
    expect(() => buildTrackNav([], 'a1')).toThrow(/não publicado/);
  });
});

describe('buildTracks', () => {
  it('lista o disco na ordem, com os mesmos códigos de buildTrackNav, sem mexer na entrada', () => {
    const shuffled = Object.freeze([DISC[4]!, DISC[0]!, DISC[3]!, DISC[2]!, DISC[1]!]);
    const tracks = buildTracks(shuffled);
    expect(tracks.map((t) => `${t.code}:${t.entry.data.slug}`)).toEqual(['A1:a1', 'A2:a2', 'A3:a3', 'B1:b1', 'B2:b2']);
    for (const t of tracks) expect(buildTrackNav(shuffled, t.entry.data.slug).current).toEqual(t);
    expect(shuffled.map((e) => e.data.slug)).toEqual(['b2', 'a1', 'b1', 'a3', 'a2']);
    expect(buildTracks([])).toEqual([]);
  });
});

describe('restartTrack ("Do começo")', () => {
  it('na última faixa do disco, aponta para a primeira', () => {
    const t = restartTrack(buildTrackNav(DISC, 'b2'));
    expect(t?.code).toBe('A1');
    expect(t?.entry.data.slug).toBe('a1');
  });

  it('fora do fim do disco não existe (nem na A-última, que vira o disco)', () => {
    for (const slug of ['a1', 'a2', 'a3', 'b1']) expect(restartTrack(buildTrackNav(DISC, slug))).toBeNull();
  });

  it('num disco de um case só não existe (o começo é a própria faixa)', () => {
    expect(restartTrack(buildTrackNav([fake('so', 'B', 2)], 'so'))).toBeNull();
  });
});

describe('getTrackNav (coleção real)', () => {
  it('não aceita o slug de um rascunho nem um inexistente', async () => {
    await expect(getTrackNav('rascunho-de-teste')).rejects.toThrow(/não publicado/);
    await expect(getTrackNav('nao-existe')).rejects.toThrow(/não publicado/);
  });

  it('os códigos batem com a posição de cada case no seu lado', async () => {
    for (const side of ['A', 'B'] as const) {
      const cases = await getSide(side);
      for (const [i, c] of cases.entries()) {
        expect((await getTrackNav(c.data.slug)).current.code).toBe(`${side}${i + 1}`);
      }
    }
  });

  it('a última do Lado A vira o disco para a B1, e só ela', async () => {
    const a = await getSide('A');
    const b = await getSide('B');
    const lastA = a[a.length - 1]!;
    const nav = await getTrackNav(lastA.data.slug);
    expect(nav.endOfSide).toBe(true);
    expect(nav.next?.code).toBe('B1');
    expect(nav.next?.entry.data.slug).toBe(b[0]!.data.slug);
    const turns: string[] = [];
    for (const c of await getPublishedCases()) {
      if ((await getTrackNav(c.data.slug)).endOfSide) turns.push(c.data.slug);
    }
    expect(turns).toEqual([lastA.data.slug]);
  });

  it('só a última faixa é fim de disco, e o começo dela é a A1', async () => {
    const published = await getPublishedCases();
    const last = published[published.length - 1]!;
    const nav = await getTrackNav(last.data.slug);
    expect(nav.endOfDisc).toBe(true);
    expect(nav.first.code).toBe('A1');
    expect(nav.first.entry.data.slug).toBe(published[0]!.data.slug);
    for (const c of published.slice(0, -1)) {
      expect((await getTrackNav(c.data.slug)).endOfDisc).toBe(false);
    }
  });
});

describe('getNextCase / getPrevCase', () => {
  it('seguem a ordem publicada e param nas pontas (sem volta à A1)', async () => {
    const published = await getPublishedCases();
    const first = published[0]!;
    const last = published[published.length - 1]!;
    expect((await getNextCase(first.data.slug))?.data.slug).toBe(published[1]!.data.slug);
    expect(await getNextCase(last.data.slug)).toBeNull();
    expect((await getPrevCase(last.data.slug))?.data.slug).toBe(
      published[published.length - 2]!.data.slug,
    );
    expect(await getPrevCase(first.data.slug)).toBeNull();
  });

  it('não aceitam o slug de um rascunho', async () => {
    await expect(getNextCase('rascunho-de-teste')).rejects.toThrow(/não publicado/);
    await expect(getPrevCase('rascunho-de-teste')).rejects.toThrow(/não publicado/);
  });

  it('nunca apontam para um rascunho', async () => {
    for (const c of await getPublishedCases()) {
      const nav = await getTrackNav(c.data.slug);
      for (const t of [nav.prev, nav.next, nav.first]) {
        if (t) expect(t.entry.data.draft).toBe(false);
      }
      expect((await getNextCase(c.data.slug))?.data.draft ?? false).toBe(false);
      expect((await getPrevCase(c.data.slug))?.data.draft ?? false).toBe(false);
    }
  });
});

// Regra nova (BASE-05, onda 3): a faixa tem um nome só, e o card do fim mostra o nome e a linha
// da faixa. Antes a "linha" do card era o `title` (um segundo nome ao lado do `project`).
describe('trackLine', () => {
  it('é a linha da faixa, nunca um segundo nome (Petfishing)', async () => {
    const petfishing = (await getPublishedCases()).find((c) => c.data.slug === 'petfishing')!;
    expect(nomePublico(petfishing)).toBe('Petfishing');
    expect(trackLine(petfishing)).toBe('Pet não é acessório de perfil.');
  });

  it('em nenhum case publicado a linha repete o nome da faixa', async () => {
    const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase();
    for (const c of await getPublishedCases()) {
      expect(norm(trackLine(c))).not.toBe(norm(nomePublico(c)));
    }
  });

  it('só a LisPoa está sem linha (autoria da frase em aberto); as outras têm', async () => {
    const semLinha = (await getPublishedCases())
      .filter((c) => !c.data.slug.startsWith('faixa-de-teste') && trackLine(c).trim() === '')
      .map((c) => c.data.slug);
    expect(semLinha).toEqual(['lispoa']);
  });

  it('The Seat Issue: a linha é o tagline', async () => {
    const seat = (await getPublishedCases()).find((c) => c.data.slug === 'the-seat-issue')!;
    expect(trackLine(seat)).toBe(seat.data.tagline);
  });

  it('não depende do `project` nem do `title`: vale a `linha` e, sem ela, o `tagline`', () => {
    expect(trackLine(fakeLine('  the seat   ISSUE ', 'The Seat Issue', 'Linha'))).toBe('Linha');
    expect(trackLine(fakeLine('The Seat Issues', 'The Seat Issue', 'Linha'))).toBe('Linha');
    expect(trackLine({ data: { title: 'T', project: 'P', tagline: 'Tagline', linha: 'Outra' } } as unknown as CaseEntry)).toBe('Outra');
  });
});

describe('prêmios', () => {
  it('TransPlanet traz o texto exato do Ouro', async () => {
    const c = (await getCollection('cases')).find((x) => x.data.slug === 'transplanet');
    expect(c?.data.recognition).toBe(TRANSPLANET_AWARD);
  });

  it('LisPoa traz o texto exato do bronze', async () => {
    const c = (await getCollection('cases')).find((x) => x.data.slug === 'lispoa');
    expect(c?.data.recognition).toBe(LISPOA_AWARD);
  });

  it('nenhum outro case declara prêmio', async () => {
    const others = (await getCollection('cases')).filter(
      (x) => !['transplanet', 'lispoa', 'piraque'].includes(x.data.slug),
    );
    expect(others.every((x) => x.data.recognition === undefined)).toBe(true);
  });
});

describe('faixas bônus', () => {
  it('carrega as faixas com linhas e créditos', async () => {
    const bonus = await getCollection('bonus');
    expect(bonus).toHaveLength(6);
    for (const b of bonus) {
      expect(b.data.lines.length).toBeGreaterThan(0);
      expect(b.data.credits.trim()).not.toBe('');
    }
  });

  it('não contém erros conhecidos', async () => {
    const text = JSON.stringify(await getCollection('bonus')).toLowerCase();
    for (const w of ['irgor', 'titulos ', 'tenta aperta', 'mão -']) expect(text).not.toContain(w);
  });
});
