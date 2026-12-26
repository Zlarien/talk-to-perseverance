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
      configurePreviewServer(s) {
        s.middlewares.use('/api/jeton', routeJeton);
        // Vite ne connaît pas ce format, et l'iPhone n'ouvre que ce qu'on lui annonce
        s.middlewares.use('/modeles/rover.usdz', (_, reponse, suite) => (reponse.setHeader('Content-Type', 'model/vnd.usdz+zip'), suite()));
      },
    },
  ],
  preview: { allowedHosts: ['.trycloudflare.com'] }, // le lien temporaire de `npm run telephone`
  build: {
    rolldownOptions: { input: ['index.html', 'pourquoi.html', 'en.html', 'why.html'] },
    chunkSizeWarningLimit: 900,
    license: { fileName: 'licences.txt' }, // meshoptimizer, copié dans three, a la sienne dans public/
  },
});
