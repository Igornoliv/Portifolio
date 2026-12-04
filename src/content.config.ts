import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { BONUS_KINDS } from './lib/bonus';
import { conferirCapa } from './lib/capa';
import { FONTES_CRITICA, conferirCritica } from './lib/criticas';
import {
  CANTOS,
  CINTA_MAX_PALAVRAS,
  LAYOUTS,
  MOLDURAS,
  PESOS,
  TIPOS_VIDEO,
  conferirCase,
  conferirSinal,
  contaPalavras,
} from './lib/encarte';
import { conferirSessao } from './lib/sessoes';
import { AUTORIAS, conferirTakes } from './lib/takes';

/**
 * PORTFOLIO_FIXTURES=1 (só nos testes: vitest.config.ts e o build de teste do Playwright) inclui
 * tests/fixtures/cases/, com um rascunho fictício, para cobrir a trava de publicação.
 * Fora dos testes, arquivos com `draft: true` nem entram na coleção: as imagens de um rascunho
 * copiado de volta para src/ (README, "Publicar um rascunho") não vão para dist/.
 */
const FIXTURES = process.env.PORTFOLIO_FIXTURES === '1';
const CASES_DIR = 'src/content/cases';

function casePatterns(): string[] {
  const files = readdirSync(CASES_DIR)
    .filter((f) => f.endsWith('.md'))
    .filter((f) => FIXTURES || !/^draft:\s*true\s*$/m.test(readFileSync(join(CASES_DIR, f), 'utf8')));
  const patterns = files.map((f) => `${CASES_DIR}/${f}`);
  if (FIXTURES) patterns.push('tests/fixtures/cases/*.md');
  return patterns;
}

/** Canto do selo "Imagem com IA" / "Simulado" sobre a imagem (padrão topo-esq). */
const canto = z.enum(CANTOS);

/**
 * Cases do portfólio. Um arquivo Markdown por case em src/content/cases/.
 * Regra do projeto: nada inventado. Todo case publicado traz ano, créditos,
 * rótulo honesto e marca as imagens geradas por IA (ai) e a mídia simulada (simulated).
 * Rascunhos (draft: true) ficam fora do repositório público, em
 * D:\Projetos\igornoliv-assets\drafts\. Um case só vira draft: false depois de passar na trava
 * (tests/unit/publish-gate.test.ts) e de o Igor confirmar os fatos.
 *
 * Os campos do encarte (página de case com muitas peças: titulo do fio, cinta, takes, coverCaption,
 * coverSelo e, na galeria, bloco, peso, layout, titulo, selo e video.tipo) são todos opcionais:
 * sem eles, o montador (src/lib/encarte.ts) escolhe sozinho. O superRefine do fim usa a mesma
 * conferência do montador (conferirCase), para o build falhar com a mensagem certa.
 */
