/*
 * Configurazione pubblica del sito. Si modifica qui, non nel codice delle
 * funzioni: la site key di Turnstile è pubblica per definizione, il segreto
 * resta nelle variabili di Cloudflare.
 *
 * Prima del deploy: metti la site key vera e l'indirizzo di contatto del
 * dominio scelto (K-6). Se la site key resta vuota, il widget non compare e in
 * produzione il server rifiuta le richieste di codice finché non è configurata.
 */
window.QUIZZONE_SITO = {
  turnstileSiteKey: '0x4AAAAAAGjXTIBR9eT7cZ5j',
  contatto: 'ciao@quizzone.party',
};
