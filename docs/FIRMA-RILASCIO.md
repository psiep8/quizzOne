# quizzOne — firma e rilascio (K-4 / K-5)

> **Versione di gioco 4.0.0 — 7 dicembre 2026.** Solo documentazione: in questa
> sessione **non è stato firmato, notarizzato o pubblicato** alcun binario. I
> comandi sono quelli da eseguire, non un riassunto di ciò che è già stato
> fatto.

La regola: un pacchetto che l'utente scarica deve poter dimostrare **chi lo ha
prodotto** e **che non è stato cambiato**. Il manifest del kit dà l'integrità
dei file; la firma del sistema operativo dà l'identità dell'eseguibile. Sono due
controlli diversi e servono entrambi.

## 1. Cosa si firma

| Artefatto | Firma | Note |
|---|---|---|
| `quizzone-launcher-<versione>-win-x64.exe` | Authenticode | certificato OV/EV, timestamp obbligatorio |
| installer Windows (se c'è) | Authenticode | firmare anche l'uninstaller |
| `quizzone-launcher-<versione>-mac-universal.dmg` | Developer ID + notarizzazione | hardened runtime, staples |
| `.app` dentro il DMG | Developer ID | `codesign --deep` non basta: firmare i nested |
| AppImage Linux | GPG | chiave pubblica nel sito |
| `manifest.json` + zip del kit | HMAC del sito + `sha256` | il Launcher verifica gli hash |
| `cloudflared` | firma del fornitore | non si rifirma; si verifica la provenienza |

Non si firma il **contenuto protetto** perché non viene distribuito: musica,
volti e karaoke si generano sul PC dell'utente dalle API ufficiali o da file
suoi. Vedi [`KIT.md`](KIT.md) §5 e la pagina Crediti del sito.

## 2. Windows: Authenticode

Prerequisiti:

- certificato di code signing (OV o EV) emesso a un'entità reale, con chiave
  privata su token/HSM o nel secret store della CI. **Mai** nel repository,
  mai in chat, mai in un file `.env` versionato;
- `signtool.exe` dal Windows SDK;
- timestamp RFC 3161 (es. DigiCert, Sectigo).

Firma:

```powershell
signtool sign `
  /fd SHA256 `
  /tr http://timestamp.digicert.com `
  /td SHA256 `
  /f C:\sicuro\quizzone-codesign.pfx `
  /p $env:CODESIGN_PASSWORD `
  .\dist\quizzone-launcher-4.0.0-win-x64.exe
```

Verifica:

```powershell
signtool verify /pa /v .\dist\quizzone-launcher-4.0.0-win-x64.exe
Get-AuthenticodeSignature .\dist\quizzone-launcher-4.0.0-win-x64.exe |
  Format-List Status, SignerCertificate, TimeStamperCertificate
```

Regole:

- firmare **prima** di creare lo zip/installer che contiene l'exe; se si firma
  dopo, l'hash del pacchetto cambia e il manifest non torna;
- timestamp sempre: senza, la firma scade con il certificato;
- SmartScreen non si “sblocca” con una firma OV nuova: la reputazione arriva
  con il tempo e con un certificato EV. Non è un bug del Launcher;
- la password del PFX si passa da variabile d'ambiente o secret store, mai
  come argomento visibile nella cronologia.

## 3. macOS: firma e notarizzazione

Prerequisiti:

- account Apple Developer, certificato **Developer ID Application** nel
  portachiavi della build machine;
- `xcrun`, `codesign`, `notarytool`, `stapler`;
- un profilo `notarytool` salvato nel portachiavi (`xcrun notarytool
  store-credentials quizzone-notary --apple-id ... --team-id ...`), non una
  password in chiaro nel repo.

Firma dell'app:

```bash
codesign --force --deep --options runtime \
  --entitlements build/entitlements.plist \
  --sign "Developer ID Application: Nome (TEAMID)" \
  "dist/quizzOne.app"

codesign --verify --strict --verbose=2 "dist/quizzOne.app"
spctl --assess --type execute --verbose=4 "dist/quizzOne.app"
```

Notarizzazione del DMG:

```bash
hdiutil create -volname "quizzOne" -srcfolder "dist/quizzOne.app" \
  -ov -format UDZO "dist/quizzone-launcher-4.0.0-mac-universal.dmg"

codesign --force --sign "Developer ID Application: Nome (TEAMID)" \
  "dist/quizzone-launcher-4.0.0-mac-universal.dmg"

xcrun notarytool submit "dist/quizzone-launcher-4.0.0-mac-universal.dmg" \
  --keychain-profile quizzone-notary --wait

xcrun stapler staple "dist/quizzone-launcher-4.0.0-mac-universal.dmg"
xcrun stapler validate "dist/quizzone-launcher-4.0.0-mac-universal.dmg"
```

Regole:

- `--options runtime` (hardened runtime) è obbligatorio per la notarizzazione;
- gli entitlement devono essere minimi: rete in uscita, file scelti
  dall'utente, audio; niente accesso completo al disco;
- `--deep` è comodo ma non sostituisce la firma esplicita dei nested
  (framework, helper, `cloudflared` se incluso);
- la notarizzazione può rifiutare un binario non firmato dentro il bundle:
  leggere il log con `xcrun notarytool log <id> --keychain-profile ...` e
  correggere la causa, non ritentare alla cieca;
- Apple può impiegare minuti: `--wait` va in una pipeline con timeout, non in
  un comando interattivo della serata.

## 4. Linux

- AppImage: firmare con GPG detached (`gpg --armor --detach-sign
  quizzone-launcher-4.0.0-linux-x86_64.AppImage`), pubblicare la chiave
  pubblica e l'impronta sul sito;
- in alternativa, `sha256sum` pubblicato su HTTPS e nel manifest; la firma GPG
  è meglio perché identifica il produttore;
- molti desktop non verificano automaticamente un AppImage: il sito deve
  spiegare come controllare la firma, non fingere che sia automatico.

## 5. Canale di aggiornamento

Il kit e il Launcher hanno due canali distinti:

1. **Kit** — `manifest.json` su R2, firmato dal sito con HMAC e con `sha256` per
   file. Il Launcher scarica solo via HTTPS, verifica ogni hash e tiene GIOCA
   spento finché i pacchetti obbligatori non sono verificati. Un rollback è un
   manifest precedente, non un “copia e incolla” di file.
2. **Launcher** — binario firmato/notarizzato, versione nel nome, note di
   rilascio firmate. L'auto-update deve:
   - scaricare solo da HTTPS con pin del dominio;
   - verificare la firma del sistema **prima** di eseguire il nuovo binario;
   - non aggiornare a serata avviata (server o tunnel attivi);
   - conservare la versione precedente per il rollback;
   - pubblicare prima a un canale `beta`, poi a `stable`, con almeno una serata
     di prova.

Non esiste ancora un server di aggiornamento: questa è la specifica del canale,
non un servizio acceso.

## 6. Checklist di rilascio

Prima di pubblicare:

- [ ] `VERSION` = versione del manifest = versione nei nomi dei file;
- [ ] `node --test scripts/kit/*.test.mjs` verde;
- [ ] `node --test apps/sito/test/*.test.mjs` verde;
- [ ] `node --test apps/launcher/test/*.test.mjs` verde;
- [ ] build reale del jar (`node scripts/mvn.mjs -DskipTests package`);
- [ ] build reale del frontend (`npm run build:prod`);
- [ ] `kit:pacchetto` con runtime `jlink` e `cloudflared`, non
  `--senza-runtime`;
- [ ] manifest caricato su R2 **prima** dello zip che descrive;
- [ ] hash del pacchetto confrontati due volte (build e upload);
- [ ] exe Windows firmato e verificato con `signtool verify /pa /v`;
- [ ] DMG macOS firmato, notarizzato, `stapler validate` ok;
- [ ] AppImage Linux firmato GPG e impronta pubblicata;
- [ ] pagina Crediti aggiornata (TMDB, OpenStreetMap ODbL, font OFL, anteprime
  audio ≤ 30 s);
- [ ] nessun file protetto nel repository o nel bucket pubblico;
- [ ] prova di download da un PC pulito, con rete tagliata a metà e RIPARA;
- [ ] prova con 20 telefoni/40 round (vedi [`REGISTRO-PROVE.md`](REGISTRO-PROVE.md));
- [ ] backup e diagnostica provati su una serata vera.

## 7. Cosa non è stato fatto

- Nessun certificato Windows, account Apple o chiave GPG è stato usato.
- Nessun binario è stato firmato o notarizzato.
- Nessun canale di aggiornamento è stato acceso.
- La build reale del kit con JDK 25 **è stata eseguita** il 6–7 dicembre 2026:
  pacchetto core da **249.468.877 byte** e **665 file**, release R2
  `4.0.0-ef652014748e6ad3`, con `cloudflared` 2026.12.0. Il Launcher Windows
  x64 è stato confezionato e pubblicato, ma **non è firmato né notarizzato**:
  restano firma e notarizzazione.

Questi sono blocchi esterni (credenziali, account, display/CI), non scelte di
progetto. I comandi sopra sono la procedura da seguire quando ci sono.
