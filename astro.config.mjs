import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  site: 'https://visitmaekampong.com',
  output: 'static',
  session: false,
  build: {
    // Keep each language page as a real folder so Cloudflare Pages serves
    // /th/, /en/ and /zh/ as directory indexes.
    format: 'directory',
  },
  i18n: {
    defaultLocale: 'th',
    locales: ['th', 'en', 'zh'],
    routing: {
      prefixDefaultLocale: true,
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
