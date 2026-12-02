import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Travas da onda 2 (base, tipografia e cor) que se conferem lendo o código e o dist.

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const ler = (f: string) => readFileSync(f, 'utf8');
const raiz = resolve('.').replace(/\\/g, '/');
const rel = (f: string) => f.replace(/\\/g, '/').replace(`${raiz}/`, '');
const TEXTO = /\.(astro|ts|tsx|js|mjs|css|html|svg|json|md|ya?ml|txt|webmanifest)$/;

/** BASE-13: nada da capa do IGOR no projeto. Endereço do CDN do Spotify no texto, ou arquivo igor-cover*. */
function capaDoIgor(pastas: string[]): string[] {
  const achados: string[] = [];
  for (const f of pastas.flatMap(walk)) {
    const nome = f.split(/[\\/]/).pop()!;
    if (/igor-cover/i.test(nome)) achados.push(`${nome}: nome de arquivo`);
    else if ((TEXTO.test(nome) || /^_[a-z]+$/.test(nome)) && /i\.scdn\.co/.test(ler(f))) achados.push(`${nome}: i.scdn.co`);
  }
  return achados;
}

describe('BASE-13: trava contra a capa do IGOR', () => {
  it('src/ e public/ não têm i.scdn.co nem arquivo igor-cover*', () => {
    expect(capaDoIgor([resolve('src'), resolve('public')])).toEqual([]);
  });

  it('controle: a trava pega um arquivo de teste', () => {
    const dir = mkdtempSync(join(tmpdir(), 'capa-'));
    try {
      mkdirSync(join(dir, 'assets'));
      writeFileSync(join(dir, 'assets', 'igor-cover-recorte.webp'), 'x');
      writeFileSync(join(dir, 'pagina.astro'), '<img src="https://i.scdn.co/image/abc" alt="" />');
      writeFileSync(join(dir, 'limpo.astro'), '<p>Nada aqui.</p>');
      expect(capaDoIgor([dir]).sort()).toEqual(['igor-cover-recorte.webp: nome de arquivo', 'pagina.astro: i.scdn.co']);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

const fonte = walk(resolve('src')).filter((f) => /\.(astro|ts|css)$/.test(f));
const css = ler(resolve('src/styles/global.css'));
const paginas = walk(resolve('dist')).filter((f) => f.endsWith('.html'));

describe('BASE-01: sem React', () => {
  it('nenhum pacote, ilha ou arquivo de React', () => {
    const pkg = JSON.parse(ler(resolve('package.json'))) as { dependencies: Record<string, string>; devDependencies: Record<string, string> };
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    expect(deps.filter((d) => /react/i.test(d))).toEqual([]);
    expect(ler(resolve('astro.config.mjs'))).not.toMatch(/@astrojs\/react|react\(\)/);
    expect(walk(resolve('src')).filter((f) => /\.(tsx|jsx)$/.test(f))).toEqual([]);
    expect(fonte.filter((f) => /client:(load|idle|visible|media|only)/.test(ler(f))).map(rel)).toEqual([]);
  });

  it('o dist não tem React nem astro-island; o menu é um <dialog> fechado no HTML', () => {
    const js = walk(resolve('dist')).filter((f) => f.endsWith('.js'));
    expect(js.length).toBeGreaterThan(0);
    for (const f of js) expect(ler(f), rel(f)).not.toMatch(/__SECRET_INTERNALS|jsx-runtime|react-dom|\buseState\b/);
    expect(paginas.length).toBeGreaterThan(0);
    for (const f of paginas) {
      const html = ler(f);
      expect(html, rel(f)).not.toContain('astro-island');
      expect(html.match(/<dialog[^>]*data-menu-janela[^>]*>/g), rel(f)).toHaveLength(1);
      expect(html, rel(f)).not.toMatch(/<dialog[^>]*data-menu-janela[^>]*\sopen/);
      // Sem JS, "Menu" é o link para a navegação do rodapé; o botão vem escondido.
      expect(html, rel(f)).toMatch(/<a href="#site-nav" data-menu-link/);
      expect(html, rel(f)).toMatch(/<button[^>]*data-menu-abrir[^>]*\shidden/);
      // Cursor próprio: não existe (decisão da onda final).
      expect(html, rel(f)).not.toContain('data-album-cursor');
    }
  });

  it('nenhum script inline no dist (a CSP não precisa de hash)', () => {
    for (const f of paginas) {
      const inline = [...ler(f).matchAll(/<script(?![^>]*\ssrc=)([^>]*)>/g)].filter((m) => !/application\/ld\+json/.test(m[1]!));
      expect(
        inline.map((m) => m[0]),
        rel(f),
      ).toEqual([]);
    }
    expect(ler(resolve('dist/_headers'))).not.toMatch(/script-src[^\n]*sha256-/);
  });
});

describe('TC-05 e TC-06: cor', () => {
  it('os tokens da tabela 6.2 existem, com os valores do plano', () => {
    for (const [nome, valor] of [
      ['paper', '#E9B3C2'],
      ['ink', '#18110F'],
      ['ink-soft', '#4A383E'],
      ['paper-deep', '#DE9DB2'],
      ['label', '#F04A3A'],
      ['label-ink', '#8F1D14'],
      ['capa-a', 'var(--color-paper)'],
      ['capa-b', 'var(--color-ink)'],
    ]) {
      expect(css, nome).toContain(`--color-${nome}: ${valor};`);
    }
    expect(css).toMatch(/--focus:\s*var\(--color-ink\)/);
    expect(css).toMatch(/\[data-surface='ink'\]\s*\{\s*--focus:\s*var\(--color-paper\)/);
    expect(css).toMatch(/outline:\s*3px solid var\(--focus\)/);
  });

  it('contraste dos pares do plano (fórmula da WCAG)', () => {
    const lum = (hex: string) => {
      const [r, g, b] = [1, 3, 5]
        .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const razao = (a: string, b: string) => {
      const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
      return (x! + 0.05) / (y! + 0.05);
    };
    expect(razao('#18110F', '#E9B3C2')).toBeGreaterThanOrEqual(7); // ink no paper: AAA
    expect(razao('#4A383E', '#E9B3C2')).toBeGreaterThanOrEqual(4.5); // ink-soft no paper
    expect(razao('#DE9DB2', '#18110F')).toBeGreaterThanOrEqual(7); // paper-deep na tinta (takes riscados)
    expect(razao('#18110F', '#F04A3A')).toBeGreaterThanOrEqual(4.5); // ink no adesivo
    expect(razao('#8F1D14', '#E9B3C2')).toBeGreaterThanOrEqual(4.5); // label-ink no paper
    expect(razao('#E9B3C2', '#4A383E')).toBeGreaterThanOrEqual(4.5); // paper no ink-soft (hover dos botões)
  });

  it('sem amarelo, azul-pó, loiro nem os nomes da fantasia (D16)', () => {
    for (const f of [...fonte, ...walk(resolve('public')).filter((f) => TEXTO.test(f) && !/[\\/]fonts[\\/]/.test(f))]) {
      const t = ler(f);
      expect(t, rel(f)).not.toMatch(/#E2F25A|#A9CBEA|#F2DD9C/i);
      expect(t, rel(f)).not.toMatch(/--color-(destaque|marker|suit|wig|lado-a|lado-b)\b/);
      expect(t, rel(f)).not.toMatch(/(color|background)[^;\n]*\b(yellow|gold|khaki|lightblue|powderblue)\b/i);
    }
  });

  it('TC-06: nenhum texto branco nem texto com transparência; o vermelho do adesivo nunca é cor de letra', () => {
    const achados: string[] = [];
    for (const f of fonte) {
      const t = ler(f);
      for (const [nome, re] of [
        ['text-white', /\btext-white\b/g],
        ['texto com transparência', /\btext-(ink|paper|ink-soft|paper-deep|label|label-ink)\/\d+/g],
        ['text-label (vermelho como letra)', /\btext-label\b(?!-ink)/g],
        ['hover que clareia o texto', /\bhover:opacity-\d+/g],
        ['color: white', /(^|[\s;{])color:\s*(#fff(fff)?|white)\b/gi],
      ] as const) {
        for (const m of t.match(re) ?? []) achados.push(`${rel(f)}: ${nome} (${m.trim()})`);
      }
    }
    expect(achados).toEqual([]);
  });

  it('controle do TC-06: a busca pega text-white, /70 e text-label, e deixa text-label-ink', () => {
    const amostra = 'class="text-white text-ink/70 text-label text-label-ink"';
    expect(amostra.match(/\btext-white\b/g)).toHaveLength(1);
    expect(amostra.match(/\btext-(ink|paper)\/\d+/g)).toHaveLength(1);
    expect(amostra.match(/\btext-label\b(?!-ink)/g)).toHaveLength(1);
  });

  it('D16: seleção em tinta com letra rosa', () => {
    expect(css).toMatch(/::selection\s*\{\s*background:\s*var\(--color-ink\);\s*color:\s*var\(--color-paper\);/);
  });
});

describe('TC-04: tokens de tipo', () => {
  it('a escala da tabela 6.3 está no @theme, sempre com rem', () => {
    const esperado: Record<string, string> = {
      micro: '0.75rem',
      rotulo: '0.875rem',
      narrador: 'clamp(0.875rem, 0.8333rem + 0.1852vw, 1rem)',
      roteiro: '1.0625rem',
      body: 'clamp(1.0625rem, 1.0417rem + 0.0926vw, 1.125rem)',
      lead: 'clamp(1.25rem, 1.1667rem + 0.3704vw, 1.5rem)',
      h3: 'clamp(1.5rem, 1.25rem + 1.1111vw, 2.25rem)',
      h2: 'clamp(2rem, 1.3333rem + 2.963vw, 4rem)',
      h1: 'clamp(2.75rem, 1rem + 7.7778vw, 8rem)',
    };
    for (const [nome, valor] of Object.entries(esperado)) expect(css, nome).toContain(`--text-${nome}: ${valor};`);
    expect(css).toContain('--text-h1--font-weight: 900');
    expect(css).toContain('--text-micro--font-weight: 700');
  });

  it('cada clamp() da escala bate com a conta 360 px → 1440 px', () => {
    const px = (v: string, largura: number) => {
      const m = v.match(/clamp\(([\d.]+)rem, ([\d.]+)rem \+ ([\d.]+)vw, ([\d.]+)rem\)/)!;
      const [min, base, vw, max] = m.slice(1).map(Number) as [number, number, number, number];
      return Math.min(max * 16, Math.max(min * 16, base * 16 + (vw * largura) / 100));
    };
    const pega = (nome: string) => css.match(new RegExp(`--text-${nome}: (clamp\\([^;]+\\));`))![1]!;
    for (const [nome, de, ate] of [
      ['narrador', 14, 16],
      ['body', 17, 18],
      ['lead', 20, 24],
      ['h3', 24, 36],
      ['h2', 32, 64],
      ['h1', 44, 128],
    ] as const) {
      expect(Math.abs(px(pega(nome), 360) - de), `${nome} em 360`).toBeLessThan(0.1);
      expect(Math.abs(px(pega(nome), 1440) - ate), `${nome} em 1440`).toBeLessThan(0.1);
    }
  });

  it('no encarte, só os rótulos usam a escala; nenhum tamanho só em vw ou cqi', () => {
    const encarte = ler(resolve('src/styles/encarte.css'));
    expect(encarte).not.toMatch(/--font-mono/);
    expect(encarte.match(/var\(--text-micro\)/g)!.length).toBeGreaterThanOrEqual(10);
    expect(encarte.match(/var\(--text-rotulo\)/g)!.length).toBeGreaterThanOrEqual(3);
    // Peso do título pelo token, nunca "400" (era o peso único da Archivo Black).
    expect(encarte).not.toMatch(/font:\s*400[^;]*var\(--font-display\)/);
    expect(encarte).not.toMatch(/font-family:\s*var\(--font-display\);\s*font-weight:\s*400/);
    // Todo clamp() de tamanho de letra tem rem no valor do meio.
    const tamanhos = [...encarte.matchAll(/font(?:-size)?:[^;]*?clamp\(([^,]+),([^,]+),([^)]+)\)/g)];
    expect(tamanhos.length).toBeGreaterThanOrEqual(6);
    for (const m of tamanhos) expect(m[2], m[0]).toMatch(/rem/);
    // E nenhum tamanho de letra direto em vw ou cqi.
    expect(encarte).not.toMatch(/font-size:\s*[\d.]+(vw|cqi|vh)\s*;/);
  });
});

describe('BASE-04: tokens de tempo e curva', () => {
  it('os tokens existem e motion.css e o encarte não têm tempo nem curva soltos', () => {
    // Os tokens foram refeitos no MOV-00 (onda 5): saíram os do card que inclinava e do título que
    // subia; entraram micro, interface, troca e gesto. A régua completa está em onda5.test.ts.
    for (const t of [
      '--dur-micro: 150ms',
      '--dur-ui: 200ms',
      '--dur-troca: 150ms',
      '--dur-sai: 180ms',
      '--dur-entra: 220ms',
      '--dur-gesto: 900ms',
      '--ease-saida:',
      '--ease-acelera:',
      '--ease-freia:',
    ]) {
      expect(css, t).toContain(t);
    }
    for (const arquivo of ['src/styles/motion.css', 'src/styles/encarte.css']) {
      const semComentario = ler(resolve(arquivo)).replace(/\/\*[\s\S]*?\*\//g, '');
      expect(semComentario, arquivo).not.toMatch(/cubic-bezier\(/);
      // O único tempo literal que fica é o "0s !important" de quem pede menos movimento.
      expect(semComentario.match(/\b\d+m?s\b(?!\s*!important)/g) ?? [], arquivo).toEqual([]);
    }
  });

  it('a virada de página segue com no máximo 400 ms (sai + entra); o gesto do momento, com no máximo 1 s', () => {
    const ms = (nome: string) => Number(css.match(new RegExp(`--dur-${nome}: (\\d+)ms`))![1]);
    expect(ms('sai') + ms('entra')).toBeLessThanOrEqual(400);
    expect(ms('gesto')).toBeLessThanOrEqual(1000);
  });
});

describe('TC-07: selo com um tamanho só', () => {
  it('o selo usa o token micro (12 px) e não tem mais variação de tamanho', () => {
    const selo = ler(resolve('src/components/SimulatedBadge.astro'));
    expect(selo).toMatch(/class="[^"]*\btext-micro\b/);
    expect(selo).not.toMatch(/tamanho\??:|text-\[/);
    expect(fonte.filter((f) => /tamanho=/.test(ler(f))).map(rel)).toEqual([]);
  });
});

describe('BASE-02: Lighthouse como trava', () => {
  for (const arquivo of ['lighthouserc.json', 'lighthouserc.remote.json']) {
    it(`${arquivo}: 3 rodadas, mediana, 1,0 em três categorias, 0,97 em desempenho e orçamentos; uma faixa de cada lado`, () => {
      const rc = JSON.parse(ler(resolve(arquivo))) as {
        ci: { collect: { numberOfRuns: number; url?: string[] }; assert: { assertions: Record<string, [string, Record<string, unknown>]> } };
      };
      expect(rc.ci.collect.numberOfRuns).toBe(3);
      const a = rc.ci.assert.assertions;
      for (const cat of ['accessibility', 'best-practices', 'seo']) {
        expect(a[`categories:${cat}`], cat).toEqual(['error', { minScore: 1, aggregationMethod: 'median' }]);
      }
      expect(a['categories:performance']).toEqual(['error', { minScore: 0.97, aggregationMethod: 'median' }]);
      for (const k of ['resource-summary:script:size', 'resource-summary:font:size', 'largest-contentful-paint', 'cumulative-layout-shift']) {
        expect(a[k]?.[0], k).toBe('error');
        expect(a[k]?.[1].aggregationMethod, k).toBe('median');
        expect(typeof a[k]?.[1].maxNumericValue, k).toBe('number');
      }
      // Teto de fonte: a home é a página mais pesada (Archivo, três cortes da Courier Prime
      // e o recorte de 10.336 B do muro de títulos: 109.373 B na rede).
      // Só a Archivo é pré-carregada (TC-01); um sexto arquivo de fonte estoura o teto.
      expect(a['resource-summary:font:size']?.[1].maxNumericValue).toBe(110000);
      if (rc.ci.collect.url) {
        const rotas = rc.ci.collect.url.map((u) => new URL(u).pathname);
        expect(rotas).toEqual(['/', '/trabalhos/', '/sobre/', '/contato/', '/transplanet/', '/lispoa/']);
      }
    });
  }

  it('o script de conferir a prévia mede as mesmas seis rotas (uma faixa do Lado A, uma do Lado B)', () => {
    const sh = ler(resolve('scripts/verificar-preview.sh'));
    for (const rota of ['/', '/trabalhos/', '/sobre/', '/contato/', '/transplanet/', '/lispoa/']) {
      expect(sh, rota).toContain(`--collect.url="$BASE_URL${rota}"`);
    }
  });
});

describe('BASE-03: registro das ondas', () => {
  it('docs/registro-ondas.md tem a linha de antes e a de depois da onda 2', () => {
    const doc = ler(resolve('docs/registro-ondas.md'));
    expect(doc).toMatch(/Antes da onda 2/);
    expect(doc).toMatch(/Depois da onda 2/);
    expect(existsSync(resolve('scripts/medir-dist.mjs'))).toBe(true);
  });
});

describe('Revisão do e1: dívida do TC-04 e travessão', () => {
  // O TC-04 só fecha no fim da onda 4. Até lá, a dívida está contada e não pode crescer:
  // título e corpo do encarte com tamanho próprio (sem h1/h2/h3/body/lead) e os text-[clamp()]
  // soltos nas páginas e nos componentes. Quem trocar por token baixa o teto junto.
  it('a dívida de tamanhos fora da escala não cresce (encarte: 22; páginas e componentes: 16, em 15 linhas)', () => {
    const encarte = ler(resolve('src/styles/encarte.css'));
    const proprios = [
      ...encarte.matchAll(/^\s*font-size:\s*(?!var\(--text-)[^;]+;/gm),
      ...encarte.matchAll(/^\s*font:\s*(?![^;]*var\(--text-)[^;]+;/gm),
    ];
    expect(proprios.length).toBeLessThanOrEqual(22);
    const soltos = [...walk(resolve('src/pages')), ...walk(resolve('src/components')), ...walk(resolve('src/layouts'))]
      .filter((f) => f.endsWith('.astro'))
      .flatMap((f) => [...ler(f).matchAll(/text-\[clamp\([^\]]*(?:vw|cqi)[^\]]*\)\]/g)].map((m) => `${rel(f)}: ${m[0]}`));
    expect(soltos.length, soltos.join('\n')).toBeLessThanOrEqual(16);
  });

  /** Travessão (ou meia-risca) em texto de interface: fora de comentário, em página, componente, layout e site.ts. */
  function travessoes(arquivos: string[]): string[] {
    return arquivos.flatMap((f) => {
      const semComentario = ler(f)
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[^:"'`])\/\/.*$/gm, '$1');
      return semComentario
        .split('\n')
        .filter((linha) => /[\u2014\u2013]/.test(linha))
        .map((linha) => `${rel(f)}: ${linha.trim()}`);
    });
  }

  it('nenhum travessão em texto de interface', () => {
    const arquivos = [
      ...[...walk(resolve('src/pages')), ...walk(resolve('src/components')), ...walk(resolve('src/layouts'))].filter((f) => /\.(astro|ts)$/.test(f)),
      resolve('src/content/site.ts'),
    ];
    expect(arquivos.length).toBeGreaterThan(20);
    expect(travessoes(arquivos)).toEqual([]);
  });

  it('controle: a trava do travessão pega um travessão plantado e ignora o comentário', () => {
    const dir = mkdtempSync(join(tmpdir(), 'travessao-'));
    try {
      const sujo = join(dir, 'sujo.astro');
      const limpo = join(dir, 'limpo.astro');
      writeFileSync(sujo, '<p>Seleção / 01\u2014{total}</p>\n');
      writeFileSync(limpo, '---\n// comentário \u2014 com travessão\n---\n<!-- outro \u2014 -->\n<p>Seleção / 01 a {total}</p>\n');
      expect(travessoes([sujo])).toHaveLength(1);
      expect(travessoes([limpo])).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
