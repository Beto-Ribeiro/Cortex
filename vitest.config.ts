import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import stylex from '@stylexjs/unplugin';
import path from 'node:path';

export default defineConfig({
  define: {
    __CORTEX_SUPABASE_URL__: JSON.stringify('https://test-project.supabase.co'),
    __CORTEX_SUPABASE_PUBLIC_KEY__: JSON.stringify('test-publishable-key'),
  },
  plugins: [
    stylex.vite({
      devMode: 'off',
      useCSSLayers: true,
    }),
    react(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
  },
});
