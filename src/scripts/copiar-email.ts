// CTT-01: "Copiar e-mail". O botão diz sempre a mesma coisa; a confirmação entra na região
// aria-live ao lado ([data-copiado], que traz o texto no próprio atributo). Sem JS, o botão não
// aparece (nasce com `hidden`) e o link do e-mail (mailto) segue funcionando. A área de
// transferência só existe em HTTPS (e em localhost): se a cópia falhar, o e-mail fica selecionado
// na página e nada é anunciado.
// Um ouvinte só, no documento: vale para todas as páginas, também depois da troca pelo ClientRouter.
let relogio = 0;

function mostrar(): void {
  for (const botao of document.querySelectorAll<HTMLElement>('button[data-copiar-email][hidden]')) botao.hidden = false;
}

mostrar();
document.addEventListener('astro:page-load', mostrar);

document.addEventListener('click', async (e) => {
  const botao = (e.target as Element | null)?.closest?.('button[data-copiar-email]');
  if (!botao) return;
  const email = botao.getAttribute('data-copiar-email') ?? '';
  const aviso = botao.parentElement?.querySelector<HTMLElement>('[data-copiado]');
  try {
    await navigator.clipboard.writeText(email);
  } catch {
    // Sem permissão ou fora de HTTPS: seleciona o e-mail que está escrito na página.
    const texto = document.querySelector('[data-email-endereco]');
    if (texto) getSelection()?.selectAllChildren(texto);
    return;
  }
  if (!aviso) return;
  // Esvazia antes: clicar de novo anuncia de novo.
  aviso.textContent = '';
  clearTimeout(relogio);
  requestAnimationFrame(() => {
    aviso.textContent = aviso.getAttribute('data-copiado');
  });
  relogio = window.setTimeout(() => {
    aviso.textContent = '';
  }, 6000);
});
