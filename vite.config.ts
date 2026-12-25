import { defineConfig } from 'vite';
import { routeJeton } from './server/jeton.ts';

export default defineConfig({
  plugins: [
    {
      name: 'jeton',
      configureServer: (s) => void s.middlewares.use('/api/jeton', routeJeton),
      configurePreviewServer: (s) => void s.middlewares.use('/api/jeton', routeJeton),
    },
  ],
  preview: { allowedHosts: ['.trycloudflare.com'] }, // le lien temporaire de `npm run telephone`
  build: { chunkSizeWarningLimit: 900 },
});
