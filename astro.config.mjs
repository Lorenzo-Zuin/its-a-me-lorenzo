// @ts-check
import { defineConfig } from 'astro/config';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';

// L'impronta dei file della scena, che finisce nel loro indirizzo: quando cambiano, nessun browser usa più quelli vecchi.
const cartella = new URL('./public/scrivania/', import.meta.url), impronta = createHash('sha256');
for (const f of readdirSync(cartella).sort()) impronta.update(f).update(readFileSync(new URL(f, cartella)));
const versione = impronta.digest('hex').slice(0, 10);

// Una pagina statica in due lingue: inglese in /, italiano in /it/.
export default defineConfig({
  site: 'https://lorenzozuin.com',
  output: 'static',
  i18n: { defaultLocale: 'en', locales: ['en', 'it'] },
  vite: { define: { __VERSIONE__: JSON.stringify(versione) } },
  build: { inlineStylesheets: 'always' },
});
