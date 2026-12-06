import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://kerimovemil.github.io',
  base: '/historical-coin-collection',
  vite: {
    plugins: [tailwindcss()],
  },
});
