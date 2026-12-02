#!/usr/bin/env node
// Mede o dist para o registro das ondas (docs/registro-ondas.md, BASE-03).
// Uso: pnpm build && node scripts/medir-dist.mjs [pasta do dist]
// Saída: JS e CSS em gzip (bytes), fontes pré-carregadas pela home e fontes no dist.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { gzipSync } from 'node:zlib';

const dist = process.argv[2] ?? 'dist';
if (!existsSync(dist)) {
  console.error(`Sem ${dist}/. Rode o build antes.`);
  process.exit(1);
}
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const gz = (f) => gzipSync(readFileSync(f)).length;
const arquivos = walk(dist);
const linha = (f) => `  ${String(gz(f)).padStart(7)} gzip  ${String(statSync(f).size).padStart(7)} cru  ${basename(f)}`;

const js = arquivos.filter((f) => f.endsWith('.js'));
const css = arquivos.filter((f) => f.endsWith('.css'));
const fontes = arquivos.filter((f) => /\.woff2?$/.test(f));
const soma = (lista, fn) => lista.reduce((n, f) => n + fn(f), 0);

console.log(`JS: ${js.length} arquivos, ${soma(js, gz)} B gzip`);
for (const f of js) console.log(linha(f));
console.log(`CSS: ${css.length} arquivos, ${soma(css, gz)} B gzip`);
for (const f of css) console.log(linha(f));

const home = readFileSync(join(dist, 'index.html'), 'utf8');
const pre = [...home.matchAll(/<link[^>]+rel="preload"[^>]+as="font"[^>]*>/g)]
  .map((m) => m[0].match(/href="([^"]+)"/)?.[1])
  .filter(Boolean);
const tamanhoPre = pre.map((href) => statSync(join(dist, href)).size);
console.log(`Fontes pré-carregadas na home: ${pre.length} arquivo(s), ${tamanhoPre.reduce((a, b) => a + b, 0)} B`);
pre.forEach((href, i) => console.log(`  ${String(tamanhoPre[i]).padStart(7)} B  ${basename(href)}`));
console.log(`Fontes no dist: ${fontes.length} arquivos, ${soma(fontes, (f) => statSync(f).size)} B`);
console.log(`React no dist: ${js.some((f) => /react|jsx-runtime/i.test(readFileSync(f, 'utf8').slice(0, 4000)) || /client\.[\w-]+\.js$/.test(f)) ? 'sim' : 'não'}`);
