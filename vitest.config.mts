import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // tsconfig keeps JSX as "preserve" for Next, so tell the test transform to compile it.
  esbuild: { jsx: 'automatic' },
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
  test: {
    include: ['lib/**/*.test.ts', 'components/**/*.test.tsx'],
    environment: 'node', // component tests opt in with "// @vitest-environment jsdom"
    setupFiles: ['./test/setup.ts'],
    css: false,
  },
});
