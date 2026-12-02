import type { APIRoute, GetStaticPaths } from 'astro';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { capa as copy, site } from '../../content/site';
import { buildTracks, getPublishedCases } from '../../lib/cases';
import { arvoreDoCartao, cartaoDaCapa, cartaoDaFaixa, OG, type Cartao } from '../../lib/og';
import { cartoesDasPaginas } from '../../lib/seo';

/**
 * Imagem de compartilhamento 1200x630 de cada página publicada, gerada no build (satori + resvg).
 * Os dados e o desenho moram em src/lib/og.ts (CAP-02): a capa-single no quadrado do meio, com o
 * nome público, a linha e o rótulo curto; Lado A em papel, Lado B em negativo. Sem imagem do
 * cliente e sem foto do Igor. Aqui só entram as fontes e a conversão para PNG.
 */

const font = (pkg: string, file: string) =>
  readFileSync(join(process.cwd(), 'node_modules', pkg, 'files', file));

export const getStaticPaths = (async () => {
  const tracks = buildTracks(await getPublishedCases());
  const quem = { nome: site.name, papel: site.role };
  const paginas = cartoesDasPaginas({ faixas: tracks.length });
  const pages = Object.entries(paginas).map(([slug, cartao]) => ({ params: { slug }, props: { cartao } }));
  const fromCases = tracks.map((t) => ({
    params: { slug: t.entry.data.slug },
    props: { cartao: cartaoDaFaixa(cartaoDaCapa(t), quem, copy.tiraDaCapa) },
  }));
  return [...pages, ...fromCases];
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const { cartao } = props as { cartao: Cartao };
  const svg = await satori(arvoreDoCartao(cartao) as Parameters<typeof satori>[0], {
    width: OG.largura,
    height: OG.altura,
    fonts: [
      // OG-04: Archivo estática (o satori não lê fonte variável nem woff2): 900 no nome, 600 nos
      // rótulos, 500 na linha. SIL OFL 1.1, licença em public/fonts/OFL-archivo.txt.
      { name: 'Archivo', data: font('@fontsource/archivo', 'archivo-latin-900-normal.woff'), weight: 900, style: 'normal' },
      { name: 'Archivo', data: font('@fontsource/archivo', 'archivo-latin-600-normal.woff'), weight: 600, style: 'normal' },
      { name: 'Archivo', data: font('@fontsource/archivo', 'archivo-latin-500-normal.woff'), weight: 500, style: 'normal' },
    ],
  });
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: OG.largura } }).render().asPng();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
