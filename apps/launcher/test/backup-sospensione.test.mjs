import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { creaBackup, ruotaBackup } from '../src/backup.mjs';
import { comandoInibizione, creaInibitore } from '../src/sospensione.mjs';

test('il backup copia stato, database e media, e salta ciò che non c’è', async () => {
  const origine = mkdtempSync(join(tmpdir(), 'quizzone-backup-origine-'));
  const destinazione = mkdtempSync(join(tmpdir(), 'quizzone-backup-dest-'));
  try {
    writeFileSync(join(origine, 'stato.json'), '{"v":1}');
    writeFileSync(join(origine, 'manifest.json'), '{"schema":1}');
    mkdirSync(join(origine, 'server', 'data'), { recursive: true });
    writeFileSync(join(origine, 'server', 'data', 'quizzone.mv.db'), 'db');
    mkdirSync(join(origine, 'media'), { recursive: true });
    writeFileSync(join(origine, 'media', 'mappa.png'), 'png');

    const esito = await creaBackup({ origine, destinazione, ora: new Date('2026-12-06T18:30:00.000Z') });
    assert.deepEqual(esito.copiati, ['manifest.json', 'media', 'server/data', 'stato.json']);
    assert.deepEqual(esito.mancanti, ['config.json']);
    assert.ok(existsSync(join(esito.cartella, 'server', 'data', 'quizzone.mv.db')));
    assert.ok(existsSync(join(esito.cartella, 'media', 'mappa.png')));
  } finally {
    rmSync(origine, { recursive: true, force: true });
    rmSync(destinazione, { recursive: true, force: true });
  }
});

test('la rotazione tiene solo i backup più recenti', async () => {
  const destinazione = mkdtempSync(join(tmpdir(), 'quizzone-backup-ruota-'));
  try {
    for (let i = 1; i <= 7; i++) {
      mkdirSync(join(destinazione, `backup-2026-12-0${i}T10-00-00-000Z`));
    }
    const tolti = await ruotaBackup(destinazione, 5);
    assert.deepEqual(tolti, ['backup-2026-12-01T10-00-00-000Z', 'backup-2026-12-02T10-00-00-000Z']);
    assert.equal(readdirSync(destinazione).length, 5);
  } finally {
    rmSync(destinazione, { recursive: true, force: true });
  }
});

test('l’inibizione sospensione non usa sudo e cambia per sistema', () => {
  const win = comandoInibizione({ piattaforma: 'win32', cartella: 'C:/dati' });
  assert.equal(win.binario, 'powershell.exe');
  assert.match(win.percorso, /sospensione\.ps1$/);
  assert.match(win.script, /SetThreadExecutionState/);
  assert.equal(win.args.join(' ').includes('sudo'), false);

  const mac = comandoInibizione({ piattaforma: 'darwin' });
  assert.equal(mac.binario, 'caffeinate');
  assert.deepEqual(mac.args, ['-dimsu']);

  const linux = comandoInibizione({ piattaforma: 'linux' });
  assert.equal(linux.binario, 'systemd-inhibit');
  assert.ok(linux.args.includes('sleep'));
});

test('l’inibitore scrive lo script e spegne il processo', async () => {
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-sospensione-'));
  const comandi = [];
  let processo;
  try {
    const inibitore = creaInibitore({
      piattaforma: 'win32',
      cartella,
      spawnImpl: (binario, args) => {
        comandi.push({ binario, args });
        processo = { pid: 99, exitCode: null, kill() { this.exitCode = 0; } };
        return processo;
      },
      dormi: async () => {},
    });
    const avvio = await inibitore.avvia();
    assert.equal(avvio.pid, 99);
    assert.ok(existsSync(join(cartella, 'sospensione.ps1')));
    assert.equal(comandi[0].binario, 'powershell.exe');
    await inibitore.ferma();
    assert.equal(processo.exitCode, 0);
    assert.equal(inibitore.stato().attivo, false);
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});
