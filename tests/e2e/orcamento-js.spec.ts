import { expect, test, type APIRequestContext } from '@playwright/test';
import { gzipSync } from 'node:zlib';
import { allRoutes, publishedSlugs } from './routes';

// Orçamento de JS (BASE-04), redefinido na onda 2. Duas contas:
//
// 1. Por página: todo script próprio que a página carrega, menos o roteador do Astro
//    (ClientRouter, ~5,3 KB, que é do framework), soma no máximo 5 KB gzip. Entram o menu, a barra
//    de faixas, o Ver de perto, o trilho, o vídeo curto, o fim de leitura e o que as próximas ondas
//    trouxerem (copiar e-mail, manchete, 404). O plano dizia "a barra e os takes não usam script";
//    a barra usa, então ela entra na conta em vez de ficar de fora.
//
// 2. Por módulo do case (spec da onda dos cases, §6): Ver de perto + trilho somam até 1,2 KB gzip.
//    O vídeo curto só entra em case com vídeo em loop e tem teto próprio: os mesmos 1,2 KB mais
//    0,8 KB do botão de pausar (pausar, retomar, rótulo e respeito a "reduzir movimento"), 2 KB no
//    total. Medido na TransPlanet: 1,7 KB. Fecha a pergunta P9: o Pausar fica com a função inteira.
const TETO_PAGINA = 5 * 1024;
const TETO_CASE = 1228;
const TETO_CASE_COM_VIDEO = 2 * 1024;
const MARCAS = {
  'ver-de-perto': 'dialog[data-ver-de-perto]',
  trilho: 'button[data-rolar]',
  'video-curto': '[data-pausar]',
} as const;
// O que identifica cada script próprio no arquivo servido (o nome do arquivo muda a cada build).
const PROPRIOS = {
  menu: 'dialog[data-menu-janela]',
  // EXP-01 (Bloco 1): o "já visto" da caneta e a revelação das capas (Bloco 2), num arquivo
  // próprio, separado do menu.
  visto: 'data-gatilho="visto"',
  ...MARCAS,
} as const;
const TETO_VISTO = 600;
const ROTEADOR = /ClientRouter/;

interface Arquivo {
  src: string;
  gzip: number;
  modulos: string[];
}
interface Medida {
  todos: Arquivo[];
  arquivos: Arquivo[];
  total: number;
  totalPagina: number;
  modulos: string[];
  temVideoLoop: boolean;
  inline: number;
}

async function medir(request: APIRequestContext, rota: string): Promise<Medida> {
  const html = await (await request.get(rota)).text();
  const srcs = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]!);
  const todos: Arquivo[] = [];
  for (const src of [...new Set(srcs)]) {
    if (!src.startsWith('/')) continue; // analytics de terceiros (só no build de teste) não é JS do site
    const corpo = await (await request.get(src)).body();
    const texto = corpo.toString('utf8');
    const modulos = Object.entries(PROPRIOS)
      .filter(([, marca]) => texto.includes(marca))
      .map(([nome]) => nome);
    todos.push({ src, gzip: gzipSync(corpo, { level: 9 }).length, modulos });
  }
  const doCase = todos
    .map((a) => ({ ...a, modulos: a.modulos.filter((m) => m in MARCAS) }))
    .filter((a) => a.modulos.length);
  return {
    todos,
    arquivos: doCase,
    total: doCase.reduce((s, a) => s + a.gzip, 0),
    totalPagina: todos.filter((a) => !ROTEADOR.test(a.src)).reduce((s, a) => s + a.gzip, 0),
    modulos: doCase.flatMap((a) => a.modulos).sort(),
    temVideoLoop: /<video[^>]*\sdata-loop/.test(html),
    inline: [...html.matchAll(/<script(?![^>]*\ssrc=)([^>]*)>/g)].filter((m) => !/application\/ld\+json/.test(m[1]!)).length,
  };
}

const slugs = publishedSlugs();

