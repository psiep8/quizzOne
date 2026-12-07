#!/usr/bin/env node
/**
 * Palata da un clone pulito, senza rete.
 *
 * <p>Gli asset della mappa sono generati e restano fuori da Git, ma gli input
 * sono versionati: l'estratto OSM in `data/caccia/palata/palata.osm`, i luoghi
 * in `luoghi.json` e le quote in `rilievo.json`. Questo comando fissa centro,
 * raggio e slug, quindi lo stesso estratto produce gli stessi byte di
 * `map-tv.png` e `walk.bin`. Overpass e OpenTopoData non vengono interrogati.</p>
 *
 * <p>Uso: `npm run caccia:palata` (o `npm run caccia:palata -- --no-screens`).
 * Gli argomenti in coda passano a `genera.py`.</p>
 */
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..');
const script = join(here, 'genera.py');
const estratto = join('data', 'caccia', 'palata', 'palata.osm');
const impostazioniPath = join(root, 'data', 'caccia', 'impostazioni.json');
const impostazioni = JSON.parse(readFileSync(impostazioniPath, 'utf8'));
const palata = impostazioni.centri?.palata;
if (!palata) {
  console.error(`Manca il centro di Palata in ${impostazioniPath}`);
  process.exit(1);
}

function choosePython() {
  if (process.env.CACCIA_PYTHON) return process.env.CACCIA_PYTHON;
  const portableWin = join(root, '.tools', 'python313', 'python.exe');
  if (process.platform === 'win32' && existsSync(portableWin)) return portableWin;
  return process.platform === 'win32' ? 'python' : 'python3';
}

if (!existsSync(join(root, estratto))) {
  console.error(
    `Estratto OSM mancante: ${estratto}\n` +
      'È versionato insieme al repo: se non c\u2019è, il clone è incompleto.',
  );
  process.exit(1);
}

const args = [
  script,
  'Palata, Campobasso',
  '--slug',
  'palata',
  '--centro',
  `${palata.lon},${palata.lat}`,
  '--raggio',
  String(impostazioni.raggio_m),
  '--osm',
  estratto,
  ...process.argv.slice(2),
];
const command = choosePython();
const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', env: process.env });

if (result.error) {
  console.error(
    `Impossibile avviare ${command}: ${result.error.message}\n` +
      'Installa Python 3.11-3.13 e le dipendenze con: python -m pip install -r requirements.txt',
  );
  process.exit(1);
}
process.exit(result.status ?? 1);
