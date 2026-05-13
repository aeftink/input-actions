import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: { port: 3004, open: true },
  // `esnext` is required for top-level await — `src/store.ts` awaits the
  // dynamic Jotai load before creating the adapter.
  build: { outDir: 'dist', sourcemap: true, target: 'esnext' },
  esbuild: { target: 'esnext' },
});
