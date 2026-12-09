#!/usr/bin/env node
/**
 * Rampes tonali e gradienti dei temi (T-1).
 *
 * <p>Per ognuno degli 8 temi scrive in `styles.css` sette toni (`--tone-1` …
 * `--tone-7`) e tre gradienti statici (`--grad-bg`, `--grad-surface`,
 * `--grad-accent`). I toni sono interpolati dal fondo del tema alla sua carta,
 * in luce lineare: la rampa resta regolare anche sui temi scuri.</p>
 *
 * <p>I gradienti sono sottili per costruzione: due stop, differenza di
 * luminosità entro il 12%, nessun terzo stop chiaro. Lo script è idempotente:
 * sostituisce i token che ha già scritto.</p>
 *
 * Uso: `node scripts/temi-toni.mjs` (scrive) · `--check` (verifica soltanto).
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const STYLES = resolve(here, '..', 'apps', 'frontend', 'src', 'styles.css');

const TEMI = [
  ['editorial-acid', ':root'],
  ['sabbia', 'html[data-theme="sabbia"]'],
  ['arctic-noir', 'html[data-theme="arctic-noir"]'],
  ['deep-ocean', 'html[data-theme="deep-ocean"]'],
  ['kpop-aesthetic', 'html[data-theme="kpop-aesthetic"]'],
  ['neon-cyberpunk', 'html[data-theme="neon-cyberpunk"]'],
  ['sunset-pop', 'html[data-theme="sunset-pop"]'],
  ['premium-gold', 'html[data-theme="premium-gold"]'],
];

const TONI = 7;

/** Coppie di testo e fondo che l'app usa davvero. Ognuna deve restare >= 4.5. */
const COPPIE = [
  ['ink', 'bg-0', 'testo TV sul fondo'],
  ['coal', 'paper', 'testo sul foglio'],
  ['coal', 'paper-hi', 'testo sul foglio alto'],
  ['paper-hi', 'coal', 'testo sui bottoni scuri'],
  ['acid-ink', 'paper', 'accento acido sul foglio'],
  ['tomato-ink', 'paper', 'accento pomodoro sul foglio'],
  ['cobalt-ink', 'paper', 'accento cobalto sul foglio'],
  ['mustard-ink', 'paper', 'accento senape sul foglio'],
  ['mint-ink', 'paper', 'accento menta sul foglio'],
  ['on-acid', 'acid', 'testo sul fondo acido'],
  ['on-tomato', 'tomato', 'testo sul fondo pomodoro'],
  ['on-cobalt', 'cobalt', 'testo sul fondo cobalto'],
  ['on-mustard', 'mustard', 'testo sul fondo senape'],
  ['on-coal', 'coal', 'testo sul carbone'],
  ['on-mint', 'mint', 'testo sul fondo menta'],
];

function hex(value) {
  const clean = value.trim().replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
}

function toHex([r, g, b]) {
  return `#${[r, g, b].map((c) => Math.round(Math.max(0, Math.min(255, c))).toString(16).padStart(2, '0')).join('')}`;
}

