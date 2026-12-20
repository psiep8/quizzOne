#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..');
const portable = join(root, '.tools', 'python313', 'python.exe');
const venvCandidates = process.platform === 'win32'
  ? [portable, join(root, '.tools', 'venv-caccia', 'Scripts', 'python.exe')]
  : [join(root, '.tools', 'venv-caccia', 'bin', 'python'), join(root, '.tools', 'venv-caccia', 'Scripts', 'python.exe')];
const locale = venvCandidates.find((candidate) => existsSync(candidate));
const command = process.env.CACCIA_PYTHON
  || locale
  || (process.platform === 'win32' ? 'python' : 'python3');

const result = spawnSync(
  command,
  ['-m', 'unittest', 'discover', '-s', 'scripts/caccia/tests', '-v'],
  { cwd: root, stdio: 'inherit', env: { ...process.env, PYTHONPATH: join(root, 'scripts/caccia') } },
);
if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);
