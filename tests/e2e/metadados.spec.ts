import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import sharp from 'sharp';
import { TAGS_DE_VIDEO_OK, problemasImagem } from './metadados';

// Regra do projeto: imagem e vídeo servidos sem EXIF, GPS, XMP, IPTC nem C2PA. Vale para tudo o que
// o build publica (dist/, o que o `wrangler dev` serve): as variantes das peças dos cases em _astro,
// os cartões de compartilhamento em og/, os ícones e os vídeos de media/. Lê a estrutura de cada
// arquivo (tests/e2e/metadados.ts), não procura texto nos bytes.
const DIST = 'dist';
const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

test.skip(!!process.env.BASE_URL || !existsSync(DIST), 'lê o dist/ local (sem BASE_URL)');

test('nenhuma imagem do dist traz EXIF, XMP, IPTC ou C2PA', async () => {
  const imagens = walk(DIST).filter((f) => /\.(webp|avif|png|jpe?g)$/i.test(f));
  // As peças dos 9 cases, a foto do Sobre, os cartões og e os ícones.
  expect(imagens.length).toBeGreaterThan(500);
  expect(imagens.some((f) => f.includes(join(DIST, 'og')))).toBe(true);
  const erros: string[] = [];
  for (const f of imagens) {
    const b = readFileSync(f);
    const nome = relative(DIST, f);
    for (const p of problemasImagem(b)) erros.push(`${nome}: ${p}`);
    const m = await sharp(b).metadata();
    if (m.exif) erros.push(`${nome}: exif (sharp)`);
    if (m.xmp) erros.push(`${nome}: xmp (sharp)`);
    if (m.iptc) erros.push(`${nome}: iptc (sharp)`);
  }
  expect(erros).toEqual([]);
});

test('os vídeos de media/ só trazem as tags técnicas do ffmpeg', () => {
  const videos = walk(DIST).filter((f) => /\.(mp4|webm)$/i.test(f));
  expect(videos.length).toBeGreaterThan(0);
  let ffprobe = true;
  try {
    execFileSync('ffprobe', ['-version'], { stdio: 'ignore' });
  } catch {
    ffprobe = false;
  }
  // No CI o ffmpeg é instalado (ci.yml): sem ele, o teste falha em vez de sumir.
  test.skip(!ffprobe && !process.env.CI, 'ffprobe não está no PATH');
  expect(ffprobe, 'ffprobe no PATH').toBe(true);
  const erros: string[] = [];
  for (const f of videos) {
    const json = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format_tags:stream_tags', '-of', 'json', f], {
      encoding: 'utf8',
    });
    const r = JSON.parse(json) as { format?: { tags?: Record<string, string> }; streams?: { tags?: Record<string, string> }[] };
    const tags = [r.format?.tags ?? {}, ...(r.streams ?? []).map((s) => s.tags ?? {})].flatMap((t) => Object.keys(t));
    for (const t of tags) if (!TAGS_DE_VIDEO_OK.includes(t.toLowerCase())) erros.push(`${relative(DIST, f)}: tag ${t}`);
  }
  expect(erros).toEqual([]);
});

test('controle: os leitores acham os metadados que o sharp grava', async () => {
  const base = sharp({ create: { width: 64, height: 64, channels: 3, background: '#c33' } });
  const exif = { IFD0: { Copyright: 'teste' } };
  const webp = await base.clone().webp().withExif(exif).toBuffer();
  const avif = await base.clone().avif().withExif(exif).toBuffer();
  const png = await base.clone().png().withExif(exif).toBuffer();
  const jpeg = await base.clone().jpeg().withExif(exif).toBuffer();
  expect(problemasImagem(webp)).toContain('bloco "EXIF"');
  expect(problemasImagem(avif)).toContain('item "Exif"');
  expect(problemasImagem(png)).toContain('bloco "eXIf"');
  expect(problemasImagem(jpeg)).toContain('APP1');
  // E os limpos passam.
  for (const b of [await base.clone().webp().toBuffer(), await base.clone().avif().toBuffer(), await base.clone().png().toBuffer(), await base.clone().jpeg().toBuffer()]) {
    expect(problemasImagem(b)).toEqual([]);
  }
});
