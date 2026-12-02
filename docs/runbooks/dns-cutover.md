# Runbook: migração do domínio e endurecimento do DNS

Quem executa: Igor (precisa de login na IONOS e na Cloudflare). Quem verifica: Claude, rodando `scripts/verify-domain.sh` (somente leitura: curl + DNS sobre HTTPS) entre os passos.
Pré-requisito: o runbook `cloudflare-deploy.md` está concluído, o Worker `igornoliv` está publicado em `igornoliv.<conta>.workers.dev` e a verificação dessa URL passou. **Não cancele o Readymag antes do passo 10.**

Estado de partida (auditoria de 2026-11-27): domínio na IONOS (expira em 2027-05-25, com bloqueio de transferência), DNS na IONOS, e-mail IONOS (MX, DKIM `s1`/`s2`), DMARC `p=none` por CNAME, sem DNSSEC, sem CAA, TXT `rm_verify` do Readymag, site no Readymag.
Estado final: DNS na Cloudflare com DNSSEC, domínio sem e-mail próprio (o contato público é o Gmail pessoal), CAA restrito, DMARC em `reject`, `www` redirecionando para o apex, site no Worker.

Antes de começar, rode `scripts/verify-domain.sh` e guarde a saída: ela mostra FALHA em quase tudo (estado IONOS/Readymag). O objetivo é chegar a "Tudo OK".

## Avisos antes de mexer

- A migração **desliga o e-mail @igornoliv.com** (MX nulo, SPF `-all`). Confirme que nada importante chega a esse endereço e que nenhum cadastro usa ele para recuperar senha. O contato público do site já é o Gmail pessoal.
- Trocar servidores de nome leva de minutos a algumas horas. Enquanto não propagar, o domínio continua servido pela zona da IONOS; por isso não apague nada na IONOS antes do passo 6.
- **O site nunca fica sem registro.** Os registros do Readymag (apex e `www`) continuam na zona da Cloudflare, em **DNS only** (nuvem cinza), durante a troca de servidores de nome. Eles só saem no passo 6, depois que o Worker respondeu 200 no domínio.
- Só ative o DNSSEC (passo 7) depois que a Cloudflare mostrar o site como **Active**. Cadastrar o DS na IONOS antes disso derruba o domínio para quem valida DNSSEC.
- Guarde os recovery codes da Cloudflare e da IONOS fora do computador.

## 1. Adicionar o site na Cloudflare

1. Cloudflare › **Add a domain** › `igornoliv.com` › plano **Free**.
2. Na tela de revisão dos registros importados da IONOS, **anote** (print ou texto) tipo, nome e valor de **todos** os registros. É o que você usa para voltar atrás (passo 6.5).
3. Ainda nessa tela, **apague** só os registros de e-mail:
   - `MX` (mx00/mx01.ionos.com);
   - o TXT de SPF da IONOS (`v=spf1 include:_spf-us.ionos.com ~all`);
   - o DKIM da IONOS (`s1._domainkey`, `s2._domainkey`);
   - `autodiscover` e `autoconfig`;
   - o CNAME de `_dmarc` (aponta para `dmarc.ionos.com`).
4. **Mantenha** os registros A/CNAME do Readymag (apex e `www`) e o TXT `rm_verify=...`. Deixe o apex e o `www` em **DNS only** (nuvem cinza): assim, quando os servidores de nome mudarem, o domínio continua indo para o Readymag, com o certificado do Readymag.
5. Anote os 2 servidores de nome que a Cloudflare mostrar (formato `xxx.ns.cloudflare.com`). Não troque nada na IONOS ainda.
6. **Não** adicione o Custom Domain do Worker nem o `www` novo agora. Isso fica para o passo 6, com a zona já **Active**: o Custom Domain do Worker exige zona ativa e o certificado de borda só sai depois da ativação.

## 2. Registros de e-mail "domínio mudo" e CAA

Em **DNS** › **Records**, adicione (onde aparece `<gmail>`, use o Gmail pessoal de `src/content/site.ts`):

| Tipo | Nome | Conteúdo |
|---|---|---|
| MX | `@` | prioridade `0`, servidor `.` (MX nulo) |
| TXT | `@` | `v=spf1 -all` |
| TXT | `_dmarc` | `v=DMARC1; p=reject; adkim=s; aspf=s` |
| CAA | `@` | flags `0`, tag `issue`, valor `letsencrypt.org` |
| CAA | `@` | flags `0`, tag `issue`, valor `pki.goog` |
| CAA | `@` | flags `0`, tag `issue`, valor `ssl.com` |
| CAA | `@` | flags `0`, tag `iodef`, valor `mailto:<gmail>` |

Regras: um único TXT de SPF no apex; `_dmarc` é TXT (nunca CNAME); só essas 3 CAs na CAA (são as que a Cloudflare usa no certificado universal).