const cases = defineCollection({
  loader: glob({ pattern: casePatterns(), base: '.' }),
  schema: ({ image }) =>
    z
      .object({
        slug: z.string().regex(/^[a-z0-9-]+$/),
        title: z.string().min(1),
        /**
         * Nome público da faixa (BASE-05, D04): de 1 a 5 palavras, até 28 caracteres. Sem ele vale
         * o `title`. É o mesmo na capa-single, na lista, no h1, na barra, no card do fim, na aba,
         * no OG e no llms.txt (src/lib/cases.ts, nomePublico).
         */
        nome: z.string().min(1).optional(),
        /** Interno: o nome de trabalho do projeto. Nenhuma página mostra. */
        project: z.string().min(1),
        brand: z.string().min(1),
        year: z.number().int(),
        side: z.enum(['A', 'B']),
        order: z.number().int().positive(),
        label: z.string(),
        recognition: z.string().optional(),
        tagline: z.string(),
        /** Língua das linhas da campanha (tagline, linha, frase do muro e takes), quando não é a do site. */
        idioma: z.enum(['en']).optional(),
        /** Muro de títulos (home): a frase da campanha, em até 2 linhas. Uma das linhas, da linha ou do nome do case. */
        frase: z.array(z.string().min(1)).min(1).max(2).optional(),
        /** A linha da faixa na capa-single (até 70 caracteres). Sem ela vale o `tagline`. */
        linha: z.string().optional(),
        /**
         * Rótulo curto e honesto, para o pé da capa-single e a lista ("Projeto de curso, não
         * veiculado"). Só resume o que o `label` já declara. Obrigatório em case publicado.
         */
        rotuloCurto: z.string().optional(),
        /** Categoria da marca, em uma ou duas palavras ("Casa"). Obrigatória em case publicado. */
        categoria: z.string().optional(),
        /** Não aparece mais em página nenhuma (CASE-04). Opcional só para rascunhos antigos. */
        summary: z.string().optional(),
        role: z.string(),
        partners: z.array(z.string()),
        credits: z.array(z.object({ role: z.string(), name: z.string() })),
        /** O fio: os blocos do texto do case, cada um seguido das suas peças. */
        story: z.array(
          z.object({
            /** Rótulo do bloco, em micro (ex.: "No balcão"). */
            heading: z.string(),
            /** h2 do bloco (ex.: "Mesmo copo, dois pedidos."); sem ele, o heading vira o h2. */
            titulo: z.string().max(70).optional(),
            /** Língua do h2 (titulo), quando não é a do site. */
            idioma: z.enum(['en']).optional(),
            /** Cerca de 50 a 80 palavras. */
            body: z.string(),
            /** Bloco 3 · linhas projetadas (TransPlanet), copiadas do coverAlt: até 3, sem texto novo. */
            sinal: z.array(z.string()).min(1).max(3).optional(),
          }),
        ),
        /** "Tira da capa": ao lado do h1 no desktop, depois da peça principal no celular. */
        cinta: z
          .object({ problema: z.string(), ideia: z.string(), resultado: z.string().optional(), papel: z.string() })
          .refine(
            (c) => contaPalavras(`${c.problema} ${c.ideia} ${c.resultado ?? ''} ${c.papel}`) <= CINTA_MAX_PALAVRAS,
            `Cinta: no máximo ${CINTA_MAX_PALAVRAS} palavras`,
          )
          .optional(),
        /**
         * Os takes (sobras de estúdio), na ordem real. Com menos de 3 itens o bloco não aparece.
         * `criterio` fica no esquema, mas não aparece: toda página usa encarte.takesCriterio (pedido do Igor, 03/12/2026).
         */
        takes: z
          .object({
            itens: z.array(
              z.object({
                texto: z.string(),
                /** Por que morreu, em até 6 palavras. */
                nota: z.string().optional(),
                /** Sem o campo, o take é do Igor. Take da dupla só com `ok: true` (TAK-03). */
                autoria: z.enum(AUTORIAS).optional(),
                /** OK escrito da dupla para publicar o take dela. */
                ok: z.boolean().optional(),
              }),
            ),
            ficou: z.string(),
            criterio: z.string().optional(),
            /** De onde veio a lista. Não aparece no site. */
            fonte: z.string().optional(),
            /**
             * false segura o bloco fora do site (ex.: autoria pendente, TAK-03); sem o campo, publica.
             * Os textos da fase 2 trazem `publicar: false` no liquid-death.
             */
            publicar: z.boolean().optional(),
            /** Recriados, sem material real: o bloco sai com o rótulo [ILUSTRATIVO]. */
            ilustrativo: z.boolean().optional(),
          })
          .optional(),
        /** "As que ficaram". */
        lines: z.array(z.string()),
        cover: image(),
        coverAlt: z.string(),
        coverAi: z.boolean().default(false),
        /** Sem selo de IA sobre as imagens (padrão, Igor, 02/12/2026): a ficha e a nota depois dos créditos dizem. */
        semSeloIa: z.boolean().default(true),
        /** Peça principal simulada: leva o selo "Simulado", como `simulated` na galeria (spec §2). */
        coverSimulated: z.boolean().default(false),
        /** Legenda da peça principal. */
        coverCaption: z.string().optional(),
        /** Canto do selo da peça principal. */
        coverSelo: canto.optional(),
        /**
         * Bloco 2 · Prensa: o enquadramento da peça no muro e em Todas as faixas. 'inteira' mostra a
         * peça toda (proporção fora de 16:9); { foco, zoom } corta em CSS em volta do foco. O zoom
         * nunca amplia: lib/prensa.ts derruba o build se zoom × 1440 passar da largura do original.
         */
        capaEnquadramento: z
          .union([
            z.literal('inteira'),
            z.object({ foco: z.string().regex(/^\d{1,3}% \d{1,3}%$/).optional(), zoom: z.number().min(1).max(2.5).optional() }),
          ])
          .optional(),
        gallery: z.array(
          z.object({
            src: image(),
            alt: z.string(),
            caption: z.string().optional(),
            simulated: z.boolean().optional(),
            ai: z.boolean().optional(),
            /**
             * Vídeo servido de /media/ (public/media/). `src` vira o pôster, nos dois tipos.
             * `loop` (padrão): animação curta (ex-GIF) convertida com ffmpeg em
             * D:\Projetos\igornoliv-assets, muda, cada arquivo com até 3 MB; toca na tela, com Pausar.
             * `filme`: com som; nunca toca sozinho, controles nativos, preload="none", só baixa no clique.
             */
            video: z
              .object({
                tipo: z.enum(TIPOS_VIDEO).default('loop'),
                mp4: z.string().regex(/^\/media\/.+\.mp4$/),
                webm: z.string().regex(/^\/media\/.+\.webm$/),
              })
              .optional(),
            /** Depois de qual bloco do fio a peça entra (0 = o primeiro). Sem ele, o montador distribui. */
            bloco: z.number().int().min(0).optional(),
            /** Sem peso: horizontal e larga valem `grande`, o resto `media`. `abre` vale `grande`. */
            peso: z.enum(PESOS).optional(),
            /** O Igor manda no layout; sem ele, automático. */
            layout: z.enum(LAYOUTS).optional(),
            /** Nome curto para o "Na ordem:" da parede. */
            titulo: z.string().max(40).optional(),
            /** Canto do selo IA/Simulado (padrão topo-esq). Em vídeo, nunca pe-dir. */
            selo: canto.optional(),
            /** Bloco 3 · só com layout fileira: a fileira vira gabaritos de relógio de rua (Piraquê). */
            moldura: z.enum(MOLDURAS).optional(),
            /** Bloco 3 · "A câmera fica": véu que fecha uma vez em volta do assento. Canto e largura do furo, em %. */
            veu: z
              .object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100), largura: z.number().gt(0).max(100) })
              .strict()
              .optional(),
          }),
        ),
        /** Título da aba e do og:title (SEO): de 50 a 60 caracteres. Sem ele, "<código> · <nome> · IGOR". */
        seoTitle: z.string().max(60).optional(),
        seoDescription: z.string(),
        draft: z.boolean(),
      })
      .superRefine((data, ctx) => {
        for (const message of conferirCase(data)) ctx.addIssue({ code: z.ZodIssueCode.custom, message });
        // Bloco 3 · o sinal da TransPlanet é cópia do coverAlt, letra por letra.
        for (const message of conferirSinal(data.slug, data.story, data.coverAlt)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message });
        }
        // TAK-03: take da dupla sem OK, nota longa ou critério longo derrubam o build.
        for (const message of data.takes ? conferirTakes(data.takes) : []) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: `${data.slug}: ${message}` });
        }
        // BASE-06: case publicado tem nome e linha no limite, rótulo curto e categoria.
        if (!data.draft) {
          const capa = {
            nome: data.nome ?? data.title,
            linha: data.linha ?? data.tagline,
            rotuloCurto: data.rotuloCurto,
            categoria: data.categoria,
          };
          for (const message of conferirCapa(capa)) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: `${data.slug}: ${message}` });
          }
        }
      }),
});

