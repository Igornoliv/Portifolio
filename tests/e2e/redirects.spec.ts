import { expect, test } from '@playwright/test';

test('/1/ redireciona 301 para a home', async ({ request }) => {
  const res = await request.get('/1/', { maxRedirects: 0 });
  expect(res.status()).toBe(301);
  expect(new URL(res.headers()['location']!, 'http://x').pathname).toBe('/');
});

test('/trampos/ redireciona 301 para /trabalhos/', async ({ request }) => {
  const res = await request.get('/trampos/', { maxRedirects: 0 });
  expect(res.status()).toBe(301);
  expect(new URL(res.headers()['location']!, 'http://x').pathname).toBe('/trabalhos/');
});

test('/jump-odds/ redireciona 301 para /trabalhos/', async ({ request }) => {
  const res = await request.get('/jump-odds/', { maxRedirects: 0 });
  expect(res.status()).toBe(301);
  expect(new URL(res.headers()['location']!, 'http://x').pathname).toBe('/trabalhos/');
});

for (const [de, para] of [['/1', '/'], ['/trampos', '/trabalhos/'], ['/jump-odds', '/trabalhos/']] as const) {
  test(`${de} sem barra também redireciona 301`, async ({ request }) => {
    const res = await request.get(de, { maxRedirects: 0 });
    expect(res.status()).toBe(301);
    expect(new URL(res.headers()['location']!, 'http://x').pathname).toBe(para);
  });
}

test('rota inexistente devolve 404 com o conteúdo do 404.astro', async ({ request }) => {
  const res = await request.get('/qualquer-coisa/');
  expect(res.status()).toBe(404);
  // 404-02: o título novo do 404.astro.
  expect(await res.text()).toContain('Esse take não entrou');
});

test('/sobre sem barra vai para /sobre/', async ({ page }) => {
  const res = await page.goto('/sobre');
  expect(new URL(page.url()).pathname).toBe('/sobre/');
  expect(res!.status()).toBe(200);
});
