import {
  DOWNLOAD_SECONDI,
  ErroreHttp,
  dispositivoPresente,
  erroreHttp,
  firmaDownload,
  json,
  kitRevocato,
  leggiKit,
  leggiManifest,
  verificaDispositivo,
} from '../_lib/core.js';

const SISTEMI = {
  windows: { nome: 'win-x64.zip', estensione: '.zip' },
  macos: { nome: 'mac-universal.zip', estensione: '.zip' },
  linux: { nome: 'linux-x64.tar.gz', estensione: '.tar.gz' },
};

/**
 * GET /api/launcher?kit&device&token&os
 * Restituisce un URL firmato per il Launcher del sistema richiesto.
 */
export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const kitCode = String(url.searchParams.get('kit') || '').toUpperCase();
    const deviceId = String(url.searchParams.get('device') || '').toLowerCase();
    const token = String(url.searchParams.get('token') || '');
    const os = String(url.searchParams.get('os') || '').toLowerCase();

    if (!SISTEMI[os]) throw new ErroreHttp(400, 'Sistema non riconosciuto', 'os');

    const kit = await leggiKit(env, kitCode);
    if (!kit) throw new ErroreHttp(404, 'Kit non trovato.', 'kit');
    if (kitRevocato(kit)) throw new ErroreHttp(403, 'Questo kit è sospeso.', 'revocato');
    await verificaDispositivo(env, kitCode, deviceId, token);
    if (!dispositivoPresente(kit, deviceId)) {
      throw new ErroreHttp(401, 'Dispositivo non collegato a questo kit.', 'dispositivo');
    }

    const manifest = await leggiManifest(env);
    const versione = manifest.version;
    const meta = await env.KIT_KV.get('launcher', 'json').catch(() => null);
    const scelto = meta?.[os] ?? null;
    const percorso = scelto?.path ?? `launcher/quizzone-launcher-${versione}-${SISTEMI[os].nome}`;

    if (!percorso.startsWith('launcher/')) {
      throw new ErroreHttp(503, 'Configurazione del Launcher non valida', 'launcher');
    }
    const oggetto = await env.KIT.head(percorso);
    if (!oggetto) {
      throw new ErroreHttp(404, `Il Launcher per ${os} non è ancora pubblicato.`, 'launcher');
    }

    const scadenza = Math.floor(Date.now() / 1000) + DOWNLOAD_SECONDI;
    const firma = await firmaDownload(env, kitCode, deviceId, scadenza);
    const query = new URLSearchParams({
      kit: kitCode,
      device: deviceId,
      path: percorso,
      e: String(scadenza),
      s: firma,
    });

    return json({
      url: `/api/download?${query.toString()}`,
      bytes: scelto?.bytes ?? oggetto.size,
      sha256: scelto?.sha256 ?? null,
      os,
    });
  } catch (errore) {
    return erroreHttp(errore);
  }
}
