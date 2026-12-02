#!/usr/bin/env node
// Muro de títulos da home: gera o que não dá para calcular no navegador sem script.
//   1. src/assets/fonts/archivo-muro.woff2: a Archivo só com os caracteres das frases, no peso 900,
//      com o eixo de largura (62 a 125). O arquivo completo com largura pesa 90 KB.
//   2. src/content/muro.json: para cada linha de frase, a largura da letra (wdth) e o tamanho que
//      faz a linha encher 100cqi.
// Uso: node scripts/gerar-muro.mjs   (precisa do Chromium do Playwright)
// Rode de novo quando mudar `frase` em algum case: tests/unit/muro.test.ts avisa.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { brotliCompressSync, brotliDecompressSync, constants } from 'node:zlib';
import { chromium } from '@playwright/test';

const LARGURAS = [125, 62, 100, 78, 112, 70];
const MARGEM = 99; // a linha enche 99cqi: sobra 1 para a folga da última letra

// ---- as frases, na ordem do disco
const casos = readdirSync('src/content/cases')
  .filter((f) => f.endsWith('.md'))
  .map((f) => readFileSync(`src/content/cases/${f}`, 'utf8').replace(/\r\n/g, '\n'))
  .map((t) => ({
    lado: t.match(/^side: "(.)"/m)[1],
    ordem: Number(t.match(/^order: (\d+)/m)[1]),
    linhas: JSON.parse(t.match(/^frase: (\[.*\])$/m)?.[1] ?? '[]'),
  }))
  .sort((a, b) => a.lado.localeCompare(b.lado) || a.ordem - b.ordem);
const linhas = casos.flatMap((c) => c.linhas);
const texto = [...new Set(linhas.join('') + ' ')].join('');

// ---- WOFF2 → sfnt (só o que a Archivo usa: glyf transformado, hmtx sem transformação)
const TAGS = 'cmap head hhea hmtx maxp name OS/2 post cvt  fpgm glyf loca prep CFF  VORG EBDT EBLC gasp hdmx kern LTSH PCLT VDMX vhea vmtx BASE GDEF GPOS GSUB EBSC JSTF MATH CBDT CBLC COLR CPAL SVG  sbix acnt avar bdat bloc bsln cvar fdsc feat fmtx fvar gvar hsty just lcar mort morx opbd prop trak Zapf Silf Glat Gloc Feat Sill'
  .split(/ (?=\S)/).map((t) => t.padEnd(4));
