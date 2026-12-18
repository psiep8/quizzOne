import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, rmSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  fileVerificato,
  riparaPacchetto,
  scaricaFile,
  scaricaPacchetto,
  spazioLibero,
  verificaSpazio,
} from '../src/archivio.mjs';

const CONTENUTO = Buffer.from('0123456789abcdefghijklmnopqrstuvwxyz-ABCDEFGHIJKLMNOPQRSTUVWXYZ');
const SHA = createHash('sha256').update(CONTENUTO).digest('hex');

function serverProva() {
  const stato = { richieste: [], corrotto: false };
  const server = createServer((richiesta, risposta) => {
    stato.richieste.push({ url: richiesta.url, range: richiesta.headers.range ?? null });
    if (richiesta.url === '/resume' && !richiesta.headers.range) {
      risposta.writeHead(200, { 'content-length': String(CONTENUTO.length) });
      risposta.write(CONTENUTO.subarray(0, 10));
      risposta.destroy();
      return;
    }
    if (richiesta.url === '/resume') {
      const da = Number(/bytes=(\d+)-/.exec(richiesta.headers.range)?.[1] ?? 0);
      const parte = CONTENUTO.subarray(da);
      risposta.writeHead(206, {
        'content-range': `bytes ${da}-${CONTENUTO.length - 1}/${CONTENUTO.length}`,
        'content-length': String(parte.length),
      });
      risposta.end(parte);
      return;
    }
    if (richiesta.url === '/corrotto') {
      const dati = stato.corrotto ? CONTENUTO : Buffer.alloc(CONTENUTO.length, 120);
      risposta.writeHead(200, { 'content-length': String(dati.length) });
      risposta.end(dati);
      return;
    }
    if (richiesta.url === '/manca') {
      risposta.writeHead(404).end('no');
      return;
    }
    risposta.writeHead(200, { 'content-length': String(CONTENUTO.length) });
    risposta.end(CONTENUTO);
  });
  return new Promise((risolvi) => {
    server.listen(0, '127.0.0.1', () => {
      const porta = server.address().port;
      risolvi({ stato, base: `http://127.0.0.1:${porta}`, chiudi: () => new Promise((r) => server.close(r)) });
    });
  });
}

test('scarica un file nuovo e verifica lo sha256', async () => {
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-download-'));
  const server = await serverProva();
  try {
    const destinazione = join(cartella, 'core', 'file.bin');
    const avanzamento = [];
    const esito = await scaricaFile({
      url: `${server.base}/ok`,
      destinazione,
      bytes: CONTENUTO.length,
      sha256: SHA,
      onProgress: (dato) => avanzamento.push(dato.ricevuti),
    });
    assert.equal(esito.stato, 'scaricato');
    assert.equal(statSync(destinazione).size, CONTENUTO.length);
    assert.deepEqual(await fileVerificato({ percorso: destinazione, bytes: CONTENUTO.length, sha256: SHA }), { ok: true });
    assert.ok(avanzamento.length > 0);
    assert.equal(avanzamento.at(-1), CONTENUTO.length);
  } finally {
    await server.chiudi();
    rmSync(cartella, { recursive: true, force: true });
  }
});

test('riprende da .part dopo una rete tagliata a metà', async () => {
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-resume-'));
  const server = await serverProva();
  try {
    const destinazione = join(cartella, 'file.bin');
    // Prima risposta: 10 byte e poi la connessione cade. Il server vero non
    // viene toccato; è il downloader che deve conservare il .part.
    let prima = true;
    const fetchImpl = async (url, opzioni = {}) => {
      if (prima && !opzioni.headers?.Range) {
        prima = false;
        return new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(new Uint8Array(CONTENUTO.subarray(0, 10)));
              setTimeout(() => controller.error(new Error('rete tagliata')), 0);
            },
          }),
          { status: 200, headers: { 'content-length': String(CONTENUTO.length) } },
        );
      }
      return fetch(url, opzioni);
    };
    const esito = await scaricaFile({
      url: `${server.base}/resume`,
      destinazione,
      bytes: CONTENUTO.length,
      sha256: SHA,
      fetchImpl,
      dormi: async () => {},
    });
    assert.equal(esito.stato, 'scaricato');
    assert.ok(esito.tentativi >= 2);
    assert.equal(statSync(destinazione).size, CONTENUTO.length);
    // La prima risposta è quella simulata (10 byte); al server arriva solo la
    // ripresa, che deve chiedere esattamente dal byte 10.
    assert.equal(prima, false);
    const richieste = server.stato.richieste.filter((r) => r.url === '/resume');
    assert.equal(richieste.length, 1);
    assert.match(richieste[0].range, /^bytes=10-/);
  } finally {
    await server.chiudi();
    rmSync(cartella, { recursive: true, force: true });
  }
});

test('dopo un riavvio riprende dal .part lasciato sul disco', async () => {
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-riavvio-'));
  const server = await serverProva();
  try {
    const destinazione = join(cartella, 'file.bin');
    mkdirSync(cartella, { recursive: true });
    writeFileSync(`${destinazione}.part`, CONTENUTO.subarray(0, 10));
    const esito = await scaricaFile({
      url: `${server.base}/resume`,
      destinazione,
      bytes: CONTENUTO.length,
      sha256: SHA,
      dormi: async () => {},
    });
    assert.equal(esito.stato, 'scaricato');
    assert.equal(statSync(destinazione).size, CONTENUTO.length);
    assert.match(server.stato.richieste[0].range, /^bytes=10-/);
  } finally {
    await server.chiudi();
    rmSync(cartella, { recursive: true, force: true });
  }
});

