import {
  DOWNLOAD_SECONDI,
  ErroreHttp,
  dispositivoPresente,
  erroreHttp,
  firmaDownload,
  json,
  kitRevocato,
  leggiKit,
  leggiManifestDa,
  releaseDaManifest,
  releaseValido,
  verificaDispositivo,
} from '../_lib/core.js';

/**
 * GET /api/manifest?kit=ABC123&device=…&token=…&os=windows&arch=x64
 * Restituisce l'elenco dei file e una firma valida 15 minuti per scaricarli.
 */
export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const kitCode = String(url.searchParams.get('kit') || '').toUpperCase();
    const deviceId = String(url.searchParams.get('device') || '').toLowerCase();
    const token = String(url.searchParams.get('token') || '');
    const os = String(url.searchParams.get('os') || '').toLowerCase();
    const arch = String(url.searchParams.get('arch') || '').toLowerCase();
    const kit = await leggiKit(env, kitCode);
    if (!kit) throw new ErroreHttp(404, 'Kit non trovato.', 'kit');
    if (kitRevocato(kit)) throw new ErroreHttp(403, 'Questo kit è sospeso.', 'revocato');
    await verificaDispositivo(env, kitCode, deviceId, token);
    if (!dispositivoPresente(kit, deviceId)) {
      throw new ErroreHttp(401, 'Dispositivo non collegato a questo kit.', 'dispositivo');
    }

    const target = `${os}:${arch}`;
    const piattaforme = await env.KIT_KV.get('kit-platforms', 'json').catch(() => null);
    const release = piattaforme?.[target];
    if (!releaseValido(release)) {
      throw new ErroreHttp(404, `Il kit per ${os || 'sistema'} ${arch || 'processore'} non è ancora pubblicato.`, 'kit');
    }
    const manifest = await leggiManifestDa(env, `${release}/manifest.json`, {
      status: 404,
      code: 'kit',
      messaggio: `Il kit per ${os} ${arch} non è ancora pubblicato.`,
    });
    if (releaseDaManifest(manifest) !== release) {
      throw new ErroreHttp(503, 'Il manifest della piattaforma non corrisponde alla release registrata.', 'manifest');
    }
    const scadenza = Math.floor(Date.now() / 1000) + DOWNLOAD_SECONDI;
    const firma = await firmaDownload(env, kitCode, deviceId, scadenza);

    return json({
      ...manifest,
      kitCode,
      download: { base: '/api/download', e: scadenza, s: firma, release: manifest.release ?? null },
    });
  } catch (errore) {
    return erroreHttp(errore);
  }
}