Sobre o `rua` do DMARC (endereço que recebe relatórios): **não use o Gmail**. Um `rua` em outro domínio só é entregue se esse domínio publicar a autorização `igornoliv.com._report._dmarc.<domínio>` (RFC 7489, seção 7.1), e o gmail.com não publica. Duas opções:
- **Sem `rua`** (o registro da tabela). O domínio não envia e-mail, então os relatórios trariam pouco além de tentativas de falsificação, que o `p=reject` já bloqueia.
- **Com relatórios**: Cloudflare › **Email** › **DMARC Management** (grátis) › **Enable**. A Cloudflare mostra um endereço `...@dmarc-reports.cloudflare.net`, já autorizado. Acrescente `; rua=mailto:<esse endereço>` no fim do TXT `_dmarc`. Os relatórios aparecem no próprio painel.

TXT de verificação do Google Search Console e do Bing Webmaster: adicione no apex quando os serviços pedirem (passo 8). Eles ficam ao lado do SPF; o script só exige **um** TXT de SPF, e ele deve ser `v=spf1 -all`.

## 3. Regra de redirecionamento, TLS e ajustes da zona

1. **Rules** › **Redirect Rules** › **Create rule**:
   - quando: `Hostname equals www.igornoliv.com`;
   - então: **Dynamic**, expressão `concat("https://igornoliv.com", http.request.uri.path)`, código **301**, **Preserve query string** ligado.
   - É o equivalente a `www.igornoliv.com/*` → `https://igornoliv.com/$1`. A regra só vale para tráfego **Proxied**; enquanto o `www` for o CNAME do Readymag em DNS only, ela fica parada (passa a valer no passo 6.4).
2. **SSL/TLS** › **Overview**: modo **Full (strict)**.
3. **SSL/TLS** › **Edge Certificates**: **Always Use HTTPS** ligado; **Minimum TLS Version** `1.2`.
4. Na mesma tela, **HSTS** da Cloudflare **desligado**. O `public/_headers` do site já envia o `Strict-Transport-Security` (`max-age=63072000; includeSubDomains; preload`); ligar o da Cloudflare duplicaria o cabeçalho (o teste e2e exige exatamente um).
5. Ajustes que a Cloudflare liga por padrão e que **reescrevem o HTML** do site. Faça antes da troca de servidores de nome (o painel muda os nomes de lugar; procure pelo nome da opção):
   - **Scrape Shield** › **Email Address Obfuscation**: **desligado** (no painel novo fica em **Security** › **Settings**). Ligado, ele troca os links `mailto:` e o e-mail visível por `/cdn-cgi/l/email-protection#…` e "[email protected]", e injeta um script que o CSP bloqueia: quem visita sem JS (e os buscadores) perde o contato.
   - **Speed** › **Optimization** › **Rocket Loader**: confirme **desligado**. Ele reescreve as tags `<script>` e quebra o CSP sem `'unsafe-inline'`.
   - **Analytics & Logs** › **Web Analytics** › site `igornoliv.com`: confirme que a **injeção automática** (automatic setup) está **desligada** para a zona. O beacon já vem no HTML do site (snippet manual do `cloudflare-deploy.md`); com a injeção ligada, cada visita contaria duas vezes.

## 4. IONOS: servidores de nome, renovação e 2FA

1. IONOS › **Domínios & SSL** › `igornoliv.com` › **Servidores de nome** › servidores próprios › informe os 2 da Cloudflare (passo 1.5). Salve.
2. Ligue a **renovação automática** do domínio (expira em 2027-05-25) e confira que o meio de pagamento está válido.
3. Ative a **autenticação em dois fatores** da conta IONOS. Mantenha o bloqueio de transferência do domínio ligado.

## 5. Esperar a propagação

Na Cloudflare, o site passa a **Active** em minutos ou horas (chega um e-mail). Enquanto isso, `scripts/verify-domain.sh` mostra o NS como FALHA e o domínio continua no Readymag (pelos registros DNS only do passo 1.4). Não prossiga antes de "Active".

## 6. Ligar o Worker no domínio (só com a zona Active)

1. Worker `igornoliv` › **Settings** › **Domains & Routes** › **Add** › **Custom Domain** › `igornoliv.com`. Se a Cloudflare oferecer substituir o registro do apex, aceite. Se ela recusar porque já existe registro no apex, apague **só** o A/CNAME do apex do Readymag e adicione o Custom Domain logo em seguida (a janela é de segundos; o `www` continua no Readymag). Não crie A/CNAME manual para o apex.

   > **PARE AQUI ("não prossiga") se o Custom Domain não for aceito** (erro, zona ainda não ativa, conflito que não se resolve). Não apague mais nada. Se você chegou a apagar o registro do apex, recrie-o já (DNS only, valor anotado no passo 1.2): o site volta para o Readymag. Anote a mensagem de erro, mande para o Claude e tente de novo depois. Se precisar desfazer tudo, siga o passo 6.5.

