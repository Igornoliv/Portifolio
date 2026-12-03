import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { aplicarHeaders, lerHeaders, lerTrecho } from '../../worker/trecho';

describe('lerTrecho (Range de /media/)', () => {
  const T = 1000;
  it('início e fim', () => expect(lerTrecho('bytes=0-99', T)).toEqual({ inicio: 0, fim: 99 }));
  it('o pedido de abertura do Safari (0-1)', () => expect(lerTrecho('bytes=0-1', T)).toEqual({ inicio: 0, fim: 1 }));
  it('sem fim: até o último byte', () => expect(lerTrecho('bytes=900-', T)).toEqual({ inicio: 900, fim: 999 }));
  it('fim além do arquivo é encurtado', () => expect(lerTrecho('bytes=990-5000', T)).toEqual({ inicio: 990, fim: 999 }));
  it('sufixo: os últimos N bytes', () => expect(lerTrecho('bytes=-100', T)).toEqual({ inicio: 900, fim: 999 }));
  it('sufixo maior que o arquivo: o arquivo todo', () => expect(lerTrecho('bytes=-5000', T)).toEqual({ inicio: 0, fim: 999 }));
  it('começo além do fim: 416', () => expect(lerTrecho('bytes=1000-', T)).toBe('fora'));
  it('fim antes do começo: 416', () => expect(lerTrecho('bytes=500-100', T)).toBe('fora'));
  it('sufixo zero: 416', () => expect(lerTrecho('bytes=-0', T)).toBe('fora'));
  it('sem Range, outra unidade, sintaxe ruim ou vários trechos: arquivo inteiro', () => {
    for (const r of [null, '', 'items=0-1', 'bytes=', 'bytes=-', 'bytes=abc', 'bytes=0-1,5-9']) expect(lerTrecho(r, T)).toBeNull();
  });
});

describe('lerHeaders (as regras de public/_headers no Worker)', () => {
  const regras = lerHeaders(readFileSync('public/_headers', 'utf8'));
  it('o vídeo recebe os mesmos cabeçalhos de segurança que o resto do site', () => {
    const h = new Headers();
    aplicarHeaders(regras, '/media/transplanet/manifesto-animatic.mp4', h);
    for (const nome of ['Content-Security-Policy', 'Strict-Transport-Security', 'X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy', 'X-Frame-Options']) {
      expect(h.get(nome), nome).toBeTruthy();
    }
  });
  it('regra de outro caminho não vaza para /media/', () => {
    const h = new Headers();
    aplicarHeaders(regras, '/media/x.mp4', h);
    expect(h.get('Cache-Control')).not.toBe('public, max-age=31536000, immutable');
    const h2 = new Headers();
    aplicarHeaders(regras, '/_astro/a.css', h2);
    expect(h2.get('Cache-Control')).toBe('public, max-age=31536000, immutable');
  });
});
