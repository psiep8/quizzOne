import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';

import {
  TV_BROWSER_FLAGS,
  apriBrowserTv,
  argomentiTv,
  profiloTv,
  trovaBrowserTv,
} from '../src/tv-browser.mjs';

test('i flag TV sono quelli richiesti da PP-08', () => {
  assert.deepEqual(TV_BROWSER_FLAGS, [
    '--autoplay-policy=no-user-gesture-required',
    '--disable-features=CalculateNativeWinOcclusion',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    '--disable-background-timer-throttling',
  ]);
});

test('il profilo TV è una cartella separata sotto i dati del Launcher', () => {
  assert.equal(profiloTv('/dati/quizzone'), join('/dati/quizzone', 'tv-profile'));
  assert.equal(profiloTv('C:\\Users\\x\\AppData\\Local\\quizzOne').endsWith('tv-profile'), true);
});

test('gli argomenti aprono /tv in modalità app sul profilo e schermo scelti', () => {
  const url = 'http://127.0.0.1:8080/tv?regia=segreto';
  const profilo = '/dati/quizzone/tv-profile';
  const args = argomentiTv({
    url,
    profilo,
    schermo: { x: 1920, y: 0, width: 1920, height: 1080 },
  });

  assert.equal(args[0], `--app=${url}`);
  assert.equal(args[1], `--user-data-dir=${profilo}`);
  for (const flag of TV_BROWSER_FLAGS) assert.ok(args.includes(flag), `manca ${flag}`);
  assert.ok(args.includes('--window-position=1920,0'));
  assert.ok(args.includes('--window-size=1920,1080'));
  assert.ok(args.includes('--start-fullscreen'));
  assert.equal(args.some((arg) => arg.includes('firefox')), false);
});

test('sceglie Chrome prima di Edge e ignora Firefox', () => {
  const winEnv = {
    PROGRAMFILES: 'C:\\Program Files',
    'PROGRAMFILES(X86)': 'C:\\Program Files (x86)',
    LOCALAPPDATA: 'C:\\Users\\regia\\AppData\\Local',
  };
  const chrome = trovaBrowserTv({
    piattaforma: 'win32',
    env: winEnv,
    esiste: (percorso) => /chrome\.exe$/.test(percorso),
  });
  assert.equal(chrome?.nome, 'Chrome');
  assert.match(chrome?.percorso ?? '', /Google[\\/]Chrome[\\/]Application[\\/]chrome\.exe$/);

  const edge = trovaBrowserTv({
    piattaforma: 'win32',
    env: winEnv,
    esiste: (percorso) => /msedge\.exe$/.test(percorso),
  });
  assert.equal(edge?.nome, 'Edge');
  assert.match(edge?.percorso ?? '', /Microsoft[\\/]Edge[\\/]Application[\\/]msedge\.exe$/);

  const linux = trovaBrowserTv({
    piattaforma: 'linux',
    env: { PATH: '/usr/local/bin:/usr/bin' },
    esiste: (percorso) => percorso === '/usr/bin/google-chrome',
  });
  assert.equal(linux?.nome, 'Chrome');

  const firefox = trovaBrowserTv({
    piattaforma: 'linux',
    env: { PATH: '/usr/bin', QUIZZONE_BROWSER_TV: '/usr/bin/firefox' },
    esiste: () => true,
  });
  assert.equal(firefox, null);
});

test('apriBrowserTv avvia il browser staccato con gli argomenti TV', () => {
  const chiamate = [];
  const figlio = { pid: 123, exitCode: null, unref() { this.unrefChiamato = true; } };
  const spawnFinto = (file, args, opzioni) => {
    chiamate.push({ file, args, opzioni });
    return figlio;
  };
  const esito = apriBrowserTv({
    url: 'http://127.0.0.1:8080/tv?regia=segreto',
    cartella: '/dati/quizzone',
    schermo: { x: 0, y: 0, width: 1280, height: 720 },
    piattaforma: 'win32',
    env: { PROGRAMFILES: 'C:\\Program Files' },
    esiste: (percorso) => /chrome\.exe$/.test(percorso),
    spawnImpl: spawnFinto,
  });
  assert.equal(esito.ok, true);
  assert.equal(esito.browser.nome, 'Chrome');
  assert.equal(esito.profilo, join('/dati/quizzone', 'tv-profile'));
  assert.equal(chiamate.length, 1);
  assert.match(chiamate[0].file, /chrome\.exe$/);
  assert.equal(chiamate[0].args[0], '--app=http://127.0.0.1:8080/tv?regia=segreto');
  assert.ok(chiamate[0].args.includes(`--user-data-dir=${join('/dati/quizzone', 'tv-profile')}`));
  for (const flag of TV_BROWSER_FLAGS) assert.ok(chiamate[0].args.includes(flag));
  assert.equal(chiamate[0].opzioni.detached, true);
  assert.equal(chiamate[0].opzioni.stdio, 'ignore');
  assert.equal(figlio.unrefChiamato, true);
});

test('senza Chrome o Edge non inventa un browser (Firefox non va)', () => {
  let spawnChiamato = false;
  const esito = apriBrowserTv({
    url: 'http://127.0.0.1:8080/tv',
    cartella: '/dati/quizzone',
    piattaforma: 'win32',
    env: {},
    esiste: () => false,
    spawnImpl: () => { spawnChiamato = true; },
  });
  assert.equal(esito.ok, false);
  assert.match(esito.motivo, /Chrome|Edge/);
  assert.equal(spawnChiamato, false);
});
