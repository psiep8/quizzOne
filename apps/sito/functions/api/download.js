import {
  ErroreHttp,
  chiaveR2,
  erroreHttp,
  fileNelManifest,
  kitRevocato,
  leggiKit,
  leggiManifest,
  leggiManifestDa,
  percorsoSicuro,
  releaseDaManifest,
  releaseValido,
  tipoContenuto,
  verificaDownload,
} from '../_lib/core.js';

/**
 * GET /api/download?kit&device&path&e&s
 *
 * Il link è firmato e scade. Il percorso deve stare nel manifest, oppure
 * essere un file del Launcher (`launcher/…`), che non è un pacchetto del gioco.
 * Supporta Range: il Launcher scarica a pezzi e riprende.
 */
export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const kitCode = String(url.searchParams.get('kit') || '').toUpperCase();
    const deviceId = String(url.searchParams.get('device') || '').toLowerCase();
    const percorso = percorsoSicuro(url.searchParams.get('path'));
    if (!percorso) throw new ErroreHttp(400, 'Percorso non valido', 'percorso');

    await verificaDownload(env, kitCode, deviceId, url.searchParams.get('e'), url.searchParams.get('s'));

    const kit = await leggiKit(env, kitCode);
    if (!kit) throw new ErroreHttp(404, 'Kit non trovato.', 'kit');
    if (kitRevocato(kit)) throw new ErroreHttp(403, 'Questo kit è sospeso.', 'revocato');

    const launcher = percorso.startsWith('launcher/');
    const releaseRichiesta = String(url.searchParams.get('release') || '').trim();
    if (releaseRichiesta && !releaseValido(releaseRichiesta)) {
      throw new ErroreHttp(400, 'Release non valida', 'release');
    }

    let manifest = null;
    if (!launcher) {
      manifest = await leggiManifest(env);
      if (releaseRichiesta && releaseRichiesta !== releaseDaManifest(manifest)) {
        manifest = await leggiManifestDa(env, `${releaseRichiesta}/manifest.json`, {
          status: 404,
          code: 'release',
          messaggio: 'Release non trovata.',
        });
      }
      if (!fileNelManifest(manifest, percorso)) {
        throw new ErroreHttp(404, 'File non presente nel kit.', 'file');
      }
    }

    const chiave = launcher
      ? percorso
      : chiaveR2(manifest, percorso, releaseRichiesta || releaseDaManifest(manifest));
    const intervallo = request.headers.get('range');
    let oggetto;
    try {
      oggetto = await env.KIT.get(chiave, intervallo ? { range: request.headers } : undefined);
    } catch {
      throw new ErroreHttp(416, 'Intervallo non valido', 'range');
    }
    if (!oggetto) throw new ErroreHttp(404, 'File non trovato.', 'file');

    const nome = percorso.split('/').pop().replace(/["\r\n]/g, '');
    const intestazioni = new Headers({
      'content-type': tipoContenuto(percorso),
      'cache-control': 'private, no-store',
      'accept-ranges': 'bytes',
      'content-disposition': `attachment; filename="${nome}"`,
      'x-content-type-options': 'nosniff',
    });
    if (oggetto.httpEtag) intestazioni.set('etag', oggetto.httpEtag);
    if (intervallo && oggetto.range) {
      const inizio = oggetto.range.offset;
      const fine = inizio + oggetto.range.length - 1;
      intestazioni.set('content-range', `bytes ${inizio}-${fine}/${oggetto.size}`);
      intestazioni.set('content-length', String(oggetto.range.length));
      return new Response(oggetto.body, { status: 206, headers: intestazioni });
    }
    intestazioni.set('content-length', String(oggetto.size));
    return new Response(oggetto.body, { status: 200, headers: intestazioni });
  } catch (errore) {
    return erroreHttp(errore);
  }
}
