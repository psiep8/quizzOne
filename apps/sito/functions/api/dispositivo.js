import {
  DISPOSITIVO_SECONDI,
  ErroreHttp,
  MAX_DISPOSITIVI,
  dispositivoPresente,
  erroreHttp,
  firmaDispositivo,
  ipClient,
  json,
  kitRevocato,
  leggiJson,
  leggiKit,
  limita,
  richiediLimite,
  salvaKit,
  verificaOrigine,
} from '../_lib/core.js';

/**
 * POST /api/dispositivo {kitCode, deviceId, deviceName}
 *
 * <p>È il ponte tra il sito e il Launcher: chi ha già il codice del kit non
 * deve rifare OTP ed e-mail sul PC della serata. Il codice kit è la credenziale;
 * il limite di tre dispositivi e il rate limit impediscono che un codice perso
 * diventi un lasciapassare illimitato. Non restituisce mai l'e-mail.</p>
 */
export async function onRequestPost({ request, env }) {
  try {
    verificaOrigine(request, env);
    const corpo = await leggiJson(request);
    const kitCode = String(corpo.kitCode ?? corpo.kit ?? '').toUpperCase();
    const deviceId = String(corpo.deviceId ?? corpo.device ?? '').toLowerCase();
    const deviceName = String(corpo.deviceName ?? 'PC').trim().slice(0, 40) || 'PC';

    if (!/^[A-Z2-9]{6}$/.test(kitCode)) throw new ErroreHttp(400, 'Codice kit non valido', 'kit');
    if (!/^[a-f0-9]{16,64}$/.test(deviceId)) {
      throw new ErroreHttp(400, 'Dispositivo non valido', 'dispositivo');
    }

    richiediLimite(await limita(env, 'dispositivo-ip', ipClient(request), 20, 600));
    richiediLimite(await limita(env, 'dispositivo-kit', kitCode, 10, 3600));

    const kit = await leggiKit(env, kitCode);
    if (!kit) throw new ErroreHttp(404, 'Kit non trovato', 'kit');
    if (kitRevocato(kit)) throw new ErroreHttp(403, 'Questo kit è sospeso. Scrivi dai Contatti.', 'revocato');

    const dispositivi = Array.isArray(kit.devices) ? [...kit.devices] : [];
    const esistente = dispositivi.find((dispositivo) => dispositivo.id === deviceId);
    if (esistente) {
      esistente.lastAt = new Date().toISOString();
      esistente.name = deviceName || esistente.name;
    } else {
      const limite = Math.max(1, Number(env.MAX_DEVICES) || MAX_DISPOSITIVI);
      if (dispositivi.length >= limite) {
        throw new ErroreHttp(
          409,
          `Questo kit ha già ${limite} dispositivi attivi. Revocane uno dai Contatti, poi riprova.`,
          'limite-dispositivi',
        );
      }
      dispositivi.push({
        id: deviceId,
        name: deviceName,
        at: new Date().toISOString(),
        lastAt: new Date().toISOString(),
      });
    }

    if (!dispositivoPresente({ devices: dispositivi }, deviceId)) {
      throw new ErroreHttp(500, 'Dispositivo non registrato', 'dispositivo');
    }
    await salvaKit(env, { ...kit, devices: dispositivi });

    const scadenza = Math.floor(Date.now() / 1000) + DISPOSITIVO_SECONDI;
    const deviceToken = await firmaDispositivo(env, kitCode, deviceId, scadenza);
    return json({
      kitCode,
      deviceToken,
      expiresAt: scadenza,
      devices: dispositivi.length,
      maxDevices: Math.max(1, Number(env.MAX_DEVICES) || MAX_DISPOSITIVI),
    });
  } catch (errore) {
    return erroreHttp(errore);
  }
}
