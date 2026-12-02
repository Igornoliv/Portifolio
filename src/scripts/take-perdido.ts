// 404-02: o endereço digitado aparece como um take riscado. Sempre texto puro: o endereço entra
// por textContent, depois de cortado (src/lib/perdido.ts). Nada dele vira marcação.
// Sem script, o parágrafo fica escondido e a página segue com o título e os links.
import { enderecoPerdido } from '../lib/perdido';

function mostrar(): void {
  const take = document.querySelector<HTMLElement>('[data-take-perdido]');
  const texto = take?.querySelector<HTMLElement>('[data-take-texto]');
  if (!take || !texto) return;
  texto.textContent = enderecoPerdido(location.pathname);
  take.hidden = false;
}

mostrar();
document.addEventListener('astro:page-load', mostrar);
