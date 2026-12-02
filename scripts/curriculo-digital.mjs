// Impressão digital do que sai no PDF do currículo: os fatos, o desenho, a foto e os campos de
// site.ts que a janela imprime. Usada por scripts/gerar-curriculo.mjs e tests/unit/curriculo.test.ts.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export const FONTES = ['src/content/curriculo.ts', 'src/components/Curriculo.astro', 'src/styles/curriculo.css'];
export const FOTO = 'src/assets/sobre/igor-jardim.webp';
export const SITE = 'src/content/site.ts';
const CAMPOS = /^\s+(name|role|url|email|linkedin|whatsapp|fotoAlt|chamarWhatsapp|novaAba|curriculo|perfil|experiencia|marcas|competencias|idiomas|contato|reconhecimentos|formacao): .*$/gm;

export const lerFonte = (f) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n');

export function digitalDoCurriculo() {
  const h = createHash('sha256');
  for (const f of FONTES) h.update(lerFonte(f) + '\0');
  h.update((lerFonte(SITE).match(CAMPOS) ?? []).join('\n') + '\0');
  h.update(readFileSync(FOTO));
  return h.digest('hex');
}
