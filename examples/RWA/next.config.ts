import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
  // Workspace packages ship as built CJS/ESM under dist/. Next handles this
  // by default with proper exports, but transpilePackages keeps modern
  // syntax inside workspace symlinks from tripping the bundler.
  transpilePackages: ['@input-actions/core', '@input-actions/timers'],
  // Disable telemetry banner for clarity in CI / dev output.
  experimental: {},
};

export default config;
