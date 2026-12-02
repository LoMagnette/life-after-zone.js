// `npm start`: les slides (http://localhost:4200) et la démo live (http://localhost:4201), en une commande.
// Deux `ng serve` côte à côte: le chenil est une app à part (il démarre avec zone.js, le deck est zoneless).
// Chaque ligne de log est préfixée par son app; Ctrl-C (ou l'arrêt de l'une) arrête les deux.
import { spawn } from 'node:child_process';

const apps = [
  { name: 'slides', color: 35, args: ['serve', 'angular-2026', '--port', '4200'] },
  { name: 'démo  ', color: 36, args: ['serve', 'chenil'] },
];

let stopping = false;
const children = apps.map(({ name, color, args }) => {
  const child = spawn('ng', args, {
    // npm met node_modules/.bin dans le PATH; sous Windows, ng est un .cmd.
    shell: process.platform === 'win32',
    env: { ...process.env, FORCE_COLOR: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const tag = `\x1b[${color}m[${name}]\x1b[0m `;
  for (const stream of [child.stdout, child.stderr]) {
    let rest = '';
    stream.on('data', (chunk) => {
      const lines = (rest + chunk).split('\n');
      rest = lines.pop() ?? '';
      for (const line of lines) process.stdout.write(tag + line + '\n');
    });
  }
  child.on('exit', (code) => stop(code ?? 0));
  return child;
});

function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) if (child.exitCode === null) child.kill('SIGTERM');
  process.exitCode = code;
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
