# Registro das ondas

Uma linha por onda, antes e depois (BASE-03). Os pesos saem de `pnpm build && node scripts/medir-dist.mjs`.
O Lighthouse é o do CI (celular, mediana de 3 rodadas, `lighthouserc.json`).

## Pesos

| Medida | Antes da onda 2 | Depois da onda 2 |
|---|---|---|
| JS no dist (gzip) | 80.889 B em 11 arquivos | 8.634 B em 7 arquivos |
| JS do React (gzip) | 71.625 B (client, index, jsx-runtime, cursor, menu) | 0 |
| Roteador do Astro (gzip) | 5.284 B | 5.284 B |
| Menu (gzip) | 1.178 B (ilha) | 548 B (script puro) |
| CSS no dist (gzip) | 14.151 B em 6 arquivos | 12.549 B em 3 arquivos |
| Fontes pré-carregadas na home | 2 arquivos, 61.740 B | 1 arquivo, 34.928 B |
| Fontes no dist | 32 arquivos, 556.324 B | 15 arquivos, 254.000 B |
| React no dist | sim | não |

Antes da onda 2: medido em 29/11/2026, com Archivo Black, Roboto, IBM Plex Mono e as ilhas React.
Depois da onda 2: medido em 29/11/2026, com Archivo variável (só peso), Courier Prime e nenhum React.

## Lighthouse (celular, mediana de 3)

| Rota | Antes da onda 2 (desempenho / acessibilidade / boas práticas / SEO, LCP) | Depois da onda 2 (idem, mais CLS, script e fonte) |
|---|---|---|
| / | 0,99 / 1,00 / 1,00 / 1,00, LCP 2.044 ms | 0,99 / 1,00 / 1,00 / 1,00, LCP 1.929 ms, CLS 0,000, script 7.791 B, fonte 35.841 B |
| /trabalhos/ | 0,99 / 1,00 / 1,00 / 1,00, LCP 2.015 ms | 0,99 / 1,00 / 1,00 / 1,00, LCP 1.932 ms, CLS 0,000, script 7.791 B, fonte 35.841 B |
| /sobre/ | 0,99 / 1,00 / 1,00 / 1,00, LCP 2.008 ms | 0,99 / 1,00 / 1,00 / 1,00, LCP 1.726 ms, CLS 0,000, script 7.791 B, fonte 35.841 B |
| /contato/ | sem medida | 0,99 / 1,00 / 1,00 / 1,00, LCP 1.556 ms, CLS 0,000, script 7.791 B, fonte 35.841 B |
| /petfishing/ | 0,98 / 1,00 / 1,00 / 1,00, LCP 1.955 ms | 0,99 / 1,00 / 1,00 / 1,00, LCP 2.023 ms, CLS 0,000, script 12.663 B, fonte 35.841 B |
| /transplanet/ | sem medida | 0,97 / 1,00 / 1,00 / 1,00, LCP 2.394 ms, CLS 0,000, script 14.280 B, fonte 35.841 B |

Antes da onda 2: números da onda 1 (medidos antes da onda dos cases).
Depois da onda 2: medido em 29/11/2026 nesta máquina, com `@lhci/cli` 0.14.0 (Lighthouse 12.1.0), 3 rodadas por rota, contra `wrangler dev` na porta 8787. As 18 rodadas passaram em todas as asserções do `lighthouserc.json`. Rodadas de desempenho: 0,99 nas três de cinco rotas; na /transplanet/, 0,97, 0,97 e 0,96 (LCP 2.334, 2.394 e 2.471 ms).

Folga contra os tetos (LCP 2.500 ms, CLS 0,02, script 16.000 B, fonte 60.000 B, desempenho 0,97):

- Cinco rotas: sobram 2 pontos de desempenho e de 477 a 944 ms de LCP.
- /transplanet/ (case com vídeo): desempenho em cima do piso (0,97), LCP a 106 ms do teto, script a 1.720 B do teto. É a rota que pode deixar o CI vermelho num runner mais lento. Os tetos são os do plano (AC-09) e ficaram; se o CI oscilar, ou a página emagrece ou a rota ganha teto próprio. Decisão do Igor.
- As duas faixas da trava (/petfishing/ e /transplanet/) eram do Lado A desde a troca de lados. Trocado na onda 7: agora /transplanet/ (A) e /lispoa/ (B).

