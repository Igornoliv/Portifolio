// Muro de títulos: Esc esconde a peça que o hover ou o foco mostrou, sem mexer o ponteiro (WCAG
// 1.4.13). Volta quando o ponteiro ou o foco vai para outra faixa. Ligado uma vez, no topo.
const raiz = document.documentElement;
let em: Element | null = null;
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') raiz.toggleAttribute('data-muro-sem-peca', !!document.querySelector('.muro'));
});
for (const tipo of ['pointerover', 'focusin'] as const) {
  document.addEventListener(tipo, (e) => {
    const faixa = (e.target as Element).closest?.('.muro__faixa') ?? null;
    if (faixa !== em) raiz.removeAttribute('data-muro-sem-peca');
    em = faixa;
  });
}
