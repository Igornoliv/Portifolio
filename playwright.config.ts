import { defineConfig } from '@playwright/test';

// Contra `wrangler dev` (assets de ./dist). BASE_URL permite apontar para outro ambiente.
const baseURL = process.env.BASE_URL ?? 'http://localhost:8787';

// Segundo build, só para testes (dist-analytics): IDs de teste (PUBLIC_*) fazem os scripts de
// analytics renderizarem, e PORTFOLIO_FIXTURES=1 inclui o rascunho fictício de tests/fixtures/cases
// para provar que rascunhos não aparecem. O build normal (dist) não tem analytics nem fixture.
// Com BASE_URL, ambos os projetos rodam contra o ambiente informado (que já deve ter os IDs reais).
const analyticsURL = process.env.BASE_URL ?? 'http://localhost:8788';

export default defineConfig({
  testDir: 'tests/e2e',
  projects: [
    { name: 'site', testIgnore: /(analytics|drafts|case-galeria)\.spec/, use: { baseURL } },
    // case-galeria: a página de case com muitas peças, contra as fixtures (só existem neste build,
    // por isso fica fora quando BASE_URL aponta para um site publicado).
    { name: 'analytics', testMatch: process.env.BASE_URL ? /(analytics|no-js|drafts)\.spec/ : /(analytics|no-js|drafts|case-galeria)\.spec/, use: { baseURL: analyticsURL } },
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : [
        {
          command: 'pnpm build && pnpm exec wrangler dev --port 8787',
          url: baseURL,
          reuseExistingServer: true,
          timeout: 180_000,
        },
        {
          command:
            'pnpm exec astro build --outDir dist-analytics && pnpm exec wrangler dev --config tests/setup/wrangler.analytics.jsonc --port 8788',
          url: analyticsURL,
          reuseExistingServer: true,
          timeout: 180_000,
          env: {
            PUBLIC_CF_BEACON_TOKEN: 'test-cf-token',
            PUBLIC_UMAMI_WEBSITE_ID: 'test-umami-id',
            PORTFOLIO_FIXTURES: '1',
          },
        },
      ],
});
