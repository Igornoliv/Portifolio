import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Onda 5 (estágio e4): movimento, lido no código. O que se vê no navegador está em
 * tests/e2e/onda5.spec.ts.
 * MOV-00 (tokens, só transform e opacity, tudo dentro de "movimento permitido"), a limpeza do
 * movimento antigo (title-in, data-animate, cursor), MOV-03 (o lado no <html>), MOV-09 (o deslize
 * só na parede) e MIC-03 (o botão que encolhe).
 */

const raiz = process.cwd();
const ler = (rel: string) => readFileSync(join(raiz, rel), 'utf8');
const andar = (dir: string): string[] =>
  readdirSync(join(raiz, dir)).flatMap((nome) => {
    const rel = `${dir}/${nome}`;
    return statSync(join(raiz, rel)).isDirectory() ? andar(rel) : [rel];
  });
const semComentario = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

const ESTILOS = andar('src/styles').filter((f) => f.endsWith('.css'));
const FONTE = andar('src').filter((f) => /\.(astro|ts|css|js)$/.test(f));
const global = semComentario(ler('src/styles/global.css'));

/** O valor em ms de um token de tempo declarado no @theme. */
const ms = (nome: string): number => {
  const m = global.match(new RegExp(`--${nome}:\\s*(\\d+)ms`));
  if (!m) throw new Error(`token --${nome} não declarado em ms`);
  return Number(m[1]);
};

interface Declaracao {
  arquivo: string;
  /** Os blocos em volta, de fora para dentro ("@media (...)", "@keyframes x", ".seletor"). */
  pilha: string[];
  prop: string;
  valor: string;
}

/** Todas as declarações de um CSS, cada uma com os blocos que a envolvem. */
function declaracoes(arquivo: string): Declaracao[] {
  const css = semComentario(ler(arquivo));
  const saida: Declaracao[] = [];
  const pilha: string[] = [];
  let trecho = '';
  const fechar = () => {
    const d = trecho.trim();
    trecho = '';
    const dois = d.indexOf(':');
    if (!d || dois < 0 || d.startsWith('@')) return;
    saida.push({ arquivo, pilha: [...pilha], prop: d.slice(0, dois).trim(), valor: d.slice(dois + 1).trim() });
  };
  for (const ch of css) {
    if (ch === '{') {
      pilha.push(trecho.trim().replace(/\s+/g, ' '));
      trecho = '';
    } else if (ch === '}') {
      fechar();
      pilha.pop();
    } else if (ch === ';') {
      fechar();
    } else {
      trecho += ch;
    }
  }
  return saida;
}

const TODAS = ESTILOS.flatMap(declaracoes);
const emKeyframes = (d: Declaracao) => d.pilha.some((p) => p.startsWith('@keyframes'));
const comMovimento = (d: Declaracao) => d.pilha.some((p) => /prefers-reduced-motion:\s*no-preference/.test(p));
const semMovimento = (d: Declaracao) => d.pilha.some((p) => /prefers-reduced-motion:\s*reduce/.test(p));
const onde = (d: Declaracao) => `${d.arquivo} · ${d.pilha.join(' › ')} · ${d.prop}: ${d.valor}`;

