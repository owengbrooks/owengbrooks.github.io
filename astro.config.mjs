import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  site: 'https://owengbrooks.github.io',
  integrations: [react()],
  // Emit research.html and cv.html so the URLs from the old site keep working.
  build: { format: 'file' },
  devToolbar: { enabled: false },
});
