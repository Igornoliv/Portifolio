import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Sincroniza as content collections antes dos testes.
 * `astro sync` grava o data store em node_modules/.astro (modo build), mas o
 * `astro:content` rodando dentro do Vitest (modo serve) lê .astro/data-store.json.
 */
export default function setup() {
  execFileSync(process.execPath, [resolve('node_modules/astro/astro.js'), 'sync'], {
    stdio: 'ignore',
  });
  mkdirSync('.astro', { recursive: true });
  copyFileSync('node_modules/.astro/data-store.json', '.astro/data-store.json');
}
