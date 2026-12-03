// Dois avisos pequenos que valem para o site inteiro. Ligados uma vez, no topo do módulo: o
// ClientRouter não roda o módulo de novo a cada página, então nada empilha.

// MOV-03 · "virar o disco" só do A para o B: é a passagem de um lado para o outro (brief). Cada
// faixa diz o lado no <html data-disco="A|B">; as outras páginas não dizem nada. Do A para o B, a
// página NOVA ganha data-vt="virar", que o motion.css lê. Do B de volta para o A não gira: desliza
// para trás, como qualquer passo atrás no disco ("anterior"). A marca vai no documento novo porque
// o Astro troca os atributos do <html> junto com a página.
document.addEventListener('astro:before-swap', (e) => {
  const de = document.documentElement.dataset.disco;
  const novo = e.newDocument.documentElement;
  const para = novo.dataset.disco;
  if (de && para && de !== para) novo.dataset.vt = para === 'B' ? 'virar' : 'anterior';
  // Bloco 5 · troca de faixa: no mesmo lado, a página desliza para onde se anda no disco.
  else if (de && para) {
    const ordem = (d: Document) => Number(d.querySelector<HTMLElement>('[data-ordem]')?.dataset.ordem);
    const passo = ordem(e.newDocument) - ordem(document);
    if (passo) novo.dataset.vt = passo > 0 ? 'proxima' : 'anterior';
  }
});

// MIC-03 · o Safari do iPhone só aplica :active com algum ouvinte de toque na página.
document.addEventListener('touchstart', () => {}, { passive: true });
