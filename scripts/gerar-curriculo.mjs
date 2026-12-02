#!/usr/bin/env node
// Currículo em PDF: abre a janela do Sobre (dist/) e imprime em A4, com texto real e marcado.
// Depois acrescenta ao PDF título, autor, assunto, palavras-chave e a impressão digital do conteúdo
// (FonteSHA256), que tests/unit/curriculo.test.ts confere para o PDF não ficar para trás.
// Uso: pnpm build && node scripts/gerar-curriculo.mjs   (precisa do Chromium do Playwright)
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { chromium } from '@playwright/test';
import { digitalDoCurriculo, FONTES, FOTO, lerFonte, SITE } from './curriculo-digital.mjs';

const DESTINO = 'public/igor-oliveira-redator-curriculo.pdf';
const digital = digitalDoCurriculo();

if (!existsSync('dist/sobre/index.html')) {
  console.error('Sem dist/sobre/. Rode o build antes.');
  process.exit(1);
}
// O PDF sai do dist: se alguma fonte mudou depois do build, imprimiria o texto velho.
const doBuild = statSync('dist/sobre/index.html').mtimeMs;
const novas = [...FONTES, FOTO, SITE].filter((f) => statSync(f).mtimeMs > doBuild);
if (novas.length) {
  console.error(`Build mais velho que ${novas.join(', ')}. Rode pnpm build antes.`);
  process.exit(1);
}
const raiz = resolve('dist');
const TIPOS = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.avif': 'image/avif', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const servidor = createServer((req, res) => {
  let f = join(raiz, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!f.startsWith(raiz + sep) || !existsSync(f)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': TIPOS[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f));
});
await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));

const navegador = await chromium.launch();
let pdf;
let meta;
try {
  const pagina = await navegador.newPage({ viewport: { width: 1100, height: 1400 }, reducedMotion: 'reduce' });
  await pagina.goto(`http://127.0.0.1:${servidor.address().port}/sobre/`);
  await pagina.locator('[data-curriculo-abrir]').click();
  await pagina.locator('dialog[data-curriculo][open]').waitFor();
  await pagina.locator('.cv__foto').evaluate((img) => img.decode());
  await pagina.evaluate(() => document.fonts.ready);
  // O endereço do PDF é o site, não o servidor local: os links internos viram absolutos.
  meta = await pagina.evaluate(() => {
    for (const a of document.querySelectorAll('.cv a[href^="/"]')) a.setAttribute('href', 'https://igornoliv.com' + a.getAttribute('href'));
    return { competencias: [...document.querySelectorAll('.cv__etiquetas li')].map((li) => li.textContent.trim()) };
  });
  const fonte = lerFonte(FONTES[0]);
  const campo = (nome) => fonte.match(new RegExp(`${nome}: '([^']+)'`))[1];
  meta.titulo = campo('titulo');
  meta.assunto = campo('assunto');
  await pagina.evaluate((t) => { document.title = t; }, meta.titulo);
  pdf = await pagina.pdf({ format: 'A4', printBackground: true, tagged: true, outline: true });
} finally {
  await navegador.close();
  servidor.close();
}

// ---- metadados, por atualização incremental do PDF (um objeto Info novo no fim do arquivo)
const texto = pdf.toString('latin1');
const trailer = texto.slice(texto.lastIndexOf('trailer'));
const raizPdf = trailer.match(/\/Root (\d+ \d+ R)/)?.[1];
const tamanho = Number(trailer.match(/\/Size (\d+)/)?.[1]);
const anterior = Number(trailer.match(/startxref\s+(\d+)/)?.[1]);
if (!raizPdf || !tamanho || !anterior) throw new Error('PDF com formato inesperado: sem trailer clássico');
const u16 = (s) => `<FEFF${[...Buffer.from(s, 'utf16le').swap16()].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()}>`;
const agora = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
const info = `<< /Title ${u16(meta.titulo)} /Author ${u16('Igor Oliveira')} /Subject ${u16(meta.assunto)} /Keywords ${u16(['redator', 'redator publicitário', ...meta.competencias].join(', '))} /Creator ${u16('igornoliv.com')} /CreationDate (D:${agora}Z) /FonteSHA256 (${digital}) >>`;
let fim = texto.endsWith('\n') ? '' : '\n';
const inicioObj = pdf.length + fim.length;
fim += `${tamanho} 0 obj\n${info}\nendobj\n`;
const inicioXref = pdf.length + fim.length;
fim += `xref\n${tamanho} 1\n${String(inicioObj).padStart(10, '0')} 00000 n \ntrailer\n<< /Size ${tamanho + 1} /Root ${raizPdf} /Info ${tamanho} 0 R /Prev ${anterior} >>\nstartxref\n${inicioXref}\n%%EOF\n`;
const final = Buffer.concat([pdf, Buffer.from(fim, 'latin1')]);
writeFileSync(DESTINO, final);
console.log(`${DESTINO}: ${final.length} B, ${(texto.match(/\/Type \/Page\b/g) ?? []).length} página(s)`);