## Depois da onda 7 (QA final, 30/11/2026)

Mesma máquina e mesma ferramenta (`@lhci/cli` 0.14.0, Lighthouse 12.1.0, 3 rodadas, mediana, `wrangler dev` na porta 8787, endereço do antivírus bloqueado).

| Rota | Celular (desempenho / acessibilidade / boas práticas / SEO, LCP, TBT) | Desktop (desempenho, LCP) | Script | Fonte |
|---|---|---|---|---|
| / | 0,98 / 1,00 / 1,00 / 1,00, LCP 2.156 ms, TBT 0 | 1,00, LCP 568 ms | 10.407 B | 98.124 B |
| /trabalhos/ | 0,99 / 1,00 / 1,00 / 1,00, LCP 1.743 ms, TBT 0 | 1,00, LCP 471 ms | 7.872 B | 35.841 B |
| /sobre/ | 0,99 / 1,00 / 1,00 / 1,00, LCP 1.992 ms, TBT 0 | 1,00, LCP 481 ms | 10.301 B | 58.310 B |
| /contato/ | 0,99 / 1,00 / 1,00 / 1,00, LCP 1.729 ms, TBT 0 | 1,00, LCP 477 ms | 9.245 B | 35.841 B |
| /transplanet/ | **0,95** / 1,00 / 1,00 / 1,00, LCP **2.633 ms**, TBT 125 ms | 1,00, LCP 665 ms | 14.361 B | 35.841 B |
| /lispoa/ | 0,97 / 1,00 / 1,00 / 1,00, LCP 2.486 ms, TBT 0 | 1,00, LCP 715 ms | 12.744 B | 35.841 B |

CLS 0,000 em todas. As outras sete faixas, no celular: de 0,97 a 0,99 (LCP de 2.056 a 2.461 ms).

O que mudou na trava (`lighthouserc.json`, `lighthouserc.remote.json`, `scripts/verificar-preview.sh`):

- Faixas: /transplanet/ (Lado A, a única com vídeo) e /lispoa/ (Lado B, a página mais pesada). Saiu /petfishing/: as duas eram do Lado A.
- Teto de fonte: de 60.000 para 100.000 B. A home passou a carregar três cortes da Courier Prime (narrador e roteiros das bônus) além da Archivo: 98.124 B. Só a Archivo é pré-carregada (34.928 B, TC-01). O teto antigo era de antes das bônus.

O que não passa nesta máquina: /transplanet/ no celular (0,95 e LCP 133 ms acima do teto). Dois motivos medidos:

- O antivírus abre o HTTP, entrega o HTML sem compressão (58.664 B no lugar de 12.973 B) e isso entra na conta simulada de rede. Não dá para contornar daqui: ele também abre TLS e IPv6 local.
- Uma tarefa longa de 180 ms (com a CPU 4 vezes mais lenta) logo depois da primeira pintura: o primeiro estilo e layout da página, dentro da carga do roteador. Rende 125 ms de TBT.

O pôster do vídeo não é o problema: com ele bloqueado, o LCP cai só 77 ms. Os tetos do plano (AC-09) ficaram. Se o CI, sem antivírus, repetir a falha: emagrecer a página ou dar teto próprio à rota. Decisão do Igor.

## Muro de títulos na home (02/12/2026)

- Teto de fonte: de 100.000 para 110.000 B. A home ganhou o recorte da Archivo de largura (10.336 B), sem pré-carga: 109.373 B na home, medidos na rede (CDP, wrangler) em 02/12/2026: 35.841 + 22.469 + 11.249 + 20.261 + 19.553. Sobram 627 B até o teto.
- Altura da home: 6,86 telas em 1440×900 e 11,85 em 390×844. O teto do celular voltou de 13,5 para 12.

