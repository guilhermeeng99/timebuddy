import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { type Plugin, runnerImport } from 'vite';
import { defineConfig } from 'vitest/config';

/** Writes the landing page into its HTML file, so it reads without JavaScript. */
const landingPage: Plugin = {
  name: 'timebuddy:landing-page',
  transformIndexHtml: {
    // Before Vite reads the file, so the images and links it finds there are built too.
    order: 'pre',
    // Loaded on each request, not at the top: a change shows up on reload, and a
    // mistake in the page does not stop the tests and the app from starting.
    async handler(html) {
      if (!html.includes('<!--body-->')) return html;
      const page = await runnerImport<typeof import('./src/site/page')>('./src/site/page.ts');
      return page.module.fillPage(html);
    },
  },
};

/** Sends the city list in its compact form, 3 KB smaller. The code imports it as usual. */
const packedCities: Plugin = {
  name: 'timebuddy:packed-cities',
  enforce: 'pre',
  resolveId: (source, importer) =>
    source === './cities.json' && importer?.endsWith('/src/cities/catalog.ts')
      ? '\0packed-cities'
      : null,
  async load(id) {
    if (id !== '\0packed-cities') return null;
    const file = resolve('src/cities/cities.json');
    this.addWatchFile(file);
    const { pack } = (
      await runnerImport<typeof import('./src/cities/pack')>('./src/cities/pack.ts')
    ).module;
    const cities = JSON.stringify(pack(JSON.parse(readFileSync(file, 'utf8'))));
    return `import { unpack } from '/src/cities/pack.ts'; export default unpack(${cities});`;
  },
};

export default defineConfig({
  // Relative on purpose: the same build works wherever it is served from, today
  // under /timebuddy/, without knowing the address.
  base: './',
  // Real pages only. The default would answer an unknown address with the landing
  // page and hide a broken link that GitHub Pages would show as a 404.
  appType: 'mpa',
  plugins: [packedCities, landingPage, react({ compiler: true }), tailwindcss()],
  build: {
    // Every browser that runs this knows modulepreload, and it weighs on the first load.
    modulePreload: { polyfill: false },
    rolldownOptions: { input: ['index.html', 'app/index.html'] },
  },
  test: {
    include: ['{src,scripts}/**/*.test.ts'],
    // Without this Vitest hands theme.test.ts an empty string for the stylesheet.
    css: { include: [/tokens\.css/] },
  },
});
