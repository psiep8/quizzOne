import {
  ErroreHttp,
  costanteUguale,
  erroreHttp,
  json,
  leggiJson,
  leggiKit,
  salvaKit,
  verificaOrigine,
} from '../_lib/core.js';

/**
 * POST /api/revoke  (X-Admin-Token)
 * Revoca un dispositivo o tutti i dispositivi di un kit. Non restituisce
 * l'e-mail né altri dati del kit.
 */
export async function onRequestPost({ request, env }) {
  try {
    verificaOrigine(request, env);
    const admin = request.headers.get('x-admin-token') || '';
    if (!env.ADMIN_TOKEN || env.ADMIN_TOKEN.length < 16) {
      throw new ErroreHttp(503, 'Pannello non configurato', 'configurazione');
    }
    if (!costanteUguale(admin, env.ADMIN_TOKEN)) {
      throw new ErroreHttp(401, 'Non autorizzato', 'admin');
    }

    const corpo = await leggiJson(request);
    const kit = await leggiKit(env, corpo.kitCode);
    if (!kit) throw new ErroreHttp(404, 'Kit non trovato', 'kit');

    const deviceId = String(corpo.deviceId || '').toLowerCase();
    const prima = (kit.devices ?? []).length;
    kit.devices = deviceId
      ? (kit.devices ?? []).filter((dispositivo) => dispositivo.id !== deviceId)
      : [];
    await salvaKit(env, kit);

    return json({
      ok: true,
      kitCode: kit.kitCode,
      devices: kit.devices.length,
      removed: prima - kit.devices.length,
    });
  } catch (errore) {
    return erroreHttp(errore);
  }
}