/**
 * Faixas bônus: frases curtas, sem case. Os campos opcionais (CON-16) esperam as próximas
 * prensagens: `context` (de onde veio o exercício), `recognition` (só com prova pública),
 * `alternate` (versões que não ficaram) e `link` (onde ver a peça).
 */
const bonus = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/bonus' }),
  schema: z.object({
    title: z.string(),
    brand: z.string(),
    kind: z.enum(BONUS_KINDS),
    lines: z.array(z.string()).min(1),
    credits: z.string(),
    order: z.number().int(),
    context: z.string().optional(),
    recognition: z.string().optional(),
    alternate: z.array(z.string()).optional(),
    link: z.string().url().optional(),
  }),
});

/**
 * Crítica (CON-18): um arquivo por case em src/content/criticas/, com as frases na ordem em que
 * aparecem. `autor` é opcional (do júri do Bluehook não se sabe quem disse o quê). Frase de fonte
 * privada sem `autorizada: true` derruba o build (src/lib/criticas.ts, conferirCritica).
 * Com PORTFOLIO_FIXTURES=1 entram também as críticas fictícias de tests/fixtures/criticas/.
 */
const criticas = defineCollection({
  loader: glob({
    pattern: FIXTURES ? ['src/content/criticas/*.yaml', 'tests/fixtures/criticas/*.yaml'] : ['src/content/criticas/*.yaml'],
    base: '.',
    generateId: ({ entry }) => basename(entry, '.yaml'),
  }),
  schema: z.object({
    /** Slug do case. */
    case: z.string().regex(/^[a-z0-9-]+$/),
    itens: z
      .array(
        z
          .object({
            texto: z.string().min(1),
            autor: z.string().min(1).optional(),
            papel: z.string().min(1).optional(),
            contexto: z.string().min(1),
            fonte: z.enum(FONTES_CRITICA),
            autorizada: z.boolean().optional(),
          })
          .superRefine((item, ctx) => {
            for (const message of conferirCritica(item)) ctx.addIssue({ code: z.ZodIssueCode.custom, message });
          }),
      )
      .min(1),
  }),
});

