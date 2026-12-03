// EXP-01 · "Já visto". Um traço com data-gatilho="visto" se desenha uma vez, quando o pai entra
// inteiro na tela, e não volta atrás ao rolar para cima: a marca só avança (nao → sim). O que já
// está na tela quando a página liga fica pronto, sem gesto (e sem piscar: só se esconde o que está
// fora da tela). Sem JS ou com "reduzir movimento", nada é marcado e o traço aparece desenhado.
// Também guarda que a capa da home já tocou nesta visita: as páginas novas chegam com
// data-capa-vista no <html> e a abertura não repete (home.css). A marca vai no documento NOVO
// porque o Astro troca os atributos do <html> junto com a página (o mesmo de disco.ts).
// Ligado uma vez, no topo do módulo: o ClientRouter não roda o módulo de novo, nada empilha.
// Mede no astro:page-load, que na primeira carga é o "load" da janela: é quando o navegador já
// rolou até a âncora de quem chega por /sobre/#sessoes (medido: antes disso a página ainda está no
// topo). O que está na tela fica pronto; o que está fora só se esconde ali, sem piscar.
const io = new IntersectionObserver(
  (vistos) => {
    for (const v of vistos) {
      if (!v.isIntersecting) continue;
      io.unobserve(v.target);
      v.target.querySelectorAll<HTMLElement>(':scope > [data-visto="nao"]').forEach((t) => (t.dataset.visto = 'sim'));
    }
  },
  { threshold: 1, rootMargin: '0px 0px -12% 0px' },
);
const capa = () => !!document.querySelector('[data-capa-home]');
let viuCapa = capa();

function ligar() {
  viuCapa ||= capa();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const t of document.querySelectorAll<HTMLElement>('[data-gatilho="visto"]:not([data-visto])')) {
    const pai = t.parentElement!;
    const r = pai.getBoundingClientRect();
    const naTela = r.bottom > 0 && r.top < innerHeight;
    t.dataset.visto = naTela ? 'pronto' : 'nao';
    if (!naTela) io.observe(pai);
  }
}

document.addEventListener('astro:before-swap', (e) => {
  io.disconnect();
  if (viuCapa) e.newDocument.documentElement.dataset.capaVista = '';
});
document.addEventListener('astro:page-load', ligar);
