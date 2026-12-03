import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Slugs dos cases publicados (draft: false), lidos direto do frontmatter. */
export function publishedSlugs(): string[] {
  const dir = join(process.cwd(), 'src/content/cases');
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => ({ slug: f.replace(/\.md$/, ''), text: readFileSync(join(dir, f), 'utf8') }))
    .filter(({ text }) => /^draft:\s*false\s*$/m.test(text))
    .map(({ slug }) => slug);
}

export const SECTION_ROUTES = ['/trabalhos/', '/sobre/', '/contato/'];

export function allRoutes(): string[] {
  return ['/', ...SECTION_ROUTES, ...publishedSlugs().map((s) => `/${s}/`)];
}

export interface CaseMeta {
  slug: string;
  /** O nome público da faixa (BASE-05): o campo nome e, sem ele, o title. */
  nome: string;
  /** Título da aba (SEO): o seoTitle do frontmatter; vazio se o case não tiver. */
  seoTitle: string;
  side: 'A' | 'B';
  order: number;
  year: number;
  label: string;
  draft: boolean;
}

const field = (text: string, name: string) =>
  text.match(new RegExp(`^${name}:[ \\t]*"?(.*?)"?[ \\t]*\\r?$`, 'm'))?.[1] ?? '';

/** Metadados de todos os cases do repositório (rascunhos inclusive), lidos do frontmatter. */
export function allCases(): CaseMeta[] {
  return casesIn('src/content/cases');
}

/**
 * Cases fictícios dos testes; só entram no build de teste (PORTFOLIO_FIXTURES=1). Inclui o
 * rascunho (draft: true) e a faixa-de-teste do encarte, publicada (draft: false) só nesse build.
 */
export function fixtureCases(): CaseMeta[] {
  return casesIn('tests/fixtures/cases');
}

function casesIn(relDir: string): CaseMeta[] {
  const dir = join(process.cwd(), relDir);
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const text = readFileSync(join(dir, f), 'utf8');
      return {
        slug: f.replace(/\.md$/, ''),
        nome: field(text, 'nome') || field(text, 'title'),
        seoTitle: field(text, 'seoTitle'),
        side: field(text, 'side') as 'A' | 'B',
        order: Number(field(text, 'order')),
        year: Number(field(text, 'year')),
        label: field(text, 'label'),
        draft: field(text, 'draft') !== 'false',
      };
    });
}

/** Cases publicados na ordem da tracklist (Lado A, depois Lado B, por `order`). */
export function publishedInOrder(): CaseMeta[] {
  return allCases()
    .filter((c) => !c.draft)
    .sort((a, b) => a.side.localeCompare(b.side) || a.order - b.order);
}

/** Primeiro crédito do case ({ role, name }), lido do frontmatter. */
export function firstCredit(slug: string): { role: string; name: string } {
  const text = readFileSync(join(process.cwd(), 'src/content/cases', `${slug}.md`), 'utf8');
  const m = text.match(/-\s*\{\s*role:\s*"(.+?)",\s*name:\s*"(.+?)"\s*\}/)!;
  return { role: m[1]!, name: m[2]! };
}
