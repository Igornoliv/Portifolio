#!/usr/bin/env bash
# Verifica uma URL publicada (ex.: https://igornoliv.<conta>.workers.dev) com os mesmos
# testes e2e e o mesmo Lighthouse usados no CI (mobile; AC-09: 1,0 em acessibilidade, boas práticas e
# SEO, 0,97 em desempenho, mediana de 3 rodadas, seis rotas, com orçamento). Somente leitura: não publica nada.
# Uso: scripts/verificar-preview.sh https://igornoliv.<conta>.workers.dev
set -euo pipefail

BASE_URL="${1:-${BASE_URL:-}}"
if [[ -z "$BASE_URL" ]]; then
  echo "Uso: $0 <url-base>  (ou defina BASE_URL)" >&2
  exit 2
fi
BASE_URL="${BASE_URL%/}"
export BASE_URL

echo "==> e2e contra $BASE_URL"
pnpm e2e

echo "==> Lighthouse (mobile) contra $BASE_URL"
pnpm dlx @lhci/cli@0.14.0 autorun --config=lighthouserc.remote.json \
  --collect.url="$BASE_URL/" \
  --collect.url="$BASE_URL/trabalhos/" \
  --collect.url="$BASE_URL/sobre/" \
  --collect.url="$BASE_URL/contato/" \
  --collect.url="$BASE_URL/transplanet/" \
  --collect.url="$BASE_URL/lispoa/"
