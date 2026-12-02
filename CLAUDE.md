# igornoliv.com

Portfólio do Igor Oliveira, redator. Site em formato de disco: Lado A, Lado B, faixas bônus e takes.

## Stack
- Astro 5 (estático) + Tailwind v4, ClientRouter; sem React.
- Cloudflare Workers (wrangler) para servir; CSP `script-src 'self'` (nada de script inline).
- Fontes: Archivo (tudo) e Courier Prime (narrador e roteiros).
- Conteúdo: `src/content/cases/*.md`, `src/content/bonus/*.yaml`, textos da interface em `src/content/site.ts`.

## Comandos (Git Bash)
- Node do projeto: `export PATH="/d/Projetos/tools/node-v22.23.5-win-x64:$PATH"`
- `pnpm check` (tipos), `pnpm test` (unidade, vitest), `pnpm build`
- `pnpm e2e` (Playwright; sobe o wrangler na porta 8787, deixe a porta livre). Não defina
  `PORTFOLIO_FIXTURES` à mão: o config liga só onde precisa.
- Prévia local: `ver-previa.cmd` (só nesta máquina, fora do Git; abre http://localhost:8787).
- Ao parar servidores, encerre só wrangler/workerd com `igornoliv.com` na linha de comando.

## Como trabalhar
- Um bloco por vez; commit ao fim do bloco e espera aprovação. Sem push até a aprovação final.
- Mudança estrutural: plano curto antes. Texto e CSS simples: direto.
- Testes rápidos dos componentes alterados durante o bloco; suíte completa só no fechamento.
- Criação (títulos, conceitos): 3 opções curtas. Dúvidas: numa lista única.
- Não inventar fato: marcar [CONFIRMAR]. Takes sem material real: [ILUSTRATIVO].
- Commits com autor `Igor Oliveira <noreply@igornoliv.com>` (o repo não tem identidade configurada).

## Referências
- Regras de texto, paleta e tom: [docs/guia-de-estilo.md](docs/guia-de-estilo.md)
- Histórico das ondas e decisões técnicas: [docs/registro-ondas.md](docs/registro-ondas.md)
