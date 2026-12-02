import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';

/**
 * Guarda dos rascunhos. Os rascunhos (draft: true) moram fora do repositório público, em
 * D:\Projetos\igornoliv-assets\drafts\ (mesmos caminhos relativos do repo). Nada deles pode
 * aparecer no dist/ nem no índice do git. Usado pelos testes unitários e pelo e2e.
 */

/** Armazém privado dos rascunhos. DRAFTS_DIR troca o caminho (ex.: outra máquina). */
export const DRAFTS_DIR = resolve(process.env.DRAFTS_DIR ?? 'D:/Projetos/igornoliv-assets/drafts');

/**
 * Fixtures dos testes (só entram nas coleções com PORTFOLIO_FIXTURES=1): o rascunho fictício
 * (draft: true) e a faixa-de-teste do encarte (draft: false, publicada só no build de teste).
 */
export const FIXTURE_DIR = resolve('tests/fixtures/cases');

/** Mídia da fixture servida em /media/ só no build de teste (gancho fixture-media do astro.config). */
export const FIXTURE_MEDIA_DIR = resolve('tests/fixtures/media');

export function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const md5 = (file: string) => createHash('md5').update(readFileSync(file)).digest('hex');

/** "board.Ab12Cd.webp" e "board.webp" viram "board". */
const stem = (file: string) => basename(file).split('.')[0]!;

export interface DraftSet {
  /** Slugs dos rascunhos: armazém privado (se existir) e fixture em rascunho. */
  slugs: string[];
  /**
   * Slugs das fixtures publicadas (draft: false em tests/fixtures/cases, ex.: faixa-de-teste).
   * Não são rascunhos (têm página no build de teste), mas o dist de produção também não pode tê-las.
   */
  fixtures: string[];
  /** Arquivos de mídia dos rascunhos e das fixtures (imagens, vídeos). */
  assets: string[];
  /** Se o armazém privado foi encontrado nesta máquina (no CI não existe). */
  privateStore: boolean;
}

interface MdCase {
  slug: string;
  draft: boolean;
}

function casesIn(dir: string): MdCase[] {
  return walk(dir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const text = readFileSync(f, 'utf8');
      return {
        slug: text.match(/^slug:\s*"?([a-z0-9-]+)"?\s*$/m)?.[1] ?? basename(f, '.md'),
        draft: !/^draft:\s*false\s*$/m.test(text),
      };
    });
}

/** Rascunhos que o Igor liberou por escrito. O arquivo do armazém fica como histórico. */
const LIBERADOS = ['the-energy-heist']; // 02/12/2026

export function draftSet(): DraftSet {
  const privateCases = join(DRAFTS_DIR, 'src/content/cases');
  const privateStore = existsSync(privateCases);
  const fixtureCases = casesIn(FIXTURE_DIR);
  const slugs = [
    ...new Set([...casesIn(privateCases), ...fixtureCases.filter((c) => c.draft)].map((c) => c.slug)),
  ]
    .filter((s) => !LIBERADOS.includes(s))
    .sort();
  const fixtures = fixtureCases.filter((c) => !c.draft).map((c) => c.slug).sort();
  const assets = [
    ...walk(join(DRAFTS_DIR, 'src/assets')),
    ...walk(join(DRAFTS_DIR, 'public')),
    ...walk(join(FIXTURE_DIR, 'assets')),
    ...walk(FIXTURE_MEDIA_DIR),
  ].filter((a) => !LIBERADOS.some((s) => a.replace(/\\/g, '/').includes(`/${s}/`)));
  return { slugs, fixtures, assets, privateStore };
}

/** Nomes-base (stem) das imagens dos cases publicados no repo: um rascunho pode repetir "board". */
function publishedStems(): Set<string> {
  return new Set(walk(resolve('src/assets/cases')).map(stem));
}

/**
 * Problemas encontrados num diretório de build. Vazio = limpo.
 * Confere: caminhos com slug de rascunho, arquivos idênticos (md5) a
 * uma mídia de rascunho e arquivos cujo nome-base só existe em rascunhos.
 */
export function draftLeaks(distDir: string, drafts: DraftSet = draftSet()): string[] {
  const files = walk(distDir);
  const problems: string[] = [];

  const vigiados = [
    ...drafts.slugs.map((slug) => ({ slug, o: 'do rascunho' })),
    ...drafts.fixtures.map((slug) => ({ slug, o: 'da fixture' })),
  ];
  for (const f of files) {
    const rel = relative(distDir, f).replace(/\\/g, '/');
    for (const { slug, o } of vigiados) {
      if (rel.split('/').some((part) => part === slug || part.startsWith(`${slug}.`))) {
        problems.push(`${rel}: caminho com o slug ${o} ${slug}`);
      }
    }
  }

  const draftHashes = new Map(drafts.assets.map((a) => [md5(a), a]));
  const shared = publishedStems();
  const draftStems = new Set(drafts.assets.map(stem).filter((s) => !shared.has(s)));
  for (const f of files) {
    const rel = relative(distDir, f).replace(/\\/g, '/');
    if (/\.(webp|avif|png|jpe?g|gif|mp4|webm)$/i.test(f)) {
      const twin = draftHashes.get(md5(f));
      if (twin) problems.push(`${rel}: idêntico a ${twin}`);
    }
    if (draftStems.has(stem(f))) problems.push(`${rel}: nome-base de mídia de rascunho`);
  }
  return problems;
}
