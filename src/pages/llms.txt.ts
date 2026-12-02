import type { APIRoute } from 'astro';
import { colofao, faixas, nav, site } from '../content/site';
import { buildTracks, getPublishedCases, linhaPublica, nomePublico, type Track } from '../lib/cases';
import { contagemDaPrensagem, takesRiscados } from '../lib/prensagem';

/**
 * llms.txt (https://llmstxt.org): resumo do site para buscas por IA (META-04).
 * Gerado a partir dos cases publicados, para nunca listar rascunho nem ficar defasado.
 * Cada faixa sai como "código · nome público" (BASE-05: o mesmo nome da capa-single, da barra e do
 * h1), a linha e, entre parênteses, marca, ano e o rótulo por extenso: quem lê só este arquivo
 * fica sabendo o que é projeto de curso e o que não foi veiculado.
 * Sem o ✳ como caractere (texto puro; o símbolo do site é desenho).
 */
export const GET: APIRoute = async () => {
  const publicados = await getPublishedCases();
  const tracks = buildTracks(publicados);
  const linha = ({ entry, code }: Track) => {
    const c = entry.data;
    const frase = linhaPublica(entry);
    return `- [${code} · ${nomePublico(entry)}](${site.url}/${c.slug}/): ${frase ? `${frase} ` : ''}(${c.brand}, ${c.year}, ${c.label})`;
  };
  const lado = (qual: 'A' | 'B') => {
    const doLado = tracks.filter((t) => t.entry.data.side === qual);
    return doLado.length ? [`## ${faixas.lado} ${qual}`, '', ...doLado.map(linha), ''] : [];
  };
  const [trabalhos, sobre, contato] = nav;

  const body = [
    `# ${site.name}`,
    '',
    `> ${site.description}`,
    '',
    '## Páginas',
    '',
    `- [Início](${site.url}/): a capa do portfólio, organizado como um disco com Lado A e Lado B`,
    `- [${faixas.trabalhosH1}](${site.url}${trabalhos.href}): a lista das faixas e as capas`,
    `- [${sobre.label}](${site.url}${sobre.href}): quem é, currículo, o que já foi ao ar, reconhecimentos e formação`,
    `- [${contato.label}](${site.url}${contato.href}): e-mail, WhatsApp, LinkedIn, Instagram e currículo em PDF`,
    '',
    ...lado('A'),
    ...lado('B'),
    '## Colofão',
    '',
    `- ${colofao.titulo}: ${colofao.nota}`,
    `- ${contagemDaPrensagem({ prensagem: colofao.prensagem, faixas: tracks.length, takes: takesRiscados(publicados.map((c) => c.data)) })}`,
    `- ${colofao.letras} Archivo e Courier Prime. ${colofao.licenca}`,
    `- ${colofao.cookies}`,
    '',
    '## Contato',
    '',
    `- E-mail: ${site.email}`,
    `- Currículo (PDF): ${site.url}${site.curriculo}`,
    `- LinkedIn: ${site.linkedin}`,
    `- Instagram: ${site.instagram}`,
    '',
  ].join('\n');

  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
