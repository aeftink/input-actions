import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // Type-aware RuleTester builds a TS program per run; give it headroom.
    testTimeout: 30_000,
  },
});