## Blocos de 30/11 a 02/12/2026

- Blocos 1 e 2: chamada nova na capa, letreiro com pausa, contato com verbo, capas com foto.
- Bloco 3: revisão dos cases, GEICO V2, takes ilustrativos marcados, "As que ficaram" em accordion.
- Bloco 4: Piraquê (B5), The Energy Heist (A6) e Mamba (B6). São 12 cases.
- Bloco 5: troca de faixa, reveal das capas (saiu com o muro) e sublinhado de caneta.
- Bloco 6: muro de títulos (direção 3 de três), na paleta rosa.
- Currículo no Sobre, com janela, PDF e WhatsApp. LisPoa é Bronze.
- Auditoria: quebras de palavra, impressão, entrada do muro, selos, endereços sem barra, runbooks.
- AC-13 da página de case: teto novo, escolhido pelo Igor em 02/12/2026. Cases reais: 10,75 telas em 1440×900 e 11,25 em 390×844; fixture de 12 peças: 10,5 nas duas (antes 9,0 e 9,5, com falha esperada).

## Lighthouse depois da auditoria (02/12/2026)

Mesma ferramenta, 3 rodadas, mediana, celular, antivírus bloqueado. Acessibilidade, boas práticas e SEO: 1,00 nas seis rotas.

| Rota | Desempenho | LCP | TBT | Script | Fonte |
|---|---|---|---|---|---|
| / | **0,93** | **2.897 ms** | 0 | 10.456 B | 109.373 B |
| /trabalhos/ | 0,98 | 2.037 ms | 0 | 9.238 B | 35.841 B |
| /sobre/ | 0,97 | 2.164 ms | 0 | 12.121 B | 58.310 B |
| /contato/ | 0,99 | 1.896 ms | 6 ms | 10.614 B | 35.841 B |
| /transplanet/ | **0,93** | **2.658 ms** | 171 ms | 14.429 B | 35.841 B |
| /lispoa/ | **0,96** | 2.417 ms | 137 ms | 12.812 B | 35.841 B |

Em negrito, abaixo da trava (0,97 e 2.500 ms): o CI ficaria vermelho se repetisse. CLS de 0,014 no Contato; 0 nas outras.

A máquina estava mais lenta que em 30/11: a versão c5e0c10 (30/11: 0,98), servida hoje ao lado, deu 0,95 em duas rodadas (a terceira, 0,87, fora da curva). A versão eeb0f36 (antes do muro) deu de 0,91 a 0,94, e a atual 0,93 nas três. Comparação aproximada: as cópias antigas baixavam a Archivo duas vezes. Só com a fonte do muro bloqueada, o LCP da home cai cerca de 190 ms. Os tetos ficaram; decisão do Igor.

## Lighthouse depois das respostas do Igor (02/12/2026, à noite)

Mesma máquina e mesmo método. Acessibilidade, boas práticas e SEO: 1,00. Desempenho e LCP: / 0,93 e 2.882 ms; /trabalhos/ 0,98 e 2.043 ms; /sobre/ 0,98 e 2.024 ms; /contato/ 0,99 e 1.728 ms; /transplanet/ 0,96 e 2.529 ms; /lispoa/ 0,97 e 2.326 ms. Abaixo da trava: a home e o /transplanet/. Falta medir no CI.

## Como medir

1. `pnpm build`
2. `node scripts/medir-dist.mjs` (pesos)
3. `pnpm dlx @lhci/cli@0.14.0 autorun --config=lighthouserc.json` (porta 8787 livre)

Nesta máquina, dois tropeços:

- `pnpm dlx` não instala o `@lhci/cli` (erro ao abrir o pacote no cache). Com `npm install @lhci/cli@0.14.0` numa pasta fora do repo, instala e roda.
- O antivírus (Kaspersky) injeta um script de 208 KB em toda página aberta no Chrome. Com ele, a medida não vale: desempenho 0,88, LCP 3.228 ms, script 216.491 B na home. A rodada que vale bloqueia esse endereço: `settings.blockedUrlPatterns: ["*kaspersky-labs.com*"]` numa cópia local do `lighthouserc.json`. No CI não existe antivírus, e a configuração do repo segue sem o bloqueio.

