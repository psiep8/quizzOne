/**
 * Versione di gioco: una sola fonte, `VERSION`.
 *
 * <p>Prima la versione viveva in cinque posti scritti a mano (VERSION, i due
 * package.json, il pom, README, documenti) e bastava dimenticarne uno perché
 * la build dicesse 3.1.1 e il manuale 3.2.0. Qui la propagazione è meccanica e
 * `--check` fallisce se qualcosa diverge.</p>
 *
 * Uso:
 *   node scripts/versione.mjs            # scrive la versione di VERSION nei file
 *   node scripts/versione.mjs --check    # non scrive, esce 1 se qualcosa diverge
 *   node scripts/versione.mjs 3.2.0      # imposta VERSION e propaga
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** I file che devono portare la stessa versione. */
export const VERSION_TARGETS = [
  'package.json',
  // Il lock porta la versione in tre punti (radice, workspace "." e
  // apps/frontend) e `version.spec.ts` la confronta con VERSION: se resta
  // indietro, `npm test` è rosso anche quando i package.json sono giusti.
  'package-lock.json',
  // L'esempio di build nel Dockerfile porta il tag: se resta indietro,
  // `version.spec.ts` lo vede e chi copia quel comando costruisce il tag
  // sbagliato.
  'Dockerfile',
  // L'avvio del backend sulla 8090 lancia un jar col numero di versione nel
  // nome: se resta indietro, il comando parte e non trova il file.
  'apps/backend/start-8090.cmd',
  'apps/frontend/package.json',
  // Il Launcher ha una versione propria mostrata nel pannello: deve seguire
  // quella di gioco, altrimenti il download dal sito mostra un numero vecchio.
  'apps/launcher/package.json',
  'apps/launcher/package-lock.json',
  'apps/launcher/main.mjs',
  'apps/launcher/cli.mjs',
  'apps/launcher/src/diagnostica.mjs',
  'apps/backend/pom.xml',
  'deploy/docker-compose.service.yml',
  'README.md',
  'DESCRIZIONE-GIOCO.md',
  'PRESENTAZIONE-QUIZZONE.md',
  'docs/SETUP-LOCALE.md',
];

export function readVersion(root = ROOT) {
  return readFileSync(resolve(root, 'VERSION'), 'utf8').trim();
}

