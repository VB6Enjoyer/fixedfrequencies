import { defineConfig } from 'vitest/config';
import { prerenderShell } from './build/prerender-shell.ts';

export default defineConfig({
  // Relative paths, so one build works wherever it's served: at the root of a custom domain
  // or in a GitHub Pages project folder (username.github.io/<repository>/), whatever a
  // fork's repository is called. Shared links use the #fragment, so every page load is
  // index.html at the site's root.
  base: './',
  plugins: [prerenderShell()],
  test: {
    environment: 'happy-dom',
    include: ['src/**/*.test.ts', 'build/**/*.test.ts'],
  },
});
