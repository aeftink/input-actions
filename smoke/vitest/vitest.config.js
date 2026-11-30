import { defineConfig } from 'vitest/config';

// No server.deps.inline: installed packages go to Node as-is, which is
// what most users get.
export default defineConfig({ test: { environment: 'jsdom', globals: true } });
