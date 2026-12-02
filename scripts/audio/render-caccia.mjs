#!/usr/bin/env node
/**
 * Rende i suoni della caccia al tesoro in stile Game Boy.
 *
 * Quattro voci come il DMG: due onde a impulso (12,5% / 25% / 50% di duty),
 * un canale triangolare per il corpo basso e un canale di rumore per i colpi.
 * Tutto è sintetizzato qui, con un seme fisso: due render danno lo stesso
 * file. I wav finiscono in `apps/frontend/public/assets/audio/_src/caccia/`,
 * poi `process-audio.mjs` li normalizza e li codifica in m4a come gli altri
 * effetti.
 *
 * Uso:
 *   node scripts/audio/render-caccia.mjs             # tutti i suoni
 *   node scripts/audio/render-caccia.mjs --only caccia-tesoro-100
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'apps/frontend/public/assets/audio/_src/caccia');
const RATE = 44100;
const TAU = Math.PI * 2;

/** Rumore riproducibile: LFSR a 15 bit, come il canale noise del Game Boy. */
function lfsr(seed = 0x4a3b) {
  let state = seed & 0x7fff;
  return () => {
    const bit = (state ^ (state >> 1)) & 1;
    state = (state >> 1) | (bit << 14);
    return state & 1 ? 1 : -1;
  };
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function buffer(seconds) {
  return new Float32Array(Math.ceil(seconds * RATE));
}

/** Inviluppo a due segmenti: attacco corto, poi discesa fino a zero. */
function envelope(t, length, attack = 0.003, curve = 1.6) {
  if (t < attack) return attack > 0 ? t / attack : 1;
  const left = Math.max(0, 1 - (t - attack) / Math.max(1e-6, length - attack));
  return Math.pow(left, curve);
}

/** Onda a impulso con slide e vibrato: la voce melodica del Game Boy. */
function tone(out, options) {
  const {
    at = 0,
    freq = 440,
    length = 0.1,
    duty = 0.5,
    gain = 0.2,
    attack = 0.003,
    curve = 1.6,
    slide = 1,
    vibrato = 0,
    vibratoRate = 6,
  } = options;
  const start = Math.floor(at * RATE);
  const count = Math.min(Math.floor(length * RATE), out.length - start);
  let phase = 0;
  for (let index = 0; index < count; index += 1) {
    const t = index / RATE;
    const glide = freq * Math.pow(slide, t / Math.max(1e-6, length));
    const wobble = vibrato ? 1 + vibrato * Math.sin(TAU * vibratoRate * t) : 1;
    phase += (glide * wobble) / RATE;
    const raw = phase % 1 < duty ? 1 : -1;
    out[start + index] += raw * envelope(t, length, attack, curve) * gain;
  }
}

/** Canale triangolare: basso rotondo, senza il ronzio dell'onda quadra. */
function triangle(out, options) {
  const {
    at = 0,
    freq = 110,
    length = 0.1,
    gain = 0.25,
    attack = 0.003,
    curve = 1.4,
    slide = 1,
  } = options;
  const start = Math.floor(at * RATE);
  const count = Math.min(Math.floor(length * RATE), out.length - start);
  let phase = 0;
  for (let index = 0; index < count; index += 1) {
    const t = index / RATE;
    phase += (freq * Math.pow(slide, t / Math.max(1e-6, length))) / RATE;
    const p = phase % 1;
    const raw = 4 * Math.abs(p - 0.5) - 1;
    out[start + index] += raw * envelope(t, length, attack, curve) * gain;
  }
}

/** Rumore filtrato: il «tick» dei passi e il colpo sordo del muro. */
function noise(out, options) {
  const {
    at = 0,
    length = 0.05,
    gain = 0.15,
    cutoff = 3000,
    highpass = 0,
    attack = 0.001,
    curve = 2.2,
    seed = 0x4a3b,
  } = options;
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
    out[start + index] += value * envelope(t, length, attack, curve) * gain;
  }
}

