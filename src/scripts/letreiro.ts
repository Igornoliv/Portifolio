// Letreiro do topo: o botão de pausa (aria-pressed). Sem este script o letreiro fica parado e o
// botão, invisível (data-letreiro-pronto liga os dois). A pausa vale para a sessão inteira.
const CHAVE = 'letreiro-pausado';

function aplicar(caixa: HTMLElement, pausado: boolean) {
  caixa.toggleAttribute('data-pausado', pausado);
  caixa.querySelector('[data-letreiro-botao]')?.setAttribute('aria-pressed', String(pausado));
}

document.addEventListener('click', (e) => {
  const botao = (e.target as Element).closest?.('[data-letreiro-botao]');
  const caixa = botao?.closest<HTMLElement>('[data-letreiro]');
  if (!caixa) return;
  const pausado = !caixa.hasAttribute('data-pausado');
  aplicar(caixa, pausado);
  try {
    sessionStorage.setItem(CHAVE, pausado ? '1' : '0');
  } catch {
    // Sem armazenamento: vale só para esta página.
  }
});

document.addEventListener('astro:page-load', () => {
  const caixa = document.querySelector<HTMLElement>('[data-letreiro]');
  if (!caixa) return;
  let pausado = false;
  try {
    pausado = sessionStorage.getItem(CHAVE) === '1';
  } catch {
    // idem
  }
  aplicar(caixa, pausado);
  caixa.setAttribute('data-letreiro-pronto', '');
});

export {};
