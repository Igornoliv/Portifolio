# igornoliv.com

Portfólio de Igor Oliveira. Astro 5 + Tailwind v4, estático, servido por Cloudflare Workers (static assets).

## Requisitos

Node 22 LTS (`.nvmrc`) e pnpm 9.

## Scripts

| Comando | O que faz |
| --- | --- |
| `pnpm dev` | servidor de desenvolvimento |
| `pnpm build` | gera `dist/` |
| `pnpm test` | testes unitários (Vitest; exige `pnpm build` antes) |
| `pnpm e2e` | Playwright contra `wrangler dev` (ou `BASE_URL=...`) |
| `pnpm check` | `astro check` |
| `node scripts/gerar-muro.mjs` | refaz a fonte e as medidas do muro da home; rode quando mudar `frase` em um case |
| `node scripts/gerar-curriculo.mjs` | refaz o PDF do currículo a partir do `dist/`; rode depois de `pnpm build` |
| `node scripts/medir-dist.mjs` | pesos de JS, CSS e fontes do `dist/` |

## Publicação

Runbook da virada do domínio e do DNS: `docs/runbooks/dns-cutover.md` (verificação: `scripts/verify-domain.sh`). Runbook da pré-visualização na Cloudflare: `docs/runbooks/cloudflare-deploy.md`. Verificação de uma URL publicada: `scripts/verificar-preview.sh https://igornoliv.<conta>.workers.dev` (e2e com `BASE_URL` + Lighthouse mobile).

## Rascunhos

O repositório é público, então **rascunhos não entram nele**. Os cases com `draft: true` (texto, imagens, vídeos e notas internas) moram em `D:\Projetos\igornoliv-assets\drafts\`, com os mesmos caminhos do repo (`src/content/cases/<slug>.md`, `src/assets/cases/<slug>/`, `public/media/<slug>/`).

Travas automáticas:
- `src/content.config.ts` deixa fora da coleção qualquer arquivo com `draft: true` (fora dos testes), então as imagens de um rascunho não vão para `dist/`.
- `tests/unit/drafts-guard.test.ts` falha se algum caminho do `git ls-files` tiver slug de rascunho, se um case commitado tiver `draft: true` ou se o `dist/` tiver arquivo de rascunho (mesmo conteúdo ou nome). O e2e (`drafts.spec.ts`) confere de novo o `dist/` e usa o rascunho fictício de `tests/fixtures/cases/`, que só entra no build de teste (`PORTFOLIO_FIXTURES=1`).

### Publicar um rascunho

1. Copie de volta para o repo, nos mesmos caminhos: `src/content/cases/<slug>.md`, a pasta `src/assets/cases/<slug>/` e, se houver vídeo, `public/media/<slug>/`.
2. Igor confirma os fatos; tire do corpo do `.md` qualquer nota interna (pendências, autorizações, "a confirmar").
3. Troque para `draft: false`, escreva a `frase` do muro (uma ou duas linhas) e rode `node scripts/gerar-muro.mjs`.
4. Acrescente o slug à lista `FIRST_WAVE` em `tests/unit/cases.test.ts` (é a lista dos publicados).
5. Se for `jump-odds` (ou outro slug com 301 em `public/_redirects`), apague as linhas do redirect (com e sem barra). O teste `tests/unit/redirects.test.ts` falha enquanto o redirect esconder um case publicado.
6. Tire os arquivos do slug de `igornoliv-assets\drafts\` (guarde uma cópia em outro lugar, se quiser). Enquanto eles estiverem lá, o guarda trata o slug como rascunho e falha ao vê-lo no `git ls-files` e no `dist/`. Para manter a cópia guardada, com o OK escrito do Igor, some o slug a `LIBERADOS` em `tests/setup/draft-guard.ts`.
7. Rode `pnpm check && pnpm build && pnpm test && pnpm e2e`. A trava de publicação (`tests/unit/publish-gate.test.ts`) confere ano, créditos, rótulo, capa e alt.
8. Commit: `conteudo: publica <slug>`.
