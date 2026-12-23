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

const PIATTAFORME = {
  'windows:x64': { nome: 'win-x64.zip', metadata: ['windows-x64', 'windows'] },
  'windows:arm64': { nome: 'win-arm64.zip', metadata: ['windows-arm64'] },
  'macos:universal': { nome: 'mac-universal.zip', metadata: ['macos-universal', 'macos'] },
  'linux:x64': { nome: 'linux-x64.tar.gz', metadata: ['linux-x64', 'linux'] },
  'linux:arm64': { nome: 'linux-arm64.tar.gz', metadata: ['linux-arm64'] },
};

/**
 * GET /api/launcher?kit&device&token&os&arch
 * Restituisce solo il Launcher per sistema e architettura richiesti.
 */
export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const kitCode = String(url.searchParams.get('kit') || '').toUpperCase();
    const deviceId = String(url.searchParams.get('device') || '').toLowerCase();
    const token = String(url.searchParams.get('token') || '');
    const os = String(url.searchParams.get('os') || '').toLowerCase();
    const arch = String(url.searchParams.get('arch') || '').toLowerCase();
    const target = PIATTAFORME[`${os}:${arch}`];

    if (!target) throw new ErroreHttp(400, 'Sistema o architettura non riconosciuti o non supportati.', 'target');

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
    const scelto = target.metadata.map((chiave) => meta?.[chiave]).find(Boolean) ?? null;
    const percorso = scelto?.path ?? `launcher/quizzone-launcher-${versione}-${target.nome}`;

    if (!percorso.startsWith('launcher/')) {
      throw new ErroreHttp(503, 'Configurazione del Launcher non valida', 'launcher');
    }
    const oggetto = await env.KIT.head(percorso);
    if (!oggetto) {
      throw new ErroreHttp(404, `Il Launcher per ${os} ${arch} non è ancora pubblicato.`, 'launcher');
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
      arch,
    });
  } catch (errore) {
    return erroreHttp(errore);
  }
}
