import { defineConfig, devices } from '@playwright/test';
import { AUTH, FIRESTORE, PROJECT } from './emulators';

const PORT = 5611;

/** Needs the Firebase emulators. docs/firebase_setup.md says how to run it. */
export default defineConfig({
  testDir: '.',
  outputDir: '../../test-results/sync',
  // They share the emulators, and never the people.
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  reporter: 'list',
  use: { baseURL: `http://127.0.0.1:${PORT}`, ...devices['Desktop Chrome'] },
  webServer: {
    command: `npx vite --config vite.config.ts --host 127.0.0.1 --port ${PORT} --strictPort`,
    cwd: import.meta.dirname,
    url: `http://127.0.0.1:${PORT}`,
    env: { VITE_FIREBASE_EMULATORS: [PROJECT, AUTH, FIRESTORE].join(',') },
    reuseExistingServer: false,
  },
});
