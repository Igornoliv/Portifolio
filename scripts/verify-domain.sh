#!/usr/bin/env bash
# Verifica o estado do domínio igornoliv.com (DNS, e-mail, DNSSEC, CAA, redirecionamento e cabeçalhos).
# Somente leitura: usa curl e DNS-sobre-HTTPS (Cloudflare 1.1.1.1), sem dependências além de bash e curl.
# Uso: scripts/verify-domain.sh [dominio]      (padrão: igornoliv.com)
# Saída: uma linha OK/FALHA por verificação; código de saída 1 se alguma falhar.
set -uo pipefail

DOMAIN="${1:-igornoliv.com}"
DOH="https://cloudflare-dns.com/dns-query"
ALLOWED_CAS="letsencrypt.org pki.goog ssl.com"
FAILS=0

ok()   { printf 'OK     %s\n' "$1"; }
fail() { printf 'FALHA  %s\n' "$1"; FAILS=$((FAILS + 1)); }
check() { # check "descrição" código_de_saída
  if [[ "$2" -eq 0 ]]; then ok "$1"; else fail "$1"; fi
}

# doh <nome> <tipo> -> JSON da resposta (com DO=1 para trazer o bit AD)
doh() {
  curl -s --max-time 15 -H 'accept: application/dns-json' "$DOH?name=$1&type=$2&do=1" || true
}
# dados <json> [tipo numérico] -> um valor "data" por linha, sem aspas escapadas
dados() {
  local json="$1" tipo="${2:-[0-9]*}"
  printf '%s' "$json" \
    | sed -e '/"Answer":\[/!d' -e 's/^.*"Answer":\[//' -e 's/\],"[A-Za-z]*":.*$//' -e 's/\]}$//' \
    | sed -e 's/},{/\n/g' \
    | sed -n -e "s/^.*\"type\":$tipo,\"TTL\":[0-9]*,\"data\":\"\(.*\)\"}*\$/\1/p" \
    | sed -e 's/\\"//g' -e 's/\\//g'
}

echo "Domínio: $DOMAIN"
echo

# 1. Servidores de nome = Cloudflare
NS_JSON=$(doh "$DOMAIN" NS)
NS_LIST=$(dados "$NS_JSON" 2)
if [[ -n "$NS_LIST" ]] && ! printf '%s\n' "$NS_LIST" | grep -qiv '\.ns\.cloudflare\.com\.\?$'; then
  check "NS aponta só para a Cloudflare ($(printf '%s' "$NS_LIST" | tr '\n' ' '))" 0
else
  check "NS aponta só para a Cloudflare (atual: $(printf '%s' "$NS_LIST" | tr '\n' ' '))" 1
fi

# 2. DNSSEC: DS presente e resposta validada (AD=true)
DS_JSON=$(doh "$DOMAIN" DS)
DS_LIST=$(dados "$DS_JSON" 43)
if [[ -n "$DS_LIST" ]] && printf '%s' "$DS_JSON" | grep -q '"AD":true'; then
  check "DNSSEC: DS presente e AD=true" 0
else
  check "DNSSEC: DS presente e AD=true (DS: ${DS_LIST:-ausente}; $(printf '%s' "$DS_JSON" | grep -o '"AD":[a-z]*' | head -1))" 1
fi

# 3. CAA: só as CAs da Cloudflare + iodef
CAA_LIST=$(dados "$(doh "$DOMAIN" CAA)" 257)
CAA_OK=1
if [[ -z "$CAA_LIST" ]]; then
  CAA_OK=1
else
  CAA_OK=0
  HAS_ISSUE=0
  while IFS= read -r linha; do
    # formato "0 issue \"letsencrypt.org\"" (aspas já removidas) ou "0 iodef mailto:..."
    tag=$(printf '%s' "$linha" | awk '{print $2}')
    valor=$(printf '%s' "$linha" | awk '{print $3}' | sed 's/;.*$//')
    case "$tag" in
      issue|issuewild)
        HAS_ISSUE=1
        case " $ALLOWED_CAS " in *" $valor "*) ;; *) CAA_OK=1 ;; esac ;;
      iodef) ;;
      *) CAA_OK=1 ;;
    esac
  done <<< "$CAA_LIST"
  printf '%s\n' "$CAA_LIST" | grep -q ' iodef ' || CAA_OK=1
  [[ "$HAS_ISSUE" -eq 1 ]] || CAA_OK=1
fi
check "CAA só com letsencrypt.org, pki.goog, ssl.com + iodef (atual: $(printf '%s' "$CAA_LIST" | tr '\n' '|' ))" "$CAA_OK"

# 4. MX nulo
MX_LIST=$(dados "$(doh "$DOMAIN" MX)" 15)
if [[ "$MX_LIST" == "0 ." ]]; then
  check "MX nulo (0 .)" 0