test(`toda página: JS próprio (fora o roteador) ≤ ${TETO_PAGINA} B gzip, sem React e sem script inline`, async ({ request }) => {
  const resumo: Record<string, number> = {};
  for (const rota of [...allRoutes(), '/404.html']) {
    const m = await medir(request, rota);
    resumo[rota] = m.totalPagina;
    expect(m.totalPagina, `${rota}: ${JSON.stringify(m.todos)}`).toBeLessThanOrEqual(TETO_PAGINA);
    // O menu está em toda página, num arquivo só, e é pequeno (era 1,2 KB + 67 KB de React).
    const menu = m.todos.filter((a) => a.modulos.includes('menu'));
    expect(menu, rota).toHaveLength(1);
    expect(menu[0]!.gzip, rota).toBeLessThanOrEqual(700);
    // O "já visto" também está em toda página, num arquivo só, fora do arquivo do menu.
    const visto = m.todos.filter((a) => a.modulos.includes('visto'));
    expect(visto, rota).toHaveLength(1);
    expect(visto[0]!.modulos, rota).not.toContain('menu');
    expect(visto[0]!.gzip, rota).toBeLessThanOrEqual(TETO_VISTO);
    // Nada de React, nem de ilha para hidratar.
    expect(m.todos.filter((a) => /client\.|jsx-runtime|MobileMenu|AlbumCursor/.test(a.src)), rota).toEqual([]);
    expect(m.inline, `${rota}: script inline`).toBe(0);
    // O roteador entra uma vez e é o único arquivo acima de 2 KB.
    expect(m.todos.filter((a) => ROTEADOR.test(a.src)), rota).toHaveLength(1);
    for (const a of m.todos) if (!ROTEADOR.test(a.src)) expect(a.gzip, `${rota}: ${a.src}`).toBeLessThanOrEqual(2048);
  }
  test.info().annotations.push({ type: 'JS próprio por página (B gzip)', description: JSON.stringify(resumo) });
});

test('todo case carrega o Ver de perto e o trilho; o vídeo curto só onde há vídeo em loop', async ({ request }) => {
  for (const slug of slugs) {
    const m = await medir(request, `/${slug}/`);
    const esperado = m.temVideoLoop ? ['trilho', 'ver-de-perto', 'video-curto'] : ['trilho', 'ver-de-perto'];
    expect(m.modulos, slug).toEqual(esperado);
  }
});

test(`módulos do case ≤ ${TETO_CASE} B gzip nos cases sem vídeo em loop`, async ({ request }) => {
  let conferidos = 0;
  for (const slug of slugs) {
    const m = await medir(request, `/${slug}/`);
    if (m.temVideoLoop) continue;
    conferidos++;
    expect(m.total, `${slug}: ${JSON.stringify(m.arquivos)}`).toBeLessThanOrEqual(TETO_CASE);
  }
  expect(conferidos).toBeGreaterThan(0);
});

test(`módulos do case ≤ ${TETO_CASE_COM_VIDEO} B gzip nos cases com vídeo em loop, e o vídeo curto sozinho ≤ 820 B`, async ({ request }) => {
  let conferidos = 0;
  for (const slug of slugs) {
    const m = await medir(request, `/${slug}/`);
    if (!m.temVideoLoop) continue;
    conferidos++;
    expect(m.total, `${slug}: ${JSON.stringify(m.arquivos)}`).toBeLessThanOrEqual(TETO_CASE_COM_VIDEO);
    // O que passa do teto dos outros cases é só o módulo do vídeo.
    const video = m.arquivos.filter((a) => a.modulos.includes('video-curto'));
    expect(video, slug).toHaveLength(1);
    expect(video[0]!.gzip, slug).toBeLessThanOrEqual(820);
    expect(m.total - video[0]!.gzip, slug).toBeLessThanOrEqual(TETO_CASE);
  }
  // Hoje há um case com vídeo em loop (TransPlanet). Se sair, este teste avisa em vez de passar vazio.
  expect(conferidos).toBeGreaterThan(0);
});
