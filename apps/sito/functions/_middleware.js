/**
 * Intestazioni di sicurezza per tutto il sito, pagine e API.
 *
 * <p>La CSP non ammette script inline né stili inline: le pagine usano solo
 * `style.css` e `kit.js`. Turnstile è l'unica eccezione dichiarata (script,
 * iframe e connessione verso challenges.cloudflare.com).</p>
 */
export async function onRequest({ request, next }) {
  const risposta = await next();
  const intestazioni = new Headers(risposta.headers);

  intestazioni.set('x-content-type-options', 'nosniff');
  intestazioni.set('referrer-policy', 'strict-origin-when-cross-origin');
  intestazioni.set('x-frame-options', 'DENY');
  intestazioni.set('permissions-policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  intestazioni.set(
    'content-security-policy',
    [
      "default-src 'self'",
      "img-src 'self' data:",
      "style-src 'self'",
      "script-src 'self' https://challenges.cloudflare.com",
      "frame-src https://challenges.cloudflare.com",
      "connect-src 'self' https://challenges.cloudflare.com",
      "font-src 'self'",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join('; '),
  );

  if (new URL(request.url).protocol === 'https:') {
    intestazioni.set('strict-transport-security', 'max-age=31536000; includeSubDomains');
  }

  return new Response(risposta.body, {
    status: risposta.status,
    statusText: risposta.statusText,
    headers: intestazioni,
  });
}
