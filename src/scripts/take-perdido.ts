// 404-02: o endereço digitado aparece como um take riscado. Sempre texto puro: o endereço entra
// por textContent, depois de cortado (src/lib/perdido.ts). Nada dele vira marcação.
// Sem script, o parágrafo fica escondido e a página segue com o título e os links.
import { enderecoPerdido } from '../lib/perdido';

function mostrar(): void {
  const take = document.querySelector<HTMLElement>('[data-take-perdido]');
  const texto = take?.querySelector<HTMLElement>('[data-take-texto]');
  if (!take || !texto) return;
  const endereco = enderecoPerdido(location.pathname);
  texto.textContent = endereco;
  // A tinta do risco repete o endereço (atributo lido pelo CSS em content: attr(), nunca HTML).
  const tinta = take.querySelector<HTMLElement>('[data-texto]');
  if (tinta) tinta.dataset.texto = endereco;
  take.hidden = false;
}

mostrar();
document.addEventListener('astro:page-load', mostrar);