## Prévia publicada (02/12/2026)

Worker `igornoliv` na Cloudflare, build automático a cada push na `main` de https://github.com/Igornoliv/Portifolio, com `NODE_VERSION`, `PUBLIC_CF_BEACON_TOKEN` e `PUBLIC_UMAMI_WEBSITE_ID` como variáveis de build. URL: https://igornoliv.oliveiraigor54.workers.dev. O primeiro build levou cerca de 11 minutos, a maior parte gerando 1.253 imagens.

Conferido na URL: 17 rotas respondem (404 no endereço inexistente), cabeçalhos de segurança e cache iguais aos do `public/_headers`, redirecionamentos, sitemap, canonical para igornoliv.com, os dois scripts de analytics no HTML e nenhum cookie. `BASE_URL=... pnpm e2e`: 741 passaram, 5 pulados e 2 reprovados, os dois do console limpo, porque o Kaspersky bloqueia `beacon.min.js` nesta máquina (resposta 499, "forbidden by antivirus").

Achado: os arquivos estáticos dos Workers não respondem a pedidos de trecho (`Range`): devolvem 200 com o arquivo inteiro, em vez de 206. O Safari precisa disso para tocar vídeo (documentação da Cloudflare, "Static assets, billing and limitations"). Afeta os dois vídeos de `/media/`. Correção proposta: `run_worker_first` em `/media/*` com um Worker que devolve 206.

Lighthouse mobile na URL publicada, com o Kaspersky bloqueado (mediana de 3): / 0,93 e LCP 2.339 ms; /trabalhos/ 0,97 e 2.211 ms; /sobre/ 0,97 e 2.422 ms; /contato/ 0,98 e 2.183 ms; /transplanet/ 0,95 e 2.683 ms; /lispoa/ 0,96 e 2.545 ms. Acessibilidade e SEO: 1,00. Boas práticas: 0,96 em todas, só pelo erro de console do analytics bloqueado pelo antivírus; fora desta máquina, o esperado é 1,00. Script de 10,7 a 16,8 KB (TransPlanet passa do orçamento de 16 KB com os dois analytics). Fonte da home: 111 KB, acima do orçamento.

### Vídeo no Safari: Worker de /media/ (02/12/2026, OK do Igor)

`worker/index.ts` roda só em `/media/*` (`assets.run_worker_first`) e devolve 206 com `Content-Range` a pedidos de trecho; HEAD e pedidos sem Range recebem o arquivo inteiro, trecho fora do arquivo recebe 416. As regras de `public/_headers` não valem para respostas de Worker, então o Worker importa o mesmo arquivo como texto (regra `Text` no `wrangler.jsonc`) e aplica as regras: uma lista só. Testes: `tests/unit/worker-trecho.test.ts` (leitura do Range e do `_headers`) e `tests/e2e/media.spec.ts` (206, 416, HEAD, cabeçalhos de segurança, 404), que rodam também contra a URL publicada. Revisão independente em três ângulos (HTTP, plataforma, segurança) achou o HEAD com Range (corrigido) e o custo da cota, registrado no comentário do Worker: pedidos que não são navegação a endereços inexistentes também passam pelo Worker, e no plano grátis, passada a cota diária da conta, `/media/` responderia 429. Saída definitiva, se um dia precisar: vídeos num bucket R2.

## Bloco 5 da experiência: otimizações técnicas (03/12/2026)

Só técnica: nenhum texto, fato, ordem, paleta, fonte ou desenho aprovado mudou.

