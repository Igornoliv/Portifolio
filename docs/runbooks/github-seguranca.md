# Runbook: segurança do repositório no GitHub

Quem executa: Igor (precisa de login no GitHub). Quem confere: Claude, pela captura de tela do ponto de conferência.
Pré-requisito: os passos do começo de `cloudflare-deploy.md` (commit sem histórico, branch `publicacao` empurrada como `main`); o repositório público `igornoliv.com` já existe e o primeiro push da `main` já foi feito (com o workflow `.github/workflows/ci.yml`).

Ordem importa: o check `ci` só aparece na lista de checks obrigatórios depois de ter rodado ao menos uma vez (passo 1).

## 1. Rodar o CI uma vez

1. Abra um PR de teste (qualquer mudança trivial, por exemplo uma linha no README) contra a `main`.
2. Aguarde o workflow **CI** terminar. O job se chama `ci` e executa: `pnpm check`, `pnpm build`, `pnpm test`, `pnpm e2e`, lychee offline sobre `dist/` e Lighthouse CI (mobile, mediana de 3 rodadas em seis rotas: 1,0 em acessibilidade, boas práticas e SEO; 0,97 em performance; orçamento de script, fonte, LCP e CLS).
3. Se algo falhar, abra o log do job e baixe o artefato `relatorios-ci`. Não prossiga com o ruleset enquanto o `ci` não estiver verde.

## 2. Autenticação em dois fatores (2FA) na conta

1. GitHub › avatar › **Settings** › **Password and authentication**.
2. Em **Two-factor authentication**, ative. Prefira app autenticador ou chave de segurança/passkey; SMS só como reserva.
3. Guarde os **recovery codes** fora do computador (gerenciador de senhas).

## 3. Ruleset da `main`

1. Repositório › **Settings** › **Rules** › **Rulesets** › **New ruleset** › **New branch ruleset**.
2. Nome: `main`. **Enforcement status**: `Active`.
3. **Target branches** › **Add target** › **Include default branch**.
4. Marque:
   - **Restrict deletions**
   - **Block force pushes**
   - **Require a pull request before merging** (aprovações exigidas: 0, pois o repositório tem um único autor; o objetivo é passar sempre pelo CI)
   - **Require status checks to pass** › **Add checks** › selecione `ci` (GitHub Actions). Marque também **Require branches to be up to date before merging**.
5. **Bypass list**: deixe vazia (sem exceções).
6. **Create**.

## 4. Secret scanning e push protection

1. Repositório › **Settings** › **Advanced Security** (ou **Code security**).
2. **Secret scanning**: **Enable**.
3. **Push protection**: **Enable**.
4. Para repositórios públicos esses recursos são gratuitos.

## 5. CodeQL (default setup)

1. Na mesma tela, em **Code scanning** › **CodeQL analysis** › **Set up** › **Default**.
2. Linguagens: `JavaScript/TypeScript` e `GitHub Actions` (as que o GitHub detectar). Query suite: **Default**.
3. **Enable CodeQL**. O primeiro scan roda em alguns minutos; resultados em **Security** › **Code scanning**.

## 6. Dependabot

O arquivo `.github/dependabot.yml` (npm e github-actions, semanal) já está no repositório. Em **Settings** › **Advanced Security**, ative também **Dependabot alerts** e **Dependabot security updates**.

## Ponto de conferência

Envie a Claude uma captura de **Settings** › **Rules** › **Rulesets** mostrando o ruleset `main` com status **Active**, e a tela do ruleset expandida com as regras marcadas (deletions, force push, PR obrigatório, check `ci`). Opcional: captura de **Settings** › **Advanced Security** com Secret scanning, Push protection e CodeQL ativos.

Claude confere:
- [ ] ruleset `main` ativo, alvo = branch padrão, sem bypass
- [ ] regras: sem exclusão, sem force-push, PR obrigatório, check `ci` obrigatório
- [ ] secret scanning e push protection ativos
- [ ] CodeQL default setup ativo
- [ ] 2FA ativo na conta (campo **Two-factor authentication** em Password and authentication)
