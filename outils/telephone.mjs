// npm run telephone : un lien public temporaire, protégé par un code tiré au hasard, pour tester sur un téléphone.
// Se ferme avec Ctrl+C, et tout seul au bout de deux heures. Le panneau ?diag du téléphone est recopié dans telephone.log.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { appendFileSync, writeFileSync } from 'node:fs';
import { renderUnicodeCompact } from 'uqr';
import { preview } from 'vite';

const PORT = 4319;
const JOURNAL = 'telephone.log';
const code = (process.env.CODE_ACCES = randomBytes(9).toString('base64url')); // lu par server/jeton.ts
writeFileSync(JOURNAL, '');

function journal(req, res) {
  let texte = '';
  req.on('data', (morceau) => (texte.length < 2000 ? (texte += morceau) : req.destroy()));
  req.on('end', () => {
    if (req.headers['x-code'] === code) appendFileSync(JOURNAL, `${new Date().toLocaleTimeString('fr-FR')} | ${texte.replace(/\s*\n/g, ' | ')}\n`);
    res.end();
  });
}

await preview({
  preview: { port: PORT, strictPort: true },
  plugins: [{ name: 'journal', configurePreviewServer: (s) => void s.middlewares.use('/api/journal', journal) }],
});

const tunnel = spawn('cloudflared', ['tunnel', '--url', `http://localhost:${PORT}`], { stdio: ['ignore', 'ignore', 'pipe'] });
let montre = false;
tunnel.stderr.on('data', (d) => {
  const adresse = String(d).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)?.[0];
  if (!adresse || montre) return;
  montre = true;
  const lien = `${adresse}/?diag#code=${code}`;
  console.log(`\n${lien}\n\n${renderUnicodeCompact(lien)}`);
});

function fermer() {
  tunnel.kill();
  process.exit();
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, fermer); // SIGHUP : la fenêtre du terminal se ferme
tunnel.on('exit', fermer);
setTimeout(fermer, 2 * 3600e3);
