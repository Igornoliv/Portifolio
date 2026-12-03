# Runbook: publicação na Cloudflare (URL de pré-visualização)

Quem executa: Igor (precisa de login na Cloudflare, no GitHub e no Umami). Quem verifica: Claude, depois que a URL existir.
Pré-requisitos, nesta ordem (os três feitos em 02/12/2026; cada novo push só com o OK do Igor):
1. Histórico: o Igor decidiu (02/12/2026) publicar um commit novo, sem histórico, porque commits antigos guardam rascunhos. A branch local `publicacao` é esse commit; refaça-a a partir de `onda-1-navegacao` se algo mudar: `git branch -f publicacao $(git commit-tree "onda-1-navegacao^{tree}" -m "Portfólio igornoliv.com")`.
2. Criar o repositório `Portifolio` no GitHub (https://github.com/Igornoliv/Portifolio).
3. Primeiro push só dessa branch: `git push <remoto> publicacao:main`. Nunca `--all`, `--mirror` nem tags. A `main` local é o site antigo e não vai.

 O domínio `igornoliv.com` ainda **não** é ligado aqui: esta etapa publica só em `igornoliv.<conta>.workers.dev`. A virada do domínio é outro runbook.

A prévia em `workers.dev` pode ser indexada até a virada do domínio (aceito pelo Igor em 02/12/2026).

## 1. Conta Cloudflare

1. Crie uma conta grátis em https://dash.cloudflare.com/sign-up (use o e-mail pessoal de sempre).
2. Ative a autenticação em dois fatores: avatar › **My Profile** › **Authentication** › **Two-factor authentication** (app autenticador ou chave de segurança). Guarde os recovery codes fora do computador.
3. Na primeira vez, a Cloudflare pede para escolher o subdomínio `workers.dev` da conta (**Workers & Pages** › **Account details** ou o assistente inicial). O nome escolhido aparece em todas as URLs de pré-visualização: `igornoliv.<conta>.workers.dev`.

## 2. Importar o repositório (build automático a cada push)

1. **Workers & Pages** › **Create** › **Import a repository** (Workers Builds) › autorize o app da Cloudflare no GitHub, limitando o acesso ao repositório `Portifolio`.
2. Selecione `Igornoliv/Portifolio`, branch de produção `main`.
3. Nome do projeto: `igornoliv` (precisa ser igual ao campo `name` do `wrangler.jsonc`; se divergir, o build falha e a Cloudflare mostra o erro no log).
4. Comandos:
   - **Build command**: `pnpm build`
   - **Deploy command**: `npx wrangler deploy`
   - **Root directory**: vazio (raiz do repositório)
5. Em **Variables and secrets** do build (variáveis de **build**, não de runtime), defina `NODE_VERSION` = `22`. O pnpm é resolvido pelo campo `packageManager` do `package.json`.
6. **Save and Deploy**. O primeiro build leva alguns minutos. Ao terminar, a URL aparece em **Workers & Pages** › `igornoliv` › **Settings** › **Domains & Routes** (`igornoliv.<conta>.workers.dev`).
7. Abra a URL. Confira rapidamente: home, `/trabalhos/`, `/sobre/`, `/contato/` e um case. Passe a URL a Claude (passo 5).

Notas:
- A pasta `dist/` não vai para o Git; o build da Cloudflare a gera (`pnpm build`) e o `wrangler deploy` publica o conteúdo dela (`assets.directory` do `wrangler.jsonc`).
- O arquivo `public/_headers` (CSP, HSTS, cache) e `public/_redirects` são aplicados pelo Workers static assets. Os testes de cabeçalho confirmam isso no passo 5.

## 3. Cloudflare Web Analytics (sem cookies)

1. **Analytics & Logs** › **Web Analytics** › **Add a site**.
2. Informe o hostname `igornoliv.com`. Escolha a opção de **JS snippet manual** (não a injeção automática: o site já carrega o beacon, e o CSP só permite `static.cloudflareinsights.com`). Não ative nada que exija banner ou cookie.
3. Copie o `token` do trecho `data-cf-beacon='{"token": "..."}'`. Esse valor é público (aparece no HTML), não é segredo.

## 4. Umami Cloud (plano grátis)

1. Crie a conta em https://cloud.umami.is (plano grátis).
2. **Settings** › **Websites** › **Add website**: nome `igornoliv.com`, domínio `igornoliv.com`.
3. Abra o site criado e copie o **Website ID** (UUID). Também público.

### Onde colocar os dois IDs

O `src/content/site.ts` lê os valores de `PUBLIC_CF_BEACON_TOKEN` e `PUBLIC_UMAMI_WEBSITE_ID` (vazios = os scripts não renderizam, como no build local e no CI). Use **uma** das opções:

- **Recomendada (sem editar código)**: no projeto `igornoliv` da Cloudflare, **Settings** › **Build** › **Variables and secrets**, adicione como variáveis de build (texto simples):
  - `PUBLIC_CF_BEACON_TOKEN` = token do passo 3
  - `PUBLIC_UMAMI_WEBSITE_ID` = Website ID do passo 4

  Depois **Retry build** (ou novo push). O build seguinte já inclui os scripts.
- **Alternativa (valor fixo no código)**: em `src/content/site.ts`, troque `?? ''` pelos valores reais, por exemplo `import.meta.env.PUBLIC_CF_BEACON_TOKEN ?? 'SEU_TOKEN'`, faça commit e push. Neste caso o CI e os builds locais também passam a carregar analytics; os testes e2e dos dois projetos continuam válidos, pois só exigem que o token e o website id existam.

Depois do deploy, confirme no navegador (DevTools › Network) que `beacon.min.js` e `script.js` carregam e que **nenhum cookie** é gravado (Application › Cookies vazio). O script do Umami traz `data-domains="igornoliv.com"`: na URL `workers.dev` ele carrega mas não registra visitas (assim a pré-visualização não suja o painel). As visitas só aparecem no Umami depois da virada do domínio.

## 5. Verificação (Claude)

Com a URL de pré-visualização em mãos, Claude roda, na máquina do Igor ou no CI:

```
scripts/verificar-preview.sh https://igornoliv.<conta>.workers.dev
```

O script exporta `BASE_URL` e executa:
1. `pnpm e2e`: os mesmos testes das Tasks 4 a 9 (páginas, SEO, cabeçalhos, redirects, rascunhos ausentes, sem scroll horizontal em 320 px, movimento reduzido, sem JS, analytics). Com `BASE_URL`, o `playwright.config.ts` não sobe servidor local e aponta os dois projetos (`site` e `analytics`) para a URL informada. As páginas de fixture (`case-galeria.spec.ts`) só existem no build de teste: rodam localmente e no CI, não contra a URL publicada.
2. Lighthouse CI mobile (`lighthouserc.remote.json`) em `/`, `/trabalhos/`, `/sobre/`, `/contato/`, `/transplanet/` e `/lispoa/`, mediana de 3 rodadas: acessibilidade, boas práticas e SEO = 1,0; performance >= 0,97; orçamento de script, fonte, LCP e CLS.

Para rodar só uma parte: `BASE_URL=https://igornoliv.<conta>.workers.dev pnpm e2e` ou `pnpm e2e --project=site`.

Resultado esperado: tudo verde. Se algo falhar, Claude registra o teste, a rota e o log, corrige no repositório e o push dispara novo deploy.

Teste em celular real: abra a URL no celular do Igor e confira home (capa e muro de títulos), um case, menu, Sobre (a janela do currículo), contato (e-mail, WhatsApp, LinkedIn, Instagram e o PDF) e o 404 (`/qualquer-coisa`). Verifique se não há rolagem horizontal e se o texto está legível.

## 6. Revisão e aprovação dos cases da 1ª onda

1. Igor revisa o site inteiro na URL de pré-visualização: textos, créditos, anos, selos de mídia simulada/IA, prêmios (texto exato de TransPlanet, LisPoa e Piraquê) e imagens.
2. Aponta ajustes em lista. Claude aplica e republica.
3. Igor aprova os 12 cases: `the-seat-issue`, `petfishing`, `transplanet`, `geico`, `old-spice`, `the-energy-heist`, `lispoa`, `hotmart`, `liquid-death`, `dupla-surpresa`, `piraque` e `mamba` (`draft: false`). Os rascunhos (`vasco`, `cif-airdrop` e as reservas) ficam fora do repositório, em `D:\Projetos\igornoliv-assets\drafts\`, até aprovação explícita; para publicar um, siga "Publicar um rascunho" no `README.md`.
4. Qualquer mudança de `draft` é commitada no repositório (um commit por decisão: "conteudo: publica <slug>" ou "conteudo: mantém <slug> como rascunho"). O CI precisa ficar verde antes do merge.

## Ponto de conferência

Igor envia a Claude:
- [ ] a URL `igornoliv.<conta>.workers.dev`
- [ ] confirmação de que a 2FA da Cloudflare está ativa
- [ ] confirmação de que `PUBLIC_CF_BEACON_TOKEN` e `PUBLIC_UMAMI_WEBSITE_ID` estão definidos (ou do commit com os valores)
- [ ] resultado do teste no celular
- [ ] lista de ajustes e a aprovação (ou não) de cada case da 1ª onda

Claude confere: `scripts/verificar-preview.sh` verde (e2e + Lighthouse com as travas do `lighthouserc.remote.json`) e cabeçalhos de segurança presentes na URL publicada.
