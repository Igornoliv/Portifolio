/**
 * Resposta imediata nos links de faixa ([data-faixa-link]: "Próxima" e "Do começo", na barra e no
 * card do fim). O clique marca o link como pressionado na hora; se a próxima página demora mais de
 * 300 ms, o rótulo vira "Carregando B1…" (texto pré-renderizado no [data-carregando]), a barra fica
 * aria-busy e o [data-faixas-status] anuncia o mesmo texto. Sem JS, os links funcionam igual.
 *
 * Os ouvintes ficam no topo do módulo, ligados uma vez: o ClientRouter não reexecuta módulos, e
 * cada página nova traz a barra e o card novos (sem estado nenhum).
 */
const ESPERA_MS = 300;
const TETO_MS = 10_000; // nunca fica preso em "Carregando…"

let link: HTMLElement | null = null;
let espera: number | undefined;
let teto: number | undefined;

/** Mostra ou esconde o "Carregando…" do link e o estado de ocupado da barra. */
function carregando(on: boolean) {
  if (!link) return;
  const rotulo = link.querySelector<HTMLElement>('[data-rotulo]');
  const aviso = link.querySelector<HTMLElement>('[data-carregando]');
  if (rotulo) rotulo.hidden = on;
  if (aviso) aviso.hidden = !on;
  const barra = document.querySelector<HTMLElement>('[data-faixas]');
  const status = barra?.querySelector('[data-faixas-status]');
  if (on) barra?.setAttribute('aria-busy', 'true');
  else barra?.removeAttribute('aria-busy');
  if (status) status.textContent = on ? (aviso?.textContent ?? '') : '';
}

/** Desfaz tudo (troca cancelada, volta pelo histórico, teto de 10 s). */
function desfazer() {
  window.clearTimeout(espera);
  window.clearTimeout(teto);
  carregando(false);
  link?.removeAttribute('data-pressionado');
  link = null;
}

// O Safari do iPhone só aplica :active com algum ouvinte de toque na página.
document.addEventListener('touchstart', () => {}, { passive: true });

document.addEventListener('astro:before-preparation', (event) => {
  desfazer();
  const alvo = event.sourceElement?.closest<HTMLElement>('[data-faixa-link]');
  if (!alvo) return;
  link = alvo;
  alvo.setAttribute('data-pressionado', '');
  espera = window.setTimeout(() => carregando(true), ESPERA_MS);
  teto = window.setTimeout(desfazer, TETO_MS);
});

document.addEventListener('astro:after-preparation', () => window.clearTimeout(espera));
// Página nova no lugar: a barra e o card já vêm limpos; só zera os timers e a referência.
document.addEventListener('astro:after-swap', desfazer);

window.addEventListener('pageshow', (event) => {
  if (event.persisted) desfazer();
});
