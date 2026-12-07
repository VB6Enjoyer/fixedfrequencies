import { defineConfig } from 'vitest/config';
import { prerenderShell } from './build/prerender-shell.ts';

export default defineConfig({
  plugins: [prerenderShell()],
  test: {
    environment: 'happy-dom',
    include: ['src/**/*.test.ts', 'build/**/*.test.ts'],
  },
});
