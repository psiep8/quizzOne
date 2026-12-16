#!/usr/bin/env node
/**
 * Backup del database della serata.
 *
 * Copia il file H2 in `backups/` con data e ora nel nome. Va lanciato **prima**
 * di aprire la TV e **dopo** aver chiuso il backend, così il file non è in
 * scrittura.
 *
 *   npm run db:backup            # backup con timestamp (DB più recente in apps/backend/data)
 *   npm run db:backup -- --list  # elenca i backup presenti
 *   node scripts/backup-db.mjs --source=percorso/quizzone.mv.db
 *
 * Supporta i profili con file diversi (`quizzone.mv.db`, `quizzone-prod.mv.db`,
 * `quizzone-test-night.mv.db`, ...): senza `--source` sceglie il `.mv.db` più
 * recente nella cartella dati.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

const dataDir = resolve('apps/backend/data');
const backupDir = resolve('backups');

if (process.argv.includes('--list')) {
  if (!existsSync(backupDir)) {
    console.log('nessun backup');
    process.exit(0);
  }
  for (const name of readdirSync(backupDir).sort()) {
    const { size } = statSync(join(backupDir, name));
    console.log(`${name}  ${(size / 1024 / 1024).toFixed(1)} MB`);
  }
  process.exit(0);
}

const sourceArg = process.argv.find((arg) => arg.startsWith('--source='))?.slice('--source='.length)
  || process.env.DB_FILE
  || '';
let source = sourceArg ? resolve(sourceArg) : '';
if (!source && existsSync(dataDir)) {
  const files = readdirSync(dataDir)
    .filter((name) => name.endsWith('.mv.db'))
    .map((name) => ({ path: join(dataDir, name), mtimeMs: statSync(join(dataDir, name)).mtimeMs }))
    .sort((a, b) => b.mtimeMs - a.mtimeMs);
  source = files[0]?.path || '';
}

if (!source || !existsSync(source)) {
  const found = existsSync(dataDir)
    ? readdirSync(dataDir).filter((name) => name.endsWith('.mv.db')).join(', ') || 'nessuno'
    : 'cartella assente';
  console.error(`nessun database da salvare (cercato in ${dataDir}: ${found}; usa --source=percorso)`);
  process.exit(1);
}

mkdirSync(backupDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const target = join(backupDir, `quizzone-${stamp}.mv.db`);
copyFileSync(source, target);

const size = statSync(target).size;
console.log(`backup: ${target} (${(size / 1024 / 1024).toFixed(1)} MB) da ${basename(source)}`);
