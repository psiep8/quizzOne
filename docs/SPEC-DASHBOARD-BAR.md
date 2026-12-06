# Specifica — Dashboard del bar (fase 1)

> **Versione di gioco 4.0.0 — 6 dicembre 2026. Da implementare solo dopo D-P4.**
> Questa è una specifica, non codice. Descrive la dashboard che permette a un
> bar di creare e seguire le proprie serate senza che l'organizzatore tocchi il
> server. Il piano commerciale è in [`PRODUZIONE.md`](PRODUZIONE.md).

---

## 1. Perché esiste

Oggi l'organizzatore apre `/tv?regia=<segreto>` e `/admin`, e il segreto è uno
solo per tutto il server. Funziona per i primi 3–5 bar, ma non scala: ogni bar
deve avere le sue serate, il suo storico e i suoi accessi, senza vedere quelle
degli altri. La dashboard è il livello sopra il gioco, non una seconda regia.

**Non è** un pannello di voto, non sostituisce `/admin`, non introduce denaro
nel gioco e non gestisce pagamenti.

---

## 2. Ruoli

| Ruolo | Chi | Può |
| --- | --- | --- |
| **Organizzatore** | il titolare o il responsabile del bar | creare serate, vedere stato e storico, invitare un secondo organizzatore |
| **Presentatore** | chi conduce quella sera | aprire `/admin` della serata assegnata, senza creare altre serate |
| **Giocatore** | le squadre | entra dal QR, nessun account |

Un account appartiene a **un bar**. Un bar può avere più organizzatori; una
serata appartiene a un bar e a una sola partita (`gameId`).

---

## 3. Schermate

### 3.1 Accesso

- Email + **link magico** (monouso, 15 minuti) oppure password con almeno 12
  caratteri. La scelta è dell'organizzatore, non del giocatore.
- Dopo il login: elenco delle **serate** (in corso, programmate, concluse).
- Nessuna registrazione pubblica: il primo account di un bar lo crea
  l'amministratore del servizio.

### 3.2 Elenco serate

| Colonna | Contenuto |
| --- | --- |
| Nome | «Venerdì 12 dicembre» oppure il nome scelto |
| Stato | programmata · in corso · conclusa |
| Squadre | pronte / attese |
| Round | 12 / 40 |
| Azioni | apri TV, apri regia, QR, chiudi |

### 3.3 Creazione serata

Un solo pulsante **CREA SERATA** produce:

- `gameId` nuovo;
- **URL TV**: `https://play.<dominio>/tv?regia=<token-serata>`;
- **QR giocatori**: `https://play.<dominio>/p/<codice>` (lo stesso della TV);
- **QR regia + codice** a 6 cifre, con scadenza 5 minuti;
- la **checklist pre-serata** (TV raggiungibile, internet, audio, telefoni).

L'organizzatore non vede né copia il `CONTROL_SECRET` globale: la dashboard
genera un **token di serata** firmato, valido solo per quella partita.

### 3.4 Stato in tempo reale

- Squadre collegate e pronte, con il semaforo già usato dalla regia.
- Round corrente, fase, tempo residuo.
- Ultimo evento e ultima riconnessione.
- Latenza media dei telefoni (aggregata, senza nomi nei log).
- Pulsante **APRI REGIA** che porta a `/admin` già abbinato.

### 3.5 Storico

- Classifica finale, numero di squadre, durata, data.
- Download del **diploma/poster** già prodotto dal gioco.
- Qualità della serata: riconnessioni, latenza mediana, errori. Nessun nome o
  foto nei dati aggregati oltre la classifica.

---

## 4. Modello dati

```text
bars
  id, name, slug, logo_url, created_at

users
  id, bar_id, email, password_hash|null, magic_token_hash|null,
  magic_expires_at|null, role (OWNER|HOST), created_at

events
  id, bar_id, name, game_id, status (PLANNED|LIVE|CLOSED),
  tv_token_hash, created_at, started_at, closed_at

event_hosts
  event_id, user_id            -- chi può aprire la regia di quella serata

event_stats
  event_id, teams, rounds_played, reconnects, latency_p50_ms,
  latency_p95_ms, errors, updated_at
```