- Foco: o link de avanço da barra de faixas (fundo rosa) ganhou anel de tinta, recuado 6 px para o anel caber inteiro dentro do link. Antes era rosa sobre rosa. Com foco de teclado, a seta não anda no hover, para não passar por cima do anel.
- Idioma: as frases em inglês da TransPlanet (tagline, linha, frase do muro, takes e os h2 "Signal from 2047" e "Does this sound natural?") saem com `lang="en"`, pelo campo `idioma` do case e da story. A lista "As que ficaram" também leva o `lang` quando aparece. O rótulo oculto dos takes volta a `pt-BR`.
- Contato: com JS, a linha do "Copiar e-mail" já nasce com a altura do botão (`@media (scripting: enabled)`). O CLS local caiu de 0,014 para 0. Sem JS, nada se reserva.
- Muro, Lado B: o fio do meio saiu de dentro da célula par e virou traço fora do fluxo, com um espelho na ímpar para seguir com 3 px no hover e no foco. As duas colunas têm a mesma largura útil; as peças da mesma fileira, a mesma largura e o mesmo topo.
- Caneta no Safari: o risco dos takes e do 404 deixou de ser máscara e virou imagem de fundo com a curva já pintada (uma por cor). O WebKit não pinta máscara em caixa inline quebrada e mostrava uma faixa cheia. Onde o `box-decoration-break: clone` só existe com prefixo (hoje, o WebKit), o take quebra sem balance, igual à cópia da caneta. No Chromium a diferença ficou em até 2 níveis de cor por canal.
- Desempenho da carga (`content-visibility` abaixo da dobra na home, CSS pequeno inline): não entrou. O CI do `716dc64`, o Bloco 4 publicado e mesma árvore do `c86fc0f`, passou no Lighthouse nas seis rotas, com todas as asserções em erro. Fica para quando o CI acusar; as duas medidas e os critérios de corte estão na spec do bloco.
- Testes: `tests/unit/bloco5.test.ts` e `tests/e2e/bloco5.spec.ts` (idioma, anel, Contato sem CLS), mais casos novos em `base.spec.ts` (anel do avanço), `tablet.spec.ts` (colunas do Lado B) e `traco.test.ts` (curva e cor das duas riscas).

Fechamento, uma rodada: `pnpm check` com 0 erros e 0 avisos, `pnpm test` com 631 de 631, `pnpm build` completo e `pnpm e2e` com 979 de 979. Lighthouse local (celular simulado, mediana de 3): script e fonte com os mesmos bytes do Bloco 4 em todas as rotas, CLS 0 em todas; a nota de desempenho variou dentro do ruído da máquina (a home ficou em 0,93 com LCP de 2967 ms, contra 0,94 e 2782 ms no Bloco 4).

Lighthouse local depois do bloco, só como direção: Lighthouse 12.8.2, celular, 3 rodadas, mediana, `wrangler dev` na porta 8803, antivírus bloqueado (o 12.1.0 do `@lhci/cli` não acha o elemento de LCP nesta máquina). Na /lispoa/ uma rodada falhou e a mediana é de duas.

| Rota | Desempenho | LCP | TBT | CLS | Script | Fonte |
|---|---|---|---|---|---|---|
| / | 0,93 | 2.931 ms | 0 | 0 | 9.164 B | 106.508 B |
| /trabalhos/ | 0,97 | 2.224 ms | 34 ms | 0 | 8.519 B | 35.268 B |
| /sobre/ | 0,98 | 2.088 ms | 0 | 0 | 10.256 B | 57.164 B |
| /contato/ | 0,99 | 1.887 ms | 0 | 0 | 9.322 B | 35.268 B |
| /transplanet/ | 0,94 | 2.851 ms | 82 ms | 0 | 11.991 B | 54.248 B |
| /lispoa/ | 0,96 | 2.476 ms | 86 ms | 0 | 10.947 B | 35.268 B |
| /piraque/ | 0,96 | 2.559 ms | 108 ms | 0 | 10.947 B | 35.268 B |

Antes do bloco, na mesma máquina: / 0,94 e 2.782 ms, /transplanet/ 0,95 e 2.726 ms, /piraque/ 0,96 e 2.566 ms. A diferença está dentro da oscilação local, que fica de 300 a 500 ms acima do CI (o antivírus tira a compressão do HTML). O bloco não mexeu no caminho de carga; a fonte da home segue em 106.508 B.