function lineare(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function srgb(c) {
  const v = c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
  return v * 255;
}

function mix(a, b, t) {
  return a.map((c, i) => srgb(lineare(c) * (1 - t) + lineare(b[i]) * t));
}

/** Luminanza relativa WCAG. */
export function luminanza([r, g, b]) {
  return 0.2126 * lineare(r) + 0.7152 * lineare(g) + 0.0722 * lineare(b);
}

export function contrasto(a, b) {
  const la = luminanza(a);
  const lb = luminanza(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function token(blocco, nome) {
  const match = blocco.match(new RegExp(`--${nome}:\\s*([^;]+);`));
  return match ? match[1].trim() : null;
}

function righeTema(slug, blocco) {
  const fondo = token(blocco, 'bg-0');
  const fondoAlto = token(blocco, 'bg-1') ?? fondo;
  const carta = token(blocco, 'paper-hi') ?? token(blocco, 'paper');
  const accento = token(blocco, 'acid');
  if (!fondo || !carta || !accento) {
    throw new Error(`${slug}: manca --bg-0, --paper-hi o --acid`);
  }
  const scuro = hex(fondo);
  const chiaro = hex(carta);
  const acc = hex(accento);
  const toni = [];
  for (let i = 1; i <= TONI; i += 1) {
    toni.push(toHex(mix(scuro, chiaro, (i - 1) / (TONI - 1))));
  }
  const accChiaro = toHex(mix(acc, [255, 255, 255], 0.1));
  const accScuro = toHex(mix(acc, [0, 0, 0], 0.1));
  return [
    ...toni.map((valore, i) => `--tone-${i + 1}: ${valore};`),
    // Il fondo scena varia solo tra i due gradini del tema (bg-1 → bg-0):
    // differenza di luminosità dentro il 12%, nessun salto carta/fondo.
    `--grad-bg: linear-gradient(180deg, ${fondoAlto.trim()} 0%, ${fondo.trim()} 100%);`,
    `--grad-surface: linear-gradient(180deg, ${toni[6]} 0%, ${toni[5]} 100%);`,
    `--grad-accent: linear-gradient(180deg, ${accChiaro} 0%, ${accScuro} 100%);`,
  ];
}

/** Trova il blocco di un selettore e i suoi estremi nel file. */
function bloccoDi(testo, selettore) {
  const inizio = testo.indexOf(selettore);
  if (inizio < 0) return null;
  // Il selettore può stare su più righe (`sabbia`, `desert-heritage`): conta
  // solo la prima graffa che lo segue.
  const apre = testo.indexOf('{', inizio);
  const chiude = testo.indexOf('\n}', apre);
  if (chiude < 0) return null;
  return { apre, chiude, corpo: testo.slice(apre + 1, chiude) };
}

function aggiorna(testo, selettore, slug) {
  const blocco = bloccoDi(testo, selettore);
  if (!blocco) throw new Error(`blocco non trovato: ${selettore}`);
  const pulito = blocco.corpo
    .split('\n')
    .filter((riga) => !/^\s*--(tone-\d|grad-(bg|surface|accent)):/.test(riga))
    .join('\n')
    .replace(/\s*$/, '');
  const nuove = righeTema(slug, blocco.corpo)
    .map((riga) => `  ${riga}`)
    .join('\n');
  const corpo = `${pulito}\n\n  /* T-1: rampa di 7 toni e gradienti sottili (eccezione B7 in DESIGN.md). */\n${nuove}\n`;
  return testo.slice(0, blocco.apre + 1) + corpo + testo.slice(blocco.chiude);
}

function leggiTok(blocco) {
  const out = {};
  for (const m of blocco.matchAll(/--([\w-]+):\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}

function risolvi(tok, nome, visti = new Set()) {
  if (visti.has(nome)) return null;
  visti.add(nome);
  const valore = tok[nome];
  if (!valore) return null;
  const alias = valore.match(/^var\(--([\w-]+)\)$/);
  if (alias) return risolvi(tok, alias[1], visti);
  return /^#[0-9a-f]{3,8}$/i.test(valore) ? hex(valore) : null;
}

function verifica(testo) {
  const problemi = [];
  const radice = bloccoDi(testo, ':root');
  const base = radice ? leggiTok(radice.corpo) : {};
  for (const [slug, selettore] of TEMI) {
    const blocco = bloccoDi(testo, selettore);
    if (!blocco) {
      problemi.push(`${slug}: blocco mancante`);
      continue;
    }
    for (let i = 1; i <= TONI; i += 1) {
      if (!token(blocco.corpo, `tone-${i}`)) problemi.push(`${slug}: manca --tone-${i}`);
    }
    for (const nome of ['grad-bg', 'grad-surface', 'grad-accent']) {
      if (!token(blocco.corpo, nome)) problemi.push(`${slug}: manca --${nome}`);
    }
    const tok = { ...base, ...leggiTok(blocco.corpo) };
    for (const [testoNome, fondoNome, etichetta] of COPPIE) {
      const a = risolvi(tok, testoNome);
      const b = risolvi(tok, fondoNome);
      if (!a || !b) {
        problemi.push(`${slug}: ${etichetta}: token mancante`);
        continue;
      }
      const rapporto = contrasto(a, b);
      if (rapporto < 4.5) problemi.push(`${slug}: ${etichetta} ${rapporto.toFixed(2)} < 4.5`);
    }
  }
  return problemi;
}

function main() {
  const soloVerifica = process.argv.includes('--check');
  const testo = readFileSync(STYLES, 'utf8');
  if (soloVerifica) {
    const problemi = verifica(testo);
    if (problemi.length) {
      console.error(problemi.join('\n'));
      process.exit(1);
    }
    console.log(`temi: ${TEMI.length} completi, ${COPPIE.length} coppie di testo >= 4.5`);
    return;
  }
  let aggiornato = testo;
  for (const [slug, selettore] of TEMI) aggiornato = aggiorna(aggiornato, selettore, slug);
  const problemi = verifica(aggiornato);
  if (problemi.length) {
    console.error(problemi.join('\n'));
    process.exit(1);
  }
  writeFileSync(STYLES, aggiornato, 'utf8');
  console.log(`styles.css: ${TEMI.length} temi × ${TONI} toni + 3 gradienti`);
}

main();
