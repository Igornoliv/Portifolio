import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { capa, colofao, contato, encarte, faixas, home, nav, perdido, site, sobre } from '../../src/content/site';
import { contagemDaPrensagem, takesRiscados, TAKES_MINIMO_NO_COLOFAO } from '../../src/lib/prensagem';
import {
  amostrasPublicaveis,
  conferirSessao,
  linhaDaSessao,
  periodoDaSessao,
  resumoDasSessoes,
  type Sessao,
} from '../../src/lib/sessoes';
import { enderecoPerdido, ENDERECO_MAX } from '../../src/lib/perdido';
import { ehFala, partesDaFala } from '../../src/lib/roteiro';
import { palavrasProibidas, textosDe } from '../../src/lib/vocabulario';

const raiz = process.cwd();
const ler = (rel: string) => readFileSync(join(raiz, rel), 'utf8');

// ------------------------------------------------------------------------------------------------
// HOM-14 · um contador só, calculado
// ------------------------------------------------------------------------------------------------
describe('HOM-14 · contagem da prensagem', () => {
  it('com menos de 10 takes, só prensagem e faixas', () => {
    expect(contagemDaPrensagem({ prensagem: 1, faixas: 9, takes: 3 })).toBe('1ª prensagem · 9 faixas');
    expect(contagemDaPrensagem({ prensagem: 1, faixas: 9, takes: 0 })).toBe('1ª prensagem · 9 faixas');
    expect(TAKES_MINIMO_NO_COLOFAO).toBe(10);
  });

  it('com 10 takes ou mais, os takes entram', () => {
    expect(contagemDaPrensagem({ prensagem: 1, faixas: 9, takes: 10 })).toBe('1ª prensagem · 9 faixas · 10 takes riscados');
    expect(contagemDaPrensagem({ prensagem: 2, faixas: 12, takes: 31 })).toBe('2ª prensagem · 12 faixas · 31 takes riscados');
  });

  it('singular', () => {
    expect(contagemDaPrensagem({ prensagem: 1, faixas: 1, takes: 0 })).toBe('1ª prensagem · 1 faixa');
  });

  it('takes riscados: soma só dos blocos publicados', () => {
    const casos = [
      { takes: { itens: [{ texto: 'a' }, { texto: 'b' }, { texto: 'c' }], ficou: 'x' } },
      { takes: { itens: [{ texto: 'a' }, { texto: 'b' }], ficou: 'x', publicar: false } },
      {},
    ];
    expect(takesRiscados(casos)).toBe(3);
  });

  it('nenhum contador escrito à mão nas páginas', () => {
    for (const arq of ['src/components/Footer.astro', 'src/components/AlbumCover.astro', 'src/pages/trabalhos/index.astro', 'src/pages/index.astro']) {
      const fonte = ler(arq);
      expect(fonte, arq).not.toMatch(/\d+\s+faixas/);
      expect(fonte, arq).not.toMatch(/Vol\.\s*\d/);
      expect(fonte, arq).not.toMatch(/Seleção\s*\//);
    }
    expect(ler('src/components/Footer.astro')).toContain('contagemDaPrensagem');
  });
});

// ------------------------------------------------------------------------------------------------
// CON-19 · coleção de sessões
// ------------------------------------------------------------------------------------------------
const sessao = (extra: Partial<Sessao> = {}): Sessao => ({
  inicio: 2025,
  fim: 2025,
  funcao: 'Copy e roteiro',
  casa: 'agência',
  categorias: ['tecnologia', 'embalagem'],
  marcas: [],
  marcasAutorizadas: false,
  amostras: [],
  order: 1,
  ...extra,
});

describe('CON-19 · sessões de estúdio', () => {
  it('período: um ano só ou "de a"', () => {
    expect(periodoDaSessao(sessao())).toBe('2025');
    expect(periodoDaSessao(sessao({ inicio: 2022, fim: 2025 }))).toBe('2022 a 2025');
  });

  it('linha sem marca (D11): função, casa e categorias', () => {
    expect(linhaDaSessao(sessao())).toBe('Copy e roteiro · agência · tecnologia e embalagem');
    expect(linhaDaSessao(sessao({ casa: undefined, categorias: ['turismo de luxo'] }))).toBe('Copy e roteiro · turismo de luxo');
    expect(linhaDaSessao(sessao({ categorias: [] }))).toBe('Copy e roteiro · agência');
  });

  it('marca só aparece com autorização', () => {
    const comMarca = sessao({ marcas: ['Marca X'] });
    expect(linhaDaSessao(comMarca)).not.toContain('Marca X');
    expect(linhaDaSessao({ ...comMarca, marcasAutorizadas: true })).toContain('Marca X');
  });

  it('trava: período invertido, amostra fora do período, autorização sem marca', () => {
    expect(conferirSessao(sessao())).toEqual([]);
    expect(conferirSessao(sessao({ inicio: 2026, fim: 2025 }))).toHaveLength(1);
    const fora = sessao({ amostras: [{ titulo: 'Peça', url: 'https://exemplo.com/', confirmado: true, produzidoEm: 2024 }] });
    expect(conferirSessao(fora)[0]).toMatch(/fora do período/);
    const semMarca = sessao({ marcas: [], marcasAutorizadas: true });
    expect(conferirSessao(semMarca)[0]).toMatch(/sem marca/);
  });

  it('amostra só vai ao ar com confirmado: true', () => {
    const s = sessao({
      amostras: [
        { titulo: 'Sem OK', url: 'https://exemplo.com/a', confirmado: false, produzidoEm: 2025 },
        { titulo: 'Com OK', url: 'https://exemplo.com/b', confirmado: true, produzidoEm: 2025 },
      ],
    });
    expect(amostrasPublicaveis(s).map((a) => a.titulo)).toEqual(['Com OK']);
  });

  it('resumo calculado: quantas sessões e de quando a quando', () => {
    expect(resumoDasSessoes([sessao({ inicio: 2021, fim: 2022 }), sessao({ inicio: 2026, fim: 2026 }), sessao()])).toBe('3 sessões · 2021 a 2026');
    expect(resumoDasSessoes([sessao()])).toBe('1 sessão · 2025');
    expect(resumoDasSessoes([])).toBe('');
  });

  it('os arquivos reais: sem nome de marca, sem amostra, sem número de alcance (D11)', () => {
    const dir = join(raiz, 'src/content/sessoes');
    const arquivos = readdirSync(dir).filter((f) => f.endsWith('.yaml'));
    expect(arquivos.length).toBeGreaterThanOrEqual(5);
    for (const f of arquivos) {
      const texto = readFileSync(join(dir, f), 'utf8');
      expect(texto, f).toMatch(/^marcasAutorizadas: false\r?$/m);
      expect(texto, f).toMatch(/^marcas: \[\]\r?$/m);
      expect(texto, f).toMatch(/^amostras: \[\]\r?$/m);
      expect(texto, f).not.toMatch(/\d[\d.,]*\s*(mil|k|M|milh)\b/i);
      // Nome de arquivo sem nome de casa.
      expect(f, f).toMatch(/^sessao-\d{2}\.yaml$/);
    }
  });
});

// ------------------------------------------------------------------------------------------------
// 404-02 · o endereço digitado
// ------------------------------------------------------------------------------------------------
describe('404-02 · o endereço vira take, como texto puro e curto', () => {
  it('endereço curto fica igual', () => {
    expect(enderecoPerdido('/faixa-que-nao-existe/')).toBe('/faixa-que-nao-existe/');
  });

  it('endereço longo é cortado com reticências', () => {
    const longo = `/${'a'.repeat(200)}`;
    const cortado = enderecoPerdido(longo);
    expect([...cortado].length).toBe(ENDERECO_MAX);
    expect(cortado.endsWith('…')).toBe(true);
  });

  it('endereço codificado é lido; código quebrado não derruba', () => {
    expect(enderecoPerdido('/caf%C3%A9/')).toBe('/café/');
    expect(enderecoPerdido('/%E0%A4%A/')).toBe('/%E0%A4%A/');
  });

  it('marcação continua sendo texto (quem escreve é o textContent)', () => {
    expect(enderecoPerdido('/<img src=x onerror=alert(1)>')).toBe('/<img src=x onerror=alert(1)>');
  });

  it('o script escreve com textContent e nunca com innerHTML', () => {
    const fonte = ler('src/scripts/take-perdido.ts');
    expect(fonte).toContain('textContent');
    expect(fonte).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
  });
});

// ------------------------------------------------------------------------------------------------
// CASE-08 · roteiro em formato de roteiro (estreia nas bônus)
// ------------------------------------------------------------------------------------------------
describe('CASE-08 · fala de roteiro', () => {
  it('"QUEM: fala" é fala; frase comum não é', () => {
    expect(ehFala('TIO: Frase de quem não respeita uma boa história.')).toBe(true);
    expect(ehFala('VOZ 1: Me promete que não vai contar pra ninguém?')).toBe(true);
    expect(ehFala('Pilhas Panasonic. Para histórias que passam da hora de acabar.')).toBe(false);
    expect(ehFala('Operação cancelada: pet não se aluga.')).toBe(false);
  });

  it('separa quem fala do que fala', () => {
    expect(partesDaFala('VOZ 2: Prometo.')).toEqual({ quem: 'VOZ 2', texto: 'Prometo.' });
    expect(partesDaFala('Sem fala.')).toEqual({ quem: null, texto: 'Sem fala.' });
  });
});

// ------------------------------------------------------------------------------------------------
// VOC-01 · trava de vocabulário
// ------------------------------------------------------------------------------------------------
describe('VOC-01 · vocabulário da interface', () => {
  it('controle: a trava acha a palavra proibida, com ou sem acento e em caixa-alta', () => {
    expect(palavrasProibidas('CORTA. Fim da cena e do show.')).toEqual(['corta', 'cena', 'show']);
    expect(palavrasProibidas('O INTÉRPRETE sai em turnê.')).toEqual(['interprete', 'turne']);
    expect(palavrasProibidas('Todo gênio já foi o Igor de alguém.')).toEqual(['genio']);
  });

  it('não dá alarme falso em palavra que só contém a proibida', () => {
    expect(palavrasProibidas('Créditos da faixa. Operação. Contato. Programação visual? Não: capas.')).toEqual([]);
    expect(palavrasProibidas('Atos falhos')).toEqual(['atos']);
  });

  it('textosDe achata objeto, função e lista', () => {
    expect(textosDe({ a: 'um', b: (n: number) => `dois ${n}`, c: ['três', { d: 'quatro' }], e: 5 }).map(([, t]) => t)).toEqual([
      'um',
      'dois 7',
      'três',
      'quatro',
    ]);
  });

  // O bordão ("gênio") é a exceção do plano: só o h1 da home e o OG dela.
  const objetos = { capa: { ...capa, bordao: '' }, colofao, contato, encarte, faixas, home, nav, perdido, sobre };
  const textos = textosDe(objetos);

  it('todos os textos de interface de site.ts passam (fora o bordão)', () => {
    expect(textos.length).toBeGreaterThan(80);
    const achados = textos.flatMap(([k, t]) => palavrasProibidas(t).map((p) => `${k}: ${p}`));
    expect(achados).toEqual([]);
  });

  it('a tagline do rodapé passa', () => {
    expect(palavrasProibidas(site.tagline)).toEqual([]);
  });

  it('a chamada da capa não usa palavra proibida', () => {
    expect(palavrasProibidas(capa.chamada.join(' '))).toEqual([]);
  });
});

// ------------------------------------------------------------------------------------------------
// Copy da onda 4 (conteudo.md §2)
// ------------------------------------------------------------------------------------------------
describe('copy da onda 4', () => {
  it('as quatro falas do narrador, e só elas', () => {
    expect(faixas.viraDisco).toBe('ELE VIRA O DISCO.');
    expect(sobre.narrador).toBe('ELE PEGA A CANETA.');
    expect(faixas.fechaCaderno).toBe('ELE FECHA O CADERNO. QUASE.');
    expect(perdido.narrador).toBe('ELE RISCA ESSA TAMBÉM.');
  });

  it('Contato: convite no h1, e-mail é o caminho, sem promessa de prazo (CTT-03)', () => {
    expect(contato.h1).toBe('Bora fazer alguma coisa?');
    expect(contato.copiar).toBe('Copiar e-mail');
    expect(contato.copiado).toBe('Copiado. O primeiro take é seu.');
    const tudo = textosDe({ contato, sobre, home, perdido, colofao })
      .map(([, t]) => t)
      .join(' ');
    expect(tudo).not.toMatch(/respondo|mesmo dia|em até|24 ?h|horas/i);
  });

  it('colofão: homenagem declarada, sem sugerir endosso', () => {
    expect(colofao.nota).toContain('Homenagem declarada a IGOR (2019), de Tyler, the Creator.');
    expect(colofao.nota).toContain('Sem relação com o artista, a gravadora ou as marcas dele.');
  });

  it('fim do disco: a pergunta do Igor (D05), não a do plano', () => {
    expect(faixas.perguntaFim).toBe('Tentei riscar mais uma. Não deu. Quer saber qual?');
  });

  it('nenhum texto de interface com travessão', () => {
    const tudo = textosDe({ capa, colofao, contato, encarte, faixas, home, nav, perdido, sobre, site: { ...site } });
    for (const [k, t] of tudo) expect(t, k).not.toMatch(/[—–]/);
  });

  it('nenhum campo de site sem uso (META-07): saem footerCta e positioning', () => {
    expect(Object.keys(site)).not.toContain('footerCta');
    expect(Object.keys(site)).not.toContain('positioning');
    expect(site.tagline).toBe('Prestando atenção desde 1997. Às vezes dá campanha.');
    expect(ler('src/components/Footer.astro')).toContain('site.tagline');
  });

  it('nenhuma copy fala de caneta fora da fala do narrador (TAK-02: sem o scan)', () => {
    const tudo = textosDe({ capa, colofao, contato, encarte, faixas, home, perdido, sobre: { ...sobre, narrador: '' } });
    for (const [k, t] of tudo) expect(t, k).not.toMatch(/caneta/i);
  });
});

// ------------------------------------------------------------------------------------------------
// TC-03 e FAV-01
// ------------------------------------------------------------------------------------------------
describe('TC-03 · logotipo desenhado', () => {
  it('é um SVG com contorno (path), não texto medido em vw', () => {
    const fonte = ler('src/components/Logotipo.astro');
    expect(fonte).toMatch(/<svg[^>]*viewBox=/);
    expect(fonte).toMatch(/<path\s+d="M/);
    expect(fonte).not.toMatch(/<text\b/);
  });

  it('a capa da home usa o logotipo e não tem mais tamanho de letra para o IGOR', () => {
    expect(ler('src/components/AlbumCover.astro')).toContain('<Logotipo');
    expect(ler('src/styles/home.css')).not.toMatch(/capa-home__logo\s*\{[^}]*font-size/);
  });
});

describe('FAV-01 · favicon em tinta quente sobre rosa', () => {
  it('SVG com a tinta e o rosa dos tokens', () => {
    const svg = ler('public/favicon.svg');
    expect(svg).toContain('#18110F');
    expect(svg).toContain('#E9B3C2');
    expect(svg).not.toContain('#070707');
  });

  it('PNG de 180 px gerado de novo (o antigo tinha 2.074 bytes)', () => {
    const png = readFileSync(join(raiz, 'public/apple-touch-icon.png'));
    expect(png.subarray(1, 4).toString('latin1')).toBe('PNG');
    expect(png.readUInt32BE(16)).toBe(180);
    expect(png.readUInt32BE(20)).toBe(180);
    expect(png.length).not.toBe(2074);
  });
});

