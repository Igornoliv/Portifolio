import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildTracks, getPublishedCases } from '../../src/lib/cases';
import { capa, site } from '../../src/content/site';
import { arvoreDoCartao, cartaoDaCapa, cartaoDaFaixa, nosDaArvore } from '../../src/lib/og';
import { cartoesDasPaginas } from '../../src/lib/seo';

/**
 * QA final (estágio e5, onda 7): o que a leitura do site montado achou e não tinha trava.
 * Tipografia do conteúdo (meia-risca, aspas retas), créditos sem papel repetido e o ✳ do cartão.
 */
const DIR = join(process.cwd(), 'src/content/cases');
const arquivos = readdirSync(DIR).filter((f) => f.endsWith('.md'));
const ler = (f: string) => readFileSync(join(DIR, f), 'utf8');
/** As linhas do frontmatter que viram texto na página (o resto é caminho de arquivo ou enum). */
const linhasDeTexto = (f: string) =>
  ler(f)
    .split(/\r?\n/)
    .map((l, i) => ({ n: i + 1, l }))
    .filter(({ l }) => !/^\s*(- )?(src|cover|slug|peso|selo|bloco|video|poster):/.test(l));

describe('tipografia do conteúdo das faixas', () => {
  it('nenhuma meia-risca nem travessão', () => {
    const achados: string[] = [];
    for (const f of arquivos) {
      for (const { n, l } of linhasDeTexto(f)) {
        if (/–/.test(l)) achados.push(`${f}:${n} meia-risca`);
        if (/—/.test(l)) achados.push(`${f}:${n} travessão`);
      }
    }
    expect(achados).toEqual([]);
  });

  it('aspas e apóstrofos são os tipográficos: nenhuma aspa reta escapada, nenhum apóstrofo reto entre letras', () => {
    const achados: string[] = [];
    for (const f of arquivos) {
      for (const { n, l } of linhasDeTexto(f)) {
        if (/\\"/.test(l)) achados.push(`${f}:${n} aspa reta`);
        if (/\p{L}'\p{L}/u.test(l)) achados.push(`${f}:${n} apóstrofo reto`);
      }
    }
    expect(achados).toEqual([]);
  });

  it('sem espaço duplo, espaço antes de pontuação nem palavra repetida em sequência', () => {
    const achados: string[] = [];
    for (const f of arquivos) {
      for (const { n, l } of linhasDeTexto(f)) {
        const texto = l.replace(/^\s+/, '');
        if (/\S {2,}\S/.test(texto)) achados.push(`${f}:${n} espaço duplo`);
        if (/\p{L} [,.;:!?](\s|"|$)/u.test(texto)) achados.push(`${f}:${n} espaço antes de pontuação`);
        if (/(?<![\p{L}-])(\p{L}{3,}) \1(?![\p{L}-])/iu.test(texto)) achados.push(`${f}:${n} palavra repetida`);
      }
    }
    expect(achados).toEqual([]);
  });
});

describe('créditos da faixa', () => {
  it('nenhum papel aparece duas vezes na mesma faixa (quem divide o papel divide a linha)', async () => {
    for (const c of await getPublishedCases()) {
      const papeis = c.data.credits.map((x) => x.role);
      expect(papeis.filter((p, i) => papeis.indexOf(p) !== i), c.data.slug).toEqual([]);
    }
  });
});

describe('cartão de compartilhamento: dois ✳ por cartão, nunca três', () => {
  const marcas = (arvore: ReturnType<typeof arvoreDoCartao>) =>
    nosDaArvore(arvore).filter((n) => n.type === 'img' && String(n.props.src).includes(encodeURIComponent('<line'))).length;

  it('home (o IGOR da capa já traz um), as outras páginas e cada faixa', async () => {
    const tracks = buildTracks(await getPublishedCases());
    const cartoes = cartoesDasPaginas({ faixas: tracks.length });
    expect(marcas(arvoreDoCartao(cartoes.home))).toBe(2);
    for (const [rota, cartao] of Object.entries(cartoes)) expect(marcas(arvoreDoCartao(cartao)), rota).toBe(2);
    const quem = { nome: site.name, papel: site.role };
    for (const t of tracks) {
      expect(marcas(arvoreDoCartao(cartaoDaFaixa(cartaoDaCapa(t), quem, capa.tiraDaCapa))), t.code).toBe(2);
    }
  });
});
