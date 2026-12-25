// npm run telephone : un lien public temporaire, protégé par un code tiré au hasard, pour tester sur un téléphone.
// Se ferme avec Ctrl+C, et tout seul au bout de deux heures.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import qr from 'qrcode-terminal';

const PORT = '4319';
const code = randomBytes(9).toString('base64url');
const page = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', PORT, '--strictPort'], {
  env: { ...process.env, CODE_ACCES: code },
  stdio: 'inherit',
});
const tunnel = spawn('cloudflared', ['tunnel', '--url', `http://localhost:${PORT}`], { stdio: ['ignore', 'ignore', 'pipe'] });

let montre = false;
tunnel.stderr.on('data', (d) => {
  const adresse = String(d).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)?.[0];
  if (!adresse || montre) return;
  montre = true;
  const lien = `${adresse}/?diag#code=${code}`;
  console.log(`\n${lien}\n`);
  qr.generate(lien, { small: true });
});

function fermer() {
  page.kill();
  tunnel.kill();
  process.exit();
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, fermer); // SIGHUP : la fenêtre du terminal se ferme
page.on('exit', fermer);
tunnel.on('exit', fermer);
setTimeout(fermer, 2 * 3600e3);
