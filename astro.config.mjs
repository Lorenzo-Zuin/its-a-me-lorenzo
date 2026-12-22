// @ts-check
import { defineConfig } from 'astro/config';

// Una pagina statica: HTML pronto, un solo script per le carte e i giochi.
export default defineConfig({
  site: 'https://lorenzozuin.com',
  output: 'static',
  i18n: { defaultLocale: 'en', locales: ['en', 'it'] },
  build: { inlineStylesheets: 'always' },
});