describe('MOV-00 · tokens de tempo e curva', () => {
  it('os tokens existem e ficam nas faixas do plano', () => {
    // micro 100 a 150 ms; interface 150 a 250; página até 400; gesto até 1 s.
    expect(ms('dur-micro')).toBeGreaterThanOrEqual(100);
    expect(ms('dur-micro')).toBeLessThanOrEqual(150);
    expect(ms('dur-ui')).toBeGreaterThanOrEqual(150);
    expect(ms('dur-ui')).toBeLessThanOrEqual(250);
    expect(ms('dur-troca')).toBeLessThanOrEqual(200);
    expect(ms('dur-sai') + ms('dur-entra')).toBeLessThanOrEqual(400);
    expect(ms('dur-gesto')).toBeLessThanOrEqual(1000);
    expect(global).toMatch(/--passo-gesto:\s*calc\(var\(--dur-gesto\) \/ 18\)/);
    for (const curva of ['--ease-saida', '--ease-acelera', '--ease-freia']) expect(global).toMatch(new RegExp(`${curva}:\\s*cubic-bezier\\(`));
  });

  it('os tokens do movimento antigo saíram (inclinar o card, aproximar a imagem, título que sobe)', () => {
    for (const morto of ['--dur-hover', '--dur-lento', '--dur-titulo', '--dur-toque']) {
      for (const f of FONTE) expect(ler(f), `${f}: ${morto}`).not.toContain(morto);
    }
  });

  it('nenhum tempo e nenhuma curva fora dos tokens, em nenhum CSS do site', () => {
    const soltos: string[] = [];
    for (const d of TODAS) {
      // A declaração dos tokens é o único lugar onde mora um número de tempo.
      if (/^--(dur|espera|passo|ease)-/.test(d.prop)) continue;
      // "0s !important" é de quem pede menos movimento.
      const valor = d.valor.replace(/\b0s\b/g, '');
      if (/(?<![\w.-])\d*\.?\d+m?s\b/.test(valor) || /cubic-bezier\(|\bsteps\(/.test(valor)) soltos.push(onde(d));
    }
    expect(soltos).toEqual([]);
  });

  it('todo token de tempo declarado é usado, e todo token usado existe', () => {
    const declarados = [...global.matchAll(/(--(?:dur|espera|passo|ease)-[a-z-]+):/g)].map((m) => m[1]!);
    const usados = new Set(ESTILOS.flatMap((f) => [...semComentario(ler(f)).matchAll(/var\((--(?:dur|espera|passo|ease)-[a-z-]+)\)/g)].map((m) => m[1]!)));
    expect(declarados.filter((t) => !usados.has(t))).toEqual([]);
    expect([...usados].filter((t) => !declarados.includes(t))).toEqual([]);
  });

  it('só transform e opacity se movem: nos @keyframes e nas transições', () => {
    const fora = TODAS.filter(emKeyframes)
      .filter((d) => !['transform', 'opacity'].includes(d.prop))
      .map(onde);
    expect(fora).toEqual([]);
    const transicoes = TODAS.filter((d) => /^transition(-property)?$/.test(d.prop) && !semMovimento(d));
    expect(transicoes.length).toBeGreaterThan(0);
    for (const d of transicoes) {
      const props = d.valor.split(',').map((parte) => parte.trim().split(/\s+/)[0]);
      expect(props.filter((p) => p !== 'transform' && p !== 'opacity'), onde(d)).toEqual([]);
    }
  });

  it('tudo que se move mora dentro de "movimento permitido" (prefers-reduced-motion: no-preference)', () => {
    const fora = TODAS.filter((d) => !emKeyframes(d) && /^(animation(-name)?|transition)$/.test(d.prop))
      .filter((d) => !/^none\b/.test(d.valor))
      .filter((d) => !comMovimento(d))
      .map(onde);
    expect(fora).toEqual([]);
  });

  it('com "reduzir movimento", a trava global zera animação, transição e a troca de página', () => {
    const motion = semComentario(ler('src/styles/motion.css'));
    const reduzir = motion.slice(motion.indexOf('prefers-reduced-motion: reduce'));
    expect(reduzir).toMatch(/animation:\s*none !important/);
    expect(reduzir).toMatch(/transition-duration:\s*0s !important/);
    expect(reduzir).toMatch(/::view-transition-group\(\*\)/);
  });
});

describe('R7 e R8 · o movimento antigo saiu', () => {
  it('nada de title-in nem de data-animate (MOV-08 cortado)', () => {
    for (const f of FONTE) {
      const texto = f.endsWith('.css') ? semComentario(ler(f)) : ler(f);
      expect(texto, f).not.toMatch(/title-in\b/);
      expect(texto, f).not.toMatch(/data-animate\b/);
    }
  });

  it('nenhum resto do cursor próprio (CUR-01 não lança): sem marca, sem seguidor, sem esconder o ponteiro', () => {
    for (const f of FONTE) {
      const texto = f.endsWith('.css') ? semComentario(ler(f)) : ler(f);
      expect(texto, f).not.toMatch(/data-cursor\b|data-album-cursor|AlbumCursor/);
      expect(texto, f).not.toMatch(/cursor:\s*none|\bcursor-none\b/);
      expect(texto, f).not.toMatch(/pointermove|mousemove/);
    }
    expect(FONTE.filter((f) => /cursor/i.test(f))).toEqual([]);
  });

  it('o card não inclina nem aproxima: nenhum rotate nem scale ligado a hover de card', () => {
    const capa = semComentario(ler('src/styles/capa.css'));
    expect(capa).not.toMatch(/rotate\(/);
    expect(capa).not.toMatch(/scale\(/);
  });
});

describe('MOV-03 · virar o disco só entre os lados', () => {
  const motion = semComentario(ler('src/styles/motion.css'));

  it('a faixa diz o lado no <html data-disco>, e só ela', () => {
    expect(ler('src/layouts/Base.astro')).toMatch(/<html lang=\{site\.lang\} data-disco=\{disco\}>/);
    expect(ler('src/pages/[slug]/index.astro')).toMatch(/disco=\{c\.side\}/);
    const outras = andar('src/pages').filter((f) => f.endsWith('.astro') && !f.includes('[slug]'));
    for (const f of outras) expect(ler(f), f).not.toMatch(/\sdisco=\{/);
    // data-lado já é do encarte (dupla e meia página): o <html> não usa esse nome.
    expect(ler('src/layouts/Base.astro')).not.toMatch(/data-lado/);
  });

  it('o script marca a página nova, e só quando o lado muda', () => {
    const js = ler('src/scripts/disco.ts');
    expect(js).toMatch(/astro:before-swap/);
    expect(js).toMatch(/e\.newDocument\.documentElement/);
    expect(js).toMatch(/de && para && de !== para/);
    // Bloco 1 · só do A para o B gira; do B para o A desliza para trás ("anterior").
    expect(js).toMatch(/para === 'B' \? 'virar' : 'anterior'/);
    // Entra pelo cabeçalho, que está em toda página; ligado uma vez, no topo do módulo.
    expect(ler('src/components/Header.astro')).toMatch(/import '\.\.\/scripts\/disco\.ts'/);
    expect(js.match(/addEventListener\(/g)).toHaveLength(2);
  });

  it('o giro só existe com a marca; sem ela, a troca é curta e só de opacidade', () => {
    // O padrão do root é a troca curta.
    expect(motion).toMatch(/\n  ::view-transition-old\(root\) \{\s*animation: troca-sai var\(--dur-troca\)/);
    expect(motion).toMatch(/\n  ::view-transition-new\(root\) \{\s*animation: troca-entra var\(--dur-troca\)/);
    // Todo uso de disc-* vem atrás de html[data-vt='virar']: só a ida (A para B) gira.
    const usos = declaracoes('src/styles/motion.css').filter((d) => d.prop === 'animation' && /disc-/.test(d.valor));
    expect(usos).toHaveLength(2);
    for (const d of usos) expect(d.pilha.at(-1)).toMatch(/^html\[data-vt='virar'\]::view-transition-(old|new)\(root\)$/);
    expect(motion).toMatch(/html\[data-vt='virar'\]::view-transition-old\(root\) \{\s*animation: disc-out /);
    // A volta (B para A) não tem giro próprio: usa o deslize "anterior".
    expect(motion).not.toMatch(/desvirar|disc-(in|out)-volta/);
  });

  it('troca de faixa: o deslize só existe com a marca de direção', () => {
    const usos = declaracoes('src/styles/motion.css').filter((d) => d.prop === 'animation' && /faixa-/.test(d.valor));
    expect(usos).toHaveLength(4);
    for (const d of usos) expect(d.pilha.at(-1)).toMatch(/^html\[data-vt='(proxima|anterior)'\]::view-transition-(old|new)\(root\)$/);
    expect(ler('src/scripts/disco.ts')).toContain("passo > 0 ? 'proxima' : 'anterior'");
  });

  it('o cabeçalho tem nome próprio na troca e não se anima', () => {
    expect(ler('src/components/Header.astro')).toMatch(/<header transition:name="cabecalho" transition:animate="none"/);
  });
});

describe('MOV-09 · o deslize "Tira da capa" só na parede e na capa da próxima faixa', () => {
  const capa = semComentario(ler('src/styles/capa.css'));

  it('a capa vem dentro da luva, e o rótulo de fora tem classe própria', () => {
    const card = ler('src/components/CaseCard.astro');
    expect(card).toMatch(/<div class="luva"><CapaSingle /);
    expect(card).toMatch(/class="capa-fora__tira" data-tira-da-capa aria-hidden="true"/);
  });

  it('desliza 16 px (1rem) só com mouse, só na parede e na próxima faixa, e só com movimento permitido', () => {
    const desliza = declaracoes('src/styles/capa.css').filter((d) => d.prop === 'transform');
    expect(desliza).toHaveLength(1);
    const d = desliza[0]!;
    expect(d.valor).toBe('translateX(1rem)');
    expect(d.pilha[0]).toBe('@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (min-width: 48rem)');
    // Bloco 2, passo 3: uma declaração só para os dois lugares (a parede e o card da próxima faixa).
    expect(d.pilha[1]).toBe(
      ':is([data-parede-capas] [data-case-card]:is(:hover, :has(:focus-visible)), [data-proxima]:is(:hover, :focus-visible)) .capa',
    );
    // O rótulo só some dentro do mesmo @media: no toque e com "reduzir movimento" ele fica à vista.
    const some = declaracoes('src/styles/capa.css').filter((x) => x.prop === 'opacity' && x.valor === '0');
    expect(some).toHaveLength(1);
    expect(some[0]!.pilha[0]).toBe(d.pilha[0]);
    expect(some[0]!.pilha[1]).toBe('[data-parede-capas] .capa-fora__tira');
  });

  it('a luva é um contorno parado atrás da capa, na parede e na próxima faixa', () => {
    // Bloco 2: a mesma luva serve à capa da próxima faixa ([data-proxima]), agora com a retícula.
    expect(capa).toMatch(/:is\(\[data-parede-capas\], \[data-proxima\]\) \.luva::before \{[^}]*inset: 0;[^}]*border: 2px solid var\(--color-ink\);/);
    expect(ler('src/pages/trabalhos/index.astro')).toMatch(/data-parede-capas/);
    expect(ler('src/pages/index.astro')).not.toMatch(/data-parede-capas/);
  });
});

describe('MIC-03 · o botão principal encolhe ao apertar', () => {
  it('a regra é uma só, com o token micro, dentro de movimento permitido', () => {
    const regras = declaracoes('src/styles/global.css').filter((d) => d.pilha.some((p) => p.includes('[data-botao]')));
    expect(regras.map((d) => `${d.pilha.at(-1)} { ${d.prop}: ${d.valor} }`)).toEqual([
      '[data-botao] { transition: transform var(--dur-micro) var(--ease-saida) }',
      '[data-botao]:active { transform: scale(0.97) }',
    ]);
    for (const d of regras) expect(comMovimento(d), onde(d)).toBe(true);
  });

  it('os botões principais levam a marca; os links da barra de faixas, não', () => {
    const marcados = FONTE.filter((f) => f.endsWith('.astro') && /\bdata-botao\b/.test(ler(f)));
    expect(marcados.sort()).toEqual([
      'src/components/AlbumCover.astro',
      'src/components/Curriculo.astro',
      'src/components/CurriculoResumo.astro',
      'src/components/Header.astro',
      'src/components/encarte/VerDePerto.astro',
      'src/pages/contato/index.astro',
    ]);
    expect(ler('src/components/BarraFaixas.astro')).not.toMatch(/data-botao/);
  });
});

describe('MIC-02 · seleção em tinta com letra rosa', () => {
  it('no papel, tinta com letra rosa; na tinta, o inverso', () => {
    const css = semComentario(ler('src/styles/global.css'));
    expect(css).toMatch(/::selection \{\s*background: var\(--color-ink\);\s*color: var\(--color-paper\);/);
    expect(css).toMatch(/\[data-surface='ink'\] ::selection[\s\S]*?\{\s*background: var\(--color-paper\);\s*color: var\(--color-ink\);/);
  });
});
