#!/usr/bin/env node
/**
 * Controllo delle foto locali della banca Celebrità.
 *
 * Ogni persona di `celebrita-ambiti.json` deve avere in `media-it.json` un
 * file `/media/people/<slug>.jpg|png|jpeg` e quel file deve esistere in
 * `static/media/people/` con più di 2 KB. Controlla anche che nessun file
 * resti orfano e che ogni foto abbia una riga nei crediti.
 *
 * `media-it.json` e le foto sono locali (gitignorati): se la banca non c'è,
 * il controllo lo dice e non fallisce, così la CI resta verde.
 *
 * Uso:
 *   node scripts/checks/foto-celebrita.mjs
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const questions = join(root, 'apps', 'backend', 'src', 'main', 'resources', 'questions');
const ambitiPath = join(questions, 'celebrita-ambiti.json');
const mediaPath = join(questions, 'media-it.json');
const fotoDir = join(root, 'apps', 'backend', 'src', 'main', 'resources', 'static', 'media', 'people');
const creditsPath = join(root, 'docs', 'CREDITI-IMMAGINI-CELEBRITA.md');
const MIN_BYTES = 2048;
const ESTENSIONI = /\.(jpe?g|png|webp)$/i;

function fold(value) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function slug(value) {
  return fold(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const ambiti = JSON.parse(readFileSync(ambitiPath, 'utf8'));
const persone = (ambiti.persone ?? []).map((row) => row.nome);

if (!existsSync(mediaPath)) {
  console.log(`Banca locale assente (${mediaPath}): controllo foto saltato.`);
  console.log('Generala con: node scripts/banche/genera-volti.mjs');
  process.exit(0);
}

const media = JSON.parse(readFileSync(mediaPath, 'utf8'));
const perNome = new Map((media.people ?? []).map((person) => [fold(person.name), person]));
const errori = [];

const usati = new Set();
for (const nome of persone) {
  const person = perNome.get(fold(nome));
  if (!person) {
    errori.push(`${nome}: non è in media-it.json`);
    continue;
  }
  const file = String(person.file ?? '').trim();
  if (!file.startsWith('/media/people/')) {
    errori.push(`${nome}: file «${file || 'vuoto'}» non è in /media/people/`);
    continue;
  }
  const base = file.split('/').pop();
  if (!ESTENSIONI.test(base)) {
    errori.push(`${nome}: «${base}» non è un'immagine`);
    continue;
  }
  if (base !== `${slug(nome)}${base.slice(base.lastIndexOf('.'))}`) {
    errori.push(`${nome}: «${base}» non segue lo slug «${slug(nome)}»`);
  }
  usati.add(base);
  const percorso = join(fotoDir, base);
  if (!existsSync(percorso)) {
    errori.push(`${nome}: manca il file ${base}`);
    continue;
  }
  const bytes = statSync(percorso).size;
  if (bytes <= MIN_BYTES) errori.push(`${nome}: ${base} è troppo piccolo (${bytes} byte)`);
}

if (!existsSync(fotoDir)) {
  errori.push(`manca la cartella ${fotoDir}`);
} else {
  for (const base of readdirSync(fotoDir)) {
    if (ESTENSIONI.test(base) && !usati.has(base)) errori.push(`${base}: file senza persona in banca`);
  }
}

if (existsSync(creditsPath)) {
  const crediti = new Set(
    readFileSync(creditsPath, 'utf8')
      .split('\n')
      .filter((line) => line.startsWith('| ') && !line.startsWith('| Persona') && !line.startsWith('| ---'))
      .map((line) => fold(line.split('|')[1].trim())),
  );
  for (const nome of persone) {
    if (!crediti.has(fold(nome))) errori.push(`${nome}: nessuna riga nei crediti`);
  }
}

if (errori.length) {
  console.error(`Foto locali: ${errori.length} problemi su ${persone.length} persone.`);
  for (const errore of errori) console.error(`  - ${errore}`);
  process.exit(1);
}

console.log(`Foto locali: ${persone.length} persone, ${usati.size} file, nessun problema.`);
