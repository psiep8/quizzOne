import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  attendiQuiete,
  decidiQuiete,
  parseCpuStat,
  parseLoadavg,
  percentualeOccupata,
  processiE2E,
} from './quiete.mjs';

test('loadavg e /proc/stat si leggono', () => {
  assert.deepEqual(parseLoadavg('0.04 0.39 3.02 1/528 897598\n'), {
    uno: 0.04,
    cinque: 0.39,
    quindici: 3.02,
  });
  const cpu = parseCpuStat('cpu  10 0 5 85 0 0 0 0 0 0\ncpu0 1 0 1 8 0 0 0 0 0 0\n');
  assert.deepEqual(cpu, { idle: 85, totale: 100 });
  assert.equal(parseCpuStat('intr 1\n'), null);
});

test('la CPU occupata è la differenza fra due campioni', () => {
  assert.equal(percentualeOccupata({ idle: 100, totale: 200 }, { idle: 200, totale: 300 }), 0);
  assert.equal(percentualeOccupata({ idle: 100, totale: 200 }, { idle: 100, totale: 300 }), 100);
  assert.equal(percentualeOccupata({ idle: 100, totale: 200 }, { idle: 150, totale: 300 }), 50);
  assert.equal(percentualeOccupata(null, null), 0);
  assert.equal(percentualeOccupata({ idle: 1, totale: 1 }, { idle: 1, totale: 1 }), 0);
});

test('riconosce solo i processi del banco E2E, non il runner', () => {
  const vivi = processiE2E([
    'node scripts/e2e/backend.mjs',
    'node scripts/e2e/static-server.mjs',
    '/home/peppa/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell --headless',
    'node scripts/e2e/run.mjs full',
    'node scripts/e2e/parallelo.mjs --frame',
    'node scripts/e2e/quiete.mjs',
  ]);
  assert.equal(vivi.length, 3);
});

test('la quiete richiede zero processi E2E, RAM e CPU sotto i limiti', () => {
  assert.equal(decidiQuiete({ busy: 0, ramGb: 5, processi: 0 }).quieta, true);
  assert.equal(decidiQuiete({ busy: 10, ramGb: 5, processi: 2 }).quieta, false);
  assert.equal(decidiQuiete({ busy: 10, ramGb: 1.5, processi: 0 }).quieta, false);
  assert.equal(decidiQuiete({ busy: 60, ramGb: 5, processi: 0 }).quieta, false);
  assert.match(decidiQuiete({ busy: 0, ramGb: 5, processi: 3 }).motivo, /3 processi E2E/);
});

test('attendiQuiete chiude verde dopo due campioni quieti', async () => {
  let tempo = 0;
  let letture = 0;
  const misura = () => {
    letture += 1;
    // Ogni campione aggiunge 100 di idle e 100 di totale: CPU ferma.
    return {
      cpu: { idle: letture * 100, totale: letture * 100 + 100 },
      ramGb: 5,
      processi: 0,
      load: { uno: 0.1 },
    };
  };
  const log = [];
  const esito = await attendiQuiete({
    misura,
    dormi: async (ms) => { tempo += ms; },
    ora: () => tempo,
    campioneMs: 100,
    intervalloMs: 500,
    log: (riga) => log.push(riga),
  });
  assert.equal(esito.quieta, true);
  assert.equal(esito.processi, 0);
  assert.match(log.join('\n'), /macchina ferma/);
});

test('attendiQuiete chiude in timeout senza lanciare, se un processo resta vivo', async () => {
  let tempo = 0;
  const misura = () => ({
    cpu: { idle: 0, totale: 100 },
    ramGb: 5,
    processi: 1,
    load: { uno: 4 },
  });
  const log = [];
  const esito = await attendiQuiete({
    misura,
    dormi: async (ms) => { tempo += ms; },
    ora: () => tempo,
    timeoutMs: 2000,
    campioneMs: 100,
    intervalloMs: 500,
    log: (riga) => log.push(riga),
  });
  assert.equal(esito.quieta, false);
  assert.match(esito.motivo, /processi E2E/);
  assert.match(log.join('\n'), /misuro lo stesso/);
});
