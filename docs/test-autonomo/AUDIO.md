# AUDIO — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 22:40–23:00 · media 8 dicembre 2026, 00:00–01:15 |
| Strumento | `scripts/autotest/audio-check.mjs` → `dati/audio.json`, `dati/audio.log`; check media e due spec E2E |
| Misure | `ffprobe` (durata, frequenza, canali, codec) e `ffmpeg` `ebur128`/`astats`/`silencedetect`, PCM per le giunzioni |
| Inventario | `audio-catalog.ts`, `bed-map.ts`, `bed-loops.ts`, `music-themes.json`, media Karaoke/Caccia/Musica |

## Esito in breve

- **80 file .m4a di loop/effetti misurati**, **80 riferimenti** del catalogo, **0 mancanti**, **0 orfani**.
- **15 loop** (5 atti + 10 giochi): tutti a **−23,0 LUFS ±0,1**, picchi veri fra −11,1 e −2,8 dBFS, nessun clipping.
- **Giunzioni loop:** ai bordi originali il salto campione-a-campione è 0–0,016. **7 loop avevano testa o coda sotto −40 dB**: il player ora sceglie i punti di loop dentro il segnale, con salto massimo **0,0003**. Dettaglio sotto.
- **20 effetti** (slot, scoppio Bomba, ruota, vinile, conferme): durata < 400 ms, tutti con contenuto (LUFS −70 è il limite dello strumento, i picchi sono −1,3…−4,7 dBFS: non sono file muti).
- **Musica e Karaoke: 386/386 e 64/64 clip presenti.** 14+11 file reali e 372+53 sintetiche da 30 s (AAC mono 32 kbps, fade). `musica-audio.mjs --require` e `karaoke.mjs --require` passano; gli E2E caricano e avviano 5/5 clip per gioco, con `206`, `duration 30`, `error null` e nessun 404. Resta fuori la qualità musicale delle clip sintetiche.

## Inventario e riferimenti

| Categoria | File | Riferimenti | Mancanti | Orfani |
|---|---|---|---|---|
| Loop atti | 5 | 5 | 0 | 0 |
| Loop giochi | 10 | 10 | 0 | 0 |
| Effetti | 20 | 20 | 0 | 0 |
| Musica (clip) | 386 | 386 brani nel catalogo | 0 | 0 |
| Karaoke (clip) | 64 | 64 brani in banca | 0 | 0 |
| **Totale con loop/effetti** | **530** | **530** | **0** | **0** |

Tutti i riferimenti presenti hanno un file, tutti i file hanno un riferimento. Slug dei loop tutti risolti; nessun `404` audio nelle prove browser. I 530 riferimenti (loop/effetti, Musica, Karaoke) stanno su 491 file: 39 brani sono condivisi fra i due banchi. In `static/media/music` ci sono 421 file, 10 dei quali solo in `media-it.json`; 64 brani karaoke hanno testi sincronizzati.

## Livelli e durate dei loop

| Loop | Durata | LUFS | Picco vero | Testa | Coda | Salto al seam (bordo file) |
|---|---|---|---|---|---|---|
| lobby | 107,2 s | −23,0 | −11,1 | **silenzio** | −57,9 dB | 0 |
| gioco-bomba | 102,9 s | −22,9 | −6,8 | −27,7 dB | **−58,0 dB** | 0,001 |
| gioco-tennis | 98,8 s | −23,0 | −12,0 | −27,5 dB | **−52,0 dB** | 0,002 |
| gioco-casino | 117,0 s | −23,0 | −9,8 | **−97,1 dB** | −23,6 dB | 0 |
| gioco-cavallo | 111,5 s | −23,0 | −8,8 | −22,9 dB | **−85,4 dB** | 0,002 |
| classifica | 117,0 s | −23,0 | −8,2 | −21,9 dB | −25,8 dB | 0,002 |
| gioco-arena | 60,0 s | −23,0 | −5,3 | −13,0 dB | −29,0 dB | 0,005 |
| gioco-speed-rush | 60,0 s | −23,0 | −5,0 | −13,8 dB | **−43,1 dB** | 0 |
| gioco-biglie | 60,0 s | −23,0 | −4,5 | −16,3 dB | −27,0 dB | 0 |
| gioco-timeline | 60,0 s | −23,1 | −2,8 | −12,8 dB | −28,7 dB | 0,016 |
| gioco-ultima-spiaggia | 60,0 s | −23,0 | −6,2 | −14,5 dB | −21,3 dB | 0,009 |
| gioco-azzardo | 60,0 s | −23,1 | −8,1 | −17,3 dB | −25,1 dB | 0,005 |
| gioco-sette-e-mezzo | 60,0 s | −23,0 | −9,2 | −18,6 dB | −26,7 dB | 0,003 |
| gioco-caccia | 60,5 s | −23,1 | −4,5 | −20,6 dB | **−74,1 dB** | 0 |
| gioco-casino-finale | 60,0 s | −23,0 | −4,7 | −11,9 dB | −21,5 dB | 0 |

**Lettura:** un loop è "liscio" se testa e coda hanno livello simile. Lobby (testa quasi muta), casino (testa −97 dB contro coda −23,6), cavallo, caccia, bomba, tennis e speed-rush hanno una coda o una testa molto più bassa dell'altra. Ai bordi del file il salto non fa click (0–0,016), ma il **silenzio** creava una pausa ritmica innaturale. Dal 9 dicembre il player usa la finestra utile del buffer, sceglie la coppia di campioni con il salto minore e non riavvolge quella parte.

## Bug

### BUG-AUDIO-01 — MEDIA — AUDIO — CORRETTO
**Dove:** TV (tutti i giochi con loop di sottofondo) · **Riproduzione:** misura statica su 15/15 loop.