/** Piccolo accordo: note in sequenza, ognuna con la sua campana. */
function arpeggio(out, notes, options = {}) {
  const { at = 0, step = 0.09, length = 0.16, gain = 0.18, duty = 0.5, slide = 1 } = options;
  notes.forEach((freq, index) => {
    tone(out, { at: at + index * step, freq, length, gain, duty, slide });
  });
}

/** Un colpo di cassa: triangolo che scende più rumore basso. */
function kick(out, at, gain = 0.35) {
  triangle(out, { at, freq: 150, length: 0.09, gain, slide: 0.45, curve: 2.4 });
  noise(out, { at, length: 0.02, gain: gain * 0.35, cutoff: 900, curve: 3 });
}

/** Piatti e scintillii: rumore aperto, corto. */
function sparkle(out, at, gain = 0.1, length = 0.14) {
  noise(out, { at, length, gain, cutoff: 12000, highpass: 2200, curve: 2.8, seed: 0x1357 });
}

/** Le partiture: ogni funzione riempie il suo buffer. */
const SCORES = {
  'caccia-scelta': {
    seconds: 0.16,
    render(out) {
      tone(out, { at: 0, freq: 880, length: 0.055, duty: 0.25, gain: 0.22 });
      tone(out, { at: 0.06, freq: 1175, length: 0.07, duty: 0.25, gain: 0.2 });
      noise(out, { at: 0.055, length: 0.02, gain: 0.05, cutoff: 8000, highpass: 2400 });
    },
  },
  'caccia-conferma': {
    seconds: 0.62,
    render(out) {
      arpeggio(out, [523.25, 659.25, 783.99, 1046.5], { step: 0.085, length: 0.18, gain: 0.16 });
      triangle(out, { at: 0.34, freq: 261.63, length: 0.24, gain: 0.24 });
      sparkle(out, 0.34, 0.07, 0.2);
    },
  },
  'caccia-passo-1': {
    seconds: 0.09,
    render(out) {
      noise(out, { at: 0, length: 0.045, gain: 0.13, cutoff: 5200, highpass: 1400, seed: 0x11 });
      triangle(out, { at: 0, freq: 156, length: 0.055, gain: 0.2, slide: 0.7 });
    },
  },
  'caccia-passo-2': {
    seconds: 0.1,
    render(out) {
      noise(out, { at: 0, length: 0.05, gain: 0.12, cutoff: 4200, highpass: 1100, seed: 0x2b });
      triangle(out, { at: 0, freq: 131, length: 0.06, gain: 0.2, slide: 0.68 });
    },
  },
  'caccia-muro': {
    seconds: 0.2,
    render(out) {
      triangle(out, { at: 0, freq: 98, length: 0.13, gain: 0.3, slide: 0.55, curve: 2.2 });
      noise(out, { at: 0, length: 0.06, gain: 0.12, cutoff: 700, curve: 2.6, seed: 0x3c });
    },
  },
  'caccia-caldo': {
    seconds: 0.12,
    render(out) {
      tone(out, { at: 0, freq: 1046.5, length: 0.06, duty: 0.25, gain: 0.22 });
      tone(out, { at: 0.06, freq: 1318.5, length: 0.05, duty: 0.125, gain: 0.16 });
    },
  },
  'caccia-tesoro-50': {
    seconds: 0.55,
    render(out) {
      arpeggio(out, [659.25, 783.99, 1046.5], { step: 0.08, length: 0.18, gain: 0.17 });
      sparkle(out, 0.16, 0.06, 0.18);
    },
  },
  'caccia-tesoro-100': {
    seconds: 0.72,
    render(out) {
      arpeggio(out, [523.25, 659.25, 783.99, 1046.5], { step: 0.075, length: 0.19, gain: 0.16 });
      triangle(out, { at: 0.23, freq: 261.63, length: 0.2, gain: 0.2 });
      sparkle(out, 0.23, 0.07, 0.22);
    },
  },
  'caccia-tesoro-200': {
    seconds: 1.05,
    render(out) {
      arpeggio(out, [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568], {
        step: 0.07,
        length: 0.2,
        gain: 0.15,
      });
      triangle(out, { at: 0.42, freq: 196, length: 0.3, gain: 0.24 });
      sparkle(out, 0.42, 0.08, 0.3);
      tone(out, { at: 0.7, freq: 2093, length: 0.16, duty: 0.125, gain: 0.1, vibrato: 0.01 });
    },
  },
  'caccia-x': {
    seconds: 0.95,
    render(out) {
      kick(out, 0, 0.4);
      noise(out, { at: 0.02, length: 0.12, gain: 0.1, cutoff: 1200, curve: 2.4, seed: 0x4d });
      arpeggio(out, [523.25, 659.25, 783.99, 1046.5], { at: 0.13, step: 0.06, length: 0.3, gain: 0.15 });
      triangle(out, { at: 0.26, freq: 261.63, length: 0.38, gain: 0.24 });
      sparkle(out, 0.26, 0.08, 0.3);
    },
  },
  'caccia-via': {
    seconds: 1.15,
    render(out) {
      [392, 523.25, 659.25].forEach((freq, index) => {
        tone(out, { at: index * 0.21, freq, length: 0.13, duty: 0.25, gain: 0.18 });
      });
      tone(out, { at: 0.63, freq: 783.99, length: 0.2, duty: 0.5, gain: 0.2 });
      tone(out, { at: 0.63, freq: 1046.5, length: 0.2, duty: 0.25, gain: 0.12 });
      triangle(out, { at: 0.63, freq: 261.63, length: 0.34, gain: 0.24 });
    },
  },
  'caccia-ultimi10': {
    seconds: 1.08,
    render(out) {
      const at = [0, 0.17, 0.32, 0.46, 0.58, 0.69, 0.79, 0.88];
      at.forEach((start, index) => {
        tone(out, {
          at: start,
          freq: 1320 + index * 55,
          length: 0.055,
          duty: 0.125,
          gain: 0.16,
        });
        if (index % 2 === 0) triangle(out, { at: start, freq: 330, length: 0.08, gain: 0.16 });
      });
    },
  },
  'caccia-fine': {
    seconds: 2.1,
    render(out) {
      arpeggio(out, [523.25, 659.25, 783.99, 1046.5], { step: 0.11, length: 0.22, gain: 0.17 });
      [1046.5, 1318.5, 1568].forEach((freq, index) => {
        tone(out, { at: 0.48, freq, length: 0.9, duty: 0.5, gain: 0.1 - index * 0.015 });
      });
      triangle(out, { at: 0.48, freq: 261.63, length: 1.1, gain: 0.3 });
      triangle(out, { at: 0.48, freq: 392, length: 0.9, gain: 0.18 });
      kick(out, 0.48, 0.32);
      sparkle(out, 0.48, 0.1, 0.6);
      tone(out, { at: 1.5, freq: 2093, length: 0.35, duty: 0.125, gain: 0.08, vibrato: 0.012 });
    },
  },
};

function renderScore(name) {
  const score = SCORES[name];
  const out = buffer(score.seconds);
  score.render(out);

  // Un solo passa-basso morbido in uscita: toglie l'asprezza digitale senza
  // cambiare il carattere a impulsi.
  const alpha = 1 - Math.exp((-TAU * 11000) / RATE);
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
  const path = join(OUT, `${name}.wav`);
  writeFileSync(path, toWav(samples));
  console.log(
    `ok ${name}.wav · ${(samples.length / RATE).toFixed(2)} s · ${(samples.length * 2 / 1024).toFixed(0)} KB`,
  );
}
console.log(`\n${names.length} suoni in ${OUT}`);
console.log('Ora: node scripts/audio/process-audio.mjs');
