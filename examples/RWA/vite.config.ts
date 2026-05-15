import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: { port: 3010, open: true },
  // esnext for top-level await in store.ts (RTK loader resolves before
  // constructing the sync store).
  build: { outDir: 'dist', sourcemap: true, target: 'esnext' },
  esbuild: { target: 'esnext' },
});
