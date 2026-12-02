/** Dispara `case-lido` no Umami uma única vez, quando o sentinela no fim do case entra na tela. */
interface UmamiLike {
  track: (name: string, data?: Record<string, unknown>) => void;
}

const RETRY_MS = 500;
const RETRY_MAX = 20; // ~10 s esperando o Umami carregar

function watchCaseEnd() {
  const sentinel = document.querySelector<HTMLElement>('[data-read-sentinel]');
  const slug = sentinel?.dataset.slug;
  if (!sentinel || !slug || sentinel.dataset.watching || !('IntersectionObserver' in window)) return;
  sentinel.dataset.watching = 'true';

  let visible = false;
  let done = false;
  let retry: number | undefined;

  const stopRetry = () => {
    if (retry !== undefined) window.clearInterval(retry);
    retry = undefined;
  };

  const track = (): boolean => {
    const umami = (window as unknown as { umami?: UmamiLike }).umami;
    if (done || !umami) return done;
    umami.track('case-lido', { slug });
    done = true;
    observer.disconnect();
    stopRetry();
    return true;
  };

  const observer = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    if (!visible) return stopRetry();
    if (track() || retry !== undefined) return;
    // Umami ainda carregando (ou bloqueado) com o fim do case na tela: tenta de novo por ~10 s.
    let tries = 0;
    retry = window.setInterval(() => {
      if (!visible || !sentinel.isConnected || ++tries > RETRY_MAX) return stopRetry();
      track();
    }, RETRY_MS);
  });
  observer.observe(sentinel);
}

// Carga inicial (o módulo pode rodar depois do astro:page-load) e cada navegação do ClientRouter.
watchCaseEnd();
document.addEventListener('astro:page-load', watchCaseEnd);
