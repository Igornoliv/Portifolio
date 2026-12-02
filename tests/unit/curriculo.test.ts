import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { digitalDoCurriculo } from '../../scripts/curriculo-digital.mjs';
import { curriculo } from '../../src/content/curriculo';
import { site } from '../../src/content/site';
import { textosDe } from '../../src/lib/vocabulario';

const pdf = readFileSync('public' + site.curriculo);
const texto = pdf.toString('latin1');
const campo = (nome: string) => {
  const m = [...texto.matchAll(new RegExp('/' + nome + ' <FEFF([0-9A-F]+)>', 'g'))].at(-1)!;
  return Buffer.from(m[1]!, 'hex').swap16().toString('utf16le');
};

describe('currículo', () => {
  it('o PDF foi gerado do conteúdo atual (senão: pnpm build && node scripts/gerar-curriculo.mjs)', () => {
    expect(texto).toContain('/FonteSHA256 (' + (digitalDoCurriculo() as string) + ')');
  });

  it('metadados: título, autor, assunto, palavras-chave, idioma e marcação', () => {
    expect(campo('Title')).toBe(curriculo.titulo);
    expect(campo('Author')).toBe('Igor Oliveira');
    expect(campo('Subject')).toBe(curriculo.assunto);
    expect(campo('Keywords')).toContain('redator');
    expect(texto).toMatch(/\/Lang \(pt-BR\)/);
    expect(texto).toMatch(/\/MarkInfo/);
  });

  it('texto real: fontes com mapa para Unicode e uma imagem só (a foto)', () => {
    expect(texto).toMatch(/\/ToUnicode/);
    expect((texto.match(/\/Subtype \/Image/g) ?? []).length).toBe(1);
    expect(pdf.length).toBeLessThan(1_000_000);
  });

  it('copy: sem travessão, sem telefone escrito e datas no padrão do site', () => {
    for (const [onde, t] of textosDe(curriculo)) {
      expect(t, onde).not.toMatch(/[—–]/);
      expect(t, onde).not.toMatch(/98958|\+55/);
    }
    const mes = '(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)';
    for (const e of curriculo.experiencias) {
      expect(e.periodo).toMatch(new RegExp('^(desde )?' + mes + '(/\\d{4})?( a ' + mes + '/\\d{4})?$'));
      expect(e.cargo, e.cargo).not.toMatch(/\.$/);
    }
  });

  it('só a primeira experiência está em aberto', () => {
    expect(curriculo.experiencias[0]!.periodo).toMatch(/^desde /);
    expect(curriculo.experiencias.slice(1).some((e) => /^desde/.test(e.periodo))).toBe(false);
  });

  it('o link do WhatsApp leva a mensagem pronta', () => {
    const u = new URL(site.whatsapp);
    expect(u.origin + u.pathname).toBe('https://wa.me/5511989588240');
    expect(u.searchParams.get('text')).toMatch(/^Oi, Igor!/);
  });
});
