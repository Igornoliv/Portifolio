/** Tipos do encarte já presos ao esquema dos cases (o `src` de cada peça é um ImageMetadata). */
import type { CaseEntry } from '../../lib/cases';
import type { Encarte, Modulo, PecaMontada } from '../../lib/encarte';

export type DadosDoCase = CaseEntry['data'];
export type ItemGaleria = DadosDoCase['gallery'][number];
export type PecaDoCase = PecaMontada<ItemGaleria>;
export type ModuloDoCase = Modulo<ItemGaleria>;
export type EncarteDoCase = Encarte<ItemGaleria>;

/** Como a peça principal carrega: `alta` = eager + fetchpriority alto (só na primeira tela). */
export type Carga = 'alta' | 'eager' | 'lazy';