- `game_id` è l'ID della partita nel backend di gioco; non si riusa mai.
- `tv_token_hash` è l'unico modo per aprire `/tv?regia=...` di quella serata.
- Le foto delle squadre restano nel gioco, non nella dashboard.

---

## 5. API

Tutte sotto `/api/dashboard`, JSON, autenticazione con cookie di sessione
`HttpOnly`, `Secure`, `SameSite=Lax`. CSRF token per le mutazioni.

| Metodo | Percorso | Cosa fa |
| --- | --- | --- |
| POST | `/auth/magic` | invia il link magico; risposta sempre 202 |
| POST | `/auth/magic/consume` | consume il token, apre la sessione |
| POST | `/auth/logout` | chiude la sessione |
| GET | `/events` | serate del bar dell'utente |
| POST | `/events` | crea serata + `gameId` + token TV |
| GET | `/events/:id` | dettaglio, stato, checklist |
| POST | `/events/:id/open` | segna la serata LIVE |
| POST | `/events/:id/close` | chiude e congela le statistiche |
| GET | `/events/:id/qr` | PNG del QR giocatori e del QR regia |
| GET | `/events/:id/live` | SSE con stato aggregato ogni 2 s |
| GET | `/events/:id/export` | classifica e poster (PDF) |

**Regole API**

- Ogni query filtra per `bar_id` preso dalla sessione, mai da un parametro.
- `event_id` di un altro bar → **404**, non 403: non si rivela l'esistenza.
- Le mutazioni richiedono `Origin` esatto e CSRF.
- Rate limit: 10 link magici/ora per email, 60 richieste/minuto per IP.
- Nessun endpoint restituisce `CONTROL_SECRET`, token TV in chiaro o foto.

---

## 6. Sicurezza e isolamento

- **Un bar non vede l'altro**: `bar_id` nella sessione e in ogni query.
- **Token di serata** firmato (HMAC) con scadenza; la TV lo tiene in
  `localStorage` e lo toglie dall'URL, come già fa oggi.
- **Regia**: solo gli utenti in `event_hosts` aprono `/admin` di quella serata.
- **Link magico** monouso, 15 minuti, hash a riposo; niente token nei log.
- **Dati personali**: email dell'organizzatore e nomi delle squadre. Informativa
  privacy, cancellazione dopo 90 giorni, export su richiesta.
- **Nessun dato cartografico** nel repository pubblico.
- **Backup** del database della dashboard separato da quello del gioco.

---

## 7. Test richiesti

| Livello | Cosa |
| --- | --- |
| Unit | validazione email, token monouso, scadenza, HMAC del token TV |
| Integrazione | due bar: A non vede né apre le serate di B (404) |
| Integrazione | creazione serata: `gameId`, QR giocatori, QR regia, checklist |
| Integrazione | link magico: usato due volte → il secondo fallisce |
| Integrazione | chiusura serata: statistiche congelate, export disponibile |
| End-to-end | organizzatore crea serata, TV si apre, 4 telefoni entrano, regia si abbina |
| Sicurezza | richiesta con `Origin` sbagliata → 403; sessione scaduta → 401 |
| Carico | 20 serate in parallelo sullo stesso server, stato separato |

---

## 8. Fuori perimetro (per ora)

- Pagamenti e abbonamenti (Stripe): solo dopo la fase 2 commerciale.
- White-label e domini per bar.
- App native.
- Modifica delle domande o della scaletta dalla dashboard.
- Gestione dei dipendenti del bar oltre al ruolo `HOST`.

---

## 9. Ordine di implementazione

1. Schema `bars`, `users`, `events`, `event_hosts` + migrazioni.
2. Accesso con link magico e sessione.
3. Creazione serata e QR (riuso del codice del gioco).
4. Elenco e dettaglio con stato aggregato.
5. Storico ed export.
6. Test di isolamento fra bar e prova con 20 serate.

**Criterio di uscita**: un bar crea una serata, la TV si apre dal link della
dashboard, 10 telefoni entrano, la regia si abbina, la serata si chiude e lo
storico resta. Nessun altro bar vede nulla.
