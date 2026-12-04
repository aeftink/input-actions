import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: { port: 3005, open: true },
  // esnext for top-level await in store.ts (waits for the adapter's dynamic
  // @thi.ng/atom import before constructing the sync store).
  build: { outDir: 'dist', sourcemap: true, target: 'esnext' },
  esbuild: { target: 'esnext' },
});
