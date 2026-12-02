import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Rede de segurança (o React saiu na onda 2 e hoje nenhum script do site sai inline): a CSP não
// aceita 'unsafe-inline' em script-src; se algum <script> inline aparecer, o hash sha256 dele
// (exceto JSON-LD, que é dado e não executa) entra no script-src do dist/_headers.
// public/_headers continua com os valores-base; só a cópia em dist ganha os hashes.
function cspInlineHashes() {
  const walk = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith('.html') ? [join(dir, e.name)] : [],
    );
  return {
    name: 'csp-inline-hashes',
    hooks: {
      'astro:build:done': ({ dir }) => {
        const root = fileURLToPath(dir);
        const headersPath = join(root, '_headers');
        if (!existsSync(headersPath)) return;
        const hashes = new Set();
        for (const file of walk(root)) {
          const html = readFileSync(file, 'utf8');
          for (const m of html.matchAll(/<script(?![^>]*\ssrc=)([^>]*)>([\s\S]*?)<\/script>/g)) {
            if (/type="application\/ld\+json"/.test(m[1])) continue;
            hashes.add(`'sha256-${createHash('sha256').update(m[2]).digest('base64')}'`);
          }
        }
        if (!hashes.size) return;
        const headers = readFileSync(headersPath, 'utf8');
        writeFileSync(headersPath, headers.replace("script-src 'self'", `script-src 'self' ${[...hashes].sort().join(' ')}`));
      },
    },
  };
}

// Mídia da fixture de teste (tests/fixtures/media/, ex.: o vídeo da faixa-de-teste): entra em
// <dist>/media/ só no build de teste (PORTFOLIO_FIXTURES=1). Ela não mora em public/ porque iria para
// o dist de produção, e o guarda dos rascunhos (tests/setup/draft-guard.ts) barra isso.
function fixtureMedia() {
  return {
    name: 'fixture-media',
    hooks: {
      'astro:build:done': ({ dir }) => {
        if (process.env.PORTFOLIO_FIXTURES !== '1' || !existsSync('tests/fixtures/media')) return;
        cpSync('tests/fixtures/media', join(fileURLToPath(dir), 'media'), { recursive: true });
      },
    },
  };
}

// O Astro copia para dist/_astro a imagem original de cada peça das coleções (em resolução cheia),
// mesmo quando nenhuma página usa o arquivo: só as variantes do <Picture> e a versão grande do Ver de
// perto são referenciadas. Depois do build, sai de dist/_astro toda imagem cujo nome não aparece em
// nenhum HTML, CSS, JS, XML, TXT, JSON ou _headers do dist: peso a menos no deploy e as fontes
// inteiras das peças fora do ar.
function podaImagensOrfas() {
  const walk = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
  return {
    name: 'poda-imagens-orfas',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        // No build de teste (PORTFOLIO_FIXTURES=1), a imagem do rascunho fictício precisa ficar no
        // dist: é o controle positivo do guarda dos rascunhos (tests/e2e/drafts.spec.ts).
        if (process.env.PORTFOLIO_FIXTURES === '1') return;
        const root = fileURLToPath(dir);
        const assets = join(root, '_astro');
        if (!existsSync(assets)) return;
        const textos = walk(root)
          .filter((f) => /\.(html|css|js|mjs|xml|txt|json|webmanifest)$/.test(f) || /^_(headers|redirects)$/.test(basename(f)))
          .map((f) => readFileSync(f, 'utf8'))
          .join('\n');
        let n = 0;
        let bytes = 0;
        for (const f of walk(assets)) {
          if (!/\.(webp|avif|png|jpe?g|gif)$/i.test(f) || textos.includes(basename(f))) continue;
          bytes += statSync(f).size;
          rmSync(f);
          n++;
        }
        if (n) logger.info(`${n} imagens sem referência saíram de _astro (${(bytes / 1e6).toFixed(1)} MB)`);
      },
    },
  };
}

// https://astro.build/config
export default defineConfig({
  site: 'https://igornoliv.com',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [
    cspInlineHashes(),
    fixtureMedia(),
    sitemap(),
    // Por último: lê o dist inteiro, já com o sitemap e os _headers prontos.
    podaImagensOrfas(),
  ],
  // assetsInlineLimit 0: scripts do site saem em arquivos /_astro/*.js, nunca inline (CSP sem 'unsafe-inline').
  vite: { plugins: [tailwindcss()], build: { assetsInlineLimit: 0 } },
});
