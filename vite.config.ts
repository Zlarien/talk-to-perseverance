import { defineConfig } from 'vite';
import { routeJeton } from './server/jeton.ts';

// L'adresse publique, pour les balises d'aperçu de index.html. Vercel la donne ; ailleurs, VITE_SITE=https://... npm run build
const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
process.env.VITE_SITE ??= vercel ? `https://${vercel}` : 'http://localhost:4173';

export default defineConfig({
  plugins: [
    {
      name: 'jeton',
      configureServer: (s) => void s.middlewares.use('/api/jeton', routeJeton),
      configurePreviewServer: (s) => void s.middlewares.use('/api/jeton', routeJeton),
    },
  ],
  preview: { allowedHosts: ['.trycloudflare.com'] }, // le lien temporaire de `npm run telephone`
  build: { chunkSizeWarningLimit: 900, license: { fileName: 'licences.txt' } }, // meshoptimizer, copié dans three, a la sienne dans public/
});
