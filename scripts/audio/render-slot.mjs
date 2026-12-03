#!/usr/bin/env node
/**
 * Rende i tre suoni del rullo da slot (T-6) con la stessa pipeline degli altri
 * effetti: sintesi deterministica qui, normalizzazione e m4a con
 * `process-audio.mjs`.
 *
 *   slotSpin  — un tick meccanico secco: il *ritmo* lo dà la TV, un tick per
 *               ogni cambio di nome, con la cadenza che rallenta (vedi
 *               `slot-roll.ts`).
 *   slotStop  — il clack del nastro che si ferma sulla scelta.
 *   slotWin   — un jingle breve sulla scelta, diverso dall'ingresso dei bonus.
 *
 * Uso:
 *   node scripts/audio/render-slot.mjs            # tutti e tre
 *   node scripts/audio/render-slot.mjs --only slotStop
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'apps/frontend/public/assets/audio/_src/interface');
const RATE = 44100;
const TAU = Math.PI * 2;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** Rumore riproducibile: due render dello stesso suono danno lo stesso file. */
function lfsr(seed = 0x2545) {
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

function envelope(t, length, attack = 0.002, curve = 2) {
  if (t < attack) return attack > 0 ? t / attack : 1;
  const left = Math.max(0, 1 - (t - attack) / Math.max(1e-6, length - attack));
  return Math.pow(left, curve);
}

/** Onda quadra con inviluppo: il «clac» meccanico del nastro. */
function square(out, { at = 0, freq = 440, length = 0.05, gain = 0.2, curve = 2.4 }) {
  const start = Math.floor(at * RATE);
  const count = Math.min(Math.floor(length * RATE), out.length - start);
  let phase = 0;
  for (let index = 0; index < count; index += 1) {
    const t = index / RATE;
    phase += freq / RATE;
    const raw = phase % 1 < 0.5 ? 1 : -1;
    out[start + index] += raw * envelope(t, length, 0.001, curve) * gain;
  }
}

/** Triangolo: il corpo basso del colpo. */
function triangle(out, { at = 0, freq = 150, length = 0.1, gain = 0.25, slide = 1, curve = 2 }) {
  const start = Math.floor(at * RATE);
  const count = Math.min(Math.floor(length * RATE), out.length - start);
  let phase = 0;
  for (let index = 0; index < count; index += 1) {
    const t = index / RATE;
    phase += (freq * Math.pow(slide, t / Math.max(1e-6, length))) / RATE;
    const raw = 4 * Math.abs((phase % 1) - 0.5) - 1;
    out[start + index] += raw * envelope(t, length, 0.002, curve) * gain;
  }
}

/** Rumore filtrato: il legno del tick e l'aria del clack. */
function noise(out, { at = 0, length = 0.04, gain = 0.15, cutoff = 4000, highpass = 0, curve = 2.6, seed = 0x2545 }) {
  const start = Math.floor(at * RATE);
  const count = Math.min(Math.floor(length * RATE), out.length - start);
  const next = lfsr(seed);
  const lowAlpha = 1 - Math.exp((-TAU * cutoff) / RATE);
  const highAlpha = 1 - Math.exp((-TAU * highpass) / RATE);
  let low = 0;
  let body = 0;
  for (let index = 0; index < count; index += 1) {
    const t = index / RATE;
    const raw = next();
    low += lowAlpha * (raw - low);
    let value = highpass ? raw - low : low;
    if (highpass) {
      body += highAlpha * (value - body);
      value -= body;
    }
    out[start + index] += value * envelope(t, length, 0.001, curve) * gain;
  }
}

const SCORES = {
  /** Tick meccanico: legno più aria tagliata, cortissimo per stare a 55 ms. */
  slotSpin: {
    seconds: 0.09,
    render(out) {
      noise(out, { at: 0, length: 0.028, gain: 0.22, cutoff: 7000, highpass: 2600, curve: 3.2 });
      square(out, { at: 0, freq: 1320, length: 0.02, gain: 0.12, curve: 3 });
      triangle(out, { at: 0, freq: 320, length: 0.03, gain: 0.16, slide: 0.7 });
    },
  },
  /** Clack del nastro che si ferma: due corpi, uno secco e uno che si spegne. */
  slotStop: {
    seconds: 0.32,
    render(out) {
      noise(out, { at: 0, length: 0.05, gain: 0.3, cutoff: 9000, highpass: 2200, curve: 3, seed: 0x3a17 });
      triangle(out, { at: 0, freq: 190, length: 0.14, gain: 0.34, slide: 0.5, curve: 2.6 });
      square(out, { at: 0.004, freq: 780, length: 0.05, gain: 0.14, curve: 2.8 });
      noise(out, { at: 0.05, length: 0.16, gain: 0.09, cutoff: 1200, curve: 2.4, seed: 0x51a9 });
      triangle(out, { at: 0.06, freq: 120, length: 0.2, gain: 0.18, slide: 0.8, curve: 2 });
    },
  },
  /** Jingle della scelta: quattro note che salgono, con la coda che si apre. */
  slotWin: {
    seconds: 1.15,
    render(out) {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, index) => {
        square(out, { at: index * 0.085, freq, length: 0.16, gain: 0.14 });
        triangle(out, { at: index * 0.085, freq: freq / 2, length: 0.2, gain: 0.12 });
      });
      triangle(out, { at: 0.34, freq: 261.63, length: 0.55, gain: 0.22, curve: 1.6 });
      square(out, { at: 0.34, freq: 1318.5, length: 0.4, gain: 0.06, curve: 1.8 });
      noise(out, { at: 0.34, length: 0.3, gain: 0.05, cutoff: 11000, highpass: 2400, curve: 2.2, seed: 0x0d2f });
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
  const gain = 0.92 / peak;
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
  const path = join(OUT, `${name}.wav`);
  writeFileSync(path, toWav(samples));
  console.log(`ok ${name}.wav · ${(samples.length / RATE).toFixed(2)} s · ${((samples.length * 2) / 1024).toFixed(0)} KB`);
}
console.log(`\n${names.length} suoni in ${OUT}`);
console.log('Ora: node scripts/audio/process-audio.mjs --only slotSpin (e gli altri due)');
