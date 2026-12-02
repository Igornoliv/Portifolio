import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { draftLeaks, draftSet, walk } from '../setup/draft-guard';

const drafts = draftSet();
const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);

describe('rascunhos fora do repositório', () => {
  it('nenhum case commitado em src/content/cases é rascunho', () => {
    const committed = tracked.filter((p) => /^src\/content\/cases\/[^/]+\.md$/.test(p));
    expect(committed.length).toBeGreaterThan(0);
    for (const p of committed) expect(readFileSync(p, 'utf8'), p).toMatch(/^draft:\s*false\s*$/m);
  });

  it('git ls-files não tem nenhum caminho com slug de rascunho', () => {
    // A fixture de teste é a única exceção permitida (tests/fixtures/).
    const real = drafts.slugs.filter((s) => s !== 'rascunho-de-teste');
    if (drafts.privateStore) expect(real.length).toBeGreaterThan(0);
    const offenders = tracked.filter((p) =>
      real.some((slug) => p.split('/').some((part) => part === slug || part.startsWith(`${slug}.`))),
    );
    expect(offenders).toEqual([]);
  });

  it('nada de public/media/ de rascunho no índice do git', () => {
    const media = tracked.filter((p) => p.startsWith('public/media/'));
    expect(media.filter((p) => drafts.slugs.some((s) => p.startsWith(`public/media/${s}/`)))).toEqual([]);
  });
});

describe('dist/ sem rascunhos (rode pnpm build antes)', () => {
  const dist = resolve('dist');

  it('dist/ existe', () => {
    expect(existsSync(dist), 'rode `pnpm build` antes de `pnpm test`').toBe(true);
  });

  it('nenhum arquivo do build vem de um rascunho ou da fixture', () => {
    expect(walk(dist).length).toBeGreaterThan(0);
    expect(draftLeaks(dist, drafts)).toEqual([]);
  });

  it('o guarda enxerga a mídia da fixture (controle positivo)', () => {
    expect(drafts.assets.some((a) => a.includes('rascunho-de-teste-capa'))).toBe(true);
  });
});
