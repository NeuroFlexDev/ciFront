import { defineConfig } from 'vitest/config';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    // Each jsdom worker loads the editor/diagram stack. Unbounded workers on
    // many-core machines starve async UI assertions and inflate memory usage.
    maxWorkers: 2,
    include: ['src/**/*.{test,spec}.{ts,tsx,js,jsx}'],
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
});