test('un file corrotto non diventa mai definitivo', async () => {
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-corrotto-'));
  const server = await serverProva();
  try {
    const destinazione = join(cartella, 'file.bin');
    await assert.rejects(
      () =>
        scaricaFile({
          url: `${server.base}/corrotto`,
          destinazione,
          bytes: CONTENUTO.length,
          sha256: SHA,
          dormi: async () => {},
        }),
      (errore) => errore.code === 'corrotto',
    );
    assert.equal(existsSync(destinazione), false);
    server.stato.corrotto = true;
    const esito = await scaricaFile({
      url: `${server.base}/corrotto`,
      destinazione,
      bytes: CONTENUTO.length,
      sha256: SHA,
      dormi: async () => {},
    });
    assert.equal(esito.stato, 'scaricato');
  } finally {
    await server.chiudi();
    rmSync(cartella, { recursive: true, force: true });
  }
});

test('disco pieno: niente retry infiniti e .part conservato', async () => {
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-spazio-'));
  const server = await serverProva();
  try {
    let richieste = 0;
    const esito = await scaricaFile({
      url: `${server.base}/ok`,
      destinazione: join(cartella, 'file.bin'),
      bytes: CONTENUTO.length,
      sha256: SHA,
      fetchImpl: async (...argomenti) => {
        richieste++;
        return fetch(...argomenti);
      },
      apriScrittura: (percorso) => {
        writeFileSync(percorso, '');
        return {
          write: async () => {
            const errore = new Error('disco pieno');
            errore.code = 'ENOSPC';
            throw errore;
          },
          end: async () => {},
          destroy: () => {},
        };
      },
      dormi: async () => {},
    }).catch((errore) => errore);
    assert.equal(esito.code, 'spazio');
    assert.equal(richieste, 1);
    assert.equal(statSync(join(cartella, 'file.bin.part')).size, 0);
  } finally {
    await server.chiudi();
    rmSync(cartella, { recursive: true, force: true });
  }
});

test('il controllo dello spazio dice quanto manca', () => {
  const poco = verificaSpazio({ libero: 50 * 1024 * 1024, richiesti: 2_000 * 1024 * 1024 });
  assert.equal(poco.ok, false);
  assert.ok(poco.manca > 0);
  const tanto = verificaSpazio({ libero: 50_000 * 1024 * 1024, richiesti: 2_000 * 1024 * 1024 });
  assert.equal(tanto.ok, true);
  assert.equal(verificaSpazio({ libero: null, richiesti: 1 }).ok, null);
});

test('un pacchetto salta i file già validi e ripara solo i guasti', async () => {
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-pacchetto-'));
  const server = await serverProva();
  try {
    const pacchetto = {
      id: 'core',
      files: [
        { path: 'core/a.bin', bytes: CONTENUTO.length, sha256: SHA },
        { path: 'core/b.bin', bytes: CONTENUTO.length, sha256: SHA },
      ],
    };
    mkdirSync(join(cartella, 'core'), { recursive: true });
    writeFileSync(join(cartella, 'core', 'a.bin'), CONTENUTO);
    writeFileSync(join(cartella, 'core', 'b.bin'), 'sbagliato');

    const esito = await scaricaPacchetto({
      pacchetto,
      cartella,
      urlPerFile: () => `${server.base}/ok`,
      dormi: async () => {},
    });
    assert.equal(esito.ok, true);
    assert.equal(server.stato.richieste.filter((r) => r.url === '/ok').length, 1, 'un solo file scaricato');

    writeFileSync(join(cartella, 'core', 'a.bin'), 'guasto');
    const riparazione = await riparaPacchetto({
      pacchetto,
      cartella,
      urlPerFile: () => `${server.base}/ok`,
      dormi: async () => {},
    });
    assert.equal(riparazione.ok, true);
    assert.equal(riparazione.riparati, 1);
    assert.deepEqual(await fileVerificato({ percorso: join(cartella, 'core', 'a.bin'), bytes: CONTENUTO.length, sha256: SHA }), { ok: true });
  } finally {
    await server.chiudi();
    rmSync(cartella, { recursive: true, force: true });
  }
});

test('l’avanzamento del pacchetto è sul totale e non torna indietro a ogni file', async () => {
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-progresso-'));
  const server = await serverProva();
  try {
    const pacchetto = {
      id: 'core',
      files: [
        { path: 'core/a.bin', bytes: CONTENUTO.length, sha256: SHA },
        { path: 'core/b.bin', bytes: CONTENUTO.length, sha256: SHA },
      ],
    };
    const eventi = [];
    const esito = await scaricaPacchetto({
      pacchetto,
      cartella,
      urlPerFile: () => `${server.base}/ok`,
      dormi: async () => {},
      onProgress: (dato) => eventi.push(dato),
    });
    assert.equal(esito.ok, true);
    assert.ok(eventi.length > 0);
    const totale = CONTENUTO.length * 2;
    assert.ok(
      eventi.every((evento) => evento.totali === totale),
      'ogni evento deve dichiarare il totale del pacchetto',
    );
    for (let i = 1; i < eventi.length; i++) {
      assert.ok(eventi[i].ricevuti >= eventi[i - 1].ricevuti, 'avanzamento monotono');
    }
    assert.equal(eventi.at(-1).ricevuti, totale);
  } finally {
    await server.chiudi();
    rmSync(cartella, { recursive: true, force: true });
  }
});

test('spazioLibero legge il filesystem senza inventare numeri', async () => {
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-statfs-'));
  try {
    const libero = await spazioLibero(cartella);
    assert.ok(libero === null || libero > 0);
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});
