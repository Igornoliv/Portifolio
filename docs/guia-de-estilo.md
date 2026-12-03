# Guia de estilo

Uma página. Vale para todo texto e cor do site. Em dúvida, a clareza ganha da piada.

## Pontuação
- Títulos (de case, de seção, h1 de página, nomes de faixa, legendas curtas): sem ponto final.
  Interrogação e exclamação ficam quando são a frase.
- Subtítulos e linhas de apoio: frase normal, com ponto.
- Aspas e apóstrofos curvos (“ ” ‘ ’). Sem travessão nem meia-risca.
- Datas por extenso curto: "set a out/2026", nunca "set–out".
- Sem espaço duplo, sem espaço antes de pontuação.

## Paleta (contraste medido sobre o fundo real, o rosa `paper` #E9B3C2)
| Token | Cor | Uso | Contraste |
|---|---|---|---|
| `ink` | #18110F | texto, linhas, barra | 10,38:1 no paper |
| `ink-soft` | #4A383E | legendas e créditos longos | 6,07:1 no paper |
| `label-ink` | #8F1D14 | único vermelho como texto (destaque da capa) | 4,97:1 no paper |
| `label` | #F04A3A | adesivo de prêmio, só como fundo, com `ink` por cima | 5,10:1 (ink sobre ele) |
| `paper-deep` | #DE9DB2 | hover, superfícies, texto sobre a tinta | 8,50:1 com ink |

- O vermelho puro (`label`) como texto no paper dá 2,03:1: não passa nem para texto grande. Não usar.
- #B00020 no paper dá 4,08:1: passa só para texto grande. `label-ink` passa nos dois tamanhos.
- Destaque nunca só por cor: junto vai peso, sublinhado ou outra família.
- Sem amarelo. Lado B em negativo (paper sobre ink).

## Humor e clareza
- O humor mora na voz: capa, rodapé, letreiro, microcopy, Sobre, fala do narrador.
- A estrutura é literal para quem nunca ouviu IGOR: menu, títulos de case, nomes de seção,
  botões e links do Contato ("Escrever para…", "Ver LinkedIn").
- Link e botão dizem verbo e destino. Se tiver `aria-label`, ele contém o texto visível.
- Cada case abre com problema, ideia e resultado (na tira, "Até onde foi"), em linguagem direta.
- Sem jargão de agência e sem frase motivacional. Observar, não pregar.
- Homenagem ao IGOR (Tyler, the Creator) sem reproduzir capa, logo, letra nem sugerir apoio.
- Fato sem prova não entra; o que faltar vira [CONFIRMAR].

## Muro de títulos (home)
- Lado A e Lado B da home são a parede de frases. A frase vem do case (`frase`, uma ou duas linhas).
- Mudou uma `frase`: rode `node scripts/gerar-muro.mjs`. O build para se a linha não foi medida.
- A peça aparece no hover e no foco (Esc esconde). No toque fica sempre à vista, com o selo: no celular embaixo da ficha, no tablet ao lado dela (Lado A) ou embaixo (Lado B, em duas colunas).
- A Archivo de largura variável (recorte de 10 KB) só carrega na home.
- Capas (Prensa): a peça é a mesma no muro e em Todas as faixas; o enquadramento mora no case (`capaEnquadramento`) e nunca amplia o original.

## Currículo (Sobre)
- Os fatos moram em `src/content/curriculo.ts`. Empresas, cargos e marcas só aparecem ali (OK do Igor, 02/12/2026).
- Mudou o currículo, a foto ou o contato: `pnpm build && node scripts/gerar-curriculo.mjs` refaz o PDF (um teste avisa).
- O WhatsApp é um link com mensagem pronta; o número não aparece escrito.

## Interações dos cases (Bloco 3)
- No máximo uma por case, só em CSS, com material e texto que já estão no case.
- Rótulo novo mora em `src/content/site.ts` (`encarte`), passa na trava de vocabulário e não traz
  fato novo. O texto em inglês das perguntas da TransPlanet é cópia do `coverAlt` (o build confere).

## Bônus, caneta e créditos (Bloco 4)
- Bônus: fichas sempre abertas, sem accordion. O selo é o fim do crédito ("spec, não veiculado"),
  separado no código, em contorno (a caixa cheia é do "Simulado"); nenhum texto novo.
- Caneta: sublinha (assinar: capa da home e Sobre) e risca (descartar: takes e 404), a mesma curva.
  Não vira cursor nem aparece em outro lugar.
- Créditos da faixa no formato de créditos de TV. Nenhum nome destacado, nem o do Igor.
