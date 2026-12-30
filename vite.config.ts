import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    target: 'es2022',
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        random: resolve(__dirname, 'random/index.html'),
        lottery: resolve(__dirname, 'lottery/index.html'),
        games: resolve(__dirname, 'games/index.html'),
        oracle: resolve(__dirname, 'oracle/index.html'),
        tarot: resolve(__dirname, 'tarot/index.html'),
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/__tests__/*.test.ts'],
  },
});
