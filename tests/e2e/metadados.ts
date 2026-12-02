/**
 * Leitura da estrutura dos arquivos de imagem, para provar que saem sem EXIF, GPS, XMP, IPTC nem
 * C2PA. Lê os blocos do formato em vez de procurar texto nos bytes: as letras "GPS" ou "Exif"
 * aparecem por acaso dentro de imagem comprimida, e a busca por substring falhava em arquivo limpo.
 * Cada função devolve a lista de problemas (vazia = limpo).
 */

const fourcc = (b: Buffer, i: number) => b.toString('latin1', i, i + 4);

/** WebP: só blocos de imagem no RIFF (nada de EXIF, XMP nem ICCP). */
export function problemasWebp(b: Buffer): string[] {
  if (fourcc(b, 0) !== 'RIFF' || fourcc(b, 8) !== 'WEBP') return ['não é um WebP'];
  const ok = ['VP8 ', 'VP8L', 'VP8X', 'ALPH', 'ANIM', 'ANMF'];
  const erros: string[] = [];
  for (let i = 12; i + 8 <= b.length; ) {
    const tipo = fourcc(b, i);
    const tamanho = b.readUInt32LE(i + 4);
    if (!ok.includes(tipo)) erros.push(`bloco ${JSON.stringify(tipo)}`);
    i += 8 + tamanho + (tamanho % 2);
  }
  return erros;
}

interface Caixa {
  tipo: string;
  ini: number;
  fim: number;
}

function caixas(b: Buffer, ini: number, fim: number): Caixa[] {
  const lista: Caixa[] = [];
  for (let i = ini; i + 8 <= fim; ) {
    let tamanho = b.readUInt32BE(i);
    const tipo = fourcc(b, i + 4);
    let cabeca = 8;
    if (tamanho === 1) {
      tamanho = Number(b.readBigUInt64BE(i + 8));
      cabeca = 16;
    } else if (tamanho === 0) tamanho = fim - i;
    if (tamanho < cabeca || i + tamanho > fim) break;
    lista.push({ tipo, ini: i + cabeca, fim: i + tamanho });
    i += tamanho;
  }
  return lista;
}

/**
 * AVIF (ISOBMFF): no topo, só ftyp, meta, mdat e free; dentro do meta, nada de uuid nem jumb (C2PA);
 * entre os itens (iinf), nada de Exif nem mime (o XMP entra como item mime).
 */
export function problemasAvif(b: Buffer): string[] {
  const topo = caixas(b, 0, b.length);
  if (topo[0]?.tipo !== 'ftyp') return ['não é um AVIF'];
  const erros: string[] = [];
  for (const c of topo) if (!['ftyp', 'meta', 'mdat', 'free', 'skip'].includes(c.tipo)) erros.push(`caixa ${JSON.stringify(c.tipo)} no topo`);
  const meta = topo.find((c) => c.tipo === 'meta');
  if (!meta) return [...erros, 'sem meta'];
  // meta é FullBox: 4 bytes de versão e flags antes dos filhos.
  for (const c of caixas(b, meta.ini + 4, meta.fim)) {
    if (['uuid', 'jumb', 'c2pa'].includes(c.tipo)) erros.push(`caixa ${JSON.stringify(c.tipo)} no meta`);
    if (c.tipo !== 'iinf') continue;
    const versao = b[c.ini]!;
    const primeiro = c.ini + 4 + (versao === 0 ? 2 : 4);
    for (const infe of caixas(b, primeiro, c.fim)) {
      if (infe.tipo !== 'infe') continue;
      const v = b[infe.ini]!;
      if (v < 2) continue;
      const pos = infe.ini + 4 + (v === 2 ? 2 : 4) + 2;
      const tipoItem = fourcc(b, pos);
      if (['Exif', 'mime', 'uri '].includes(tipoItem)) erros.push(`item ${JSON.stringify(tipoItem)}`);
    }
  }
  return erros;
}

/** PNG: nada de eXIf, de texto (tEXt, zTXt, iTXt, onde mora o XMP) nem de caBX (C2PA). */
export function problemasPng(b: Buffer): string[] {
  if (b.toString('latin1', 1, 4) !== 'PNG') return ['não é um PNG'];
  const proibidos = ['eXIf', 'tEXt', 'zTXt', 'iTXt', 'caBX'];
  const erros: string[] = [];
  for (let i = 8; i + 12 <= b.length; ) {
    const tamanho = b.readUInt32BE(i);
    const tipo = fourcc(b, i + 4);
    if (proibidos.includes(tipo)) erros.push(`bloco ${JSON.stringify(tipo)}`);
    i += 12 + tamanho;
  }
  return erros;
}

/** JPEG: nada de APP1 (EXIF, XMP), APP11 (JUMBF, C2PA) nem APP13 (IPTC), até o início da imagem. */
export function problemasJpeg(b: Buffer): string[] {
  if (b[0] !== 0xff || b[1] !== 0xd8) return ['não é um JPEG'];
  const erros: string[] = [];
  for (let i = 2; i + 4 <= b.length; ) {
    if (b[i] !== 0xff) break;
    const marca = b[i + 1]!;
    if (marca === 0xda) break;
    const tamanho = b.readUInt16BE(i + 2);
    if ([0xe1, 0xeb, 0xed].includes(marca)) erros.push(`APP${marca - 0xe0}`);
    i += 2 + tamanho;
  }
  return erros;
}

/** Escolhe o leitor pela assinatura do arquivo. */
export function problemasImagem(b: Buffer): string[] {
  if (fourcc(b, 0) === 'RIFF') return problemasWebp(b);
  if (fourcc(b, 4) === 'ftyp') return problemasAvif(b);
  if (b.toString('latin1', 1, 4) === 'PNG') return problemasPng(b);
  if (b[0] === 0xff && b[1] === 0xd8) return problemasJpeg(b);
  return ['formato desconhecido'];
}

/** Tags que o ffmpeg grava e que não contam nada de quem filmou nem de onde. */
export const TAGS_DE_VIDEO_OK = ['encoder', 'language', 'handler_name', 'vendor_id', 'major_brand', 'minor_version', 'compatible_brands', 'duration'];