2. Espere o certificado de borda (**SSL/TLS** › **Edge Certificates** mostra o certificado universal como **Active**; costuma levar minutos) e confira que quem responde agora é o Worker:

   ```
   curl -sI https://igornoliv.com/ | grep -iE '^(HTTP|content-security-policy|x-frame-options)'
   ```

   Esperado: `HTTP/2 200`, uma linha `content-security-policy: default-src 'self'; ...` e `x-frame-options: DENY` (cabeçalhos do `public/_headers`, que o Readymag não envia). Se vier erro de TLS, 52x ou os cabeçalhos do Readymag, espere mais alguns minutos e repita. **Não siga para o 6.3 sem esse 200 do Worker.** Se depois de 1 hora ainda não vier, remova o Custom Domain, recrie o registro do apex do Readymag (DNS only, valor anotado no passo 1.2) e chame o Claude.
3. Só agora, com o Worker no ar, apague os registros que sobraram do Readymag: o `www` (A/CNAME) e o TXT `rm_verify=...`.
4. Para o `www`: **DNS** › **Add record** › tipo `AAAA`, nome `www`, valor `100::`, **Proxied** ligado. Esse registro não aponta para servidor nenhum: existe só para a regra de redirecionamento do passo 3.1 ter por onde passar.
5. **Voltar atrás** (se algo der errado antes do passo 9): remova o Custom Domain do Worker, recrie na Cloudflare os registros do Readymag anotados no passo 1.2 (apex e `www` em DNS only, e o `rm_verify`). Em último caso, volte os servidores de nome da IONOS para os padrões da IONOS (a zona antiga continua lá, intacta, até o passo 6.8).
6. Abra https://igornoliv.com/ e https://www.igornoliv.com/ (este deve ir para o apex).
7. Rode `scripts/verify-domain.sh`. Esperado nesta fase: tudo OK, exceto a linha de DNSSEC.
8. Só agora a zona antiga da IONOS pode ser ignorada (ela deixa de ser consultada).

## 7. DNSSEC

1. Cloudflare › **DNS** › **Settings** › **DNSSEC** › **Enable DNSSEC**.
2. Copie os campos do registro **DS** (Digest, Digest Type, Algorithm, Key Tag, Public Key).
3. IONOS › domínio › **DNSSEC** › cadastre o DS com esses valores.
4. Espere alguns minutos e rode `scripts/verify-domain.sh`: deve mostrar `OK  DNSSEC: DS presente e AD=true`.
5. Se algo der errado (o domínio some para alguns resolvedores), remova o DS na IONOS primeiro e só depois desligue o DNSSEC na Cloudflare.

## 8. Search Console e Bing

1. Google Search Console › **Adicionar propriedade** › **Domínio** `igornoliv.com` › verifique pelo TXT no apex (Cloudflare DNS). Envie `https://igornoliv.com/sitemap-index.xml`.
2. Bing Webmaster Tools › adicione `https://igornoliv.com`, verifique (TXT no DNS ou importando do Search Console) e envie o mesmo sitemap.
3. No Bing Webmaster, ative o **IndexNow** e envie as URLs dos cases publicados (as do sitemap, sem os rascunhos).

## 9. Verificação final

1. `scripts/verify-domain.sh` → **Tudo OK**, código de saída 0.
2. `BASE_URL=https://igornoliv.com pnpm e2e` → todos os testes passam. (E2E mais Lighthouse mobile: `scripts/verificar-preview.sh https://igornoliv.com`.)
3. Links de e-mail intactos (prova de que o Email Address Obfuscation está desligado):

   ```
   curl -s https://igornoliv.com/contato/ | grep -c 'href="mailto:'
   curl -s https://igornoliv.com/contato/ | grep -c 'email-protection'
   ```

   Esperado: o primeiro número maior que 0 e o segundo `0`. Confira também no navegador, com o JavaScript desligado, que o e-mail aparece por extenso no rodapé e em `/contato/`.
4. Registre as datas na tabela abaixo.

## 10. Depois de 2 semanas estável

1. Inscreva `igornoliv.com` em https://hstspreload.org (o cabeçalho já traz `includeSubDomains; preload` e o site responde só por HTTPS).
2. Cancele o plano do Readymag no fim do ciclo pago.
3. Preencha as datas e faça o commit deste runbook.

### Registro de datas

| Etapa | Data |
|---|---|
| Site adicionado na Cloudflare (passo 1) | |
| Servidores de nome trocados na IONOS (passo 4) | |
| Cloudflare mostra "Active" (passo 5) | |
| DNSSEC ativo, DS na IONOS (passo 7) | |
| `verify-domain.sh` tudo OK + e2e em produção (passo 9) | |
| Envio ao hstspreload.org (passo 10) | |
| Cancelamento do Readymag (passo 10) | |

## Referência: o que o `verify-domain.sh` confere

NS só da Cloudflare; `DS` presente e resposta validada (`AD=true`); CAA só com `letsencrypt.org`, `pki.goog`, `ssl.com` e `iodef`; MX nulo `0 .`; TXT do apex `v=spf1 -all` (único SPF); sem `rm_verify`; `_dmarc` em TXT `v=DMARC1; p=reject; ...` e não CNAME; `www` com 301 para `https://igornoliv.com/`; apex com 200 e os cabeçalhos de segurança do `public/_headers` (HSTS, CSP, nosniff, referrer, permissions, COOP, X-Frame-Options), sem `Set-Cookie`.
