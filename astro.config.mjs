// @ts-check
import { defineConfig } from 'astro/config';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

// L'impronta dei file della scena, che finisce nel loro indirizzo: quando cambiano, nessun browser usa più quelli vecchi.
const cartella = new URL('./public/scrivania/', import.meta.url), impronta = createHash('sha256');
for (const f of readdirSync(cartella).sort()) impronta.update(f).update(readFileSync(new URL(f, cartella)));
const versione = impronta.digest('hex').slice(0, 10);

// Gli script in linea delle pagine sono ammessi per impronta: la regola sui contenuti sta in public/_headers e qui, a build finita,
// il segnaposto diventa l'elenco delle impronte. Senza segnaposto la build si ferma: una regola vecchia bloccherebbe gli script.
const SEGNAPOSTO = '__IMPRONTE_DEGLI_SCRIPT__';
/** @type {import('astro').AstroIntegration} */
const impronte = {
  name: 'impronte-degli-script',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const trovate = new Set();
      for (const f of readdirSync(dir, { recursive: true })) {
        if (!String(f).endsWith('.html')) continue;
        const pagina = readFileSync(new URL(String(f).replaceAll('\\', '/'), dir), 'utf8').replace(/\r\n?/g, '\n');
        for (const [, attributi, testo] of pagina.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
          // Quelli con un indirizzo e i dati (JSON) non sono script in linea da eseguire.
          if (!testo || /\bsrc\s*=/.test(attributi) || /\btype\s*=\s*["']?application\/(?:ld\+)?json/.test(attributi)) continue;
          trovate.add(`'sha256-${createHash('sha256').update(testo).digest('base64')}'`);
        }
      }
      const regole = new URL('_headers', dir), scritte = readFileSync(regole, 'utf8');
      if (!scritte.includes(SEGNAPOSTO)) throw new Error(`public/_headers non contiene ${SEGNAPOSTO}: le impronte degli script non hanno un posto.`);
      writeFileSync(regole, scritte.replace(SEGNAPOSTO, [...trovate].sort().join(' ')));
    },
  },
};

// Una pagina statica in due lingue: inglese in /, italiano in /it/.
export default defineConfig({
  site: 'https://lorenzozuin.com',
  output: 'static',
  i18n: { defaultLocale: 'en', locales: ['en', 'it'] },
  vite: { define: { __VERSIONE__: JSON.stringify(versione) } },
  build: { inlineStylesheets: 'always' },
  integrations: [impronte],
});
