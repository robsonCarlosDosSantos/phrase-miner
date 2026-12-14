import { defineConfig } from 'vitest/config';

// base './': o site funciona em qualquer subpasta (GitHub Pages: /phrase-miner/).
export default defineConfig({
  base: './',
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
