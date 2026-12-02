/**
 * Ver de perto (CASE-13, spec §4.4). Um ouvinte de clique só, por delegação no `document`, ligado
 * uma vez (o ClientRouter não reexecuta módulos):
 * - clique sem modificador num `a[data-vdp]`, com mouse ou teclado e `(pointer: fine)`: abre a
 *   janela com a imagem grande (o `href`), a legenda e o selo da peça;
 * - no toque, não intercepta: o link abre a imagem grande, que a pessoa amplia com os dedos;
 * - fecham a janela: "Fechar", Esc (nativo) e o clique no fundo; o foco volta ao link de origem;
 * - numa troca de página do ClientRouter, a janela aberta fecha.
 * Sem este script, o link continua abrindo a imagem.
 */
const fino = matchMedia('(pointer: fine)');
let origem: HTMLAnchorElement | null = null;

const janela = () => document.querySelector<HTMLDialogElement>('dialog[data-ver-de-perto]');

function abrir(link: HTMLAnchorElement): boolean {
  const dlg = janela();
  const img = dlg?.querySelector('img');
  const legenda = dlg?.querySelector('figcaption');
  if (!dlg || !img || !legenda || typeof dlg.showModal !== 'function') return false;
  const mini = link.querySelector('img');
  const nome = mini?.alt ?? '';
  img.removeAttribute('src');
  img.width = Number(link.dataset.w) || 0;
  img.height = Number(link.dataset.h) || 0;
  img.alt = nome;
  img.src = link.href;
  legenda.replaceChildren();
  for (const selo of (link.dataset.selo ?? '').split('|').filter(Boolean)) {
    const s = document.createElement('span');
    s.className = 'vdp__selo';
    s.textContent = selo;
    legenda.append(s, ' ');
  }
  if (link.dataset.legenda) legenda.append(link.dataset.legenda);
  legenda.hidden = !legenda.textContent?.trim();
  dlg.setAttribute('aria-label', nome);
  origem = link;
  dlg.showModal();
  return true;
}

document.addEventListener('click', (e) => {
  const alvo = e.target as Element | null;
  if (!alvo?.closest) return;

  const dlg = alvo.closest<HTMLDialogElement>('dialog[data-ver-de-perto]');
  if (dlg) {
    // "Fechar", ou o clique no fundo (a janela cobre a tela; fora da imagem e da legenda).
    if (alvo.closest('[data-vdp-fechar]') || alvo === dlg || alvo.classList.contains('vdp__figura')) dlg.close();
    return;
  }

  const link = alvo.closest<HTMLAnchorElement>('a[data-vdp]');
  if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const tipo = (e as PointerEvent).pointerType;
  if (tipo === 'touch' || !fino.matches) return;
  if (abrir(link)) e.preventDefault();
});

// `close` não borbulha: ouvido na captura. O foco volta para a peça de onde a janela abriu.
document.addEventListener(
  'close',
  (e) => {
    if (!(e.target instanceof HTMLDialogElement) || !e.target.matches('[data-ver-de-perto]')) return;
    const img = e.target.querySelector('img');
    img?.removeAttribute('src');
    const link = origem;
    origem = null;
    if (link?.isConnected) link.focus({ preventScroll: true });
  },
  true,
);

document.addEventListener('astro:before-swap', () => {
  origem = null;
  const dlg = janela();
  if (dlg?.open) dlg.close();
});

// Módulo (não script global): as constantes daqui não vazam para os outros scripts.
export {};
