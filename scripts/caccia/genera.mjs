#!/usr/bin/env node
/**
 * Ponte npm -> generatore Python.
 *
 * Su questa macchina il Python di sistema può essere più nuovo dei wheel
 * disponibili; se esiste `.tools/python313/python.exe` (portable, ignorato da
 * Git) usiamo quello. Altrimenti CACCIA_PYTHON, poi python/python3.
 */
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..');
const script = join(here, 'genera.py');

function choosePython() {
  if (process.env.CACCIA_PYTHON) return { command: process.env.CACCIA_PYTHON, prefix: [] };
  const portableWin = join(root, '.tools', 'python313', 'python.exe');
  if (process.platform === 'win32' && existsSync(portableWin)) {
    return { command: portableWin, prefix: [] };
  }
  return { command: process.platform === 'win32' ? 'python' : 'python3', prefix: [] };
}

const { command, prefix } = choosePython();
const result = spawnSync(command, [...prefix, script, ...process.argv.slice(2)], {
  cwd: root,
  stdio: 'inherit',
  env: process.env,
});

if (result.error) {
  console.error(
    `Impossibile avviare ${command}: ${result.error.message}\n` +
      'Installa Python 3.11-3.13 e le dipendenze con: python -m pip install -r requirements.txt',
  );
  process.exit(1);
}
process.exit(result.status ?? 1);
