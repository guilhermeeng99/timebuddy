import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative on purpose: the same build works wherever it is served from, today
  // under /timebuddy/, without knowing the address.
  base: './',
  // Two real pages. The default would answer an unknown address with the landing
  // page and hide a broken link that GitHub Pages would show as a 404.
  appType: 'mpa',
  plugins: [react({ compiler: true }), tailwindcss()],
  build: {
    rolldownOptions: { input: ['index.html', 'app/index.html'] },
  },
  test: {
    include: ['{src,scripts}/**/*.test.ts'],
    // Without this Vitest hands theme.test.ts an empty string for the stylesheet.
    css: { include: [/tokens\.css/] },
  },
});
