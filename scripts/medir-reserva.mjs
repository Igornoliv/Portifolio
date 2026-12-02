#!/usr/bin/env node
// Mede a fonte de reserva da Archivo (TC-01): quanto ajustar a Arial do sistema para ela ocupar a
// mesma largura e a mesma altura de linha da Archivo, em três pesos. Os números vão para os
// @font-face 'Archivo reserva' de src/styles/global.css.
// Uso: node scripts/medir-reserva.mjs   (precisa do Chromium do Playwright)
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const woff2 = readFileSync('node_modules/@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2').toString('base64');
const TEXTO =
  'Todo gênio já foi o Igor de alguém. Redator em São Paulo, sempre a fim de um bom briefing. ' +
  'A ideia começa numa frase e termina na rua: campanha, roteiro, título e legenda, tudo escrito, cortado e defendido.';
const PARES = [
  { peso: 400, reserva: 'Arial', pesoReserva: 400, caixa: false },
  { peso: 700, reserva: 'Arial', pesoReserva: 700, caixa: true },
  { peso: 900, reserva: 'Arial Black', pesoReserva: 400, caixa: true },
];

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(`<style>@font-face{font-family:A;src:url(data:font/woff2;base64,${woff2}) format('woff2');font-weight:100 900}</style><canvas></canvas>`);
await page.evaluate(() => Promise.all([400, 700, 900].map((w) => document.fonts.load(`${w} 100px A`))));
const medidas = await page.evaluate(
  ({ TEXTO, PARES }) => {
    const ctx = document.querySelector('canvas').getContext('2d');
    return PARES.map((p) => {
      const t = p.caixa ? TEXTO.toUpperCase() : TEXTO;
      ctx.font = `${p.peso} 1000px A`;
      const a = ctx.measureText(t);
      ctx.font = `${p.pesoReserva} 1000px "${p.reserva}"`;
      const r = ctx.measureText(t);
      return { ...p, larguraArchivo: a.width, larguraReserva: r.width, sobe: a.fontBoundingBoxAscent / 1000, desce: a.fontBoundingBoxDescent / 1000 };
    });
  },
  { TEXTO, PARES },
);
await browser.close();
for (const m of medidas) {
  const ajuste = m.larguraArchivo / m.larguraReserva;
  const pct = (n) => `${(n * 100).toFixed(1)}%`;
  console.log(
    `Archivo ${m.peso} x ${m.reserva}${m.pesoReserva === 700 ? ' Bold' : ''}: size-adjust ${pct(ajuste)}; ascent-override ${pct(m.sobe / ajuste)}; descent-override ${pct(m.desce / ajuste)}`,
  );
}