function abreWoff2(buf) {
  let p = 48;
  const b128 = () => { let v = 0; for (let i = 0; i < 5; i++) { const b = buf[p++]; v = v * 128 + (b & 127); if (!(b & 128)) return v; } throw new Error('base128'); };
  const n = buf.readUInt16BE(12), tam = buf.readUInt32BE(20), tabelas = [];
  for (let i = 0; i < n; i++) {
    const fl = buf[p++], k = fl & 63, versao = fl >> 6;
    let tag; if (k === 63) { tag = buf.toString('latin1', p, p + 4); p += 4; } else tag = TAGS[k];
    const orig = b128(); const gl = tag === 'glyf' || tag === 'loca'; const transformada = gl ? versao !== 3 : versao !== 0;
    tabelas.push({ tag, orig, transformada, len: transformada ? b128() : orig });
  }
  const dados = brotliDecompressSync(buf.subarray(p, p + tam));
  let o = 0; const t = {};
  for (const x of tabelas) { t[x.tag] = { ...x, d: dados.subarray(o, o + x.len) }; o += x.len; }
  if (t.hmtx.transformada) throw new Error('hmtx transformada: não suportada');
  if (t.glyf.transformada) {
    const g = t.glyf.d, ng = g.readUInt16BE(4), tl = [];
    for (let i = 0; i < 7; i++) tl.push(g.readUInt32BE(8 + i * 4));
    let q = 36; const s = tl.map((l) => { const r = g.subarray(q, q + l); q += l; return r; });
    const [nC, nP, fl, gl, cp, bb, ins] = s; const pos = [0, 0, 0, 0, 0, 0, 0];
    const u255 = (b, i) => { const c = b[pos[i]++]; if (c === 253) { const v = b.readUInt16BE(pos[i]); pos[i] += 2; return v; } if (c === 255) return b[pos[i]++] + 253; if (c === 254) return b[pos[i]++] + 506; return c; };
    const bmpLen = ((ng + 31) >> 5) << 2; const bmp = bb.subarray(0, bmpLen); let bp = bmpLen;
    const glifos = [];
    for (let i = 0; i < ng; i++) {
      const c = nC.readInt16BE(i * 2); const temBB = bmp[i >> 3] & (0x80 >> (i & 7));
      if (c === 0) { glifos.push(Buffer.alloc(0)); continue; }
      const cab = Buffer.alloc(10); cab.writeInt16BE(c, 0);
      if (c === -1) {
        const ini = pos[4]; let f, instr = false;
        do { f = cp.readUInt16BE(pos[4]); let sz = 4 + (f & 1 ? 4 : 2); if (f & 8) sz += 2; else if (f & 64) sz += 4; else if (f & 128) sz += 8; if (f & 256) instr = true; pos[4] += sz; } while (f & 32);
        const partes = [cab, cp.subarray(ini, pos[4])]; bb.copy(cab, 2, bp, bp + 8); bp += 8;
        if (instr) { const l = u255(gl, 3); const lb = Buffer.alloc(2); lb.writeUInt16BE(l); partes.push(lb, ins.subarray(pos[6], pos[6] + l)); pos[6] += l; }
        glifos.push(Buffer.concat(partes)); continue;
      }
      const fins = []; let tot = 0; for (let k = 0; k < c; k++) { tot += u255(nP, 1); fins.push(tot - 1); }
      const pts = []; let X = 0, Y = 0, mx = 1e9, my = 1e9, Mx = -1e9, My = -1e9;
      for (let k = 0; k < tot; k++) {
        const b = fl[pos[2]++], on = !(b >> 7), f = b & 127, r = () => gl[pos[3]++]; const sg = (v, bit) => (bit & 1 ? v : -v); let dx, dy;
        if (f < 10) { dx = 0; dy = sg(((f & 14) << 7) + r(), f); }
        else if (f < 20) { dx = sg((((f - 10) & 14) << 7) + r(), f); dy = 0; }
        else if (f < 84) { const b0 = f - 20, b1 = r(); dx = sg(1 + (b0 & 0x30) + (b1 >> 4), f); dy = sg(1 + ((b0 & 0x0c) << 2) + (b1 & 15), f >> 1); }
        else if (f < 120) { const b0 = f - 84, b1 = r(), b2 = r(); dx = sg(1 + (Math.floor(b0 / 12) << 8) + b1, f); dy = sg(1 + (((b0 % 12) >> 2) << 8) + b2, f >> 1); }
        else if (f < 124) { const a = r(), m = r(), z = r(); dx = sg((a << 4) + (m >> 4), f); dy = sg(((m & 15) << 8) + z, f >> 1); }
        else { const a = r(), m = r(), z = r(), w = r(); dx = sg((a << 8) + m, f); dy = sg((z << 8) + w, f >> 1); }
        X += dx; Y += dy; pts.push([dx, dy, on]); mx = Math.min(mx, X); Mx = Math.max(Mx, X); my = Math.min(my, Y); My = Math.max(My, Y);
      }
      const il = u255(gl, 3); const instr = ins.subarray(pos[6], pos[6] + il); pos[6] += il;
      if (temBB) { bb.copy(cab, 2, bp, bp + 8); bp += 8; } else { cab.writeInt16BE(mx, 2); cab.writeInt16BE(my, 4); cab.writeInt16BE(Mx, 6); cab.writeInt16BE(My, 8); }
      const ends = Buffer.alloc(c * 2 + 2); fins.forEach((e, k) => ends.writeUInt16BE(e, k * 2)); ends.writeUInt16BE(il, c * 2);
      const F = Buffer.from(pts.map(([, , on]) => (on ? 1 : 0))); const xs = Buffer.alloc(tot * 2), ys = Buffer.alloc(tot * 2);
      pts.forEach(([dx, dy], k) => { xs.writeInt16BE(dx, k * 2); ys.writeInt16BE(dy, k * 2); });
      glifos.push(Buffer.concat([cab, ends, instr, F, xs, ys]));
    }
    const pad = glifos.map((b) => (b.length % 4 ? Buffer.concat([b, Buffer.alloc(4 - (b.length % 4))]) : b));
    const loca = Buffer.alloc((ng + 1) * 4); let of = 0; pad.forEach((b, i) => { loca.writeUInt32BE(of, i * 4); of += b.length; }); loca.writeUInt32BE(of, ng * 4);
    t.glyf.d = Buffer.concat(pad); t.loca.d = loca; const head = Buffer.from(t.head.d); head.writeInt16BE(1, 50); t.head.d = head;
  }
  return sfnt(Object.entries(t).map(([tag, x]) => [tag, x.d]));
}
function sfnt(tabs) {
  tabs = tabs.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const n = tabs.length, e = Math.floor(Math.log2(n)); const cab = Buffer.alloc(12 + n * 16);
  cab.writeUInt32BE(0x00010000, 0); cab.writeUInt16BE(n, 4); cab.writeUInt16BE(16 << e, 6); cab.writeUInt16BE(e, 8); cab.writeUInt16BE(n * 16 - (16 << e), 10);
  let o = cab.length; const corpo = [];
  tabs.forEach(([tag, d], i) => {
    const pd = Buffer.concat([d, Buffer.alloc((4 - (d.length % 4)) % 4)]); let soma = 0; for (let k = 0; k < pd.length; k += 4) soma = (soma + pd.readUInt32BE(k)) >>> 0;
    cab.write(tag, 12 + i * 16, 'latin1'); cab.writeUInt32BE(soma, 16 + i * 16); cab.writeUInt32BE(o, 20 + i * 16); cab.writeUInt32BE(d.length, 24 + i * 16); o += pd.length; corpo.push(pd);
  });
  return Buffer.concat([cab, ...corpo]);
}
// ---- sfnt → WOFF2, sem transformar tabelas (versão 3 em glyf e loca)
function fechaWoff2(font) {
  const n = font.readUInt16BE(4), dir = [], corpo = [];
  const b128 = (v) => { const r = [v & 127]; while ((v >>= 7)) r.unshift((v & 127) | 128); return r; };
  for (let i = 0; i < n; i++) {
    const tag = font.toString('latin1', 12 + i * 16, 16 + i * 16), o = font.readUInt32BE(20 + i * 16), l = font.readUInt32BE(24 + i * 16);
    const k = TAGS.indexOf(tag), v = tag === 'glyf' || tag === 'loca' ? 3 << 6 : 0;
    dir.push(...(k < 0 ? [63 | v, ...Buffer.from(tag, 'latin1')] : [k | v]), ...b128(l)); corpo.push(font.subarray(o, o + l));
  }
  const bruto = Buffer.concat(corpo);
  const comp = brotliCompressSync(bruto, { params: { [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_FONT, [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_LGWIN]: 22 } });
  const cab = Buffer.alloc(48); cab.write('wOF2', 0); cab.writeUInt32BE(0x00010000, 4);
  let total = 48 + dir.length + comp.length; const pad = (4 - (total % 4)) % 4; total += pad;
  cab.writeUInt32BE(total, 8); cab.writeUInt16BE(n, 12); cab.writeUInt32BE(font.length, 16); cab.writeUInt32BE(comp.length, 20); cab.writeUInt16BE(1, 24);
  return Buffer.concat([cab, Buffer.from(dir), comp, Buffer.alloc(pad)]);
}
// ---- recorte: só os glifos do texto, peso preso em 900
async function recorta(ttf) {
  const pasta = readdirSync('node_modules/.pnpm').find((d) => d.startsWith('harfbuzzjs@'));
  const wasm = readFileSync(`node_modules/.pnpm/${pasta}/node_modules/harfbuzzjs/hb-subset.wasm`);
  const { instance: { exports: hb } } = await WebAssembly.instantiate(wasm); const heap = () => new Uint8Array(hb.memory.buffer);
  const ptr = hb.malloc(ttf.length); heap().set(ttf, ptr);
  const blob = hb.hb_blob_create(ptr, ttf.length, 2, 0, 0); const face = hb.hb_face_create(blob, 0);
  const input = hb.hb_subset_input_create_or_fail(); const uni = hb.hb_subset_input_unicode_set(input);
  for (const c of texto) hb.hb_set_add(uni, c.codePointAt(0));
  const tag = (s) => [...s].reduce((v, c) => (v << 8) | c.charCodeAt(0), 0);
  if (!hb.hb_subset_input_pin_axis_location(input, face, tag('wght'), 900)) throw new Error('eixo wght');
  const sub = hb.hb_subset_or_fail(face, input); if (!sub) throw new Error('recorte falhou');
  const res = hb.hb_face_reference_blob(sub); const of = hb.hb_blob_get_data(res, 0), l = hb.hb_blob_get_length(res);
  return Buffer.from(heap().slice(of, of + l));
}

const original = readFileSync('node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2');
const woff2 = fechaWoff2(await recorta(abreWoff2(original)));
mkdirSync('src/assets/fonts', { recursive: true });
writeFileSync('src/assets/fonts/archivo-muro.woff2', woff2);

// ---- medida, e prova de que o recorte desenha igual ao original
const browser = await chromium.launch(); const page = await browser.newPage();
await page.setContent(`<style>@font-face{font-family:R;src:url(data:font/woff2;base64,${woff2.toString('base64')}) format('woff2');font-weight:900;font-stretch:62% 125%}
@font-face{font-family:O;src:url(data:font/woff2;base64,${original.toString('base64')}) format('woff2');font-weight:100 900;font-stretch:62% 125%}
span{font-weight:900;font-size:100px;white-space:nowrap;letter-spacing:-.015em;position:absolute}</style><span></span>`);
const carregou = await page.evaluate(async () => (await Promise.all(['R', 'O'].map((f) => document.fonts.load(`900 100px ${f}`)))).map((x) => x.length));
if (carregou.some((n) => n !== 1)) throw new Error(`fonte não carregou: ${carregou}`);
const mede = (t, st, f) => page.evaluate(([t, st, f]) => { const e = document.querySelector('span'); e.style.fontFamily = f; e.style.fontStretch = `${st}%`; e.textContent = t; return e.getBoundingClientRect().width; }, [t, st, f]);
const muro = {};
for (const [i, l] of linhas.entries()) {
  const largura = LARGURAS[i % LARGURAS.length]; const r = await mede(l, largura, 'R'), o = await mede(l, largura, 'O');
  if (Math.abs(r - o) > 0.5) throw new Error(`"${l}": recorte ${r} px, original ${o} px`);
  muro[l] = { largura, tamanho: Number(((MARGEM * 100) / r).toFixed(3)) };
}
await browser.close();
writeFileSync('src/content/muro.json', `${JSON.stringify(muro, null, 2)}\n`);
console.log(`archivo-muro.woff2: ${woff2.length} B (${texto.length} caracteres) · ${linhas.length} linhas medidas`);