/** Applica `version` al testo di un file; `null` se il file non ha un punto da aggiornare. */
export function applyVersion(path, text, version) {
  const esatta = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  switch (path) {
    case 'package.json':
    case 'apps/frontend/package.json':
    case 'apps/launcher/package.json':
      return text.replace(/"version"\s*:\s*"[^"]*"/, `"version": "${version}"`);

    case 'package-lock.json':
    case 'apps/launcher/package-lock.json': {
      // Non basta la prima occorrenza: la radice, il workspace "" e
      // apps/frontend hanno ognuno la propria. Il resto del file resta com'è
      // (JSON.stringify(null, 2) riproduce il formato di npm).
      const lock = JSON.parse(text);
      lock.version = version;
      if (lock.packages?.['']) lock.packages[''].version = version;
      if (lock.packages?.['apps/frontend']) lock.packages['apps/frontend'].version = version;
      // Il lock segue i fine riga della macchina che l'ha scritto (qui CRLF):
      // riscriverlo sempre in LF lo farebbe divergere per intero e `--check`
      // direbbe «non porta la versione» anche con i valori giusti.
      const eol = text.includes('\r\n') ? '\r\n' : '\n';
      return JSON.stringify(lock, null, 2).replace(/\n/g, eol) + eol;
    }

    case 'Dockerfile':
      return text.replace(/quizzone:\d+\.\d+\.\d+/g, `quizzone:${version}`);

    case 'apps/backend/start-8090.cmd':
      return text.replace(/quizzone-be-\d+\.\d+\.\d+\.jar/g, `quizzone-be-${version}.jar`);

    case 'apps/launcher/main.mjs':
    case 'apps/launcher/cli.mjs':
      return text.replace(/const VERSIONE = '[^']*';/, `const VERSIONE = '${version}';`);

    case 'apps/launcher/src/diagnostica.mjs':
      return text.replace(/versione = '[^']*'/, `versione = '${version}'`);

    case 'apps/backend/pom.xml':
      // Solo la versione del progetto: quella del parent Spring resta sua.
      return text.replace(
        /(<artifactId>quizzone-be<\/artifactId>\s*<version>)[^<]*(<\/version>)/,
        `$1${version}$2`,
      );

    case 'deploy/docker-compose.service.yml':
      // Il tag di default del compose di servizio: se resta indietro, il
      // server tira su l'immagine vecchia.
      return text.replace(/quizzone:\$\{QUIZZONE_TAG:-[^}]+\}/, `quizzone:\${QUIZZONE_TAG:-${version}}`);

    case 'README.md':
      return text
        .replace(/La versione è \*\*[^*]+\*\*\./, `La versione è **${version}**.`)
        .replace(/QUIZZONE_TAG=[^\s`]+/g, `QUIZZONE_TAG=${version}`);

    case 'DESCRIZIONE-GIOCO.md':
    case 'PRESENTAZIONE-QUIZZONE.md':
      return text.replace(/> \*\*VERSIONE [0-9]+\.[0-9]+\.[0-9]+/, `> **VERSIONE ${version}`);

    case 'docs/SETUP-LOCALE.md':
      return text.replace(/\(versione [0-9]+\.[0-9]+\.[0-9]+\)/, `(versione ${version})`);

    default:
      return null;
  }
}

/** Legge tutti i file e restituisce `{ path, text }`, con l'errore se manca. */
export function readTargets(root = ROOT) {
  return VERSION_TARGETS.map((path) => {
    try {
      return { path, text: readFileSync(resolve(root, path), 'utf8') };
    } catch (error) {
      return { path, text: null, error: String(error.message ?? error) };
    }
  });
}

/** Confronta la versione attesa con quella scritta nei file. */
export function checkVersions(root = ROOT) {
  const version = readVersion(root);
  const errors = [];

  if (!/^\d+\.\d+\.\d+$/.test(version)) {
    errors.push(`VERSION: «${version}» non è semver`);
  }

  for (const entry of readTargets(root)) {
    if (entry.text === null) {
      errors.push(`${entry.path}: non leggibile (${entry.error})`);
      continue;
    }
    const next = applyVersion(entry.path, entry.text, version);
    if (next === null) {
      errors.push(`${entry.path}: nessun punto da aggiornare`);
      continue;
    }
    if (next !== entry.text) {
      errors.push(`${entry.path}: non porta ${version}`);
    }
  }

  const docker = readFileSync(resolve(root, 'docker-compose.yml'), 'utf8');
  if (!docker.includes('${QUIZZONE_TAG:-latest}')) {
    errors.push('docker-compose.yml: QUIZZONE_TAG non è più il punto della versione');
  }

  return errors;
}

/** Scrive `version` in VERSION e in tutti i target. Restituisce i file toccati. */
export function propagate(version, root = ROOT) {
  writeFileSync(resolve(root, 'VERSION'), `${version}\n`, 'utf8');
  const touched = [];

  for (const entry of readTargets(root)) {
    if (entry.text === null) continue;
    const next = applyVersion(entry.path, entry.text, version);
    if (next !== null && next !== entry.text) {
      writeFileSync(resolve(root, entry.path), next, 'utf8');
      touched.push(entry.path);
    }
  }

  return touched;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const check = args.includes('--check');
  const next = args.find((arg) => /^\d+\.\d+\.\d+$/.test(arg));

  if (check) {
    const errors = checkVersions();
    if (errors.length) {
      console.error('VERSIONE — fuori allineamento:');
      for (const error of errors) console.error(`- ${error}`);
      process.exit(1);
    }
    console.log(`VERSIONE — ok: ${readVersion()} in ${VERSION_TARGETS.length} file`);
    process.exit(0);
  }

  const version = next ?? readVersion();
  const touched = propagate(version);
  console.log(`VERSIONE ${version} — aggiornati: ${touched.length ? touched.join(', ') : 'nessun file'}`);
}
