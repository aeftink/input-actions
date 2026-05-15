import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: { port: 3009, open: true },
  // esnext for top-level await in store.ts (waits for the adapter's dynamic
  // @reduxjs/toolkit import before constructing the sync store).
  build: { outDir: 'dist', sourcemap: true, target: 'esnext' },
  esbuild: { target: 'esnext' },
});
