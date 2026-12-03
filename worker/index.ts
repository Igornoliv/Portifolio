// Worker só de /media/ (wrangler.jsonc: assets.run_worker_first). O resto do site sai direto dos
// arquivos estáticos, sem passar por aqui.
//
// Por quê: os arquivos estáticos dos Workers respondem 200 com o arquivo inteiro a um pedido de
// trecho (Range), e o Safari precisa de 206 para tocar vídeo (documentação da Cloudflare, "Static
// assets › Billing and limitations › Range requests"). Os vídeos são pequenos (até ~1,3 MB), então o
// Worker lê o arquivo inteiro e devolve só o trecho pedido.
//
// As regras de public/_headers não valem para respostas do Worker: elas entram aqui, lidas do mesmo
// arquivo no build, para não haver duas listas.
//
// Custo conhecido (revisão de 02/12/2026): com um Worker presente, pedidos que não são navegação e
// não acham arquivo (robôs atrás de /wp-login.php, por exemplo) também passam por aqui, e tudo isso
// conta na cota de Workers da conta. No plano grátis (100 mil por dia), se a cota acabar, /media/
// responde 429 e os vídeos param. Para um portfólio é improvável. Saída definitiva, se precisar:
// vídeos num bucket R2 com domínio próprio (já responde 206) e este Worker sai.
import cabecalhos from '../public/_headers';
import { aplicarHeaders, lerHeaders, lerTrecho } from './trecho';

interface Env {
  ASSETS: { fetch(req: Request): Promise<Response> };
}

const REGRAS = lerHeaders(cabecalhos);

function comCabecalhos(base: Response, caminho: string, status: number, corpo: BodyInit | null, extra: Record<string, string> = {}): Response {
  const h = new Headers(base.headers);
  aplicarHeaders(REGRAS, caminho, h);
  h.set('Accept-Ranges', 'bytes');
  for (const [k, v] of Object.entries(extra)) h.set(k, v);
  return new Response(corpo, { status, headers: h });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/media/') || (request.method !== 'GET' && request.method !== 'HEAD')) {
      // Fora de /media/ (404 de robôs, ver acima) ou outro método: segue para os estáticos, com o _headers.
      const r = await env.ASSETS.fetch(request);
      const h = new Headers(r.headers);
      aplicarHeaders(REGRAS, url.pathname, h);
      return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
    }

    // Pede o arquivo inteiro aos estáticos (sem Range); repassa os condicionais (If-None-Match etc.).
    const sem = new Headers(request.headers);
    sem.delete('Range');
    sem.delete('If-Range');
    const arquivo = await env.ASSETS.fetch(new Request(url, { method: 'GET', headers: sem }));
    if (arquivo.status !== 200 || arquivo.headers.has('Content-Encoding')) {
      // 304, 404, redirecionamento ou corpo comprimido: segue como veio, com as regras do _headers.
      return comCabecalhos(arquivo, url.pathname, arquivo.status, request.method === 'HEAD' ? null : arquivo.body);
    }

    const corpo = await arquivo.arrayBuffer();
    const tamanho = corpo.byteLength;
    const etag = arquivo.headers.get('ETag');
    const seRange = request.headers.get('If-Range');
    // If-Range diferente do ETag atual: o arquivo mudou, manda inteiro.
    // Range só vale para GET (RFC 9110 §14.2): HEAD recebe os cabeçalhos do arquivo inteiro.
    const range = request.method === 'GET' ? request.headers.get('Range') : null;
    const trecho = seRange && seRange !== etag ? null : lerTrecho(range, tamanho);

    if (trecho === 'fora') {
      return comCabecalhos(arquivo, url.pathname, 416, null, { 'Content-Range': `bytes */${tamanho}`, 'Content-Length': '0' });
    }
    if (!trecho) {
      return comCabecalhos(arquivo, url.pathname, 200, request.method === 'HEAD' ? null : corpo, { 'Content-Length': String(tamanho) });
    }
    const pedaco = corpo.slice(trecho.inicio, trecho.fim + 1);
    return comCabecalhos(arquivo, url.pathname, 206, request.method === 'HEAD' ? null : pedaco, {
      'Content-Range': `bytes ${trecho.inicio}-${trecho.fim}/${tamanho}`,
      'Content-Length': String(pedaco.byteLength),
    });
  },
};
