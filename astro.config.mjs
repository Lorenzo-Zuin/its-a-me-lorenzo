// @ts-check
import { defineConfig } from 'astro/config';

// Una pagina statica in due lingue: inglese in /, italiano in /it/.
export default defineConfig({
  site: 'https://lorenzozuin.com',
  output: 'static',
  i18n: { defaultLocale: 'en', locales: ['en', 'it'] },
  build: { inlineStylesheets: 'always' },
});
