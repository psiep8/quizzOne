/**
 * Pre-volo: quello che deve essere vero prima di accendere GIOCA.
 *
 * <p>Rete, server e spazio sono controlli bloccanti. Audio e secondo schermo
 * sono avvisi: il beep del Launcher verifica il PC, mentre l'audio TV si può
 * controllare solo dopo aver aperto la TV con GIOCA.</p>
 */

import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { spazioLibero, verificaSpazio } from './archivio.mjs';
import { validaManifest } from './catalogo.mjs';
import { prontoPerGiocare } from './stato.mjs';

const MB = 1024 * 1024;

function check(id, titolo, stato, dettaglio, bloccante) {
  return { id, titolo, stato, dettaglio, bloccante: bloccante ?? (stato === 'errore' || stato === 'manuale') };
}

async function sondaRete({ sito, fetchImpl, timeoutMs }) {
  try {
    const risposta = await fetchImpl(new URL('/api/health', sito), {
      signal: AbortSignal.timeout(timeoutMs),
    });
    const dati = await risposta.json().catch(() => ({}));
    return risposta.ok && dati.status === 'ok'
      ? { ok: true, dettaglio: `Il sito risponde (versione ${dati.version ?? '?'}).` }
      : { ok: false, dettaglio: `Il sito ha risposto ${risposta.status}.` };
  } catch (errore) {
    return { ok: false, dettaglio: `Sito irraggiungibile: ${errore.message}` };
  }
}

