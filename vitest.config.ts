import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  // Resolves the `@/*` alias from tsconfig so tests import modules the same way
  // the app does.
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
  resolve: {
    alias: {
      // `server-only` throws when imported outside a React Server Component.
      // Vitest is neither, so it is stubbed — the guard is a build-time
      // contract, not behaviour under test.
      'server-only': new URL('./tests/stubs/server-only.ts', import.meta.url).pathname,
    },
  },
});
