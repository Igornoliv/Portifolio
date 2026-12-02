// Menu do celular (BASE-01), sem React. O <dialog> é HTML do servidor (Header.astro) e vem fechado.
// Este módulo roda uma vez por visita (o roteador do Astro não o executa de novo): os ouvintes
// ficam em document e window, ligados aqui no topo, e nunca empilham. O que é da página (trocar o
// link pelo botão) acontece em astro:page-load; antes da troca de página, o menu fecha.
const q = <T extends Element>(s: string) => document.querySelector<T>(s);
const janela = () => q<HTMLDialogElement>('dialog[data-menu-janela]');
const botao = () => q<HTMLButtonElement>('button[data-menu-abrir]');

function estado(aberto: boolean) {
  botao()?.setAttribute('aria-expanded', String(aberto));
  document.documentElement.style.overflow = aberto ? 'hidden' : '';
}

function fechar() {
  const d = janela();
  if (d?.open) d.close();
  else estado(false);
}

document.addEventListener('click', (e) => {
  const alvo = e.target as Element | null;
  if (alvo?.closest('button[data-menu-abrir]')) {
    janela()?.showModal();
    estado(true);
  } else if (alvo?.closest('button[data-menu-fechar], dialog[data-menu-janela] a')) fechar();
});

// Esc fecha o <dialog> sozinho; o evento close não borbulha, então é ouvido na captura.
document.addEventListener('close', (e) => (e.target as Element).matches?.('dialog[data-menu-janela]') && estado(false), true);

// Foco preso: Tab no último volta ao primeiro, e o contrário.
document.addEventListener('keydown', (e) => {
  const d = janela();
  if (e.key !== 'Tab' || !d?.open) return;
  const itens = d.querySelectorAll<HTMLElement>('a[href], button');
  const primeiro = itens[0];
  const ultimo = itens[itens.length - 1];
  const sai = e.shiftKey ? primeiro : ultimo;
  if (document.activeElement !== sai) return;
  e.preventDefault();
  (e.shiftKey ? ultimo : primeiro)?.focus();
});

// Passou de 768 px com o menu aberto (girou o tablet, redimensionou): fecha e solta a rolagem.
matchMedia('(min-width: 768px)').addEventListener('change', (e) => e.matches && fechar());

document.addEventListener('astro:before-swap', fechar);
document.addEventListener('astro:page-load', () => {
  const caixa = q<HTMLElement>('[data-menu]');
  if (!caixa) return;
  q<HTMLElement>('a[data-menu-link]')!.hidden = true;
  botao()!.hidden = false;
  caixa.setAttribute('data-menu-ready', '');
});

export {};
