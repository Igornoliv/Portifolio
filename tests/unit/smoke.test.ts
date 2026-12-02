import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('build smoke', () => {
  it('dist/index.html declara lang pt-BR', () => {
    const html = readFileSync(resolve('dist/index.html'), 'utf8');
    expect(html).toContain('<html lang="pt-BR">');
  });
});
