import {
  ErroreHttp,
  dispositivoPresente,
  erroreHttp,
  json,
  kitRevocato,
  leggiJson,
  leggiKit,
  limita,
  richiediLimite,
  verificaDispositivo,
  verificaOrigine,
} from '../_lib/core.js';
import { creaTunnel } from '../_lib/tunnel.js';

/**
 * POST /api/tunnel {kit, device, token}
 * Restituisce host e token del tunnel nominato del kit. Idempotente: lo stesso
 * kit riusa lo stesso tunnel.
 */
export async function onRequestPost({ request, env }) {
  try {
    verificaOrigine(request, env);
    const corpo = await leggiJson(request);
    const kitCode = String(corpo.kit || '').toUpperCase();
    const deviceId = String(corpo.device || '').toLowerCase();
    const token = String(corpo.token || '');

    const kit = await leggiKit(env, kitCode);
    if (!kit) throw new ErroreHttp(404, 'Kit non trovato', 'kit');
    if (kitRevocato(kit)) throw new ErroreHttp(403, 'Questo kit è sospeso', 'revocato');
    await verificaDispositivo(env, kitCode, deviceId, token);
    if (!dispositivoPresente(kit, deviceId)) {
      throw new ErroreHttp(401, 'Dispositivo non collegato a questo kit', 'dispositivo');
    }

    richiediLimite(await limita(env, 'tunnel-kit', kitCode, 3, 3600));
    const tunnel = await creaTunnel({ env, kitCode });
    return json({ host: tunnel.host, token: tunnel.token });
  } catch (errore) {
    return erroreHttp(errore);
  }
}
