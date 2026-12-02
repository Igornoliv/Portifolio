import { describe, expect, it } from 'vitest';
import { getEntry } from 'astro:content';
import { getPublishedCases } from '../../src/lib/cases';
import { breadcrumbJsonLd, caseJsonLd, jsonLdHtml, ogImagePath, personJsonLd } from '../../src/lib/seo';

describe('jsonLdHtml', () => {
  it('escapa < para que texto com </script> não feche a tag', () => {
    const html = jsonLdHtml({ name: 'a </script><script>alert(1)</script> b' });
    expect(html).not.toContain('<');
    expect(html).toContain('\\u003c/script>');
    expect(JSON.parse(html)).toEqual({ name: 'a </script><script>alert(1)</script> b' });
  });
});

const TRANSPLANET_AWARD =
  'Ouro · Bluehook Creative Hackathon #46 (Redhook School)';

describe('JSON-LD', () => {
  it('caseJsonLd do TransPlanet traz o award com o texto exato', async () => {
    const entry = (await getEntry('cases', 'transplanet'))!;
    const ld = caseJsonLd(entry);
    expect(ld['@type']).toBe('CreativeWork');
    expect(ld.award).toBe(TRANSPLANET_AWARD);
    expect(ld.dateCreated).toBe('2026');
    expect(ld.creator).toMatchObject({ '@type': 'Person', name: 'Igor Oliveira' });
    expect(ld.url).toBe('https://igornoliv.com/transplanet/');
  });

  it('caseJsonLd não inventa award para cases sem reconhecimento', async () => {
    const entry = (await getEntry('cases', 'petfishing'))!;
    expect(caseJsonLd(entry)).not.toHaveProperty('award');
  });

  it('personJsonLd aponta para os canais públicos e para Mogi das Cruzes', () => {
    const ld = personJsonLd();
    expect(ld['@type']).toBe('Person');
    expect(ld.sameAs).toEqual([
      'https://www.linkedin.com/in/igornoliv/',
      'https://www.instagram.com/igornoliv/',
    ]);
    expect(ld.address).toMatchObject({ addressLocality: 'Mogi das Cruzes', addressCountry: 'BR' });
  });

  it('breadcrumbJsonLd numera os itens e usa URLs absolutas do domínio canônico', () => {
    const ld = breadcrumbJsonLd([
      { name: 'Início', path: '/' },
      { name: 'Trabalhos', path: '/trabalhos/' },
    ]);
    expect(ld['@type']).toBe('BreadcrumbList');
    expect(ld.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Início', item: 'https://igornoliv.com/' },
      { '@type': 'ListItem', position: 2, name: 'Trabalhos', item: 'https://igornoliv.com/trabalhos/' },
    ]);
  });

  it('nenhuma URL gerada contém lovable.app e todas são do domínio canônico ou dos canais públicos', async () => {
    const cases = await getPublishedCases();
    const all = [
      personJsonLd(),
      breadcrumbJsonLd([{ name: 'Início', path: '/' }]),
      ...cases.map((c) => caseJsonLd(c)),
    ];
    const text = JSON.stringify(all);
    expect(text).not.toContain('lovable.app');
    const urls = text.match(/https?:\/\/[^"\s]+/g) ?? [];
    expect(urls.length).toBeGreaterThan(0);
    for (const u of urls) {
      expect(u).toMatch(/^https:\/\/(schema\.org|igornoliv\.com\/|www\.(linkedin|instagram)\.com\/)/);
    }
  });
});

describe('metadados dos cases publicados', () => {
  it('seoDescription tem de 50 a 160 caracteres', async () => {
    for (const c of await getPublishedCases()) {
      const n = c.data.seoDescription.length;
      expect(n, `${c.data.slug}: ${n} caracteres`).toBeGreaterThanOrEqual(50);
      expect(n, `${c.data.slug}: ${n} caracteres`).toBeLessThanOrEqual(160);
    }
  });

  it('ogImagePath mapeia a rota para /og/<slug>.png', () => {
    expect(ogImagePath('/')).toBe('/og/home.png');
    expect(ogImagePath('/trabalhos/')).toBe('/og/trabalhos.png');
    expect(ogImagePath('/transplanet/')).toBe('/og/transplanet.png');
  });
});
