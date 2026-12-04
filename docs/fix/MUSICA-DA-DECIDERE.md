# Musica — cose da decidere e da verificare

> **Versione di gioco 3.9.1 — 4 dicembre 2026.** Torna al piano
> `docs/fix/RIEPILOGO-V-FINALE-2026-12-04.md` e al registro
> `docs/fix/REGISTRO-V10.md`.

Questo file raccoglie solo ciò che non è chiuso da solo: brani recuperati ma
non ancora ascoltabili, associazioni da confermare, scelte di dati che vanno
approvate. Nessun brano è stato scartato in silenzio.

## 1. F-1 — i brani del push `ba48f1b` (366) sono tornati

Il catalogo è passato da **281** a **390** brani e la banca da **277** a **386**.
I brani rimessi sono **80** (Dance 20, Latino 21, Rap 28, Colonne sonore 8,
più le correzioni già presenti in HEAD). La Pubblicità è rifatta da zero (F-2):
i 30 spot del vecchio elenco 1958–1990 non avevano una campagna e sono fuori
finestra.

**Doppioni non rimessi** (la versione di HEAD è quella corretta, con l'opera e
l'anno sistemati):

| Brano del push | Versione tenuta |
|---|---|
| Peabo Bryson & Regina Belle — A Whole New World (1992) | Lea Salonga & Brad Kane — A Whole New World (1992) |
| Huey Lewis & The News — The Power of Love (1985) | Huey Lewis and the News — The Power of Love (1985) |
| Nicholas Britell — Succession (Main Title Theme) (2018) | Nicholas Britell — Succession Theme (2018) |
| Hans Zimmer & Lisa Gerrard — Now We Are Free (2000) | Lisa Gerrard & Hans Zimmer — Now We Are Free (2000) |

Le correzioni di HEAD restano tutte: Toxic 2004, La Camisa Negra 2005, gli anni
verificati e gli 8 difficili di Pop/Latino.

**Audio.** I file `.m4a` non sono versionati. Gli 80 brani hanno il percorso
che avevano nel tuo push (es. `/media/music/gala-freed-from-desire.m4a`):
`npm run check:musica-audio` elenca quelli che mancano, `--require` fallisce.
Con `scripts/generate-questions/generate_media.py` si scaricano e
`node scripts/banche/tagga-musica.mjs` rigenera la banca senza perdere le
soluzioni (M-1).

## 2. 47 vs 45 «Colonne sonore» — risolto

I due brani in più nel catalogo erano, e sono ancora, **senza anteprima
locale**, quindi `tagga-musica` li scarta dalla banca:

- **Kyle Dixon & Michael Stein — Stranger Things Theme (2016)**
- **I Cavalieri del Re — La canzone dell'Uomo Tigre (1980)**

Non sono stati cancellati: restano in catalogo, entrano in banca appena c'è
l'audio, e la loro assenza è **dichiarata** in `scripts/banche/musica-conteggi.json`
(`inCatalogoSenzaBanca`). Il test `musica-conteggi.test.mjs` fallisce se la
differenza cambia senza che il file lo dica. Oggi: catalogo 55, banca 53.
Gli altri due brani in catalogo e non in banca sono **Las Ketchup — Aserejé** e
**Geolier — Ipocrita**, stessa causa.

## 3. F-2 — Pubblicità: i 30 spot e le fonti

Tutti gli spot sono stati collegati a una fonte esplicita. Gli scartati non sono
entrati (D-5): Dash, Lavazza, Iliad, Burger King, McDonald's, Findus, Adidas,
Gatorade, Martini e San Pellegrino non hanno un brano licenziato documentato;
Samsung/Rovazzi era ambiguo tra "Tre" e Samsung.

| # | Brano (anno) | Campagna (anno) | Fonte |
|---|---|---|---|
| 1 | Feist — 1234 (2007) | Apple — iPod nano «1234» (2007) | reuters.com (Billboard, 29/09/2007) |
| 2 | Yael Naim — New Soul (2007) | Apple — MacBook Air «New Soul» (2008) | en.wikipedia.org/wiki/New_Soul |
| 3 | CSS — Music Is My Hot, Hot Sex (2006) | Apple — iPod touch «Touch» (2007) | en.wikipedia.org/wiki/Music_Is_My_Hot_Hot_Sex |
| 4 | The Ting Tings — Shut Up and Let Me Go (2008) | Apple — iPod + iTunes «Gamma» (2008) | christchurchcitylibraries.com (Apple ad list) |
| 5 | Chairlift — Bruises (2008) | Apple — iPod nano «Paint» (2008) | cyberprmusic.com (Billboard Maximum Exposure 2008) |
| 6 | Paul McCartney — Dance Tonight (2007) | Apple — iPod + iTunes «Mandolin» (2007) | music.fandom.com Apple ad list |
| 7 | Giovanni Allevi — Back to Life (2006) | Fiat — Nuova 500 «La nuova Fiat appartiene a tutti noi» (2007) | it.wikipedia.org/wiki/Giovanni_Allevi; facilerent.it |
| 8 | The Killers — All These Things That I've Done (2004) | Nike — «Courage», 20 anni di Just Do It (2008) | campaignlive.co.uk, 18/07/2008 |
| 9 | Mahmood & Blanco — Brividi (2022) | Spotify — Sanremo «Con Spotify Sanremo non finisce mai» (2023) | dentsu.com; insidemarketing.it |
| 10 | La Rappresentante di Lista — Ciao ciao (2022) | Spotify — Sanremo «Ascolta la playlist. Responsabilmente» (2024) | dentsu.com; engage.it |
| 11 | Alfa — Bellissimissima (2023) | Birra Moretti — «Filtrata a freddo» (2024) | brand-news.it |
| 12 | Luis Miguel — Noi ragazzi di oggi (1985) | Birra Moretti — «Come piace a noi» (2025) | brand-news.it |
| 13 | War — Why Can't We Be Friends? (1975) | Peroni — 175° anniversario (2021) | brand-news.it |
| 14 | Tiziano Ferro — Lento/Veloce (2017) | Cornetto Algida — spot Cornetto (2017) | sorrisi.com, playlist maggio 2017 |
| 15 | Fedez & J-Ax — Italiana (2018) | Cornetto Algida — spot Cornetto (2018) | sorrisi.com, playlist maggio 2018 |
| 16 | Fedez, Annalisa & Articolo 31 — Disco Paradise (2023) | Cornetto Algida — campagna estiva (2023) | sorrisi.com, playlist pubblicità |
| 17 | The Kolors — Karma (2024) | Cornetto Algida — campagna estiva (2024) | sorrisi.com, playlist pubblicità |
| 18 | Måneskin — Fear for Nobody (2018) | TIM — spot TIM (2019) | sorrisi.com, gennaio 2019 |
| 19 | Måneskin — Baby Said (2023) | TIM — spot TIM (2023) | sorrisi.com, playlist pubblicità |
| 20 | Sister Sledge — We Are Family (1979) | Wind — spot con Fabio Rovazzi (2019) | sorrisi.com, maggio 2019 |
| 21 | Tiziano Ferro — La differenza tra me e te (2011) | Vodafone — spot Vodafone (2018) | sorrisi.com, settembre 2018 |
| 22 | Rescue — Your Eyes (2015) | Birra Moretti — «Le Regionali» (2015) | adcgroup.it (Armando Testa) |
| 23 | Vinicio Capossela — Che coss'è l'amor (1996) | Barilla — Pesto «Il gusto amato da tutti» (2022) | brand-news.it |
| 24 | Roger Hodgson — Give a Little Bit (1977) | Nutella — spot Natale (2020) | sorrisi.com, dicembre 2020 |
| 25 | Tony Dallara — Come prima (1957) | Coca-Cola — «Pool Boy», Taste the Feeling (2017) | allmusicitalia.it; campaignlive.com |
| 26 | Feist — Pleasure (2017) | Campari — «Creation» di Paolo Sorrentino (2017) | sorrisi.com, ottobre 2017; nuovecanzoni.com |
| 27 | Domenico Modugno — Nel blu dipinto di blu (1958) | Amazon Prime Video — «Vola con noi», Sanremo (2021) | engage.it, 15/03/2021 |
| 28 | Lou Johnson — There's Always Something There to Remind Me (1964) | Amazon Prime — «Separation», It's on Prime (2023) | aboutamazon.com, 25/05/2023; ispot.tv |
| 29 | Plastic Bertrand — Ça plane pour moi (1977) | Heineken — 150 anni «Whatever You Call Us» (2023) | ispot.tv; rockandrollgarage.com |
| 30 | Imagine Dragons — Walking the Wire (2017) | Kinder Bueno — spot Kinder Bueno (2017) | sorrisi.com, ottobre 2017 |

**Da verificare (tenuti, segnalati, non scartati):**

- **Noi ragazzi di oggi — Luis Miguel (1985)** nello spot Moretti 2025: la
  fonte è una testata di settore, non il sito del brand.
- **Your Eyes — Rescue (2015)** per Moretti «Le Regionali»: il brano è di un
  progetto omonimo, l'anno della campagna va confermato sul sito Moretti.
- **Walking the Wire — Imagine Dragons (2017)** in Kinder Bueno: la playlist
  Sorrisi di ottobre 2017 lo elenca, ma il soggetto preciso non è indicato.
- **Music Is My Hot, Hot Sex** è del 2006 (album *Cansei de Ser Sexy*), lo spot
  del 2007: se si vuole l'anno del singolo, è il 2007.
- **Ça plane pour moi**: singolo belga 1977, hit internazionale 1978. Il
  catalogo tiene il 1977 dell'uscita.

## 4. Brani recuperati da verificare uno per uno

Gli 80 brani rimessi portano l'anno e l'associazione del tuo push: non li ho
ripassati tutti su una fonte in questo giro (sarebbero 80 ricerche). Restano
quindi «da verificare» nella stessa forma del registro v10, con priorità a
questi, dove l'anno o l'associazione è meno scontata:

- Gala — Freed from Desire (1996) · Snap! — Rhythm Is a Dancer (1992) ·
  Technotronic — Pump Up the Jam (1989)
- K-Klass — Rhythm Is a Mystery (1991) · The Bucketheads — The Bomb! (1995) ·
  Prezioso feat. Marvin — Tell Me Why (1999)
- Gabry Ponte — Geordie (2002): è la cover dance, non il brano di Fabrizio De
  André; confermare che sia quella giusta per la serata.
- Tacabro — Tacatá (2011) · Michel Teló — Ai Se Eu Te Pego (2011)
- Shablo, Geolier & Sfera Ebbasta — M' manc (2020)
- Ghali — Ninna Nanna (2016): il file del push è la versione strumentale.
- Dave Porter — Breaking Bad Main Title Theme (2008): il file del push è la
  «Extended Version».
- Giorgio Vanni — Naruto Shippuden (2011): l'opera è stata uniformata a
  «Naruto Shippuden» per non avere due risposte Naruto nello stesso round.
