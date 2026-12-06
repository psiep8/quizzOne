import {
  ErroreHttp,
  erroreHttp,
  ipClient,
  json,
  leggiJson,
  limita,
  normalizzaEmail,
  randomCifre,
  randomHex,
  sha256Hex,
  richiediLimite,
  validaEmail,
  verificaOrigine,
  verificaTurnstile,
  inviaEmail,
  OTP_SECONDI,
} from '../_lib/core.js';

/**
 * POST /api/request-code
 * Manda un codice a 6 cifre. Non dice mai se l'e-mail è già registrata.
 */
export async function onRequestPost({ request, env }) {
  try {
    verificaOrigine(request, env);
    const corpo = await leggiJson(request);
    const email = normalizzaEmail(corpo.email);
    if (!validaEmail(email)) {
      throw new ErroreHttp(400, 'Scrivi un indirizzo e-mail valido.', 'email');
    }

    const ip = ipClient(request);
    richiediLimite(await limita(env, 'otp-ip', ip, 8, 3600));
    richiediLimite(await limita(env, 'otp-email', email, 5, 900));
    await verificaTurnstile(env, corpo.turnstileToken, ip);

    const codice = randomCifre(6);
    const sale = randomHex(16);
    const impronta = await sha256Hex(`${sale}:${codice}`);
    const adesso = Math.floor(Date.now() / 1000);
    await env.KIT_KV.put(
      `otp:${await sha256Hex(email)}`,
      JSON.stringify({
        email,
        impronta,
        sale,
        tentativi: 0,
        creato: adesso,
        scade: adesso + OTP_SECONDI,
      }),
      { expirationTtl: OTP_SECONDI },
    );

    const invio = await inviaEmail(env, { to: email, code: codice });
    if (!invio.ok) {
      await env.KIT_KV.delete(`otp:${await sha256Hex(email)}`);
      throw new ErroreHttp(
        503,
        'Non riesco a inviare l’e-mail in questo momento. Riprova tra poco.',
        'email-invio',
      );
    }

    return json({ ok: true });
  } catch (errore) {
    return erroreHttp(errore);
  }
}
