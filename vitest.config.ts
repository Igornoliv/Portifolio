/// <reference types="vitest/config" />
import { getViteConfig } from 'astro/config';

// Os testes unitários enxergam o rascunho fictício de tests/fixtures/cases (ver src/content.config.ts).
// Definido antes de getViteConfig para valer no `astro sync` do globalSetup e no astro:content.
process.env.PORTFOLIO_FIXTURES = '1';

// getViteConfig permite usar `astro:content` (getCollection) nos testes.
export default getViteConfig({
  test: {
    // A primeira leitura das coleções, sem cache, passa de 5 s em máquina ocupada (e no CI).
    testTimeout: 30_000,
    include: ['tests/unit/**/*.test.ts'],
    globalSetup: ['tests/setup/content-store.ts'],
  },
});