async function sondaServer({ porta, fetchImpl, timeoutMs }) {
  try {
    const risposta = await fetchImpl(`http://127.0.0.1:${porta}/health`, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    const dati = await risposta.json().catch(() => ({}));
    return risposta.ok && dati.status === 'ok'
      ? { ok: true, dettaglio: `Server locale sulla porta ${porta}.` }
      : { ok: false, dettaglio: `Il server locale ha risposto ${risposta.status}.` };
  } catch (errore) {
    return { ok: false, dettaglio: `Server locale spento o non raggiungibile: ${errore.message}` };
  }
}

async function sondaTunnel({ host, fetchImpl, timeoutMs }) {
  try {
    const risposta = await fetchImpl(`https://${host}/health`, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    const dati = await risposta.json().catch(() => ({}));
    return risposta.ok && dati.status === 'ok'
      ? { ok: true, dettaglio: `Tunnel raggiungibile su ${host}.` }
      : { ok: false, dettaglio: `Il tunnel ha risposto ${risposta.status}.` };
  } catch (errore) {
    return { ok: false, dettaglio: `Tunnel non raggiungibile: ${errore.message}` };
  }
}

async function sondaMedia({ cartella, fsPromises }) {
  try {
    const voci = await fsPromises.readdir(join(cartella, 'media'));
    const file = voci.filter((voce) => !voce.startsWith('.'));
    return file.length > 0
      ? { ok: true, dettaglio: `${file.length} file multimediali generati.` }
      : { ok: false, dettaglio: 'La cartella media è vuota: le immagini e le mappe si generano dal pannello.' };
  } catch {
    return {
      ok: false,
      dettaglio: 'Nessuna cartella media: il gioco parte, ma immagini e mappe vanno generate prima della serata.',
    };
  }
}

/**
 * Restituisce `{ pronto, checks }`. `pronto` è falso se c'è un errore o una
 * conferma manuale mancante; un avviso (un solo schermo, media assenti) non
 * spegne il gioco ma resta scritto.
 */
export async function preflight({
  manifest,
  stato,
  cartella,
  porta,
  sito,
  conferme = {},
  sonde = {},
  fetchImpl = fetch,
  fsPromises = fs,
  timeoutMs = 6_000,
  spazio = {},
} = {}) {
  const checks = [];
  const validazione = validaManifest(manifest);
  checks.push(
    validazione.ok
      ? check('manifest', 'Manifest', 'ok', `Versione ${manifest.version}, ${manifest.packages.length} pacchetti.`)
      : check('manifest', 'Manifest', 'errore', validazione.problemi.join('; ')),
  );

  const gate = validazione.ok
    ? prontoPerGiocare(stato, manifest)
    : { ok: false, mancanti: ['manifest non valido'] };
  checks.push(
    gate.ok
      ? check('pacchetti', 'Pacchetti', 'ok', 'Tutti i pacchetti obbligatori sono verificati.')
      : check('pacchetti', 'Pacchetti', 'errore', `Mancano o non sono verificati: ${gate.mancanti.join(', ')}.`),
  );

  const rete = sonde.rete ? await sonde.rete() : await sondaRete({ sito, fetchImpl, timeoutMs });
  checks.push(
    rete.ok
      ? check('rete', 'Rete', 'ok', rete.dettaglio)
      : check('rete', 'Rete', 'errore', rete.dettaglio),
  );

  const server = sonde.server ? await sonde.server() : await sondaServer({ porta, fetchImpl, timeoutMs });
  checks.push(
    server.ok
      ? check('server', 'Server di gioco', 'ok', server.dettaglio)
      : check('server', 'Server di gioco', 'errore', server.dettaglio),
  );

  if (sonde.spazio) {
    const esito = await sonde.spazio();
    checks.push(
      esito.ok
        ? check('spazio', 'Spazio disco', 'ok', esito.dettaglio)
        : check('spazio', 'Spazio disco', 'errore', esito.dettaglio),
    );
  } else {
    const libero = await spazioLibero(cartella, fsPromises);
    const stima = verificaSpazio({
      libero,
      richiesti: Number(spazio.richiesti ?? manifest?.totalBytes ?? 0),
      riserva: Number(spazio.riserva ?? 200 * MB),
    });
    checks.push(
      stima.ok === null
        ? check('spazio', 'Spazio disco', 'attenzione', 'Il sistema non espone lo spazio libero: controllalo a mano.', false)
        : stima.ok
          ? check('spazio', 'Spazio disco', 'ok', `Almeno ${(stima.serve / MB).toFixed(0)} MB liberi.`)
          : check('spazio', 'Spazio disco', 'errore', `Servono ${(stima.serve / MB).toFixed(0)} MB, ne mancano ${(stima.manca / MB).toFixed(0)}.`),
    );
  }

  const audioConfermato = Boolean(conferme.audio);
  checks.push(
    audioConfermato
      ? check('audio', 'Prova audio sul PC', 'ok', 'Hai confermato di aver sentito il beep di sistema.')
      : check(
          'audio',
          'Prova audio sul PC',
          'attenzione',
          'Facoltativo: il beep verifica il PC. Controlla l’audio della TV dopo averla aperta con GIOCA.',
          false,
        ),
  );

  const schermi = conferme.schermi;
  checks.push(
    Number.isFinite(schermi) && schermi >= 2
      ? check('schermo', 'Secondo schermo', 'ok', `${schermi} schermi collegati.`, false)
      : check(
          'schermo',
          'Secondo schermo',
          'attenzione',
          'Un solo schermo: la TV e la regia condivideranno la finestra. Per una serata è meglio estendere il desktop.',
          false,
        ),
  );

  const media = sonde.media ? await sonde.media() : await sondaMedia({ cartella, fsPromises });
  checks.push(
    media.ok
      ? check('media', 'Immagini e mappe', 'ok', media.dettaglio, false)
      : check('media', 'Immagini e mappe', 'attenzione', media.dettaglio, false),
  );

  let tunnel = null;
  if (sonde.tunnel) tunnel = await sonde.tunnel();
  else if (conferme.tunnel) tunnel = await sondaTunnel({ host: conferme.tunnel, fetchImpl, timeoutMs });
  checks.push(
    tunnel?.ok
      ? check('tunnel', 'Tunnel per i telefoni', 'ok', tunnel.dettaglio, false)
      : conferme.tunnel
        ? check(
            'tunnel',
            'Tunnel per i telefoni',
            'errore',
            tunnel?.dettaglio ?? 'Il tunnel non risponde: i telefoni fuori dal Wi-Fi restano fuori.',
          )
        : check(
            'tunnel',
            'Tunnel per i telefoni',
            'attenzione',
            'Il tunnel si avvia dopo il server: senza, i telefoni fuori dal Wi-Fi non si collegano.',
            false,
          ),
  );

  const bloccanti = checks.filter((voce) => voce.bloccante);
  return { pronto: bloccanti.length === 0, bloccanti, checks };
}
