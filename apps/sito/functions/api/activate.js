import {
  DISPOSITIVO_SECONDI,
  ErroreHttp,
  MAX_DISPOSITIVI,
  erroreHttp,
  firmaDispositivo,
  ipClient,
  json,
  leggiJson,
  leggiKit,
  limita,
  normalizzaEmail,
  randomCodice,
  randomHex,
  richiediLimite,
  salvaKit,
  sha256Hex,
  validaEmail,
  verificaOrigine,
  OTP_TENTATIVI,
} from '../_lib/core.js';

/**
 * POST /api/activate
 * Verifica il codice e-mail, crea o riusa il codice del kit, registra il
 * dispositivo (massimo tre). Il token del dispositivo è firmato dal server.
 */
export async function onRequestPost({ request, env }) {
  try {
    verificaOrigine(request, env);
    const corpo = await leggiJson(request);
    const email = normalizzaEmail(corpo.email);
    const codice = String(corpo.code ?? '').replace(/\D/g, '');
    const deviceId = String(corpo.deviceId ?? '').toLowerCase();
    const deviceName = String(corpo.deviceName ?? 'PC').slice(0, 40);

    if (!validaEmail(email)) throw new ErroreHttp(400, 'E-mail non valida', 'email');
    if (!/^\d{6}$/.test(codice)) throw new ErroreHttp(400, 'Il codice ha 6 cifre', 'codice');
    if (!/^[a-f0-9]{16,64}$/.test(deviceId)) {
      throw new ErroreHttp(400, 'Dispositivo non valido', 'dispositivo');
    }

    richiediLimite(await limita(env, 'attiva-ip', ipClient(request), 10, 600));

    const chiaveOtp = `otp:${await sha256Hex(email)}`;
    const grezzo = await env.KIT_KV.get(chiaveOtp);
    if (!grezzo) throw new ErroreHttp(401, 'Codice scaduto: richiedine uno nuovo.', 'scaduto');

    const otp = JSON.parse(grezzo);
    if (otp.tentativi >= OTP_TENTATIVI) {
      await env.KIT_KV.delete(chiaveOtp);
      throw new ErroreHttp(429, 'Troppi tentativi: richiedi un codice nuovo.', 'tentativi');
    }
    const impronta = await sha256Hex(`${otp.sale}:${codice}`);
    if (impronta !== otp.impronta) {
      const restanti = Math.max(60, Number(otp.scade) - Math.floor(Date.now() / 1000));
      await env.KIT_KV.put(
        chiaveOtp,
        JSON.stringify({ ...otp, tentativi: otp.tentativi + 1 }),
        { expirationTtl: restanti },
      );
      throw new ErroreHttp(401, 'Codice non valido.', 'codice');
    }

    // Il codice e-mail si consuma solo dopo la verifica.
    await env.KIT_KV.delete(chiaveOtp);

    const chiaveKit = `kit:${await sha256Hex(email)}`;
    let kitCode = await env.KIT_KV.get(chiaveKit);
    let kit = kitCode ? await leggiKit(env, kitCode) : null;

    if (!kit) {
      // Collisione praticamente impossibile, ma il codice è la chiave: meglio
      // controllare che non appartenga a un'altra e-mail.
      for (let tentativo = 0; tentativo < 5 && !kitCode; tentativo++) {
        const candidato = randomCodice(6);
        const occupato = await env.KIT_KV.get(`kit:${candidato}`);
        if (!occupato) kitCode = candidato;
      }
      if (!kitCode) throw new ErroreHttp(503, 'Impossibile creare il codice del kit', 'creazione');
      kit = { email, createdAt: new Date().toISOString(), devices: [], revoked: false };
      await env.KIT_KV.put(chiaveKit, kitCode);
    }

    if (kit.revoked) throw new ErroreHttp(403, 'Questo kit è sospeso. Scrivi dai Contatti.', 'revocato');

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
          `Hai già ${limite} dispositivi attivi. Revoca un dispositivo dai Contatti, poi riprova.`,
          'limite-dispositivi',
        );
      }
      dispositivi.push({
        id: deviceId,
        name: deviceName || 'PC',
        at: new Date().toISOString(),
        lastAt: new Date().toISOString(),
      });
    }

    kit.devices = dispositivi;
    await salvaKit(env, { ...kit, kitCode });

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
