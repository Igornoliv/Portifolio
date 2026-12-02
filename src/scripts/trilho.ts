/**
 * Setas do trilho e da panorâmica no celular (spec §4.5). Nascem `hidden` (sem JS, a rolagem
 * lateral nativa basta); aqui aparecem e rolam o contêiner (`aria-controls`) em ~80% da largura.
 * O encaixe (scroll-snap) acerta a peça. Com "reduzir movimento", a rolagem é instantânea.
 * Um ouvinte de clique por delegação, ligado uma vez (o ClientRouter não reexecuta módulos).
 */
const reduz = matchMedia('(prefers-reduced-motion: reduce)');

function mostrar() {
  for (const b of document.querySelectorAll<HTMLButtonElement>('button[data-rolar][hidden]')) b.hidden = false;
}

document.addEventListener('click', (e) => {
  const b = (e.target as Element | null)?.closest?.<HTMLButtonElement>('button[data-rolar]');
  const alvo = b ? document.getElementById(b.getAttribute('aria-controls') ?? '') : null;
  if (!b || !alvo) return;
  const dir = Number(b.dataset.rolar) < 0 ? -1 : 1;
  alvo.scrollBy({ left: dir * alvo.clientWidth * 0.8, behavior: reduz.matches ? 'auto' : 'smooth' });
});

// Foco pelo teclado num cartão do trilho: o Chromium não rola o contêiner quando o cartão já espia
// na borda (parte dele à vista), e o anel de foco ficava cortado. Aqui o trilho traz o cartão
// inteiro para dentro, sem mexer na rolagem da página. (Na panorâmica, a peça é mais larga que o
// contêiner de propósito: lá o foco não mexe na rolagem.)
document.addEventListener('focusin', (e) => {
  const peca = (e.target as Element | null)?.closest?.<HTMLElement>('.trilho > .peca');
  const rolo = peca?.parentElement;
  if (!peca || !rolo || rolo.scrollWidth <= rolo.clientWidth) return;
  const r = rolo.getBoundingClientRect();
  const p = peca.getBoundingClientRect();
  const folga = parseFloat(getComputedStyle(rolo).scrollPaddingInlineStart) || 0;
  let dx = 0;
  if (p.left < r.left + folga) dx = p.left - r.left - folga;
  else if (p.right > r.right - folga) dx = Math.min(p.right - r.right + folga, p.left - r.left - folga);
  if (Math.abs(dx) > 1) rolo.scrollBy({ left: dx, behavior: reduz.matches ? 'auto' : 'smooth' });
});

// Numa navegação suave, este módulo pode rodar depois do astro:page-load da página nova: mostra já.
mostrar();
document.addEventListener('astro:page-load', mostrar);

// Módulo (não script global): as constantes daqui não vazam para os outros scripts.
export {};
