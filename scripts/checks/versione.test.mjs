import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyVersion, checkVersions, readVersion } from '../versione.mjs';

/**
 * E — la versione è una sola.
 *
 * Se un file resta indietro, la build dice una cosa e il manuale un'altra: il
 * test confronta VERSION con package.json, pom, README e documenti, e prova
 * anche che le trasformazioni non tocchino il parent Spring nel pom.
 */
test('E: VERSION è semver e tutti i file portano la stessa versione', () => {
  const version = readVersion();
  assert.match(version, /^\d+\.\d+\.\d+$/);
  assert.deepEqual(checkVersions(), []);
});

test('E: il pom cambia la versione del progetto, non quella del parent Spring', () => {
  const pom = '<parent><artifactId>spring-boot-starter-parent</artifactId><version>4.2.0</version></parent>'
    + '<artifactId>pub_game_BE</artifactId><version>3.1.1</version>';
  const next = applyVersion('apps/backend/pom.xml', pom, '3.2.0');
  assert.match(next, /spring-boot-starter-parent<\/artifactId><version>4\.2\.0<\/version>/);
  assert.match(next, /pub_game_BE<\/artifactId><version>3\.2\.0<\/version>/);
});

test('E: il lock porta la stessa versione in radice e nei due workspace', () => {
  const lock = JSON.stringify({
    name: 'pub-game',
    version: '3.1.1',
    lockfileVersion: 3,
    packages: {
      '': { name: 'pub-game', version: '3.1.1' },
      'apps/frontend': { name: 'pubgame-fe', version: '3.1.1' },
    },
  }, null, 2) + '\n';
  const next = applyVersion('package-lock.json', lock, '3.2.0');
  const parsed = JSON.parse(next);
  assert.equal(parsed.version, '3.2.0');
  assert.equal(parsed.packages[''].version, '3.2.0');
  assert.equal(parsed.packages['apps/frontend'].version, '3.2.0');
  assert.equal(parsed.lockfileVersion, 3);
  assert.equal(next.includes('3.1.1'), false);
});

test('E: il lock con i fine riga di Windows resta identico quando la versione è giusta', () => {
  // Su Windows il lock è scritto in CRLF: riscriverlo in LF lo faceva
  // divergere per intero e `test:sim` diceva «package-lock.json: non porta
  // 3.2.0» anche con i valori giusti.
  const lock = JSON.stringify({
    name: 'pub-game',
    version: '3.2.0',
    lockfileVersion: 3,
    packages: {
      '': { name: 'pub-game', version: '3.2.0' },
      'apps/frontend': { name: 'pubgame-fe', version: '3.2.0' },
    },
  }, null, 2).replace(/\n/g, '\r\n') + '\r\n';

  assert.equal(applyVersion('package-lock.json', lock, '3.2.0'), lock);

  const next = applyVersion('package-lock.json', lock, '3.3.0');
  assert.equal(next.includes('\r\n'), true);
  assert.equal(next.includes('\n\n'), false);
  assert.equal(JSON.parse(next).packages['apps/frontend'].version, '3.3.0');
});

test('E: il Dockerfile aggiorna il tag di esempio, non i nomi delle immagini', () => {
  const dockerfile = '# docker build -t pubgame:3.1.1 .\n# docker build -t pubgame:test .';
  const next = applyVersion('Dockerfile', dockerfile, '3.2.0');
  assert.match(next, /pubgame:3\.2\.0/);
  assert.match(next, /pubgame:test/);
  assert.equal(next.includes('3.1.1'), false);
});

test('E: l\'avvio 8090 lancia il jar della versione giusta', () => {
  const script = 'javaw.exe -jar target\\pub_game_BE-3.1.1.jar --server.port=%PORT%';
  const next = applyVersion('apps/backend/start-8090.cmd', script, '3.2.0');
  assert.match(next, /pub_game_BE-3\.2\.0\.jar/);
  assert.equal(next.includes('3.1.1'), false);
});

test('E: README e documenti seguono la versione senza toccare la data', () => {
  const readme = 'La versione è **3.1.1**.\nPUBGAME_TAG=3.1.1 docker compose up -d';
  const nextReadme = applyVersion('README.md', readme, '3.2.0');
  assert.match(nextReadme, /La versione è \*\*3\.2\.0\*\*\./);
  assert.match(nextReadme, /PUBGAME_TAG=3\.2\.0 docker/);

  const doc = '> **VERSIONE 3.1.1 — 28 novembre 2026.**';
  assert.equal(
    applyVersion('DESCRIZIONE-GIOCO.md', doc, '3.2.0'),
    '> **VERSIONE 3.2.0 — 28 novembre 2026.**',
  );
});
