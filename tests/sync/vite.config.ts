import { defineConfig } from 'vite';

export default defineConfig({
  root: import.meta.dirname,
  // Its own cache, so it never fights with a dev server that is already open.
  cacheDir: '../../node_modules/.cache/vite-sync',
  server: { fs: { allow: ['../..'] } },
  // Known from the start: finding them later would reload the page in the middle of a test.
  optimizeDeps: { include: ['firebase/app', 'firebase/auth', 'firebase/firestore/lite'] },
});
