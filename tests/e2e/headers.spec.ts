import { expect, test } from '@playwright/test';

const csp =
  "default-src 'self'; script-src 'self' https://static.cloudflareinsights.com https://cloud.umami.is; connect-src 'self' https://cloudflareinsights.com https://api-gateway.umami.dev https://cloud.umami.is; img-src 'self' data:; media-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'none'; object-src 'none'; upgrade-insecure-requests";

test('página HTML traz os cabeçalhos de segurança exatos', async ({ request }) => {
  const res = await request.get('/');
  expect(res.status()).toBe(200);
  const h = res.headers();
  expect(h['strict-transport-security']).toBe('max-age=63072000; includeSubDomains; preload');
  // O build acrescenta ao script-src os hashes sha256 dos scripts inline das ilhas do Astro; o resto é exato.
  expect(h['content-security-policy']!.replace(/ 'sha256-[A-Za-z0-9+/=]+'/g, '')).toBe(csp);
  expect(h['x-content-type-options']).toBe('nosniff');
  expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
  expect(h['permissions-policy']).toBe('camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  expect(h['cross-origin-opener-policy']).toBe('same-origin');
  expect(h['x-frame-options']).toBe('DENY');
});

test('exatamente um Strict-Transport-Security e nenhum Set-Cookie', async ({ request }) => {
  const res = await request.get('/');
  const raw = res.headersArray();
  expect(raw.filter((x) => x.name.toLowerCase() === 'strict-transport-security')).toHaveLength(1);
  expect(raw.filter((x) => x.name.toLowerCase() === 'set-cookie')).toHaveLength(0);
});

test('assets /_astro/ têm cache imutável de um ano', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="stylesheet"][href^="/_astro/"]').first().getAttribute('href');
  expect(href).toBeTruthy();
  const res = await request.get(href!);
  expect(res.headers()['cache-control']).toBe('public, max-age=31536000, immutable');
});

// A CSP e os outros cabeçalhos de documento só valem para páginas. Num script, numa fonte ou numa
// imagem de /_astro/ eles eram ~700 B a mais por arquivo, contados no orçamento de JS do Lighthouse
// (o /transplanet/ passou do teto por 2 bytes no CI do Bloco 2). O nosniff e o HSTS continuam.
test('assets /_astro/ não repetem os cabeçalhos que só valem para páginas', async ({ page, request }) => {
  await page.goto('/transplanet/');
  const src = await page.locator('script[src^="/_astro/"]').first().getAttribute('src');
  expect(src).toBeTruthy();
  const h = (await request.get(src!)).headers();
  expect(h['content-security-policy']).toBeUndefined();
  expect(h['permissions-policy']).toBeUndefined();
  expect(h['cross-origin-opener-policy']).toBeUndefined();
  expect(h['x-frame-options']).toBeUndefined();
  expect(h['x-content-type-options']).toBe('nosniff');
  expect(h['strict-transport-security']).toBe('max-age=63072000; includeSubDomains; preload');
  expect(h['cache-control']).toBe('public, max-age=31536000, immutable');
});

test('a CSP não bloqueia nenhum recurso nas páginas principais', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (m) => {
    if (/Refused to|Content Security Policy/i.test(m.text())) violations.push(m.text());
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      console.error(`Refused to (securitypolicyviolation) ${e.violatedDirective} ${e.blockedURI}`);
    });
  });
  for (const route of ['/', '/trabalhos/', '/sobre/', '/contato/', '/transplanet/']) {
    await page.goto(route);
    await page.waitForLoadState('networkidle');
  }
  expect(violations).toEqual([]);
});

test('security.txt publicado com contato e Canonical', async ({ request }) => {
  const res = await request.get('/.well-known/security.txt');
  expect(res.status()).toBe(200);
  const body = await res.text();
  expect(body).toContain('Contact: mailto:oliveiraigor54@gmail.com');
  expect(body).toContain('Canonical: https://igornoliv.com/.well-known/security.txt');
  expect(body).toMatch(/^Expires: \d{4}-\d{2}-\d{2}T/m);
  expect(body).toContain('Preferred-Languages: pt, en');
});
