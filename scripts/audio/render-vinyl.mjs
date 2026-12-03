#!/usr/bin/env node
/**
 * Rende i due suoni del giradischi della Musica (T-2).
 *
 *   musicaScratchIn  — la testina che scende sul solco: tonfo, crepitio e un
 *                      breve scratch. Parte con il brano, non lo copre.
 *   musicaScratchOut — fine ascolto: un tic-tic di solco e il sollevamento.
 *
 * Sintesi deterministica (seme fisso), poi `process-audio.mjs` normalizza e
 * codifica in m4a come gli altri effetti.
 *
 * Uso:
 *   node scripts/audio/render-vinyl.mjs
 *   node scripts/audio/render-vinyl.mjs --only musicaScratchOut
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'apps/frontend/public/assets/audio/_src/gioco');
const RATE = 44100;
const TAU = Math.PI * 2;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function lfsr(seed = 0x6d2b) {
  let state = seed & 0x7fff;
  return () => {
    const bit = (state ^ (state >> 1)) & 1;
    state = (state >> 1) | (bit << 14);
    return state & 1 ? 1 : -1;
  };
}

function buffer(seconds) {
  return new Float32Array(Math.ceil(seconds * RATE));
}

function envelope(t, length, attack = 0.004, curve = 2) {
  if (t < attack) return attack > 0 ? t / attack : 1;
  const left = Math.max(0, 1 - (t - attack) / Math.max(1e-6, length - attack));
  return Math.pow(left, curve);
}

/** Corpo basso del tonfo (la puntina che tocca). */
function thump(out, { at = 0, freq = 62, length = 0.18, gain = 0.35, slide = 0.7 }) {
  const start = Math.floor(at * RATE);
  const count = Math.min(Math.floor(length * RATE), out.length - start);
  let phase = 0;
  for (let index = 0; index < count; index += 1) {
    const t = index / RATE;
    phase += (freq * Math.pow(slide, t / Math.max(1e-6, length))) / RATE;
    out[start + index] += Math.sin(TAU * phase) * envelope(t, length, 0.002, 2.4) * gain;
  }
}

/** Crepitio del solco: rumore banda alta a impulsi irregolari ma ripetibili. */
function crackle(out, { at = 0, length = 0.3, gain = 0.08, density = 26, seed = 0x1f3d }) {
  const next = lfsr(seed);
  const step = Math.max(1, Math.floor(RATE / density));
  const start = Math.floor(at * RATE);
  const count = Math.min(Math.floor(length * RATE), out.length - start);
  for (let index = 0; index < count; index += 1) {
    if (index % step !== 0) continue;
    const raw = next();
    if (raw < 0) continue;
    const t = index / RATE;
    const burst = Math.min(count - index, Math.floor(0.004 * RATE));
    for (let inner = 0; inner < burst; inner += 1) {
      const decay = 1 - inner / burst;
      out[start + index + inner] += next() * decay * gain;
    }
    if (t > length) break;
  }
}

/** Scratch breve: rumore filtrato con la velocità che sale e scende. */
function scratch(out, { at = 0, length = 0.16, gain = 0.16, seed = 0x7a11 }) {
  const next = lfsr(seed);
  const start = Math.floor(at * RATE);
  const count = Math.min(Math.floor(length * RATE), out.length - start);
  let low = 0;
  for (let index = 0; index < count; index += 1) {
    const t = index / RATE;
    const p = t / Math.max(1e-6, length);
    // Il filtro si apre al centro dello scratch e si richiude: «wip».
    const cutoff = 600 + 5200 * Math.sin(Math.PI * p);
    const alpha = 1 - Math.exp((-TAU * cutoff) / RATE);
    low += alpha * (next() - low);
    const shape = Math.sin(Math.PI * p);
    out[start + index] += low * shape * gain;
  }
}

const SCORES = {
  musicaScratchIn: {
    seconds: 0.62,
    render(out) {
      thump(out, { at: 0, freq: 58, length: 0.16, gain: 0.34, slide: 0.62 });
      crackle(out, { at: 0.01, length: 0.45, gain: 0.07, density: 34, seed: 0x1f3d });
      scratch(out, { at: 0.02, length: 0.13, gain: 0.14, seed: 0x7a11 });
      scratch(out, { at: 0.16, length: 0.1, gain: 0.09, seed: 0x51ab });
    },
  },
  musicaScratchOut: {
    seconds: 0.78,
    render(out) {
      // Tre tic del solco che finisce, poi la testina che si alza.
      [0, 0.085, 0.17].forEach((at, index) => {
        thump(out, { at, freq: 150 + index * 20, length: 0.045, gain: 0.16, slide: 0.8 });
        crackle(out, { at, length: 0.05, gain: 0.05, density: 60, seed: 0x2000 + index });
      });
      crackle(out, { at: 0.2, length: 0.3, gain: 0.05, density: 18, seed: 0x44c1 });
      // Sollevamento: rumore che sale, senza tonfo.
      scratch(out, { at: 0.3, length: 0.22, gain: 0.11, seed: 0x2b7d });
      thump(out, { at: 0.52, freq: 96, length: 0.12, gain: 0.12, slide: 0.9 });
    },
  },
};

function renderScore(name) {
  const score = SCORES[name];
  const out = buffer(score.seconds);
  score.render(out);

  const alpha = 1 - Math.exp((-TAU * 12000) / RATE);
  let low = 0;
  let peak = 1e-6;
  for (let index = 0; index < out.length; index += 1) {
    low += alpha * (out[index] - low);
    out[index] = low;
    peak = Math.max(peak, Math.abs(low));
  }
  const gain = 0.9 / peak;
  const fade = Math.floor(0.004 * RATE);
  for (let index = 0; index < out.length; index += 1) {
    const tail = Math.min(1, (out.length - index) / fade);
    out[index] = clamp(out[index] * gain * tail, -1, 1);
  }
  return out;
}

function toWav(samples) {
  const data = Buffer.alloc(44 + samples.length * 2);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + samples.length * 2, 4);
  data.write('WAVE', 8);
  data.write('fmt ', 12);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(RATE, 24);
  data.writeUInt32LE(RATE * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((sample, index) => {
    data.writeInt16LE(Math.round(clamp(sample, -1, 1) * 32767), 44 + index * 2);
  });
  return data;
}

const only = process.argv.indexOf('--only');
const wanted = only >= 0 ? process.argv[only + 1] : undefined;
const names = Object.keys(SCORES).filter((name) => !wanted || name === wanted);
if (names.length === 0) {
  console.error(`Nessun suono corrisponde a «${wanted}».`);
  process.exit(1);
}

mkdirSync(OUT, { recursive: true });
for (const name of names) {
  const samples = renderScore(name);
  writeFileSync(join(OUT, `${name}.wav`), toWav(samples));
  console.log(`ok ${name}.wav · ${(samples.length / RATE).toFixed(2)} s`);
}
console.log(`\n${names.length} suoni in ${OUT}`);
