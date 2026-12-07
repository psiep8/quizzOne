#!/usr/bin/env node
/**
 * Passo «mappa Caccia» del setup: cerca un luogo, sceglie il centro e genera
 * la mappa con la stessa superficie di Palata.
 *
 * <p>La superficie non si tocca da qui: sta in `data/caccia/impostazioni.json`
 * (3,46 km², raggio 1050 m) ed è quella collaudata. Il centro si può passare a
 * mano — `lat,lon`, come lo mostrano le mappe — oppure lasciare alla
 * geocodifica del generatore. Dopo la generazione il centro effettivo viene
 * scritto nelle impostazioni, così il comando è ripetibile.</p>
 *
 * <p>Uso:</p>
 * <pre>
 * npm run caccia:configura -- "Palata, Campobasso"
 * npm run caccia:configura -- "Roma, Piazza Navona" --centro 41.8992,12.4731
 * npm run caccia:configura -- "Bologna" --slug bologna --no-screens
 * </pre>
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..');
const impostazioniPath = join(root, 'data', 'caccia', 'impostazioni.json');
const generatorePath = join(here, 'genera.mjs');

function argomento(nome) {
  const indice = process.argv.indexOf(nome);
  return indice >= 0 ? process.argv[indice + 1] : '';
}

function flag(nome) {
  return process.argv.includes(nome);
}

export function leggiImpostazioni(percorso = impostazioniPath) {
  const dati = JSON.parse(readFileSync(percorso, 'utf8'));
  const raggio = Number(dati?.raggio_m);
  const superficie = Number(dati?.superficie_km2);
  if (!Number.isFinite(raggio) || raggio < 80) {
    throw new Error(`${percorso}: raggio_m non valido`);
  }
  if (!Number.isFinite(superficie) || superficie <= 0) {
    throw new Error(`${percorso}: superficie_km2 non valida`);
  }
  if (!dati.centri || typeof dati.centri !== 'object') {
    throw new Error(`${percorso}: manca "centri"`);
  }
  return dati;
}

/** `lat,lon` (come nelle mappe) -> `lon,lat` (come lo vuole il generatore). */
export function centroLatLon(valore) {
  const pezzi = String(valore ?? '').split(',').map((pezzo) => pezzo.trim());
  if (pezzi.length !== 2) throw new Error('Il centro deve essere lat,lon.');
  const lat = Number(pezzi[0]);
  const lon = Number(pezzi[1]);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    throw new Error('La latitudine deve stare fra -90 e 90.');
  }
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
    throw new Error('La longitudine deve stare fra -180 e 180.');
  }
  return { lat, lon };
}

export function slugDaNome(nome) {
  return String(nome ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'mappa';
}

function genera(args) {
  const esito = spawnSync(process.execPath, [generatorePath, ...args], {
    cwd: root,
    stdio: 'inherit',
    env: process.env,
  });
  if (esito.error) {
    throw new Error(`Impossibile avviare il generatore: ${esito.error.message}`);
  }
  return esito.status ?? 1;
}

function leggiManifest(slug, out) {
  const percorso = join(out, slug, 'manifest.json');
  if (!existsSync(percorso)) return null;
  try {
    return JSON.parse(readFileSync(percorso, 'utf8'));
  } catch {
    return null;
  }
}

function scriviCentro(impostazioni, slug, nome, centro) {
  impostazioni.centri[slug] = {
    nome,
    lat: Number(centro.lat.toFixed(7)),
    lon: Number(centro.lon.toFixed(7)),
  };
  writeFileSync(impostazioniPath, `${JSON.stringify(impostazioni, null, 2)}\n`, 'utf8');
}

function main() {
  const primo = process.argv[2] ?? '';
  const nome = primo && !primo.startsWith('--') ? primo : '';
  if (!nome) {
    console.error('Uso: npm run caccia:configura -- "Città, Provincia" [--centro lat,lon] [--slug nome]');
    return 1;
  }

  let impostazioni;
  try {
    impostazioni = leggiImpostazioni();
  } catch (errore) {
    console.error(`MAPPA — ${errore.message}`);
    return 1;
  }

  const slug = argomento('--slug') || slugDaNome(nome.split(',')[0]);
  const centro = argomento('--centro');
  const out = argomento('--out') ? resolve(argomento('--out')) : join(root, 'apps', 'frontend', 'public', 'assets', 'treasure-hunt');
  const raggio = String(impostazioni.raggio_m);

  let centroLat = null;
  let centroLon = null;
  if (centro) {
    try {
      const punto = centroLatLon(centro);
      centroLat = punto.lat;
      centroLon = punto.lon;
    } catch (errore) {
      console.error(`MAPPA — ${errore.message}`);
      return 1;
    }
  }

  const args = [
    nome,
    '--slug', slug,
    '--raggio', raggio,
    '--out', out,
    ...(centroLat !== null ? ['--centro', `${centroLon},${centroLat}`] : []),
    ...(argomento('--osm') ? ['--osm', argomento('--osm')] : []),
    ...(flag('--no-screens') ? ['--no-screens'] : []),
    ...(flag('--no-rilievo') ? ['--no-rilievo'] : []),
  ];

  console.log(
    `MAPPA — ${nome}: superficie statica ${impostazioni.superficie_km2} km² · raggio ${raggio} m`,
  );
  console.log(
    centroLat !== null
      ? `MAPPA — centro scelto: ${centroLat},${centroLon} (lat,lon)`
      : 'MAPPA — centro: geocodifica del luogo (o densità dell\'abitato)',
  );

  const codice = genera(args);
  if (codice !== 0) return codice;

  const manifest = leggiManifest(slug, out);
  const effettivo = manifest?.source?.center;
  if (effettivo && Number.isFinite(Number(effettivo.lat)) && Number.isFinite(Number(effettivo.lon))) {
    scriviCentro(impostazioni, slug, nome.split(',')[0].trim() || nome, {
      lat: Number(effettivo.lat),
      lon: Number(effettivo.lon),
    });
    console.log(`MAPPA — centro salvato in ${impostazioniPath}`);
  } else {
    console.log('MAPPA — centro effettivo non letto dal manifest: impostazioni invariate.');
  }

  console.log('\nProssimo passo: rigenera il frontend e il kit, poi il Launcher scarica la mappa.');
  console.log('  npm run build:prod && npm run kit:pacchetto');
  return 0;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) process.exit(main());