else
  check "MX nulo (0 .) (atual: $(printf '%s' "$MX_LIST" | tr '\n' '|'))" 1
fi

# 5. TXT do apex: SPF -all (único) e sem rm_verify
TXT_LIST=$(dados "$(doh "$DOMAIN" TXT)" 16)
SPF_COUNT=$(printf '%s\n' "$TXT_LIST" | grep -c '^v=spf1' || true)
if [[ "$SPF_COUNT" -eq 1 ]] && printf '%s\n' "$TXT_LIST" | grep -qx 'v=spf1 -all'; then
  check "TXT apex: v=spf1 -all (único SPF)" 0
else
  check "TXT apex: v=spf1 -all (único SPF) (atual: $(printf '%s' "$TXT_LIST" | tr '\n' '|'))" 1
fi
if printf '%s\n' "$TXT_LIST" | grep -q '^rm_verify'; then
  check "sem registro rm_verify do Readymag" 1
else
  check "sem registro rm_verify do Readymag" 0
fi

# 6. DMARC: TXT p=reject, não CNAME
DMARC_JSON=$(doh "_dmarc.$DOMAIN" TXT)
DMARC_TXT=$(dados "$DMARC_JSON" 16)
DMARC_CNAME=$(dados "$DMARC_JSON" 5)
if [[ -z "$DMARC_CNAME" ]] && printf '%s\n' "$DMARC_TXT" | grep -q '^v=DMARC1; p=reject;'; then
  check "_dmarc TXT v=DMARC1; p=reject (não CNAME)" 0
else
  check "_dmarc TXT v=DMARC1; p=reject (não CNAME) (atual: ${DMARC_CNAME:+CNAME $DMARC_CNAME}${DMARC_TXT:+ $DMARC_TXT})" 1
fi

# 7. www -> 301 para https://igornoliv.com/
WWW_HEAD=$(curl -sI --max-time 15 --max-redirs 0 "https://www.$DOMAIN/" 2>/dev/null | tr -d '\r' || true)
WWW_CODE=$(printf '%s\n' "$WWW_HEAD" | head -1 | awk '{print $2}')
WWW_LOC=$(printf '%s\n' "$WWW_HEAD" | grep -i '^location:' | head -1 | awk '{print $2}')
if [[ "$WWW_CODE" == "301" && "$WWW_LOC" == "https://$DOMAIN/" ]]; then
  check "www responde 301 para https://$DOMAIN/" 0
else
  check "www responde 301 para https://$DOMAIN/ (atual: código ${WWW_CODE:-sem resposta}, location ${WWW_LOC:--})" 1
fi

# 8. apex 200 com os cabeçalhos da Task 9
HEAD=$(curl -sI --max-time 15 "https://$DOMAIN/" 2>/dev/null | tr -d '\r' || true)
CODE=$(printf '%s\n' "$HEAD" | head -1 | awk '{print $2}')
if [[ "$CODE" == "200" ]]; then check "apex responde 200" 0; else check "apex responde 200 (atual: ${CODE:-sem resposta})" 1; fi

header() { printf '%s\n' "$HEAD" | grep -i "^$1:" | head -1 | sed -e "s/^[^:]*: *//"; }
expect_header() { # nome valor_exato
  local atual; atual=$(header "$1")
  if [[ "$atual" == "$2" ]]; then check "cabeçalho $1" 0; else check "cabeçalho $1 (atual: ${atual:-ausente})" 1; fi
}
expect_header strict-transport-security 'max-age=63072000; includeSubDomains; preload'
expect_header x-content-type-options 'nosniff'
expect_header referrer-policy 'strict-origin-when-cross-origin'
expect_header permissions-policy 'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
expect_header cross-origin-opener-policy 'same-origin'
expect_header x-frame-options 'DENY'
# O build acrescenta hashes sha256 de scripts inline ao script-src; o resto da CSP é exato.
CSP_EXPECT="default-src 'self'; script-src 'self' https://static.cloudflareinsights.com https://cloud.umami.is; connect-src 'self' https://cloudflareinsights.com https://api-gateway.umami.dev https://cloud.umami.is; img-src 'self' data:; media-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'none'; object-src 'none'; upgrade-insecure-requests"
CSP_ATUAL=$(header content-security-policy | sed -E "s/ 'sha256-[A-Za-z0-9+\/=]+'//g")
if [[ "$CSP_ATUAL" == "$CSP_EXPECT" ]]; then check "cabeçalho content-security-policy" 0; else check "cabeçalho content-security-policy (atual: ${CSP_ATUAL:-ausente})" 1; fi
if printf '%s\n' "$HEAD" | grep -qi '^set-cookie:'; then check "sem Set-Cookie" 1; else check "sem Set-Cookie" 0; fi

echo
if [[ "$FAILS" -eq 0 ]]; then
  echo "Tudo OK."
  exit 0
fi
echo "$FAILS verificação(ões) com FALHA."
exit 1
