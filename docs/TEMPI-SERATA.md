# Tempi della serata

> **Versione di gioco 4.0.6 —  17 dicembre 2026.**

Quanto dura la serata, ricavato dai tempi dichiarati dai giochi. Qui c'è solo il
**tempo di gioco dei quaranta round**: intro, classifiche rapide e dettagliate,
bonus e pause d'atto stanno fuori e li decide la regia.

La tabella non si aggiorna a mano: ogni gioco espone la propria durata accanto
alle costanti che la compongono (`QUIZ_ROUND_SECONDS`, `MUSIC_ROUND_SECONDS`,
`BIGLIE_ROUND_SECONDS`, …). `round-durations.spec.ts` ricalcola tutto dal codice
e fallisce se questo documento non combacia più.

## Un round per gioco

| Gioco | Durata | Come nasce |
| --- | --- | --- |
| Quiz | 1'36" | 4 manche da 15 s più 3 s di reveal e 8 s di respiro fra le manche |
| Musica | 3'10" | 5 manche: 30 s di ascolto continuo con prenotazione aperta + 8 s di reveal |
| Indovina chi | 4'00" | 4 manche da 45 s più 15 s di reveal, un indizio ogni 15 s |
| Ruota della fortuna | 2'05" | 3 s di presentazione, 2 manche da 60 s, 6 s di frase dopo ogni manche |
| Timeline | 0'45" | un timer per round |
| Time Buzzer | 1'45" | 3 manche: 5 s di slot, 20 s di bersaglio, 5 s di respiro, 5 s di countdown |
| Bomba | 3'10" | 30 s di lettura + 20 s per squadra, con 8 squadre: in sala cresce di 20 s per squadra |
| Tennis Battle | 5'00" | le sfide si giocano in parallelo: conta il timer, non la somma |
| Ultima spiaggia | 0'42" | 12 s per scegliere il livello, 20 s per rispondere, 10 s di reveal |
| Azzardo | 5'57" | 8 manche da 30 s di puntata e 7 s di reveal, 8 s di lettura fra le manche, più 5 s di finale |
| Arena Battle Royale | 2'10" | un timer per round |
| Speed Rush | 1'30" | un timer per round |
| Biglie | 2'55" | intro 8 s, scelta 10 s, due gare da 70 s con countdown 3 s, respiro 4 s, finale 7 s |

## Gli atti

Con otto squadre in sala e con venti, per vedere quanto pesa la Bomba:

| Atto | Con 8 squadre | Con 20 squadre |
| --- | --- | --- |
| 1 | 19'39" | 19'39" |
| 2 | 22'10" | 22'10" |
| 3 | 19'38" | 19'38" |
| 4 | 19'45" | 23'45" |
| 5 | 18'37" | 22'37" |

L'atto 1 apre con la Musica e chiude con l'Ultima spiaggia; l'atto 5 cresce con
la seconda Bomba: con venti squadre è il più lungo.

## La serata, per numero di squadre

| Squadre | Quaranta round |
| --- | --- |
| 4 | 97'09" |
| 8 | 99'49" |
| 10 | 101'09" |
| 14 | 103'49" |
| 20 | 107'49" |

Solo la Bomba dipende dalla sala: 30 s di lettura + 20 s per squadra, due volte nella serata.
Tutto il resto è uguale con quattro o con venti squadre. A questi minuti vanno
aggiunti i cinque bonus (Karaoke, Sette e Mezzo, Caccia al tesoro, Cavallo, Casino · 7 manche), le
cinque classifiche rapide e le cinque dettagliate.

## Come si legge in regia

- Prima di ogni gioco la TV mostra il cartello «MODALITÀ ESTRATTA» per
  **8 secondi**: è fuori dal tempo di gioco qui sopra.
- Un atto sta fra i **18 e i 22 minuti** di gioco con otto squadre: se la
  scaletta si allunga, il tempo si perde nelle pause, non nei round.
- Il respiro fra le manche è già contato: 8 s nel Quiz e 8 s nell'Azzardo. La
  domanda dopo è a schermo e leggibile con il cronometro fermo, e il 3-2-1 non
  si ripete.
- Tennis (5') e Musica (3'10") sono i due round da non aprire a fine serata se
  la sala è stanca.
- Con venti squadre l'atto 4 e l'atto 5 crescono di quattro minuti l'uno per la
  Bomba: sono i due momenti in cui conviene avere il presentatore libero.
