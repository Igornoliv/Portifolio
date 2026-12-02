/**
 * Vídeo curto em loop com Pausar (spec §4.3, WCAG 2.2.2). Só entra nos cases com vídeo (vem do
 * VideoCurto.astro). Sem este script, o vídeo fica parado no pôster com os controles nativos.
 * - Tira os controles e mostra o botão (o rótulo é o estado: "Pausar" tocando, "Tocar" parado).
 * - Toca com metade do vídeo na tela e pausa quando ele sai (IntersectionObserver, 0.5).
 * - Quem apertou Pausar decidiu: o vídeo nunca volta a tocar sozinho (`data-parado="1"`).
 * - Com "reduzir movimento" ou economia de dados, nasce parado, com "Tocar".
 * Ouvintes no `document` ligados uma vez (o ClientRouter não reexecuta módulos); a cada página,
 * `ligar` prepara os vídeos novos, e o observer desconecta antes da troca.
 */
const reduz = matchMedia('(prefers-reduced-motion: reduce)');
let observer: IntersectionObserver | null = null;

const botaoDe = (v: HTMLVideoElement) => v.closest('.moldura')?.querySelector<HTMLButtonElement>('[data-pausar]') ?? null;

function rotulo(v: HTMLVideoElement) {
  const b = botaoDe(v);
  if (!b) return;
  const tocando = !v.paused;
  b.dataset.estado = tocando ? 'tocando' : 'parado';
  const texto = b.querySelector('[data-texto]');
  if (texto) texto.textContent = (tocando ? b.dataset.rotuloPausar : b.dataset.rotuloTocar) ?? '';
}

function tocar(v: HTMLVideoElement) {
  void v.play().catch(() => rotulo(v));
}

function ligar() {
  const videos = [...document.querySelectorAll<HTMLVideoElement>('video[data-loop]:not([data-ligado])')];
  if (videos.length === 0) return;
  const economia = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
  observer ??= new IntersectionObserver(
    (entradas) => {
      for (const e of entradas) {
        const v = e.target as HTMLVideoElement;
        v.dataset.visivel = e.isIntersecting ? '1' : '';
        if (e.isIntersecting && v.dataset.parado !== '1') tocar(v);
        else if (!v.paused) v.pause();
      }
    },
    { threshold: 0.5 },
  );
  for (const v of videos) {
    const b = botaoDe(v);
    if (!b) continue;
    v.dataset.ligado = '';
    v.controls = false;
    if (reduz.matches || economia) v.dataset.parado = '1';
    v.addEventListener('play', () => rotulo(v));
    v.addEventListener('pause', () => rotulo(v));
    b.hidden = false;
    rotulo(v);
    observer.observe(v);
  }
}

document.addEventListener('click', (e) => {
  const b = (e.target as Element | null)?.closest?.<HTMLButtonElement>('[data-pausar]');
  const v = b?.closest('.moldura')?.querySelector<HTMLVideoElement>('video[data-loop]');
  if (!b || !v) return;
  if (v.paused) {
    delete v.dataset.parado;
    tocar(v);
  } else {
    v.dataset.parado = '1';
    v.pause();
  }
});

// Numa navegação suave, este módulo pode rodar depois do astro:page-load da página nova: liga já.
ligar();
document.addEventListener('astro:page-load', ligar);
document.addEventListener('astro:before-swap', () => {
  observer?.disconnect();
  observer = null;
});

// Módulo (não script global): as constantes daqui não vazam para os outros scripts.
export {};
