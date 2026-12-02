// Currículo do Sobre: "Ver currículo completo" abre a janela (<dialog>) na própria página. Esc é
// nativo; "Fechar" e o clique no fundo também fecham, e o foco volta ao link. Os ouvintes ficam em
// document, ligados uma vez (o roteador do Astro não reexecuta módulos).
// Sem este script, o link mostra o currículo por :target (curriculo.css).
const janela = () => document.querySelector<HTMLDialogElement>('dialog[data-curriculo]');
let origem: HTMLElement | null = null;
let apertado: EventTarget | null = null;

function abrir(d: HTMLDialogElement, de: HTMLElement | null) {
  if (d.open) return;
  origem = de;
  d.showModal();
  d.scrollTop = 0;
  document.documentElement.style.overflow = 'hidden';
}

// Onde o ponteiro desceu: arrastar a seleção do texto para fora da folha não fecha a janela.
document.addEventListener('pointerdown', (e) => (apertado = e.target), true);

document.addEventListener('click', (e) => {
  const alvo = e.target as Element | null;
  const d = janela();
  if (!alvo?.closest || !d) return;
  const link = alvo.closest<HTMLElement>('[data-curriculo-abrir]');
  if (link) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    abrir(d, link);
  } else if (alvo.closest('[data-curriculo-fechar]') || (alvo === d && apertado === d)) d.close();
});

// `close` não borbulha: ouvido na captura.
document.addEventListener(
  'close',
  (e) => {
    if (!(e.target as Element).matches?.('dialog[data-curriculo]')) return;
    document.documentElement.style.overflow = '';
    if (origem?.isConnected) origem.focus({ preventScroll: true });
    origem = null;
  },
  true,
);

// Link copiado ou aberto em nova aba (/sobre/#curriculo-completo): a janela já vem aberta.
document.addEventListener('astro:page-load', () => {
  const d = janela();
  if (d && location.hash === `#${d.id}`) abrir(d, document.querySelector<HTMLElement>('[data-curriculo-abrir]'));
});

document.addEventListener('astro:before-swap', () => {
  origem = null;
  janela()?.close();
  document.documentElement.style.overflow = '';
});

export {};
