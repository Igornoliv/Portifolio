import { curriculo } from '../content/curriculo';
import { capa, contato, faixas, site, sobre } from '../content/site';
import { nomePublico, type CaseEntry } from './cases';
import { cartaoDaHome, cartaoDaPagina, emLinhas, type Cartao } from './og';

const SCHEMA = 'https://schema.org';
const PERSON_ID = `${site.url}/#igor`;

/** URL absoluta no domínio canônico. */
export function absoluteUrl(path: string): string {
  return new URL(path, site.url).href;
}

/** Caminho da imagem de compartilhamento (1200x630) de uma rota: "/" vira home, "/x/" vira x. */
export function ogImagePath(pathname: string): string {
  const slug = pathname.replace(/^\/+|\/+$/g, '') || 'home';
  return `/og/${slug}.png`;
}

/**
 * Título da aba (META-01). As páginas levam o seu de `seo` (src/content/site.ts) e os cases, o
 * `seoTitle` do frontmatter. Sem o ✳ como caractere: o roteador anuncia o título a cada troca de
 * página e leitor de tela pode ler o nome do símbolo.
 */
export const SELO_DA_ABA = 'IGOR';
export const tituloDaAba = (oQue: string) => `${oQue} · ${SELO_DA_ABA}`;
/** Aba do case: o seoTitle; sem ele, "<código> · <nome público> · IGOR". */
export const tituloDoCase = (seoTitle: string | undefined, codigo: string, nome: string) =>
  seoTitle ?? tituloDaAba(`${codigo} · ${nome}`);

/**
 * Páginas que têm imagem de compartilhamento própria além das faixas (OG-01, OG-03). Cada cartão
 * só diz o que a página diz: a copy vem de site.ts e a contagem, da coleção. Nunca foto.
 */
export function cartoesDasPaginas(n: { faixas: number }): Record<'home' | 'trabalhos' | 'sobre' | 'contato', Cartao> {
  const quem = { nome: site.name, papel: site.role };
  const nFaixas = `${n.faixas} ${n.faixas === 1 ? 'faixa' : 'faixas'}`;
  const ondeEstou = `${site.role} · ${site.city}`;
  return {
    // OG-01: rosa, IGOR✳ e o bordão já reescrito.
    home: cartaoDaHome({
      chamada: capa.chamada,
      faixas: nFaixas,
      quem,
    }),
    trabalhos: cartaoDaPagina({
      esquerda: `${faixas.lado} A ${faixas.lado} B`,
      rotulo: nFaixas,
      titulo: emLinhas(faixas.trabalhosH1),
      linha: capa.podePular,
      pe: ondeEstou,
      quem,
    }),
    // OG-03: "Créditos" e a última linha dos créditos que crescem (MOM-02): "2026 · ideias".
    sobre: cartaoDaPagina({
      esquerda: sobre.h1,
      rotulo: sobre.rotulo,
      titulo: [{ texto: sobre.autorAno }, { texto: sobre.autorOQue, sublinhada: true }],
      pe: ondeEstou,
      quem,
    }),
    contato: cartaoDaPagina({
      esquerda: faixas.contato,
      titulo: emLinhas(contato.h1),
      linha: contato.apoio,
      pe: site.email,
      quem,
    }),
  };
}

export function personJsonLd() {
  return {
    '@context': SCHEMA,
    '@type': 'Person',
    '@id': PERSON_ID,
    name: site.name,
    jobTitle: site.role,
    url: `${site.url}/`,
    knowsAbout: [...site.specialties],
    address: { '@type': 'PostalAddress', addressLocality: site.city, addressCountry: 'BR' },
    sameAs: [site.linkedin, site.instagram],
  };
}

/** Só no Sobre: a pessoa com a casa atual, a formação concluída, os idiomas e os prêmios do currículo. */
export function personCurriculoJsonLd() {
  const atual = curriculo.experiencias[0]!;
  return {
    ...personJsonLd(),
    worksFor: { '@type': 'Organization', name: atual.empresa },
    alumniOf: curriculo.formacao.flatMap((f) => ('concluidaEm' in f ? [{ '@type': 'EducationalOrganization', name: f.concluidaEm }] : [])),
    knowsAbout: [...new Set([...site.specialties, ...curriculo.competencias])],
    knowsLanguage: ['pt-BR', 'en', 'es'],
    award: curriculo.reconhecimentos.map((r) => `${r.premio} · ${r.onde} (${r.ano})`),
  };
}

export function caseJsonLd(entry: CaseEntry) {
  const c = entry.data;
  const url = absoluteUrl(`/${c.slug}/`);
  return {
    '@context': SCHEMA,
    '@type': 'CreativeWork',
    '@id': `${url}#case`,
    // Um nome só (BASE-05): o mesmo da capa-single, da barra e do h1.
    name: nomePublico(entry),
    description: c.seoDescription,
    url,
    image: absoluteUrl(ogImagePath(`/${c.slug}/`)),
    inLanguage: site.lang,
    dateCreated: String(c.year),
    genre: c.label,
    creator: { '@type': 'Person', '@id': PERSON_ID, name: site.name, url: `${site.url}/` },
    ...(c.recognition ? { award: c.recognition } : {}),
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    '@context': SCHEMA,
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/**
 * JSON-LD pronto para `set:html` dentro de <script type="application/ld+json">.
 * `<` vira \u003c (JSON continua válido): um "</script>" no texto de um case não fecha a tag.
 */
export function jsonLdHtml(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