**Atteso:** il loop di sottofondo non deve avere buchi udibili al riavvolgimento (o va in crossfade).

**Osservato:** `sound-player.ts` impostava `source.loop = true` senza una finestra utile. Sette loop hanno testa o coda sotto −40 dB: `lobby` (testa 0,72 s, coda 0,56 s), `gioco-bomba` (coda 2,85 s), `gioco-casino` (testa 0,69 s), `gioco-cavallo` (coda 1,45 s), `gioco-caccia` (testa/coda 0,06 s), `gioco-tennis` (coda 0,16 s), `gioco-speed-rush` (testa/coda 0,02 s). Ogni giro riavvolgeva anche quella parte.

**Evidenza:** `dati/audio.json` → `loop[].misura.pcm.headRmsDb/tailRmsDb`, `loopSeam.sospetto=false` (nessun click), misure ffmpeg nel log.

**Correzione (9 dicembre 2026):** `findLoopWindow` misura il primo e l’ultimo campione sopra −40 dB. I 20 ms sono una finestra di ricerca **dentro** il segnale, non un margine esterno: il codice sceglie la coppia di campioni con il salto minore, quindi non riaggiunge silenzio a testa e coda. `SoundPlayer` imposta `loopStart`/`loopEnd`, apre il bed e i loop evento dentro la finestra e riprende da lì dopo una pausa. I file non sono stati ricodificati. **Verifica:** `loop-window.spec.ts` 7/7, `sound-player.spec.ts` 7/7; misura PCM dei file sopra; salto massimo al nuovo punto di giunzione **0,0003** su 21 file e tutti i canali. **Prova in regia:** `/audio` ha la sezione «PROVA GIUNZIONE — 7 LOOP CORRETTI»; ogni pulsante parte 3 s prima del seam con la stessa finestra del player, e `audio-lab.component.spec.ts` 3/3.

### BUG-AUDIO-02 — BASSA — AUDIO
**Dove:** effetti · **Riproduzione:** 20/20.

**Atteso:** un effetto udibile.

**Osservato:** gli effetti durano < 400 ms e `ebur128` li misura a −70 LUFS (limite dello strumento, sotto la sua finestra di integrazione). I picchi veri sono −1,3…−4,7 dBFS, quindi **non sono muti**: è solo un limite della misura. Non è un bugaudio; lo annoto per non confondere "−70" con "silenzio".

## Cosa non è stato possibile verificare

- **Qualità delle clip sintetiche:** 372 clip Musica e 53 Karaoke sono toni di prova da 30 s; caricamento e avvio sono verificati, il contenuto musicale no.
- **Taglio esatto a 4/12/8 s (Musica) e a fine riga (Karaoke):** gli E2E verificano che la clip parta e che lo stop cada dentro la clip; non misurano il campione audio al millisecondo.
- **Ducking e proprietario unico del canale:** la mappa (`bed-map.ts`/`bed-loops.ts`) è coerente a livello di dati (uno slug per atto/gioco); non ho fatto una prova dedicata di sovrapposizione. Lo stato dell'audio engine nel browser è stato letto nelle schermate di gioco: un solo bed attivo per fase nelle prove effettuate.
- **Temi Musica:** tutti e nove i temi sono presenti nel catalogo; la copertura live di ogni tema non è garantita senza riavviare il backend con `QUIZZONE_MUSIC_THEME`. Verificati a livello dati (386 brani, 53 Colonne sonore con `work`, 30 Pubblicità con `campaign`).

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Tutti i riferimenti audio del catalogo hanno un file | OK (80/80) |
| Nessun file orfano | OK (0) |
| 15 loop a loudness uniforme −23 LUFS ±0,1 | OK |
| Nessun clipping nei loop (picco max −2,8 dBFS) | OK |
| Nessun click al punto di giunzione (salto ≤ 0,0003 dopo il taglio; bordo file ≤ 0,016) | OK |
| Effetti tutti < 400 ms e non muti | OK |
| Slug dei loop mappati per atto e per gioco | OK |
| Pubblicità con `campaign` e Colonne sonore con `work` (dati) | OK |
| Un solo bed per fase nelle schermate osservate | OK (stato browser) |
| 386/386 clip Musica presenti (`musica-audio.mjs --require`) | OK |
| 64/64 clip Karaoke presenti, 64 con testi (`karaoke.mjs --require`) | OK |
| E2E Musica: 5/5 clip caricate, 30 s, nessun 404 | OK |
| E2E Karaoke: 5/5 manche, testi 7–9 righe, gettoni 100→1000 | OK |

I media non sono versionati (`static/media/` e `lyrics-bonus-it.json` sono in `.gitignore`): questi esiti valgono per l'ambiente di prova; un deploy senza media ripresenta i 404.

## Rettifica 10 dicembre 2026

Il collaudo del 7 dicembre parlava di 372 clip Musica sintetiche. La banca locale usata ora è reale:

- `node scripts/checks/musica-audio.mjs --require` passa con 386/386 brani presenti;
- `node scripts/checks/musica-temi.mjs` passa su 3 serate, con Pubblicità e Colonne sonore;
- sul disco locale ci sono 411 file `.m4a`: 347 a 44,1 kHz stereo, 64 a 48 kHz stereo, tutti sopra 300 kB;
- non c'è alcun tono mono a 22,05 kHz e non ho ripristinato nessun file;
- `scarica-audio-musica.mjs` converte solo in AAC 128k, senza filtri;
- il suono "ovattato" veniva dal vecchio lowpass del player (`clarityFilter` 520 Hz → 19 kHz), non dalla banca.
