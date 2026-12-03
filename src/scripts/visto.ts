// EXP-01 · "Já visto". Um traço com data-gatilho="visto" se desenha uma vez, quando o pai entra
// inteiro na tela, e não volta atrás ao rolar para cima: a marca só avança (nao → sim). O que já
// está na tela quando a página liga fica pronto, sem gesto (e sem piscar: só se esconde o que está
// fora da tela). Sem JS ou com "reduzir movimento", nada é marcado e o traço aparece desenhado.
// Bloco 2 · as capas da Prensa (data-revela) usam o mesmo observador: a capa observa a si mesma e
// revela com 25% à vista (um card alto nunca fica inteiro num celular deitado). O traço continua
// exigindo o pai inteiro. Sem JS ou com "reduzir movimento", data-revela fica vazio e nada se esconde.
// A capa que recebe o foco do teclado ainda escondida fica pronta na hora, sem a entrada: o Tab
// muitas vezes não rola nada (o vizinho da mesma fileira já está à vista), e sem isso ela voltaria a
// se esconder quando o foco saísse. O foco nunca liga a entrada. No muro o link fica na ficha, irmã
// da peça: o foco em qualquer ponto da faixa deixa a peça pronta (a placa só sai do registro depois).
// Uma capa mais alta que 3 telas nunca chegaria aos 25% (zoom alto, fonte grande): fica pronta já.
// Também guarda que a capa da home já tocou nesta visita: as páginas novas chegam com
// data-capa-vista no <html> e a abertura não repete (home.css). A marca vai no documento NOVO
// porque o Astro troca os atributos do <html> junto com a página (o mesmo de disco.ts).
// Ligado uma vez, no topo do módulo: o ClientRouter não roda o módulo de novo, nada empilha.
// Mede no quadro seguinte ao astro:page-load. Na primeira carga o page-load é o "load" da janela,
// e quem chega por uma âncora (/trabalhos/#capas, /sobre/#sessoes) muitas vezes ainda está no topo
// ali: o navegador rola até a âncora uns 10 ms depois (medido no fechamento do Bloco 2, 17 de 20
// cargas sem cache). No quadro seguinte a rolagem já aconteceu. O que está na tela fica pronto; o
// que está fora só se esconde ali, sem piscar (até lá, nada marcado = tudo à vista).
const io = new IntersectionObserver(
  (vistos) => {
    for (const v of vistos) {
      const t = v.target as HTMLElement;
      const capa = t.dataset.revela;
      // Só "nao" passa ('pronto' e 'sim' vêm depois de 'nao' na ordem das letras; sem data-revela,
      // é traço). Uma capa que o foco já deixou pronta não ganha a entrada, mesmo com a medida na
      // fila. Nada sai do observador antes do astro:before-swap: a guarda e a busca por "nao" bastam,
      // e o teto de 600 B não sobra para o unobserve.
      if (capa! > 'nao' || v.intersectionRatio < (capa ? 0.25 : 0.99)) continue;
      if (capa) t.dataset.revela = 'sim';
      else t.querySelectorAll<HTMLElement>(':scope>[data-visto="nao"]').forEach((c) => (c.dataset.visto = 'sim'));
    }
  },
  { threshold: [0.25, 1], rootMargin: '0px 0px -12%' },
);
let viuCapa: Element | null = null;

// Lê e marca no mesmo laço (a revisão pediu duas passadas; não coube no teto de 600 B): ~24
// recálculos de estilo pequenos uma vez por página, só com transform e opacity em jogo.
function ligar() {
  viuCapa ||= document.querySelector('[data-capa-home]');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const t of document.querySelectorAll<HTMLElement>('[data-gatilho="visto"]:not([data-visto]),[data-revela=""]')) {
    const vigia = t.dataset.revela == '' ? t : t.parentElement!;
    const r = vigia.getBoundingClientRect();
    const naTela = (r.bottom > 0 && r.top < innerHeight) || r.height > innerHeight * 3;
    t.dataset[t == vigia ? 'revela' : 'visto'] = naTela ? 'pronto' : 'nao';
    if (!naTela) io.observe(vigia);
  }
}

// O card de Todas as faixas é a própria capa (nada dentro dele tem data-revela); no muro, a peça é
// irmã da ficha com o link, e o foco em qualquer ponto da faixa a deixa pronta.
document.addEventListener('focusin', (e) => {
  const f = (e.target as Element).closest<HTMLElement>('[data-case-card]');
  const c = f?.querySelector<HTMLElement>('[data-revela]') ?? f;
  if (c?.dataset.revela == 'nao') c.dataset.revela = 'pronto';
});
document.addEventListener('astro:before-swap', (e) => {
  io.disconnect();
  if (viuCapa) e.newDocument.documentElement.dataset.capaVista = '';
});
document.addEventListener('astro:page-load', () => requestAnimationFrame(ligar));
