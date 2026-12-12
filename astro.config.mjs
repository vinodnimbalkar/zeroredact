// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://zeroredact.com',
  output: 'static',
  integrations: [react(), sitemap()],
  vite: {
    optimizeDeps: {
      exclude: ['pdfjs-dist'],
    },
    ssr: {
      noExternal: ['nanostores', '@nanostores/react'],
    },
  },
});