import { expect, test } from '@playwright/test';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Vídeos de /media/ respondem a pedidos de trecho (206), como o Safari exige para tocar vídeo.
 * Os arquivos estáticos dos Workers não fazem isso sozinhos; quem faz é worker/index.ts.
 */
const videos = readdirSync('public/media', { recursive: true, encoding: 'utf8' })
  .filter((f) => /\.(mp4|webm)$/.test(f))
  .map((f) => ({ url: '/media/' + f.replace(/\\/g, '/'), tamanho: statSync(join('public/media', f)).size }));

test('há vídeos para conferir', () => expect(videos.length).toBeGreaterThan(0));

for (const v of videos) {
  test(`${v.url}: trecho pedido volta 206, com Content-Range e os cabeçalhos de segurança`, async ({ request }) => {
    const r = await request.get(v.url, { headers: { Range: 'bytes=0-1' } });
    expect(r.status()).toBe(206);
    expect(r.headers()['content-range']).toBe(`bytes 0-1/${v.tamanho}`);
    expect((await r.body()).length).toBe(2);
    expect(r.headers()['accept-ranges']).toBe('bytes');
    expect(r.headers()['content-type']).toMatch(/^video\//);
    expect(r.headers()['content-security-policy']).toContain("media-src 'self'");
    expect(r.headers()['strict-transport-security']).toBeTruthy();
    expect(r.headers()['x-content-type-options']).toBe('nosniff');
  });
}

test('trecho do meio, sem fim e fora do arquivo; sem Range vem o arquivo inteiro', async ({ request }) => {
  const v = videos[0]!;
  const meio = await request.get(v.url, { headers: { Range: 'bytes=100-199' } });
  expect(meio.status()).toBe(206);
  expect((await meio.body()).length).toBe(100);
  const resto = await request.get(v.url, { headers: { Range: `bytes=${v.tamanho - 10}-` } });
  expect(resto.status()).toBe(206);
  expect(resto.headers()['content-range']).toBe(`bytes ${v.tamanho - 10}-${v.tamanho - 1}/${v.tamanho}`);
  const fora = await request.get(v.url, { headers: { Range: `bytes=${v.tamanho}-` } });
  expect(fora.status()).toBe(416);
  expect(fora.headers()['content-range']).toBe(`bytes */${v.tamanho}`);
  const inteiro = await request.get(v.url);
  expect(inteiro.status()).toBe(200);
  expect((await inteiro.body()).length).toBe(v.tamanho);
  expect(inteiro.headers()['accept-ranges']).toBe('bytes');
});

test('HEAD com Range ignora o trecho: 200 e o tamanho do arquivo inteiro', async ({ request }) => {
  const v = videos[0]!;
  const r = await request.head(v.url, { headers: { Range: 'bytes=0-1' } });
  expect(r.status()).toBe(200);
  expect(r.headers()['content-length']).toBe(String(v.tamanho));
  expect(r.headers()['content-range']).toBeUndefined();
});

test('endereço inexistente fora de /media/ pedido sem navegação: 404 com os cabeçalhos de segurança', async ({ request }) => {
  const r = await request.get('/wp-login.php');
  expect(r.status()).toBe(404);
  expect(r.headers()['content-security-policy']).toContain("default-src 'self'");
  expect(r.headers()['accept-ranges']).toBeUndefined();
});

test('arquivo que não existe em /media/ continua 404', async ({ request }) => {
  expect((await request.get('/media/nao-existe.mp4')).status()).toBe(404);
});