/**
 * Sessões de estúdio (CON-19): o trabalho de mercado, um arquivo por casa em src/content/sessoes/.
 * Sem autorização (D11), a página mostra só período, função e categoria: `marcasAutorizadas`
 * nasce false e `marcas` vazia. Amostra só vai ao ar com `confirmado: true` e `produzidoEm`
 * dentro do período (src/lib/sessoes.ts, conferirSessao). Não existe campo de número de alcance.
 */
const sessoes = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/sessoes' }),
  schema: z
    .object({
      inicio: z.number().int().min(2000).max(2100),
      fim: z.number().int().min(2000).max(2100),
      funcao: z.string().min(1),
      casa: z.string().min(1).optional(),
      categorias: z.array(z.string().min(1)),
      nota: z.string().min(1).max(60).optional(),
      marcas: z.array(z.string().min(1)),
      marcasAutorizadas: z.boolean(),
      amostras: z.array(
        z.object({
          titulo: z.string().min(1),
          url: z.string().url(),
          confirmado: z.boolean(),
          produzidoEm: z.number().int(),
        }),
      ),
      order: z.number().int(),
    })
    .strict()
    .superRefine((data, ctx) => {
      for (const message of conferirSessao(data)) ctx.addIssue({ code: z.ZodIssueCode.custom, message });
    }),
});

export const collections = { cases, bonus, criticas, sessoes };
