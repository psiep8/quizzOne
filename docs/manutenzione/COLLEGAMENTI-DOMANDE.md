# Collegamenti fra domande (NF-07)

Generato da `node scripts/audit-banche.mjs --write` con le stesse regole e soglie
di `QuestionConnections.java`: stessa risposta, risposta nel testo dell'altra, ≥2 entità
distintive comuni, Jaccard token-set ≥ 0.60, trigrammi ≥ 0.90, gruppo comune.

Domande/eventi controllati: **1725**. Coppie collegate: **2109**
(con gruppo comune: 164; stessa categoria e stessa risposta: 458).

| Tipo | Coppie |
| --- | --- |
| azzardo/azzardo | 548 |
| azzardo/timeline | 23 |
| quiz/azzardo | 386 |
| quiz/quiz | 914 |
| quiz/timeline | 221 |
| timeline/timeline | 17 |

Le coppie con un `gruppo` comune sono marcate nei JSON e non escono insieme; per le altre
il filtro di estrazione le blocca comunque nello stesso round e nella stessa serata.

## Coppie collegate

| ID A | Testo A | ID B | Testo B | Motivo |
| --- | --- | --- | --- | --- |
| `quiz-storia-01` | In che anno è iniziata la Rivoluzione francese? → 1789 | `tf-storia-11` | La Rivoluzione francese iniziò nel 1789. → VERO | la risposta «1789» compare nel testo dell'altra |
| `quiz-storia-01` | In che anno è iniziata la Rivoluzione francese? → 1789 | `azzardo#65` | In che anno è scoppiata la Rivoluzione francese? → 1789 | stessa risposta «1789» |
| `quiz-storia-01` | In che anno è iniziata la Rivoluzione francese? → 1789 | `azzardo#154` | In che anno è iniziata la Rivoluzione americana? → 1775 | testo simile (Jaccard 0.60) |
| `quiz-storia-03` | Quale muro è caduto nel 1989, segnando la fine della Guerra Fredda? → Il Muro di Berlino | `quiz-storia-11` | In che anno è caduto il Muro di Berlino? → 1989 | gruppo comune «muro-berlino» (gruppo) |
| `quiz-storia-03` | Quale muro è caduto nel 1989, segnando la fine della Guerra Fredda? → Il Muro di Berlino | `tf-storia-10` | Il Muro di Berlino è caduto nel 1975. → FALSO | gruppo comune «muro-berlino» (gruppo) |
| `quiz-storia-03` | Quale muro è caduto nel 1989, segnando la fine della Guerra Fredda? → Il Muro di Berlino | `quiz-politica-21` | In quale anno è caduto il regime di Ceaușescu in Romania? → 1989 | la risposta «1989» compare nel testo dell'altra |
| `quiz-storia-03` | Quale muro è caduto nel 1989, segnando la fine della Guerra Fredda? → Il Muro di Berlino | `azzardo#34` | In che anno è uscita Like a Prayer di Madonna? → 1989 | la risposta «1989» compare nel testo dell'altra |
| `quiz-storia-03` | Quale muro è caduto nel 1989, segnando la fine della Guerra Fredda? → Il Muro di Berlino | `azzardo#61` | In che anno è caduto il Muro di Berlino? → 1989 | gruppo comune «muro-berlino» (gruppo) |
| `quiz-storia-03` | Quale muro è caduto nel 1989, segnando la fine della Guerra Fredda? → Il Muro di Berlino | `azzardo#103` | Qual è l'anno di nascita di Daniel Radcliffe? → 1989 | la risposta «1989» compare nel testo dell'altra |
| `quiz-storia-03` | Quale muro è caduto nel 1989, segnando la fine della Guerra Fredda? → Il Muro di Berlino | `azzardo#107` | Qual è l'anno di nascita di Taylor Swift? → 1989 | la risposta «1989» compare nel testo dell'altra |
| `quiz-storia-03` | Quale muro è caduto nel 1989, segnando la fine della Guerra Fredda? → Il Muro di Berlino | `azzardo#166` | In che anno è stato costruito il Muro di Berlino? → 1961 | gruppo comune «muro-berlino» (gruppo) |
| `quiz-storia-03` | Quale muro è caduto nel 1989, segnando la fine della Guerra Fredda? → Il Muro di Berlino | `azzardo#235` | In che anno è uscita Personal Jesus di Depeche Mode? → 1989 | la risposta «1989» compare nel testo dell'altra |
| `quiz-storia-03` | Quale muro è caduto nel 1989, segnando la fine della Guerra Fredda? → Il Muro di Berlino | `timeline#8` | Caduta del Muro di Berlino | gruppo comune «muro-berlino» (gruppo) |
| `quiz-storia-03` | Quale muro è caduto nel 1989, segnando la fine della Guerra Fredda? → Il Muro di Berlino | `timeline#119` | Costruzione del Muro di Berlino | gruppo comune «muro-berlino» (gruppo) |
| `quiz-storia-04` | Quale condottiero francese fu sconfitto nella battaglia di Waterloo? → Napoleone | `quiz-storia-14` | Quale battaglia del 1815 segnò la sconfitta definitiva di Napoleone? → Waterloo | gruppo comune «napoleone» (gruppo) |
| `quiz-storia-04` | Quale condottiero francese fu sconfitto nella battaglia di Waterloo? → Napoleone | `tf-storia-08` | Napoleone Bonaparte è morto in esilio sull'isola di Sant'Elena. → VERO | gruppo comune «napoleone» (gruppo) |
| `quiz-storia-04` | Quale condottiero francese fu sconfitto nella battaglia di Waterloo? → Napoleone | `azzardo#155` | In che anno Napoleone prese il potere con il colpo di Stato del 18 brumaio? → 1799 | la risposta «Napoleone» compare nel testo dell'altra |
| `quiz-storia-04` | Quale condottiero francese fu sconfitto nella battaglia di Waterloo? → Napoleone | `azzardo#156` | In che anno è stato incoronato imperatore Napoleone? → 1804 | la risposta «Napoleone» compare nel testo dell'altra |
| `quiz-storia-04` | Quale condottiero francese fu sconfitto nella battaglia di Waterloo? → Napoleone | `azzardo#157` | In che anno è iniziata la campagna di Russia di Napoleone? → 1812 | la risposta «Napoleone» compare nel testo dell'altra |
| `quiz-storia-04` | Quale condottiero francese fu sconfitto nella battaglia di Waterloo? → Napoleone | `timeline#115` | Incoronazione di Napoleone | gruppo comune «napoleone» (gruppo) |
| `quiz-storia-06` | Quale re d'Inghilterra firmò la Magna Carta nel 1215? → Giovanni Senza Terra | `timeline#66` | Magna Carta in Inghilterra | gruppo comune «magna-carta» (gruppo) |
| `quiz-storia-07` | Quale trattato pose fine alla Prima guerra mondiale con la Germania? → Il trattato di Versailles | `quiz-sport-27` | Quale nazione ha vinto il Mondiale di calcio del 2014? → La Germania | la risposta «La Germania» compare nel testo dell'altra |
| `quiz-storia-07` | Quale trattato pose fine alla Prima guerra mondiale con la Germania? → Il trattato di Versailles | `azzardo#259` | In che anno è stato firmato il Trattato di Versailles? → 1919 | la risposta «Il trattato di Versailles» compare nel testo dell'altra |
| `quiz-storia-09` | Chi fu il primo re dell'Italia unita nel 1861? → Vittorio Emanuele II | `tf-storia-09` | L'Unità d'Italia è stata proclamata nel 1861. → VERO | entità comuni: 1861, italia |
| `quiz-storia-09` | Chi fu il primo re dell'Italia unita nel 1861? → Vittorio Emanuele II | `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-storia-09` | Chi fu il primo re dell'Italia unita nel 1861? → Vittorio Emanuele II | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-storia-09` | Chi fu il primo re dell'Italia unita nel 1861? → Vittorio Emanuele II | `azzardo#64` | In che anno è nato il Regno d'Italia? → 1861 | la risposta «1861» compare nel testo dell'altra |
| `quiz-storia-09` | Chi fu il primo re dell'Italia unita nel 1861? → Vittorio Emanuele II | `azzardo#152` | In che anno è iniziata la guerra di secessione americana? → 1861 | la risposta «1861» compare nel testo dell'altra |
| `quiz-storia-11` | In che anno è caduto il Muro di Berlino? → 1989 | `tf-storia-10` | Il Muro di Berlino è caduto nel 1975. → FALSO | gruppo comune «muro-berlino» (gruppo) |
| `quiz-storia-11` | In che anno è caduto il Muro di Berlino? → 1989 | `quiz-politica-21` | In quale anno è caduto il regime di Ceaușescu in Romania? → 1989 | stessa risposta «1989» |
| `quiz-storia-11` | In che anno è caduto il Muro di Berlino? → 1989 | `spiaggia-geografia-facile-01` | Qual è la capitale della Germania? → Berlino | la risposta «Berlino» compare nel testo dell'altra |
| `quiz-storia-11` | In che anno è caduto il Muro di Berlino? → 1989 | `azzardo#34` | In che anno è uscita Like a Prayer di Madonna? → 1989 | stessa risposta «1989» |
| `quiz-storia-11` | In che anno è caduto il Muro di Berlino? → 1989 | `azzardo#61` | In che anno è caduto il Muro di Berlino? → 1989 | gruppo comune «muro-berlino» (gruppo) |
| `quiz-storia-11` | In che anno è caduto il Muro di Berlino? → 1989 | `azzardo#103` | Qual è l'anno di nascita di Daniel Radcliffe? → 1989 | stessa risposta «1989» |
| `quiz-storia-11` | In che anno è caduto il Muro di Berlino? → 1989 | `azzardo#107` | Qual è l'anno di nascita di Taylor Swift? → 1989 | stessa risposta «1989» |
| `quiz-storia-11` | In che anno è caduto il Muro di Berlino? → 1989 | `azzardo#166` | In che anno è stato costruito il Muro di Berlino? → 1961 | gruppo comune «muro-berlino» (gruppo) |
| `quiz-storia-11` | In che anno è caduto il Muro di Berlino? → 1989 | `azzardo#235` | In che anno è uscita Personal Jesus di Depeche Mode? → 1989 | stessa risposta «1989» |
| `quiz-storia-11` | In che anno è caduto il Muro di Berlino? → 1989 | `timeline#8` | Caduta del Muro di Berlino | gruppo comune «muro-berlino» (gruppo) |
| `quiz-storia-11` | In che anno è caduto il Muro di Berlino? → 1989 | `timeline#119` | Costruzione del Muro di Berlino | gruppo comune «muro-berlino» (gruppo) |
| `quiz-storia-12` | Chi fu il primo uomo a mettere piede sulla Luna? → Neil Armstrong | `quiz-scienza-spazio-01` | Qual è il satellite naturale della Terra? → La Luna | la risposta «La Luna» compare nel testo dell'altra |
| `quiz-storia-14` | Quale battaglia del 1815 segnò la sconfitta definitiva di Napoleone? → Waterloo | `tf-storia-08` | Napoleone Bonaparte è morto in esilio sull'isola di Sant'Elena. → VERO | gruppo comune «napoleone» (gruppo) |
| `quiz-storia-14` | Quale battaglia del 1815 segnò la sconfitta definitiva di Napoleone? → Waterloo | `azzardo#79` | In che anno è avvenuta la battaglia di Waterloo? → 1815 | la risposta «Waterloo» compare nel testo dell'altra |
| `quiz-storia-14` | Quale battaglia del 1815 segnò la sconfitta definitiva di Napoleone? → Waterloo | `azzardo#80` | In che anno si è tenuto il Congresso di Vienna? → 1815 | la risposta «1815» compare nel testo dell'altra |
| `quiz-storia-14` | Quale battaglia del 1815 segnò la sconfitta definitiva di Napoleone? → Waterloo | `timeline#115` | Incoronazione di Napoleone | gruppo comune «napoleone» (gruppo) |
| `quiz-storia-16` | Quale dinastia regnò in Francia dal 987 al 1328? → I Capetingi | `quiz-geografia-21` | Quale Paese copre il maggior numero di fusi orari? → La Francia | la risposta «La Francia» compare nel testo dell'altra |
| `quiz-storia-16` | Quale dinastia regnò in Francia dal 987 al 1328? → I Capetingi | `quiz-curiosita-08` | Quale paese ha il maggior numero di fusi orari? → La Francia | la risposta «La Francia» compare nel testo dell'altra |
| `quiz-storia-17` | In che anno l'Italia entrò nella Prima guerra mondiale? → 1915 | `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-storia-17` | In che anno l'Italia entrò nella Prima guerra mondiale? → 1915 | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-storia-20` | Quale trattato del 1648 chiuse la Guerra dei Trent'anni? → La pace di Westfalia | `azzardo#252` | In che anno è stata firmata la Pace di Westfalia? → 1648 | la risposta «La pace di Westfalia» compare nel testo dell'altra |
| `quiz-storia-22` | Quale condottiero cartaginese attraversò le Alpi con gli elefanti? → Annibale | `quiz-geografia-18` | Quale catena montuosa separa l'Italia dalla Francia a ovest? → Le Alpi | la risposta «Le Alpi» compare nel testo dell'altra |
| `quiz-storia-24` | Chi fu proclamato imperatore tedesco nella Sala degli Specchi nel 1871? → Guglielmo I | `spiaggia-storia-mediofacile-01` | In che anno Roma divenne capitale d'Italia? → 1871 | la risposta «1871» compare nel testo dell'altra |
| `quiz-storia-24` | Chi fu proclamato imperatore tedesco nella Sala degli Specchi nel 1871? → Guglielmo I | `azzardo#81` | In che anno è stata proclamata l'unificazione della Germania? → 1871 | la risposta «1871» compare nel testo dell'altra |
| `quiz-storia-25` | Quale civiltà precolombiana costruì Machu Picchu? → Gli Inca | `tf-geografia-viaggi-21` | Il Machu Picchu si trova in Perù. → VERO | gruppo comune «machu-picchu» (gruppo) |
| `quiz-storia-25` | Quale civiltà precolombiana costruì Machu Picchu? → Gli Inca | `tf-geografia-viaggi-29` | Il Machu Picchu è stato costruito dai Maya. → FALSO | gruppo comune «machu-picchu» (gruppo) |
| `tf-storia-01` | La Prima Guerra Mondiale è iniziata nel 1914. → VERO | `spiaggia-storia-facile-01` | In che anno è iniziata la Prima guerra mondiale? → 1914 | la risposta «1914» compare nel testo dell'altra |
| `tf-storia-01` | La Prima Guerra Mondiale è iniziata nel 1914. → VERO | `azzardo#82` | In che anno è iniziata la Prima guerra mondiale? → 1914 | la risposta «1914» compare nel testo dell'altra |
| `tf-storia-01` | La Prima Guerra Mondiale è iniziata nel 1914. → VERO | `azzardo#258` | In che anno è avvenuto l'attentato di Sarajevo? → 1914 | la risposta «1914» compare nel testo dell'altra |
| `tf-storia-03` | La battaglia di Lepanto fu combattuta nel 1571. → VERO | `tf-storia-18` | La battaglia di Lepanto fu combattuta nel 1521. → FALSO | gruppo comune «battaglia-lepanto» (gruppo) |
| `tf-storia-03` | La battaglia di Lepanto fu combattuta nel 1571. → VERO | `spiaggia-storia-mediofacile-02` | Quale battaglia del 1571 vide la Lega Santa battere la flotta ottomana? → Lepanto | la risposta «Lepanto» compare nel testo dell'altra |
| `tf-storia-04` | L'Unione Sovietica si è dissolta nel 1991. → VERO | `azzardo#35` | In che anno è uscita Smells Like Teen Spirit di Nirvana? → 1991 | la risposta «1991» compare nel testo dell'altra |
| `tf-storia-04` | L'Unione Sovietica si è dissolta nel 1991. → VERO | `azzardo#46` | In che anno è uscita Nothing Else Matters di Metallica? → 1991 | la risposta «1991» compare nel testo dell'altra |
| `tf-storia-04` | L'Unione Sovietica si è dissolta nel 1991. → VERO | `azzardo#47` | In che anno è uscita Losing My Religion di R.E.M.? → 1991 | la risposta «1991» compare nel testo dell'altra |
| `tf-storia-04` | L'Unione Sovietica si è dissolta nel 1991. → VERO | `azzardo#49` | In che anno è uscita Under the Bridge di Red Hot Chili Peppers? → 1991 | la risposta «1991» compare nel testo dell'altra |
| `tf-storia-04` | L'Unione Sovietica si è dissolta nel 1991. → VERO | `azzardo#74` | In che anno è caduta l'Unione Sovietica? → 1991 | la risposta «1991» compare nel testo dell'altra |
| `tf-storia-04` | L'Unione Sovietica si è dissolta nel 1991. → VERO | `azzardo#117` | Qual è l'anno di nascita di Ed Sheeran? → 1991 | la risposta «1991» compare nel testo dell'altra |
| `tf-storia-04` | L'Unione Sovietica si è dissolta nel 1991. → VERO | `azzardo#170` | In che anno è avvenuta la Guerra del Golfo? → 1991 | la risposta «1991» compare nel testo dell'altra |
| `tf-storia-05` | Il trattato di Tordesillas divise le zone di espansione tra Spagna e Portogallo. → VERO | `tf-storia-19` | La bolla Inter cetera del 1493 divise il Nuovo Mondo tra Spagna e Portogallo. → VERO | gruppo comune «tordesillas» (gruppo) |
| `tf-storia-05` | Il trattato di Tordesillas divise le zone di espansione tra Spagna e Portogallo. → VERO | `quiz-musica-27` | In quale Paese è nato il fado? → Il Portogallo | la risposta «Il Portogallo» compare nel testo dell'altra |
| `tf-storia-07` | La caduta dell'Impero romano d'Occidente è avvenuta nel 1492. → FALSO | `spiaggia-storia-media-02` | In che anno Cristoforo Colombo arrivò per la prima volta in America? → 1492 | la risposta «1492» compare nel testo dell'altra |
| `tf-storia-07` | La caduta dell'Impero romano d'Occidente è avvenuta nel 1492. → FALSO | `azzardo#66` | In che anno Colombo arrivò in America? → 1492 | la risposta «1492» compare nel testo dell'altra |
| `tf-storia-07` | La caduta dell'Impero romano d'Occidente è avvenuta nel 1492. → FALSO | `azzardo#245` | In che anno è caduto il regno di Granada? → 1492 | la risposta «1492» compare nel testo dell'altra |
| `tf-storia-07` | La caduta dell'Impero romano d'Occidente è avvenuta nel 1492. → FALSO | `timeline#1` | Caduta dell'Impero romano d'Occidente | entità comuni: impero, occidente |
| `tf-storia-08` | Napoleone Bonaparte è morto in esilio sull'isola di Sant'Elena. → VERO | `timeline#115` | Incoronazione di Napoleone | gruppo comune «napoleone» (gruppo) |
| `tf-storia-09` | L'Unità d'Italia è stata proclamata nel 1861. → VERO | `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | la risposta «L'Italia» compare nel testo dell'altra |
| `tf-storia-09` | L'Unità d'Italia è stata proclamata nel 1861. → VERO | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `tf-storia-09` | L'Unità d'Italia è stata proclamata nel 1861. → VERO | `azzardo#64` | In che anno è nato il Regno d'Italia? → 1861 | la risposta «1861» compare nel testo dell'altra |
| `tf-storia-09` | L'Unità d'Italia è stata proclamata nel 1861. → VERO | `azzardo#152` | In che anno è iniziata la guerra di secessione americana? → 1861 | la risposta «1861» compare nel testo dell'altra |
| `tf-storia-10` | Il Muro di Berlino è caduto nel 1975. → FALSO | `spiaggia-geografia-facile-01` | Qual è la capitale della Germania? → Berlino | la risposta «Berlino» compare nel testo dell'altra |
| `tf-storia-10` | Il Muro di Berlino è caduto nel 1975. → FALSO | `azzardo#32` | In che anno è uscita Bohemian Rhapsody di Queen? → 1975 | la risposta «1975» compare nel testo dell'altra |
| `tf-storia-10` | Il Muro di Berlino è caduto nel 1975. → FALSO | `azzardo#61` | In che anno è caduto il Muro di Berlino? → 1989 | gruppo comune «muro-berlino» (gruppo) |
| `tf-storia-10` | Il Muro di Berlino è caduto nel 1975. → FALSO | `azzardo#92` | Qual è l'anno di nascita di Angelina Jolie? → 1975 | la risposta «1975» compare nel testo dell'altra |
| `tf-storia-10` | Il Muro di Berlino è caduto nel 1975. → FALSO | `azzardo#100` | Qual è l'anno di nascita di Kate Winslet? → 1975 | la risposta «1975» compare nel testo dell'altra |
| `tf-storia-10` | Il Muro di Berlino è caduto nel 1975. → FALSO | `azzardo#164` | In che anno è finita la guerra del Vietnam? → 1975 | la risposta «1975» compare nel testo dell'altra |
| `tf-storia-10` | Il Muro di Berlino è caduto nel 1975. → FALSO | `azzardo#166` | In che anno è stato costruito il Muro di Berlino? → 1961 | gruppo comune «muro-berlino» (gruppo) |
| `tf-storia-10` | Il Muro di Berlino è caduto nel 1975. → FALSO | `azzardo#221` | In che anno è uscita Born to Run di Bruce Springsteen? → 1975 | la risposta «1975» compare nel testo dell'altra |
| `tf-storia-10` | Il Muro di Berlino è caduto nel 1975. → FALSO | `timeline#8` | Caduta del Muro di Berlino | gruppo comune «muro-berlino» (gruppo) |
| `tf-storia-10` | Il Muro di Berlino è caduto nel 1975. → FALSO | `timeline#119` | Costruzione del Muro di Berlino | gruppo comune «muro-berlino» (gruppo) |
| `tf-storia-11` | La Rivoluzione francese iniziò nel 1789. → VERO | `azzardo#65` | In che anno è scoppiata la Rivoluzione francese? → 1789 | la risposta «1789» compare nel testo dell'altra |
| `tf-storia-12` | Augusto fu il primo imperatore romano. → VERO | `spiaggia-storia-mediodifficile-01` | Chi fu il primo imperatore di Roma? → Augusto | la risposta «Augusto» compare nel testo dell'altra |
| `tf-storia-13` | La Prima guerra mondiale terminò nel 1918. → VERO | `azzardo#11` | Qual è l'anno di nascita di Nelson Mandela? → 1918 | la risposta «1918» compare nel testo dell'altra |
| `tf-storia-13` | La Prima guerra mondiale terminò nel 1918. → VERO | `azzardo#83` | In che anno è finita la Prima guerra mondiale? → 1918 | la risposta «1918» compare nel testo dell'altra |
| `tf-storia-14` | Cristoforo Colombo arrivò in America nel 1492. → VERO | `spiaggia-storia-media-02` | In che anno Cristoforo Colombo arrivò per la prima volta in America? → 1492 | la risposta «1492» compare nel testo dell'altra |
| `tf-storia-14` | Cristoforo Colombo arrivò in America nel 1492. → VERO | `azzardo#66` | In che anno Colombo arrivò in America? → 1492 | la risposta «1492» compare nel testo dell'altra |
| `tf-storia-14` | Cristoforo Colombo arrivò in America nel 1492. → VERO | `azzardo#245` | In che anno è caduto il regno di Granada? → 1492 | la risposta «1492» compare nel testo dell'altra |
| `tf-storia-15` | La Guerra dei Cent'anni durò esattamente cento anni. → FALSO | `azzardo#242` | In che anno è finita la Guerra dei Cent'anni? → 1453 | entità comuni: cent anni, guerra |
| `tf-storia-17` | Il Sacro Romano Impero fu fondato da Carlo Magno nell'800. → VERO | `timeline#2` | Incoronazione di Carlo Magno | gruppo comune «carlo-magno» (gruppo) |
| `tf-storia-18` | La battaglia di Lepanto fu combattuta nel 1521. → FALSO | `spiaggia-storia-mediofacile-02` | Quale battaglia del 1571 vide la Lega Santa battere la flotta ottomana? → Lepanto | la risposta «Lepanto» compare nel testo dell'altra |
| `tf-storia-18` | La battaglia di Lepanto fu combattuta nel 1521. → FALSO | `azzardo#248` | In che anno si è tenuta la Dieta di Worms? → 1521 | la risposta «1521» compare nel testo dell'altra |
| `tf-storia-19` | La bolla Inter cetera del 1493 divise il Nuovo Mondo tra Spagna e Portogallo. → VERO | `quiz-musica-27` | In quale Paese è nato il fado? → Il Portogallo | la risposta «Il Portogallo» compare nel testo dell'altra |
| `quiz-geografia-01` | Qual è la capitale dell'Australia? → Canberra | `tf-geografia-08` | La capitale dell'Australia è Sydney. → FALSO | gruppo comune «canberra-australia» (gruppo) |
| `quiz-geografia-02` | Qual è la capitale della Francia? → Parigi | `quiz-geografia-21` | Quale Paese copre il maggior numero di fusi orari? → La Francia | la risposta «La Francia» compare nel testo dell'altra |
| `quiz-geografia-02` | Qual è la capitale della Francia? → Parigi | `quiz-curiosita-08` | Quale paese ha il maggior numero di fusi orari? → La Francia | la risposta «La Francia» compare nel testo dell'altra |
| `quiz-geografia-02` | Qual è la capitale della Francia? → Parigi | `quiz-geografia-viaggi-01` | Quale monumento simbolo di Parigi è una torre di ferro? → La Torre Eiffel | la risposta «Parigi» compare nel testo dell'altra |
| `quiz-geografia-02` | Qual è la capitale della Francia? → Parigi | `tf-politica-attualità-20` | L'accordo di Parigi fissa un obiettivo di limitazione del riscaldamento globale. → VERO | la risposta «Parigi» compare nel testo dell'altra |
| `quiz-geografia-02` | Qual è la capitale della Francia? → Parigi | `spiaggia-arte-facile-02` | In quale città si trova la Torre Eiffel? → Parigi | stessa risposta «Parigi» |
| `quiz-geografia-02` | Qual è la capitale della Francia? → Parigi | `azzardo#255` | In che anno è stato firmato il Trattato di Parigi che chiuse la Rivoluzione americana? → 1783 | la risposta «Parigi» compare nel testo dell'altra |
| `quiz-geografia-03` | Qual è la montagna più alta del mondo? → L'Everest | `timeline#14` | Hillary e Tenzing raggiungono l'Everest | gruppo comune «everest» (gruppo) |
| `quiz-geografia-04` | Qual è l'oceano più grande? → Il Pacifico | `quiz-curiosita-22` | Qual è l'oceano più profondo in media? → Il Pacifico | stessa risposta «Il Pacifico» |
| `quiz-geografia-04` | Qual è l'oceano più grande? → Il Pacifico | `tf-geografia-viaggi-22` | Il Canale di Panama collega l'Atlantico al Pacifico. → VERO | la risposta «Il Pacifico» compare nel testo dell'altra |
| `quiz-geografia-07` | Quale stretto separa l'Europa dall'Africa? → Gibilterra | `quiz-geografia-13` | In quale continente si trova il deserto del Sahara? → Africa | la risposta «Africa» compare nel testo dell'altra |
| `quiz-geografia-08` | Quale capitale europea si trova sul Danubio ed è nata dall'unione di Buda e Pest? → Budapest | `quiz-geografia-viaggi-13` | Quale capitale europea è attraversata dal Danubio e ha il castello di Buda? → Budapest | stessa risposta «Budapest» |
| `quiz-geografia-10` | Quale Stato è il più piccolo del mondo? → Città del Vaticano | `quiz-natura-16` | Qual è il mammifero più piccolo del mondo? → Il pipistrello calabrone | testo simile (Jaccard 0.67) |
| `quiz-geografia-12` | Qual è il fiume più lungo d'Italia? → Il Po | `tf-geografia-01` | Il Po è il fiume più lungo d'Italia. → VERO | la risposta «Il Po» compare nel testo dell'altra |
| `quiz-geografia-12` | Qual è il fiume più lungo d'Italia? → Il Po | `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-geografia-12` | Qual è il fiume più lungo d'Italia? → Il Po | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-geografia-13` | In quale continente si trova il deserto del Sahara? → Africa | `tf-geografia-03` | Il deserto del Sahara si trova in Asia. → FALSO | gruppo comune «sahara» (gruppo) |
| `quiz-geografia-13` | In quale continente si trova il deserto del Sahara? → Africa | `tf-geografia-20` | Il Capo di Buona Speranza è il punto più meridionale dell'Africa. → FALSO | la risposta «Africa» compare nel testo dell'altra |
| `quiz-geografia-13` | In quale continente si trova il deserto del Sahara? → Africa | `quiz-natura-08` | Quale deserto caldo è il più grande del mondo? → Il Sahara | la risposta «Il Sahara» compare nel testo dell'altra |
| `quiz-geografia-13` | In quale continente si trova il deserto del Sahara? → Africa | `spiaggia-geografia-media-01` | Qual è il fiume più lungo dell'Africa? → Il Nilo | la risposta «Africa» compare nel testo dell'altra |
| `quiz-geografia-13` | In quale continente si trova il deserto del Sahara? → Africa | `spiaggia-geografia-difficile-02` | Qual è la vetta più alta dell'Africa? → Il Kilimangiaro | la risposta «Africa» compare nel testo dell'altra |
| `quiz-geografia-13` | In quale continente si trova il deserto del Sahara? → Africa | `azzardo#55` | In che anno è uscita Africa di Toto? → 1982 | la risposta «Africa» compare nel testo dell'altra |
| `quiz-geografia-14` | Qual è la capitale del Portogallo? → Lisbona | `quiz-musica-27` | In quale Paese è nato il fado? → Il Portogallo | la risposta «Il Portogallo» compare nel testo dell'altra |
| `quiz-geografia-14` | Qual è la capitale del Portogallo? → Lisbona | `tf-politica-18` | Il trattato di Lisbona è entrato in vigore nel 2009. → VERO | la risposta «Lisbona» compare nel testo dell'altra |
| `quiz-geografia-14` | Qual è la capitale del Portogallo? → Lisbona | `spiaggia-politica-difficile-01` | In quale anno è entrato in vigore il trattato di Lisbona? → 2009 | la risposta «Lisbona» compare nel testo dell'altra |
| `quiz-geografia-15` | Quale mare bagna la costa di Napoli? → Il mar Tirreno | `quiz-sport-26` | Quale squadra ha vinto lo scudetto di Serie A nella stagione 2022-2023? → Il Napoli | la risposta «Il Napoli» compare nel testo dell'altra |
| `quiz-geografia-15` | Quale mare bagna la costa di Napoli? → Il mar Tirreno | `quiz-cibo-04` | Quale città è famosa in tutto il mondo per la pizza? → Napoli | la risposta «Napoli» compare nel testo dell'altra |
| `quiz-geografia-16` | Qual è la valuta ufficiale del Regno Unito? → La sterlina | `quiz-politica-23` | Quale Paese ha lasciato l'Unione europea nel 2020? → Il Regno Unito | la risposta «Il Regno Unito» compare nel testo dell'altra |
| `quiz-geografia-16` | Qual è la valuta ufficiale del Regno Unito? → La sterlina | `tf-politica-04` | Il Regno Unito è una monarchia costituzionale. → VERO | entità comuni: regno, unito |
| `quiz-geografia-16` | Qual è la valuta ufficiale del Regno Unito? → La sterlina | `azzardo#300` | Quanti paesi confinano con Regno Unito? → 1 | entità comuni: regno, unito |
| `quiz-geografia-16` | Qual è la valuta ufficiale del Regno Unito? → La sterlina | `timeline#73` | Uscita del Regno Unito dall'Unione Europea | entità comuni: regno, unito |
| `quiz-geografia-17` | Quale Stato africano è il più esteso per superficie? → L'Algeria | `azzardo#329` | Quanti paesi confinano con Algeria? → 7 | la risposta «L'Algeria» compare nel testo dell'altra |
| `quiz-geografia-18` | Quale catena montuosa separa l'Italia dalla Francia a ovest? → Le Alpi | `quiz-geografia-21` | Quale Paese copre il maggior numero di fusi orari? → La Francia | la risposta «La Francia» compare nel testo dell'altra |
| `quiz-geografia-18` | Quale catena montuosa separa l'Italia dalla Francia a ovest? → Le Alpi | `tf-geografia-09` | Il Monte Bianco si trova al confine tra Italia e Francia. → VERO | entità comuni: francia, italia |
| `quiz-geografia-18` | Quale catena montuosa separa l'Italia dalla Francia a ovest? → Le Alpi | `tf-geografia-16` | Il Monte Bianco è la vetta più alta delle Alpi. → VERO | la risposta «Le Alpi» compare nel testo dell'altra |
| `quiz-geografia-18` | Quale catena montuosa separa l'Italia dalla Francia a ovest? → Le Alpi | `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-geografia-18` | Quale catena montuosa separa l'Italia dalla Francia a ovest? → Le Alpi | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-geografia-18` | Quale catena montuosa separa l'Italia dalla Francia a ovest? → Le Alpi | `quiz-curiosita-08` | Quale paese ha il maggior numero di fusi orari? → La Francia | la risposta «La Francia» compare nel testo dell'altra |
| `quiz-geografia-21` | Quale Paese copre il maggior numero di fusi orari? → La Francia | `tf-geografia-09` | Il Monte Bianco si trova al confine tra Italia e Francia. → VERO | la risposta «La Francia» compare nel testo dell'altra |
| `quiz-geografia-21` | Quale Paese copre il maggior numero di fusi orari? → La Francia | `tf-arte-18` | Il Bauhaus è nato in Francia. → FALSO | la risposta «La Francia» compare nel testo dell'altra |
| `quiz-geografia-21` | Quale Paese copre il maggior numero di fusi orari? → La Francia | `quiz-motori-03` | Come si chiama la gara di durata più famosa, corsa in Francia? → La 24 Ore di Le Mans | la risposta «La Francia» compare nel testo dell'altra |
| `quiz-geografia-21` | Quale Paese copre il maggior numero di fusi orari? → La Francia | `tf-motori-14` | La 24 Ore di Le Mans si corre in Francia. → VERO | la risposta «La Francia» compare nel testo dell'altra |
| `quiz-geografia-21` | Quale Paese copre il maggior numero di fusi orari? → La Francia | `quiz-curiosita-08` | Quale paese ha il maggior numero di fusi orari? → La Francia | stessa risposta «La Francia» |
| `quiz-geografia-21` | Quale Paese copre il maggior numero di fusi orari? → La Francia | `quiz-arte-architettura-07` | Quale cattedrale gotica ha le guglie più alte di Francia? → Notre-Dame di Rouen | la risposta «La Francia» compare nel testo dell'altra |
| `quiz-geografia-21` | Quale Paese copre il maggior numero di fusi orari? → La Francia | `azzardo#272` | Quanti paesi confinano con Francia? → 8 | la risposta «La Francia» compare nel testo dell'altra |
| `quiz-geografia-21` | Quale Paese copre il maggior numero di fusi orari? → La Francia | `azzardo#332` | Quanti milioni di abitanti ha Francia? → 68 | la risposta «La Francia» compare nel testo dell'altra |
| `quiz-geografia-22` | Quale lago è il più salato del mondo? → Il Mar Morto | `ah-hard-23` | Qual è il mare più salato? → Mar Morto | gruppo comune «mar-morto» (gruppo) |
| `quiz-geografia-23` | Qual è la capitale della Nuova Zelanda? → Wellington | `quiz-sport-21` | Quale nazione ha vinto la prima Coppa del Mondo di rugby nel 1987? → La Nuova Zelanda | la risposta «La Nuova Zelanda» compare nel testo dell'altra |
| `tf-geografia-01` | Il Po è il fiume più lungo d'Italia. → VERO | `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | la risposta «L'Italia» compare nel testo dell'altra |
| `tf-geografia-01` | Il Po è il fiume più lungo d'Italia. → VERO | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `tf-geografia-03` | Il deserto del Sahara si trova in Asia. → FALSO | `quiz-natura-08` | Quale deserto caldo è il più grande del mondo? → Il Sahara | la risposta «Il Sahara» compare nel testo dell'altra |
| `tf-geografia-07` | Il Kilimangiaro si trova in Kenya. → FALSO | `spiaggia-geografia-difficile-02` | Qual è la vetta più alta dell'Africa? → Il Kilimangiaro | la risposta «Il Kilimangiaro» compare nel testo dell'altra |
| `tf-geografia-09` | Il Monte Bianco si trova al confine tra Italia e Francia. → VERO | `tf-geografia-16` | Il Monte Bianco è la vetta più alta delle Alpi. → VERO | gruppo comune «monte-bianco» (gruppo) |
| `tf-geografia-09` | Il Monte Bianco si trova al confine tra Italia e Francia. → VERO | `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | la risposta «L'Italia» compare nel testo dell'altra |
| `tf-geografia-09` | Il Monte Bianco si trova al confine tra Italia e Francia. → VERO | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `tf-geografia-09` | Il Monte Bianco si trova al confine tra Italia e Francia. → VERO | `quiz-curiosita-08` | Quale paese ha il maggior numero di fusi orari? → La Francia | la risposta «La Francia» compare nel testo dell'altra |
| `tf-geografia-09` | Il Monte Bianco si trova al confine tra Italia e Francia. → VERO | `ah-easy-09` | Qual è il colore del latte? → Bianco | la risposta «Bianco» compare nel testo dell'altra |
| `tf-geografia-11` | Il Nilo attraversa l'Egitto. → VERO | `spiaggia-geografia-media-01` | Qual è il fiume più lungo dell'Africa? → Il Nilo | la risposta «Il Nilo» compare nel testo dell'altra |
| `tf-geografia-13` | La capitale del Canada è Toronto. → FALSO | `ah-hard-26` | Qual è la capitale del Canada? → Ottawa | gruppo comune «canada-capitale» (gruppo) |
| `tf-geografia-16` | Il Monte Bianco è la vetta più alta delle Alpi. → VERO | `ah-easy-09` | Qual è il colore del latte? → Bianco | la risposta «Bianco» compare nel testo dell'altra |
| `quiz-scienza-01` | Qual è l'elemento chimico con simbolo Fe? → Ferro | `quiz-scienza-03` | Quale elemento chimico ha come simbolo O? → Ossigeno | testo simile (Jaccard 0.75) |
| `quiz-scienza-01` | Qual è l'elemento chimico con simbolo Fe? → Ferro | `tf-scienza-07` | Il simbolo chimico del ferro è Fe. → VERO | la risposta «Ferro» compare nel testo dell'altra |
| `quiz-scienza-01` | Qual è l'elemento chimico con simbolo Fe? → Ferro | `quiz-geografia-viaggi-01` | Quale monumento simbolo di Parigi è una torre di ferro? → La Torre Eiffel | la risposta «Ferro» compare nel testo dell'altra |
| `quiz-scienza-01` | Qual è l'elemento chimico con simbolo Fe? → Ferro | `ah-medium-17` | Quale elemento chimico ha simbolo Au? → Oro | testo simile (Jaccard 0.60) |
| `quiz-scienza-01` | Qual è l'elemento chimico con simbolo Fe? → Ferro | `ah-hard-29` | Qual è l'elemento chimico con simbolo W? → Tungsteno | testo simile (Jaccard 0.75) |
| `quiz-scienza-02` | Qual è il pianeta più vicino al Sole? → Mercurio | `tf-scienza-10` | Il Sole è un pianeta. → FALSO | testo simile (Jaccard 0.67) |
| `quiz-scienza-02` | Qual è il pianeta più vicino al Sole? → Mercurio | `ah-medium-15` | Quale pianeta è il più vicino al Sole? → Mercurio | stessa risposta «Mercurio» |
| `quiz-scienza-03` | Quale elemento chimico ha come simbolo O? → Ossigeno | `tf-natura-03` | Le piante producono ossigeno tramite la fotosintesi. → VERO | la risposta «Ossigeno» compare nel testo dell'altra |
| `quiz-scienza-03` | Quale elemento chimico ha come simbolo O? → Ossigeno | `ah-medium-17` | Quale elemento chimico ha simbolo Au? → Oro | testo simile (Jaccard 0.75) |
| `quiz-scienza-03` | Quale elemento chimico ha come simbolo O? → Ossigeno | `ah-hard-29` | Qual è l'elemento chimico con simbolo W? → Tungsteno | testo simile (Jaccard 1.00) |
| `quiz-scienza-05` | Quale gas assorbono le piante durante la fotosintesi? → L'anidride carbonica | `quiz-natura-natura-02` | Quale gas rilasciano le piante durante la fotosintesi? → L'ossigeno | gruppo comune «fotosintesi» (gruppo) |
| `quiz-scienza-06` | Quale metallo è liquido a temperatura ambiente? → Il mercurio | `spiaggia-curiosita-facile-02` | Quale metallo liquido è usato nei termometri tradizionali? → Il mercurio | stessa risposta «Il mercurio» |
| `quiz-scienza-07` | Quale organo pompa il sangue nel corpo umano? → Il cuore | `quiz-scienza-16` | Quante camere ha il cuore umano? → Quattro | la risposta «Il cuore» compare nel testo dell'altra |
| `quiz-scienza-08` | Chi ha formulato la teoria della relatività? → Albert Einstein | `azzardo#1` | Qual è l'anno di nascita di Albert Einstein? → 1879 | la risposta «Albert Einstein» compare nel testo dell'altra |
| `quiz-scienza-08` | Chi ha formulato la teoria della relatività? → Albert Einstein | `timeline#19` | Einstein pubblica la relatività ristretta | gruppo comune «einstein-relativita» (gruppo) |
| `quiz-scienza-08` | Chi ha formulato la teoria della relatività? → Albert Einstein | `timeline#133` | Einstein pubblica la relatività generale | gruppo comune «einstein-relativita» (gruppo) |
| `quiz-scienza-09` | Qual è il pianeta con la massa maggiore del sistema solare? → Giove | `quiz-musica-25` | Quale tonalità ha il Concerto per clarinetto di Mozart? → La maggiore | la risposta «La maggiore» compare nel testo dell'altra |
| `quiz-scienza-09` | Qual è il pianeta con la massa maggiore del sistema solare? → Giove | `quiz-curiosita-15` | Qual è il pianeta più grande del sistema solare? → Giove | stessa risposta «Giove» |
| `quiz-scienza-09` | Qual è il pianeta con la massa maggiore del sistema solare? → Giove | `spiaggia-curiosita-difficile-01` | Quale pianeta ha il campo magnetico più intenso del sistema solare? → Giove | stessa risposta «Giove» |
| `quiz-scienza-10` | Quale particella è stata confermata sperimentalmente al CERN nel 2012? → Il bosone di Higgs | `tf-scienza-16` | Il bosone di Higgs è stato osservato per la prima volta al CERN nel 2012. → VERO | gruppo comune «bosone-higgs» (gruppo) |
| `quiz-scienza-10` | Quale particella è stata confermata sperimentalmente al CERN nel 2012? → Il bosone di Higgs | `spiaggia-scienza-difficile-01` | Quale particella è associata al campo che dà massa alle altre? → Il bosone di Higgs | gruppo comune «bosone-higgs» (gruppo) |
| `quiz-scienza-10` | Quale particella è stata confermata sperimentalmente al CERN nel 2012? → Il bosone di Higgs | `azzardo#140` | In che anno è uscita Call Me Maybe di Carly Rae Jepsen? → 2012 | la risposta «2012» compare nel testo dell'altra |
| `quiz-scienza-10` | Quale particella è stata confermata sperimentalmente al CERN nel 2012? → Il bosone di Higgs | `timeline#24` | Conferma del bosone di Higgs | gruppo comune «bosone-higgs» (gruppo) |
| `quiz-scienza-11` | Quante lune ha la Terra? → Una | `ah-easy-06` | Su quale pianeta viviamo? → Terra | la risposta «Terra» compare nel testo dell'altra |
| `quiz-scienza-12` | Quale gas respirano gli esseri umani per vivere? → L'ossigeno | `tf-natura-03` | Le piante producono ossigeno tramite la fotosintesi. → VERO | la risposta «L'ossigeno» compare nel testo dell'altra |
| `quiz-scienza-12` | Quale gas respirano gli esseri umani per vivere? → L'ossigeno | `quiz-natura-natura-02` | Quale gas rilasciano le piante durante la fotosintesi? → L'ossigeno | stessa risposta «L'ossigeno» |
| `quiz-scienza-13` | Qual è l'unità di misura della forza nel Sistema Internazionale? → Il newton | `ah-hard-28` | Qual è l'unità di misura della forza? → Newton | gruppo comune «isaac-newton» (gruppo) |
| `quiz-scienza-13` | Qual è l'unità di misura della forza nel Sistema Internazionale? → Il newton | `spiaggia-scienza-media-01` | Qual è l'unità di misura della potenza nel Sistema Internazionale? → Il watt | entità comuni: internazionale, sistema |
| `quiz-scienza-13` | Qual è l'unità di misura della forza nel Sistema Internazionale? → Il newton | `spiaggia-curiosita-mediodifficile-01` | Qual è l'unità di misura della pressione nel Sistema Internazionale? → Il pascal | entità comuni: internazionale, sistema |
| `quiz-scienza-13` | Qual è l'unità di misura della forza nel Sistema Internazionale? → Il newton | `timeline#18` | Newton pubblica i Principia | gruppo comune «isaac-newton» (gruppo) |
| `quiz-scienza-15` | Qual è il simbolo chimico dell'oro? → Au | `ah-medium-17` | Quale elemento chimico ha simbolo Au? → Oro | la risposta «Au» compare nel testo dell'altra |
| `quiz-scienza-16` | Quante camere ha il cuore umano? → Quattro | `quiz-sport-06` | Quante volte l'Italia ha vinto i Mondiali di calcio? → Quattro | stessa risposta «Quattro» |
| `quiz-scienza-16` | Quante camere ha il cuore umano? → Quattro | `tf-sport-01` | Una partita di basket NBA si gioca in quattro quarti. → VERO | la risposta «Quattro» compare nel testo dell'altra |
| `quiz-scienza-16` | Quante camere ha il cuore umano? → Quattro | `tf-sport-10` | Le Olimpiadi estive si tengono ogni quattro anni. → VERO | la risposta «Quattro» compare nel testo dell'altra |
| `quiz-scienza-16` | Quante camere ha il cuore umano? → Quattro | `quiz-musica-18` | Quale compositore è noto per Le quattro stagioni? → Antonio Vivaldi | la risposta «Quattro» compare nel testo dell'altra |
| `quiz-scienza-16` | Quante camere ha il cuore umano? → Quattro | `tf-musica-18` | Le quattro stagioni sono state composte da Johann Sebastian Bach. → FALSO | la risposta «Quattro» compare nel testo dell'altra |
| `quiz-scienza-16` | Quante camere ha il cuore umano? → Quattro | `quiz-arte-21` | Quale artista realizzò la Fontana dei Quattro Fiumi a Roma? → Gian Lorenzo Bernini | la risposta «Quattro» compare nel testo dell'altra |
| `quiz-scienza-16` | Quante camere ha il cuore umano? → Quattro | `spiaggia-sport-mediofacile-01` | Ogni quanti anni si disputano i Giochi olimpici estivi? → Quattro | stessa risposta «Quattro» |
| `quiz-scienza-17` | Chi formulò le tre leggi del moto? → Isaac Newton | `quiz-sport-11` | Quanti set deve vincere una squadra per aggiudicarsi una partita di pallavolo? → Tre | la risposta «Tre» compare nel testo dell'altra |
| `quiz-scienza-20` | Che cosa misura l'unità astronomica? → La distanza media tra Terra e Sole | `tf-scienza-12` | La Terra impiega circa 365 giorni a completare un'orbita attorno al Sole. → VERO | entità comuni: sole, terra |
| `quiz-scienza-20` | Che cosa misura l'unità astronomica? → La distanza media tra Terra e Sole | `quiz-scienza-spazio-04` | Qual è la stella più vicina alla Terra dopo il Sole? → Proxima Centauri | entità comuni: sole, terra |
| `quiz-scienza-20` | Che cosa misura l'unità astronomica? → La distanza media tra Terra e Sole | `tf-scienza-spazio-12` | La luce del Sole impiega circa otto minuti a raggiungere la Terra. → VERO | entità comuni: sole, terra |
| `quiz-scienza-20` | Che cosa misura l'unità astronomica? → La distanza media tra Terra e Sole | `tf-scienza-spazio-14` | Un'eclissi solare avviene quando la Luna si frappone tra Sole e Terra. → VERO | entità comuni: sole, terra |
| `quiz-scienza-23` | Quale pianeta ha la rotazione più lenta del sistema solare? → Venere | `quiz-arte-03` | In quale museo si trova la Venere di Milo? → Al Louvre | la risposta «Venere» compare nel testo dell'altra |
| `quiz-scienza-23` | Quale pianeta ha la rotazione più lenta del sistema solare? → Venere | `quiz-curiosita-02` | Quale pianeta è il più caldo del sistema solare? → Venere | stessa risposta «Venere» |
| `quiz-scienza-23` | Quale pianeta ha la rotazione più lenta del sistema solare? → Venere | `spiaggia-scienza-mediodifficile-01` | Quale pianeta impiega più tempo a ruotare su sé stesso che a completare un anno? → Venere | stessa risposta «Venere» |
| `quiz-scienza-23` | Quale pianeta ha la rotazione più lenta del sistema solare? → Venere | `spiaggia-arte-mediofacile-01` | Chi ha dipinto La nascita di Venere? → Botticelli | la risposta «Venere» compare nel testo dell'altra |
| `quiz-scienza-24` | Qual è il pH di una soluzione neutra a 25 gradi? → 7 | `ah-easy-02` | Quanti giorni ha una settimana? → 7 | stessa risposta «7» |
| `quiz-scienza-24` | Qual è il pH di una soluzione neutra a 25 gradi? → 7 | `azzardo#285` | Quanti paesi confinano con Polonia? → 7 | stessa risposta «7» |
| `quiz-scienza-24` | Qual è il pH di una soluzione neutra a 25 gradi? → 7 | `azzardo#288` | Quanti paesi confinano con Ungheria? → 7 | stessa risposta «7» |
| `quiz-scienza-24` | Qual è il pH di una soluzione neutra a 25 gradi? → 7 | `azzardo#327` | Quanti paesi confinano con Iran? → 7 | stessa risposta «7» |
| `quiz-scienza-24` | Qual è il pH di una soluzione neutra a 25 gradi? → 7 | `azzardo#329` | Quanti paesi confinano con Algeria? → 7 | stessa risposta «7» |
| `quiz-scienza-25` | Quale particella ha carica elettrica negativa? → L'elettrone | `tf-scienza-15` | I protoni hanno carica elettrica negativa. → FALSO | gruppo comune «carica-elettrica» (gruppo) |
| `tf-scienza-04` | La velocità della luce nel vuoto è di circa 300.000 chilometri al secondo. → VERO | `tf-scienza-14` | Nel vuoto la luce viaggia a circa 300.000 chilometri al secondo. → VERO | gruppo comune «velocita-luce» (gruppo) |
| `tf-scienza-07` | Il simbolo chimico del ferro è Fe. → VERO | `quiz-arte-architettura-01` | Quale materiale rivoluzionò l'architettura dell'Ottocento permettendo grandi luci? → Il ferro | la risposta «Il ferro» compare nel testo dell'altra |
| `tf-scienza-09` | La Luna è un pianeta. → FALSO | `quiz-scienza-spazio-01` | Qual è il satellite naturale della Terra? → La Luna | la risposta «La Luna» compare nel testo dell'altra |
| `tf-scienza-10` | Il Sole è un pianeta. → FALSO | `ah-medium-15` | Quale pianeta è il più vicino al Sole? → Mercurio | testo simile (Jaccard 0.67) |
| `tf-scienza-12` | La Terra impiega circa 365 giorni a completare un'orbita attorno al Sole. → VERO | `quiz-scienza-spazio-04` | Qual è la stella più vicina alla Terra dopo il Sole? → Proxima Centauri | entità comuni: sole, terra |
| `tf-scienza-12` | La Terra impiega circa 365 giorni a completare un'orbita attorno al Sole. → VERO | `tf-scienza-spazio-12` | La luce del Sole impiega circa otto minuti a raggiungere la Terra. → VERO | entità comuni: sole, terra |
| `tf-scienza-12` | La Terra impiega circa 365 giorni a completare un'orbita attorno al Sole. → VERO | `tf-scienza-spazio-14` | Un'eclissi solare avviene quando la Luna si frappone tra Sole e Terra. → VERO | entità comuni: sole, terra |
| `tf-scienza-12` | La Terra impiega circa 365 giorni a completare un'orbita attorno al Sole. → VERO | `ah-easy-06` | Su quale pianeta viviamo? → Terra | la risposta «Terra» compare nel testo dell'altra |
| `tf-scienza-16` | Il bosone di Higgs è stato osservato per la prima volta al CERN nel 2012. → VERO | `spiaggia-scienza-difficile-01` | Quale particella è associata al campo che dà massa alle altre? → Il bosone di Higgs | gruppo comune «bosone-higgs» (gruppo) |
| `tf-scienza-16` | Il bosone di Higgs è stato osservato per la prima volta al CERN nel 2012. → VERO | `azzardo#140` | In che anno è uscita Call Me Maybe di Carly Rae Jepsen? → 2012 | la risposta «2012» compare nel testo dell'altra |
| `tf-scienza-16` | Il bosone di Higgs è stato osservato per la prima volta al CERN nel 2012. → VERO | `timeline#24` | Conferma del bosone di Higgs | gruppo comune «bosone-higgs» (gruppo) |
| `quiz-natura-02` | Quale animale è noto per cambiare colore? → Il camaleonte | `quiz-curiosita-17` | Quale animale ha la lingua più lunga rispetto al corpo? → Il camaleonte | stessa risposta «Il camaleonte» |
| `quiz-natura-03` | Quale organo permette ai pesci di respirare sott'acqua? → Le branchie | `tf-natura-05` | I delfini respirano attraverso le branchie. → FALSO | la risposta «Le branchie» compare nel testo dell'altra |
| `quiz-natura-05` | Qual è il gruppo animale più numeroso sulla Terra? → Gli insetti | `tf-natura-02` | I ragni sono insetti. → FALSO | la risposta «Gli insetti» compare nel testo dell'altra |
| `quiz-natura-05` | Qual è il gruppo animale più numeroso sulla Terra? → Gli insetti | `quiz-natura-natura-07` | Quale pianta carnivora cattura gli insetti con foglie a trappola? → La dionea | la risposta «Gli insetti» compare nel testo dell'altra |
| `quiz-natura-05` | Qual è il gruppo animale più numeroso sulla Terra? → Gli insetti | `tf-natura-natura-19` | Le piante carnivore ricavano l'energia dagli insetti e non dalla fotosintesi. → FALSO | la risposta «Gli insetti» compare nel testo dell'altra |
| `quiz-natura-05` | Qual è il gruppo animale più numeroso sulla Terra? → Gli insetti | `ah-easy-06` | Su quale pianeta viviamo? → Terra | la risposta «Terra» compare nel testo dell'altra |
| `quiz-natura-07` | Quale animale marino è un mammifero? → Il delfino | `quiz-natura-15` | Quale mammifero marino usa l'ecolocalizzazione per orientarsi? → Il delfino | stessa risposta «Il delfino» |
| `quiz-natura-08` | Quale deserto caldo è il più grande del mondo? → Il Sahara | `tf-natura-natura-15` | Il Sahara era una savana verde migliaia di anni fa. → VERO | la risposta «Il Sahara» compare nel testo dell'altra |
| `quiz-natura-08` | Quale deserto caldo è il più grande del mondo? → Il Sahara | `ah-hard-30` | Qual è il deserto più grande del mondo? → Antartico | testo simile (Jaccard 0.75) |
| `quiz-natura-09` | Quale parte della pianta assorbe acqua e sali minerali? → Le radici | `tf-natura-natura-12` | Le radici assorbono acqua e sali minerali. → VERO | la risposta «Le radici» compare nel testo dell'altra |
| `quiz-natura-11` | Quante zampe ha un ragno? → Otto | `quiz-motori-16` | Quanti cilindri ha un motore V8? → Otto | stessa risposta «Otto» |
| `quiz-natura-11` | Quante zampe ha un ragno? → Otto | `quiz-gaming-21` | Quanti bit compongono un byte? → Otto | stessa risposta «Otto» |
| `quiz-natura-11` | Quante zampe ha un ragno? → Otto | `tf-scienza-spazio-10` | Il sistema solare ha otto pianeti. → VERO | la risposta «Otto» compare nel testo dell'altra |
| `quiz-natura-11` | Quante zampe ha un ragno? → Otto | `tf-scienza-spazio-12` | La luce del Sole impiega circa otto minuti a raggiungere la Terra. → VERO | la risposta «Otto» compare nel testo dell'altra |
| `quiz-natura-11` | Quante zampe ha un ragno? → Otto | `spiaggia-scienza-facile-02` | Quanti pianeti compongono il sistema solare? → Otto | stessa risposta «Otto» |
| `quiz-natura-12` | Qual è l'uccello più grande del mondo? → Lo struzzo | `spiaggia-natura-mediofacile-01` | Qual è l'uccello più grande che non sa volare? → Lo struzzo | stessa risposta «Lo struzzo» |
| `quiz-natura-19` | Qual è il serpente velenoso più lungo del mondo? → Il cobra reale | `spiaggia-natura-mediodifficile-02` | Quale serpente è il più lungo del mondo? → Il pitone reticolato | testo simile (Jaccard 0.75) |
| `tf-natura-03` | Le piante producono ossigeno tramite la fotosintesi. → VERO | `quiz-natura-natura-02` | Quale gas rilasciano le piante durante la fotosintesi? → L'ossigeno | la risposta «L'ossigeno» compare nel testo dell'altra |
| `tf-natura-04` | Il panda gigante si nutre principalmente di bambù. → VERO | `quiz-curiosita-09` | Quale pianta è famosa per la crescita molto rapida? → Il bambù | la risposta «Il bambù» compare nel testo dell'altra |
| `tf-natura-06` | Il ghepardo è il felino più veloce. → VERO | `spiaggia-natura-facile-01` | Quale animale è il più veloce sulla terraferma? → Il ghepardo | la risposta «Il ghepardo» compare nel testo dell'altra |
| `tf-natura-08` | L'orso polare vive al Polo Sud. → FALSO | `timeline#123` | Amundsen raggiunge il Polo Sud | entità comuni: polo, sud |
| `tf-natura-09` | Il bambù è una pianta. → VERO | `quiz-curiosita-09` | Quale pianta è famosa per la crescita molto rapida? → Il bambù | la risposta «Il bambù» compare nel testo dell'altra |
| `tf-natura-10` | Le api producono miele. → VERO | `quiz-curiosita-06` | Quale cibo può conservarsi a lungo senza deteriorarsi? → Il miele | la risposta «Il miele» compare nel testo dell'altra |
| `tf-natura-12` | Il panda gigante si nutre quasi esclusivamente di bambù. → VERO | `quiz-curiosita-09` | Quale pianta è famosa per la crescita molto rapida? → Il bambù | la risposta «Il bambù» compare nel testo dell'altra |
| `tf-natura-16` | Il polpo ha tre cuori. → VERO | `quiz-sport-11` | Quanti set deve vincere una squadra per aggiudicarsi una partita di pallavolo? → Tre | la risposta «Tre» compare nel testo dell'altra |
| `tf-natura-16` | Il polpo ha tre cuori. → VERO | `quiz-curiosita-07` | Quale animale ha tre cuori? → Il polpo | la risposta «Il polpo» compare nel testo dell'altra |
| `quiz-sport-01` | Quanti giocatori per squadra scendono in campo nel calcio? → 11 | `azzardo#337` | Quanti milioni di abitanti ha Svezia? → 11 | stessa risposta «11» |
| `quiz-sport-01` | Quanti giocatori per squadra scendono in campo nel calcio? → 11 | `azzardo#349` | Quanti milioni di abitanti ha Cechia? → 11 | stessa risposta «11» |
| `quiz-sport-02` | In quale sport il punteggio si conta 15, 30, 40? → Il tennis | `tf-sport-12` | Nel tennis il punteggio 15, 30, 40 precede il game. → VERO | la risposta «Il tennis» compare nel testo dell'altra |
| `quiz-sport-02` | In quale sport il punteggio si conta 15, 30, 40? → Il tennis | `ah-hard-24` | Quanti giocatori ha una squadra di rugby in campo? → 15 | la risposta «15» compare nel testo dell'altra |
| `quiz-sport-02` | In quale sport il punteggio si conta 15, 30, 40? → Il tennis | `azzardo#352` | Quanti milioni di abitanti ha Canada? → 40 | la risposta «40» compare nel testo dell'altra |
| `quiz-sport-02` | In quale sport il punteggio si conta 15, 30, 40? → Il tennis | `timeline#107` | Tennis for Two, primo videogioco | gruppo comune «tennis» (gruppo) |
| `quiz-sport-05` | Di che colore è la maglia del leader del Tour de France? → Gialla | `tf-sport-13` | Il Tour de France si corre principalmente in Italia. → FALSO | gruppo comune «tour-de-france» (gruppo) |
| `quiz-sport-05` | Di che colore è la maglia del leader del Tour de France? → Gialla | `timeline#27` | Primo Tour de France | gruppo comune «tour-de-france» (gruppo) |
| `quiz-sport-06` | Quante volte l'Italia ha vinto i Mondiali di calcio? → Quattro | `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | gruppo comune «italia-calcio» (gruppo) |
| `quiz-sport-06` | Quante volte l'Italia ha vinto i Mondiali di calcio? → Quattro | `tf-sport-01` | Una partita di basket NBA si gioca in quattro quarti. → VERO | la risposta «Quattro» compare nel testo dell'altra |
| `quiz-sport-06` | Quante volte l'Italia ha vinto i Mondiali di calcio? → Quattro | `tf-sport-10` | Le Olimpiadi estive si tengono ogni quattro anni. → VERO | la risposta «Quattro» compare nel testo dell'altra |
| `quiz-sport-06` | Quante volte l'Italia ha vinto i Mondiali di calcio? → Quattro | `quiz-musica-18` | Quale compositore è noto per Le quattro stagioni? → Antonio Vivaldi | la risposta «Quattro» compare nel testo dell'altra |
| `quiz-sport-06` | Quante volte l'Italia ha vinto i Mondiali di calcio? → Quattro | `tf-musica-18` | Le quattro stagioni sono state composte da Johann Sebastian Bach. → FALSO | la risposta «Quattro» compare nel testo dell'altra |
| `quiz-sport-06` | Quante volte l'Italia ha vinto i Mondiali di calcio? → Quattro | `quiz-arte-21` | Quale artista realizzò la Fontana dei Quattro Fiumi a Roma? → Gian Lorenzo Bernini | la risposta «Quattro» compare nel testo dell'altra |
| `quiz-sport-06` | Quante volte l'Italia ha vinto i Mondiali di calcio? → Quattro | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-sport-06` | Quante volte l'Italia ha vinto i Mondiali di calcio? → Quattro | `spiaggia-sport-mediofacile-01` | Ogni quanti anni si disputano i Giochi olimpici estivi? → Quattro | stessa risposta «Quattro» |
| `quiz-sport-06` | Quante volte l'Italia ha vinto i Mondiali di calcio? → Quattro | `timeline#33` | L'Italia vince il Campionato europeo di calcio | gruppo comune «italia-calcio» (gruppo) |
| `quiz-sport-06` | Quante volte l'Italia ha vinto i Mondiali di calcio? → Quattro | `timeline#138` | Italia-Germania 4-3 ai Mondiali del Messico | gruppo comune «italia-calcio» (gruppo) |
| `quiz-sport-06` | Quante volte l'Italia ha vinto i Mondiali di calcio? → Quattro | `timeline#140` | L'Italia vince i Mondiali di calcio in Spagna | gruppo comune «italia-calcio» (gruppo) |
| `quiz-sport-06` | Quante volte l'Italia ha vinto i Mondiali di calcio? → Quattro | `timeline#141` | L'Italia ospita i Mondiali di calcio | gruppo comune «italia-calcio» (gruppo) |
| `quiz-sport-06` | Quante volte l'Italia ha vinto i Mondiali di calcio? → Quattro | `timeline#142` | L'Italia vince i Mondiali di calcio in Germania | gruppo comune «italia-calcio» (gruppo) |
| `quiz-sport-07` | Quale nazione ha vinto il primo Mondiale di calcio nel 1930? → L'Uruguay | `quiz-sport-19` | Quale nazionale ha vinto il primo campionato mondiale di calcio nel 1930? → L'Uruguay | stessa risposta «L'Uruguay» |
| `quiz-sport-07` | Quale nazione ha vinto il primo Mondiale di calcio nel 1930? → L'Uruguay | `azzardo#310` | Quanti paesi confinano con Uruguay? → 2 | la risposta «L'Uruguay» compare nel testo dell'altra |
| `quiz-sport-07` | Quale nazione ha vinto il primo Mondiale di calcio nel 1930? → L'Uruguay | `timeline#28` | Primo Mondiale di calcio in Uruguay | la risposta «L'Uruguay» compare nel testo dell'altra |
| `quiz-sport-08` | Quale classica ciclistica italiana si corre da Milano a Sanremo? → La Milano-Sanremo | `spiaggia-tv-facile-02` | In quale città si tiene il Festival della canzone italiana? → Sanremo | la risposta «Sanremo» compare nel testo dell'altra |
| `quiz-sport-10` | Quale pugile amava ripetere di essere il più grande, the greatest? → Muhammad Ali | `azzardo#19` | Qual è l'anno di nascita di Muhammad Ali? → 1942 | la risposta «Muhammad Ali» compare nel testo dell'altra |
| `quiz-sport-11` | Quanti set deve vincere una squadra per aggiudicarsi una partita di pallavolo? → Tre | `tf-sport-09` | Nel basket una schiacciata vale tre punti. → FALSO | la risposta «Tre» compare nel testo dell'altra |
| `quiz-sport-11` | Quanti set deve vincere una squadra per aggiudicarsi una partita di pallavolo? → Tre | `tf-sport-16` | Nel rugby una meta vale tre punti. → FALSO | la risposta «Tre» compare nel testo dell'altra |
| `quiz-sport-11` | Quanti set deve vincere una squadra per aggiudicarsi una partita di pallavolo? → Tre | `tf-motori-03` | Il marchio Mercedes-Benz ha come simbolo una stella a tre punte. → VERO | la risposta «Tre» compare nel testo dell'altra |
| `quiz-sport-11` | Quanti set deve vincere una squadra per aggiudicarsi una partita di pallavolo? → Tre | `tf-motori-13` | Una monoposto di Formula 1 ha tre ruote. → FALSO | la risposta «Tre» compare nel testo dell'altra |
| `quiz-sport-11` | Quanti set deve vincere una squadra per aggiudicarsi una partita di pallavolo? → Tre | `quiz-curiosita-07` | Quale animale ha tre cuori? → Il polpo | la risposta «Tre» compare nel testo dell'altra |
| `quiz-sport-11` | Quanti set deve vincere una squadra per aggiudicarsi una partita di pallavolo? → Tre | `spiaggia-musica-facile-02` | Quale strumento a fiato è fatto di ottone con tre pistoni? → La tromba | la risposta «Tre» compare nel testo dell'altra |
| `quiz-sport-13` | Quanti anelli compongono il simbolo olimpico? → Cinque | `quiz-sport-15` | Quanti giocatori schiera in campo una squadra di pallacanestro? → Cinque | stessa risposta «Cinque» |
| `quiz-sport-13` | Quanti anelli compongono il simbolo olimpico? → Cinque | `tf-sport-02` | Nel basket scendono in campo cinque giocatori per squadra. → VERO | la risposta «Cinque» compare nel testo dell'altra |
| `quiz-sport-13` | Quanti anelli compongono il simbolo olimpico? → Cinque | `quiz-politica-09` | Quale organo dell'ONU ha cinque membri permanenti con diritto di veto? → Il Consiglio di sicurezza | la risposta «Cinque» compare nel testo dell'altra |
| `quiz-sport-13` | Quanti anelli compongono il simbolo olimpico? → Cinque | `quiz-politica-19` | Quanti membri permanenti ha il Consiglio di sicurezza dell'ONU? → Cinque | stessa risposta «Cinque» |
| `quiz-sport-13` | Quanti anelli compongono il simbolo olimpico? → Cinque | `tf-motori-18` | Michael Schumacher ha vinto cinque titoli mondiali di Formula 1. → FALSO | la risposta «Cinque» compare nel testo dell'altra |
| `quiz-sport-13` | Quanti anelli compongono il simbolo olimpico? → Cinque | `quiz-lingua-12` | Quante vocali ha l'alfabeto italiano? → Cinque | stessa risposta «Cinque» |
| `quiz-sport-13` | Quanti anelli compongono il simbolo olimpico? → Cinque | `quiz-curiosita-16` | Quante dita ha una mano umana? → Cinque | stessa risposta «Cinque» |
| `quiz-sport-13` | Quanti anelli compongono il simbolo olimpico? → Cinque | `spiaggia-sport-facile-02` | Quanti giocatori per squadra sono in campo nel basket? → Cinque | stessa risposta «Cinque» |
| `quiz-sport-14` | In quale Paese si sono svolte le prime Olimpiadi moderne nel 1896? → In Grecia | `azzardo#294` | Quanti paesi confinano con Grecia? → 4 | la risposta «In Grecia» compare nel testo dell'altra |
| `quiz-sport-14` | In quale Paese si sono svolte le prime Olimpiadi moderne nel 1896? → In Grecia | `azzardo#336` | Quanti milioni di abitanti ha Grecia? → 10 | la risposta «In Grecia» compare nel testo dell'altra |
| `quiz-sport-15` | Quanti giocatori schiera in campo una squadra di pallacanestro? → Cinque | `tf-sport-02` | Nel basket scendono in campo cinque giocatori per squadra. → VERO | la risposta «Cinque» compare nel testo dell'altra |
| `quiz-sport-15` | Quanti giocatori schiera in campo una squadra di pallacanestro? → Cinque | `quiz-politica-09` | Quale organo dell'ONU ha cinque membri permanenti con diritto di veto? → Il Consiglio di sicurezza | la risposta «Cinque» compare nel testo dell'altra |
| `quiz-sport-15` | Quanti giocatori schiera in campo una squadra di pallacanestro? → Cinque | `quiz-politica-19` | Quanti membri permanenti ha il Consiglio di sicurezza dell'ONU? → Cinque | stessa risposta «Cinque» |
| `quiz-sport-15` | Quanti giocatori schiera in campo una squadra di pallacanestro? → Cinque | `tf-motori-18` | Michael Schumacher ha vinto cinque titoli mondiali di Formula 1. → FALSO | la risposta «Cinque» compare nel testo dell'altra |
| `quiz-sport-15` | Quanti giocatori schiera in campo una squadra di pallacanestro? → Cinque | `quiz-lingua-12` | Quante vocali ha l'alfabeto italiano? → Cinque | stessa risposta «Cinque» |
| `quiz-sport-15` | Quanti giocatori schiera in campo una squadra di pallacanestro? → Cinque | `quiz-curiosita-16` | Quante dita ha una mano umana? → Cinque | stessa risposta «Cinque» |
| `quiz-sport-15` | Quanti giocatori schiera in campo una squadra di pallacanestro? → Cinque | `spiaggia-sport-facile-02` | Quanti giocatori per squadra sono in campo nel basket? → Cinque | stessa risposta «Cinque» |
| `quiz-sport-17` | In quale autodromo si corre il Gran Premio d'Italia di Formula 1? → A Monza | `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-17` | In quale autodromo si corre il Gran Premio d'Italia di Formula 1? → A Monza | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-sport-17` | In quale autodromo si corre il Gran Premio d'Italia di Formula 1? → A Monza | `quiz-motori-14` | Quale circuito ospita il Gran Premio di Gran Bretagna di Formula 1? → Silverstone | entità comuni: formula, gran, premio |
| `quiz-sport-17` | In quale autodromo si corre il Gran Premio d'Italia di Formula 1? → A Monza | `tf-motori-07` | Il Gran Premio di Monaco si corre su un circuito cittadino. → VERO | entità comuni: gran, premio |
| `quiz-sport-17` | In quale autodromo si corre il Gran Premio d'Italia di Formula 1? → A Monza | `tf-motori-19` | Il Gran Premio d'Italia si disputa all'autodromo di Monza. → VERO | la risposta «A Monza» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `tf-sport-13` | Il Tour de France si corre principalmente in Italia. → FALSO | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `tf-musica-03` | L'inno italiano si chiama Fratelli d'Italia. → VERO | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `tf-musica-04` | Il jazz nasce in Italia. → FALSO | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `quiz-politica-02` | Quale forma di governo ha oggi l'Italia? → La repubblica parlamentare | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `quiz-politica-03` | Chi è il capo dello Stato in Italia? → Il Presidente della Repubblica | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `quiz-politica-06` | Chi nomina il Presidente del Consiglio dei ministri in Italia? → Il Presidente della Repubblica | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `quiz-politica-14` | Quale moneta è in uso in Italia? → L'euro | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `quiz-politica-17` | Quale organo elegge il Presidente della Repubblica in Italia? → Il Parlamento in seduta comune | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `tf-politica-01` | In Italia il voto è obbligatorio per legge. → FALSO | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `tf-politica-02` | L'Italia è uno Stato membro dell'Unione Europea. → VERO | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `tf-politica-06` | L'Italia è membro permanente del Consiglio di sicurezza dell'ONU. → FALSO | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `tf-politica-11` | L'Italia è una repubblica parlamentare. → VERO | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `tf-politica-14` | In Italia il suffragio universale vale per entrambi i sessi dal 1946. → VERO | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `tf-politica-15` | L'euro è in circolazione in Italia dal 2002. → VERO | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `tf-motori-19` | Il Gran Premio d'Italia si disputa all'autodromo di Monza. → VERO | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `quiz-cibo-13` | Da quale cereale si ricava la farina per il pane più diffuso in Italia? → Il grano | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `tf-cibo-01` | La pizza margherita prende il nome da una regina d'Italia. → VERO | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `tf-anime-13` | Naruto è ambientato in Italia. → FALSO | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `quiz-lingua-letteratura-03` | Quale poeta ha scritto la canzone Italia mia? → Francesco Petrarca | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `tf-geografia-viaggi-16` | Il Colosseo è una delle mete turistiche più visitate d'Italia. → VERO | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `ah-easy-01` | Qual è la capitale d'Italia? → Roma | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `spiaggia-storia-mediofacile-01` | In che anno Roma divenne capitale d'Italia? → 1871 | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `spiaggia-tv-mediodifficile-02` | In quale anno è iniziata in Italia la prima edizione del Grande Fratello? → 2000 | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `spiaggia-cibo-media-02` | Da quale cereale si ricava la farina per il pane più comune in Italia? → Dal grano tenero | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `azzardo#64` | In che anno è nato il Regno d'Italia? → 1861 | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `azzardo#149` | In che anno è uscita Drivers License di Olivia Rodrigo? → 2021 | la risposta «2021» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `azzardo#261` | In che anno sono state approvate le leggi razziali in Italia? → 1938 | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `azzardo#271` | Quanti paesi confinano con Italia? → 6 | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `azzardo#331` | Quanti milioni di abitanti ha Italia? → 59 | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `timeline#33` | L'Italia vince il Campionato europeo di calcio | gruppo comune «italia-calcio» (gruppo) |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `timeline#47` | Nasce Sky Italia | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `timeline#138` | Italia-Germania 4-3 ai Mondiali del Messico | gruppo comune «italia-calcio» (gruppo) |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `timeline#140` | L'Italia vince i Mondiali di calcio in Spagna | gruppo comune «italia-calcio» (gruppo) |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `timeline#141` | L'Italia ospita i Mondiali di calcio | gruppo comune «italia-calcio» (gruppo) |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `timeline#142` | L'Italia vince i Mondiali di calcio in Germania | gruppo comune «italia-calcio» (gruppo) |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `timeline#155` | Debutta Chi vuol essere miliardario? in Italia | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `timeline#176` | Proclamazione del Regno d'Italia | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-18` | Quale nazionale ha vinto gli Europei di calcio del 2021? → L'Italia | `timeline#177` | Referendum per la Repubblica in Italia | la risposta «L'Italia» compare nel testo dell'altra |
| `quiz-sport-19` | Quale nazionale ha vinto il primo campionato mondiale di calcio nel 1930? → L'Uruguay | `azzardo#310` | Quanti paesi confinano con Uruguay? → 2 | la risposta «L'Uruguay» compare nel testo dell'altra |
| `quiz-sport-19` | Quale nazionale ha vinto il primo campionato mondiale di calcio nel 1930? → L'Uruguay | `timeline#28` | Primo Mondiale di calcio in Uruguay | gruppo comune «mondiale-1930» (gruppo) |
| `quiz-sport-20` | Quanti giocatori per squadra scendono in campo nel rugby a 15? → Quindici | `quiz-politica-10` | Quanti giudici compongono la Corte costituzionale italiana? → Quindici | stessa risposta «Quindici» |
| `quiz-sport-20` | Quanti giocatori per squadra scendono in campo nel rugby a 15? → Quindici | `tf-politica-17` | La Corte costituzionale italiana è composta da quindici giudici. → VERO | la risposta «Quindici» compare nel testo dell'altra |
| `quiz-sport-20` | Quanti giocatori per squadra scendono in campo nel rugby a 15? → Quindici | `ah-hard-24` | Quanti giocatori ha una squadra di rugby in campo? → 15 | la risposta «15» compare nel testo dell'altra |
| `quiz-sport-21` | Quale nazione ha vinto la prima Coppa del Mondo di rugby nel 1987? → La Nuova Zelanda | `tf-sport-06` | La Coppa del Mondo di rugby si disputa ogni due anni. → FALSO | entità comuni: coppa, mondo |
| `quiz-sport-21` | Quale nazione ha vinto la prima Coppa del Mondo di rugby nel 1987? → La Nuova Zelanda | `azzardo#45` | In che anno è uscita With or Without You di U2? → 1987 | la risposta «1987» compare nel testo dell'altra |
| `quiz-sport-21` | Quale nazione ha vinto la prima Coppa del Mondo di rugby nel 1987? → La Nuova Zelanda | `azzardo#233` | In che anno è uscita Sweet Child o' Mine di Guns N' Roses? → 1987 | la risposta «1987» compare nel testo dell'altra |
| `quiz-sport-21` | Quale nazione ha vinto la prima Coppa del Mondo di rugby nel 1987? → La Nuova Zelanda | `azzardo#234` | In che anno è uscita Where the Streets Have No Name di U2? → 1987 | la risposta «1987» compare nel testo dell'altra |
| `quiz-sport-22` | In quale sport si assegna la Coppa Davis? → Nel tennis | `tf-sport-12` | Nel tennis il punteggio 15, 30, 40 precede il game. → VERO | la risposta «Nel tennis» compare nel testo dell'altra |
| `quiz-sport-22` | In quale sport si assegna la Coppa Davis? → Nel tennis | `timeline#107` | Tennis for Two, primo videogioco | la risposta «Nel tennis» compare nel testo dell'altra |
| `quiz-sport-23` | Quale città ha ospitato i Giochi olimpici estivi del 1992? → Barcellona | `quiz-arte-architettura-06` | Quale architetto ha progettato il Padiglione di Barcellona? → Mies van der Rohe | la risposta «Barcellona» compare nel testo dell'altra |
| `quiz-sport-23` | Quale città ha ospitato i Giochi olimpici estivi del 1992? → Barcellona | `quiz-geografia-viaggi-06` | Quale città spagnola è celebre per la Sagrada Família? → Barcellona | stessa risposta «Barcellona» |
| `quiz-sport-23` | Quale città ha ospitato i Giochi olimpici estivi del 1992? → Barcellona | `azzardo#48` | In che anno è uscita Creep di Radiohead? → 1992 | la risposta «1992» compare nel testo dell'altra |
| `quiz-sport-23` | Quale città ha ospitato i Giochi olimpici estivi del 1992? → Barcellona | `azzardo#120` | Qual è l'anno di nascita di Miley Cyrus? → 1992 | la risposta «1992» compare nel testo dell'altra |
| `quiz-sport-24` | Qual è la distanza della prova olimpica di triathlon? → 1500 m nuoto, 40 km bici, 10 km corsa | `spiaggia-sport-media-02` | Quale sport unisce nuoto, ciclismo e corsa? → Il triathlon | la risposta «Il triathlon» compare nel testo dell'altra |
| `quiz-sport-25` | Chi ha vinto il Mondiale di Formula 1 del 2021? → Max Verstappen | `quiz-motori-10` | Quale pilota ha vinto il mondiale di Formula 1 del 2021 all'ultima gara? → Max Verstappen | gruppo comune «f1-2021» (gruppo) |
| `quiz-sport-25` | Chi ha vinto il Mondiale di Formula 1 del 2021? → Max Verstappen | `spiaggia-motori-mediodifficile-02` | Chi ha vinto il titolo mondiale di Formula 1 nel 2021? → Max Verstappen | gruppo comune «f1-2021» (gruppo) |
| `quiz-sport-25` | Chi ha vinto il Mondiale di Formula 1 del 2021? → Max Verstappen | `azzardo#149` | In che anno è uscita Drivers License di Olivia Rodrigo? → 2021 | la risposta «2021» compare nel testo dell'altra |
| `quiz-sport-25` | Chi ha vinto il Mondiale di Formula 1 del 2021? → Max Verstappen | `timeline#81` | Max Verstappen vince il mondiale di Formula 1 | gruppo comune «f1-2021» (gruppo) |
| `quiz-sport-26` | Quale squadra ha vinto lo scudetto di Serie A nella stagione 2022-2023? → Il Napoli | `tf-cinema-01` | Il film Il Padrino è ambientato a Napoli. → FALSO | la risposta «Il Napoli» compare nel testo dell'altra |
| `quiz-sport-26` | Quale squadra ha vinto lo scudetto di Serie A nella stagione 2022-2023? → Il Napoli | `quiz-tv-16` | Quale serie italiana racconta le vicende della criminalità a Napoli? → Gomorra | la risposta «Il Napoli» compare nel testo dell'altra |
| `quiz-sport-26` | Quale squadra ha vinto lo scudetto di Serie A nella stagione 2022-2023? → Il Napoli | `azzardo#150` | In che anno è uscita As It Was di Harry Styles? → 2022 | la risposta «2022» compare nel testo dell'altra |
| `quiz-sport-26` | Quale squadra ha vinto lo scudetto di Serie A nella stagione 2022-2023? → Il Napoli | `timeline#83` | La pizza Margherita viene servita a Napoli | la risposta «Il Napoli» compare nel testo dell'altra |
| `quiz-sport-27` | Quale nazione ha vinto il Mondiale di calcio del 2014? → La Germania | `spiaggia-geografia-facile-01` | Qual è la capitale della Germania? → Berlino | la risposta «La Germania» compare nel testo dell'altra |
| `quiz-sport-27` | Quale nazione ha vinto il Mondiale di calcio del 2014? → La Germania | `azzardo#81` | In che anno è stata proclamata l'unificazione della Germania? → 1871 | la risposta «La Germania» compare nel testo dell'altra |
| `quiz-sport-27` | Quale nazione ha vinto il Mondiale di calcio del 2014? → La Germania | `azzardo#143` | In che anno è uscita Uptown Funk di Mark Ronson e Bruno Mars? → 2014 | la risposta «2014» compare nel testo dell'altra |
| `quiz-sport-27` | Quale nazione ha vinto il Mondiale di calcio del 2014? → La Germania | `azzardo#273` | Quanti paesi confinano con Germania? → 9 | la risposta «La Germania» compare nel testo dell'altra |
| `quiz-sport-27` | Quale nazione ha vinto il Mondiale di calcio del 2014? → La Germania | `azzardo#333` | Quanti milioni di abitanti ha Germania? → 84 | la risposta «La Germania» compare nel testo dell'altra |
| `quiz-sport-27` | Quale nazione ha vinto il Mondiale di calcio del 2014? → La Germania | `timeline#138` | Italia-Germania 4-3 ai Mondiali del Messico | la risposta «La Germania» compare nel testo dell'altra |
| `quiz-sport-27` | Quale nazione ha vinto il Mondiale di calcio del 2014? → La Germania | `timeline#142` | L'Italia vince i Mondiali di calcio in Germania | la risposta «La Germania» compare nel testo dell'altra |
| `tf-sport-01` | Una partita di basket NBA si gioca in quattro quarti. → VERO | `spiaggia-sport-mediofacile-01` | Ogni quanti anni si disputano i Giochi olimpici estivi? → Quattro | la risposta «Quattro» compare nel testo dell'altra |
| `tf-sport-02` | Nel basket scendono in campo cinque giocatori per squadra. → VERO | `quiz-politica-19` | Quanti membri permanenti ha il Consiglio di sicurezza dell'ONU? → Cinque | la risposta «Cinque» compare nel testo dell'altra |
| `tf-sport-02` | Nel basket scendono in campo cinque giocatori per squadra. → VERO | `quiz-lingua-12` | Quante vocali ha l'alfabeto italiano? → Cinque | la risposta «Cinque» compare nel testo dell'altra |
| `tf-sport-02` | Nel basket scendono in campo cinque giocatori per squadra. → VERO | `quiz-curiosita-16` | Quante dita ha una mano umana? → Cinque | la risposta «Cinque» compare nel testo dell'altra |
| `tf-sport-02` | Nel basket scendono in campo cinque giocatori per squadra. → VERO | `spiaggia-sport-facile-02` | Quanti giocatori per squadra sono in campo nel basket? → Cinque | la risposta «Cinque» compare nel testo dell'altra |
| `tf-sport-10` | Le Olimpiadi estive si tengono ogni quattro anni. → VERO | `spiaggia-sport-mediofacile-01` | Ogni quanti anni si disputano i Giochi olimpici estivi? → Quattro | la risposta «Quattro» compare nel testo dell'altra |
| `tf-sport-12` | Nel tennis il punteggio 15, 30, 40 precede il game. → VERO | `ah-hard-24` | Quanti giocatori ha una squadra di rugby in campo? → 15 | la risposta «15» compare nel testo dell'altra |
| `tf-sport-12` | Nel tennis il punteggio 15, 30, 40 precede il game. → VERO | `azzardo#352` | Quanti milioni di abitanti ha Canada? → 40 | la risposta «40» compare nel testo dell'altra |
| `tf-sport-13` | Il Tour de France si corre principalmente in Italia. → FALSO | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `tf-sport-13` | Il Tour de France si corre principalmente in Italia. → FALSO | `timeline#27` | Primo Tour de France | gruppo comune «tour-de-france» (gruppo) |
| `tf-sport-15` | Il record mondiale dei 100 metri piani maschili è di 9,58 secondi. → VERO | `spiaggia-sport-difficile-01` | Chi detiene il record mondiale dei 100 metri piani maschili? → Usain Bolt | testo simile (Jaccard 0.67) |
| `tf-sport-17` | La Ryder Cup è una competizione di golf tra Europa e Stati Uniti. → VERO | `spiaggia-sport-facile-01` | In quale sport si gioca su 18 buche? → Il golf | la risposta «Il golf» compare nel testo dell'altra |
| `quiz-cinema-01` | Chi ha diretto Il Padrino? → Francis Ford Coppola | `quiz-cinema-30` | Quale film del 1972 si apre con il matrimonio di Connie Corleone? → Il Padrino | la risposta «Il Padrino» compare nel testo dell'altra |
| `quiz-cinema-02` | Chi ha diretto il film Titanic del 1997? → James Cameron | `tf-cinema-09` | Il film Titanic è stato diretto da James Cameron. → VERO | la risposta «James Cameron» compare nel testo dell'altra |
| `quiz-cinema-02` | Chi ha diretto il film Titanic del 1997? → James Cameron | `tf-cinema-11` | Titanic è un film del 1997 diretto da James Cameron. → VERO | la risposta «James Cameron» compare nel testo dell'altra |
| `quiz-cinema-02` | Chi ha diretto il film Titanic del 1997? → James Cameron | `spiaggia-anime-mediodifficile-01` | In quale anno è iniziata la serializzazione di One Piece? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `quiz-cinema-02` | Chi ha diretto il film Titanic del 1997? → James Cameron | `azzardo#123` | In che anno è uscita Torn di Natalie Imbruglia? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `quiz-cinema-02` | Chi ha diretto il film Titanic del 1997? → James Cameron | `azzardo#238` | In che anno è uscita Paranoid Android di Radiohead? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `quiz-cinema-02` | Chi ha diretto il film Titanic del 1997? → James Cameron | `azzardo#239` | In che anno è uscita Song 2 di Blur? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `quiz-cinema-03` | Quale attore interpreta Jack Sparrow nella saga Pirati dei Caraibi? → Johnny Depp | `azzardo#91` | Qual è l'anno di nascita di Johnny Depp? → 1963 | la risposta «Johnny Depp» compare nel testo dell'altra |
| `quiz-cinema-04` | Come si chiama il leone protagonista del film Il re leone? → Simba | `quiz-cinema-24` | Quale film Disney del 1994 racconta la storia di un cucciolo di leone? → Il re leone | la risposta «Il re leone» compare nel testo dell'altra |
| `quiz-cinema-05` | Quale film italiano del 1997 ha vinto l'Oscar come miglior film straniero? → La vita è bella | `tf-cinema-05` | Roberto Benigni ha vinto l'Oscar come miglior attore per La vita è bella. → VERO | la risposta «La vita è bella» compare nel testo dell'altra |
| `quiz-cinema-05` | Quale film italiano del 1997 ha vinto l'Oscar come miglior film straniero? → La vita è bella | `spiaggia-anime-mediodifficile-01` | In quale anno è iniziata la serializzazione di One Piece? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `quiz-cinema-05` | Quale film italiano del 1997 ha vinto l'Oscar come miglior film straniero? → La vita è bella | `azzardo#123` | In che anno è uscita Torn di Natalie Imbruglia? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `quiz-cinema-05` | Quale film italiano del 1997 ha vinto l'Oscar come miglior film straniero? → La vita è bella | `azzardo#238` | In che anno è uscita Paranoid Android di Radiohead? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `quiz-cinema-05` | Quale film italiano del 1997 ha vinto l'Oscar come miglior film straniero? → La vita è bella | `azzardo#239` | In che anno è uscita Song 2 di Blur? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `quiz-cinema-06` | Chi ha diretto Pulp Fiction? → Quentin Tarantino | `timeline#148` | Esce Pulp Fiction | entità comuni: fiction, pulp |
| `quiz-cinema-07` | Quale film di Stanley Kubrick è ambientato nell'Overlook Hotel? → Shining | `tf-cinema-22` | Arancia meccanica è stato diretto da Stanley Kubrick. → VERO | entità comuni: kubrick, stanley |
| `quiz-cinema-08` | Quale serie è ambientata nel continente di Westeros? → Il Trono di Spade | `quiz-tv-19` | Quale serie televisiva è ambientata a Westeros? → Il Trono di Spade | stessa risposta «Il Trono di Spade» |
| `quiz-cinema-08` | Quale serie è ambientata nel continente di Westeros? → Il Trono di Spade | `tf-tv-17` | Il Trono di Spade è tratto dai romanzi di J. R. R. Tolkien. → FALSO | la risposta «Il Trono di Spade» compare nel testo dell'altra |
| `quiz-cinema-08` | Quale serie è ambientata nel continente di Westeros? → Il Trono di Spade | `spiaggia-tv-difficile-02` | Quale attrice interpreta Daenerys Targaryen ne Il Trono di Spade? → Emilia Clarke | la risposta «Il Trono di Spade» compare nel testo dell'altra |
| `quiz-cinema-09` | Quale film di Orson Welles del 1941 è celebre per l'uso della profondità di campo? → Quarto potere | `tf-cinema-08` | Il film Quarto potere è stato diretto da Alfred Hitchcock. → FALSO | la risposta «Quarto potere» compare nel testo dell'altra |
| `quiz-cinema-09` | Quale film di Orson Welles del 1941 è celebre per l'uso della profondità di campo? → Quarto potere | `azzardo#67` | In che anno è avvenuto l'attacco di Pearl Harbor? → 1941 | la risposta «1941» compare nel testo dell'altra |
| `quiz-cinema-09` | Quale film di Orson Welles del 1941 è celebre per l'uso della profondità di campo? → Quarto potere | `azzardo#264` | In che anno è iniziata l'Operazione Barbarossa? → 1941 | la risposta «1941» compare nel testo dell'altra |
| `quiz-cinema-09` | Quale film di Orson Welles del 1941 è celebre per l'uso della profondità di campo? → Quarto potere | `timeline#37` | Esce Quarto potere di Orson Welles | la risposta «Quarto potere» compare nel testo dell'altra |
| `quiz-cinema-11` | Chi interpreta Harry Potter nei film della saga? → Daniel Radcliffe | `azzardo#103` | Qual è l'anno di nascita di Daniel Radcliffe? → 1989 | la risposta «Daniel Radcliffe» compare nel testo dell'altra |
| `quiz-cinema-11` | Chi interpreta Harry Potter nei film della saga? → Daniel Radcliffe | `timeline#97` | Pubblicato Harry Potter e la pietra filosofale | entità comuni: harry, potter |
| `quiz-cinema-13` | Quale sitcom ha come protagonisti Ross, Rachel e Chandler? → Friends | `tf-cinema-14` | Friends è una serie drammatica ambientata in ospedale. → FALSO | la risposta «Friends» compare nel testo dell'altra |
| `quiz-cinema-13` | Quale sitcom ha come protagonisti Ross, Rachel e Chandler? → Friends | `timeline#154` | Debutta Friends | la risposta «Friends» compare nel testo dell'altra |
| `quiz-cinema-14` | Chi ha diretto Jurassic Park? → Steven Spielberg | `spiaggia-cinema-facile-01` | Chi ha diretto E.T. l'extra-terrestre? → Steven Spielberg | stessa risposta «Steven Spielberg» |
| `quiz-cinema-14` | Chi ha diretto Jurassic Park? → Steven Spielberg | `spiaggia-cinema-facile-02` | Quale film del 1993 porta sullo schermo i dinosauri di Hammond? → Jurassic Park | la risposta «Jurassic Park» compare nel testo dell'altra |
| `quiz-cinema-14` | Chi ha diretto Jurassic Park? → Steven Spielberg | `azzardo#23` | Qual è l'anno di nascita di Steven Spielberg? → 1946 | la risposta «Steven Spielberg» compare nel testo dell'altra |
| `quiz-cinema-17` | Quale film ha vinto l'Oscar come miglior film nel 2020? → Parasite | `tf-cinema-07` | La Palma d'Oro del 2019 è andata al film Parasite. → VERO | la risposta «Parasite» compare nel testo dell'altra |
| `quiz-cinema-17` | Quale film ha vinto l'Oscar come miglior film nel 2020? → Parasite | `tf-cinema-16` | Parasite è il primo film non in lingua inglese a vincere l'Oscar come miglior film. → VERO | la risposta «Parasite» compare nel testo dell'altra |
| `quiz-cinema-17` | Quale film ha vinto l'Oscar come miglior film nel 2020? → Parasite | `spiaggia-cinema-difficile-01` | Quale film ha vinto la Palma d'oro a Cannes nel 2019? → Parasite | stessa risposta «Parasite» |
| `quiz-cinema-17` | Quale film ha vinto l'Oscar come miglior film nel 2020? → Parasite | `azzardo#174` | In che anno l'OMS ha dichiarato la pandemia di COVID-19? → 2020 | la risposta «2020» compare nel testo dell'altra |
| `quiz-cinema-17` | Quale film ha vinto l'Oscar come miglior film nel 2020? → Parasite | `timeline#41` | Parasite vince la Palma d'Oro | la risposta «Parasite» compare nel testo dell'altra |
| `quiz-cinema-19` | Quale serie racconta la storia di un professore di chimica diventato narcotrafficante? → Breaking Bad | `tf-cinema-17` | Breaking Bad è ambientato ad Albuquerque. → VERO | la risposta «Breaking Bad» compare nel testo dell'altra |
| `quiz-cinema-19` | Quale serie racconta la storia di un professore di chimica diventato narcotrafficante? → Breaking Bad | `quiz-tv-21` | Quale attore interpreta Walter White nella serie Breaking Bad? → Bryan Cranston | la risposta «Breaking Bad» compare nel testo dell'altra |
| `quiz-cinema-21` | Quale attore ha interpretato il Joker nel film del 2019? → Joaquin Phoenix | `tf-cinema-26` | Joaquin Phoenix ha interpretato il Joker nel film del 2019. → VERO | la risposta «Joaquin Phoenix» compare nel testo dell'altra |
| `quiz-cinema-21` | Quale attore ha interpretato il Joker nel film del 2019? → Joaquin Phoenix | `azzardo#147` | In che anno è uscita Old Town Road di Lil Nas X? → 2019 | la risposta «2019» compare nel testo dell'altra |
| `quiz-cinema-21` | Quale attore ha interpretato il Joker nel film del 2019? → Joaquin Phoenix | `azzardo#148` | In che anno è uscita Blinding Lights di The Weeknd? → 2019 | la risposta «2019» compare nel testo dell'altra |
| `quiz-cinema-23` | Chi ha diretto La dolce vita? → Federico Fellini | `spiaggia-cinema-mediodifficile-01` | Chi ha diretto 8½? → Federico Fellini | stessa risposta «Federico Fellini» |
| `quiz-cinema-24` | Quale film Disney del 1994 racconta la storia di un cucciolo di leone? → Il re leone | `tf-cinema-18` | Il re leone della Disney riprende la trama dell'Amleto. → VERO | la risposta «Il re leone» compare nel testo dell'altra |
| `quiz-cinema-24` | Quale film Disney del 1994 racconta la storia di un cucciolo di leone? → Il re leone | `azzardo#122` | In che anno è uscita Black Hole Sun di Soundgarden? → 1994 | la risposta «1994» compare nel testo dell'altra |
| `quiz-cinema-25` | Chi ha composto la colonna sonora di C'era una volta il West? → Ennio Morricone | `tf-cinema-21` | Ennio Morricone ha vinto l'Oscar per la colonna sonora di The Hateful Eight. → VERO | la risposta «Ennio Morricone» compare nel testo dell'altra |
| `quiz-cinema-26` | Quale serie racconta le vicende della famiglia Roy nell'industria dei media? → Succession | `tf-cinema-25` | Succession racconta le vicende di una famiglia proprietaria di un impero mediatico. → VERO | la risposta «Succession» compare nel testo dell'altra |
| `quiz-cinema-27` | Quale film di Kubrick è tratto da un romanzo di Anthony Burgess? → Arancia meccanica | `tf-cinema-22` | Arancia meccanica è stato diretto da Stanley Kubrick. → VERO | la risposta «Arancia meccanica» compare nel testo dell'altra |
| `quiz-cinema-29` | Quale serie HBO racconta il traffico di droga a Baltimora? → The Wire | `tf-cinema-24` | The Wire è ambientato a Chicago. → FALSO | la risposta «The Wire» compare nel testo dell'altra |
| `quiz-cinema-29` | Quale serie HBO racconta il traffico di droga a Baltimora? → The Wire | `tf-cinema-serie-tv-16` | The Wire racconta il mondo della finanza di Wall Street. → FALSO | la risposta «The Wire» compare nel testo dell'altra |
| `quiz-cinema-30` | Quale film del 1972 si apre con il matrimonio di Connie Corleone? → Il Padrino | `tf-cinema-01` | Il film Il Padrino è ambientato a Napoli. → FALSO | la risposta «Il Padrino» compare nel testo dell'altra |
| `quiz-cinema-30` | Quale film del 1972 si apre con il matrimonio di Connie Corleone? → Il Padrino | `tf-cinema-02` | Il film Il Padrino è tratto da un romanzo di Mario Puzo. → VERO | la risposta «Il Padrino» compare nel testo dell'altra |
| `quiz-cinema-30` | Quale film del 1972 si apre con il matrimonio di Connie Corleone? → Il Padrino | `tf-cinema-10` | Marlon Brando ha interpretato Don Vito Corleone ne Il padrino. → VERO | la risposta «Il Padrino» compare nel testo dell'altra |
| `quiz-cinema-30` | Quale film del 1972 si apre con il matrimonio di Connie Corleone? → Il Padrino | `tf-cinema-12` | Il Padrino è tratto da un romanzo di Mario Puzo. → VERO | la risposta «Il Padrino» compare nel testo dell'altra |
| `quiz-cinema-30` | Quale film del 1972 si apre con il matrimonio di Connie Corleone? → Il Padrino | `azzardo#112` | Qual è l'anno di nascita di Eminem? → 1972 | la risposta «1972» compare nel testo dell'altra |
| `quiz-cinema-30` | Quale film del 1972 si apre con il matrimonio di Connie Corleone? → Il Padrino | `azzardo#218` | In che anno è uscita Superstition di Stevie Wonder? → 1972 | la risposta «1972» compare nel testo dell'altra |
| `quiz-cinema-30` | Quale film del 1972 si apre con il matrimonio di Connie Corleone? → Il Padrino | `timeline#147` | Esce Il padrino | la risposta «Il Padrino» compare nel testo dell'altra |
| `quiz-cinema-31` | Quale regista ha girato Inception e Interstellar? → Christopher Nolan | `spiaggia-cinema-media-01` | Chi ha diretto Inception? → Christopher Nolan | stessa risposta «Christopher Nolan» |
| `quiz-cinema-33` | Quale film dello Studio Ghibli ha vinto l'Oscar nel 2003? → La città incantata | `tf-cinema-23` | La città incantata ha vinto l'Oscar come miglior film d'animazione nel 2003. → VERO | la risposta «La città incantata» compare nel testo dell'altra |
| `quiz-cinema-33` | Quale film dello Studio Ghibli ha vinto l'Oscar nel 2003? → La città incantata | `quiz-anime-05` | Quale studio ha prodotto Spirited Away? → Studio Ghibli | la risposta «Studio Ghibli» compare nel testo dell'altra |
| `quiz-cinema-33` | Quale film dello Studio Ghibli ha vinto l'Oscar nel 2003? → La città incantata | `quiz-anime-13` | Quale studio ha prodotto Il mio vicino Totoro? → Studio Ghibli | la risposta «Studio Ghibli» compare nel testo dell'altra |
| `quiz-cinema-33` | Quale film dello Studio Ghibli ha vinto l'Oscar nel 2003? → La città incantata | `quiz-anime-14` | Chi ha diretto la maggior parte dei film dello Studio Ghibli? → Hayao Miyazaki | entità comuni: ghibli, studio |
| `quiz-cinema-33` | Quale film dello Studio Ghibli ha vinto l'Oscar nel 2003? → La città incantata | `tf-anime-11` | Lo Studio Ghibli è uno studio di animazione giapponese. → VERO | entità comuni: ghibli, studio |
| `quiz-cinema-33` | Quale film dello Studio Ghibli ha vinto l'Oscar nel 2003? → La città incantata | `azzardo#130` | In che anno è uscita Crazy in Love di Beyoncé? → 2003 | la risposta «2003» compare nel testo dell'altra |
| `quiz-cinema-33` | Quale film dello Studio Ghibli ha vinto l'Oscar nel 2003? → La città incantata | `azzardo#171` | In che anno è iniziata l'invasione dell'Iraq? → 2003 | la risposta «2003» compare nel testo dell'altra |
| `quiz-cinema-33` | Quale film dello Studio Ghibli ha vinto l'Oscar nel 2003? → La città incantata | `azzardo#240` | In che anno è uscita Seven Nation Army di The White Stripes? → 2003 | la risposta «2003» compare nel testo dell'altra |
| `quiz-cinema-33` | Quale film dello Studio Ghibli ha vinto l'Oscar nel 2003? → La città incantata | `timeline#102` | Fondazione dello Studio Ghibli | entità comuni: ghibli, studio |
| `quiz-cinema-33` | Quale film dello Studio Ghibli ha vinto l'Oscar nel 2003? → La città incantata | `timeline#105` | La città incantata vince l'Orso d'oro | la risposta «La città incantata» compare nel testo dell'altra |
| `tf-cinema-01` | Il film Il Padrino è ambientato a Napoli. → FALSO | `quiz-cibo-04` | Quale città è famosa in tutto il mondo per la pizza? → Napoli | la risposta «Napoli» compare nel testo dell'altra |
| `tf-cinema-02` | Il film Il Padrino è tratto da un romanzo di Mario Puzo. → VERO | `tf-cinema-12` | Il Padrino è tratto da un romanzo di Mario Puzo. → VERO | entità comuni: mario, padrino, puzo |
| `tf-cinema-04` | Il film Matrix è uscito nel 1999. → VERO | `azzardo#125` | In che anno è uscita I Want It That Way di Backstreet Boys? → 1999 | la risposta «1999» compare nel testo dell'altra |
| `tf-cinema-07` | La Palma d'Oro del 2019 è andata al film Parasite. → VERO | `ah-medium-17` | Quale elemento chimico ha simbolo Au? → Oro | la risposta «Oro» compare nel testo dell'altra |
| `tf-cinema-07` | La Palma d'Oro del 2019 è andata al film Parasite. → VERO | `spiaggia-cinema-difficile-01` | Quale film ha vinto la Palma d'oro a Cannes nel 2019? → Parasite | la risposta «Parasite» compare nel testo dell'altra |
| `tf-cinema-07` | La Palma d'Oro del 2019 è andata al film Parasite. → VERO | `azzardo#147` | In che anno è uscita Old Town Road di Lil Nas X? → 2019 | la risposta «2019» compare nel testo dell'altra |
| `tf-cinema-07` | La Palma d'Oro del 2019 è andata al film Parasite. → VERO | `azzardo#148` | In che anno è uscita Blinding Lights di The Weeknd? → 2019 | la risposta «2019» compare nel testo dell'altra |
| `tf-cinema-07` | La Palma d'Oro del 2019 è andata al film Parasite. → VERO | `timeline#41` | Parasite vince la Palma d'Oro | entità comuni: oro, palma |
| `tf-cinema-09` | Il film Titanic è stato diretto da James Cameron. → VERO | `tf-cinema-11` | Titanic è un film del 1997 diretto da James Cameron. → VERO | entità comuni: cameron, james |
| `tf-cinema-11` | Titanic è un film del 1997 diretto da James Cameron. → VERO | `spiaggia-anime-mediodifficile-01` | In quale anno è iniziata la serializzazione di One Piece? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `tf-cinema-11` | Titanic è un film del 1997 diretto da James Cameron. → VERO | `azzardo#123` | In che anno è uscita Torn di Natalie Imbruglia? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `tf-cinema-11` | Titanic è un film del 1997 diretto da James Cameron. → VERO | `azzardo#238` | In che anno è uscita Paranoid Android di Radiohead? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `tf-cinema-11` | Titanic è un film del 1997 diretto da James Cameron. → VERO | `azzardo#239` | In che anno è uscita Song 2 di Blur? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `tf-cinema-13` | Stranger Things è ambientato negli anni Ottanta. → VERO | `quiz-cinema-serie-tv-03` | Quale serie racconta un gruppo di ragazzi in una cittadina con un mondo parallelo? → Stranger Things | la risposta «Stranger Things» compare nel testo dell'altra |
| `tf-cinema-16` | Parasite è il primo film non in lingua inglese a vincere l'Oscar come miglior film. → VERO | `spiaggia-cinema-difficile-01` | Quale film ha vinto la Palma d'oro a Cannes nel 2019? → Parasite | la risposta «Parasite» compare nel testo dell'altra |
| `tf-cinema-19` | The Crown racconta la vita della regina Elisabetta II. → VERO | `quiz-cinema-serie-tv-05` | Quale serie racconta la vita di una regina d'Inghilterra dal secondo dopoguerra? → The Crown | la risposta «The Crown» compare nel testo dell'altra |
| `tf-cinema-23` | La città incantata ha vinto l'Oscar come miglior film d'animazione nel 2003. → VERO | `azzardo#130` | In che anno è uscita Crazy in Love di Beyoncé? → 2003 | la risposta «2003» compare nel testo dell'altra |
| `tf-cinema-23` | La città incantata ha vinto l'Oscar come miglior film d'animazione nel 2003. → VERO | `azzardo#171` | In che anno è iniziata l'invasione dell'Iraq? → 2003 | la risposta «2003» compare nel testo dell'altra |
| `tf-cinema-23` | La città incantata ha vinto l'Oscar come miglior film d'animazione nel 2003. → VERO | `azzardo#240` | In che anno è uscita Seven Nation Army di The White Stripes? → 2003 | la risposta «2003» compare nel testo dell'altra |
| `tf-cinema-26` | Joaquin Phoenix ha interpretato il Joker nel film del 2019. → VERO | `azzardo#147` | In che anno è uscita Old Town Road di Lil Nas X? → 2019 | la risposta «2019» compare nel testo dell'altra |
| `tf-cinema-26` | Joaquin Phoenix ha interpretato il Joker nel film del 2019. → VERO | `azzardo#148` | In che anno è uscita Blinding Lights di The Weeknd? → 2019 | la risposta «2019» compare nel testo dell'altra |
| `quiz-tv-02` | Che tipo di programma è il TG1? → Un telegiornale | `tf-tv-09` | Il Grande Fratello è un telegiornale. → FALSO | la risposta «Un telegiornale» compare nel testo dell'altra |
| `quiz-tv-03` | Quale rete italiana trasmette il TG3? → Rai 3 | `quiz-tv-13` | Quale programma Rai è un quiz di cultura generale condotto da Carlo Conti? → L'eredità | la risposta «Rai 3» compare nel testo dell'altra |
| `quiz-tv-03` | Quale rete italiana trasmette il TG3? → Rai 3 | `quiz-tv-23` | Quale show di Rai 1 mette in gara personaggi famosi nel ballo? → Ballando con le stelle | la risposta «Rai 3» compare nel testo dell'altra |
| `quiz-tv-03` | Quale rete italiana trasmette il TG3? → Rai 3 | `tf-tv-08` | Il TG1 va in onda su Rai 1. → VERO | la risposta «Rai 3» compare nel testo dell'altra |
| `quiz-tv-03` | Quale rete italiana trasmette il TG3? → Rai 3 | `tf-tv-12` | La Rai è una televisione privata. → FALSO | la risposta «Rai 3» compare nel testo dell'altra |
| `quiz-tv-03` | Quale rete italiana trasmette il TG3? → Rai 3 | `tf-tv-15` | Mediaset appartiene al gruppo Rai. → FALSO | la risposta «Rai 3» compare nel testo dell'altra |
| `quiz-tv-03` | Quale rete italiana trasmette il TG3? → Rai 3 | `spiaggia-tv-facile-01` | Quale rete trasmette il TG1? → Rai 1 | entità comuni: rai, tg |
| `quiz-tv-03` | Quale rete italiana trasmette il TG3? → Rai 3 | `timeline#43` | Inizio delle trasmissioni Rai | la risposta «Rai 3» compare nel testo dell'altra |
| `quiz-tv-05` | Come si chiama il festival musicale che si tiene ogni anno a Sanremo? → Il Festival di Sanremo | `quiz-tv-11` | Quale conduttore ha presentato il Festival di Sanremo nel 2021 e nel 2022? → Amadeus | la risposta «Il Festival di Sanremo» compare nel testo dell'altra |
| `quiz-tv-05` | Come si chiama il festival musicale che si tiene ogni anno a Sanremo? → Il Festival di Sanremo | `quiz-tv-12` | In quale regione si tiene il Festival di Sanremo? → In Liguria | la risposta «Il Festival di Sanremo» compare nel testo dell'altra |
| `quiz-tv-05` | Come si chiama il festival musicale che si tiene ogni anno a Sanremo? → Il Festival di Sanremo | `tf-tv-01` | Il Festival di Sanremo si svolge ogni anno a luglio. → FALSO | la risposta «Il Festival di Sanremo» compare nel testo dell'altra |
| `quiz-tv-05` | Come si chiama il festival musicale che si tiene ogni anno a Sanremo? → Il Festival di Sanremo | `tf-tv-05` | Il Festival di Sanremo si svolge al Teatro Ariston. → VERO | la risposta «Il Festival di Sanremo» compare nel testo dell'altra |
| `quiz-tv-05` | Come si chiama il festival musicale che si tiene ogni anno a Sanremo? → Il Festival di Sanremo | `tf-tv-11` | Il Festival di Sanremo si svolge in Liguria. → VERO | la risposta «Il Festival di Sanremo» compare nel testo dell'altra |
| `quiz-tv-05` | Come si chiama il festival musicale che si tiene ogni anno a Sanremo? → Il Festival di Sanremo | `tf-tv-18` | Il Festival di Sanremo nasce nel 1951. → VERO | la risposta «Il Festival di Sanremo» compare nel testo dell'altra |
| `quiz-tv-05` | Come si chiama il festival musicale che si tiene ogni anno a Sanremo? → Il Festival di Sanremo | `quiz-tv-tv-01` | Quale conduttore ha legato il suo nome al Festival di Sanremo per molti anni? → Pippo Baudo | la risposta «Il Festival di Sanremo» compare nel testo dell'altra |
| `quiz-tv-05` | Come si chiama il festival musicale che si tiene ogni anno a Sanremo? → Il Festival di Sanremo | `spiaggia-tv-facile-02` | In quale città si tiene il Festival della canzone italiana? → Sanremo | la risposta «Sanremo» compare nel testo dell'altra |
| `quiz-tv-05` | Come si chiama il festival musicale che si tiene ogni anno a Sanremo? → Il Festival di Sanremo | `spiaggia-tv-media-02` | Quale conduttore ha guidato il Festival di Sanremo 2024? → Amadeus | la risposta «Il Festival di Sanremo» compare nel testo dell'altra |
| `quiz-tv-05` | Come si chiama il festival musicale che si tiene ogni anno a Sanremo? → Il Festival di Sanremo | `timeline#42` | Prima edizione del Festival di Sanremo | la risposta «Il Festival di Sanremo» compare nel testo dell'altra |
| `quiz-tv-06` | Quale attore ha interpretato a lungo Don Matteo nella serie TV italiana? → Terence Hill | `quiz-cinema-serie-tv-01` | Quale serie italiana racconta le indagini di un prete di paese? → Don Matteo | la risposta «Don Matteo» compare nel testo dell'altra |
| `quiz-tv-07` | Quale programma politico conduce Bruno Vespa? → Porta a Porta | `quiz-tv-14` | Chi conduce Porta a Porta? → Bruno Vespa | la risposta «Porta a Porta» compare nel testo dell'altra |
| `quiz-tv-08` | Quale trasmissione di inchieste è condotta da Sigfrido Ranucci? → Report | `tf-tv-10` | La trasmissione Report va in onda su una rete Mediaset. → FALSO | la risposta «Report» compare nel testo dell'altra |
| `quiz-tv-10` | Chi conduce il programma Uomini e donne? → Maria De Filippi | `tf-tv-04` | Il programma Uomini e donne è condotto da Maria De Filippi. → VERO | la risposta «Maria De Filippi» compare nel testo dell'altra |
| `quiz-tv-10` | Chi conduce il programma Uomini e donne? → Maria De Filippi | `spiaggia-tv-mediofacile-02` | Quale programma di Maria De Filippi cerca nuovi talenti canori? → Amici | la risposta «Maria De Filippi» compare nel testo dell'altra |
| `quiz-tv-11` | Quale conduttore ha presentato il Festival di Sanremo nel 2021 e nel 2022? → Amadeus | `quiz-tv-12` | In quale regione si tiene il Festival di Sanremo? → In Liguria | entità comuni: festival, sanremo |
| `quiz-tv-11` | Quale conduttore ha presentato il Festival di Sanremo nel 2021 e nel 2022? → Amadeus | `tf-tv-01` | Il Festival di Sanremo si svolge ogni anno a luglio. → FALSO | entità comuni: festival, sanremo |
| `quiz-tv-11` | Quale conduttore ha presentato il Festival di Sanremo nel 2021 e nel 2022? → Amadeus | `tf-tv-05` | Il Festival di Sanremo si svolge al Teatro Ariston. → VERO | entità comuni: festival, sanremo |
| `quiz-tv-11` | Quale conduttore ha presentato il Festival di Sanremo nel 2021 e nel 2022? → Amadeus | `tf-tv-11` | Il Festival di Sanremo si svolge in Liguria. → VERO | entità comuni: festival, sanremo |
| `quiz-tv-11` | Quale conduttore ha presentato il Festival di Sanremo nel 2021 e nel 2022? → Amadeus | `tf-tv-18` | Il Festival di Sanremo nasce nel 1951. → VERO | entità comuni: festival, sanremo |
| `quiz-tv-11` | Quale conduttore ha presentato il Festival di Sanremo nel 2021 e nel 2022? → Amadeus | `quiz-tv-tv-01` | Quale conduttore ha legato il suo nome al Festival di Sanremo per molti anni? → Pippo Baudo | entità comuni: festival, sanremo |
| `quiz-tv-11` | Quale conduttore ha presentato il Festival di Sanremo nel 2021 e nel 2022? → Amadeus | `spiaggia-tv-facile-02` | In quale città si tiene il Festival della canzone italiana? → Sanremo | la risposta «Sanremo» compare nel testo dell'altra |
| `quiz-tv-11` | Quale conduttore ha presentato il Festival di Sanremo nel 2021 e nel 2022? → Amadeus | `spiaggia-tv-media-02` | Quale conduttore ha guidato il Festival di Sanremo 2024? → Amadeus | stessa risposta «Amadeus» |
| `quiz-tv-11` | Quale conduttore ha presentato il Festival di Sanremo nel 2021 e nel 2022? → Amadeus | `azzardo#149` | In che anno è uscita Drivers License di Olivia Rodrigo? → 2021 | la risposta «2021» compare nel testo dell'altra |
| `quiz-tv-11` | Quale conduttore ha presentato il Festival di Sanremo nel 2021 e nel 2022? → Amadeus | `azzardo#150` | In che anno è uscita As It Was di Harry Styles? → 2022 | la risposta «2022» compare nel testo dell'altra |
| `quiz-tv-11` | Quale conduttore ha presentato il Festival di Sanremo nel 2021 e nel 2022? → Amadeus | `azzardo#189` | Qual è l'anno di nascita di Wolfgang Amadeus Mozart? → 1756 | la risposta «Amadeus» compare nel testo dell'altra |
| `quiz-tv-11` | Quale conduttore ha presentato il Festival di Sanremo nel 2021 e nel 2022? → Amadeus | `timeline#42` | Prima edizione del Festival di Sanremo | entità comuni: festival, sanremo |
| `quiz-tv-12` | In quale regione si tiene il Festival di Sanremo? → In Liguria | `tf-tv-01` | Il Festival di Sanremo si svolge ogni anno a luglio. → FALSO | entità comuni: festival, sanremo |
| `quiz-tv-12` | In quale regione si tiene il Festival di Sanremo? → In Liguria | `tf-tv-05` | Il Festival di Sanremo si svolge al Teatro Ariston. → VERO | entità comuni: festival, sanremo |
| `quiz-tv-12` | In quale regione si tiene il Festival di Sanremo? → In Liguria | `tf-tv-11` | Il Festival di Sanremo si svolge in Liguria. → VERO | la risposta «In Liguria» compare nel testo dell'altra |
| `quiz-tv-12` | In quale regione si tiene il Festival di Sanremo? → In Liguria | `tf-tv-18` | Il Festival di Sanremo nasce nel 1951. → VERO | entità comuni: festival, sanremo |
| `quiz-tv-12` | In quale regione si tiene il Festival di Sanremo? → In Liguria | `quiz-tv-tv-01` | Quale conduttore ha legato il suo nome al Festival di Sanremo per molti anni? → Pippo Baudo | entità comuni: festival, sanremo |
| `quiz-tv-12` | In quale regione si tiene il Festival di Sanremo? → In Liguria | `spiaggia-tv-facile-02` | In quale città si tiene il Festival della canzone italiana? → Sanremo | la risposta «Sanremo» compare nel testo dell'altra |
| `quiz-tv-12` | In quale regione si tiene il Festival di Sanremo? → In Liguria | `spiaggia-tv-media-02` | Quale conduttore ha guidato il Festival di Sanremo 2024? → Amadeus | entità comuni: festival, sanremo |
| `quiz-tv-12` | In quale regione si tiene il Festival di Sanremo? → In Liguria | `timeline#42` | Prima edizione del Festival di Sanremo | entità comuni: festival, sanremo |
| `quiz-tv-13` | Quale programma Rai è un quiz di cultura generale condotto da Carlo Conti? → L'eredità | `spiaggia-tv-facile-01` | Quale rete trasmette il TG1? → Rai 1 | la risposta «Rai 1» compare nel testo dell'altra |
| `quiz-tv-15` | Quale reality show rinchiude i concorrenti in una casa isolata? → Il Grande Fratello | `tf-tv-03` | Il Grande Fratello è un reality show. → VERO | la risposta «Il Grande Fratello» compare nel testo dell'altra |
| `quiz-tv-15` | Quale reality show rinchiude i concorrenti in una casa isolata? → Il Grande Fratello | `tf-tv-09` | Il Grande Fratello è un telegiornale. → FALSO | la risposta «Il Grande Fratello» compare nel testo dell'altra |
| `quiz-tv-15` | Quale reality show rinchiude i concorrenti in una casa isolata? → Il Grande Fratello | `spiaggia-tv-mediodifficile-02` | In quale anno è iniziata in Italia la prima edizione del Grande Fratello? → 2000 | la risposta «Il Grande Fratello» compare nel testo dell'altra |
| `quiz-tv-15` | Quale reality show rinchiude i concorrenti in una casa isolata? → Il Grande Fratello | `spiaggia-lingua-media-02` | Quale romanzo di Orwell racconta il regime del Grande Fratello? → 1984 | la risposta «Il Grande Fratello» compare nel testo dell'altra |
| `quiz-tv-16` | Quale serie italiana racconta le vicende della criminalità a Napoli? → Gomorra | `tf-tv-19` | La serie Gomorra è ambientata a Palermo. → FALSO | la risposta «Gomorra» compare nel testo dell'altra |
| `quiz-tv-16` | Quale serie italiana racconta le vicende della criminalità a Napoli? → Gomorra | `quiz-cibo-04` | Quale città è famosa in tutto il mondo per la pizza? → Napoli | la risposta «Napoli» compare nel testo dell'altra |
| `quiz-tv-17` | Quale premio viene assegnato al miglior film alla Mostra di Venezia? → Il Leone d'oro | `tf-tv-13` | Il Leone d'oro è il premio della Mostra del cinema di Venezia. → VERO | la risposta «Il Leone d'oro» compare nel testo dell'altra |
| `quiz-tv-17` | Quale premio viene assegnato al miglior film alla Mostra di Venezia? → Il Leone d'oro | `quiz-geografia-viaggi-03` | Quale città è famosa per i canali e le gondole? → Venezia | la risposta «Venezia» compare nel testo dell'altra |
| `quiz-tv-19` | Quale serie televisiva è ambientata a Westeros? → Il Trono di Spade | `tf-tv-17` | Il Trono di Spade è tratto dai romanzi di J. R. R. Tolkien. → FALSO | la risposta «Il Trono di Spade» compare nel testo dell'altra |
| `quiz-tv-19` | Quale serie televisiva è ambientata a Westeros? → Il Trono di Spade | `spiaggia-tv-difficile-02` | Quale attrice interpreta Daenerys Targaryen ne Il Trono di Spade? → Emilia Clarke | la risposta «Il Trono di Spade» compare nel testo dell'altra |
| `quiz-tv-20` | In quale anno è andato in onda il primo episodio di Twin Peaks? → 1990 | `azzardo#102` | Qual è l'anno di nascita di Emma Watson? → 1990 | stessa risposta «1990» |
| `quiz-tv-20` | In quale anno è andato in onda il primo episodio di Twin Peaks? → 1990 | `azzardo#106` | Qual è l'anno di nascita di Kristen Stewart? → 1990 | stessa risposta «1990» |
| `quiz-tv-20` | In quale anno è andato in onda il primo episodio di Twin Peaks? → 1990 | `azzardo#160` | In che anno Nelson Mandela è uscito dal carcere? → 1990 | stessa risposta «1990» |
| `quiz-tv-20` | In quale anno è andato in onda il primo episodio di Twin Peaks? → 1990 | `azzardo#236` | In che anno è uscita Nothing Compares 2 U di Sinéad O'Connor? → 1990 | stessa risposta «1990» |
| `quiz-tv-20` | In quale anno è andato in onda il primo episodio di Twin Peaks? → 1990 | `timeline#153` | Debutta Twin Peaks | entità comuni: peaks, twin |
| `quiz-tv-22` | Quale serie italiana ha come protagonista un commissario interpretato da Luca Zingaretti? → Il commissario Montalbano | `spiaggia-tv-media-01` | Quale serie racconta le indagini del commissario di Vigata? → Il commissario Montalbano | stessa risposta «Il commissario Montalbano» |
| `quiz-tv-23` | Quale show di Rai 1 mette in gara personaggi famosi nel ballo? → Ballando con le stelle | `spiaggia-tv-facile-01` | Quale rete trasmette il TG1? → Rai 1 | la risposta «Rai 1» compare nel testo dell'altra |
| `quiz-tv-24` | Quale serie spagnola di Netflix racconta una rapina alla Zecca? → La casa di carta | `quiz-cinema-serie-tv-07` | Quale serie spagnola racconta una banda con le maschere di Dalí? → La casa di carta | stessa risposta «La casa di carta» |
| `tf-tv-01` | Il Festival di Sanremo si svolge ogni anno a luglio. → FALSO | `tf-tv-05` | Il Festival di Sanremo si svolge al Teatro Ariston. → VERO | entità comuni: festival, sanremo |
| `tf-tv-01` | Il Festival di Sanremo si svolge ogni anno a luglio. → FALSO | `tf-tv-11` | Il Festival di Sanremo si svolge in Liguria. → VERO | entità comuni: festival, sanremo |
| `tf-tv-01` | Il Festival di Sanremo si svolge ogni anno a luglio. → FALSO | `tf-tv-18` | Il Festival di Sanremo nasce nel 1951. → VERO | entità comuni: festival, sanremo |
| `tf-tv-01` | Il Festival di Sanremo si svolge ogni anno a luglio. → FALSO | `quiz-tv-tv-01` | Quale conduttore ha legato il suo nome al Festival di Sanremo per molti anni? → Pippo Baudo | entità comuni: festival, sanremo |
| `tf-tv-01` | Il Festival di Sanremo si svolge ogni anno a luglio. → FALSO | `spiaggia-tv-facile-02` | In quale città si tiene il Festival della canzone italiana? → Sanremo | la risposta «Sanremo» compare nel testo dell'altra |
| `tf-tv-01` | Il Festival di Sanremo si svolge ogni anno a luglio. → FALSO | `spiaggia-tv-media-02` | Quale conduttore ha guidato il Festival di Sanremo 2024? → Amadeus | entità comuni: festival, sanremo |
| `tf-tv-01` | Il Festival di Sanremo si svolge ogni anno a luglio. → FALSO | `timeline#42` | Prima edizione del Festival di Sanremo | entità comuni: festival, sanremo |
| `tf-tv-03` | Il Grande Fratello è un reality show. → VERO | `tf-tv-09` | Il Grande Fratello è un telegiornale. → FALSO | entità comuni: fratello, grande |
| `tf-tv-03` | Il Grande Fratello è un reality show. → VERO | `spiaggia-tv-mediodifficile-02` | In quale anno è iniziata in Italia la prima edizione del Grande Fratello? → 2000 | entità comuni: fratello, grande |
| `tf-tv-03` | Il Grande Fratello è un reality show. → VERO | `spiaggia-lingua-media-02` | Quale romanzo di Orwell racconta il regime del Grande Fratello? → 1984 | entità comuni: fratello, grande |
| `tf-tv-04` | Il programma Uomini e donne è condotto da Maria De Filippi. → VERO | `spiaggia-tv-mediofacile-02` | Quale programma di Maria De Filippi cerca nuovi talenti canori? → Amici | entità comuni: de, filippi, maria |
| `tf-tv-05` | Il Festival di Sanremo si svolge al Teatro Ariston. → VERO | `tf-tv-11` | Il Festival di Sanremo si svolge in Liguria. → VERO | entità comuni: festival, sanremo |
| `tf-tv-05` | Il Festival di Sanremo si svolge al Teatro Ariston. → VERO | `tf-tv-18` | Il Festival di Sanremo nasce nel 1951. → VERO | entità comuni: festival, sanremo |
| `tf-tv-05` | Il Festival di Sanremo si svolge al Teatro Ariston. → VERO | `quiz-tv-tv-01` | Quale conduttore ha legato il suo nome al Festival di Sanremo per molti anni? → Pippo Baudo | entità comuni: festival, sanremo |
| `tf-tv-05` | Il Festival di Sanremo si svolge al Teatro Ariston. → VERO | `quiz-tv-spettacolo-01` | Quale arte performativa si svolge su un palco davanti al pubblico? → Il teatro | la risposta «Il teatro» compare nel testo dell'altra |
| `tf-tv-05` | Il Festival di Sanremo si svolge al Teatro Ariston. → VERO | `spiaggia-tv-facile-02` | In quale città si tiene il Festival della canzone italiana? → Sanremo | la risposta «Sanremo» compare nel testo dell'altra |
| `tf-tv-05` | Il Festival di Sanremo si svolge al Teatro Ariston. → VERO | `spiaggia-tv-media-02` | Quale conduttore ha guidato il Festival di Sanremo 2024? → Amadeus | entità comuni: festival, sanremo |
| `tf-tv-05` | Il Festival di Sanremo si svolge al Teatro Ariston. → VERO | `timeline#42` | Prima edizione del Festival di Sanremo | entità comuni: festival, sanremo |
| `tf-tv-06` | Black Mirror è una serie antologica con episodi autoconclusivi. → VERO | `quiz-cinema-serie-tv-08` | Quale serie antologica racconta storie distopiche autonome? → Black Mirror | la risposta «Black Mirror» compare nel testo dell'altra |
| `tf-tv-08` | Il TG1 va in onda su Rai 1. → VERO | `spiaggia-tv-facile-01` | Quale rete trasmette il TG1? → Rai 1 | la risposta «Rai 1» compare nel testo dell'altra |
| `tf-tv-09` | Il Grande Fratello è un telegiornale. → FALSO | `spiaggia-tv-mediodifficile-02` | In quale anno è iniziata in Italia la prima edizione del Grande Fratello? → 2000 | entità comuni: fratello, grande |
| `tf-tv-09` | Il Grande Fratello è un telegiornale. → FALSO | `spiaggia-lingua-media-02` | Quale romanzo di Orwell racconta il regime del Grande Fratello? → 1984 | entità comuni: fratello, grande |
| `tf-tv-11` | Il Festival di Sanremo si svolge in Liguria. → VERO | `tf-tv-18` | Il Festival di Sanremo nasce nel 1951. → VERO | entità comuni: festival, sanremo |
| `tf-tv-11` | Il Festival di Sanremo si svolge in Liguria. → VERO | `quiz-tv-tv-01` | Quale conduttore ha legato il suo nome al Festival di Sanremo per molti anni? → Pippo Baudo | entità comuni: festival, sanremo |
| `tf-tv-11` | Il Festival di Sanremo si svolge in Liguria. → VERO | `spiaggia-tv-facile-02` | In quale città si tiene il Festival della canzone italiana? → Sanremo | la risposta «Sanremo» compare nel testo dell'altra |
| `tf-tv-11` | Il Festival di Sanremo si svolge in Liguria. → VERO | `spiaggia-tv-media-02` | Quale conduttore ha guidato il Festival di Sanremo 2024? → Amadeus | entità comuni: festival, sanremo |
| `tf-tv-11` | Il Festival di Sanremo si svolge in Liguria. → VERO | `timeline#42` | Prima edizione del Festival di Sanremo | entità comuni: festival, sanremo |
| `tf-tv-12` | La Rai è una televisione privata. → FALSO | `spiaggia-tv-facile-01` | Quale rete trasmette il TG1? → Rai 1 | la risposta «Rai 1» compare nel testo dell'altra |
| `tf-tv-13` | Il Leone d'oro è il premio della Mostra del cinema di Venezia. → VERO | `quiz-geografia-viaggi-03` | Quale città è famosa per i canali e le gondole? → Venezia | la risposta «Venezia» compare nel testo dell'altra |
| `tf-tv-13` | Il Leone d'oro è il premio della Mostra del cinema di Venezia. → VERO | `ah-medium-17` | Quale elemento chimico ha simbolo Au? → Oro | la risposta «Oro» compare nel testo dell'altra |
| `tf-tv-15` | Mediaset appartiene al gruppo Rai. → FALSO | `spiaggia-tv-facile-01` | Quale rete trasmette il TG1? → Rai 1 | la risposta «Rai 1» compare nel testo dell'altra |
| `tf-tv-17` | Il Trono di Spade è tratto dai romanzi di J. R. R. Tolkien. → FALSO | `spiaggia-tv-difficile-02` | Quale attrice interpreta Daenerys Targaryen ne Il Trono di Spade? → Emilia Clarke | entità comuni: spade, trono |
| `tf-tv-18` | Il Festival di Sanremo nasce nel 1951. → VERO | `quiz-tv-tv-01` | Quale conduttore ha legato il suo nome al Festival di Sanremo per molti anni? → Pippo Baudo | entità comuni: festival, sanremo |
| `tf-tv-18` | Il Festival di Sanremo nasce nel 1951. → VERO | `spiaggia-tv-facile-02` | In quale città si tiene il Festival della canzone italiana? → Sanremo | la risposta «Sanremo» compare nel testo dell'altra |
| `tf-tv-18` | Il Festival di Sanremo nasce nel 1951. → VERO | `spiaggia-tv-media-02` | Quale conduttore ha guidato il Festival di Sanremo 2024? → Amadeus | entità comuni: festival, sanremo |
| `tf-tv-18` | Il Festival di Sanremo nasce nel 1951. → VERO | `azzardo#30` | Qual è l'anno di nascita di Robin Williams? → 1951 | la risposta «1951» compare nel testo dell'altra |
| `tf-tv-18` | Il Festival di Sanremo nasce nel 1951. → VERO | `timeline#42` | Prima edizione del Festival di Sanremo | entità comuni: festival, sanremo |
| `quiz-musica-02` | Quale gruppo ha inciso Bohemian Rhapsody? → I Queen | `quiz-musica-17` | Chi era il cantante dei Queen? → Freddie Mercury | la risposta «I Queen» compare nel testo dell'altra |
| `quiz-musica-02` | Quale gruppo ha inciso Bohemian Rhapsody? → I Queen | `azzardo#32` | In che anno è uscita Bohemian Rhapsody di Queen? → 1975 | la risposta «I Queen» compare nel testo dell'altra |
| `quiz-musica-02` | Quale gruppo ha inciso Bohemian Rhapsody? → I Queen | `azzardo#56` | In che anno è uscita Dancing Queen di ABBA? → 1976 | la risposta «I Queen» compare nel testo dell'altra |
| `quiz-musica-02` | Quale gruppo ha inciso Bohemian Rhapsody? → I Queen | `azzardo#227` | In che anno è uscita Under Pressure di Queen e David Bowie? → 1981 | la risposta «I Queen» compare nel testo dell'altra |
| `quiz-musica-02` | Quale gruppo ha inciso Bohemian Rhapsody? → I Queen | `timeline#162` | Esce Bohemian Rhapsody dei Queen | la risposta «I Queen» compare nel testo dell'altra |
| `quiz-musica-03` | Quale strumento ha 88 tasti? → Il pianoforte | `quiz-musica-26` | Quale strumento a tastiera produce il suono con martelletti sulle corde? → Il pianoforte | stessa risposta «Il pianoforte» |
| `quiz-musica-03` | Quale strumento ha 88 tasti? → Il pianoforte | `tf-musica-01` | Il pianoforte ha 66 tasti. → FALSO | la risposta «Il pianoforte» compare nel testo dell'altra |
| `quiz-musica-03` | Quale strumento ha 88 tasti? → Il pianoforte | `tf-musica-12` | Un pianoforte a coda ha 88 tasti. → VERO | la risposta «Il pianoforte» compare nel testo dell'altra |
| `quiz-musica-03` | Quale strumento ha 88 tasti? → Il pianoforte | `spiaggia-musica-facile-01` | Quanti tasti ha un pianoforte standard? → 88 | la risposta «Il pianoforte» compare nel testo dell'altra |
| `quiz-musica-05` | Quale gruppo inglese ha inciso Hey Jude? → I Beatles | `quiz-musica-22` | Quale etichetta pubblicò i primi singoli dei Beatles? → La Parlophone | la risposta «I Beatles» compare nel testo dell'altra |
| `quiz-musica-05` | Quale gruppo inglese ha inciso Hey Jude? → I Beatles | `tf-musica-08` | I Beatles erano originari di Liverpool. → VERO | la risposta «I Beatles» compare nel testo dell'altra |
| `quiz-musica-05` | Quale gruppo inglese ha inciso Hey Jude? → I Beatles | `spiaggia-musica-mediofacile-02` | Quale gruppo britannico ha inciso Yesterday? → I Beatles | stessa risposta «I Beatles» |
| `quiz-musica-05` | Quale gruppo inglese ha inciso Hey Jude? → I Beatles | `azzardo#37` | In che anno è uscita Hey Jude di The Beatles? → 1968 | gruppo comune «hey-jude» (gruppo) |
| `quiz-musica-05` | Quale gruppo inglese ha inciso Hey Jude? → I Beatles | `azzardo#38` | In che anno è uscita Let It Be di The Beatles? → 1970 | la risposta «I Beatles» compare nel testo dell'altra |
| `quiz-musica-05` | Quale gruppo inglese ha inciso Hey Jude? → I Beatles | `azzardo#39` | In che anno è uscita Yesterday di The Beatles? → 1965 | la risposta «I Beatles» compare nel testo dell'altra |
| `quiz-musica-05` | Quale gruppo inglese ha inciso Hey Jude? → I Beatles | `azzardo#213` | In che anno è uscita A Day in the Life di The Beatles? → 1967 | la risposta «I Beatles» compare nel testo dell'altra |
| `quiz-musica-05` | Quale gruppo inglese ha inciso Hey Jude? → I Beatles | `timeline#54` | I Beatles pubblicano Love Me Do | la risposta «I Beatles» compare nel testo dell'altra |
| `quiz-musica-06` | Quale band italiana ha vinto l'Eurovision nel 2021? → I Måneskin | `azzardo#149` | In che anno è uscita Drivers License di Olivia Rodrigo? → 2021 | la risposta «2021» compare nel testo dell'altra |
| `quiz-musica-07` | A quale famiglia di strumenti appartiene il violino? → Agli archi | `quiz-musica-12` | Quale strumento si suona con l'archetto? → Il violino | la risposta «Il violino» compare nel testo dell'altra |
| `quiz-musica-07` | A quale famiglia di strumenti appartiene il violino? → Agli archi | `quiz-arte-architettura-05` | Quale stile architettonico usa archi a tutto sesto e volte a crociera? → Il romanico | la risposta «Agli archi» compare nel testo dell'altra |
| `quiz-musica-08` | Quale compositore, divenuto sordo, scrisse la Nona sinfonia? → Ludwig van Beethoven | `quiz-musica-15` | Chi ha composto la Nona sinfonia con l'Inno alla gioia? → Ludwig van Beethoven | stessa risposta «Ludwig van Beethoven» |
| `quiz-musica-08` | Quale compositore, divenuto sordo, scrisse la Nona sinfonia? → Ludwig van Beethoven | `ah-hard-22` | Chi ha composto la Nona Sinfonia? → Beethoven | entità comuni: beethoven, nona |
| `quiz-musica-08` | Quale compositore, divenuto sordo, scrisse la Nona sinfonia? → Ludwig van Beethoven | `azzardo#190` | Qual è l'anno di nascita di Ludwig van Beethoven? → 1770 | la risposta «Ludwig van Beethoven» compare nel testo dell'altra |
| `quiz-musica-08` | Quale compositore, divenuto sordo, scrisse la Nona sinfonia? → Ludwig van Beethoven | `timeline#51` | Prima della Nona sinfonia di Beethoven | entità comuni: beethoven, nona |
| `quiz-musica-09` | Quale album dei Pink Floyd ha in copertina un prisma che scompone la luce? → The Dark Side of the Moon | `quiz-musica-14` | Quale band ha inciso l'album The Dark Side of the Moon? → I Pink Floyd | la risposta «The Dark Side of the Moon» compare nel testo dell'altra |
| `quiz-musica-09` | Quale album dei Pink Floyd ha in copertina un prisma che scompone la luce? → The Dark Side of the Moon | `quiz-gaming-gaming-01` | Quale gioco è ambientato nel regno di Hyrule? → The Legend of Zelda | entità comuni: of, the |
| `quiz-musica-09` | Quale album dei Pink Floyd ha in copertina un prisma che scompone la luce? → The Dark Side of the Moon | `spiaggia-musica-media-02` | Quale album dei Pink Floyd del 1973 contiene Money? → The Dark Side of the Moon | gruppo comune «pink-floyd» (gruppo) |
| `quiz-musica-09` | Quale album dei Pink Floyd ha in copertina un prisma che scompone la luce? → The Dark Side of the Moon | `azzardo#60` | In che anno è uscita Another Brick in the Wall di Pink Floyd? → 1979 | gruppo comune «pink-floyd» (gruppo) |
| `quiz-musica-09` | Quale album dei Pink Floyd ha in copertina un prisma che scompone la luce? → The Dark Side of the Moon | `azzardo#219` | In che anno è uscita Money di Pink Floyd? → 1973 | gruppo comune «pink-floyd» (gruppo) |
| `quiz-musica-12` | Quale strumento si suona con l'archetto? → Il violino | `tf-musica-11` | Il violoncello è più grande del violino. → VERO | la risposta «Il violino» compare nel testo dell'altra |
| `quiz-musica-12` | Quale strumento si suona con l'archetto? → Il violino | `ah-medium-13` | Quante corde ha un violino? → 4 | la risposta «Il violino» compare nel testo dell'altra |
| `quiz-musica-14` | Quale band ha inciso l'album The Dark Side of the Moon? → I Pink Floyd | `spiaggia-musica-media-02` | Quale album dei Pink Floyd del 1973 contiene Money? → The Dark Side of the Moon | la risposta «I Pink Floyd» compare nel testo dell'altra |
| `quiz-musica-14` | Quale band ha inciso l'album The Dark Side of the Moon? → I Pink Floyd | `azzardo#60` | In che anno è uscita Another Brick in the Wall di Pink Floyd? → 1979 | la risposta «I Pink Floyd» compare nel testo dell'altra |
| `quiz-musica-14` | Quale band ha inciso l'album The Dark Side of the Moon? → I Pink Floyd | `azzardo#219` | In che anno è uscita Money di Pink Floyd? → 1973 | la risposta «I Pink Floyd» compare nel testo dell'altra |
| `quiz-musica-15` | Chi ha composto la Nona sinfonia con l'Inno alla gioia? → Ludwig van Beethoven | `ah-hard-22` | Chi ha composto la Nona Sinfonia? → Beethoven | entità comuni: beethoven, nona |
| `quiz-musica-15` | Chi ha composto la Nona sinfonia con l'Inno alla gioia? → Ludwig van Beethoven | `azzardo#190` | Qual è l'anno di nascita di Ludwig van Beethoven? → 1770 | la risposta «Ludwig van Beethoven» compare nel testo dell'altra |
| `quiz-musica-15` | Chi ha composto la Nona sinfonia con l'Inno alla gioia? → Ludwig van Beethoven | `timeline#51` | Prima della Nona sinfonia di Beethoven | entità comuni: beethoven, nona |
| `quiz-musica-17` | Chi era il cantante dei Queen? → Freddie Mercury | `azzardo#8` | Qual è l'anno di nascita di Freddie Mercury? → 1946 | la risposta «Freddie Mercury» compare nel testo dell'altra |
| `quiz-musica-18` | Quale compositore è noto per Le quattro stagioni? → Antonio Vivaldi | `spiaggia-sport-mediofacile-01` | Ogni quanti anni si disputano i Giochi olimpici estivi? → Quattro | la risposta «Quattro» compare nel testo dell'altra |
| `quiz-musica-19` | In quale città è nato il jazz? → New Orleans | `quiz-politica-05` | Quale organizzazione militare ha sede a Bruxelles e comprende gli Stati Uniti? → La NATO | la risposta «La NATO» compare nel testo dell'altra |
| `quiz-musica-21` | Quale scala musicale ha sette note prima dell'ottava? → La scala diatonica | `quiz-politica-08` | Quanti anni dura il mandato del Presidente della Repubblica italiana? → Sette | la risposta «Sette» compare nel testo dell'altra |
| `quiz-musica-21` | Quale scala musicale ha sette note prima dell'ottava? → La scala diatonica | `quiz-motori-04` | Quanti mondiali di Formula 1 ha vinto Michael Schumacher? → Sette | la risposta «Sette» compare nel testo dell'altra |
| `quiz-musica-21` | Quale scala musicale ha sette note prima dell'ottava? → La scala diatonica | `spiaggia-politica-facile-02` | Quanti Paesi fanno parte del G7? → Sette | la risposta «Sette» compare nel testo dell'altra |
| `quiz-musica-21` | Quale scala musicale ha sette note prima dell'ottava? → La scala diatonica | `spiaggia-curiosita-facile-01` | Quanti colori ha l'arcobaleno secondo la tradizione? → Sette | la risposta «Sette» compare nel testo dell'altra |
| `quiz-musica-22` | Quale etichetta pubblicò i primi singoli dei Beatles? → La Parlophone | `spiaggia-musica-mediofacile-02` | Quale gruppo britannico ha inciso Yesterday? → I Beatles | la risposta «I Beatles» compare nel testo dell'altra |
| `quiz-musica-26` | Quale strumento a tastiera produce il suono con martelletti sulle corde? → Il pianoforte | `tf-musica-01` | Il pianoforte ha 66 tasti. → FALSO | la risposta «Il pianoforte» compare nel testo dell'altra |
| `quiz-musica-26` | Quale strumento a tastiera produce il suono con martelletti sulle corde? → Il pianoforte | `tf-musica-12` | Un pianoforte a coda ha 88 tasti. → VERO | la risposta «Il pianoforte» compare nel testo dell'altra |
| `quiz-musica-26` | Quale strumento a tastiera produce il suono con martelletti sulle corde? → Il pianoforte | `spiaggia-musica-facile-01` | Quanti tasti ha un pianoforte standard? → 88 | la risposta «Il pianoforte» compare nel testo dell'altra |
| `quiz-musica-27` | In quale Paese è nato il fado? → Il Portogallo | `quiz-politica-05` | Quale organizzazione militare ha sede a Bruxelles e comprende gli Stati Uniti? → La NATO | la risposta «La NATO» compare nel testo dell'altra |
| `quiz-musica-27` | In quale Paese è nato il fado? → Il Portogallo | `tf-cibo-17` | La paella è un piatto tipico del Portogallo. → FALSO | la risposta «Il Portogallo» compare nel testo dell'altra |
| `quiz-musica-27` | In quale Paese è nato il fado? → Il Portogallo | `azzardo#277` | Quanti paesi confinano con Portogallo? → 1 | la risposta «Il Portogallo» compare nel testo dell'altra |
| `quiz-musica-27` | In quale Paese è nato il fado? → Il Portogallo | `azzardo#335` | Quanti milioni di abitanti ha Portogallo? → 10 | la risposta «Il Portogallo» compare nel testo dell'altra |
| `quiz-musica-27` | In quale Paese è nato il fado? → Il Portogallo | `timeline#143` | Il Portogallo vince il Campionato europeo | la risposta «Il Portogallo» compare nel testo dell'altra |
| `tf-musica-02` | Mozart è nato a Salisburgo. → VERO | `quiz-politica-05` | Quale organizzazione militare ha sede a Bruxelles e comprende gli Stati Uniti? → La NATO | la risposta «La NATO» compare nel testo dell'altra |
| `tf-musica-03` | L'inno italiano si chiama Fratelli d'Italia. → VERO | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `tf-musica-04` | Il jazz nasce in Italia. → FALSO | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `tf-musica-08` | I Beatles erano originari di Liverpool. → VERO | `spiaggia-musica-mediofacile-02` | Quale gruppo britannico ha inciso Yesterday? → I Beatles | la risposta «I Beatles» compare nel testo dell'altra |
| `tf-musica-09` | Mozart è nato a Vienna. → FALSO | `quiz-politica-05` | Quale organizzazione militare ha sede a Bruxelles e comprende gli Stati Uniti? → La NATO | la risposta «La NATO» compare nel testo dell'altra |
| `tf-musica-09` | Mozart è nato a Vienna. → FALSO | `quiz-viaggi-40` | Qual è la capitale dell'Austria? → Vienna | la risposta «Vienna» compare nel testo dell'altra |
| `tf-musica-10` | La Scala è un teatro lirico di Milano. → VERO | `tf-musica-15` | La Scala di Milano è un celebre teatro d'opera. → VERO | entità comuni: milano, scala |
| `tf-musica-10` | La Scala è un teatro lirico di Milano. → VERO | `quiz-tv-spettacolo-01` | Quale arte performativa si svolge su un palco davanti al pubblico? → Il teatro | la risposta «Il teatro» compare nel testo dell'altra |
| `tf-musica-10` | La Scala è un teatro lirico di Milano. → VERO | `tf-tv-spettacolo-15` | La Scala è un teatro di opera lirica a Milano. → VERO | entità comuni: milano, scala |
| `tf-musica-12` | Un pianoforte a coda ha 88 tasti. → VERO | `spiaggia-musica-facile-01` | Quanti tasti ha un pianoforte standard? → 88 | la risposta «88» compare nel testo dell'altra |
| `tf-musica-13` | La chitarra classica ha sei corde. → VERO | `quiz-motori-08` | Quanti cilindri ha tradizionalmente il motore boxer della Porsche 911? → Sei | la risposta «Sei» compare nel testo dell'altra |
| `tf-musica-13` | La chitarra classica ha sei corde. → VERO | `spiaggia-curiosita-mediofacile-01` | Quante corde ha una chitarra classica? → Sei | la risposta «Sei» compare nel testo dell'altra |
| `tf-musica-14` | Il rock and roll è nato negli anni Cinquanta. → VERO | `quiz-politica-05` | Quale organizzazione militare ha sede a Bruxelles e comprende gli Stati Uniti? → La NATO | la risposta «La NATO» compare nel testo dell'altra |
| `tf-musica-15` | La Scala di Milano è un celebre teatro d'opera. → VERO | `quiz-tv-spettacolo-01` | Quale arte performativa si svolge su un palco davanti al pubblico? → Il teatro | la risposta «Il teatro» compare nel testo dell'altra |
| `tf-musica-15` | La Scala di Milano è un celebre teatro d'opera. → VERO | `tf-tv-spettacolo-15` | La Scala è un teatro di opera lirica a Milano. → VERO | entità comuni: milano, scala |
| `tf-musica-18` | Le quattro stagioni sono state composte da Johann Sebastian Bach. → FALSO | `spiaggia-sport-mediofacile-01` | Ogni quanti anni si disputano i Giochi olimpici estivi? → Quattro | la risposta «Quattro» compare nel testo dell'altra |
| `tf-musica-20` | Il rap è nato negli anni Quaranta. → FALSO | `quiz-politica-05` | Quale organizzazione militare ha sede a Bruxelles e comprende gli Stati Uniti? → La NATO | la risposta «La NATO» compare nel testo dell'altra |
| `quiz-arte-01` | Chi ha dipinto la Gioconda? → Leonardo da Vinci | `azzardo#186` | Qual è l'anno di nascita di Leonardo da Vinci? → 1452 | la risposta «Leonardo da Vinci» compare nel testo dell'altra |
| `quiz-arte-02` | Chi ha scolpito il David conservato alla Galleria dell'Accademia? → Michelangelo | `quiz-arte-05` | Chi ha affrescato la volta della Cappella Sistina? → Michelangelo | stessa risposta «Michelangelo» |
| `quiz-arte-02` | Chi ha scolpito il David conservato alla Galleria dell'Accademia? → Michelangelo | `quiz-arte-07` | Chi ha scolpito la Pietà conservata in San Pietro? → Michelangelo | stessa risposta «Michelangelo» |
| `quiz-arte-02` | Chi ha scolpito il David conservato alla Galleria dell'Accademia? → Michelangelo | `tf-arte-01` | Il David di Michelangelo è conservato a Firenze. → VERO | la risposta «Michelangelo» compare nel testo dell'altra |
| `quiz-arte-02` | Chi ha scolpito il David conservato alla Galleria dell'Accademia? → Michelangelo | `tf-arte-08` | Il David di Michelangelo è conservato a Venezia. → FALSO | la risposta «Michelangelo» compare nel testo dell'altra |
| `quiz-arte-02` | Chi ha scolpito il David conservato alla Galleria dell'Accademia? → Michelangelo | `tf-arte-16` | La volta della Cappella Sistina fu affrescata da Michelangelo. → VERO | la risposta «Michelangelo» compare nel testo dell'altra |
| `quiz-arte-02` | Chi ha scolpito il David conservato alla Galleria dell'Accademia? → Michelangelo | `tf-arte-architettura-20` | La cupola di San Pietro è opera di Michelangelo. → VERO | la risposta «Michelangelo» compare nel testo dell'altra |
| `quiz-arte-02` | Chi ha scolpito il David conservato alla Galleria dell'Accademia? → Michelangelo | `spiaggia-arte-facile-01` | Chi ha scolpito il David di Firenze? → Michelangelo | stessa risposta «Michelangelo» |
| `quiz-arte-02` | Chi ha scolpito il David conservato alla Galleria dell'Accademia? → Michelangelo | `spiaggia-arte-difficile-02` | Quale architetto ha progettato la cupola di San Pietro a Roma? → Michelangelo | stessa risposta «Michelangelo» |
| `quiz-arte-02` | Chi ha scolpito il David conservato alla Galleria dell'Accademia? → Michelangelo | `azzardo#187` | Qual è l'anno di nascita di Michelangelo Buonarroti? → 1475 | la risposta «Michelangelo» compare nel testo dell'altra |
| `quiz-arte-02` | Chi ha scolpito il David conservato alla Galleria dell'Accademia? → Michelangelo | `timeline#59` | Viene inaugurato il David di Michelangelo | la risposta «Michelangelo» compare nel testo dell'altra |
| `quiz-arte-02` | Chi ha scolpito il David conservato alla Galleria dell'Accademia? → Michelangelo | `timeline#60` | Michelangelo completa la volta della Cappella Sistina | la risposta «Michelangelo» compare nel testo dell'altra |
| `quiz-arte-03` | In quale museo si trova la Venere di Milo? → Al Louvre | `tf-arte-03` | La Gioconda è esposta al museo del Louvre. → VERO | la risposta «Al Louvre» compare nel testo dell'altra |
| `quiz-arte-03` | In quale museo si trova la Venere di Milo? → Al Louvre | `tf-arte-11` | La Gioconda è esposta al Louvre. → VERO | la risposta «Al Louvre» compare nel testo dell'altra |
| `quiz-arte-03` | In quale museo si trova la Venere di Milo? → Al Louvre | `quiz-curiosita-02` | Quale pianeta è il più caldo del sistema solare? → Venere | la risposta «Venere» compare nel testo dell'altra |
| `quiz-arte-03` | In quale museo si trova la Venere di Milo? → Al Louvre | `tf-geografia-viaggi-24` | Il museo del Louvre si trova a Londra. → FALSO | la risposta «Al Louvre» compare nel testo dell'altra |
| `quiz-arte-03` | In quale museo si trova la Venere di Milo? → Al Louvre | `spiaggia-scienza-mediodifficile-01` | Quale pianeta impiega più tempo a ruotare su sé stesso che a completare un anno? → Venere | la risposta «Venere» compare nel testo dell'altra |
| `quiz-arte-03` | In quale museo si trova la Venere di Milo? → Al Louvre | `timeline#170` | Il Louvre diventa museo pubblico | la risposta «Al Louvre» compare nel testo dell'altra |
| `quiz-arte-04` | Chi ha dipinto La notte stellata? → Vincent van Gogh | `azzardo#191` | Qual è l'anno di nascita di Vincent van Gogh? → 1853 | la risposta «Vincent van Gogh» compare nel testo dell'altra |
| `quiz-arte-05` | Chi ha affrescato la volta della Cappella Sistina? → Michelangelo | `quiz-arte-07` | Chi ha scolpito la Pietà conservata in San Pietro? → Michelangelo | stessa risposta «Michelangelo» |
| `quiz-arte-05` | Chi ha affrescato la volta della Cappella Sistina? → Michelangelo | `tf-arte-01` | Il David di Michelangelo è conservato a Firenze. → VERO | la risposta «Michelangelo» compare nel testo dell'altra |
| `quiz-arte-05` | Chi ha affrescato la volta della Cappella Sistina? → Michelangelo | `tf-arte-07` | La Cappella Sistina si trova in Vaticano. → VERO | entità comuni: cappella, sistina |
| `quiz-arte-05` | Chi ha affrescato la volta della Cappella Sistina? → Michelangelo | `tf-arte-08` | Il David di Michelangelo è conservato a Venezia. → FALSO | la risposta «Michelangelo» compare nel testo dell'altra |
| `quiz-arte-05` | Chi ha affrescato la volta della Cappella Sistina? → Michelangelo | `tf-arte-16` | La volta della Cappella Sistina fu affrescata da Michelangelo. → VERO | la risposta «Michelangelo» compare nel testo dell'altra |
| `quiz-arte-05` | Chi ha affrescato la volta della Cappella Sistina? → Michelangelo | `tf-arte-architettura-20` | La cupola di San Pietro è opera di Michelangelo. → VERO | la risposta «Michelangelo» compare nel testo dell'altra |
| `quiz-arte-05` | Chi ha affrescato la volta della Cappella Sistina? → Michelangelo | `spiaggia-arte-facile-01` | Chi ha scolpito il David di Firenze? → Michelangelo | stessa risposta «Michelangelo» |
| `quiz-arte-05` | Chi ha affrescato la volta della Cappella Sistina? → Michelangelo | `spiaggia-arte-difficile-02` | Quale architetto ha progettato la cupola di San Pietro a Roma? → Michelangelo | stessa risposta «Michelangelo» |
| `quiz-arte-05` | Chi ha affrescato la volta della Cappella Sistina? → Michelangelo | `azzardo#187` | Qual è l'anno di nascita di Michelangelo Buonarroti? → 1475 | la risposta «Michelangelo» compare nel testo dell'altra |
| `quiz-arte-05` | Chi ha affrescato la volta della Cappella Sistina? → Michelangelo | `timeline#59` | Viene inaugurato il David di Michelangelo | la risposta «Michelangelo» compare nel testo dell'altra |
| `quiz-arte-05` | Chi ha affrescato la volta della Cappella Sistina? → Michelangelo | `timeline#60` | Michelangelo completa la volta della Cappella Sistina | la risposta «Michelangelo» compare nel testo dell'altra |
| `quiz-arte-06` | Chi ha dipinto Il bacio conservato a Vienna? → Gustav Klimt | `quiz-viaggi-40` | Qual è la capitale dell'Austria? → Vienna | la risposta «Vienna» compare nel testo dell'altra |
| `quiz-arte-07` | Chi ha scolpito la Pietà conservata in San Pietro? → Michelangelo | `tf-arte-01` | Il David di Michelangelo è conservato a Firenze. → VERO | la risposta «Michelangelo» compare nel testo dell'altra |
| `quiz-arte-07` | Chi ha scolpito la Pietà conservata in San Pietro? → Michelangelo | `tf-arte-08` | Il David di Michelangelo è conservato a Venezia. → FALSO | la risposta «Michelangelo» compare nel testo dell'altra |
| `quiz-arte-07` | Chi ha scolpito la Pietà conservata in San Pietro? → Michelangelo | `tf-arte-16` | La volta della Cappella Sistina fu affrescata da Michelangelo. → VERO | la risposta «Michelangelo» compare nel testo dell'altra |
| `quiz-arte-07` | Chi ha scolpito la Pietà conservata in San Pietro? → Michelangelo | `tf-arte-architettura-20` | La cupola di San Pietro è opera di Michelangelo. → VERO | la risposta «Michelangelo» compare nel testo dell'altra |
| `quiz-arte-07` | Chi ha scolpito la Pietà conservata in San Pietro? → Michelangelo | `spiaggia-arte-facile-01` | Chi ha scolpito il David di Firenze? → Michelangelo | gruppo comune «michelangelo» (gruppo) |
| `quiz-arte-07` | Chi ha scolpito la Pietà conservata in San Pietro? → Michelangelo | `spiaggia-arte-difficile-02` | Quale architetto ha progettato la cupola di San Pietro a Roma? → Michelangelo | gruppo comune «michelangelo» (gruppo) |
| `quiz-arte-07` | Chi ha scolpito la Pietà conservata in San Pietro? → Michelangelo | `azzardo#187` | Qual è l'anno di nascita di Michelangelo Buonarroti? → 1475 | la risposta «Michelangelo» compare nel testo dell'altra |
| `quiz-arte-07` | Chi ha scolpito la Pietà conservata in San Pietro? → Michelangelo | `timeline#59` | Viene inaugurato il David di Michelangelo | la risposta «Michelangelo» compare nel testo dell'altra |
| `quiz-arte-07` | Chi ha scolpito la Pietà conservata in San Pietro? → Michelangelo | `timeline#60` | Michelangelo completa la volta della Cappella Sistina | la risposta «Michelangelo» compare nel testo dell'altra |
| `quiz-arte-07` | Chi ha scolpito la Pietà conservata in San Pietro? → Michelangelo | `timeline#169` | Bernini completa il colonnato di San Pietro | entità comuni: pietro, san |
| `quiz-arte-08` | Chi ha progettato la cupola del Duomo di Firenze? → Filippo Brunelleschi | `quiz-arte-architettura-04` | Come si chiama la cupola di Brunelleschi a Firenze? → La cupola di Santa Maria del Fiore | entità comuni: brunelleschi, firenze |
| `quiz-arte-08` | Chi ha progettato la cupola del Duomo di Firenze? → Filippo Brunelleschi | `timeline#58` | Completa la cupola del Duomo di Firenze | entità comuni: duomo, firenze |
| `quiz-arte-09` | Chi ha dipinto Guernica? → Pablo Picasso | `quiz-arte-17` | Quale pittore spagnolo dipinse Guernica? → Pablo Picasso | stessa risposta «Pablo Picasso» |
| `quiz-arte-09` | Chi ha dipinto Guernica? → Pablo Picasso | `azzardo#192` | Qual è l'anno di nascita di Pablo Picasso? → 1881 | la risposta «Pablo Picasso» compare nel testo dell'altra |
| `quiz-arte-10` | Quale movimento artistico teorizzò Filippo Tommaso Marinetti? → Il futurismo | `quiz-lingua-21` | Quale movimento letterario italiano lanciò il primo manifesto nel 1909? → Il futurismo | stessa risposta «Il futurismo» |
| `quiz-arte-12` | In quale città si trova il Colosseo? → A Roma | `quiz-arte-21` | Quale artista realizzò la Fontana dei Quattro Fiumi a Roma? → Gian Lorenzo Bernini | la risposta «A Roma» compare nel testo dell'altra |
| `quiz-arte-12` | In quale città si trova il Colosseo? → A Roma | `quiz-arte-architettura-03` | Quale monumento romano era un anfiteatro per i gladiatori? → Il Colosseo | la risposta «Il Colosseo» compare nel testo dell'altra |
| `quiz-arte-12` | In quale città si trova il Colosseo? → A Roma | `tf-arte-architettura-18` | La cupola del Pantheon di Roma è chiusa da vetrate. → FALSO | la risposta «A Roma» compare nel testo dell'altra |
| `quiz-arte-12` | In quale città si trova il Colosseo? → A Roma | `quiz-curiosita-40` | In quale anno è entrata in servizio la prima linea della metropolitana di Roma? → 1955 | la risposta «A Roma» compare nel testo dell'altra |
| `quiz-arte-12` | In quale città si trova il Colosseo? → A Roma | `spiaggia-storia-mediofacile-01` | In che anno Roma divenne capitale d'Italia? → 1871 | la risposta «A Roma» compare nel testo dell'altra |
| `quiz-arte-12` | In quale città si trova il Colosseo? → A Roma | `spiaggia-storia-mediodifficile-01` | Chi fu il primo imperatore di Roma? → Augusto | la risposta «A Roma» compare nel testo dell'altra |
| `quiz-arte-12` | In quale città si trova il Colosseo? → A Roma | `spiaggia-sport-mediodifficile-01` | In quale anno si tennero le Olimpiadi di Roma? → 1960 | la risposta «A Roma» compare nel testo dell'altra |
| `quiz-arte-12` | In quale città si trova il Colosseo? → A Roma | `spiaggia-arte-difficile-02` | Quale architetto ha progettato la cupola di San Pietro a Roma? → Michelangelo | la risposta «A Roma» compare nel testo dell'altra |
| `quiz-arte-12` | In quale città si trova il Colosseo? → A Roma | `azzardo#75` | In che anno è stato firmato il Trattato di Roma? → 1957 | la risposta «A Roma» compare nel testo dell'altra |
| `quiz-arte-12` | In quale città si trova il Colosseo? → A Roma | `azzardo#90` | In che anno è avvenuto l'incendio di Roma di Nerone? → 64 | la risposta «A Roma» compare nel testo dell'altra |
| `quiz-arte-12` | In quale città si trova il Colosseo? → A Roma | `azzardo#247` | In che anno è avvenuto il Sacco di Roma? → 1527 | la risposta «A Roma» compare nel testo dell'altra |
| `quiz-arte-12` | In quale città si trova il Colosseo? → A Roma | `azzardo#260` | In che anno è avvenuta la Marcia su Roma? → 1922 | la risposta «A Roma» compare nel testo dell'altra |
| `quiz-arte-12` | In quale città si trova il Colosseo? → A Roma | `timeline#30` | Olimpiadi di Roma | la risposta «A Roma» compare nel testo dell'altra |
| `quiz-arte-12` | In quale città si trova il Colosseo? → A Roma | `timeline#116` | Presa di Roma | la risposta «A Roma» compare nel testo dell'altra |
| `quiz-arte-12` | In quale città si trova il Colosseo? → A Roma | `timeline#178` | Trattato di Roma, nasce la CEE | la risposta «A Roma» compare nel testo dell'altra |
| `quiz-arte-12` | In quale città si trova il Colosseo? → A Roma | `timeline#183` | Firmato lo Statuto di Roma | la risposta «A Roma» compare nel testo dell'altra |
| `quiz-arte-14` | Quale corrente artistica è legata a Monet e Renoir? → L'impressionismo | `spiaggia-arte-media-01` | Quale corrente artistica ha in Claude Monet il suo esponente più noto? → L'impressionismo | stessa risposta «L'impressionismo» |
| `quiz-arte-15` | Chi dipinse Il giardino delle delizie? → Hieronymus Bosch | `quiz-arte-26` | Chi ha dipinto Il carro del fieno? → Hieronymus Bosch | stessa risposta «Hieronymus Bosch» |
| `quiz-arte-16` | Quale museo parigino ospita la Gioconda? → Il Louvre | `tf-arte-03` | La Gioconda è esposta al museo del Louvre. → VERO | la risposta «Il Louvre» compare nel testo dell'altra |
| `quiz-arte-16` | Quale museo parigino ospita la Gioconda? → Il Louvre | `tf-arte-11` | La Gioconda è esposta al Louvre. → VERO | la risposta «Il Louvre» compare nel testo dell'altra |
| `quiz-arte-16` | Quale museo parigino ospita la Gioconda? → Il Louvre | `tf-geografia-viaggi-24` | Il museo del Louvre si trova a Londra. → FALSO | la risposta «Il Louvre» compare nel testo dell'altra |
| `quiz-arte-16` | Quale museo parigino ospita la Gioconda? → Il Louvre | `timeline#170` | Il Louvre diventa museo pubblico | la risposta «Il Louvre» compare nel testo dell'altra |
| `quiz-arte-17` | Quale pittore spagnolo dipinse Guernica? → Pablo Picasso | `azzardo#192` | Qual è l'anno di nascita di Pablo Picasso? → 1881 | la risposta «Pablo Picasso» compare nel testo dell'altra |
| `quiz-arte-18` | Quale stile architettonico caratterizza il Duomo di Milano? → Il gotico | `tf-arte-architettura-16` | Il Duomo di Milano è in stile gotico. → VERO | la risposta «Il gotico» compare nel testo dell'altra |
| `quiz-arte-20` | Quale architetto progettò la Sagrada Família? → Antoni Gaudí | `quiz-geografia-viaggi-06` | Quale città spagnola è celebre per la Sagrada Família? → Barcellona | entità comuni: fam, sagrada |
| `quiz-arte-20` | Quale architetto progettò la Sagrada Família? → Antoni Gaudí | `tf-arte-architettura-17` | La Sagrada Família è opera di Antoni Gaudí. → VERO | la risposta «Antoni Gaudí» compare nel testo dell'altra |
| `quiz-arte-21` | Quale artista realizzò la Fontana dei Quattro Fiumi a Roma? → Gian Lorenzo Bernini | `ah-easy-01` | Qual è la capitale d'Italia? → Roma | la risposta «Roma» compare nel testo dell'altra |
| `quiz-arte-21` | Quale artista realizzò la Fontana dei Quattro Fiumi a Roma? → Gian Lorenzo Bernini | `spiaggia-sport-mediofacile-01` | Ogni quanti anni si disputano i Giochi olimpici estivi? → Quattro | la risposta «Quattro» compare nel testo dell'altra |
| `quiz-arte-21` | Quale artista realizzò la Fontana dei Quattro Fiumi a Roma? → Gian Lorenzo Bernini | `spiaggia-politica-facile-01` | In quale città ha sede il Parlamento italiano? → Roma | la risposta «Roma» compare nel testo dell'altra |
| `quiz-arte-23` | Quale opera è conservata al Museo del Prado? → Las Meninas | `spiaggia-arte-mediodifficile-02` | Chi ha dipinto Las Meninas? → Diego Velázquez | la risposta «Las Meninas» compare nel testo dell'altra |
| `tf-arte-01` | Il David di Michelangelo è conservato a Firenze. → VERO | `tf-arte-08` | Il David di Michelangelo è conservato a Venezia. → FALSO | entità comuni: david, michelangelo |
| `tf-arte-01` | Il David di Michelangelo è conservato a Firenze. → VERO | `spiaggia-arte-facile-01` | Chi ha scolpito il David di Firenze? → Michelangelo | la risposta «Michelangelo» compare nel testo dell'altra |
| `tf-arte-01` | Il David di Michelangelo è conservato a Firenze. → VERO | `spiaggia-arte-difficile-02` | Quale architetto ha progettato la cupola di San Pietro a Roma? → Michelangelo | la risposta «Michelangelo» compare nel testo dell'altra |
| `tf-arte-01` | Il David di Michelangelo è conservato a Firenze. → VERO | `timeline#59` | Viene inaugurato il David di Michelangelo | entità comuni: david, michelangelo |
| `tf-arte-02` | Il Colosseo è un anfiteatro romano. → VERO | `quiz-arte-architettura-03` | Quale monumento romano era un anfiteatro per i gladiatori? → Il Colosseo | la risposta «Il Colosseo» compare nel testo dell'altra |
| `tf-arte-03` | La Gioconda è esposta al museo del Louvre. → VERO | `tf-arte-11` | La Gioconda è esposta al Louvre. → VERO | entità comuni: gioconda, louvre |
| `tf-arte-07` | La Cappella Sistina si trova in Vaticano. → VERO | `tf-arte-16` | La volta della Cappella Sistina fu affrescata da Michelangelo. → VERO | entità comuni: cappella, sistina |
| `tf-arte-07` | La Cappella Sistina si trova in Vaticano. → VERO | `timeline#60` | Michelangelo completa la volta della Cappella Sistina | entità comuni: cappella, sistina |
| `tf-arte-08` | Il David di Michelangelo è conservato a Venezia. → FALSO | `quiz-geografia-viaggi-03` | Quale città è famosa per i canali e le gondole? → Venezia | la risposta «Venezia» compare nel testo dell'altra |
| `tf-arte-08` | Il David di Michelangelo è conservato a Venezia. → FALSO | `spiaggia-arte-facile-01` | Chi ha scolpito il David di Firenze? → Michelangelo | la risposta «Michelangelo» compare nel testo dell'altra |
| `tf-arte-08` | Il David di Michelangelo è conservato a Venezia. → FALSO | `spiaggia-arte-difficile-02` | Quale architetto ha progettato la cupola di San Pietro a Roma? → Michelangelo | la risposta «Michelangelo» compare nel testo dell'altra |
| `tf-arte-08` | Il David di Michelangelo è conservato a Venezia. → FALSO | `timeline#59` | Viene inaugurato il David di Michelangelo | entità comuni: david, michelangelo |
| `tf-arte-10` | Il Colosseo è stato costruito nel Novecento. → FALSO | `quiz-arte-architettura-03` | Quale monumento romano era un anfiteatro per i gladiatori? → Il Colosseo | la risposta «Il Colosseo» compare nel testo dell'altra |
| `tf-arte-14` | Il surrealismo è nato nell'Ottocento. → FALSO | `quiz-politica-05` | Quale organizzazione militare ha sede a Bruxelles e comprende gli Stati Uniti? → La NATO | la risposta «La NATO» compare nel testo dell'altra |
| `tf-arte-16` | La volta della Cappella Sistina fu affrescata da Michelangelo. → VERO | `spiaggia-arte-facile-01` | Chi ha scolpito il David di Firenze? → Michelangelo | la risposta «Michelangelo» compare nel testo dell'altra |
| `tf-arte-16` | La volta della Cappella Sistina fu affrescata da Michelangelo. → VERO | `spiaggia-arte-difficile-02` | Quale architetto ha progettato la cupola di San Pietro a Roma? → Michelangelo | la risposta «Michelangelo» compare nel testo dell'altra |
| `tf-arte-16` | La volta della Cappella Sistina fu affrescata da Michelangelo. → VERO | `timeline#60` | Michelangelo completa la volta della Cappella Sistina | entità comuni: cappella, sistina |
| `tf-arte-17` | Il Taj Mahal è un mausoleo costruito in marmo bianco. → VERO | `quiz-geografia-viaggi-07` | Quale monumento di Agra è patrimonio UNESCO e mausoleo? → Il Taj Mahal | la risposta «Il Taj Mahal» compare nel testo dell'altra |
| `tf-arte-17` | Il Taj Mahal è un mausoleo costruito in marmo bianco. → VERO | `ah-easy-09` | Qual è il colore del latte? → Bianco | la risposta «Bianco» compare nel testo dell'altra |
| `tf-arte-18` | Il Bauhaus è nato in Francia. → FALSO | `quiz-politica-05` | Quale organizzazione militare ha sede a Bruxelles e comprende gli Stati Uniti? → La NATO | la risposta «La NATO» compare nel testo dell'altra |
| `tf-arte-18` | Il Bauhaus è nato in Francia. → FALSO | `quiz-curiosita-08` | Quale paese ha il maggior numero di fusi orari? → La Francia | la risposta «La Francia» compare nel testo dell'altra |
| `quiz-politica-01` | In quale anno è entrata in vigore la Costituzione italiana? → 1948 | `quiz-politica-24` | Quanti articoli ha la Costituzione italiana? → 139 | gruppo comune «costituzione-italiana» (gruppo) |
| `quiz-politica-01` | In quale anno è entrata in vigore la Costituzione italiana? → 1948 | `tf-politica-03` | La Costituzione italiana è entrata in vigore il 1 gennaio 1948. → VERO | gruppo comune «costituzione-italiana» (gruppo) |
| `quiz-politica-01` | In quale anno è entrata in vigore la Costituzione italiana? → 1948 | `azzardo#94` | Qual è l'anno di nascita di Samuel L. Jackson? → 1948 | stessa risposta «1948» |
| `quiz-politica-01` | In quale anno è entrata in vigore la Costituzione italiana? → 1948 | `azzardo#177` | In che anno è entrata in vigore la Costituzione italiana? → 1948 | gruppo comune «costituzione-italiana» (gruppo) |
| `quiz-politica-01` | In quale anno è entrata in vigore la Costituzione italiana? → 1948 | `azzardo#268` | In che anno è iniziato il blocco di Berlino? → 1948 | stessa risposta «1948» |
| `quiz-politica-01` | In quale anno è entrata in vigore la Costituzione italiana? → 1948 | `timeline#70` | Entrata in vigore della Costituzione italiana | gruppo comune «costituzione-italiana» (gruppo) |
| `quiz-politica-02` | Quale forma di governo ha oggi l'Italia? → La repubblica parlamentare | `quiz-politica-03` | Chi è il capo dello Stato in Italia? → Il Presidente della Repubblica | entità comuni: italia, repubblica |
| `quiz-politica-02` | Quale forma di governo ha oggi l'Italia? → La repubblica parlamentare | `quiz-politica-06` | Chi nomina il Presidente del Consiglio dei ministri in Italia? → Il Presidente della Repubblica | entità comuni: italia, repubblica |
| `quiz-politica-02` | Quale forma di governo ha oggi l'Italia? → La repubblica parlamentare | `quiz-politica-17` | Quale organo elegge il Presidente della Repubblica in Italia? → Il Parlamento in seduta comune | entità comuni: italia, repubblica |
| `quiz-politica-02` | Quale forma di governo ha oggi l'Italia? → La repubblica parlamentare | `tf-politica-11` | L'Italia è una repubblica parlamentare. → VERO | la risposta «La repubblica parlamentare» compare nel testo dell'altra |
| `quiz-politica-02` | Quale forma di governo ha oggi l'Italia? → La repubblica parlamentare | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-politica-02` | Quale forma di governo ha oggi l'Italia? → La repubblica parlamentare | `timeline#177` | Referendum per la Repubblica in Italia | entità comuni: italia, repubblica |
| `quiz-politica-03` | Chi è il capo dello Stato in Italia? → Il Presidente della Repubblica | `quiz-politica-06` | Chi nomina il Presidente del Consiglio dei ministri in Italia? → Il Presidente della Repubblica | stessa risposta «Il Presidente della Repubblica» |
| `quiz-politica-03` | Chi è il capo dello Stato in Italia? → Il Presidente della Repubblica | `quiz-politica-08` | Quanti anni dura il mandato del Presidente della Repubblica italiana? → Sette | la risposta «Il Presidente della Repubblica» compare nel testo dell'altra |
| `quiz-politica-03` | Chi è il capo dello Stato in Italia? → Il Presidente della Repubblica | `quiz-politica-17` | Quale organo elegge il Presidente della Repubblica in Italia? → Il Parlamento in seduta comune | la risposta «Il Presidente della Repubblica» compare nel testo dell'altra |
| `quiz-politica-03` | Chi è il capo dello Stato in Italia? → Il Presidente della Repubblica | `tf-politica-05` | Il Presidente della Repubblica italiana può sciogliere anticipatamente le Camere. → VERO | la risposta «Il Presidente della Repubblica» compare nel testo dell'altra |
| `quiz-politica-03` | Chi è il capo dello Stato in Italia? → Il Presidente della Repubblica | `tf-politica-08` | Il Presidente della Repubblica italiana resta in carica sette anni. → VERO | la risposta «Il Presidente della Repubblica» compare nel testo dell'altra |
| `quiz-politica-03` | Chi è il capo dello Stato in Italia? → Il Presidente della Repubblica | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-politica-03` | Chi è il capo dello Stato in Italia? → Il Presidente della Repubblica | `timeline#177` | Referendum per la Repubblica in Italia | entità comuni: italia, repubblica |
| `quiz-politica-04` | Quanti Stati fanno parte dell'Unione Europea? → 27 | `quiz-politica-07` | Quale trattato ha istituito l'Unione Europea nel 1992? → Il trattato di Maastricht | entità comuni: europea, unione |
| `quiz-politica-04` | Quanti Stati fanno parte dell'Unione Europea? → 27 | `tf-politica-02` | L'Italia è uno Stato membro dell'Unione Europea. → VERO | entità comuni: europea, unione |
| `quiz-politica-04` | Quanti Stati fanno parte dell'Unione Europea? → 27 | `tf-politica-10` | L'Unione Europea conta 27 Stati membri. → VERO | la risposta «27» compare nel testo dell'altra |
| `quiz-politica-04` | Quanti Stati fanno parte dell'Unione Europea? → 27 | `spiaggia-curiosita-mediodifficile-02` | Quante ossa compongono una mano umana? → 27 | stessa risposta «27» |
| `quiz-politica-04` | Quanti Stati fanno parte dell'Unione Europea? → 27 | `timeline#73` | Uscita del Regno Unito dall'Unione Europea | entità comuni: europea, unione |
| `quiz-politica-05` | Quale organizzazione militare ha sede a Bruxelles e comprende gli Stati Uniti? → La NATO | `tf-politica-19` | La NATO è stata fondata nel 1945. → FALSO | la risposta «La NATO» compare nel testo dell'altra |
| `quiz-politica-05` | Quale organizzazione militare ha sede a Bruxelles e comprende gli Stati Uniti? → La NATO | `tf-anime-09` | Pokémon è nato come videogioco prima che come anime. → VERO | la risposta «La NATO» compare nel testo dell'altra |
| `quiz-politica-05` | Quale organizzazione militare ha sede a Bruxelles e comprende gli Stati Uniti? → La NATO | `quiz-gaming-18` | Quale linguaggio di programmazione è nato nel 1995 per la JVM? → Java | la risposta «La NATO» compare nel testo dell'altra |
| `quiz-politica-05` | Quale organizzazione militare ha sede a Bruxelles e comprende gli Stati Uniti? → La NATO | `azzardo#64` | In che anno è nato il Regno d'Italia? → 1861 | la risposta «La NATO» compare nel testo dell'altra |
| `quiz-politica-05` | Quale organizzazione militare ha sede a Bruxelles e comprende gli Stati Uniti? → La NATO | `azzardo#168` | In che anno è nato il sindacato Solidarnosc? → 1980 | la risposta «La NATO» compare nel testo dell'altra |
| `quiz-politica-05` | Quale organizzazione militare ha sede a Bruxelles e comprende gli Stati Uniti? → La NATO | `azzardo#178` | In che anno è nata la NATO? → 1949 | la risposta «La NATO» compare nel testo dell'altra |
| `quiz-politica-05` | Quale organizzazione militare ha sede a Bruxelles e comprende gli Stati Uniti? → La NATO | `azzardo#179` | In che anno è nato il Patto di Varsavia? → 1955 | la risposta «La NATO» compare nel testo dell'altra |
| `quiz-politica-06` | Chi nomina il Presidente del Consiglio dei ministri in Italia? → Il Presidente della Repubblica | `quiz-politica-08` | Quanti anni dura il mandato del Presidente della Repubblica italiana? → Sette | la risposta «Il Presidente della Repubblica» compare nel testo dell'altra |
| `quiz-politica-06` | Chi nomina il Presidente del Consiglio dei ministri in Italia? → Il Presidente della Repubblica | `quiz-politica-17` | Quale organo elegge il Presidente della Repubblica in Italia? → Il Parlamento in seduta comune | la risposta «Il Presidente della Repubblica» compare nel testo dell'altra |
| `quiz-politica-06` | Chi nomina il Presidente del Consiglio dei ministri in Italia? → Il Presidente della Repubblica | `tf-politica-05` | Il Presidente della Repubblica italiana può sciogliere anticipatamente le Camere. → VERO | la risposta «Il Presidente della Repubblica» compare nel testo dell'altra |
| `quiz-politica-06` | Chi nomina il Presidente del Consiglio dei ministri in Italia? → Il Presidente della Repubblica | `tf-politica-08` | Il Presidente della Repubblica italiana resta in carica sette anni. → VERO | la risposta «Il Presidente della Repubblica» compare nel testo dell'altra |
| `quiz-politica-06` | Chi nomina il Presidente del Consiglio dei ministri in Italia? → Il Presidente della Repubblica | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-politica-06` | Chi nomina il Presidente del Consiglio dei ministri in Italia? → Il Presidente della Repubblica | `timeline#177` | Referendum per la Repubblica in Italia | entità comuni: italia, repubblica |
| `quiz-politica-07` | Quale trattato ha istituito l'Unione Europea nel 1992? → Il trattato di Maastricht | `tf-politica-02` | L'Italia è uno Stato membro dell'Unione Europea. → VERO | entità comuni: europea, unione |
| `quiz-politica-07` | Quale trattato ha istituito l'Unione Europea nel 1992? → Il trattato di Maastricht | `spiaggia-politica-mediodifficile-01` | Quale trattato del 1992 ha istituito l'Unione europea? → Il trattato di Maastricht | stessa risposta «Il trattato di Maastricht» |
| `quiz-politica-07` | Quale trattato ha istituito l'Unione Europea nel 1992? → Il trattato di Maastricht | `azzardo#48` | In che anno è uscita Creep di Radiohead? → 1992 | la risposta «1992» compare nel testo dell'altra |
| `quiz-politica-07` | Quale trattato ha istituito l'Unione Europea nel 1992? → Il trattato di Maastricht | `azzardo#120` | Qual è l'anno di nascita di Miley Cyrus? → 1992 | la risposta «1992» compare nel testo dell'altra |
| `quiz-politica-07` | Quale trattato ha istituito l'Unione Europea nel 1992? → Il trattato di Maastricht | `timeline#71` | Trattato di Maastricht | la risposta «Il trattato di Maastricht» compare nel testo dell'altra |
| `quiz-politica-07` | Quale trattato ha istituito l'Unione Europea nel 1992? → Il trattato di Maastricht | `timeline#73` | Uscita del Regno Unito dall'Unione Europea | entità comuni: europea, unione |
| `quiz-politica-08` | Quanti anni dura il mandato del Presidente della Repubblica italiana? → Sette | `quiz-politica-17` | Quale organo elegge il Presidente della Repubblica in Italia? → Il Parlamento in seduta comune | entità comuni: presidente, repubblica |
| `quiz-politica-08` | Quanti anni dura il mandato del Presidente della Repubblica italiana? → Sette | `tf-politica-05` | Il Presidente della Repubblica italiana può sciogliere anticipatamente le Camere. → VERO | entità comuni: presidente, repubblica |
| `quiz-politica-08` | Quanti anni dura il mandato del Presidente della Repubblica italiana? → Sette | `tf-politica-08` | Il Presidente della Repubblica italiana resta in carica sette anni. → VERO | la risposta «Sette» compare nel testo dell'altra |
| `quiz-politica-08` | Quanti anni dura il mandato del Presidente della Repubblica italiana? → Sette | `quiz-motori-04` | Quanti mondiali di Formula 1 ha vinto Michael Schumacher? → Sette | stessa risposta «Sette» |
| `quiz-politica-08` | Quanti anni dura il mandato del Presidente della Repubblica italiana? → Sette | `quiz-motori-05` | Quale pilota ha vinto sette titoli mondiali di Formula 1 con la Mercedes? → Lewis Hamilton | la risposta «Sette» compare nel testo dell'altra |
| `quiz-politica-08` | Quanti anni dura il mandato del Presidente della Repubblica italiana? → Sette | `tf-lingua-lingua-16` | L'italiano ha sette modi verbali. → VERO | la risposta «Sette» compare nel testo dell'altra |
| `quiz-politica-08` | Quanti anni dura il mandato del Presidente della Repubblica italiana? → Sette | `spiaggia-sport-difficile-02` | In quale edizione dei Giochi è debuttato il rugby a sette? → Rio 2016 | la risposta «Sette» compare nel testo dell'altra |
| `quiz-politica-08` | Quanti anni dura il mandato del Presidente della Repubblica italiana? → Sette | `spiaggia-politica-facile-02` | Quanti Paesi fanno parte del G7? → Sette | stessa risposta «Sette» |
| `quiz-politica-08` | Quanti anni dura il mandato del Presidente della Repubblica italiana? → Sette | `spiaggia-motori-mediofacile-02` | Chi ha vinto sette titoli mondiali di Formula 1 con la Ferrari? → Michael Schumacher | la risposta «Sette» compare nel testo dell'altra |
| `quiz-politica-08` | Quanti anni dura il mandato del Presidente della Repubblica italiana? → Sette | `spiaggia-curiosita-facile-01` | Quanti colori ha l'arcobaleno secondo la tradizione? → Sette | stessa risposta «Sette» |
| `quiz-politica-08` | Quanti anni dura il mandato del Presidente della Repubblica italiana? → Sette | `timeline#36` | Biancaneve e i sette nani, primo lungometraggio animato Disney | la risposta «Sette» compare nel testo dell'altra |
| `quiz-politica-09` | Quale organo dell'ONU ha cinque membri permanenti con diritto di veto? → Il Consiglio di sicurezza | `quiz-politica-18` | Quale organizzazione succedette alla Società delle Nazioni? → L'ONU | la risposta «L'ONU» compare nel testo dell'altra |
| `quiz-politica-09` | Quale organo dell'ONU ha cinque membri permanenti con diritto di veto? → Il Consiglio di sicurezza | `quiz-politica-19` | Quanti membri permanenti ha il Consiglio di sicurezza dell'ONU? → Cinque | la risposta «Il Consiglio di sicurezza» compare nel testo dell'altra |
| `quiz-politica-09` | Quale organo dell'ONU ha cinque membri permanenti con diritto di veto? → Il Consiglio di sicurezza | `tf-politica-06` | L'Italia è membro permanente del Consiglio di sicurezza dell'ONU. → FALSO | la risposta «Il Consiglio di sicurezza» compare nel testo dell'altra |
| `quiz-politica-09` | Quale organo dell'ONU ha cinque membri permanenti con diritto di veto? → Il Consiglio di sicurezza | `quiz-lingua-12` | Quante vocali ha l'alfabeto italiano? → Cinque | la risposta «Cinque» compare nel testo dell'altra |
| `quiz-politica-09` | Quale organo dell'ONU ha cinque membri permanenti con diritto di veto? → Il Consiglio di sicurezza | `quiz-curiosita-16` | Quante dita ha una mano umana? → Cinque | la risposta «Cinque» compare nel testo dell'altra |
| `quiz-politica-09` | Quale organo dell'ONU ha cinque membri permanenti con diritto di veto? → Il Consiglio di sicurezza | `spiaggia-sport-facile-02` | Quanti giocatori per squadra sono in campo nel basket? → Cinque | la risposta «Cinque» compare nel testo dell'altra |
| `quiz-politica-10` | Quanti giudici compongono la Corte costituzionale italiana? → Quindici | `quiz-politica-26` | Quale organo italiano può dichiarare illegittima una legge? → La Corte costituzionale | la risposta «La Corte costituzionale» compare nel testo dell'altra |
| `quiz-politica-10` | Quanti giudici compongono la Corte costituzionale italiana? → Quindici | `tf-politica-17` | La Corte costituzionale italiana è composta da quindici giudici. → VERO | la risposta «Quindici» compare nel testo dell'altra |
| `quiz-politica-12` | In quale città ha sede l'ONU? → A New York | `quiz-politica-18` | Quale organizzazione succedette alla Società delle Nazioni? → L'ONU | la risposta «L'ONU» compare nel testo dell'altra |
| `quiz-politica-12` | In quale città ha sede l'ONU? → A New York | `quiz-arte-architettura-08` | Quale grattacielo di New York fu il più alto del mondo negli anni Trenta? → L'Empire State Building | la risposta «A New York» compare nel testo dell'altra |
| `quiz-politica-12` | In quale città ha sede l'ONU? → A New York | `quiz-arte-architettura-11` | Quale architetto ha progettato il Museo Guggenheim di New York? → Frank Lloyd Wright | la risposta «A New York» compare nel testo dell'altra |
| `quiz-politica-12` | In quale città ha sede l'ONU? → A New York | `spiaggia-politica-mediofacile-01` | In quale città ha sede principale l'ONU? → New York | entità comuni: new, onu, york |
| `quiz-politica-12` | In quale città ha sede l'ONU? → A New York | `timeline#63` | Apre il Museum of Modern Art di New York | la risposta «A New York» compare nel testo dell'altra |
| `quiz-politica-12` | In quale città ha sede l'ONU? → A New York | `timeline#173` | Apre il Guggenheim Museum di New York | la risposta «A New York» compare nel testo dell'altra |
| `quiz-politica-13` | Come si chiama la camera alta del Parlamento italiano? → Il Senato | `tf-politica-07` | Il Parlamento italiano è composto dalla Camera dei Deputati e dal Senato. → VERO | la risposta «Il Senato» compare nel testo dell'altra |
| `quiz-politica-14` | Quale moneta è in uso in Italia? → L'euro | `tf-politica-15` | L'euro è in circolazione in Italia dal 2002. → VERO | la risposta «L'euro» compare nel testo dell'altra |
| `quiz-politica-14` | Quale moneta è in uso in Italia? → L'euro | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-politica-14` | Quale moneta è in uso in Italia? → L'euro | `spiaggia-politica-media-01` | In quale anno l'euro è entrato in circolazione come moneta contante? → 2002 | la risposta «L'euro» compare nel testo dell'altra |
| `quiz-politica-14` | Quale moneta è in uso in Italia? → L'euro | `spiaggia-politica-mediodifficile-02` | Quanti Paesi dell'UE usano l'euro? → 20 | la risposta «L'euro» compare nel testo dell'altra |
| `quiz-politica-14` | Quale moneta è in uso in Italia? → L'euro | `timeline#180` | L'euro entra in circolazione | la risposta «L'euro» compare nel testo dell'altra |
| `quiz-politica-16` | Quale istituzione europea approva il bilancio dell'Unione? → Il Parlamento europeo | `spiaggia-politica-difficile-02` | Quanti seggi ha il Parlamento europeo nella legislatura iniziata nel 2024? → 720 | la risposta «Il Parlamento europeo» compare nel testo dell'altra |
| `quiz-politica-17` | Quale organo elegge il Presidente della Repubblica in Italia? → Il Parlamento in seduta comune | `tf-politica-05` | Il Presidente della Repubblica italiana può sciogliere anticipatamente le Camere. → VERO | entità comuni: presidente, repubblica |
| `quiz-politica-17` | Quale organo elegge il Presidente della Repubblica in Italia? → Il Parlamento in seduta comune | `tf-politica-08` | Il Presidente della Repubblica italiana resta in carica sette anni. → VERO | entità comuni: presidente, repubblica |
| `quiz-politica-17` | Quale organo elegge il Presidente della Repubblica in Italia? → Il Parlamento in seduta comune | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-politica-17` | Quale organo elegge il Presidente della Repubblica in Italia? → Il Parlamento in seduta comune | `timeline#177` | Referendum per la Repubblica in Italia | entità comuni: italia, repubblica |
| `quiz-politica-18` | Quale organizzazione succedette alla Società delle Nazioni? → L'ONU | `quiz-politica-19` | Quanti membri permanenti ha il Consiglio di sicurezza dell'ONU? → Cinque | la risposta «L'ONU» compare nel testo dell'altra |
| `quiz-politica-18` | Quale organizzazione succedette alla Società delle Nazioni? → L'ONU | `quiz-politica-22` | Chi fu il primo Segretario generale dell'ONU? → Trygve Lie | la risposta «L'ONU» compare nel testo dell'altra |
| `quiz-politica-18` | Quale organizzazione succedette alla Società delle Nazioni? → L'ONU | `tf-politica-06` | L'Italia è membro permanente del Consiglio di sicurezza dell'ONU. → FALSO | la risposta «L'ONU» compare nel testo dell'altra |
| `quiz-politica-18` | Quale organizzazione succedette alla Società delle Nazioni? → L'ONU | `tf-politica-09` | La sede principale dell'ONU è a Ginevra. → FALSO | la risposta «L'ONU» compare nel testo dell'altra |
| `quiz-politica-18` | Quale organizzazione succedette alla Società delle Nazioni? → L'ONU | `spiaggia-politica-mediofacile-01` | In quale città ha sede principale l'ONU? → New York | la risposta «L'ONU» compare nel testo dell'altra |
| `quiz-politica-18` | Quale organizzazione succedette alla Società delle Nazioni? → L'ONU | `azzardo#77` | In che anno è nata l'ONU? → 1945 | la risposta «L'ONU» compare nel testo dell'altra |
| `quiz-politica-19` | Quanti membri permanenti ha il Consiglio di sicurezza dell'ONU? → Cinque | `tf-politica-06` | L'Italia è membro permanente del Consiglio di sicurezza dell'ONU. → FALSO | entità comuni: consiglio, onu |
| `quiz-politica-19` | Quanti membri permanenti ha il Consiglio di sicurezza dell'ONU? → Cinque | `tf-motori-18` | Michael Schumacher ha vinto cinque titoli mondiali di Formula 1. → FALSO | la risposta «Cinque» compare nel testo dell'altra |
| `quiz-politica-19` | Quanti membri permanenti ha il Consiglio di sicurezza dell'ONU? → Cinque | `quiz-lingua-12` | Quante vocali ha l'alfabeto italiano? → Cinque | stessa risposta «Cinque» |
| `quiz-politica-19` | Quanti membri permanenti ha il Consiglio di sicurezza dell'ONU? → Cinque | `quiz-curiosita-16` | Quante dita ha una mano umana? → Cinque | stessa risposta «Cinque» |
| `quiz-politica-19` | Quanti membri permanenti ha il Consiglio di sicurezza dell'ONU? → Cinque | `spiaggia-sport-facile-02` | Quanti giocatori per squadra sono in campo nel basket? → Cinque | stessa risposta «Cinque» |
| `quiz-politica-20` | Quale trattato del 1951 istituì la Comunità europea del carbone e dell'acciaio? → Il trattato di Parigi | `azzardo#30` | Qual è l'anno di nascita di Robin Williams? → 1951 | la risposta «1951» compare nel testo dell'altra |
| `quiz-politica-20` | Quale trattato del 1951 istituì la Comunità europea del carbone e dell'acciaio? → Il trattato di Parigi | `azzardo#255` | In che anno è stato firmato il Trattato di Parigi che chiuse la Rivoluzione americana? → 1783 | la risposta «Il trattato di Parigi» compare nel testo dell'altra |
| `quiz-politica-21` | In quale anno è caduto il regime di Ceaușescu in Romania? → 1989 | `azzardo#34` | In che anno è uscita Like a Prayer di Madonna? → 1989 | stessa risposta «1989» |
| `quiz-politica-21` | In quale anno è caduto il regime di Ceaușescu in Romania? → 1989 | `azzardo#61` | In che anno è caduto il Muro di Berlino? → 1989 | stessa risposta «1989» |
| `quiz-politica-21` | In quale anno è caduto il regime di Ceaușescu in Romania? → 1989 | `azzardo#103` | Qual è l'anno di nascita di Daniel Radcliffe? → 1989 | stessa risposta «1989» |
| `quiz-politica-21` | In quale anno è caduto il regime di Ceaușescu in Romania? → 1989 | `azzardo#107` | Qual è l'anno di nascita di Taylor Swift? → 1989 | stessa risposta «1989» |
| `quiz-politica-21` | In quale anno è caduto il regime di Ceaușescu in Romania? → 1989 | `azzardo#235` | In che anno è uscita Personal Jesus di Depeche Mode? → 1989 | stessa risposta «1989» |
| `quiz-politica-23` | Quale Paese ha lasciato l'Unione europea nel 2020? → Il Regno Unito | `tf-politica-04` | Il Regno Unito è una monarchia costituzionale. → VERO | la risposta «Il Regno Unito» compare nel testo dell'altra |
| `quiz-politica-23` | Quale Paese ha lasciato l'Unione europea nel 2020? → Il Regno Unito | `azzardo#174` | In che anno l'OMS ha dichiarato la pandemia di COVID-19? → 2020 | la risposta «2020» compare nel testo dell'altra |
| `quiz-politica-23` | Quale Paese ha lasciato l'Unione europea nel 2020? → Il Regno Unito | `azzardo#300` | Quanti paesi confinano con Regno Unito? → 1 | la risposta «Il Regno Unito» compare nel testo dell'altra |
| `quiz-politica-23` | Quale Paese ha lasciato l'Unione europea nel 2020? → Il Regno Unito | `timeline#73` | Uscita del Regno Unito dall'Unione Europea | la risposta «Il Regno Unito» compare nel testo dell'altra |
| `quiz-politica-24` | Quanti articoli ha la Costituzione italiana? → 139 | `tf-politica-03` | La Costituzione italiana è entrata in vigore il 1 gennaio 1948. → VERO | gruppo comune «costituzione-italiana» (gruppo) |
| `quiz-politica-24` | Quanti articoli ha la Costituzione italiana? → 139 | `azzardo#177` | In che anno è entrata in vigore la Costituzione italiana? → 1948 | gruppo comune «costituzione-italiana» (gruppo) |
| `quiz-politica-24` | Quanti articoli ha la Costituzione italiana? → 139 | `timeline#70` | Entrata in vigore della Costituzione italiana | gruppo comune «costituzione-italiana» (gruppo) |
| `quiz-politica-25` | Quale accordo del 1984 pose le basi del ritorno di Hong Kong alla Cina? → La dichiarazione congiunta sino-britannica | `quiz-anime-18` | In quale anno uscì il primo capitolo di Dragon Ball? → 1984 | la risposta «1984» compare nel testo dell'altra |
| `quiz-politica-25` | Quale accordo del 1984 pose le basi del ritorno di Hong Kong alla Cina? → La dichiarazione congiunta sino-britannica | `spiaggia-lingua-media-02` | Quale romanzo di Orwell racconta il regime del Grande Fratello? → 1984 | la risposta «1984» compare nel testo dell'altra |
| `quiz-politica-25` | Quale accordo del 1984 pose le basi del ritorno di Hong Kong alla Cina? → La dichiarazione congiunta sino-britannica | `azzardo#50` | In che anno è uscita Purple Rain di Prince? → 1984 | la risposta «1984» compare nel testo dell'altra |
| `quiz-politica-25` | Quale accordo del 1984 pose le basi del ritorno di Hong Kong alla Cina? → La dichiarazione congiunta sino-britannica | `azzardo#51` | In che anno è uscita Like a Virgin di Madonna? → 1984 | la risposta «1984» compare nel testo dell'altra |
| `quiz-politica-25` | Quale accordo del 1984 pose le basi del ritorno di Hong Kong alla Cina? → La dichiarazione congiunta sino-britannica | `azzardo#52` | In che anno è uscita Material Girl di Madonna? → 1984 | la risposta «1984» compare nel testo dell'altra |
| `quiz-politica-25` | Quale accordo del 1984 pose le basi del ritorno di Hong Kong alla Cina? → La dichiarazione congiunta sino-britannica | `azzardo#222` | In che anno è uscita Dancing in the Dark di Bruce Springsteen? → 1984 | la risposta «1984» compare nel testo dell'altra |
| `quiz-politica-25` | Quale accordo del 1984 pose le basi del ritorno di Hong Kong alla Cina? → La dichiarazione congiunta sino-britannica | `azzardo#230` | In che anno è uscita When Doves Cry di Prince? → 1984 | la risposta «1984» compare nel testo dell'altra |
| `quiz-politica-26` | Quale organo italiano può dichiarare illegittima una legge? → La Corte costituzionale | `tf-politica-17` | La Corte costituzionale italiana è composta da quindici giudici. → VERO | la risposta «La Corte costituzionale» compare nel testo dell'altra |
| `tf-politica-01` | In Italia il voto è obbligatorio per legge. → FALSO | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `tf-politica-02` | L'Italia è uno Stato membro dell'Unione Europea. → VERO | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `tf-politica-02` | L'Italia è uno Stato membro dell'Unione Europea. → VERO | `timeline#73` | Uscita del Regno Unito dall'Unione Europea | entità comuni: europea, unione |
| `tf-politica-03` | La Costituzione italiana è entrata in vigore il 1 gennaio 1948. → VERO | `azzardo#94` | Qual è l'anno di nascita di Samuel L. Jackson? → 1948 | la risposta «1948» compare nel testo dell'altra |
| `tf-politica-03` | La Costituzione italiana è entrata in vigore il 1 gennaio 1948. → VERO | `azzardo#177` | In che anno è entrata in vigore la Costituzione italiana? → 1948 | gruppo comune «costituzione-italiana» (gruppo) |
| `tf-politica-03` | La Costituzione italiana è entrata in vigore il 1 gennaio 1948. → VERO | `azzardo#268` | In che anno è iniziato il blocco di Berlino? → 1948 | la risposta «1948» compare nel testo dell'altra |
| `tf-politica-03` | La Costituzione italiana è entrata in vigore il 1 gennaio 1948. → VERO | `timeline#70` | Entrata in vigore della Costituzione italiana | gruppo comune «costituzione-italiana» (gruppo) |
| `tf-politica-04` | Il Regno Unito è una monarchia costituzionale. → VERO | `azzardo#300` | Quanti paesi confinano con Regno Unito? → 1 | entità comuni: regno, unito |
| `tf-politica-04` | Il Regno Unito è una monarchia costituzionale. → VERO | `timeline#73` | Uscita del Regno Unito dall'Unione Europea | entità comuni: regno, unito |
| `tf-politica-05` | Il Presidente della Repubblica italiana può sciogliere anticipatamente le Camere. → VERO | `tf-politica-08` | Il Presidente della Repubblica italiana resta in carica sette anni. → VERO | entità comuni: presidente, repubblica |
| `tf-politica-06` | L'Italia è membro permanente del Consiglio di sicurezza dell'ONU. → FALSO | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `tf-politica-08` | Il Presidente della Repubblica italiana resta in carica sette anni. → VERO | `quiz-motori-04` | Quanti mondiali di Formula 1 ha vinto Michael Schumacher? → Sette | la risposta «Sette» compare nel testo dell'altra |
| `tf-politica-08` | Il Presidente della Repubblica italiana resta in carica sette anni. → VERO | `spiaggia-politica-facile-02` | Quanti Paesi fanno parte del G7? → Sette | la risposta «Sette» compare nel testo dell'altra |
| `tf-politica-08` | Il Presidente della Repubblica italiana resta in carica sette anni. → VERO | `spiaggia-curiosita-facile-01` | Quanti colori ha l'arcobaleno secondo la tradizione? → Sette | la risposta «Sette» compare nel testo dell'altra |
| `tf-politica-10` | L'Unione Europea conta 27 Stati membri. → VERO | `spiaggia-curiosita-mediodifficile-02` | Quante ossa compongono una mano umana? → 27 | la risposta «27» compare nel testo dell'altra |
| `tf-politica-11` | L'Italia è una repubblica parlamentare. → VERO | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `tf-politica-14` | In Italia il suffragio universale vale per entrambi i sessi dal 1946. → VERO | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `tf-politica-14` | In Italia il suffragio universale vale per entrambi i sessi dal 1946. → VERO | `azzardo#8` | Qual è l'anno di nascita di Freddie Mercury? → 1946 | la risposta «1946» compare nel testo dell'altra |
| `tf-politica-14` | In Italia il suffragio universale vale per entrambi i sessi dal 1946. → VERO | `azzardo#23` | Qual è l'anno di nascita di Steven Spielberg? → 1946 | la risposta «1946» compare nel testo dell'altra |
| `tf-politica-14` | In Italia il suffragio universale vale per entrambi i sessi dal 1946. → VERO | `azzardo#76` | In che anno è nata la Repubblica Italiana? → 1946 | la risposta «1946» compare nel testo dell'altra |
| `tf-politica-15` | L'euro è in circolazione in Italia dal 2002. → VERO | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «In Italia» compare nel testo dell'altra |
| `tf-politica-15` | L'euro è in circolazione in Italia dal 2002. → VERO | `spiaggia-politica-media-01` | In quale anno l'euro è entrato in circolazione come moneta contante? → 2002 | la risposta «2002» compare nel testo dell'altra |
| `tf-politica-15` | L'euro è in circolazione in Italia dal 2002. → VERO | `azzardo#129` | In che anno è uscita Lose Yourself di Eminem? → 2002 | la risposta «2002» compare nel testo dell'altra |
| `tf-politica-18` | Il trattato di Lisbona è entrato in vigore nel 2009. → VERO | `spiaggia-politica-difficile-01` | In quale anno è entrato in vigore il trattato di Lisbona? → 2009 | la risposta «2009» compare nel testo dell'altra |
| `tf-politica-18` | Il trattato di Lisbona è entrato in vigore nel 2009. → VERO | `azzardo#137` | In che anno è uscita Bad Romance di Lady Gaga? → 2009 | la risposta «2009» compare nel testo dell'altra |
| `tf-politica-19` | La NATO è stata fondata nel 1945. → FALSO | `azzardo#63` | In che anno è finita la Seconda guerra mondiale? → 1945 | la risposta «1945» compare nel testo dell'altra |
| `tf-politica-19` | La NATO è stata fondata nel 1945. → FALSO | `azzardo#69` | In che anno è stata sganciata la bomba su Hiroshima? → 1945 | la risposta «1945» compare nel testo dell'altra |
| `tf-politica-19` | La NATO è stata fondata nel 1945. → FALSO | `azzardo#77` | In che anno è nata l'ONU? → 1945 | la risposta «1945» compare nel testo dell'altra |
| `tf-politica-19` | La NATO è stata fondata nel 1945. → FALSO | `azzardo#265` | In che anno si è tenuta la Conferenza di Yalta? → 1945 | la risposta «1945» compare nel testo dell'altra |
| `tf-politica-19` | La NATO è stata fondata nel 1945. → FALSO | `azzardo#266` | In che anno è iniziato il processo di Norimberga? → 1945 | la risposta «1945» compare nel testo dell'altra |
| `quiz-motori-01` | Quale casa automobilistica produce la Golf? → Volkswagen | `quiz-motori-21` | Quale sigla indica i motori turbo a iniezione diretta del gruppo Volkswagen? → TSI | la risposta «Volkswagen» compare nel testo dell'altra |
| `quiz-motori-01` | Quale casa automobilistica produce la Golf? → Volkswagen | `spiaggia-sport-facile-01` | In quale sport si gioca su 18 buche? → Il golf | la risposta «Il golf» compare nel testo dell'altra |
| `quiz-motori-01` | Quale casa automobilistica produce la Golf? → Volkswagen | `timeline#78` | Debutta la Volkswagen Golf | la risposta «Volkswagen» compare nel testo dell'altra |
| `quiz-motori-02` | Quale marchio ha come simbolo il cavallino rampante? → La Ferrari | `quiz-motori-06` | Quale scuderia ha vinto più titoli costruttori nella storia della Formula 1? → La Ferrari | stessa risposta «La Ferrari» |
| `quiz-motori-02` | Quale marchio ha come simbolo il cavallino rampante? → La Ferrari | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «La Ferrari» compare nel testo dell'altra |
| `quiz-motori-02` | Quale marchio ha come simbolo il cavallino rampante? → La Ferrari | `tf-motori-08` | La Ferrari ha la sede a Milano. → FALSO | la risposta «La Ferrari» compare nel testo dell'altra |
| `quiz-motori-02` | Quale marchio ha come simbolo il cavallino rampante? → La Ferrari | `tf-motori-11` | La Ferrari è una casa automobilistica italiana. → VERO | la risposta «La Ferrari» compare nel testo dell'altra |
| `quiz-motori-02` | Quale marchio ha come simbolo il cavallino rampante? → La Ferrari | `spiaggia-motori-mediofacile-02` | Chi ha vinto sette titoli mondiali di Formula 1 con la Ferrari? → Michael Schumacher | la risposta «La Ferrari» compare nel testo dell'altra |
| `quiz-motori-02` | Quale marchio ha come simbolo il cavallino rampante? → La Ferrari | `timeline#188` | Debutta la Ferrari F40 | la risposta «La Ferrari» compare nel testo dell'altra |
| `quiz-motori-02` | Quale marchio ha come simbolo il cavallino rampante? → La Ferrari | `timeline#191` | Enzo Ferrari fonda la Ferrari | la risposta «La Ferrari» compare nel testo dell'altra |
| `quiz-motori-03` | Come si chiama la gara di durata più famosa, corsa in Francia? → La 24 Ore di Le Mans | `tf-motori-14` | La 24 Ore di Le Mans si corre in Francia. → VERO | la risposta «La 24 Ore di Le Mans» compare nel testo dell'altra |
| `quiz-motori-03` | Come si chiama la gara di durata più famosa, corsa in Francia? → La 24 Ore di Le Mans | `quiz-curiosita-08` | Quale paese ha il maggior numero di fusi orari? → La Francia | la risposta «La Francia» compare nel testo dell'altra |
| `quiz-motori-03` | Come si chiama la gara di durata più famosa, corsa in Francia? → La 24 Ore di Le Mans | `spiaggia-motori-media-01` | Quale gara di durata si corre a Le Mans? → La 24 Ore | entità comuni: mans, ore |
| `quiz-motori-03` | Come si chiama la gara di durata più famosa, corsa in Francia? → La 24 Ore di Le Mans | `timeline#76` | Prima 24 Ore di Le Mans | la risposta «La 24 Ore di Le Mans» compare nel testo dell'altra |
| `quiz-motori-04` | Quanti mondiali di Formula 1 ha vinto Michael Schumacher? → Sette | `quiz-motori-05` | Quale pilota ha vinto sette titoli mondiali di Formula 1 con la Mercedes? → Lewis Hamilton | la risposta «Sette» compare nel testo dell'altra |
| `quiz-motori-04` | Quanti mondiali di Formula 1 ha vinto Michael Schumacher? → Sette | `quiz-motori-07` | Quale pilota è soprannominato il Kaiser? → Michael Schumacher | gruppo comune «michael-schumacher» (gruppo) |
| `quiz-motori-04` | Quanti mondiali di Formula 1 ha vinto Michael Schumacher? → Sette | `tf-motori-18` | Michael Schumacher ha vinto cinque titoli mondiali di Formula 1. → FALSO | gruppo comune «michael-schumacher» (gruppo) |
| `quiz-motori-04` | Quanti mondiali di Formula 1 ha vinto Michael Schumacher? → Sette | `tf-lingua-lingua-16` | L'italiano ha sette modi verbali. → VERO | la risposta «Sette» compare nel testo dell'altra |
| `quiz-motori-04` | Quanti mondiali di Formula 1 ha vinto Michael Schumacher? → Sette | `spiaggia-sport-difficile-02` | In quale edizione dei Giochi è debuttato il rugby a sette? → Rio 2016 | la risposta «Sette» compare nel testo dell'altra |
| `quiz-motori-04` | Quanti mondiali di Formula 1 ha vinto Michael Schumacher? → Sette | `spiaggia-politica-facile-02` | Quanti Paesi fanno parte del G7? → Sette | stessa risposta «Sette» |
| `quiz-motori-04` | Quanti mondiali di Formula 1 ha vinto Michael Schumacher? → Sette | `spiaggia-motori-mediofacile-02` | Chi ha vinto sette titoli mondiali di Formula 1 con la Ferrari? → Michael Schumacher | gruppo comune «michael-schumacher» (gruppo) |
| `quiz-motori-04` | Quanti mondiali di Formula 1 ha vinto Michael Schumacher? → Sette | `spiaggia-curiosita-facile-01` | Quanti colori ha l'arcobaleno secondo la tradizione? → Sette | stessa risposta «Sette» |
| `quiz-motori-04` | Quanti mondiali di Formula 1 ha vinto Michael Schumacher? → Sette | `timeline#36` | Biancaneve e i sette nani, primo lungometraggio animato Disney | la risposta «Sette» compare nel testo dell'altra |
| `quiz-motori-05` | Quale pilota ha vinto sette titoli mondiali di Formula 1 con la Mercedes? → Lewis Hamilton | `spiaggia-politica-facile-02` | Quanti Paesi fanno parte del G7? → Sette | la risposta «Sette» compare nel testo dell'altra |
| `quiz-motori-05` | Quale pilota ha vinto sette titoli mondiali di Formula 1 con la Mercedes? → Lewis Hamilton | `spiaggia-motori-mediofacile-02` | Chi ha vinto sette titoli mondiali di Formula 1 con la Ferrari? → Michael Schumacher | testo simile (Jaccard 0.63) |
| `quiz-motori-05` | Quale pilota ha vinto sette titoli mondiali di Formula 1 con la Mercedes? → Lewis Hamilton | `spiaggia-curiosita-facile-01` | Quanti colori ha l'arcobaleno secondo la tradizione? → Sette | la risposta «Sette» compare nel testo dell'altra |
| `quiz-motori-06` | Quale scuderia ha vinto più titoli costruttori nella storia della Formula 1? → La Ferrari | `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | la risposta «La Ferrari» compare nel testo dell'altra |
| `quiz-motori-06` | Quale scuderia ha vinto più titoli costruttori nella storia della Formula 1? → La Ferrari | `tf-motori-08` | La Ferrari ha la sede a Milano. → FALSO | la risposta «La Ferrari» compare nel testo dell'altra |
| `quiz-motori-06` | Quale scuderia ha vinto più titoli costruttori nella storia della Formula 1? → La Ferrari | `tf-motori-11` | La Ferrari è una casa automobilistica italiana. → VERO | la risposta «La Ferrari» compare nel testo dell'altra |
| `quiz-motori-06` | Quale scuderia ha vinto più titoli costruttori nella storia della Formula 1? → La Ferrari | `spiaggia-motori-mediofacile-02` | Chi ha vinto sette titoli mondiali di Formula 1 con la Ferrari? → Michael Schumacher | la risposta «La Ferrari» compare nel testo dell'altra |
| `quiz-motori-06` | Quale scuderia ha vinto più titoli costruttori nella storia della Formula 1? → La Ferrari | `timeline#188` | Debutta la Ferrari F40 | la risposta «La Ferrari» compare nel testo dell'altra |
| `quiz-motori-06` | Quale scuderia ha vinto più titoli costruttori nella storia della Formula 1? → La Ferrari | `timeline#191` | Enzo Ferrari fonda la Ferrari | la risposta «La Ferrari» compare nel testo dell'altra |
| `quiz-motori-07` | Quale pilota è soprannominato il Kaiser? → Michael Schumacher | `tf-motori-18` | Michael Schumacher ha vinto cinque titoli mondiali di Formula 1. → FALSO | gruppo comune «michael-schumacher» (gruppo) |
| `quiz-motori-07` | Quale pilota è soprannominato il Kaiser? → Michael Schumacher | `spiaggia-motori-mediofacile-02` | Chi ha vinto sette titoli mondiali di Formula 1 con la Ferrari? → Michael Schumacher | gruppo comune «michael-schumacher» (gruppo) |
| `quiz-motori-08` | Quanti cilindri ha tradizionalmente il motore boxer della Porsche 911? → Sei | `quiz-motori-15` | Quale casa produce la 911? → La Porsche | la risposta «La Porsche» compare nel testo dell'altra |
| `quiz-motori-08` | Quanti cilindri ha tradizionalmente il motore boxer della Porsche 911? → Sei | `quiz-tv-spettacolo-05` | Chi ha scritto la commedia Sei personaggi in cerca d'autore? → Luigi Pirandello | la risposta «Sei» compare nel testo dell'altra |
| `quiz-motori-08` | Quanti cilindri ha tradizionalmente il motore boxer della Porsche 911? → Sei | `spiaggia-curiosita-mediofacile-01` | Quante corde ha una chitarra classica? → Sei | stessa risposta «Sei» |
| `quiz-motori-08` | Quanti cilindri ha tradizionalmente il motore boxer della Porsche 911? → Sei | `azzardo#163` | In che anno è avvenuta la Guerra dei Sei Giorni? → 1967 | la risposta «Sei» compare nel testo dell'altra |
| `quiz-motori-09` | Chi ha vinto il primo campionato mondiale di Formula 1 nel 1950? → Nino Farina | `quiz-motori-19` | In quale anno si è corso il primo Campionato del mondo di Formula 1? → 1950 | gruppo comune «primo-mondiale-f1-1950» (gruppo) |
| `quiz-motori-09` | Chi ha vinto il primo campionato mondiale di Formula 1 nel 1950? → Nino Farina | `azzardo#270` | In che anno è iniziata la guerra di Corea? → 1950 | la risposta «1950» compare nel testo dell'altra |
| `quiz-motori-09` | Chi ha vinto il primo campionato mondiale di Formula 1 nel 1950? → Nino Farina | `timeline#77` | Primo campionato mondiale di Formula 1 | gruppo comune «primo-mondiale-f1-1950» (gruppo) |
| `quiz-motori-10` | Quale pilota ha vinto il mondiale di Formula 1 del 2021 all'ultima gara? → Max Verstappen | `spiaggia-motori-mediodifficile-02` | Chi ha vinto il titolo mondiale di Formula 1 nel 2021? → Max Verstappen | gruppo comune «f1-2021» (gruppo) |
| `quiz-motori-10` | Quale pilota ha vinto il mondiale di Formula 1 del 2021 all'ultima gara? → Max Verstappen | `azzardo#149` | In che anno è uscita Drivers License di Olivia Rodrigo? → 2021 | la risposta «2021» compare nel testo dell'altra |
| `quiz-motori-10` | Quale pilota ha vinto il mondiale di Formula 1 del 2021 all'ultima gara? → Max Verstappen | `timeline#81` | Max Verstappen vince il mondiale di Formula 1 | gruppo comune «f1-2021» (gruppo) |
| `quiz-motori-11` | Quale marchio automobilistico ha sede a Stoccarda? → Mercedes-Benz | `tf-motori-03` | Il marchio Mercedes-Benz ha come simbolo una stella a tre punte. → VERO | la risposta «Mercedes-Benz» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `tf-motori-19` | Il Gran Premio d'Italia si disputa all'autodromo di Monza. → VERO | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `quiz-cibo-13` | Da quale cereale si ricava la farina per il pane più diffuso in Italia? → Il grano | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `tf-cibo-01` | La pizza margherita prende il nome da una regina d'Italia. → VERO | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `tf-anime-13` | Naruto è ambientato in Italia. → FALSO | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `quiz-lingua-letteratura-03` | Quale poeta ha scritto la canzone Italia mia? → Francesco Petrarca | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `tf-geografia-viaggi-16` | Il Colosseo è una delle mete turistiche più visitate d'Italia. → VERO | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `ah-easy-01` | Qual è la capitale d'Italia? → Roma | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `spiaggia-storia-mediofacile-01` | In che anno Roma divenne capitale d'Italia? → 1871 | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `spiaggia-tv-mediodifficile-02` | In quale anno è iniziata in Italia la prima edizione del Grande Fratello? → 2000 | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `spiaggia-cibo-media-02` | Da quale cereale si ricava la farina per il pane più comune in Italia? → Dal grano tenero | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `azzardo#64` | In che anno è nato il Regno d'Italia? → 1861 | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `azzardo#261` | In che anno sono state approvate le leggi razziali in Italia? → 1938 | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `azzardo#271` | Quanti paesi confinano con Italia? → 6 | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `azzardo#331` | Quanti milioni di abitanti ha Italia? → 59 | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `timeline#33` | L'Italia vince il Campionato europeo di calcio | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `timeline#47` | Nasce Sky Italia | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `timeline#138` | Italia-Germania 4-3 ai Mondiali del Messico | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `timeline#140` | L'Italia vince i Mondiali di calcio in Spagna | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `timeline#141` | L'Italia ospita i Mondiali di calcio | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `timeline#142` | L'Italia vince i Mondiali di calcio in Germania | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `timeline#155` | Debutta Chi vuol essere miliardario? in Italia | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `timeline#176` | Proclamazione del Regno d'Italia | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-12` | In quale Paese è nata la Ferrari? → In Italia | `timeline#177` | Referendum per la Repubblica in Italia | la risposta «In Italia» compare nel testo dell'altra |
| `quiz-motori-13` | In quale paese si trova il circuito di Spa-Francorchamps? → Il Belgio | `azzardo#278` | Quanti paesi confinano con Belgio? → 4 | la risposta «Il Belgio» compare nel testo dell'altra |
| `quiz-motori-13` | In quale paese si trova il circuito di Spa-Francorchamps? → Il Belgio | `azzardo#344` | Quanti milioni di abitanti ha Belgio? → 12 | la risposta «Il Belgio» compare nel testo dell'altra |
| `quiz-motori-14` | Quale circuito ospita il Gran Premio di Gran Bretagna di Formula 1? → Silverstone | `tf-motori-07` | Il Gran Premio di Monaco si corre su un circuito cittadino. → VERO | entità comuni: gran, premio |
| `quiz-motori-14` | Quale circuito ospita il Gran Premio di Gran Bretagna di Formula 1? → Silverstone | `tf-motori-19` | Il Gran Premio d'Italia si disputa all'autodromo di Monza. → VERO | entità comuni: gran, premio |
| `quiz-motori-15` | Quale casa produce la 911? → La Porsche | `tf-motori-10` | La Porsche è una casa automobilistica francese. → FALSO | la risposta «La Porsche» compare nel testo dell'altra |
| `quiz-motori-15` | Quale casa produce la 911? → La Porsche | `tf-motori-15` | La Porsche è una casa automobilistica tedesca. → VERO | la risposta «La Porsche» compare nel testo dell'altra |
| `quiz-motori-16` | Quanti cilindri ha un motore V8? → Otto | `quiz-gaming-21` | Quanti bit compongono un byte? → Otto | stessa risposta «Otto» |
| `quiz-motori-16` | Quanti cilindri ha un motore V8? → Otto | `tf-scienza-spazio-10` | Il sistema solare ha otto pianeti. → VERO | la risposta «Otto» compare nel testo dell'altra |
| `quiz-motori-16` | Quanti cilindri ha un motore V8? → Otto | `tf-scienza-spazio-12` | La luce del Sole impiega circa otto minuti a raggiungere la Terra. → VERO | la risposta «Otto» compare nel testo dell'altra |
| `quiz-motori-16` | Quanti cilindri ha un motore V8? → Otto | `spiaggia-scienza-facile-02` | Quanti pianeti compongono il sistema solare? → Otto | stessa risposta «Otto» |
| `quiz-motori-17` | Quale pilota è soprannominato Il Dottore nel motomondiale? → Valentino Rossi | `quiz-motori-24` | Quale moto ha vinto il titolo MotoGP 2004 con Valentino Rossi? → La Yamaha | la risposta «Valentino Rossi» compare nel testo dell'altra |
| `quiz-motori-18` | Chi ha progettato la Fiat 500 del 1957? → Dante Giacosa | `spiaggia-motori-facile-01` | Quale casa ha prodotto la 500, simbolo del boom italiano? → Fiat | la risposta «Fiat» compare nel testo dell'altra |
| `quiz-motori-18` | Chi ha progettato la Fiat 500 del 1957? → Dante Giacosa | `azzardo#75` | In che anno è stato firmato il Trattato di Roma? → 1957 | la risposta «1957» compare nel testo dell'altra |
| `quiz-motori-18` | Chi ha progettato la Fiat 500 del 1957? → Dante Giacosa | `azzardo#85` | In che anno è stato lanciato lo Sputnik 1? → 1957 | la risposta «1957» compare nel testo dell'altra |
| `quiz-motori-19` | In quale anno si è corso il primo Campionato del mondo di Formula 1? → 1950 | `azzardo#270` | In che anno è iniziata la guerra di Corea? → 1950 | stessa risposta «1950» |
| `quiz-motori-19` | In quale anno si è corso il primo Campionato del mondo di Formula 1? → 1950 | `timeline#77` | Primo campionato mondiale di Formula 1 | gruppo comune «primo-mondiale-f1-1950» (gruppo) |
| `quiz-motori-20` | Quale casa ha realizzato la Miura, antesignana delle supercar? → La Lamborghini | `tf-motori-04` | La Lamborghini ha la sua sede a Sant'Agata Bolognese. → VERO | la risposta «La Lamborghini» compare nel testo dell'altra |
| `quiz-motori-20` | Quale casa ha realizzato la Miura, antesignana delle supercar? → La Lamborghini | `tf-motori-17` | La Lamborghini è nata negli anni Sessanta. → VERO | la risposta «La Lamborghini» compare nel testo dell'altra |
| `quiz-motori-20` | Quale casa ha realizzato la Miura, antesignana delle supercar? → La Lamborghini | `timeline#186` | Debutta la Lamborghini Miura | la risposta «La Lamborghini» compare nel testo dell'altra |
| `quiz-motori-22` | Chi ha vinto il Mondiale MotoGP del 2020? → Joan Mir | `azzardo#174` | In che anno l'OMS ha dichiarato la pandemia di COVID-19? → 2020 | la risposta «2020» compare nel testo dell'altra |
| `quiz-motori-24` | Quale moto ha vinto il titolo MotoGP 2004 con Valentino Rossi? → La Yamaha | `azzardo#131` | In che anno è uscita Yeah! di Usher? → 2004 | la risposta «2004» compare nel testo dell'altra |
| `quiz-motori-24` | Quale moto ha vinto il titolo MotoGP 2004 con Valentino Rossi? → La Yamaha | `azzardo#132` | In che anno è uscita Boulevard of Broken Dreams di Green Day? → 2004 | la risposta «2004» compare nel testo dell'altra |
| `quiz-motori-24` | Quale moto ha vinto il titolo MotoGP 2004 con Valentino Rossi? → La Yamaha | `azzardo#175` | In che anno è avvenuto lo tsunami dell'Oceano Indiano? → 2004 | la risposta «2004» compare nel testo dell'altra |
| `tf-motori-07` | Il Gran Premio di Monaco si corre su un circuito cittadino. → VERO | `tf-motori-19` | Il Gran Premio d'Italia si disputa all'autodromo di Monza. → VERO | entità comuni: gran, premio |
| `tf-motori-10` | La Porsche è una casa automobilistica francese. → FALSO | `tf-motori-15` | La Porsche è una casa automobilistica tedesca. → VERO | testo simile (Jaccard 0.60) |
| `tf-motori-14` | La 24 Ore di Le Mans si corre in Francia. → VERO | `quiz-curiosita-08` | Quale paese ha il maggior numero di fusi orari? → La Francia | la risposta «La Francia» compare nel testo dell'altra |
| `tf-motori-14` | La 24 Ore di Le Mans si corre in Francia. → VERO | `spiaggia-motori-media-01` | Quale gara di durata si corre a Le Mans? → La 24 Ore | la risposta «La 24 Ore» compare nel testo dell'altra |
| `tf-motori-14` | La 24 Ore di Le Mans si corre in Francia. → VERO | `timeline#76` | Prima 24 Ore di Le Mans | entità comuni: mans, ore |
| `tf-motori-18` | Michael Schumacher ha vinto cinque titoli mondiali di Formula 1. → FALSO | `quiz-lingua-12` | Quante vocali ha l'alfabeto italiano? → Cinque | la risposta «Cinque» compare nel testo dell'altra |
| `tf-motori-18` | Michael Schumacher ha vinto cinque titoli mondiali di Formula 1. → FALSO | `quiz-curiosita-16` | Quante dita ha una mano umana? → Cinque | la risposta «Cinque» compare nel testo dell'altra |
| `tf-motori-18` | Michael Schumacher ha vinto cinque titoli mondiali di Formula 1. → FALSO | `spiaggia-sport-facile-02` | Quanti giocatori per squadra sono in campo nel basket? → Cinque | la risposta «Cinque» compare nel testo dell'altra |
| `tf-motori-18` | Michael Schumacher ha vinto cinque titoli mondiali di Formula 1. → FALSO | `spiaggia-motori-mediofacile-02` | Chi ha vinto sette titoli mondiali di Formula 1 con la Ferrari? → Michael Schumacher | gruppo comune «michael-schumacher» (gruppo) |
| `quiz-cibo-01` | Qual è l'ingrediente principale del pesto genovese? → Il basilico | `quiz-cibo-16` | Quale sugo ligure si prepara con basilico, pinoli e formaggio? → Il pesto | la risposta «Il basilico» compare nel testo dell'altra |
| `quiz-cibo-01` | Qual è l'ingrediente principale del pesto genovese? → Il basilico | `tf-cibo-11` | La pizza margherita è condita con pomodoro, mozzarella e basilico. → VERO | la risposta «Il basilico» compare nel testo dell'altra |
| `quiz-cibo-02` | Da quale cereale si ricava il pane tradizionale italiano? → Dal grano | `spiaggia-cibo-mediofacile-02` | Quale dolce napoletano si prepara con ricotta e grano cotto? → La pastiera | la risposta «Dal grano» compare nel testo dell'altra |
| `quiz-cibo-03` | Quale formaggio si usa nella ricetta tradizionale della carbonara? → Il pecorino | `tf-cibo-07` | Il pecorino romano si produce con latte di pecora. → VERO | la risposta «Il pecorino» compare nel testo dell'altra |
| `quiz-cibo-04` | Quale città è famosa in tutto il mondo per la pizza? → Napoli | `timeline#83` | La pizza Margherita viene servita a Napoli | la risposta «Napoli» compare nel testo dell'altra |
| `quiz-cibo-13` | Da quale cereale si ricava la farina per il pane più diffuso in Italia? → Il grano | `spiaggia-cibo-mediofacile-02` | Quale dolce napoletano si prepara con ricotta e grano cotto? → La pastiera | la risposta «Il grano» compare nel testo dell'altra |
| `quiz-cibo-13` | Da quale cereale si ricava la farina per il pane più diffuso in Italia? → Il grano | `spiaggia-cibo-media-02` | Da quale cereale si ricava la farina per il pane più comune in Italia? → Dal grano tenero | entità comuni: grano, italia |
| `quiz-cibo-17` | Quale caffè si serve con una dose d'acqua più lunga? → L'espresso lungo | `spiaggia-cibo-facile-02` | Da quale pianta si ricava la bevanda del caffè? → Dal caffè | la risposta «Dal caffè» compare nel testo dell'altra |
| `quiz-cibo-20` | Quale vitigno produce il Barolo? → Il nebbiolo | `spiaggia-cibo-difficile-01` | Quale vino rosso piemontese si produce con uve Nebbiolo e invecchia almeno 38 mesi? → Il Barolo | la risposta «Il nebbiolo» compare nel testo dell'altra |
| `quiz-cibo-21` | Da quale fiore si ricava lo zafferano? → Dal croco | `quiz-natura-natura-01` | Quale parte della pianta produce i semi? → Il fiore | la risposta «Il fiore» compare nel testo dell'altra |
| `quiz-cibo-21` | Da quale fiore si ricava lo zafferano? → Dal croco | `spiaggia-cibo-media-01` | Quale spezia si ricava dagli stimmi del croco? → Lo zafferano | la risposta «Dal croco» compare nel testo dell'altra |
| `quiz-cibo-22` | Come si chiama la cottura sottovuoto a bassa temperatura? → Sous vide | `tf-cibo-gastronomia-19` | La cottura sous vide usa temperature molto alte. → FALSO | la risposta «Sous vide» compare nel testo dell'altra |
| `quiz-cibo-22` | Come si chiama la cottura sottovuoto a bassa temperatura? → Sous vide | `spiaggia-cibo-difficile-02` | Quale tecnica di cottura sottovuoto a bassa temperatura prende il nome dal suo inventore? → La sous-vide | entità comuni: sous, vide |
| `quiz-cibo-23` | Quale formaggio a pasta filata è tipico della Campania? → La mozzarella di bufala | `tf-cibo-03` | La mozzarella di bufala è tipica della Campania. → VERO | la risposta «La mozzarella di bufala» compare nel testo dell'altra |
| `quiz-cibo-23` | Quale formaggio a pasta filata è tipico della Campania? → La mozzarella di bufala | `spiaggia-cibo-mediodifficile-01` | Quale formaggio campano è prodotto con latte di bufala? → La mozzarella di bufala | gruppo comune «mozzarella-bufala» (gruppo) |
| `tf-cibo-03` | La mozzarella di bufala è tipica della Campania. → VERO | `spiaggia-cibo-mediodifficile-01` | Quale formaggio campano è prodotto con latte di bufala? → La mozzarella di bufala | la risposta «La mozzarella di bufala» compare nel testo dell'altra |
| `tf-cibo-10` | Il risotto alla milanese si prepara con lo zafferano. → VERO | `spiaggia-cibo-facile-01` | Quale piatto milanese si prepara con riso e zafferano? → Risotto alla milanese | la risposta «Risotto alla milanese» compare nel testo dell'altra |
| `tf-cibo-10` | Il risotto alla milanese si prepara con lo zafferano. → VERO | `spiaggia-cibo-media-01` | Quale spezia si ricava dagli stimmi del croco? → Lo zafferano | la risposta «Lo zafferano» compare nel testo dell'altra |
| `tf-cibo-16` | Il Barolo si produce in Piemonte. → VERO | `spiaggia-cibo-difficile-01` | Quale vino rosso piemontese si produce con uve Nebbiolo e invecchia almeno 38 mesi? → Il Barolo | la risposta «Il Barolo» compare nel testo dell'altra |
| `quiz-lingua-06` | Chi ha scritto la Divina Commedia? → Dante Alighieri | `tf-lingua-06` | La Divina Commedia è scritta in terzine. → VERO | entità comuni: commedia, divina |
| `quiz-lingua-06` | Chi ha scritto la Divina Commedia? → Dante Alighieri | `timeline#90` | Muore Dante e circola la Divina Commedia | entità comuni: commedia, dante, divina |
| `quiz-lingua-07` | Quale romanzo inizia con Quel ramo del lago di Como? → I promessi sposi | `quiz-lingua-15` | Chi ha scritto I promessi sposi? → Alessandro Manzoni | la risposta «I promessi sposi» compare nel testo dell'altra |
| `quiz-lingua-07` | Quale romanzo inizia con Quel ramo del lago di Como? → I promessi sposi | `tf-lingua-07` | Il romanzo I promessi sposi è ambientato in Sicilia. → FALSO | la risposta «I promessi sposi» compare nel testo dell'altra |
| `quiz-lingua-07` | Quale romanzo inizia con Quel ramo del lago di Como? → I promessi sposi | `tf-lingua-15` | I promessi sposi sono ambientati nel Seicento. → VERO | la risposta «I promessi sposi» compare nel testo dell'altra |
| `quiz-lingua-07` | Quale romanzo inizia con Quel ramo del lago di Como? → I promessi sposi | `timeline#92` | Pubblicati I promessi sposi | la risposta «I promessi sposi» compare nel testo dell'altra |
| `quiz-lingua-08` | Chi ha scritto 1984? → George Orwell | `tf-lingua-08` | George Orwell ha scritto 1984. → VERO | la risposta «George Orwell» compare nel testo dell'altra |
| `quiz-lingua-08` | Chi ha scritto 1984? → George Orwell | `quiz-anime-18` | In quale anno uscì il primo capitolo di Dragon Ball? → 1984 | la risposta «1984» compare nel testo dell'altra |
| `quiz-lingua-08` | Chi ha scritto 1984? → George Orwell | `spiaggia-lingua-media-02` | Quale romanzo di Orwell racconta il regime del Grande Fratello? → 1984 | la risposta «1984» compare nel testo dell'altra |
| `quiz-lingua-08` | Chi ha scritto 1984? → George Orwell | `azzardo#50` | In che anno è uscita Purple Rain di Prince? → 1984 | la risposta «1984» compare nel testo dell'altra |
| `quiz-lingua-08` | Chi ha scritto 1984? → George Orwell | `azzardo#51` | In che anno è uscita Like a Virgin di Madonna? → 1984 | la risposta «1984» compare nel testo dell'altra |
| `quiz-lingua-08` | Chi ha scritto 1984? → George Orwell | `azzardo#52` | In che anno è uscita Material Girl di Madonna? → 1984 | la risposta «1984» compare nel testo dell'altra |
| `quiz-lingua-08` | Chi ha scritto 1984? → George Orwell | `azzardo#196` | Qual è l'anno di nascita di George Orwell? → 1903 | la risposta «George Orwell» compare nel testo dell'altra |
| `quiz-lingua-08` | Chi ha scritto 1984? → George Orwell | `azzardo#222` | In che anno è uscita Dancing in the Dark di Bruce Springsteen? → 1984 | la risposta «1984» compare nel testo dell'altra |
| `quiz-lingua-08` | Chi ha scritto 1984? → George Orwell | `azzardo#230` | In che anno è uscita When Doves Cry di Prince? → 1984 | la risposta «1984» compare nel testo dell'altra |
| `quiz-lingua-08` | Chi ha scritto 1984? → George Orwell | `timeline#95` | Pubblicato 1984 di Orwell | entità comuni: 1984, orwell |
| `quiz-lingua-09` | Quale poeta ha scritto L'infinito? → Giacomo Leopardi | `tf-lingua-09` | L'infinito è una poesia di Giacomo Leopardi. → VERO | la risposta «Giacomo Leopardi» compare nel testo dell'altra |
| `quiz-lingua-09` | Quale poeta ha scritto L'infinito? → Giacomo Leopardi | `spiaggia-lingua-mediofacile-02` | Chi ha scritto la poesia L'infinito? → Giacomo Leopardi | gruppo comune «infinito-leopardi» (gruppo) |
| `quiz-lingua-12` | Quante vocali ha l'alfabeto italiano? → Cinque | `quiz-curiosita-16` | Quante dita ha una mano umana? → Cinque | stessa risposta «Cinque» |
| `quiz-lingua-12` | Quante vocali ha l'alfabeto italiano? → Cinque | `spiaggia-sport-facile-02` | Quanti giocatori per squadra sono in campo nel basket? → Cinque | stessa risposta «Cinque» |
| `quiz-lingua-20` | Quale romanzo di Italo Calvino racconta un ragazzo che vive sugli alberi? → Il barone rampante | `spiaggia-lingua-difficile-01` | Chi ha scritto Il sentiero dei nidi di ragno? → Italo Calvino | la risposta «Italo Calvino» compare nel testo dell'altra |
| `tf-lingua-02` | In italiano gli aggettivi concordano in genere e numero con il nome. → VERO | `tf-lingua-lingua-12` | In italiano gli aggettivi non concordano mai con il nome. → FALSO | testo simile (Jaccard 0.67) |
| `tf-lingua-03` | Un ossimoro accosta due termini contraddittori. → VERO | `spiaggia-lingua-mediodifficile-02` | Come si chiama la figura retorica che accosta due termini opposti? → Ossimoro | la risposta «Ossimoro» compare nel testo dell'altra |
| `tf-lingua-06` | La Divina Commedia è scritta in terzine. → VERO | `timeline#90` | Muore Dante e circola la Divina Commedia | entità comuni: commedia, divina |
| `tf-lingua-07` | Il romanzo I promessi sposi è ambientato in Sicilia. → FALSO | `quiz-geografia-viaggi-09` | Quale isola italiana è meta di turismo vulcanico con l'Etna? → La Sicilia | la risposta «La Sicilia» compare nel testo dell'altra |
| `tf-lingua-07` | Il romanzo I promessi sposi è ambientato in Sicilia. → FALSO | `spiaggia-geografia-mediofacile-02` | Qual è l'isola più grande del Mediterraneo? → La Sicilia | la risposta «La Sicilia» compare nel testo dell'altra |
| `tf-lingua-08` | George Orwell ha scritto 1984. → VERO | `quiz-anime-18` | In quale anno uscì il primo capitolo di Dragon Ball? → 1984 | la risposta «1984» compare nel testo dell'altra |
| `tf-lingua-08` | George Orwell ha scritto 1984. → VERO | `spiaggia-lingua-media-02` | Quale romanzo di Orwell racconta il regime del Grande Fratello? → 1984 | la risposta «1984» compare nel testo dell'altra |
| `tf-lingua-08` | George Orwell ha scritto 1984. → VERO | `azzardo#50` | In che anno è uscita Purple Rain di Prince? → 1984 | la risposta «1984» compare nel testo dell'altra |
| `tf-lingua-08` | George Orwell ha scritto 1984. → VERO | `azzardo#51` | In che anno è uscita Like a Virgin di Madonna? → 1984 | la risposta «1984» compare nel testo dell'altra |
| `tf-lingua-08` | George Orwell ha scritto 1984. → VERO | `azzardo#52` | In che anno è uscita Material Girl di Madonna? → 1984 | la risposta «1984» compare nel testo dell'altra |
| `tf-lingua-08` | George Orwell ha scritto 1984. → VERO | `azzardo#222` | In che anno è uscita Dancing in the Dark di Bruce Springsteen? → 1984 | la risposta «1984» compare nel testo dell'altra |
| `tf-lingua-08` | George Orwell ha scritto 1984. → VERO | `azzardo#230` | In che anno è uscita When Doves Cry di Prince? → 1984 | la risposta «1984» compare nel testo dell'altra |
| `tf-lingua-08` | George Orwell ha scritto 1984. → VERO | `timeline#95` | Pubblicato 1984 di Orwell | entità comuni: 1984, orwell |
| `tf-lingua-09` | L'infinito è una poesia di Giacomo Leopardi. → VERO | `spiaggia-lingua-mediofacile-02` | Chi ha scritto la poesia L'infinito? → Giacomo Leopardi | la risposta «Giacomo Leopardi» compare nel testo dell'altra |
| `quiz-anime-01` | Chi ha creato Dragon Ball? → Akira Toriyama | `quiz-anime-11` | Chi è l'autore di Dragon Ball? → Akira Toriyama | gruppo comune «dragon-ball-autore» (gruppo) |
| `quiz-anime-01` | Chi ha creato Dragon Ball? → Akira Toriyama | `quiz-anime-18` | In quale anno uscì il primo capitolo di Dragon Ball? → 1984 | entità comuni: ball, dragon |
| `quiz-anime-01` | Chi ha creato Dragon Ball? → Akira Toriyama | `tf-anime-01` | Dragon Ball è stato creato da Akira Toriyama. → VERO | gruppo comune «dragon-ball-autore» (gruppo) |
| `quiz-anime-01` | Chi ha creato Dragon Ball? → Akira Toriyama | `spiaggia-anime-facile-02` | In quale manga il protagonista è Son Goku? → Dragon Ball | la risposta «Dragon Ball» compare nel testo dell'altra |
| `quiz-anime-01` | Chi ha creato Dragon Ball? → Akira Toriyama | `timeline#101` | Inizia il manga Dragon Ball | entità comuni: ball, dragon |
| `quiz-anime-02` | Come si chiama il protagonista di Naruto? → Naruto Uzumaki | `quiz-anime-manga-02` | Quale manga racconta le avventure di un ninja con una volpe dentro? → Naruto | la risposta «Naruto» compare nel testo dell'altra |
| `quiz-anime-03` | Quale manga racconta le avventure dei Pirati di Cappello di Paglia? → One Piece | `quiz-anime-16` | Quale anime segue le avventure di una ciurma di pirati? → One Piece | stessa risposta «One Piece» |
| `quiz-anime-03` | Quale manga racconta le avventure dei Pirati di Cappello di Paglia? → One Piece | `tf-anime-03` | One Piece racconta le avventure di Monkey D. Luffy. → VERO | la risposta «One Piece» compare nel testo dell'altra |
| `quiz-anime-03` | Quale manga racconta le avventure dei Pirati di Cappello di Paglia? → One Piece | `tf-anime-07` | Goku è il protagonista di One Piece. → FALSO | la risposta «One Piece» compare nel testo dell'altra |
| `quiz-anime-03` | Quale manga racconta le avventure dei Pirati di Cappello di Paglia? → One Piece | `tf-anime-14` | L'autore di One Piece è Eiichiro Oda. → VERO | la risposta «One Piece» compare nel testo dell'altra |
| `quiz-anime-03` | Quale manga racconta le avventure dei Pirati di Cappello di Paglia? → One Piece | `quiz-anime-manga-04` | Su quale rivista giapponese viene pubblicato One Piece? → Weekly Shonen Jump | la risposta «One Piece» compare nel testo dell'altra |
| `quiz-anime-03` | Quale manga racconta le avventure dei Pirati di Cappello di Paglia? → One Piece | `tf-anime-manga-16` | One Piece è pubblicato su Weekly Shonen Jump. → VERO | la risposta «One Piece» compare nel testo dell'altra |
| `quiz-anime-03` | Quale manga racconta le avventure dei Pirati di Cappello di Paglia? → One Piece | `spiaggia-anime-facile-01` | Chi è il protagonista di One Piece? → Monkey D. Luffy | la risposta «One Piece» compare nel testo dell'altra |
| `quiz-anime-03` | Quale manga racconta le avventure dei Pirati di Cappello di Paglia? → One Piece | `spiaggia-anime-mediodifficile-01` | In quale anno è iniziata la serializzazione di One Piece? → 1997 | la risposta «One Piece» compare nel testo dell'altra |
| `quiz-anime-03` | Quale manga racconta le avventure dei Pirati di Cappello di Paglia? → One Piece | `timeline#103` | Inizia il manga One Piece | la risposta «One Piece» compare nel testo dell'altra |
| `quiz-anime-05` | Quale studio ha prodotto Spirited Away? → Studio Ghibli | `quiz-anime-13` | Quale studio ha prodotto Il mio vicino Totoro? → Studio Ghibli | stessa risposta «Studio Ghibli» |
| `quiz-anime-05` | Quale studio ha prodotto Spirited Away? → Studio Ghibli | `quiz-anime-14` | Chi ha diretto la maggior parte dei film dello Studio Ghibli? → Hayao Miyazaki | la risposta «Studio Ghibli» compare nel testo dell'altra |
| `quiz-anime-05` | Quale studio ha prodotto Spirited Away? → Studio Ghibli | `tf-anime-04` | Studio Ghibli è una casa di produzione giapponese. → VERO | la risposta «Studio Ghibli» compare nel testo dell'altra |
| `quiz-anime-05` | Quale studio ha prodotto Spirited Away? → Studio Ghibli | `tf-anime-11` | Lo Studio Ghibli è uno studio di animazione giapponese. → VERO | la risposta «Studio Ghibli» compare nel testo dell'altra |
| `quiz-anime-05` | Quale studio ha prodotto Spirited Away? → Studio Ghibli | `timeline#102` | Fondazione dello Studio Ghibli | la risposta «Studio Ghibli» compare nel testo dell'altra |
| `quiz-anime-06` | Chi ha creato Sailor Moon? → Naoko Takeuchi | `tf-anime-05` | Sailor Moon è stato creato da Naoko Takeuchi. → VERO | la risposta «Naoko Takeuchi» compare nel testo dell'altra |
| `quiz-anime-06` | Chi ha creato Sailor Moon? → Naoko Takeuchi | `timeline#210` | Debutta Sailor Moon | entità comuni: moon, sailor |
| `quiz-anime-08` | Quale manga ha come protagonista Light Yagami? → Death Note | `tf-anime-08` | Death Note ha come protagonista Light Yagami. → VERO | la risposta «Death Note» compare nel testo dell'altra |
| `quiz-anime-08` | Quale manga ha come protagonista Light Yagami? → Death Note | `tf-anime-17` | Death Note racconta la storia di un pirata. → FALSO | la risposta «Death Note» compare nel testo dell'altra |
| `quiz-anime-08` | Quale manga ha come protagonista Light Yagami? → Death Note | `spiaggia-anime-mediofacile-01` | In quale manga un quaderno uccide chi ne legge il nome? → Death Note | gruppo comune «death-note» (gruppo) |
| `quiz-anime-08` | Quale manga ha come protagonista Light Yagami? → Death Note | `spiaggia-anime-mediodifficile-02` | Chi ha scritto il manga Death Note? → Tsugumi Ohba | la risposta «Death Note» compare nel testo dell'altra |
| `quiz-anime-09` | Quale film Ghibli racconta la storia di Totoro? → Il mio vicino Totoro | `quiz-anime-13` | Quale studio ha prodotto Il mio vicino Totoro? → Studio Ghibli | la risposta «Il mio vicino Totoro» compare nel testo dell'altra |
| `quiz-anime-11` | Chi è l'autore di Dragon Ball? → Akira Toriyama | `quiz-anime-18` | In quale anno uscì il primo capitolo di Dragon Ball? → 1984 | entità comuni: ball, dragon |
| `quiz-anime-11` | Chi è l'autore di Dragon Ball? → Akira Toriyama | `tf-anime-01` | Dragon Ball è stato creato da Akira Toriyama. → VERO | gruppo comune «dragon-ball-autore» (gruppo) |
| `quiz-anime-11` | Chi è l'autore di Dragon Ball? → Akira Toriyama | `spiaggia-anime-facile-02` | In quale manga il protagonista è Son Goku? → Dragon Ball | la risposta «Dragon Ball» compare nel testo dell'altra |
| `quiz-anime-11` | Chi è l'autore di Dragon Ball? → Akira Toriyama | `timeline#101` | Inizia il manga Dragon Ball | entità comuni: ball, dragon |
| `quiz-anime-13` | Quale studio ha prodotto Il mio vicino Totoro? → Studio Ghibli | `quiz-anime-14` | Chi ha diretto la maggior parte dei film dello Studio Ghibli? → Hayao Miyazaki | la risposta «Studio Ghibli» compare nel testo dell'altra |
| `quiz-anime-13` | Quale studio ha prodotto Il mio vicino Totoro? → Studio Ghibli | `tf-anime-04` | Studio Ghibli è una casa di produzione giapponese. → VERO | la risposta «Studio Ghibli» compare nel testo dell'altra |
| `quiz-anime-13` | Quale studio ha prodotto Il mio vicino Totoro? → Studio Ghibli | `tf-anime-11` | Lo Studio Ghibli è uno studio di animazione giapponese. → VERO | la risposta «Studio Ghibli» compare nel testo dell'altra |
| `quiz-anime-13` | Quale studio ha prodotto Il mio vicino Totoro? → Studio Ghibli | `timeline#102` | Fondazione dello Studio Ghibli | la risposta «Studio Ghibli» compare nel testo dell'altra |
| `quiz-anime-14` | Chi ha diretto la maggior parte dei film dello Studio Ghibli? → Hayao Miyazaki | `tf-anime-11` | Lo Studio Ghibli è uno studio di animazione giapponese. → VERO | entità comuni: ghibli, studio |
| `quiz-anime-14` | Chi ha diretto la maggior parte dei film dello Studio Ghibli? → Hayao Miyazaki | `timeline#102` | Fondazione dello Studio Ghibli | entità comuni: ghibli, studio |
| `quiz-anime-16` | Quale anime segue le avventure di una ciurma di pirati? → One Piece | `tf-anime-03` | One Piece racconta le avventure di Monkey D. Luffy. → VERO | la risposta «One Piece» compare nel testo dell'altra |
| `quiz-anime-16` | Quale anime segue le avventure di una ciurma di pirati? → One Piece | `tf-anime-07` | Goku è il protagonista di One Piece. → FALSO | la risposta «One Piece» compare nel testo dell'altra |
| `quiz-anime-16` | Quale anime segue le avventure di una ciurma di pirati? → One Piece | `tf-anime-14` | L'autore di One Piece è Eiichiro Oda. → VERO | la risposta «One Piece» compare nel testo dell'altra |
| `quiz-anime-16` | Quale anime segue le avventure di una ciurma di pirati? → One Piece | `quiz-anime-manga-04` | Su quale rivista giapponese viene pubblicato One Piece? → Weekly Shonen Jump | la risposta «One Piece» compare nel testo dell'altra |
| `quiz-anime-16` | Quale anime segue le avventure di una ciurma di pirati? → One Piece | `tf-anime-manga-16` | One Piece è pubblicato su Weekly Shonen Jump. → VERO | la risposta «One Piece» compare nel testo dell'altra |
| `quiz-anime-16` | Quale anime segue le avventure di una ciurma di pirati? → One Piece | `spiaggia-anime-facile-01` | Chi è il protagonista di One Piece? → Monkey D. Luffy | la risposta «One Piece» compare nel testo dell'altra |
| `quiz-anime-16` | Quale anime segue le avventure di una ciurma di pirati? → One Piece | `spiaggia-anime-mediodifficile-01` | In quale anno è iniziata la serializzazione di One Piece? → 1997 | la risposta «One Piece» compare nel testo dell'altra |
| `quiz-anime-16` | Quale anime segue le avventure di una ciurma di pirati? → One Piece | `timeline#103` | Inizia il manga One Piece | la risposta «One Piece» compare nel testo dell'altra |
| `quiz-anime-17` | Quale manga di Naoki Urasawa è ispirato ad Astro Boy? → Pluto | `quiz-anime-manga-09` | Quale autore ha creato il manga 20th Century Boys? → Naoki Urasawa | la risposta «Naoki Urasawa» compare nel testo dell'altra |
| `quiz-anime-17` | Quale manga di Naoki Urasawa è ispirato ad Astro Boy? → Pluto | `timeline#98` | Inizia il manga Astro Boy | gruppo comune «astro-boy» (gruppo) |
| `quiz-anime-17` | Quale manga di Naoki Urasawa è ispirato ad Astro Boy? → Pluto | `timeline#99` | Debutta l'anime Astro Boy | gruppo comune «astro-boy» (gruppo) |
| `quiz-anime-18` | In quale anno uscì il primo capitolo di Dragon Ball? → 1984 | `spiaggia-lingua-media-02` | Quale romanzo di Orwell racconta il regime del Grande Fratello? → 1984 | stessa risposta «1984» |
| `quiz-anime-18` | In quale anno uscì il primo capitolo di Dragon Ball? → 1984 | `spiaggia-anime-facile-02` | In quale manga il protagonista è Son Goku? → Dragon Ball | la risposta «Dragon Ball» compare nel testo dell'altra |
| `quiz-anime-18` | In quale anno uscì il primo capitolo di Dragon Ball? → 1984 | `azzardo#50` | In che anno è uscita Purple Rain di Prince? → 1984 | stessa risposta «1984» |
| `quiz-anime-18` | In quale anno uscì il primo capitolo di Dragon Ball? → 1984 | `azzardo#51` | In che anno è uscita Like a Virgin di Madonna? → 1984 | stessa risposta «1984» |
| `quiz-anime-18` | In quale anno uscì il primo capitolo di Dragon Ball? → 1984 | `azzardo#52` | In che anno è uscita Material Girl di Madonna? → 1984 | stessa risposta «1984» |
| `quiz-anime-18` | In quale anno uscì il primo capitolo di Dragon Ball? → 1984 | `azzardo#222` | In che anno è uscita Dancing in the Dark di Bruce Springsteen? → 1984 | stessa risposta «1984» |
| `quiz-anime-18` | In quale anno uscì il primo capitolo di Dragon Ball? → 1984 | `azzardo#230` | In che anno è uscita When Doves Cry di Prince? → 1984 | stessa risposta «1984» |
| `quiz-anime-18` | In quale anno uscì il primo capitolo di Dragon Ball? → 1984 | `timeline#95` | Pubblicato 1984 di Orwell | la risposta «1984» compare nel testo dell'altra |
| `quiz-anime-18` | In quale anno uscì il primo capitolo di Dragon Ball? → 1984 | `timeline#101` | Inizia il manga Dragon Ball | entità comuni: ball, dragon |
| `quiz-anime-19` | In quale città immaginaria è ambientato Neon Genesis Evangelion? → Neo Tokyo-3 | `quiz-anime-21` | Quale studio ha animato la serie Neon Genesis Evangelion? → Gainax | entità comuni: evangelion, genesis, neon |
| `quiz-anime-19` | In quale città immaginaria è ambientato Neon Genesis Evangelion? → Neo Tokyo-3 | `quiz-anime-anime-01` | Quale anime del 1995 è stato diretto da Hideaki Anno? → Neon Genesis Evangelion | la risposta «Neon Genesis Evangelion» compare nel testo dell'altra |
| `quiz-anime-21` | Quale studio ha animato la serie Neon Genesis Evangelion? → Gainax | `quiz-anime-anime-01` | Quale anime del 1995 è stato diretto da Hideaki Anno? → Neon Genesis Evangelion | la risposta «Neon Genesis Evangelion» compare nel testo dell'altra |
| `quiz-anime-23` | Quale film di Makoto Shinkai racconta uno scambio di corpi? → Your Name | `spiaggia-anime-difficile-02` | Chi ha diretto il film animato Your Name? → Makoto Shinkai | la risposta «Your Name» compare nel testo dell'altra |
| `tf-anime-01` | Dragon Ball è stato creato da Akira Toriyama. → VERO | `spiaggia-anime-facile-02` | In quale manga il protagonista è Son Goku? → Dragon Ball | la risposta «Dragon Ball» compare nel testo dell'altra |
| `tf-anime-02` | Naruto è ambientato in un mondo di pirati. → FALSO | `quiz-anime-manga-02` | Quale manga racconta le avventure di un ninja con una volpe dentro? → Naruto | la risposta «Naruto» compare nel testo dell'altra |
| `tf-anime-03` | One Piece racconta le avventure di Monkey D. Luffy. → VERO | `spiaggia-anime-facile-01` | Chi è il protagonista di One Piece? → Monkey D. Luffy | la risposta «Monkey D. Luffy» compare nel testo dell'altra |
| `tf-anime-07` | Goku è il protagonista di One Piece. → FALSO | `tf-anime-14` | L'autore di One Piece è Eiichiro Oda. → VERO | entità comuni: one, piece |
| `tf-anime-07` | Goku è il protagonista di One Piece. → FALSO | `quiz-anime-manga-04` | Su quale rivista giapponese viene pubblicato One Piece? → Weekly Shonen Jump | entità comuni: one, piece |
| `tf-anime-07` | Goku è il protagonista di One Piece. → FALSO | `spiaggia-anime-facile-01` | Chi è il protagonista di One Piece? → Monkey D. Luffy | entità comuni: one, piece |
| `tf-anime-07` | Goku è il protagonista di One Piece. → FALSO | `spiaggia-anime-mediodifficile-01` | In quale anno è iniziata la serializzazione di One Piece? → 1997 | entità comuni: one, piece |
| `tf-anime-07` | Goku è il protagonista di One Piece. → FALSO | `timeline#103` | Inizia il manga One Piece | entità comuni: one, piece |
| `tf-anime-08` | Death Note ha come protagonista Light Yagami. → VERO | `spiaggia-anime-mediofacile-01` | In quale manga un quaderno uccide chi ne legge il nome? → Death Note | la risposta «Death Note» compare nel testo dell'altra |
| `tf-anime-11` | Lo Studio Ghibli è uno studio di animazione giapponese. → VERO | `timeline#102` | Fondazione dello Studio Ghibli | entità comuni: ghibli, studio |
| `tf-anime-12` | In Giappone i manga si leggono da destra verso sinistra. → VERO | `tf-anime-manga-12` | In Giappone il manga si legge da sinistra verso destra. → FALSO | testo simile (Jaccard 0.71) |
| `tf-anime-13` | Naruto è ambientato in Italia. → FALSO | `quiz-anime-manga-02` | Quale manga racconta le avventure di un ninja con una volpe dentro? → Naruto | la risposta «Naruto» compare nel testo dell'altra |
| `tf-anime-14` | L'autore di One Piece è Eiichiro Oda. → VERO | `quiz-anime-manga-04` | Su quale rivista giapponese viene pubblicato One Piece? → Weekly Shonen Jump | entità comuni: one, piece |
| `tf-anime-14` | L'autore di One Piece è Eiichiro Oda. → VERO | `spiaggia-anime-facile-01` | Chi è il protagonista di One Piece? → Monkey D. Luffy | entità comuni: one, piece |
| `tf-anime-14` | L'autore di One Piece è Eiichiro Oda. → VERO | `spiaggia-anime-mediodifficile-01` | In quale anno è iniziata la serializzazione di One Piece? → 1997 | entità comuni: one, piece |
| `tf-anime-14` | L'autore di One Piece è Eiichiro Oda. → VERO | `timeline#103` | Inizia il manga One Piece | entità comuni: one, piece |
| `tf-anime-16` | Il film Akira è del 1988. → VERO | `spiaggia-anime-difficile-01` | Quale studio ha animato il film Akira del 1988? → TMS Entertainment | entità comuni: 1988, akira |
| `tf-anime-16` | Il film Akira è del 1988. → VERO | `azzardo#104` | Qual è l'anno di nascita di Rupert Grint? → 1988 | la risposta «1988» compare nel testo dell'altra |
| `tf-anime-16` | Il film Akira è del 1988. → VERO | `azzardo#108` | Qual è l'anno di nascita di Adele? → 1988 | la risposta «1988» compare nel testo dell'altra |
| `tf-anime-16` | Il film Akira è del 1988. → VERO | `azzardo#109` | Qual è l'anno di nascita di Rihanna? → 1988 | la risposta «1988» compare nel testo dell'altra |
| `tf-anime-17` | Death Note racconta la storia di un pirata. → FALSO | `spiaggia-anime-mediofacile-01` | In quale manga un quaderno uccide chi ne legge il nome? → Death Note | la risposta «Death Note» compare nel testo dell'altra |
| `tf-anime-18` | Attack on Titan è stato creato da Hajime Isayama. → VERO | `spiaggia-anime-media-01` | Chi ha creato il manga L'attacco dei giganti? → Hajime Isayama | la risposta «Hajime Isayama» compare nel testo dell'altra |
| `tf-anime-20` | Il manga Naruto è stato creato da Masashi Kishimoto. → VERO | `quiz-anime-manga-02` | Quale manga racconta le avventure di un ninja con una volpe dentro? → Naruto | la risposta «Naruto» compare nel testo dell'altra |
| `quiz-gaming-01` | Quale azienda ha creato Mario? → Nintendo | `quiz-gaming-02` | Quale console Nintendo è uscita nel 2017? → Switch | la risposta «Nintendo» compare nel testo dell'altra |
| `quiz-gaming-01` | Quale azienda ha creato Mario? → Nintendo | `tf-gaming-02` | Nintendo ha creato il personaggio di Mario. → VERO | la risposta «Nintendo» compare nel testo dell'altra |
| `quiz-gaming-01` | Quale azienda ha creato Mario? → Nintendo | `spiaggia-gaming-facile-01` | Quale console Nintendo del 2006 usava un telecomando a movimento? → Wii | la risposta «Nintendo» compare nel testo dell'altra |
| `quiz-gaming-01` | Quale azienda ha creato Mario? → Nintendo | `timeline#110` | Nintendo pubblica Mario Bros. | la risposta «Nintendo» compare nel testo dell'altra |
| `quiz-gaming-01` | Quale azienda ha creato Mario? → Nintendo | `timeline#113` | Nintendo lancia Switch | la risposta «Nintendo» compare nel testo dell'altra |
| `quiz-gaming-01` | Quale azienda ha creato Mario? → Nintendo | `timeline#218` | Nintendo lancia il Game Boy | la risposta «Nintendo» compare nel testo dell'altra |
| `quiz-gaming-02` | Quale console Nintendo è uscita nel 2017? → Switch | `azzardo#145` | In che anno è uscita Shape of You di Ed Sheeran? → 2017 | la risposta «2017» compare nel testo dell'altra |
| `quiz-gaming-02` | Quale console Nintendo è uscita nel 2017? → Switch | `azzardo#146` | In che anno è uscita Despacito di Luis Fonsi? → 2017 | la risposta «2017» compare nel testo dell'altra |
| `quiz-gaming-02` | Quale console Nintendo è uscita nel 2017? → Switch | `timeline#113` | Nintendo lancia Switch | la risposta «Switch» compare nel testo dell'altra |
| `quiz-gaming-03` | Qual è il sistema operativo di Google per smartphone? → Android | `tf-gaming-03` | Android è sviluppato da Apple. → FALSO | la risposta «Android» compare nel testo dell'altra |
| `quiz-gaming-03` | Qual è il sistema operativo di Google per smartphone? → Android | `tf-gaming-11` | Android è un sistema operativo per dispositivi mobili. → VERO | la risposta «Android» compare nel testo dell'altra |
| `quiz-gaming-03` | Qual è il sistema operativo di Google per smartphone? → Android | `azzardo#238` | In che anno è uscita Paranoid Android di Radiohead? → 1997 | la risposta «Android» compare nel testo dell'altra |
| `quiz-gaming-04` | Chi è stato il cofondatore di Microsoft insieme a Paul Allen? → Bill Gates | `quiz-gaming-13` | Quale azienda ha sviluppato Windows? → Microsoft | la risposta «Microsoft» compare nel testo dell'altra |
| `quiz-gaming-04` | Chi è stato il cofondatore di Microsoft insieme a Paul Allen? → Bill Gates | `azzardo#21` | Qual è l'anno di nascita di Bill Gates? → 1955 | la risposta «Bill Gates» compare nel testo dell'altra |
| `quiz-gaming-05` | Quale piattaforma di distribuzione digitale possiede Valve? → Steam | `tf-gaming-04` | Steam è una piattaforma di distribuzione digitale di videogiochi. → VERO | la risposta «Steam» compare nel testo dell'altra |
| `quiz-gaming-06` | Quale componente è chiamato CPU? → Il processore | `quiz-gaming-16` | Quale unità misura la frequenza di un processore? → L'hertz | la risposta «Il processore» compare nel testo dell'altra |
| `quiz-gaming-06` | Quale componente è chiamato CPU? → Il processore | `tf-gaming-07` | Una CPU è il processore di un computer. → VERO | la risposta «Il processore» compare nel testo dell'altra |
| `quiz-gaming-07` | Quale social network era noto per l'uccellino azzurro? → Twitter | `quiz-gaming-12` | Quale social network ha avuto come logo un uccellino azzurro? → Twitter | gruppo comune «twitter-uccellino» (gruppo) |
| `quiz-gaming-07` | Quale social network era noto per l'uccellino azzurro? → Twitter | `ah-easy-03` | Di che colore è il cielo in una giornata serena? → Azzurro | la risposta «Azzurro» compare nel testo dell'altra |
| `quiz-gaming-07` | Quale social network era noto per l'uccellino azzurro? → Twitter | `timeline#157` | Nasce Twitter | la risposta «Twitter» compare nel testo dell'altra |
| `quiz-gaming-08` | Quale videogioco battle royale è sviluppato da Epic Games? → Fortnite | `quiz-gaming-19` | Quale azienda ha creato il motore grafico Unreal Engine? → Epic Games | la risposta «Epic Games» compare nel testo dell'altra |
| `quiz-gaming-08` | Quale videogioco battle royale è sviluppato da Epic Games? → Fortnite | `quiz-gaming-22` | Quale gioco di Epic Games ha reso popolare la costruzione durante una battle royale? → Fortnite | gruppo comune «fortnite» (gruppo) |
| `quiz-gaming-08` | Quale videogioco battle royale è sviluppato da Epic Games? → Fortnite | `tf-gaming-06` | Fortnite è sviluppato da Epic Games. → VERO | la risposta «Fortnite» compare nel testo dell'altra |
| `quiz-gaming-10` | In quale anno è stato lanciato il primo iPhone? → 2007 | `azzardo#134` | In che anno è uscita Umbrella di Rihanna? → 2007 | stessa risposta «2007» |
| `quiz-gaming-12` | Quale social network ha avuto come logo un uccellino azzurro? → Twitter | `ah-easy-03` | Di che colore è il cielo in una giornata serena? → Azzurro | la risposta «Azzurro» compare nel testo dell'altra |
| `quiz-gaming-12` | Quale social network ha avuto come logo un uccellino azzurro? → Twitter | `timeline#157` | Nasce Twitter | la risposta «Twitter» compare nel testo dell'altra |
| `quiz-gaming-13` | Quale azienda ha sviluppato Windows? → Microsoft | `tf-gaming-08` | Microsoft ha creato la console Xbox. → VERO | la risposta «Microsoft» compare nel testo dell'altra |
| `quiz-gaming-13` | Quale azienda ha sviluppato Windows? → Microsoft | `quiz-gaming-tecnologia-04` | Qual è il formato di file tipico di un foglio di calcolo Microsoft Excel? → XLSX | la risposta «Microsoft» compare nel testo dell'altra |
| `quiz-gaming-14` | Come si chiama il protagonista della serie The Legend of Zelda? → Link | `quiz-gaming-gaming-01` | Quale gioco è ambientato nel regno di Hyrule? → The Legend of Zelda | la risposta «The Legend of Zelda» compare nel testo dell'altra |
| `quiz-gaming-18` | Quale linguaggio di programmazione è nato nel 1995 per la JVM? → Java | `azzardo#36` | In che anno è uscita Wonderwall di Oasis? → 1995 | la risposta «1995» compare nel testo dell'altra |
| `quiz-gaming-18` | Quale linguaggio di programmazione è nato nel 1995 per la JVM? → Java | `azzardo#169` | In che anno sono stati firmati gli accordi di Dayton? → 1995 | la risposta «1995» compare nel testo dell'altra |
| `quiz-gaming-18` | Quale linguaggio di programmazione è nato nel 1995 per la JVM? → Java | `azzardo#237` | In che anno è uscita Common People di Pulp? → 1995 | la risposta «1995» compare nel testo dell'altra |
| `quiz-gaming-19` | Quale azienda ha creato il motore grafico Unreal Engine? → Epic Games | `quiz-gaming-22` | Quale gioco di Epic Games ha reso popolare la costruzione durante una battle royale? → Fortnite | la risposta «Epic Games» compare nel testo dell'altra |
| `quiz-gaming-19` | Quale azienda ha creato il motore grafico Unreal Engine? → Epic Games | `tf-gaming-06` | Fortnite è sviluppato da Epic Games. → VERO | la risposta «Epic Games» compare nel testo dell'altra |
| `quiz-gaming-21` | Quanti bit compongono un byte? → Otto | `tf-scienza-spazio-10` | Il sistema solare ha otto pianeti. → VERO | la risposta «Otto» compare nel testo dell'altra |
| `quiz-gaming-21` | Quanti bit compongono un byte? → Otto | `tf-scienza-spazio-12` | La luce del Sole impiega circa otto minuti a raggiungere la Terra. → VERO | la risposta «Otto» compare nel testo dell'altra |
| `quiz-gaming-21` | Quanti bit compongono un byte? → Otto | `spiaggia-scienza-facile-02` | Quanti pianeti compongono il sistema solare? → Otto | stessa risposta «Otto» |
| `quiz-gaming-22` | Quale gioco di Epic Games ha reso popolare la costruzione durante una battle royale? → Fortnite | `tf-gaming-06` | Fortnite è sviluppato da Epic Games. → VERO | la risposta «Fortnite» compare nel testo dell'altra |
| `quiz-gaming-23` | Quale rete sociale ha superato per prima il miliardo di utenti attivi? → Facebook | `quiz-politica-attualità-09` | Quale social network è tra i più usati per informarsi, secondo le ricerche di settore? → Facebook | stessa risposta «Facebook» |
| `quiz-gaming-24` | Quale standard di rete è conosciuto come Wi-Fi 6? → 802.11ax | `spiaggia-gaming-difficile-01` | Quale standard corrisponde al Wi-Fi 6? → 802.11ax | gruppo comune «wifi-6» (gruppo) |
| `quiz-gaming-27` | Quale console Sega uscì nel 1998 e chiuse la produzione nel 2001? → Dreamcast | `azzardo#72` | In che anno è avvenuto l'attacco alle Torri Gemelle? → 2001 | la risposta «2001» compare nel testo dell'altra |
| `quiz-gaming-27` | Quale console Sega uscì nel 1998 e chiuse la produzione nel 2001? → Dreamcast | `azzardo#119` | Qual è l'anno di nascita di Billie Eilish? → 2001 | la risposta «2001» compare nel testo dell'altra |
| `quiz-gaming-27` | Quale console Sega uscì nel 1998 e chiuse la produzione nel 2001? → Dreamcast | `azzardo#124` | In che anno è uscita ...Baby One More Time di Britney Spears? → 1998 | la risposta «1998» compare nel testo dell'altra |
| `quiz-gaming-27` | Quale console Sega uscì nel 1998 e chiuse la produzione nel 2001? → Dreamcast | `azzardo#128` | In che anno è uscita How You Remind Me di Nickelback? → 2001 | la risposta «2001» compare nel testo dell'altra |
| `tf-gaming-01` | La PlayStation è prodotta da Sony. → VERO | `spiaggia-gaming-facile-02` | Quale azienda produce la PlayStation? → Sony | la risposta «Sony» compare nel testo dell'altra |
| `tf-gaming-01` | La PlayStation è prodotta da Sony. → VERO | `spiaggia-gaming-mediodifficile-01` | Quale console Sony è uscita nel 2020? → PlayStation 5 | la risposta «PlayStation 5» compare nel testo dell'altra |
| `tf-gaming-03` | Android è sviluppato da Apple. → FALSO | `spiaggia-gaming-mediodifficile-02` | Quale azienda ha progettato il chip M1 dei Mac? → Apple | la risposta «Apple» compare nel testo dell'altra |
| `tf-gaming-05` | Il primo iPhone è stato presentato nel 1997. → FALSO | `spiaggia-anime-mediodifficile-01` | In quale anno è iniziata la serializzazione di One Piece? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `tf-gaming-05` | Il primo iPhone è stato presentato nel 1997. → FALSO | `azzardo#123` | In che anno è uscita Torn di Natalie Imbruglia? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `tf-gaming-05` | Il primo iPhone è stato presentato nel 1997. → FALSO | `azzardo#238` | In che anno è uscita Paranoid Android di Radiohead? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `tf-gaming-05` | Il primo iPhone è stato presentato nel 1997. → FALSO | `azzardo#239` | In che anno è uscita Song 2 di Blur? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `tf-gaming-16` | Il protocollo HTTPS cifra il traffico tramite TLS. → VERO | `spiaggia-gaming-media-01` | Quale protocollo rende cifrata la navigazione sul web? → HTTPS | la risposta «HTTPS» compare nel testo dell'altra |
| `quiz-curiosita-01` | Qual è l'animale più veloce in volo? → Il falco pellegrino | `tf-curiosita-04` | Il falco pellegrino è l'animale più veloce in volo. → VERO | la risposta «Il falco pellegrino» compare nel testo dell'altra |
| `quiz-curiosita-02` | Quale pianeta è il più caldo del sistema solare? → Venere | `quiz-curiosita-15` | Qual è il pianeta più grande del sistema solare? → Giove | testo simile (Jaccard 0.60) |
| `quiz-curiosita-02` | Quale pianeta è il più caldo del sistema solare? → Venere | `spiaggia-scienza-mediodifficile-01` | Quale pianeta impiega più tempo a ruotare su sé stesso che a completare un anno? → Venere | stessa risposta «Venere» |
| `quiz-curiosita-02` | Quale pianeta è il più caldo del sistema solare? → Venere | `spiaggia-arte-mediofacile-01` | Chi ha dipinto La nascita di Venere? → Botticelli | la risposta «Venere» compare nel testo dell'altra |
| `quiz-curiosita-03` | Quale frutto ha i semi all'esterno? → La fragola | `tf-curiosita-03` | La fragola ha i semi all'esterno. → VERO | la risposta «La fragola» compare nel testo dell'altra |
| `quiz-curiosita-05` | Quale parte del corpo umano non contiene vasi sanguigni? → La cornea | `tf-curiosita-05` | La cornea umana contiene vasi sanguigni. → FALSO | la risposta «La cornea» compare nel testo dell'altra |
| `quiz-curiosita-06` | Quale cibo può conservarsi a lungo senza deteriorarsi? → Il miele | `tf-curiosita-01` | Il miele può durare molto a lungo senza deteriorarsi. → VERO | la risposta «Il miele» compare nel testo dell'altra |
| `quiz-curiosita-08` | Quale paese ha il maggior numero di fusi orari? → La Francia | `quiz-arte-architettura-07` | Quale cattedrale gotica ha le guglie più alte di Francia? → Notre-Dame di Rouen | la risposta «La Francia» compare nel testo dell'altra |
| `quiz-curiosita-08` | Quale paese ha il maggior numero di fusi orari? → La Francia | `azzardo#272` | Quanti paesi confinano con Francia? → 8 | la risposta «La Francia» compare nel testo dell'altra |
| `quiz-curiosita-08` | Quale paese ha il maggior numero di fusi orari? → La Francia | `azzardo#332` | Quanti milioni di abitanti ha Francia? → 68 | la risposta «La Francia» compare nel testo dell'altra |
| `quiz-curiosita-09` | Quale pianta è famosa per la crescita molto rapida? → Il bambù | `tf-curiosita-06` | Il bambù è una delle piante dalla crescita più rapida. → VERO | la risposta «Il bambù» compare nel testo dell'altra |
| `quiz-curiosita-09` | Quale pianta è famosa per la crescita molto rapida? → Il bambù | `tf-natura-natura-11` | Il bambù è una pianta che cresce molto lentamente. → FALSO | la risposta «Il bambù» compare nel testo dell'altra |
| `quiz-curiosita-13` | Quanti giorni ha un anno bisestile? → 366 | `tf-curiosita-11` | Un anno bisestile ha 366 giorni. → VERO | la risposta «366» compare nel testo dell'altra |
| `quiz-curiosita-14` | Quale colore si ottiene mescolando blu e giallo? → Il verde | `tf-natura-natura-15` | Il Sahara era una savana verde migliaia di anni fa. → VERO | la risposta «Il verde» compare nel testo dell'altra |
| `quiz-curiosita-15` | Qual è il pianeta più grande del sistema solare? → Giove | `spiaggia-scienza-difficile-02` | Qual è la luna più grande del sistema solare? → Ganimede | testo simile (Jaccard 0.60) |
| `quiz-curiosita-15` | Qual è il pianeta più grande del sistema solare? → Giove | `spiaggia-curiosita-difficile-01` | Quale pianeta ha il campo magnetico più intenso del sistema solare? → Giove | stessa risposta «Giove» |
| `quiz-curiosita-16` | Quante dita ha una mano umana? → Cinque | `spiaggia-sport-facile-02` | Quanti giocatori per squadra sono in campo nel basket? → Cinque | stessa risposta «Cinque» |
| `quiz-curiosita-18` | Quanto pesa approssimativamente un litro d'acqua? → Un chilogrammo | `tf-curiosita-14` | Un litro d'acqua pesa circa un chilogrammo. → VERO | la risposta «Un chilogrammo» compare nel testo dell'altra |
| `quiz-curiosita-20` | Qual è il numero atomico dell'oro? → 79 | `ah-medium-17` | Quale elemento chimico ha simbolo Au? → Oro | la risposta «Oro» compare nel testo dell'altra |
| `quiz-curiosita-20` | Qual è il numero atomico dell'oro? → 79 | `azzardo#89` | In che anno è avvenuta l'eruzione del Vesuvio che seppellì Pompei? → 79 | stessa risposta «79» |
| `quiz-curiosita-21` | Quale metallo è più prezioso dell'oro? → Il rodio | `tf-curiosita-18` | Il rodio è più prezioso dell'oro. → VERO | la risposta «Il rodio» compare nel testo dell'altra |
| `quiz-curiosita-21` | Quale metallo è più prezioso dell'oro? → Il rodio | `ah-medium-17` | Quale elemento chimico ha simbolo Au? → Oro | la risposta «Oro» compare nel testo dell'altra |
| `quiz-curiosita-22` | Qual è l'oceano più profondo in media? → Il Pacifico | `tf-geografia-viaggi-22` | Il Canale di Panama collega l'Atlantico al Pacifico. → VERO | la risposta «Il Pacifico» compare nel testo dell'altra |
| `quiz-curiosita-23` | Quanti cromosomi ha una cellula umana? → 46 | `azzardo#355` | Quanti milioni di abitanti ha Argentina? → 46 | stessa risposta «46» |
| `quiz-curiosita-24` | Quale Paese ha il maggior numero di isole al mondo? → La Svezia | `azzardo#283` | Quanti paesi confinano con Svezia? → 2 | la risposta «La Svezia» compare nel testo dell'altra |
| `quiz-curiosita-24` | Quale Paese ha il maggior numero di isole al mondo? → La Svezia | `azzardo#337` | Quanti milioni di abitanti ha Svezia? → 11 | la risposta «La Svezia» compare nel testo dell'altra |
| `quiz-curiosita-27` | Quante ossa ha in media lo scheletro di un adulto? → 206 | `ah-hard-27` | Quante ossa ha il corpo umano adulto? → 206 | gruppo comune «ossa-corpo-adulto» (gruppo) |
| `quiz-curiosita-27` | Quante ossa ha in media lo scheletro di un adulto? → 206 | `spiaggia-scienza-facile-01` | Quante ossa ha il corpo di un adulto? → 206 | gruppo comune «ossa-corpo-adulto» (gruppo) |
| `tf-curiosita-10` | La Grande Muraglia cinese è visibile a occhio nudo dalla Luna. → FALSO | `quiz-scienza-spazio-01` | Qual è il satellite naturale della Terra? → La Luna | la risposta «La Luna» compare nel testo dell'altra |
| `tf-curiosita-17` | La Torre Eiffel fu costruita per l'Esposizione universale del 1889. → VERO | `quiz-arte-architettura-02` | Quale ingegnere ha progettato la Torre Eiffel? → Gustave Eiffel | entità comuni: eiffel, torre |
| `tf-curiosita-17` | La Torre Eiffel fu costruita per l'Esposizione universale del 1889. → VERO | `quiz-geografia-viaggi-01` | Quale monumento simbolo di Parigi è una torre di ferro? → La Torre Eiffel | la risposta «La Torre Eiffel» compare nel testo dell'altra |
| `tf-curiosita-17` | La Torre Eiffel fu costruita per l'Esposizione universale del 1889. → VERO | `tf-geografia-viaggi-17` | La Torre Eiffel si trova a Londra. → FALSO | entità comuni: eiffel, torre |
| `tf-curiosita-17` | La Torre Eiffel fu costruita per l'Esposizione universale del 1889. → VERO | `spiaggia-arte-facile-02` | In quale città si trova la Torre Eiffel? → Parigi | entità comuni: eiffel, torre |
| `tf-curiosita-17` | La Torre Eiffel fu costruita per l'Esposizione universale del 1889. → VERO | `azzardo#14` | Qual è l'anno di nascita di Charlie Chaplin? → 1889 | la risposta «1889» compare nel testo dell'altra |
| `tf-curiosita-17` | La Torre Eiffel fu costruita per l'Esposizione universale del 1889. → VERO | `timeline#61` | Inaugurazione della Torre Eiffel | entità comuni: eiffel, torre |
| `tf-curiosita-18` | Il rodio è più prezioso dell'oro. → VERO | `ah-medium-17` | Quale elemento chimico ha simbolo Au? → Oro | la risposta «Oro» compare nel testo dell'altra |
| `quiz-tv-tv-01` | Quale conduttore ha legato il suo nome al Festival di Sanremo per molti anni? → Pippo Baudo | `spiaggia-tv-facile-02` | In quale città si tiene il Festival della canzone italiana? → Sanremo | la risposta «Sanremo» compare nel testo dell'altra |
| `quiz-tv-tv-01` | Quale conduttore ha legato il suo nome al Festival di Sanremo per molti anni? → Pippo Baudo | `spiaggia-tv-media-02` | Quale conduttore ha guidato il Festival di Sanremo 2024? → Amadeus | entità comuni: festival, sanremo |
| `quiz-tv-tv-01` | Quale conduttore ha legato il suo nome al Festival di Sanremo per molti anni? → Pippo Baudo | `timeline#42` | Prima edizione del Festival di Sanremo | entità comuni: festival, sanremo |
| `quiz-arte-architettura-01` | Quale materiale rivoluzionò l'architettura dell'Ottocento permettendo grandi luci? → Il ferro | `quiz-geografia-viaggi-01` | Quale monumento simbolo di Parigi è una torre di ferro? → La Torre Eiffel | la risposta «Il ferro» compare nel testo dell'altra |
| `quiz-arte-architettura-02` | Quale ingegnere ha progettato la Torre Eiffel? → Gustave Eiffel | `quiz-geografia-viaggi-01` | Quale monumento simbolo di Parigi è una torre di ferro? → La Torre Eiffel | la risposta «La Torre Eiffel» compare nel testo dell'altra |
| `quiz-arte-architettura-02` | Quale ingegnere ha progettato la Torre Eiffel? → Gustave Eiffel | `tf-geografia-viaggi-17` | La Torre Eiffel si trova a Londra. → FALSO | entità comuni: eiffel, torre |
| `quiz-arte-architettura-02` | Quale ingegnere ha progettato la Torre Eiffel? → Gustave Eiffel | `spiaggia-arte-facile-02` | In quale città si trova la Torre Eiffel? → Parigi | entità comuni: eiffel, torre |
| `quiz-arte-architettura-02` | Quale ingegnere ha progettato la Torre Eiffel? → Gustave Eiffel | `timeline#61` | Inaugurazione della Torre Eiffel | entità comuni: eiffel, torre |
| `quiz-arte-architettura-03` | Quale monumento romano era un anfiteatro per i gladiatori? → Il Colosseo | `tf-geografia-viaggi-16` | Il Colosseo è una delle mete turistiche più visitate d'Italia. → VERO | la risposta «Il Colosseo» compare nel testo dell'altra |
| `quiz-arte-architettura-03` | Quale monumento romano era un anfiteatro per i gladiatori? → Il Colosseo | `spiaggia-storia-media-01` | Sotto quale imperatore romano iniziò la costruzione del Colosseo? → Vespasiano | la risposta «Il Colosseo» compare nel testo dell'altra |
| `quiz-arte-architettura-06` | Quale architetto ha progettato il Padiglione di Barcellona? → Mies van der Rohe | `quiz-geografia-viaggi-06` | Quale città spagnola è celebre per la Sagrada Família? → Barcellona | la risposta «Barcellona» compare nel testo dell'altra |
| `quiz-arte-architettura-08` | Quale grattacielo di New York fu il più alto del mondo negli anni Trenta? → L'Empire State Building | `quiz-arte-architettura-11` | Quale architetto ha progettato il Museo Guggenheim di New York? → Frank Lloyd Wright | entità comuni: new, york |
| `quiz-arte-architettura-08` | Quale grattacielo di New York fu il più alto del mondo negli anni Trenta? → L'Empire State Building | `spiaggia-politica-mediofacile-01` | In quale città ha sede principale l'ONU? → New York | la risposta «New York» compare nel testo dell'altra |
| `quiz-arte-architettura-08` | Quale grattacielo di New York fu il più alto del mondo negli anni Trenta? → L'Empire State Building | `timeline#63` | Apre il Museum of Modern Art di New York | entità comuni: new, york |
| `quiz-arte-architettura-08` | Quale grattacielo di New York fu il più alto del mondo negli anni Trenta? → L'Empire State Building | `timeline#172` | Inaugurazione dell'Empire State Building | la risposta «L'Empire State Building» compare nel testo dell'altra |
| `quiz-arte-architettura-08` | Quale grattacielo di New York fu il più alto del mondo negli anni Trenta? → L'Empire State Building | `timeline#173` | Apre il Guggenheim Museum di New York | entità comuni: new, york |
| `quiz-arte-architettura-11` | Quale architetto ha progettato il Museo Guggenheim di New York? → Frank Lloyd Wright | `spiaggia-arte-mediodifficile-01` | Chi ha progettato il museo Guggenheim di Bilbao? → Frank Gehry | entità comuni: frank, guggenheim |
| `quiz-arte-architettura-11` | Quale architetto ha progettato il Museo Guggenheim di New York? → Frank Lloyd Wright | `spiaggia-politica-mediofacile-01` | In quale città ha sede principale l'ONU? → New York | la risposta «New York» compare nel testo dell'altra |
| `quiz-arte-architettura-11` | Quale architetto ha progettato il Museo Guggenheim di New York? → Frank Lloyd Wright | `timeline#63` | Apre il Museum of Modern Art di New York | gruppo comune «new-york-musei» (gruppo) |
| `quiz-arte-architettura-11` | Quale architetto ha progettato il Museo Guggenheim di New York? → Frank Lloyd Wright | `timeline#173` | Apre il Guggenheim Museum di New York | gruppo comune «new-york-musei» (gruppo) |
| `quiz-lingua-letteratura-01` | Quale scrittore ha creato il personaggio di Sherlock Holmes? → Arthur Conan Doyle | `quiz-cinema-serie-tv-04` | Quale serie britannica racconta le indagini di Holmes e Watson nella Londra moderna? → Sherlock | la risposta «Sherlock» compare nel testo dell'altra |
| `quiz-lingua-letteratura-01` | Quale scrittore ha creato il personaggio di Sherlock Holmes? → Arthur Conan Doyle | `azzardo#206` | Qual è l'anno di nascita di Arthur Conan Doyle? → 1859 | la risposta «Arthur Conan Doyle» compare nel testo dell'altra |
| `quiz-lingua-lingua-03` | Quale parte della frase indica l'azione? → Il verbo | `tf-lingua-lingua-15` | Il predicato nominale è formato dal verbo essere più un nome o un aggettivo. → VERO | la risposta «Il verbo» compare nel testo dell'altra |
| `quiz-geografia-viaggi-01` | Quale monumento simbolo di Parigi è una torre di ferro? → La Torre Eiffel | `tf-geografia-viaggi-17` | La Torre Eiffel si trova a Londra. → FALSO | la risposta «La Torre Eiffel» compare nel testo dell'altra |
| `quiz-geografia-viaggi-01` | Quale monumento simbolo di Parigi è una torre di ferro? → La Torre Eiffel | `spiaggia-arte-facile-02` | In quale città si trova la Torre Eiffel? → Parigi | la risposta «La Torre Eiffel» compare nel testo dell'altra |
| `quiz-geografia-viaggi-01` | Quale monumento simbolo di Parigi è una torre di ferro? → La Torre Eiffel | `timeline#61` | Inaugurazione della Torre Eiffel | la risposta «La Torre Eiffel» compare nel testo dell'altra |
| `quiz-geografia-viaggi-02` | Quale monumento italiano è una torre pendente meta di turisti? → La Torre di Pisa | `tf-arte-architettura-14` | La Torre di Pisa è un campanile. → VERO | la risposta «La Torre di Pisa» compare nel testo dell'altra |
| `quiz-geografia-viaggi-03` | Quale città è famosa per i canali e le gondole? → Venezia | `tf-tv-spettacolo-12` | La Biennale di Venezia riguarda solo la pittura. → FALSO | la risposta «Venezia» compare nel testo dell'altra |
| `quiz-geografia-viaggi-06` | Quale città spagnola è celebre per la Sagrada Família? → Barcellona | `tf-arte-architettura-17` | La Sagrada Família è opera di Antoni Gaudí. → VERO | entità comuni: fam, sagrada |
| `quiz-geografia-viaggi-08` | Quale città europea è nota per il Ponte Carlo e il castello? → Praga | `azzardo#167` | In che anno è avvenuta la Primavera di Praga? → 1968 | la risposta «Praga» compare nel testo dell'altra |
| `quiz-geografia-viaggi-09` | Quale isola italiana è meta di turismo vulcanico con l'Etna? → La Sicilia | `spiaggia-geografia-mediofacile-02` | Qual è l'isola più grande del Mediterraneo? → La Sicilia | gruppo comune «sicilia» (gruppo) |
| `quiz-scienza-spazio-01` | Qual è il satellite naturale della Terra? → La Luna | `quiz-scienza-spazio-03` | Quale agenzia spaziale portò l'uomo sulla Luna nel 1969? → La NASA | la risposta «La Luna» compare nel testo dell'altra |
| `quiz-scienza-spazio-01` | Qual è il satellite naturale della Terra? → La Luna | `tf-scienza-spazio-11` | La Luna è più grande della Terra. → FALSO | la risposta «La Luna» compare nel testo dell'altra |
| `quiz-scienza-spazio-01` | Qual è il satellite naturale della Terra? → La Luna | `tf-scienza-spazio-14` | Un'eclissi solare avviene quando la Luna si frappone tra Sole e Terra. → VERO | la risposta «La Luna» compare nel testo dell'altra |
| `quiz-scienza-spazio-01` | Qual è il satellite naturale della Terra? → La Luna | `ah-easy-06` | Su quale pianeta viviamo? → Terra | la risposta «Terra» compare nel testo dell'altra |
| `quiz-scienza-spazio-01` | Qual è il satellite naturale della Terra? → La Luna | `spiaggia-scienza-difficile-02` | Qual è la luna più grande del sistema solare? → Ganimede | la risposta «La Luna» compare nel testo dell'altra |
| `quiz-scienza-spazio-01` | Qual è il satellite naturale della Terra? → La Luna | `azzardo#62` | In che anno l'uomo è sbarcato sulla Luna? → 1969 | la risposta «La Luna» compare nel testo dell'altra |
| `quiz-scienza-spazio-01` | Qual è il satellite naturale della Terra? → La Luna | `timeline#23` | Sbarco dell'uomo sulla Luna | la risposta «La Luna» compare nel testo dell'altra |
| `quiz-scienza-spazio-02` | Quale pianeta è noto come pianeta rosso? → Marte | `quiz-scienza-spazio-07` | Quale missione portò per la prima volta un rover su Marte nel 1997? → Pathfinder | la risposta «Marte» compare nel testo dell'altra |
| `quiz-scienza-spazio-03` | Quale agenzia spaziale portò l'uomo sulla Luna nel 1969? → La NASA | `azzardo#62` | In che anno l'uomo è sbarcato sulla Luna? → 1969 | la risposta «1969» compare nel testo dell'altra |
| `quiz-scienza-spazio-03` | Quale agenzia spaziale portò l'uomo sulla Luna nel 1969? → La NASA | `azzardo#111` | Qual è l'anno di nascita di Jennifer Lopez? → 1969 | la risposta «1969» compare nel testo dell'altra |
| `quiz-scienza-spazio-03` | Quale agenzia spaziale portò l'uomo sulla Luna nel 1969? → La NASA | `azzardo#113` | Qual è l'anno di nascita di Jay-Z? → 1969 | la risposta «1969» compare nel testo dell'altra |
| `quiz-scienza-spazio-03` | Quale agenzia spaziale portò l'uomo sulla Luna nel 1969? → La NASA | `azzardo#215` | In che anno è uscita Space Oddity di David Bowie? → 1969 | la risposta «1969» compare nel testo dell'altra |
| `quiz-scienza-spazio-04` | Qual è la stella più vicina alla Terra dopo il Sole? → Proxima Centauri | `tf-scienza-spazio-12` | La luce del Sole impiega circa otto minuti a raggiungere la Terra. → VERO | entità comuni: sole, terra |
| `quiz-scienza-spazio-04` | Qual è la stella più vicina alla Terra dopo il Sole? → Proxima Centauri | `tf-scienza-spazio-14` | Un'eclissi solare avviene quando la Luna si frappone tra Sole e Terra. → VERO | entità comuni: sole, terra |
| `quiz-scienza-spazio-04` | Qual è la stella più vicina alla Terra dopo il Sole? → Proxima Centauri | `ah-easy-06` | Su quale pianeta viviamo? → Terra | la risposta «Terra» compare nel testo dell'altra |
| `quiz-scienza-spazio-06` | Come si chiama la galassia in cui si trova il sistema solare? → La Via Lattea | `tf-scienza-spazio-15` | Il buco nero al centro della Via Lattea si chiama Sagittarius A*. → VERO | la risposta «La Via Lattea» compare nel testo dell'altra |
| `quiz-scienza-spazio-07` | Quale missione portò per la prima volta un rover su Marte nel 1997? → Pathfinder | `spiaggia-anime-mediodifficile-01` | In quale anno è iniziata la serializzazione di One Piece? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `quiz-scienza-spazio-07` | Quale missione portò per la prima volta un rover su Marte nel 1997? → Pathfinder | `azzardo#123` | In che anno è uscita Torn di Natalie Imbruglia? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `quiz-scienza-spazio-07` | Quale missione portò per la prima volta un rover su Marte nel 1997? → Pathfinder | `azzardo#238` | In che anno è uscita Paranoid Android di Radiohead? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `quiz-scienza-spazio-07` | Quale missione portò per la prima volta un rover su Marte nel 1997? → Pathfinder | `azzardo#239` | In che anno è uscita Song 2 di Blur? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `quiz-scienza-spazio-08` | Qual è il nome del telescopio spaziale lanciato nel 2021? → James Webb | `azzardo#149` | In che anno è uscita Drivers License di Olivia Rodrigo? → 2021 | la risposta «2021» compare nel testo dell'altra |
| `quiz-natura-natura-06` | Quale biome è caratterizzato da permafrost e vegetazione bassa? → La tundra | `tf-natura-natura-17` | La tundra si trova solo nell'emisfero australe. → FALSO | la risposta «La tundra» compare nel testo dell'altra |
| `quiz-natura-natura-09` | Quale accordo internazionale del 1997 riguarda la riduzione dei gas serra? → Il protocollo di Kyoto | `spiaggia-anime-mediodifficile-01` | In quale anno è iniziata la serializzazione di One Piece? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `quiz-natura-natura-09` | Quale accordo internazionale del 1997 riguarda la riduzione dei gas serra? → Il protocollo di Kyoto | `azzardo#123` | In che anno è uscita Torn di Natalie Imbruglia? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `quiz-natura-natura-09` | Quale accordo internazionale del 1997 riguarda la riduzione dei gas serra? → Il protocollo di Kyoto | `azzardo#238` | In che anno è uscita Paranoid Android di Radiohead? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `quiz-natura-natura-09` | Quale accordo internazionale del 1997 riguarda la riduzione dei gas serra? → Il protocollo di Kyoto | `azzardo#239` | In che anno è uscita Song 2 di Blur? → 1997 | la risposta «1997» compare nel testo dell'altra |
| `quiz-politica-attualità-05` | Quale accordo internazionale del 2015 riguarda il clima? → L'accordo di Parigi | `tf-politica-attualità-20` | L'accordo di Parigi fissa un obiettivo di limitazione del riscaldamento globale. → VERO | la risposta «L'accordo di Parigi» compare nel testo dell'altra |
| `quiz-politica-attualità-05` | Quale accordo internazionale del 2015 riguarda il clima? → L'accordo di Parigi | `azzardo#144` | In che anno è uscita Hello di Adele? → 2015 | la risposta «2015» compare nel testo dell'altra |
| `quiz-politica-attualità-05` | Quale accordo internazionale del 2015 riguarda il clima? → L'accordo di Parigi | `azzardo#172` | In che anno è avvenuto l'attentato al Bataclan? → 2015 | la risposta «2015» compare nel testo dell'altra |
| `quiz-politica-attualità-06` | Quale organizzazione raccoglie i dati sanitari globali? → L'OMS | `tf-politica-attualità-24` | L'OMS ha sede a Ginevra. → VERO | la risposta «L'OMS» compare nel testo dell'altra |
| `quiz-politica-attualità-06` | Quale organizzazione raccoglie i dati sanitari globali? → L'OMS | `azzardo#174` | In che anno l'OMS ha dichiarato la pandemia di COVID-19? → 2020 | la risposta «L'OMS» compare nel testo dell'altra |
| `quiz-politica-attualità-07` | Quale materia prima ha visto forti rincari dopo il 2021? → Il gas naturale | `azzardo#149` | In che anno è uscita Drivers License di Olivia Rodrigo? → 2021 | la risposta «2021» compare nel testo dell'altra |
| `quiz-politica-attualità-10` | Quale indice diffuso dall'ISTAT misura il costo della vita? → L'indice dei prezzi al consumo | `quiz-politica-attualità-13` | Quale istituto italiano produce le statistiche ufficiali del Paese? → L'ISTAT | la risposta «L'ISTAT» compare nel testo dell'altra |
| `quiz-politica-attualità-13` | Quale istituto italiano produce le statistiche ufficiali del Paese? → L'ISTAT | `tf-politica-attualità-27` | L'ISTAT è un'agenzia dell'Unione europea. → FALSO | la risposta «L'ISTAT» compare nel testo dell'altra |
| `quiz-politica-attualità-14` | Quale programma europeo finanzia ricerca e innovazione dal 2021? → Horizon Europe | `azzardo#149` | In che anno è uscita Drivers License di Olivia Rodrigo? → 2021 | la risposta «2021» compare nel testo dell'altra |
| `quiz-cinema-serie-tv-01` | Quale serie italiana racconta le indagini di un prete di paese? → Don Matteo | `tf-cinema-serie-tv-10` | Don Matteo è ambientato a Milano. → FALSO | la risposta «Don Matteo» compare nel testo dell'altra |
| `quiz-cinema-serie-tv-02` | Quale serie animata racconta le vicende della famiglia Simpson? → I Simpson | `tf-cinema-serie-tv-09` | I Simpson sono una serie animata americana. → VERO | la risposta «I Simpson» compare nel testo dell'altra |
| `quiz-cinema-serie-tv-02` | Quale serie animata racconta le vicende della famiglia Simpson? → I Simpson | `timeline#46` | Debutta I Simpson | la risposta «I Simpson» compare nel testo dell'altra |
| `quiz-cinema-serie-tv-03` | Quale serie racconta un gruppo di ragazzi in una cittadina con un mondo parallelo? → Stranger Things | `spiaggia-cinema-media-02` | In quale città è ambientata la serie Stranger Things? → Hawkins | la risposta «Stranger Things» compare nel testo dell'altra |
| `quiz-cinema-serie-tv-03` | Quale serie racconta un gruppo di ragazzi in una cittadina con un mondo parallelo? → Stranger Things | `timeline#159` | Debutta Stranger Things | la risposta «Stranger Things» compare nel testo dell'altra |
| `quiz-tv-spettacolo-01` | Quale arte performativa si svolge su un palco davanti al pubblico? → Il teatro | `quiz-tv-spettacolo-02` | Come si chiama lo spettacolo con musica e canto in un teatro? → L'opera lirica | la risposta «Il teatro» compare nel testo dell'altra |
| `quiz-tv-spettacolo-01` | Quale arte performativa si svolge su un palco davanti al pubblico? → Il teatro | `quiz-tv-spettacolo-03` | Quale premio italiano è dedicato al teatro? → Il premio Ubu | la risposta «Il teatro» compare nel testo dell'altra |
| `quiz-tv-spettacolo-01` | Quale arte performativa si svolge su un palco davanti al pubblico? → Il teatro | `quiz-tv-spettacolo-07` | Quale regista ha fondato il Piccolo Teatro di Milano? → Giorgio Strehler | la risposta «Il teatro» compare nel testo dell'altra |
| `quiz-tv-spettacolo-01` | Quale arte performativa si svolge su un palco davanti al pubblico? → Il teatro | `tf-tv-spettacolo-09` | Il teatro greco era all'aperto. → VERO | la risposta «Il teatro» compare nel testo dell'altra |
| `quiz-tv-spettacolo-01` | Quale arte performativa si svolge su un palco davanti al pubblico? → Il teatro | `tf-tv-spettacolo-13` | Il palcoscenico è la parte del teatro dove si esibiscono gli attori. → VERO | la risposta «Il teatro» compare nel testo dell'altra |
| `quiz-tv-spettacolo-01` | Quale arte performativa si svolge su un palco davanti al pubblico? → Il teatro | `tf-tv-spettacolo-15` | La Scala è un teatro di opera lirica a Milano. → VERO | la risposta «Il teatro» compare nel testo dell'altra |
| `quiz-tv-spettacolo-01` | Quale arte performativa si svolge su un palco davanti al pubblico? → Il teatro | `tf-tv-spettacolo-16` | Il teatro dell'opera di Sydney ha una copertura a forma di vela. → VERO | la risposta «Il teatro» compare nel testo dell'altra |
| `quiz-tv-spettacolo-02` | Come si chiama lo spettacolo con musica e canto in un teatro? → L'opera lirica | `tf-tv-spettacolo-15` | La Scala è un teatro di opera lirica a Milano. → VERO | la risposta «L'opera lirica» compare nel testo dell'altra |
| `quiz-tv-spettacolo-05` | Chi ha scritto la commedia Sei personaggi in cerca d'autore? → Luigi Pirandello | `spiaggia-curiosita-mediofacile-01` | Quante corde ha una chitarra classica? → Sei | la risposta «Sei» compare nel testo dell'altra |
| `quiz-anime-anime-01` | Quale anime del 1995 è stato diretto da Hideaki Anno? → Neon Genesis Evangelion | `azzardo#36` | In che anno è uscita Wonderwall di Oasis? → 1995 | la risposta «1995» compare nel testo dell'altra |
| `quiz-anime-anime-01` | Quale anime del 1995 è stato diretto da Hideaki Anno? → Neon Genesis Evangelion | `azzardo#169` | In che anno sono stati firmati gli accordi di Dayton? → 1995 | la risposta «1995» compare nel testo dell'altra |
| `quiz-anime-anime-01` | Quale anime del 1995 è stato diretto da Hideaki Anno? → Neon Genesis Evangelion | `azzardo#237` | In che anno è uscita Common People di Pulp? → 1995 | la risposta «1995» compare nel testo dell'altra |
| `quiz-anime-anime-02` | Quale studio ha animato Demon Slayer? → Ufotable | `timeline#213` | Debutta Demon Slayer | entità comuni: demon, slayer |
| `quiz-anime-manga-01` | Come si chiama il volume che raccoglie i capitoli di un manga? → Tankobon | `tf-anime-manga-11` | Un tankobon raccoglie più capitoli di un manga. → VERO | la risposta «Tankobon» compare nel testo dell'altra |
| `quiz-anime-manga-02` | Quale manga racconta le avventure di un ninja con una volpe dentro? → Naruto | `spiaggia-anime-media-02` | Come si chiama la volpe a nove code sigillata dentro Naruto? → Kurama | la risposta «Naruto» compare nel testo dell'altra |
| `quiz-anime-manga-02` | Quale manga racconta le avventure di un ninja con una volpe dentro? → Naruto | `timeline#104` | Inizia il manga Naruto | la risposta «Naruto» compare nel testo dell'altra |
| `quiz-anime-manga-04` | Su quale rivista giapponese viene pubblicato One Piece? → Weekly Shonen Jump | `tf-anime-manga-16` | One Piece è pubblicato su Weekly Shonen Jump. → VERO | la risposta «Weekly Shonen Jump» compare nel testo dell'altra |
| `quiz-anime-manga-04` | Su quale rivista giapponese viene pubblicato One Piece? → Weekly Shonen Jump | `spiaggia-anime-facile-01` | Chi è il protagonista di One Piece? → Monkey D. Luffy | entità comuni: one, piece |
| `quiz-anime-manga-04` | Su quale rivista giapponese viene pubblicato One Piece? → Weekly Shonen Jump | `spiaggia-anime-mediodifficile-01` | In quale anno è iniziata la serializzazione di One Piece? → 1997 | entità comuni: one, piece |
| `quiz-anime-manga-04` | Su quale rivista giapponese viene pubblicato One Piece? → Weekly Shonen Jump | `timeline#103` | Inizia il manga One Piece | entità comuni: one, piece |
| `quiz-anime-manga-05` | Chi ha creato il manga Bleach? → Tite Kubo | `quiz-anime-manga-06` | Quale manga racconta le vicende di un ragazzo che diventa uno shinigami? → Bleach | la risposta «Bleach» compare nel testo dell'altra |
| `quiz-anime-manga-09` | Quale autore ha creato il manga 20th Century Boys? → Naoki Urasawa | `tf-anime-manga-18` | Naoki Urasawa è l'autore di Monster. → VERO | la risposta «Naoki Urasawa» compare nel testo dell'altra |
| `quiz-gaming-gaming-01` | Quale gioco è ambientato nel regno di Hyrule? → The Legend of Zelda | `spiaggia-musica-media-02` | Quale album dei Pink Floyd del 1973 contiene Money? → The Dark Side of the Moon | entità comuni: of, the |
| `quiz-gaming-tecnologia-06` | Quale algoritmo di crittografia asimmetrica usa una coppia di chiavi? → RSA | `spiaggia-gaming-difficile-02` | Quale algoritmo asimmetrico è alla base della maggior parte dei certificati HTTPS? → RSA | gruppo comune «rsa» (gruppo) |
| `tf-arte-architettura-18` | La cupola del Pantheon di Roma è chiusa da vetrate. → FALSO | `ah-easy-01` | Qual è la capitale d'Italia? → Roma | la risposta «Roma» compare nel testo dell'altra |
| `tf-arte-architettura-18` | La cupola del Pantheon di Roma è chiusa da vetrate. → FALSO | `spiaggia-politica-facile-01` | In quale città ha sede il Parlamento italiano? → Roma | la risposta «Roma» compare nel testo dell'altra |
| `tf-arte-architettura-20` | La cupola di San Pietro è opera di Michelangelo. → VERO | `spiaggia-arte-facile-01` | Chi ha scolpito il David di Firenze? → Michelangelo | la risposta «Michelangelo» compare nel testo dell'altra |
| `tf-arte-architettura-20` | La cupola di San Pietro è opera di Michelangelo. → VERO | `spiaggia-arte-difficile-02` | Quale architetto ha progettato la cupola di San Pietro a Roma? → Michelangelo | la risposta «Michelangelo» compare nel testo dell'altra |
| `tf-arte-architettura-20` | La cupola di San Pietro è opera di Michelangelo. → VERO | `timeline#169` | Bernini completa il colonnato di San Pietro | entità comuni: pietro, san |
| `tf-geografia-viaggi-17` | La Torre Eiffel si trova a Londra. → FALSO | `spiaggia-arte-facile-02` | In quale città si trova la Torre Eiffel? → Parigi | entità comuni: eiffel, torre |
| `tf-geografia-viaggi-17` | La Torre Eiffel si trova a Londra. → FALSO | `timeline#61` | Inaugurazione della Torre Eiffel | entità comuni: eiffel, torre |
| `tf-geografia-viaggi-21` | Il Machu Picchu si trova in Perù. → VERO | `tf-geografia-viaggi-29` | Il Machu Picchu è stato costruito dai Maya. → FALSO | gruppo comune «machu-picchu» (gruppo) |
| `tf-geografia-viaggi-22` | Il Canale di Panama collega l'Atlantico al Pacifico. → VERO | `spiaggia-tv-mediofacile-01` | Quale rete trasmette Striscia la notizia? → Canale 5 | la risposta «Canale 5» compare nel testo dell'altra |
| `tf-scienza-spazio-10` | Il sistema solare ha otto pianeti. → VERO | `spiaggia-scienza-facile-02` | Quanti pianeti compongono il sistema solare? → Otto | la risposta «Otto» compare nel testo dell'altra |
| `tf-scienza-spazio-11` | La Luna è più grande della Terra. → FALSO | `tf-scienza-spazio-14` | Un'eclissi solare avviene quando la Luna si frappone tra Sole e Terra. → VERO | entità comuni: luna, terra |
| `tf-scienza-spazio-11` | La Luna è più grande della Terra. → FALSO | `ah-easy-06` | Su quale pianeta viviamo? → Terra | la risposta «Terra» compare nel testo dell'altra |
| `tf-scienza-spazio-12` | La luce del Sole impiega circa otto minuti a raggiungere la Terra. → VERO | `tf-scienza-spazio-14` | Un'eclissi solare avviene quando la Luna si frappone tra Sole e Terra. → VERO | entità comuni: sole, terra |
| `tf-scienza-spazio-12` | La luce del Sole impiega circa otto minuti a raggiungere la Terra. → VERO | `ah-easy-06` | Su quale pianeta viviamo? → Terra | la risposta «Terra» compare nel testo dell'altra |
| `tf-scienza-spazio-12` | La luce del Sole impiega circa otto minuti a raggiungere la Terra. → VERO | `spiaggia-scienza-facile-02` | Quanti pianeti compongono il sistema solare? → Otto | la risposta «Otto» compare nel testo dell'altra |
| `tf-scienza-spazio-14` | Un'eclissi solare avviene quando la Luna si frappone tra Sole e Terra. → VERO | `ah-easy-06` | Su quale pianeta viviamo? → Terra | la risposta «Terra» compare nel testo dell'altra |
| `tf-cibo-gastronomia-19` | La cottura sous vide usa temperature molto alte. → FALSO | `spiaggia-cibo-difficile-02` | Quale tecnica di cottura sottovuoto a bassa temperatura prende il nome dal suo inventore? → La sous-vide | la risposta «La sous-vide» compare nel testo dell'altra |
| `tf-politica-attualità-20` | L'accordo di Parigi fissa un obiettivo di limitazione del riscaldamento globale. → VERO | `spiaggia-arte-facile-02` | In quale città si trova la Torre Eiffel? → Parigi | la risposta «Parigi» compare nel testo dell'altra |
| `tf-politica-attualità-21` | La Banca centrale europea ha sede a Londra. → FALSO | `spiaggia-politica-media-02` | Quale istituzione europea ha sede a Francoforte? → La Banca centrale europea | la risposta «La Banca centrale europea» compare nel testo dell'altra |
| `tf-politica-attualità-28` | La Banca centrale europea ha il compito di mantenere la stabilità dei prezzi. → VERO | `spiaggia-politica-media-02` | Quale istituzione europea ha sede a Francoforte? → La Banca centrale europea | la risposta «La Banca centrale europea» compare nel testo dell'altra |
| `tf-cinema-serie-tv-16` | The Wire racconta il mondo della finanza di Wall Street. → FALSO | `azzardo#84` | In che anno è crollata la Borsa di Wall Street? → 1929 | entità comuni: street, wall |
| `tf-lingua-lingua-16` | L'italiano ha sette modi verbali. → VERO | `spiaggia-politica-facile-02` | Quanti Paesi fanno parte del G7? → Sette | la risposta «Sette» compare nel testo dell'altra |
| `tf-lingua-lingua-16` | L'italiano ha sette modi verbali. → VERO | `spiaggia-curiosita-facile-01` | Quanti colori ha l'arcobaleno secondo la tradizione? → Sette | la risposta «Sette» compare nel testo dell'altra |
| `ah-easy-01` | Qual è la capitale d'Italia? → Roma | `quiz-curiosita-40` | In quale anno è entrata in servizio la prima linea della metropolitana di Roma? → 1955 | la risposta «Roma» compare nel testo dell'altra |
| `ah-easy-01` | Qual è la capitale d'Italia? → Roma | `spiaggia-storia-mediofacile-01` | In che anno Roma divenne capitale d'Italia? → 1871 | la risposta «Roma» compare nel testo dell'altra |
| `ah-easy-01` | Qual è la capitale d'Italia? → Roma | `spiaggia-storia-mediodifficile-01` | Chi fu il primo imperatore di Roma? → Augusto | la risposta «Roma» compare nel testo dell'altra |
| `ah-easy-01` | Qual è la capitale d'Italia? → Roma | `spiaggia-sport-mediodifficile-01` | In quale anno si tennero le Olimpiadi di Roma? → 1960 | la risposta «Roma» compare nel testo dell'altra |
| `ah-easy-01` | Qual è la capitale d'Italia? → Roma | `spiaggia-arte-difficile-02` | Quale architetto ha progettato la cupola di San Pietro a Roma? → Michelangelo | la risposta «Roma» compare nel testo dell'altra |
| `ah-easy-01` | Qual è la capitale d'Italia? → Roma | `spiaggia-politica-facile-01` | In quale città ha sede il Parlamento italiano? → Roma | stessa risposta «Roma» |
| `ah-easy-01` | Qual è la capitale d'Italia? → Roma | `azzardo#75` | In che anno è stato firmato il Trattato di Roma? → 1957 | la risposta «Roma» compare nel testo dell'altra |
| `ah-easy-01` | Qual è la capitale d'Italia? → Roma | `azzardo#90` | In che anno è avvenuto l'incendio di Roma di Nerone? → 64 | la risposta «Roma» compare nel testo dell'altra |
| `ah-easy-01` | Qual è la capitale d'Italia? → Roma | `azzardo#247` | In che anno è avvenuto il Sacco di Roma? → 1527 | la risposta «Roma» compare nel testo dell'altra |
| `ah-easy-01` | Qual è la capitale d'Italia? → Roma | `azzardo#260` | In che anno è avvenuta la Marcia su Roma? → 1922 | la risposta «Roma» compare nel testo dell'altra |
| `ah-easy-01` | Qual è la capitale d'Italia? → Roma | `timeline#30` | Olimpiadi di Roma | la risposta «Roma» compare nel testo dell'altra |
| `ah-easy-01` | Qual è la capitale d'Italia? → Roma | `timeline#116` | Presa di Roma | la risposta «Roma» compare nel testo dell'altra |
| `ah-easy-01` | Qual è la capitale d'Italia? → Roma | `timeline#178` | Trattato di Roma, nasce la CEE | la risposta «Roma» compare nel testo dell'altra |
| `ah-easy-01` | Qual è la capitale d'Italia? → Roma | `timeline#183` | Firmato lo Statuto di Roma | la risposta «Roma» compare nel testo dell'altra |
| `ah-easy-02` | Quanti giorni ha una settimana? → 7 | `azzardo#285` | Quanti paesi confinano con Polonia? → 7 | stessa risposta «7» |
| `ah-easy-02` | Quanti giorni ha una settimana? → 7 | `azzardo#288` | Quanti paesi confinano con Ungheria? → 7 | stessa risposta «7» |
| `ah-easy-02` | Quanti giorni ha una settimana? → 7 | `azzardo#327` | Quanti paesi confinano con Iran? → 7 | stessa risposta «7» |
| `ah-easy-02` | Quanti giorni ha una settimana? → 7 | `azzardo#329` | Quanti paesi confinano con Algeria? → 7 | stessa risposta «7» |
| `ah-easy-04` | Quanto fa 2 + 2? → 4 | `ah-medium-13` | Quante corde ha un violino? → 4 | stessa risposta «4» |
| `ah-easy-04` | Quanto fa 2 + 2? → 4 | `azzardo#278` | Quanti paesi confinano con Belgio? → 4 | stessa risposta «4» |
| `ah-easy-04` | Quanto fa 2 + 2? → 4 | `azzardo#286` | Quanti paesi confinano con Cechia? → 4 | stessa risposta «4» |
| `ah-easy-04` | Quanto fa 2 + 2? → 4 | `azzardo#289` | Quanti paesi confinano con Slovenia? → 4 | stessa risposta «4» |
| `ah-easy-04` | Quanto fa 2 + 2? → 4 | `azzardo#294` | Quanti paesi confinano con Grecia? → 4 | stessa risposta «4» |
| `ah-easy-04` | Quanto fa 2 + 2? → 4 | `azzardo#295` | Quanti paesi confinano con Albania? → 4 | stessa risposta «4» |
| `ah-easy-04` | Quanto fa 2 + 2? → 4 | `azzardo#312` | Quanti paesi confinano con Guatemala? → 4 | stessa risposta «4» |
| `ah-easy-04` | Quanto fa 2 + 2? → 4 | `azzardo#326` | Quanti paesi confinano con Turkmenistan? → 4 | stessa risposta «4» |
| `ah-easy-06` | Su quale pianeta viviamo? → Terra | `spiaggia-geografia-facile-02` | Qual è l'oceano più esteso della Terra? → L'oceano Pacifico | la risposta «Terra» compare nel testo dell'altra |
| `ah-easy-08` | Quanti mesi ha un anno? → 12 | `azzardo#344` | Quanti milioni di abitanti ha Belgio? → 12 | stessa risposta «12» |
| `ah-medium-13` | Quante corde ha un violino? → 4 | `azzardo#278` | Quanti paesi confinano con Belgio? → 4 | stessa risposta «4» |
| `ah-medium-13` | Quante corde ha un violino? → 4 | `azzardo#286` | Quanti paesi confinano con Cechia? → 4 | stessa risposta «4» |
| `ah-medium-13` | Quante corde ha un violino? → 4 | `azzardo#289` | Quanti paesi confinano con Slovenia? → 4 | stessa risposta «4» |
| `ah-medium-13` | Quante corde ha un violino? → 4 | `azzardo#294` | Quanti paesi confinano con Grecia? → 4 | stessa risposta «4» |
| `ah-medium-13` | Quante corde ha un violino? → 4 | `azzardo#295` | Quanti paesi confinano con Albania? → 4 | stessa risposta «4» |
| `ah-medium-13` | Quante corde ha un violino? → 4 | `azzardo#312` | Quanti paesi confinano con Guatemala? → 4 | stessa risposta «4» |
| `ah-medium-13` | Quante corde ha un violino? → 4 | `azzardo#326` | Quanti paesi confinano con Turkmenistan? → 4 | stessa risposta «4» |
| `ah-medium-17` | Quale elemento chimico ha simbolo Au? → Oro | `ah-hard-29` | Qual è l'elemento chimico con simbolo W? → Tungsteno | testo simile (Jaccard 0.75) |
| `ah-medium-17` | Quale elemento chimico ha simbolo Au? → Oro | `spiaggia-cinema-difficile-01` | Quale film ha vinto la Palma d'oro a Cannes nel 2019? → Parasite | la risposta «Oro» compare nel testo dell'altra |
| `ah-medium-17` | Quale elemento chimico ha simbolo Au? → Oro | `timeline#31` | Il Dream Team vince l'oro olimpico | la risposta «Oro» compare nel testo dell'altra |
| `ah-medium-17` | Quale elemento chimico ha simbolo Au? → Oro | `timeline#41` | Parasite vince la Palma d'Oro | la risposta «Oro» compare nel testo dell'altra |
| `ah-medium-17` | Quale elemento chimico ha simbolo Au? → Oro | `timeline#105` | La città incantata vince l'Orso d'oro | la risposta «Oro» compare nel testo dell'altra |
| `ah-medium-19` | Quante sono le regioni italiane? → 20 | `spiaggia-politica-mediodifficile-02` | Quanti Paesi dell'UE usano l'euro? → 20 | stessa risposta «20» |
| `ah-hard-22` | Chi ha composto la Nona Sinfonia? → Beethoven | `azzardo#190` | Qual è l'anno di nascita di Ludwig van Beethoven? → 1770 | la risposta «Beethoven» compare nel testo dell'altra |
| `ah-hard-22` | Chi ha composto la Nona Sinfonia? → Beethoven | `timeline#51` | Prima della Nona sinfonia di Beethoven | la risposta «Beethoven» compare nel testo dell'altra |
| `ah-hard-24` | Quanti giocatori ha una squadra di rugby in campo? → 15 | `spiaggia-sport-facile-02` | Quanti giocatori per squadra sono in campo nel basket? → Cinque | testo simile (Jaccard 0.60) |
| `ah-hard-27` | Quante ossa ha il corpo umano adulto? → 206 | `spiaggia-scienza-facile-01` | Quante ossa ha il corpo di un adulto? → 206 | gruppo comune «ossa-corpo-adulto» (gruppo) |
| `ah-hard-28` | Qual è l'unità di misura della forza? → Newton | `timeline#18` | Newton pubblica i Principia | gruppo comune «isaac-newton» (gruppo) |
| `quiz-gaming-28` | In quale anno è uscito Super Mario Bros. per NES in Giappone? → 1985 | `azzardo#116` | Qual è l'anno di nascita di Bruno Mars? → 1985 | stessa risposta «1985» |
| `quiz-gaming-28` | In quale anno è uscito Super Mario Bros. per NES in Giappone? → 1985 | `azzardo#231` | In che anno è uscita Take On Me di a-ha? → 1985 | stessa risposta «1985» |
| `quiz-gaming-28` | In quale anno è uscito Super Mario Bros. per NES in Giappone? → 1985 | `azzardo#232` | In che anno è uscita West End Girls di Pet Shop Boys? → 1985 | stessa risposta «1985» |
| `quiz-gaming-28` | In quale anno è uscito Super Mario Bros. per NES in Giappone? → 1985 | `timeline#110` | Nintendo pubblica Mario Bros. | gruppo comune «mario-bros» (gruppo) |
| `quiz-gaming-28` | In quale anno è uscito Super Mario Bros. per NES in Giappone? → 1985 | `timeline#217` | Esce Super Mario Bros. per NES | gruppo comune «mario-bros» (gruppo) |
| `quiz-curiosita-40` | In quale anno è entrata in servizio la prima linea della metropolitana di Roma? → 1955 | `spiaggia-politica-facile-01` | In quale città ha sede il Parlamento italiano? → Roma | la risposta «Roma» compare nel testo dell'altra |
| `quiz-curiosita-40` | In quale anno è entrata in servizio la prima linea della metropolitana di Roma? → 1955 | `azzardo#20` | Qual è l'anno di nascita di Steve Jobs? → 1955 | stessa risposta «1955» |
| `quiz-curiosita-40` | In quale anno è entrata in servizio la prima linea della metropolitana di Roma? → 1955 | `azzardo#21` | Qual è l'anno di nascita di Bill Gates? → 1955 | stessa risposta «1955» |
| `quiz-curiosita-40` | In quale anno è entrata in servizio la prima linea della metropolitana di Roma? → 1955 | `azzardo#95` | Qual è l'anno di nascita di Whoopi Goldberg? → 1955 | stessa risposta «1955» |
| `quiz-curiosita-40` | In quale anno è entrata in servizio la prima linea della metropolitana di Roma? → 1955 | `azzardo#179` | In che anno è nato il Patto di Varsavia? → 1955 | stessa risposta «1955» |
| `quiz-viaggi-40` | Qual è la capitale dell'Austria? → Vienna | `azzardo#80` | In che anno si è tenuto il Congresso di Vienna? → 1815 | la risposta «Vienna» compare nel testo dell'altra |
| `quiz-viaggi-40` | Qual è la capitale dell'Austria? → Vienna | `timeline#6` | Congresso di Vienna | la risposta «Vienna» compare nel testo dell'altra |
| `spiaggia-storia-facile-01` | In che anno è iniziata la Prima guerra mondiale? → 1914 | `azzardo#82` | In che anno è iniziata la Prima guerra mondiale? → 1914 | stessa risposta «1914» |
| `spiaggia-storia-facile-01` | In che anno è iniziata la Prima guerra mondiale? → 1914 | `azzardo#83` | In che anno è finita la Prima guerra mondiale? → 1918 | testo simile (Jaccard 0.60) |
| `spiaggia-storia-facile-01` | In che anno è iniziata la Prima guerra mondiale? → 1914 | `azzardo#256` | In che anno è iniziata la guerra di Crimea? → 1853 | testo simile (Jaccard 0.60) |
| `spiaggia-storia-facile-01` | In che anno è iniziata la Prima guerra mondiale? → 1914 | `azzardo#258` | In che anno è avvenuto l'attentato di Sarajevo? → 1914 | stessa risposta «1914» |
| `spiaggia-storia-facile-01` | In che anno è iniziata la Prima guerra mondiale? → 1914 | `azzardo#270` | In che anno è iniziata la guerra di Corea? → 1950 | testo simile (Jaccard 0.60) |
| `spiaggia-storia-facile-02` | Chi guidò il regime fascista italiano dal 1922? → Benito Mussolini | `azzardo#260` | In che anno è avvenuta la Marcia su Roma? → 1922 | la risposta «1922» compare nel testo dell'altra |
| `spiaggia-storia-mediofacile-01` | In che anno Roma divenne capitale d'Italia? → 1871 | `spiaggia-politica-facile-01` | In quale città ha sede il Parlamento italiano? → Roma | la risposta «Roma» compare nel testo dell'altra |
| `spiaggia-storia-mediofacile-01` | In che anno Roma divenne capitale d'Italia? → 1871 | `azzardo#81` | In che anno è stata proclamata l'unificazione della Germania? → 1871 | stessa risposta «1871» |
| `spiaggia-storia-media-02` | In che anno Cristoforo Colombo arrivò per la prima volta in America? → 1492 | `azzardo#66` | In che anno Colombo arrivò in America? → 1492 | stessa risposta «1492» |
| `spiaggia-storia-media-02` | In che anno Cristoforo Colombo arrivò per la prima volta in America? → 1492 | `azzardo#245` | In che anno è caduto il regno di Granada? → 1492 | stessa risposta «1492» |
| `spiaggia-storia-mediodifficile-01` | Chi fu il primo imperatore di Roma? → Augusto | `spiaggia-politica-facile-01` | In quale città ha sede il Parlamento italiano? → Roma | la risposta «Roma» compare nel testo dell'altra |
| `spiaggia-storia-difficile-01` | Quale dinastia regnò in Russia dal 1613 al 1917? → I Romanov | `azzardo#13` | Qual è l'anno di nascita di John Fitzgerald Kennedy? → 1917 | la risposta «1917» compare nel testo dell'altra |
| `spiaggia-storia-difficile-01` | Quale dinastia regnò in Russia dal 1613 al 1917? → I Romanov | `azzardo#70` | In che anno è scoppiata la Rivoluzione russa? → 1917 | la risposta «1917» compare nel testo dell'altra |
| `spiaggia-storia-difficile-02` | Quale città fu capitale dell'Impero bizantino fino al 1453? → Costantinopoli | `azzardo#241` | In che anno è caduta Costantinopoli? → 1453 | la risposta «Costantinopoli» compare nel testo dell'altra |
| `spiaggia-storia-difficile-02` | Quale città fu capitale dell'Impero bizantino fino al 1453? → Costantinopoli | `azzardo#242` | In che anno è finita la Guerra dei Cent'anni? → 1453 | la risposta «1453» compare nel testo dell'altra |
| `spiaggia-storia-difficile-02` | Quale città fu capitale dell'Impero bizantino fino al 1453? → Costantinopoli | `timeline#114` | Caduta di Costantinopoli | la risposta «Costantinopoli» compare nel testo dell'altra |
| `spiaggia-geografia-facile-01` | Qual è la capitale della Germania? → Berlino | `azzardo#61` | In che anno è caduto il Muro di Berlino? → 1989 | la risposta «Berlino» compare nel testo dell'altra |
| `spiaggia-geografia-facile-01` | Qual è la capitale della Germania? → Berlino | `azzardo#166` | In che anno è stato costruito il Muro di Berlino? → 1961 | la risposta «Berlino» compare nel testo dell'altra |
| `spiaggia-geografia-facile-01` | Qual è la capitale della Germania? → Berlino | `azzardo#257` | In che anno si è tenuta la Conferenza di Berlino? → 1884 | la risposta «Berlino» compare nel testo dell'altra |
| `spiaggia-geografia-facile-01` | Qual è la capitale della Germania? → Berlino | `azzardo#268` | In che anno è iniziato il blocco di Berlino? → 1948 | la risposta «Berlino» compare nel testo dell'altra |
| `spiaggia-geografia-facile-01` | Qual è la capitale della Germania? → Berlino | `timeline#8` | Caduta del Muro di Berlino | la risposta «Berlino» compare nel testo dell'altra |
| `spiaggia-geografia-facile-01` | Qual è la capitale della Germania? → Berlino | `timeline#119` | Costruzione del Muro di Berlino | la risposta «Berlino» compare nel testo dell'altra |
| `spiaggia-geografia-mediofacile-01` | Quale nazione ha per capitale Oslo? → La Norvegia | `azzardo#282` | Quanti paesi confinano con Norvegia? → 3 | la risposta «La Norvegia» compare nel testo dell'altra |
| `spiaggia-geografia-mediofacile-01` | Quale nazione ha per capitale Oslo? → La Norvegia | `azzardo#338` | Quanti milioni di abitanti ha Norvegia? → 5 | la risposta «La Norvegia» compare nel testo dell'altra |
| `spiaggia-scienza-media-01` | Qual è l'unità di misura della potenza nel Sistema Internazionale? → Il watt | `spiaggia-curiosita-mediodifficile-01` | Qual è l'unità di misura della pressione nel Sistema Internazionale? → Il pascal | entità comuni: internazionale, sistema |
| `spiaggia-scienza-mediodifficile-01` | Quale pianeta impiega più tempo a ruotare su sé stesso che a completare un anno? → Venere | `spiaggia-arte-mediofacile-01` | Chi ha dipinto La nascita di Venere? → Botticelli | la risposta «Venere» compare nel testo dell'altra |
| `spiaggia-scienza-mediodifficile-02` | Chi pubblicò la prima tavola periodica degli elementi nel 1869? → Dmitrij Mendeleev | `azzardo#12` | Qual è l'anno di nascita di Mahatma Gandhi? → 1869 | la risposta «1869» compare nel testo dell'altra |
| `spiaggia-scienza-difficile-01` | Quale particella è associata al campo che dà massa alle altre? → Il bosone di Higgs | `timeline#24` | Conferma del bosone di Higgs | gruppo comune «bosone-higgs» (gruppo) |
| `spiaggia-sport-facile-01` | In quale sport si gioca su 18 buche? → Il golf | `azzardo#343` | Quanti milioni di abitanti ha Paesi Bassi? → 18 | la risposta «18» compare nel testo dell'altra |
| `spiaggia-sport-facile-01` | In quale sport si gioca su 18 buche? → Il golf | `timeline#78` | Debutta la Volkswagen Golf | la risposta «Il golf» compare nel testo dell'altra |
| `spiaggia-sport-mediofacile-02` | Quale nazione ha vinto più Mondiali di calcio? → Il Brasile | `azzardo#301` | Quanti paesi confinano con Brasile? → 10 | la risposta «Il Brasile» compare nel testo dell'altra |
| `spiaggia-sport-mediofacile-02` | Quale nazione ha vinto più Mondiali di calcio? → Il Brasile | `azzardo#354` | Quanti milioni di abitanti ha Brasile? → 216 | la risposta «Il Brasile» compare nel testo dell'altra |
| `spiaggia-sport-mediodifficile-01` | In quale anno si tennero le Olimpiadi di Roma? → 1960 | `spiaggia-politica-facile-01` | In quale città ha sede il Parlamento italiano? → Roma | la risposta «Roma» compare nel testo dell'altra |
| `spiaggia-sport-mediodifficile-01` | In quale anno si tennero le Olimpiadi di Roma? → 1960 | `azzardo#18` | Qual è l'anno di nascita di Diego Armando Maradona? → 1960 | stessa risposta «1960» |
| `spiaggia-sport-mediodifficile-02` | Quale club vinse la prima Champions League con questa denominazione, nel 1993? → Il Marsiglia | `azzardo#118` | Qual è l'anno di nascita di Ariana Grande? → 1993 | la risposta «1993» compare nel testo dell'altra |
| `spiaggia-sport-difficile-01` | Chi detiene il record mondiale dei 100 metri piani maschili? → Usain Bolt | `timeline#32` | Usain Bolt stabilisce il record dei 100 metri | la risposta «Usain Bolt» compare nel testo dell'altra |
| `spiaggia-sport-difficile-02` | In quale edizione dei Giochi è debuttato il rugby a sette? → Rio 2016 | `spiaggia-politica-facile-02` | Quanti Paesi fanno parte del G7? → Sette | la risposta «Sette» compare nel testo dell'altra |
| `spiaggia-sport-difficile-02` | In quale edizione dei Giochi è debuttato il rugby a sette? → Rio 2016 | `spiaggia-curiosita-facile-01` | Quanti colori ha l'arcobaleno secondo la tradizione? → Sette | la risposta «Sette» compare nel testo dell'altra |
| `spiaggia-cinema-facile-01` | Chi ha diretto E.T. l'extra-terrestre? → Steven Spielberg | `azzardo#23` | Qual è l'anno di nascita di Steven Spielberg? → 1946 | la risposta «Steven Spielberg» compare nel testo dell'altra |
| `spiaggia-cinema-facile-02` | Quale film del 1993 porta sullo schermo i dinosauri di Hammond? → Jurassic Park | `azzardo#118` | Qual è l'anno di nascita di Ariana Grande? → 1993 | la risposta «1993» compare nel testo dell'altra |
| `spiaggia-cinema-mediofacile-02` | Quale film Pixar del 1995 è il primo lungometraggio interamente in CGI? → Toy Story | `azzardo#36` | In che anno è uscita Wonderwall di Oasis? → 1995 | la risposta «1995» compare nel testo dell'altra |
| `spiaggia-cinema-mediofacile-02` | Quale film Pixar del 1995 è il primo lungometraggio interamente in CGI? → Toy Story | `azzardo#169` | In che anno sono stati firmati gli accordi di Dayton? → 1995 | la risposta «1995» compare nel testo dell'altra |
| `spiaggia-cinema-mediofacile-02` | Quale film Pixar del 1995 è il primo lungometraggio interamente in CGI? → Toy Story | `azzardo#237` | In che anno è uscita Common People di Pulp? → 1995 | la risposta «1995» compare nel testo dell'altra |
| `spiaggia-cinema-media-02` | In quale città è ambientata la serie Stranger Things? → Hawkins | `timeline#159` | Debutta Stranger Things | entità comuni: stranger, things |
| `spiaggia-cinema-difficile-01` | Quale film ha vinto la Palma d'oro a Cannes nel 2019? → Parasite | `azzardo#147` | In che anno è uscita Old Town Road di Lil Nas X? → 2019 | la risposta «2019» compare nel testo dell'altra |
| `spiaggia-cinema-difficile-01` | Quale film ha vinto la Palma d'oro a Cannes nel 2019? → Parasite | `azzardo#148` | In che anno è uscita Blinding Lights di The Weeknd? → 2019 | la risposta «2019» compare nel testo dell'altra |
| `spiaggia-cinema-difficile-01` | Quale film ha vinto la Palma d'oro a Cannes nel 2019? → Parasite | `timeline#41` | Parasite vince la Palma d'Oro | la risposta «Parasite» compare nel testo dell'altra |
| `spiaggia-cinema-difficile-02` | Chi ha composto la colonna sonora di Blade Runner del 1982? → Vangelis | `azzardo#41` | In che anno è uscita Thriller di Michael Jackson? → 1982 | la risposta «1982» compare nel testo dell'altra |
| `spiaggia-cinema-difficile-02` | Chi ha composto la colonna sonora di Blade Runner del 1982? → Vangelis | `azzardo#42` | In che anno è uscita Beat It di Michael Jackson? → 1982 | la risposta «1982» compare nel testo dell'altra |
| `spiaggia-cinema-difficile-02` | Chi ha composto la colonna sonora di Blade Runner del 1982? → Vangelis | `azzardo#55` | In che anno è uscita Africa di Toto? → 1982 | la risposta «1982» compare nel testo dell'altra |
| `spiaggia-tv-facile-01` | Quale rete trasmette il TG1? → Rai 1 | `timeline#43` | Inizio delle trasmissioni Rai | la risposta «Rai 1» compare nel testo dell'altra |
| `spiaggia-tv-facile-02` | In quale città si tiene il Festival della canzone italiana? → Sanremo | `spiaggia-tv-media-02` | Quale conduttore ha guidato il Festival di Sanremo 2024? → Amadeus | la risposta «Sanremo» compare nel testo dell'altra |
| `spiaggia-tv-facile-02` | In quale città si tiene il Festival della canzone italiana? → Sanremo | `timeline#42` | Prima edizione del Festival di Sanremo | la risposta «Sanremo» compare nel testo dell'altra |
| `spiaggia-tv-mediofacile-01` | Quale rete trasmette Striscia la notizia? → Canale 5 | `timeline#10` | Apertura del Canale di Suez | la risposta «Canale 5» compare nel testo dell'altra |
| `spiaggia-tv-mediofacile-01` | Quale rete trasmette Striscia la notizia? → Canale 5 | `timeline#16` | La nave Ever Given blocca il Canale di Suez | la risposta «Canale 5» compare nel testo dell'altra |
| `spiaggia-tv-media-02` | Quale conduttore ha guidato il Festival di Sanremo 2024? → Amadeus | `azzardo#189` | Qual è l'anno di nascita di Wolfgang Amadeus Mozart? → 1756 | la risposta «Amadeus» compare nel testo dell'altra |
| `spiaggia-tv-media-02` | Quale conduttore ha guidato il Festival di Sanremo 2024? → Amadeus | `timeline#42` | Prima edizione del Festival di Sanremo | entità comuni: festival, sanremo |
| `spiaggia-tv-mediodifficile-02` | In quale anno è iniziata in Italia la prima edizione del Grande Fratello? → 2000 | `spiaggia-lingua-media-02` | Quale romanzo di Orwell racconta il regime del Grande Fratello? → 1984 | entità comuni: fratello, grande |
| `spiaggia-tv-mediodifficile-02` | In quale anno è iniziata in Italia la prima edizione del Grande Fratello? → 2000 | `azzardo#126` | In che anno è uscita Bye Bye Bye di NSYNC? → 2000 | stessa risposta «2000» |
| `spiaggia-tv-mediodifficile-02` | In quale anno è iniziata in Italia la prima edizione del Grande Fratello? → 2000 | `azzardo#127` | In che anno è uscita In the End di Linkin Park? → 2000 | stessa risposta «2000» |
| `spiaggia-tv-difficile-01` | In quale anno è andata in onda la prima edizione italiana di X Factor? → 2008 | `azzardo#135` | In che anno è uscita Viva la Vida di Coldplay? → 2008 | stessa risposta «2008» |
| `spiaggia-tv-difficile-01` | In quale anno è andata in onda la prima edizione italiana di X Factor? → 2008 | `azzardo#136` | In che anno è uscita Poker Face di Lady Gaga? → 2008 | stessa risposta «2008» |
| `spiaggia-musica-mediofacile-02` | Quale gruppo britannico ha inciso Yesterday? → I Beatles | `azzardo#37` | In che anno è uscita Hey Jude di The Beatles? → 1968 | la risposta «I Beatles» compare nel testo dell'altra |
| `spiaggia-musica-mediofacile-02` | Quale gruppo britannico ha inciso Yesterday? → I Beatles | `azzardo#38` | In che anno è uscita Let It Be di The Beatles? → 1970 | la risposta «I Beatles» compare nel testo dell'altra |
| `spiaggia-musica-mediofacile-02` | Quale gruppo britannico ha inciso Yesterday? → I Beatles | `azzardo#39` | In che anno è uscita Yesterday di The Beatles? → 1965 | gruppo comune «yesterday» (gruppo) |
| `spiaggia-musica-mediofacile-02` | Quale gruppo britannico ha inciso Yesterday? → I Beatles | `azzardo#213` | In che anno è uscita A Day in the Life di The Beatles? → 1967 | la risposta «I Beatles» compare nel testo dell'altra |
| `spiaggia-musica-mediofacile-02` | Quale gruppo britannico ha inciso Yesterday? → I Beatles | `timeline#54` | I Beatles pubblicano Love Me Do | la risposta «I Beatles» compare nel testo dell'altra |
| `spiaggia-musica-media-02` | Quale album dei Pink Floyd del 1973 contiene Money? → The Dark Side of the Moon | `azzardo#60` | In che anno è uscita Another Brick in the Wall di Pink Floyd? → 1979 | gruppo comune «pink-floyd» (gruppo) |
| `spiaggia-musica-media-02` | Quale album dei Pink Floyd del 1973 contiene Money? → The Dark Side of the Moon | `azzardo#219` | In che anno è uscita Money di Pink Floyd? → 1973 | gruppo comune «pink-floyd» (gruppo) |
| `spiaggia-musica-media-02` | Quale album dei Pink Floyd del 1973 contiene Money? → The Dark Side of the Moon | `azzardo#220` | In che anno è uscita Jolene di Dolly Parton? → 1973 | la risposta «1973» compare nel testo dell'altra |
| `spiaggia-arte-facile-01` | Chi ha scolpito il David di Firenze? → Michelangelo | `spiaggia-arte-difficile-02` | Quale architetto ha progettato la cupola di San Pietro a Roma? → Michelangelo | gruppo comune «michelangelo» (gruppo) |
| `spiaggia-arte-facile-01` | Chi ha scolpito il David di Firenze? → Michelangelo | `azzardo#187` | Qual è l'anno di nascita di Michelangelo Buonarroti? → 1475 | la risposta «Michelangelo» compare nel testo dell'altra |
| `spiaggia-arte-facile-01` | Chi ha scolpito il David di Firenze? → Michelangelo | `timeline#59` | Viene inaugurato il David di Michelangelo | la risposta «Michelangelo» compare nel testo dell'altra |
| `spiaggia-arte-facile-01` | Chi ha scolpito il David di Firenze? → Michelangelo | `timeline#60` | Michelangelo completa la volta della Cappella Sistina | la risposta «Michelangelo» compare nel testo dell'altra |
| `spiaggia-arte-facile-02` | In quale città si trova la Torre Eiffel? → Parigi | `azzardo#255` | In che anno è stato firmato il Trattato di Parigi che chiuse la Rivoluzione americana? → 1783 | la risposta «Parigi» compare nel testo dell'altra |
| `spiaggia-arte-facile-02` | In quale città si trova la Torre Eiffel? → Parigi | `timeline#61` | Inaugurazione della Torre Eiffel | entità comuni: eiffel, torre |
| `spiaggia-arte-mediodifficile-01` | Chi ha progettato il museo Guggenheim di Bilbao? → Frank Gehry | `timeline#174` | Apre il museo Guggenheim di Bilbao | gruppo comune «guggenheim-bilbao» (gruppo) |
| `spiaggia-arte-difficile-02` | Quale architetto ha progettato la cupola di San Pietro a Roma? → Michelangelo | `spiaggia-politica-facile-01` | In quale città ha sede il Parlamento italiano? → Roma | la risposta «Roma» compare nel testo dell'altra |
| `spiaggia-arte-difficile-02` | Quale architetto ha progettato la cupola di San Pietro a Roma? → Michelangelo | `azzardo#187` | Qual è l'anno di nascita di Michelangelo Buonarroti? → 1475 | la risposta «Michelangelo» compare nel testo dell'altra |
| `spiaggia-arte-difficile-02` | Quale architetto ha progettato la cupola di San Pietro a Roma? → Michelangelo | `timeline#59` | Viene inaugurato il David di Michelangelo | la risposta «Michelangelo» compare nel testo dell'altra |
| `spiaggia-arte-difficile-02` | Quale architetto ha progettato la cupola di San Pietro a Roma? → Michelangelo | `timeline#60` | Michelangelo completa la volta della Cappella Sistina | la risposta «Michelangelo» compare nel testo dell'altra |
| `spiaggia-arte-difficile-02` | Quale architetto ha progettato la cupola di San Pietro a Roma? → Michelangelo | `timeline#169` | Bernini completa il colonnato di San Pietro | entità comuni: pietro, san |
| `spiaggia-politica-facile-01` | In quale città ha sede il Parlamento italiano? → Roma | `azzardo#75` | In che anno è stato firmato il Trattato di Roma? → 1957 | la risposta «Roma» compare nel testo dell'altra |
| `spiaggia-politica-facile-01` | In quale città ha sede il Parlamento italiano? → Roma | `azzardo#90` | In che anno è avvenuto l'incendio di Roma di Nerone? → 64 | la risposta «Roma» compare nel testo dell'altra |
| `spiaggia-politica-facile-01` | In quale città ha sede il Parlamento italiano? → Roma | `azzardo#247` | In che anno è avvenuto il Sacco di Roma? → 1527 | la risposta «Roma» compare nel testo dell'altra |
| `spiaggia-politica-facile-01` | In quale città ha sede il Parlamento italiano? → Roma | `azzardo#260` | In che anno è avvenuta la Marcia su Roma? → 1922 | la risposta «Roma» compare nel testo dell'altra |
| `spiaggia-politica-facile-01` | In quale città ha sede il Parlamento italiano? → Roma | `timeline#30` | Olimpiadi di Roma | la risposta «Roma» compare nel testo dell'altra |
| `spiaggia-politica-facile-01` | In quale città ha sede il Parlamento italiano? → Roma | `timeline#116` | Presa di Roma | la risposta «Roma» compare nel testo dell'altra |
| `spiaggia-politica-facile-01` | In quale città ha sede il Parlamento italiano? → Roma | `timeline#178` | Trattato di Roma, nasce la CEE | la risposta «Roma» compare nel testo dell'altra |
| `spiaggia-politica-facile-01` | In quale città ha sede il Parlamento italiano? → Roma | `timeline#183` | Firmato lo Statuto di Roma | la risposta «Roma» compare nel testo dell'altra |
| `spiaggia-politica-facile-02` | Quanti Paesi fanno parte del G7? → Sette | `spiaggia-motori-mediofacile-02` | Chi ha vinto sette titoli mondiali di Formula 1 con la Ferrari? → Michael Schumacher | la risposta «Sette» compare nel testo dell'altra |
| `spiaggia-politica-facile-02` | Quanti Paesi fanno parte del G7? → Sette | `spiaggia-curiosita-facile-01` | Quanti colori ha l'arcobaleno secondo la tradizione? → Sette | stessa risposta «Sette» |
| `spiaggia-politica-facile-02` | Quanti Paesi fanno parte del G7? → Sette | `timeline#36` | Biancaneve e i sette nani, primo lungometraggio animato Disney | la risposta «Sette» compare nel testo dell'altra |
| `spiaggia-politica-mediofacile-01` | In quale città ha sede principale l'ONU? → New York | `timeline#63` | Apre il Museum of Modern Art di New York | la risposta «New York» compare nel testo dell'altra |
| `spiaggia-politica-mediofacile-01` | In quale città ha sede principale l'ONU? → New York | `timeline#173` | Apre il Guggenheim Museum di New York | la risposta «New York» compare nel testo dell'altra |
| `spiaggia-politica-mediofacile-02` | Quanti deputati ha la Camera italiana dopo la riforma del 2020? → 400 | `azzardo#174` | In che anno l'OMS ha dichiarato la pandemia di COVID-19? → 2020 | la risposta «2020» compare nel testo dell'altra |
| `spiaggia-politica-media-01` | In quale anno l'euro è entrato in circolazione come moneta contante? → 2002 | `azzardo#129` | In che anno è uscita Lose Yourself di Eminem? → 2002 | stessa risposta «2002» |
| `spiaggia-politica-mediodifficile-01` | Quale trattato del 1992 ha istituito l'Unione europea? → Il trattato di Maastricht | `azzardo#48` | In che anno è uscita Creep di Radiohead? → 1992 | la risposta «1992» compare nel testo dell'altra |
| `spiaggia-politica-mediodifficile-01` | Quale trattato del 1992 ha istituito l'Unione europea? → Il trattato di Maastricht | `azzardo#120` | Qual è l'anno di nascita di Miley Cyrus? → 1992 | la risposta «1992» compare nel testo dell'altra |
| `spiaggia-politica-mediodifficile-01` | Quale trattato del 1992 ha istituito l'Unione europea? → Il trattato di Maastricht | `timeline#71` | Trattato di Maastricht | la risposta «Il trattato di Maastricht» compare nel testo dell'altra |
| `spiaggia-politica-difficile-01` | In quale anno è entrato in vigore il trattato di Lisbona? → 2009 | `azzardo#137` | In che anno è uscita Bad Romance di Lady Gaga? → 2009 | stessa risposta «2009» |
| `spiaggia-motori-mediofacile-01` | Quale casa giapponese produce la Corolla? → Toyota | `timeline#79` | Toyota lancia la Prius | la risposta «Toyota» compare nel testo dell'altra |
| `spiaggia-motori-mediofacile-02` | Chi ha vinto sette titoli mondiali di Formula 1 con la Ferrari? → Michael Schumacher | `spiaggia-curiosita-facile-01` | Quanti colori ha l'arcobaleno secondo la tradizione? → Sette | la risposta «Sette» compare nel testo dell'altra |
| `spiaggia-motori-media-01` | Quale gara di durata si corre a Le Mans? → La 24 Ore | `timeline#76` | Prima 24 Ore di Le Mans | la risposta «La 24 Ore» compare nel testo dell'altra |
| `spiaggia-motori-media-02` | Quale modello Tesla è una berlina compatta? → La Model 3 | `timeline#75` | Ford lancia il Model T | la risposta «La Model 3» compare nel testo dell'altra |
| `spiaggia-motori-media-02` | Quale modello Tesla è una berlina compatta? → La Model 3 | `timeline#80` | Tesla lancia il Model S | la risposta «La Model 3» compare nel testo dell'altra |
| `spiaggia-motori-mediodifficile-01` | Quale costruttore vinse il primo titolo mondiale costruttori di Formula 1, nel 1958? → La Vanwall | `azzardo#4` | Qual è l'anno di nascita di Michael Jackson? → 1958 | la risposta «1958» compare nel testo dell'altra |
| `spiaggia-motori-mediodifficile-01` | Quale costruttore vinse il primo titolo mondiale costruttori di Formula 1, nel 1958? → La Vanwall | `azzardo#9` | Qual è l'anno di nascita di Madonna? → 1958 | la risposta «1958» compare nel testo dell'altra |
| `spiaggia-motori-mediodifficile-02` | Chi ha vinto il titolo mondiale di Formula 1 nel 2021? → Max Verstappen | `azzardo#149` | In che anno è uscita Drivers License di Olivia Rodrigo? → 2021 | la risposta «2021» compare nel testo dell'altra |
| `spiaggia-motori-mediodifficile-02` | Chi ha vinto il titolo mondiale di Formula 1 nel 2021? → Max Verstappen | `timeline#81` | Max Verstappen vince il mondiale di Formula 1 | gruppo comune «f1-2021» (gruppo) |
| `spiaggia-motori-difficile-01` | In quale anno la Formula 1 ha introdotto l'ala mobile DRS? → 2011 | `azzardo#139` | In che anno è uscita Someone Like You di Adele? → 2011 | stessa risposta «2011» |
| `spiaggia-motori-difficile-01` | In quale anno la Formula 1 ha introdotto l'ala mobile DRS? → 2011 | `azzardo#176` | In che anno è avvenuto il disastro di Fukushima? → 2011 | stessa risposta «2011» |
| `spiaggia-cibo-facile-01` | Quale piatto milanese si prepara con riso e zafferano? → Risotto alla milanese | `spiaggia-cibo-media-01` | Quale spezia si ricava dagli stimmi del croco? → Lo zafferano | la risposta «Lo zafferano» compare nel testo dell'altra |
| `spiaggia-lingua-media-01` | Chi ha scritto Il vecchio e il mare? → Ernest Hemingway | `azzardo#195` | Qual è l'anno di nascita di Ernest Hemingway? → 1899 | la risposta «Ernest Hemingway» compare nel testo dell'altra |
| `spiaggia-lingua-media-02` | Quale romanzo di Orwell racconta il regime del Grande Fratello? → 1984 | `azzardo#50` | In che anno è uscita Purple Rain di Prince? → 1984 | stessa risposta «1984» |
| `spiaggia-lingua-media-02` | Quale romanzo di Orwell racconta il regime del Grande Fratello? → 1984 | `azzardo#51` | In che anno è uscita Like a Virgin di Madonna? → 1984 | stessa risposta «1984» |
| `spiaggia-lingua-media-02` | Quale romanzo di Orwell racconta il regime del Grande Fratello? → 1984 | `azzardo#52` | In che anno è uscita Material Girl di Madonna? → 1984 | stessa risposta «1984» |
| `spiaggia-lingua-media-02` | Quale romanzo di Orwell racconta il regime del Grande Fratello? → 1984 | `azzardo#222` | In che anno è uscita Dancing in the Dark di Bruce Springsteen? → 1984 | stessa risposta «1984» |
| `spiaggia-lingua-media-02` | Quale romanzo di Orwell racconta il regime del Grande Fratello? → 1984 | `azzardo#230` | In che anno è uscita When Doves Cry di Prince? → 1984 | stessa risposta «1984» |
| `spiaggia-lingua-media-02` | Quale romanzo di Orwell racconta il regime del Grande Fratello? → 1984 | `timeline#95` | Pubblicato 1984 di Orwell | la risposta «1984» compare nel testo dell'altra |
| `spiaggia-anime-facile-01` | Chi è il protagonista di One Piece? → Monkey D. Luffy | `spiaggia-anime-mediodifficile-01` | In quale anno è iniziata la serializzazione di One Piece? → 1997 | entità comuni: one, piece |
| `spiaggia-anime-facile-01` | Chi è il protagonista di One Piece? → Monkey D. Luffy | `timeline#103` | Inizia il manga One Piece | entità comuni: one, piece |
| `spiaggia-anime-facile-02` | In quale manga il protagonista è Son Goku? → Dragon Ball | `timeline#101` | Inizia il manga Dragon Ball | la risposta «Dragon Ball» compare nel testo dell'altra |
| `spiaggia-anime-mediofacile-01` | In quale manga un quaderno uccide chi ne legge il nome? → Death Note | `spiaggia-anime-mediodifficile-02` | Chi ha scritto il manga Death Note? → Tsugumi Ohba | la risposta «Death Note» compare nel testo dell'altra |
| `spiaggia-anime-mediodifficile-01` | In quale anno è iniziata la serializzazione di One Piece? → 1997 | `azzardo#123` | In che anno è uscita Torn di Natalie Imbruglia? → 1997 | stessa risposta «1997» |
| `spiaggia-anime-mediodifficile-01` | In quale anno è iniziata la serializzazione di One Piece? → 1997 | `azzardo#238` | In che anno è uscita Paranoid Android di Radiohead? → 1997 | stessa risposta «1997» |
| `spiaggia-anime-mediodifficile-01` | In quale anno è iniziata la serializzazione di One Piece? → 1997 | `azzardo#239` | In che anno è uscita Song 2 di Blur? → 1997 | stessa risposta «1997» |
| `spiaggia-anime-mediodifficile-01` | In quale anno è iniziata la serializzazione di One Piece? → 1997 | `timeline#103` | Inizia il manga One Piece | entità comuni: one, piece |
| `spiaggia-anime-difficile-01` | Quale studio ha animato il film Akira del 1988? → TMS Entertainment | `azzardo#104` | Qual è l'anno di nascita di Rupert Grint? → 1988 | la risposta «1988» compare nel testo dell'altra |
| `spiaggia-anime-difficile-01` | Quale studio ha animato il film Akira del 1988? → TMS Entertainment | `azzardo#108` | Qual è l'anno di nascita di Adele? → 1988 | la risposta «1988» compare nel testo dell'altra |
| `spiaggia-anime-difficile-01` | Quale studio ha animato il film Akira del 1988? → TMS Entertainment | `azzardo#109` | Qual è l'anno di nascita di Rihanna? → 1988 | la risposta «1988» compare nel testo dell'altra |
| `spiaggia-gaming-facile-01` | Quale console Nintendo del 2006 usava un telecomando a movimento? → Wii | `azzardo#133` | In che anno è uscita Hips Don't Lie di Shakira? → 2006 | la risposta «2006» compare nel testo dell'altra |
| `spiaggia-gaming-facile-02` | Quale azienda produce la PlayStation? → Sony | `spiaggia-gaming-mediodifficile-01` | Quale console Sony è uscita nel 2020? → PlayStation 5 | la risposta «Sony» compare nel testo dell'altra |
| `spiaggia-gaming-mediofacile-02` | Quale gioco a blocchi è il più venduto di sempre? → Minecraft | `timeline#221` | Esce Minecraft | la risposta «Minecraft» compare nel testo dell'altra |
| `spiaggia-gaming-media-01` | Quale protocollo rende cifrata la navigazione sul web? → HTTPS | `spiaggia-gaming-difficile-02` | Quale algoritmo asimmetrico è alla base della maggior parte dei certificati HTTPS? → RSA | la risposta «HTTPS» compare nel testo dell'altra |
| `spiaggia-gaming-mediodifficile-01` | Quale console Sony è uscita nel 2020? → PlayStation 5 | `azzardo#174` | In che anno l'OMS ha dichiarato la pandemia di COVID-19? → 2020 | la risposta «2020» compare nel testo dell'altra |
| `spiaggia-gaming-mediodifficile-02` | Quale azienda ha progettato il chip M1 dei Mac? → Apple | `timeline#57` | Apple lancia iTunes | la risposta «Apple» compare nel testo dell'altra |
| `spiaggia-gaming-mediodifficile-02` | Quale azienda ha progettato il chip M1 dei Mac? → Apple | `timeline#112` | Apple presenta il primo iPhone | la risposta «Apple» compare nel testo dell'altra |
| `spiaggia-curiosita-facile-01` | Quanti colori ha l'arcobaleno secondo la tradizione? → Sette | `timeline#36` | Biancaneve e i sette nani, primo lungometraggio animato Disney | la risposta «Sette» compare nel testo dell'altra |
| `spiaggia-curiosita-mediofacile-01` | Quante corde ha una chitarra classica? → Sei | `azzardo#163` | In che anno è avvenuta la Guerra dei Sei Giorni? → 1967 | la risposta «Sei» compare nel testo dell'altra |
| `azzardo#4` | Qual è l'anno di nascita di Michael Jackson? → 1958 | `azzardo#9` | Qual è l'anno di nascita di Madonna? → 1958 | stessa risposta «1958» |
| `azzardo#4` | Qual è l'anno di nascita di Michael Jackson? → 1958 | `azzardo#33` | In che anno è uscita Billie Jean di Michael Jackson? → 1983 | gruppo comune «michael-jackson» (gruppo) |
| `azzardo#4` | Qual è l'anno di nascita di Michael Jackson? → 1958 | `azzardo#41` | In che anno è uscita Thriller di Michael Jackson? → 1982 | gruppo comune «michael-jackson» (gruppo) |
| `azzardo#4` | Qual è l'anno di nascita di Michael Jackson? → 1958 | `azzardo#42` | In che anno è uscita Beat It di Michael Jackson? → 1982 | gruppo comune «michael-jackson» (gruppo) |
| `azzardo#4` | Qual è l'anno di nascita di Michael Jackson? → 1958 | `azzardo#94` | Qual è l'anno di nascita di Samuel L. Jackson? → 1948 | testo simile (Jaccard 0.60) |
| `azzardo#4` | Qual è l'anno di nascita di Michael Jackson? → 1958 | `timeline#163` | Esce Thriller di Michael Jackson | gruppo comune «michael-jackson» (gruppo) |
| `azzardo#5` | Qual è l'anno di nascita di Lady Diana? → 1961 | `azzardo#6` | Qual è l'anno di nascita di Barack Obama? → 1961 | stessa risposta «1961» |
| `azzardo#5` | Qual è l'anno di nascita di Lady Diana? → 1961 | `azzardo#96` | Qual è l'anno di nascita di Eddie Murphy? → 1961 | stessa risposta «1961» |
| `azzardo#5` | Qual è l'anno di nascita di Lady Diana? → 1961 | `azzardo#166` | In che anno è stato costruito il Muro di Berlino? → 1961 | stessa risposta «1961» |
| `azzardo#6` | Qual è l'anno di nascita di Barack Obama? → 1961 | `azzardo#96` | Qual è l'anno di nascita di Eddie Murphy? → 1961 | stessa risposta «1961» |
| `azzardo#6` | Qual è l'anno di nascita di Barack Obama? → 1961 | `azzardo#166` | In che anno è stato costruito il Muro di Berlino? → 1961 | stessa risposta «1961» |
| `azzardo#7` | Qual è l'anno di nascita di John Lennon? → 1940 | `azzardo#16` | Qual è l'anno di nascita di Bruce Lee? → 1940 | stessa risposta «1940» |
| `azzardo#7` | Qual è l'anno di nascita di John Lennon? → 1940 | `azzardo#17` | Qual è l'anno di nascita di Pelé? → 1940 | stessa risposta «1940» |
| `azzardo#7` | Qual è l'anno di nascita di John Lennon? → 1940 | `azzardo#25` | Qual è l'anno di nascita di Al Pacino? → 1940 | stessa risposta «1940» |
| `azzardo#7` | Qual è l'anno di nascita di John Lennon? → 1940 | `azzardo#31` | In che anno è uscita Imagine di John Lennon? → 1971 | entità comuni: john, lennon |
| `azzardo#8` | Qual è l'anno di nascita di Freddie Mercury? → 1946 | `azzardo#23` | Qual è l'anno di nascita di Steven Spielberg? → 1946 | stessa risposta «1946» |
| `azzardo#8` | Qual è l'anno di nascita di Freddie Mercury? → 1946 | `azzardo#76` | In che anno è nata la Repubblica Italiana? → 1946 | stessa risposta «1946» |
| `azzardo#10` | Qual è l'anno di nascita di David Bowie? → 1947 | `azzardo#159` | In che anno l'India ha ottenuto l'indipendenza? → 1947 | stessa risposta «1947» |
| `azzardo#10` | Qual è l'anno di nascita di David Bowie? → 1947 | `azzardo#215` | In che anno è uscita Space Oddity di David Bowie? → 1969 | gruppo comune «david-bowie» (gruppo) |
| `azzardo#10` | Qual è l'anno di nascita di David Bowie? → 1947 | `azzardo#223` | In che anno è uscita Heroes di David Bowie? → 1977 | gruppo comune «david-bowie» (gruppo) |
| `azzardo#10` | Qual è l'anno di nascita di David Bowie? → 1947 | `azzardo#227` | In che anno è uscita Under Pressure di Queen e David Bowie? → 1981 | gruppo comune «david-bowie» (gruppo) |
| `azzardo#10` | Qual è l'anno di nascita di David Bowie? → 1947 | `azzardo#267` | In che anno è stato annunciato il Piano Marshall? → 1947 | stessa risposta «1947» |
| `azzardo#11` | Qual è l'anno di nascita di Nelson Mandela? → 1918 | `azzardo#83` | In che anno è finita la Prima guerra mondiale? → 1918 | stessa risposta «1918» |
| `azzardo#11` | Qual è l'anno di nascita di Nelson Mandela? → 1918 | `azzardo#160` | In che anno Nelson Mandela è uscito dal carcere? → 1990 | gruppo comune «nelson-mandela» (gruppo) |
| `azzardo#13` | Qual è l'anno di nascita di John Fitzgerald Kennedy? → 1917 | `azzardo#70` | In che anno è scoppiata la Rivoluzione russa? → 1917 | stessa risposta «1917» |
| `azzardo#13` | Qual è l'anno di nascita di John Fitzgerald Kennedy? → 1917 | `azzardo#71` | In che anno è stato assassinato John Kennedy? → 1963 | gruppo comune «jfk» (gruppo) |
| `azzardo#15` | Qual è l'anno di nascita di Audrey Hepburn? → 1929 | `azzardo#84` | In che anno è crollata la Borsa di Wall Street? → 1929 | stessa risposta «1929» |
| `azzardo#16` | Qual è l'anno di nascita di Bruce Lee? → 1940 | `azzardo#17` | Qual è l'anno di nascita di Pelé? → 1940 | stessa risposta «1940» |
| `azzardo#16` | Qual è l'anno di nascita di Bruce Lee? → 1940 | `azzardo#25` | Qual è l'anno di nascita di Al Pacino? → 1940 | stessa risposta «1940» |
| `azzardo#17` | Qual è l'anno di nascita di Pelé? → 1940 | `azzardo#25` | Qual è l'anno di nascita di Al Pacino? → 1940 | stessa risposta «1940» |
| `azzardo#19` | Qual è l'anno di nascita di Muhammad Ali? → 1942 | `azzardo#26` | Qual è l'anno di nascita di Harrison Ford? → 1942 | stessa risposta «1942» |
| `azzardo#19` | Qual è l'anno di nascita di Muhammad Ali? → 1942 | `azzardo#181` | Qual è l'anno di nascita di Stephen Hawking? → 1942 | stessa risposta «1942» |
| `azzardo#20` | Qual è l'anno di nascita di Steve Jobs? → 1955 | `azzardo#21` | Qual è l'anno di nascita di Bill Gates? → 1955 | stessa risposta «1955» |
| `azzardo#20` | Qual è l'anno di nascita di Steve Jobs? → 1955 | `azzardo#95` | Qual è l'anno di nascita di Whoopi Goldberg? → 1955 | stessa risposta «1955» |
| `azzardo#20` | Qual è l'anno di nascita di Steve Jobs? → 1955 | `azzardo#179` | In che anno è nato il Patto di Varsavia? → 1955 | stessa risposta «1955» |
| `azzardo#21` | Qual è l'anno di nascita di Bill Gates? → 1955 | `azzardo#95` | Qual è l'anno di nascita di Whoopi Goldberg? → 1955 | stessa risposta «1955» |
| `azzardo#21` | Qual è l'anno di nascita di Bill Gates? → 1955 | `azzardo#179` | In che anno è nato il Patto di Varsavia? → 1955 | stessa risposta «1955» |
| `azzardo#22` | Qual è l'anno di nascita di J.K. Rowling? → 1965 | `azzardo#39` | In che anno è uscita Yesterday di The Beatles? → 1965 | stessa risposta «1965» |
| `azzardo#22` | Qual è l'anno di nascita di J.K. Rowling? → 1965 | `azzardo#211` | In che anno è uscita Like a Rolling Stone di Bob Dylan? → 1965 | stessa risposta «1965» |
| `azzardo#23` | Qual è l'anno di nascita di Steven Spielberg? → 1946 | `azzardo#76` | In che anno è nata la Repubblica Italiana? → 1946 | stessa risposta «1946» |
| `azzardo#26` | Qual è l'anno di nascita di Harrison Ford? → 1942 | `azzardo#181` | Qual è l'anno di nascita di Stephen Hawking? → 1942 | stessa risposta «1942» |
| `azzardo#27` | Qual è l'anno di nascita di Julia Roberts? → 1967 | `azzardo#99` | Qual è l'anno di nascita di Nicole Kidman? → 1967 | stessa risposta «1967» |
| `azzardo#27` | Qual è l'anno di nascita di Julia Roberts? → 1967 | `azzardo#163` | In che anno è avvenuta la Guerra dei Sei Giorni? → 1967 | stessa risposta «1967» |
| `azzardo#27` | Qual è l'anno di nascita di Julia Roberts? → 1967 | `azzardo#213` | In che anno è uscita A Day in the Life di The Beatles? → 1967 | stessa risposta «1967» |
| `azzardo#28` | Qual è l'anno di nascita di Tom Hanks? → 1956 | `azzardo#180` | In che anno è avvenuta la Rivoluzione ungherese? → 1956 | stessa risposta «1956» |
| `azzardo#29` | Qual è l'anno di nascita di Jim Carrey? → 1962 | `azzardo#162` | In che anno è scoppiata la crisi dei missili di Cuba? → 1962 | stessa risposta «1962» |
| `azzardo#31` | In che anno è uscita Imagine di John Lennon? → 1971 | `azzardo#121` | In che anno è uscita Stairway to Heaven di Led Zeppelin? → 1971 | stessa risposta «1971» |
| `azzardo#31` | In che anno è uscita Imagine di John Lennon? → 1971 | `azzardo#217` | In che anno è uscita What's Going On di Marvin Gaye? → 1971 | stessa risposta «1971» |
| `azzardo#32` | In che anno è uscita Bohemian Rhapsody di Queen? → 1975 | `azzardo#92` | Qual è l'anno di nascita di Angelina Jolie? → 1975 | stessa risposta «1975» |
| `azzardo#32` | In che anno è uscita Bohemian Rhapsody di Queen? → 1975 | `azzardo#100` | Qual è l'anno di nascita di Kate Winslet? → 1975 | stessa risposta «1975» |
| `azzardo#32` | In che anno è uscita Bohemian Rhapsody di Queen? → 1975 | `azzardo#164` | In che anno è finita la guerra del Vietnam? → 1975 | stessa risposta «1975» |
| `azzardo#32` | In che anno è uscita Bohemian Rhapsody di Queen? → 1975 | `azzardo#221` | In che anno è uscita Born to Run di Bruce Springsteen? → 1975 | stessa risposta «1975» |
| `azzardo#32` | In che anno è uscita Bohemian Rhapsody di Queen? → 1975 | `timeline#162` | Esce Bohemian Rhapsody dei Queen | gruppo comune «bohemian-rhapsody» (gruppo) |
| `azzardo#33` | In che anno è uscita Billie Jean di Michael Jackson? → 1983 | `azzardo#41` | In che anno è uscita Thriller di Michael Jackson? → 1982 | gruppo comune «michael-jackson» (gruppo) |
| `azzardo#33` | In che anno è uscita Billie Jean di Michael Jackson? → 1983 | `azzardo#42` | In che anno è uscita Beat It di Michael Jackson? → 1982 | gruppo comune «michael-jackson» (gruppo) |
| `azzardo#33` | In che anno è uscita Billie Jean di Michael Jackson? → 1983 | `azzardo#43` | In che anno è uscita Sweet Dreams di Eurythmics? → 1983 | stessa risposta «1983» |
| `azzardo#33` | In che anno è uscita Billie Jean di Michael Jackson? → 1983 | `azzardo#44` | In che anno è uscita Every Breath You Take di The Police? → 1983 | stessa risposta «1983» |
| `azzardo#33` | In che anno è uscita Billie Jean di Michael Jackson? → 1983 | `azzardo#53` | In che anno è uscita Girls Just Want to Have Fun di Cyndi Lauper? → 1983 | stessa risposta «1983» |
| `azzardo#33` | In che anno è uscita Billie Jean di Michael Jackson? → 1983 | `azzardo#54` | In che anno è uscita Total Eclipse of the Heart di Bonnie Tyler? → 1983 | stessa risposta «1983» |
| `azzardo#33` | In che anno è uscita Billie Jean di Michael Jackson? → 1983 | `azzardo#229` | In che anno è uscita Blue Monday di New Order? → 1983 | stessa risposta «1983» |
| `azzardo#33` | In che anno è uscita Billie Jean di Michael Jackson? → 1983 | `timeline#163` | Esce Thriller di Michael Jackson | gruppo comune «michael-jackson» (gruppo) |
| `azzardo#34` | In che anno è uscita Like a Prayer di Madonna? → 1989 | `azzardo#51` | In che anno è uscita Like a Virgin di Madonna? → 1984 | gruppo comune «madonna» (gruppo) |
| `azzardo#34` | In che anno è uscita Like a Prayer di Madonna? → 1989 | `azzardo#61` | In che anno è caduto il Muro di Berlino? → 1989 | stessa risposta «1989» |
| `azzardo#34` | In che anno è uscita Like a Prayer di Madonna? → 1989 | `azzardo#103` | Qual è l'anno di nascita di Daniel Radcliffe? → 1989 | stessa risposta «1989» |
| `azzardo#34` | In che anno è uscita Like a Prayer di Madonna? → 1989 | `azzardo#107` | Qual è l'anno di nascita di Taylor Swift? → 1989 | stessa risposta «1989» |
| `azzardo#34` | In che anno è uscita Like a Prayer di Madonna? → 1989 | `azzardo#235` | In che anno è uscita Personal Jesus di Depeche Mode? → 1989 | stessa risposta «1989» |
| `azzardo#35` | In che anno è uscita Smells Like Teen Spirit di Nirvana? → 1991 | `azzardo#46` | In che anno è uscita Nothing Else Matters di Metallica? → 1991 | stessa risposta «1991» |
| `azzardo#35` | In che anno è uscita Smells Like Teen Spirit di Nirvana? → 1991 | `azzardo#47` | In che anno è uscita Losing My Religion di R.E.M.? → 1991 | stessa risposta «1991» |
| `azzardo#35` | In che anno è uscita Smells Like Teen Spirit di Nirvana? → 1991 | `azzardo#49` | In che anno è uscita Under the Bridge di Red Hot Chili Peppers? → 1991 | stessa risposta «1991» |
| `azzardo#35` | In che anno è uscita Smells Like Teen Spirit di Nirvana? → 1991 | `azzardo#74` | In che anno è caduta l'Unione Sovietica? → 1991 | stessa risposta «1991» |
| `azzardo#35` | In che anno è uscita Smells Like Teen Spirit di Nirvana? → 1991 | `azzardo#117` | Qual è l'anno di nascita di Ed Sheeran? → 1991 | stessa risposta «1991» |
| `azzardo#35` | In che anno è uscita Smells Like Teen Spirit di Nirvana? → 1991 | `azzardo#170` | In che anno è avvenuta la Guerra del Golfo? → 1991 | stessa risposta «1991» |
| `azzardo#36` | In che anno è uscita Wonderwall di Oasis? → 1995 | `azzardo#169` | In che anno sono stati firmati gli accordi di Dayton? → 1995 | stessa risposta «1995» |
| `azzardo#36` | In che anno è uscita Wonderwall di Oasis? → 1995 | `azzardo#237` | In che anno è uscita Common People di Pulp? → 1995 | stessa risposta «1995» |
| `azzardo#37` | In che anno è uscita Hey Jude di The Beatles? → 1968 | `azzardo#38` | In che anno è uscita Let It Be di The Beatles? → 1970 | entità comuni: beatles, the |
| `azzardo#37` | In che anno è uscita Hey Jude di The Beatles? → 1968 | `azzardo#39` | In che anno è uscita Yesterday di The Beatles? → 1965 | entità comuni: beatles, the |
| `azzardo#37` | In che anno è uscita Hey Jude di The Beatles? → 1968 | `azzardo#97` | Qual è l'anno di nascita di Will Smith? → 1968 | stessa risposta «1968» |
| `azzardo#37` | In che anno è uscita Hey Jude di The Beatles? → 1968 | `azzardo#167` | In che anno è avvenuta la Primavera di Praga? → 1968 | stessa risposta «1968» |
| `azzardo#37` | In che anno è uscita Hey Jude di The Beatles? → 1968 | `azzardo#213` | In che anno è uscita A Day in the Life di The Beatles? → 1967 | entità comuni: beatles, the |
| `azzardo#37` | In che anno è uscita Hey Jude di The Beatles? → 1968 | `azzardo#214` | In che anno è uscita Sympathy for the Devil di The Rolling Stones? → 1968 | stessa risposta «1968» |
| `azzardo#38` | In che anno è uscita Let It Be di The Beatles? → 1970 | `azzardo#39` | In che anno è uscita Yesterday di The Beatles? → 1965 | entità comuni: beatles, the |
| `azzardo#38` | In che anno è uscita Let It Be di The Beatles? → 1970 | `azzardo#213` | In che anno è uscita A Day in the Life di The Beatles? → 1967 | entità comuni: beatles, the |
| `azzardo#38` | In che anno è uscita Let It Be di The Beatles? → 1970 | `azzardo#216` | In che anno è uscita Bridge Over Troubled Water di Simon & Garfunkel? → 1970 | stessa risposta «1970» |
| `azzardo#39` | In che anno è uscita Yesterday di The Beatles? → 1965 | `azzardo#211` | In che anno è uscita Like a Rolling Stone di Bob Dylan? → 1965 | stessa risposta «1965» |
| `azzardo#39` | In che anno è uscita Yesterday di The Beatles? → 1965 | `azzardo#213` | In che anno è uscita A Day in the Life di The Beatles? → 1967 | entità comuni: beatles, the |
| `azzardo#40` | In che anno è uscita Hotel California di Eagles? → 1976 | `azzardo#56` | In che anno è uscita Dancing Queen di ABBA? → 1976 | stessa risposta «1976» |
| `azzardo#40` | In che anno è uscita Hotel California di Eagles? → 1976 | `azzardo#224` | In che anno è uscita Anarchy in the U.K. di Sex Pistols? → 1976 | stessa risposta «1976» |
| `azzardo#41` | In che anno è uscita Thriller di Michael Jackson? → 1982 | `azzardo#42` | In che anno è uscita Beat It di Michael Jackson? → 1982 | gruppo comune «michael-jackson» (gruppo) |
| `azzardo#41` | In che anno è uscita Thriller di Michael Jackson? → 1982 | `azzardo#55` | In che anno è uscita Africa di Toto? → 1982 | stessa risposta «1982» |
| `azzardo#41` | In che anno è uscita Thriller di Michael Jackson? → 1982 | `timeline#163` | Esce Thriller di Michael Jackson | gruppo comune «michael-jackson» (gruppo) |
| `azzardo#42` | In che anno è uscita Beat It di Michael Jackson? → 1982 | `azzardo#55` | In che anno è uscita Africa di Toto? → 1982 | stessa risposta «1982» |
| `azzardo#42` | In che anno è uscita Beat It di Michael Jackson? → 1982 | `timeline#163` | Esce Thriller di Michael Jackson | gruppo comune «michael-jackson» (gruppo) |
| `azzardo#43` | In che anno è uscita Sweet Dreams di Eurythmics? → 1983 | `azzardo#44` | In che anno è uscita Every Breath You Take di The Police? → 1983 | stessa risposta «1983» |
| `azzardo#43` | In che anno è uscita Sweet Dreams di Eurythmics? → 1983 | `azzardo#53` | In che anno è uscita Girls Just Want to Have Fun di Cyndi Lauper? → 1983 | stessa risposta «1983» |
| `azzardo#43` | In che anno è uscita Sweet Dreams di Eurythmics? → 1983 | `azzardo#54` | In che anno è uscita Total Eclipse of the Heart di Bonnie Tyler? → 1983 | stessa risposta «1983» |
| `azzardo#43` | In che anno è uscita Sweet Dreams di Eurythmics? → 1983 | `azzardo#229` | In che anno è uscita Blue Monday di New Order? → 1983 | stessa risposta «1983» |
| `azzardo#44` | In che anno è uscita Every Breath You Take di The Police? → 1983 | `azzardo#53` | In che anno è uscita Girls Just Want to Have Fun di Cyndi Lauper? → 1983 | stessa risposta «1983» |
| `azzardo#44` | In che anno è uscita Every Breath You Take di The Police? → 1983 | `azzardo#54` | In che anno è uscita Total Eclipse of the Heart di Bonnie Tyler? → 1983 | stessa risposta «1983» |
| `azzardo#44` | In che anno è uscita Every Breath You Take di The Police? → 1983 | `azzardo#59` | In che anno è uscita Roxanne di The Police? → 1978 | entità comuni: police, the |
| `azzardo#44` | In che anno è uscita Every Breath You Take di The Police? → 1983 | `azzardo#229` | In che anno è uscita Blue Monday di New Order? → 1983 | stessa risposta «1983» |
| `azzardo#45` | In che anno è uscita With or Without You di U2? → 1987 | `azzardo#233` | In che anno è uscita Sweet Child o' Mine di Guns N' Roses? → 1987 | stessa risposta «1987» |
| `azzardo#45` | In che anno è uscita With or Without You di U2? → 1987 | `azzardo#234` | In che anno è uscita Where the Streets Have No Name di U2? → 1987 | stessa risposta «1987» |
| `azzardo#46` | In che anno è uscita Nothing Else Matters di Metallica? → 1991 | `azzardo#47` | In che anno è uscita Losing My Religion di R.E.M.? → 1991 | stessa risposta «1991» |
| `azzardo#46` | In che anno è uscita Nothing Else Matters di Metallica? → 1991 | `azzardo#49` | In che anno è uscita Under the Bridge di Red Hot Chili Peppers? → 1991 | stessa risposta «1991» |
| `azzardo#46` | In che anno è uscita Nothing Else Matters di Metallica? → 1991 | `azzardo#74` | In che anno è caduta l'Unione Sovietica? → 1991 | stessa risposta «1991» |
| `azzardo#46` | In che anno è uscita Nothing Else Matters di Metallica? → 1991 | `azzardo#117` | Qual è l'anno di nascita di Ed Sheeran? → 1991 | stessa risposta «1991» |
| `azzardo#46` | In che anno è uscita Nothing Else Matters di Metallica? → 1991 | `azzardo#170` | In che anno è avvenuta la Guerra del Golfo? → 1991 | stessa risposta «1991» |
| `azzardo#47` | In che anno è uscita Losing My Religion di R.E.M.? → 1991 | `azzardo#49` | In che anno è uscita Under the Bridge di Red Hot Chili Peppers? → 1991 | stessa risposta «1991» |
| `azzardo#47` | In che anno è uscita Losing My Religion di R.E.M.? → 1991 | `azzardo#74` | In che anno è caduta l'Unione Sovietica? → 1991 | stessa risposta «1991» |
| `azzardo#47` | In che anno è uscita Losing My Religion di R.E.M.? → 1991 | `azzardo#117` | Qual è l'anno di nascita di Ed Sheeran? → 1991 | stessa risposta «1991» |
| `azzardo#47` | In che anno è uscita Losing My Religion di R.E.M.? → 1991 | `azzardo#170` | In che anno è avvenuta la Guerra del Golfo? → 1991 | stessa risposta «1991» |
| `azzardo#48` | In che anno è uscita Creep di Radiohead? → 1992 | `azzardo#120` | Qual è l'anno di nascita di Miley Cyrus? → 1992 | stessa risposta «1992» |
| `azzardo#49` | In che anno è uscita Under the Bridge di Red Hot Chili Peppers? → 1991 | `azzardo#74` | In che anno è caduta l'Unione Sovietica? → 1991 | stessa risposta «1991» |
| `azzardo#49` | In che anno è uscita Under the Bridge di Red Hot Chili Peppers? → 1991 | `azzardo#117` | Qual è l'anno di nascita di Ed Sheeran? → 1991 | stessa risposta «1991» |
| `azzardo#49` | In che anno è uscita Under the Bridge di Red Hot Chili Peppers? → 1991 | `azzardo#170` | In che anno è avvenuta la Guerra del Golfo? → 1991 | stessa risposta «1991» |
| `azzardo#50` | In che anno è uscita Purple Rain di Prince? → 1984 | `azzardo#51` | In che anno è uscita Like a Virgin di Madonna? → 1984 | stessa risposta «1984» |
| `azzardo#50` | In che anno è uscita Purple Rain di Prince? → 1984 | `azzardo#52` | In che anno è uscita Material Girl di Madonna? → 1984 | stessa risposta «1984» |
| `azzardo#50` | In che anno è uscita Purple Rain di Prince? → 1984 | `azzardo#222` | In che anno è uscita Dancing in the Dark di Bruce Springsteen? → 1984 | stessa risposta «1984» |
| `azzardo#50` | In che anno è uscita Purple Rain di Prince? → 1984 | `azzardo#230` | In che anno è uscita When Doves Cry di Prince? → 1984 | stessa risposta «1984» |
| `azzardo#50` | In che anno è uscita Purple Rain di Prince? → 1984 | `timeline#95` | Pubblicato 1984 di Orwell | la risposta «1984» compare nel testo dell'altra |
| `azzardo#51` | In che anno è uscita Like a Virgin di Madonna? → 1984 | `azzardo#52` | In che anno è uscita Material Girl di Madonna? → 1984 | stessa risposta «1984» |
| `azzardo#51` | In che anno è uscita Like a Virgin di Madonna? → 1984 | `azzardo#222` | In che anno è uscita Dancing in the Dark di Bruce Springsteen? → 1984 | stessa risposta «1984» |
| `azzardo#51` | In che anno è uscita Like a Virgin di Madonna? → 1984 | `azzardo#230` | In che anno è uscita When Doves Cry di Prince? → 1984 | stessa risposta «1984» |
| `azzardo#51` | In che anno è uscita Like a Virgin di Madonna? → 1984 | `timeline#95` | Pubblicato 1984 di Orwell | la risposta «1984» compare nel testo dell'altra |
| `azzardo#52` | In che anno è uscita Material Girl di Madonna? → 1984 | `azzardo#222` | In che anno è uscita Dancing in the Dark di Bruce Springsteen? → 1984 | stessa risposta «1984» |
| `azzardo#52` | In che anno è uscita Material Girl di Madonna? → 1984 | `azzardo#230` | In che anno è uscita When Doves Cry di Prince? → 1984 | stessa risposta «1984» |
| `azzardo#52` | In che anno è uscita Material Girl di Madonna? → 1984 | `timeline#95` | Pubblicato 1984 di Orwell | la risposta «1984» compare nel testo dell'altra |
| `azzardo#53` | In che anno è uscita Girls Just Want to Have Fun di Cyndi Lauper? → 1983 | `azzardo#54` | In che anno è uscita Total Eclipse of the Heart di Bonnie Tyler? → 1983 | stessa risposta «1983» |
| `azzardo#53` | In che anno è uscita Girls Just Want to Have Fun di Cyndi Lauper? → 1983 | `azzardo#229` | In che anno è uscita Blue Monday di New Order? → 1983 | stessa risposta «1983» |
| `azzardo#54` | In che anno è uscita Total Eclipse of the Heart di Bonnie Tyler? → 1983 | `azzardo#229` | In che anno è uscita Blue Monday di New Order? → 1983 | stessa risposta «1983» |
| `azzardo#56` | In che anno è uscita Dancing Queen di ABBA? → 1976 | `azzardo#224` | In che anno è uscita Anarchy in the U.K. di Sex Pistols? → 1976 | stessa risposta «1976» |
| `azzardo#57` | In che anno è uscita Stayin' Alive di Bee Gees? → 1977 | `azzardo#110` | Qual è l'anno di nascita di Shakira? → 1977 | stessa risposta «1977» |
| `azzardo#57` | In che anno è uscita Stayin' Alive di Bee Gees? → 1977 | `azzardo#114` | Qual è l'anno di nascita di Kanye West? → 1977 | stessa risposta «1977» |
| `azzardo#57` | In che anno è uscita Stayin' Alive di Bee Gees? → 1977 | `azzardo#223` | In che anno è uscita Heroes di David Bowie? → 1977 | stessa risposta «1977» |
| `azzardo#58` | In che anno è uscita YMCA di Village People? → 1978 | `azzardo#59` | In che anno è uscita Roxanne di The Police? → 1978 | stessa risposta «1978» |
| `azzardo#60` | In che anno è uscita Another Brick in the Wall di Pink Floyd? → 1979 | `azzardo#165` | In che anno è avvenuta la Rivoluzione iraniana? → 1979 | stessa risposta «1979» |
| `azzardo#60` | In che anno è uscita Another Brick in the Wall di Pink Floyd? → 1979 | `azzardo#219` | In che anno è uscita Money di Pink Floyd? → 1973 | gruppo comune «pink-floyd» (gruppo) |
| `azzardo#60` | In che anno è uscita Another Brick in the Wall di Pink Floyd? → 1979 | `azzardo#225` | In che anno è uscita London Calling di The Clash? → 1979 | stessa risposta «1979» |
| `azzardo#61` | In che anno è caduto il Muro di Berlino? → 1989 | `azzardo#103` | Qual è l'anno di nascita di Daniel Radcliffe? → 1989 | stessa risposta «1989» |
| `azzardo#61` | In che anno è caduto il Muro di Berlino? → 1989 | `azzardo#107` | Qual è l'anno di nascita di Taylor Swift? → 1989 | stessa risposta «1989» |
| `azzardo#61` | In che anno è caduto il Muro di Berlino? → 1989 | `azzardo#166` | In che anno è stato costruito il Muro di Berlino? → 1961 | gruppo comune «muro-berlino» (gruppo) |
| `azzardo#61` | In che anno è caduto il Muro di Berlino? → 1989 | `azzardo#235` | In che anno è uscita Personal Jesus di Depeche Mode? → 1989 | stessa risposta «1989» |
| `azzardo#61` | In che anno è caduto il Muro di Berlino? → 1989 | `timeline#8` | Caduta del Muro di Berlino | gruppo comune «muro-berlino» (gruppo) |
| `azzardo#61` | In che anno è caduto il Muro di Berlino? → 1989 | `timeline#119` | Costruzione del Muro di Berlino | gruppo comune «muro-berlino» (gruppo) |
| `azzardo#62` | In che anno l'uomo è sbarcato sulla Luna? → 1969 | `azzardo#111` | Qual è l'anno di nascita di Jennifer Lopez? → 1969 | stessa risposta «1969» |
| `azzardo#62` | In che anno l'uomo è sbarcato sulla Luna? → 1969 | `azzardo#113` | Qual è l'anno di nascita di Jay-Z? → 1969 | stessa risposta «1969» |
| `azzardo#62` | In che anno l'uomo è sbarcato sulla Luna? → 1969 | `azzardo#215` | In che anno è uscita Space Oddity di David Bowie? → 1969 | stessa risposta «1969» |
| `azzardo#63` | In che anno è finita la Seconda guerra mondiale? → 1945 | `azzardo#69` | In che anno è stata sganciata la bomba su Hiroshima? → 1945 | stessa risposta «1945» |
| `azzardo#63` | In che anno è finita la Seconda guerra mondiale? → 1945 | `azzardo#77` | In che anno è nata l'ONU? → 1945 | stessa risposta «1945» |
| `azzardo#63` | In che anno è finita la Seconda guerra mondiale? → 1945 | `azzardo#83` | In che anno è finita la Prima guerra mondiale? → 1918 | testo simile (Jaccard 0.80) |
| `azzardo#63` | In che anno è finita la Seconda guerra mondiale? → 1945 | `azzardo#265` | In che anno si è tenuta la Conferenza di Yalta? → 1945 | stessa risposta «1945» |
| `azzardo#63` | In che anno è finita la Seconda guerra mondiale? → 1945 | `azzardo#266` | In che anno è iniziato il processo di Norimberga? → 1945 | stessa risposta «1945» |
| `azzardo#64` | In che anno è nato il Regno d'Italia? → 1861 | `azzardo#152` | In che anno è iniziata la guerra di secessione americana? → 1861 | stessa risposta «1861» |
| `azzardo#64` | In che anno è nato il Regno d'Italia? → 1861 | `timeline#176` | Proclamazione del Regno d'Italia | entità comuni: italia, regno |
| `azzardo#65` | In che anno è scoppiata la Rivoluzione francese? → 1789 | `azzardo#70` | In che anno è scoppiata la Rivoluzione russa? → 1917 | testo simile (Jaccard 0.60) |
| `azzardo#66` | In che anno Colombo arrivò in America? → 1492 | `azzardo#245` | In che anno è caduto il regno di Granada? → 1492 | stessa risposta «1492» |
| `azzardo#67` | In che anno è avvenuto l'attacco di Pearl Harbor? → 1941 | `azzardo#264` | In che anno è iniziata l'Operazione Barbarossa? → 1941 | stessa risposta «1941» |
| `azzardo#69` | In che anno è stata sganciata la bomba su Hiroshima? → 1945 | `azzardo#77` | In che anno è nata l'ONU? → 1945 | stessa risposta «1945» |
| `azzardo#69` | In che anno è stata sganciata la bomba su Hiroshima? → 1945 | `azzardo#265` | In che anno si è tenuta la Conferenza di Yalta? → 1945 | stessa risposta «1945» |
| `azzardo#69` | In che anno è stata sganciata la bomba su Hiroshima? → 1945 | `azzardo#266` | In che anno è iniziato il processo di Norimberga? → 1945 | stessa risposta «1945» |
| `azzardo#71` | In che anno è stato assassinato John Kennedy? → 1963 | `azzardo#91` | Qual è l'anno di nascita di Johnny Depp? → 1963 | stessa risposta «1963» |
| `azzardo#72` | In che anno è avvenuto l'attacco alle Torri Gemelle? → 2001 | `azzardo#119` | Qual è l'anno di nascita di Billie Eilish? → 2001 | stessa risposta «2001» |
| `azzardo#72` | In che anno è avvenuto l'attacco alle Torri Gemelle? → 2001 | `azzardo#128` | In che anno è uscita How You Remind Me di Nickelback? → 2001 | stessa risposta «2001» |
| `azzardo#72` | In che anno è avvenuto l'attacco alle Torri Gemelle? → 2001 | `timeline#72` | Attentato alle Torri Gemelle | entità comuni: gemelle, torri |
| `azzardo#73` | In che anno è avvenuto il disastro di Chernobyl? → 1986 | `azzardo#105` | Qual è l'anno di nascita di Robert Pattinson? → 1986 | stessa risposta «1986» |
| `azzardo#73` | In che anno è avvenuto il disastro di Chernobyl? → 1986 | `azzardo#115` | Qual è l'anno di nascita di Drake? → 1986 | stessa risposta «1986» |
| `azzardo#73` | In che anno è avvenuto il disastro di Chernobyl? → 1986 | `azzardo#176` | In che anno è avvenuto il disastro di Fukushima? → 2011 | testo simile (Jaccard 0.60) |
| `azzardo#74` | In che anno è caduta l'Unione Sovietica? → 1991 | `azzardo#117` | Qual è l'anno di nascita di Ed Sheeran? → 1991 | stessa risposta «1991» |
| `azzardo#74` | In che anno è caduta l'Unione Sovietica? → 1991 | `azzardo#170` | In che anno è avvenuta la Guerra del Golfo? → 1991 | stessa risposta «1991» |
| `azzardo#74` | In che anno è caduta l'Unione Sovietica? → 1991 | `timeline#120` | Dissoluzione dell'Unione Sovietica | entità comuni: sovietica, unione |
| `azzardo#75` | In che anno è stato firmato il Trattato di Roma? → 1957 | `azzardo#85` | In che anno è stato lanciato lo Sputnik 1? → 1957 | stessa risposta «1957» |
| `azzardo#75` | In che anno è stato firmato il Trattato di Roma? → 1957 | `azzardo#246` | In che anno è stato firmato il Trattato di Tordesillas? → 1494 | testo simile (Jaccard 0.60) |
| `azzardo#75` | In che anno è stato firmato il Trattato di Roma? → 1957 | `azzardo#259` | In che anno è stato firmato il Trattato di Versailles? → 1919 | testo simile (Jaccard 0.60) |
| `azzardo#77` | In che anno è nata l'ONU? → 1945 | `azzardo#265` | In che anno si è tenuta la Conferenza di Yalta? → 1945 | stessa risposta «1945» |
| `azzardo#77` | In che anno è nata l'ONU? → 1945 | `azzardo#266` | In che anno è iniziato il processo di Norimberga? → 1945 | stessa risposta «1945» |
| `azzardo#78` | In che anno è stata firmata la Dichiarazione di indipendenza degli Stati Uniti? → 1776 | `timeline#67` | Dichiarazione d'indipendenza degli Stati Uniti | testo simile (Jaccard 0.60) |
| `azzardo#79` | In che anno è avvenuta la battaglia di Waterloo? → 1815 | `azzardo#80` | In che anno si è tenuto il Congresso di Vienna? → 1815 | stessa risposta «1815» |
| `azzardo#79` | In che anno è avvenuta la battaglia di Waterloo? → 1815 | `azzardo#153` | In che anno è avvenuta la battaglia di Gettysburg? → 1863 | testo simile (Jaccard 0.60) |
| `azzardo#79` | In che anno è avvenuta la battaglia di Waterloo? → 1815 | `azzardo#158` | In che anno è avvenuta la battaglia di Trafalgar? → 1805 | testo simile (Jaccard 0.60) |
| `azzardo#82` | In che anno è iniziata la Prima guerra mondiale? → 1914 | `azzardo#83` | In che anno è finita la Prima guerra mondiale? → 1918 | testo simile (Jaccard 0.60) |
| `azzardo#82` | In che anno è iniziata la Prima guerra mondiale? → 1914 | `azzardo#256` | In che anno è iniziata la guerra di Crimea? → 1853 | testo simile (Jaccard 0.60) |
| `azzardo#82` | In che anno è iniziata la Prima guerra mondiale? → 1914 | `azzardo#258` | In che anno è avvenuto l'attentato di Sarajevo? → 1914 | stessa risposta «1914» |
| `azzardo#82` | In che anno è iniziata la Prima guerra mondiale? → 1914 | `azzardo#270` | In che anno è iniziata la guerra di Corea? → 1950 | testo simile (Jaccard 0.60) |
| `azzardo#83` | In che anno è finita la Prima guerra mondiale? → 1918 | `azzardo#164` | In che anno è finita la guerra del Vietnam? → 1975 | testo simile (Jaccard 0.60) |
| `azzardo#86` | In che anno è avvenuto il primo volo dei fratelli Wright? → 1903 | `azzardo#196` | Qual è l'anno di nascita di George Orwell? → 1903 | stessa risposta «1903» |
| `azzardo#86` | In che anno è avvenuto il primo volo dei fratelli Wright? → 1903 | `timeline#132` | Primo volo dei fratelli Wright | testo simile (Jaccard 0.67) |
| `azzardo#87` | In che anno è affondato il Titanic? → 1912 | `azzardo#182` | Qual è l'anno di nascita di Alan Turing? → 1912 | stessa risposta «1912» |
| `azzardo#92` | Qual è l'anno di nascita di Angelina Jolie? → 1975 | `azzardo#100` | Qual è l'anno di nascita di Kate Winslet? → 1975 | stessa risposta «1975» |
| `azzardo#92` | Qual è l'anno di nascita di Angelina Jolie? → 1975 | `azzardo#164` | In che anno è finita la guerra del Vietnam? → 1975 | stessa risposta «1975» |
| `azzardo#92` | Qual è l'anno di nascita di Angelina Jolie? → 1975 | `azzardo#221` | In che anno è uscita Born to Run di Bruce Springsteen? → 1975 | stessa risposta «1975» |
| `azzardo#94` | Qual è l'anno di nascita di Samuel L. Jackson? → 1948 | `azzardo#177` | In che anno è entrata in vigore la Costituzione italiana? → 1948 | stessa risposta «1948» |
| `azzardo#94` | Qual è l'anno di nascita di Samuel L. Jackson? → 1948 | `azzardo#268` | In che anno è iniziato il blocco di Berlino? → 1948 | stessa risposta «1948» |
| `azzardo#95` | Qual è l'anno di nascita di Whoopi Goldberg? → 1955 | `azzardo#179` | In che anno è nato il Patto di Varsavia? → 1955 | stessa risposta «1955» |
| `azzardo#96` | Qual è l'anno di nascita di Eddie Murphy? → 1961 | `azzardo#166` | In che anno è stato costruito il Muro di Berlino? → 1961 | stessa risposta «1961» |
| `azzardo#97` | Qual è l'anno di nascita di Will Smith? → 1968 | `azzardo#167` | In che anno è avvenuta la Primavera di Praga? → 1968 | stessa risposta «1968» |
| `azzardo#97` | Qual è l'anno di nascita di Will Smith? → 1968 | `azzardo#214` | In che anno è uscita Sympathy for the Devil di The Rolling Stones? → 1968 | stessa risposta «1968» |
| `azzardo#99` | Qual è l'anno di nascita di Nicole Kidman? → 1967 | `azzardo#163` | In che anno è avvenuta la Guerra dei Sei Giorni? → 1967 | stessa risposta «1967» |
| `azzardo#99` | Qual è l'anno di nascita di Nicole Kidman? → 1967 | `azzardo#213` | In che anno è uscita A Day in the Life di The Beatles? → 1967 | stessa risposta «1967» |
| `azzardo#100` | Qual è l'anno di nascita di Kate Winslet? → 1975 | `azzardo#164` | In che anno è finita la guerra del Vietnam? → 1975 | stessa risposta «1975» |
| `azzardo#100` | Qual è l'anno di nascita di Kate Winslet? → 1975 | `azzardo#221` | In che anno è uscita Born to Run di Bruce Springsteen? → 1975 | stessa risposta «1975» |
| `azzardo#101` | Qual è l'anno di nascita di Natalie Portman? → 1981 | `azzardo#227` | In che anno è uscita Under Pressure di Queen e David Bowie? → 1981 | stessa risposta «1981» |
| `azzardo#101` | Qual è l'anno di nascita di Natalie Portman? → 1981 | `azzardo#228` | In che anno è uscita Tainted Love di Soft Cell? → 1981 | stessa risposta «1981» |
| `azzardo#102` | Qual è l'anno di nascita di Emma Watson? → 1990 | `azzardo#106` | Qual è l'anno di nascita di Kristen Stewart? → 1990 | stessa risposta «1990» |
| `azzardo#102` | Qual è l'anno di nascita di Emma Watson? → 1990 | `azzardo#160` | In che anno Nelson Mandela è uscito dal carcere? → 1990 | stessa risposta «1990» |
| `azzardo#102` | Qual è l'anno di nascita di Emma Watson? → 1990 | `azzardo#236` | In che anno è uscita Nothing Compares 2 U di Sinéad O'Connor? → 1990 | stessa risposta «1990» |
| `azzardo#103` | Qual è l'anno di nascita di Daniel Radcliffe? → 1989 | `azzardo#107` | Qual è l'anno di nascita di Taylor Swift? → 1989 | stessa risposta «1989» |
| `azzardo#103` | Qual è l'anno di nascita di Daniel Radcliffe? → 1989 | `azzardo#235` | In che anno è uscita Personal Jesus di Depeche Mode? → 1989 | stessa risposta «1989» |
| `azzardo#104` | Qual è l'anno di nascita di Rupert Grint? → 1988 | `azzardo#108` | Qual è l'anno di nascita di Adele? → 1988 | stessa risposta «1988» |
| `azzardo#104` | Qual è l'anno di nascita di Rupert Grint? → 1988 | `azzardo#109` | Qual è l'anno di nascita di Rihanna? → 1988 | stessa risposta «1988» |
| `azzardo#105` | Qual è l'anno di nascita di Robert Pattinson? → 1986 | `azzardo#115` | Qual è l'anno di nascita di Drake? → 1986 | stessa risposta «1986» |
| `azzardo#106` | Qual è l'anno di nascita di Kristen Stewart? → 1990 | `azzardo#160` | In che anno Nelson Mandela è uscito dal carcere? → 1990 | stessa risposta «1990» |
| `azzardo#106` | Qual è l'anno di nascita di Kristen Stewart? → 1990 | `azzardo#236` | In che anno è uscita Nothing Compares 2 U di Sinéad O'Connor? → 1990 | stessa risposta «1990» |
| `azzardo#107` | Qual è l'anno di nascita di Taylor Swift? → 1989 | `azzardo#235` | In che anno è uscita Personal Jesus di Depeche Mode? → 1989 | stessa risposta «1989» |
| `azzardo#108` | Qual è l'anno di nascita di Adele? → 1988 | `azzardo#109` | Qual è l'anno di nascita di Rihanna? → 1988 | stessa risposta «1988» |
| `azzardo#110` | Qual è l'anno di nascita di Shakira? → 1977 | `azzardo#114` | Qual è l'anno di nascita di Kanye West? → 1977 | stessa risposta «1977» |
| `azzardo#110` | Qual è l'anno di nascita di Shakira? → 1977 | `azzardo#223` | In che anno è uscita Heroes di David Bowie? → 1977 | stessa risposta «1977» |
| `azzardo#111` | Qual è l'anno di nascita di Jennifer Lopez? → 1969 | `azzardo#113` | Qual è l'anno di nascita di Jay-Z? → 1969 | stessa risposta «1969» |
| `azzardo#111` | Qual è l'anno di nascita di Jennifer Lopez? → 1969 | `azzardo#215` | In che anno è uscita Space Oddity di David Bowie? → 1969 | stessa risposta «1969» |
| `azzardo#112` | Qual è l'anno di nascita di Eminem? → 1972 | `azzardo#218` | In che anno è uscita Superstition di Stevie Wonder? → 1972 | stessa risposta «1972» |
| `azzardo#113` | Qual è l'anno di nascita di Jay-Z? → 1969 | `azzardo#215` | In che anno è uscita Space Oddity di David Bowie? → 1969 | stessa risposta «1969» |
| `azzardo#114` | Qual è l'anno di nascita di Kanye West? → 1977 | `azzardo#223` | In che anno è uscita Heroes di David Bowie? → 1977 | stessa risposta «1977» |
| `azzardo#116` | Qual è l'anno di nascita di Bruno Mars? → 1985 | `azzardo#143` | In che anno è uscita Uptown Funk di Mark Ronson e Bruno Mars? → 2014 | entità comuni: bruno, mars |
| `azzardo#116` | Qual è l'anno di nascita di Bruno Mars? → 1985 | `azzardo#231` | In che anno è uscita Take On Me di a-ha? → 1985 | stessa risposta «1985» |
| `azzardo#116` | Qual è l'anno di nascita di Bruno Mars? → 1985 | `azzardo#232` | In che anno è uscita West End Girls di Pet Shop Boys? → 1985 | stessa risposta «1985» |
| `azzardo#117` | Qual è l'anno di nascita di Ed Sheeran? → 1991 | `azzardo#170` | In che anno è avvenuta la Guerra del Golfo? → 1991 | stessa risposta «1991» |
| `azzardo#119` | Qual è l'anno di nascita di Billie Eilish? → 2001 | `azzardo#128` | In che anno è uscita How You Remind Me di Nickelback? → 2001 | stessa risposta «2001» |
| `azzardo#121` | In che anno è uscita Stairway to Heaven di Led Zeppelin? → 1971 | `azzardo#217` | In che anno è uscita What's Going On di Marvin Gaye? → 1971 | stessa risposta «1971» |
| `azzardo#123` | In che anno è uscita Torn di Natalie Imbruglia? → 1997 | `azzardo#238` | In che anno è uscita Paranoid Android di Radiohead? → 1997 | stessa risposta «1997» |
| `azzardo#123` | In che anno è uscita Torn di Natalie Imbruglia? → 1997 | `azzardo#239` | In che anno è uscita Song 2 di Blur? → 1997 | stessa risposta «1997» |
| `azzardo#126` | In che anno è uscita Bye Bye Bye di NSYNC? → 2000 | `azzardo#127` | In che anno è uscita In the End di Linkin Park? → 2000 | stessa risposta «2000» |
| `azzardo#130` | In che anno è uscita Crazy in Love di Beyoncé? → 2003 | `azzardo#171` | In che anno è iniziata l'invasione dell'Iraq? → 2003 | stessa risposta «2003» |
| `azzardo#130` | In che anno è uscita Crazy in Love di Beyoncé? → 2003 | `azzardo#240` | In che anno è uscita Seven Nation Army di The White Stripes? → 2003 | stessa risposta «2003» |
| `azzardo#131` | In che anno è uscita Yeah! di Usher? → 2004 | `azzardo#132` | In che anno è uscita Boulevard of Broken Dreams di Green Day? → 2004 | stessa risposta «2004» |
| `azzardo#131` | In che anno è uscita Yeah! di Usher? → 2004 | `azzardo#175` | In che anno è avvenuto lo tsunami dell'Oceano Indiano? → 2004 | stessa risposta «2004» |
| `azzardo#132` | In che anno è uscita Boulevard of Broken Dreams di Green Day? → 2004 | `azzardo#175` | In che anno è avvenuto lo tsunami dell'Oceano Indiano? → 2004 | stessa risposta «2004» |
| `azzardo#135` | In che anno è uscita Viva la Vida di Coldplay? → 2008 | `azzardo#136` | In che anno è uscita Poker Face di Lady Gaga? → 2008 | stessa risposta «2008» |
| `azzardo#135` | In che anno è uscita Viva la Vida di Coldplay? → 2008 | `timeline#166` | Esce Viva la Vida dei Coldplay | entità comuni: coldplay, vida, viva |
| `azzardo#136` | In che anno è uscita Poker Face di Lady Gaga? → 2008 | `azzardo#137` | In che anno è uscita Bad Romance di Lady Gaga? → 2009 | entità comuni: gaga, lady |
| `azzardo#139` | In che anno è uscita Someone Like You di Adele? → 2011 | `azzardo#176` | In che anno è avvenuto il disastro di Fukushima? → 2011 | stessa risposta «2011» |
| `azzardo#141` | In che anno è uscita Get Lucky di Daft Punk? → 2013 | `azzardo#142` | In che anno è uscita Happy di Pharrell Williams? → 2013 | stessa risposta «2013» |
| `azzardo#144` | In che anno è uscita Hello di Adele? → 2015 | `azzardo#172` | In che anno è avvenuto l'attentato al Bataclan? → 2015 | stessa risposta «2015» |
| `azzardo#145` | In che anno è uscita Shape of You di Ed Sheeran? → 2017 | `azzardo#146` | In che anno è uscita Despacito di Luis Fonsi? → 2017 | stessa risposta «2017» |
| `azzardo#147` | In che anno è uscita Old Town Road di Lil Nas X? → 2019 | `azzardo#148` | In che anno è uscita Blinding Lights di The Weeknd? → 2019 | stessa risposta «2019» |
| `azzardo#153` | In che anno è avvenuta la battaglia di Gettysburg? → 1863 | `azzardo#158` | In che anno è avvenuta la battaglia di Trafalgar? → 1805 | testo simile (Jaccard 0.60) |
| `azzardo#154` | In che anno è iniziata la Rivoluzione americana? → 1775 | `azzardo#205` | Qual è l'anno di nascita di Jane Austen? → 1775 | stessa risposta «1775» |
| `azzardo#155` | In che anno Napoleone prese il potere con il colpo di Stato del 18 brumaio? → 1799 | `azzardo#343` | Quanti milioni di abitanti ha Paesi Bassi? → 18 | la risposta «18» compare nel testo dell'altra |
| `azzardo#157` | In che anno è iniziata la campagna di Russia di Napoleone? → 1812 | `azzardo#203` | Qual è l'anno di nascita di Charles Dickens? → 1812 | stessa risposta «1812» |
| `azzardo#159` | In che anno l'India ha ottenuto l'indipendenza? → 1947 | `azzardo#267` | In che anno è stato annunciato il Piano Marshall? → 1947 | stessa risposta «1947» |
| `azzardo#160` | In che anno Nelson Mandela è uscito dal carcere? → 1990 | `azzardo#236` | In che anno è uscita Nothing Compares 2 U di Sinéad O'Connor? → 1990 | stessa risposta «1990» |
| `azzardo#163` | In che anno è avvenuta la Guerra dei Sei Giorni? → 1967 | `azzardo#213` | In che anno è uscita A Day in the Life di The Beatles? → 1967 | stessa risposta «1967» |
| `azzardo#164` | In che anno è finita la guerra del Vietnam? → 1975 | `azzardo#221` | In che anno è uscita Born to Run di Bruce Springsteen? → 1975 | stessa risposta «1975» |
| `azzardo#165` | In che anno è avvenuta la Rivoluzione iraniana? → 1979 | `azzardo#180` | In che anno è avvenuta la Rivoluzione ungherese? → 1956 | testo simile (Jaccard 0.60) |
| `azzardo#165` | In che anno è avvenuta la Rivoluzione iraniana? → 1979 | `azzardo#225` | In che anno è uscita London Calling di The Clash? → 1979 | stessa risposta «1979» |
| `azzardo#166` | In che anno è stato costruito il Muro di Berlino? → 1961 | `timeline#8` | Caduta del Muro di Berlino | gruppo comune «muro-berlino» (gruppo) |
| `azzardo#166` | In che anno è stato costruito il Muro di Berlino? → 1961 | `timeline#119` | Costruzione del Muro di Berlino | gruppo comune «muro-berlino» (gruppo) |
| `azzardo#167` | In che anno è avvenuta la Primavera di Praga? → 1968 | `azzardo#214` | In che anno è uscita Sympathy for the Devil di The Rolling Stones? → 1968 | stessa risposta «1968» |
| `azzardo#168` | In che anno è nato il sindacato Solidarnosc? → 1980 | `azzardo#226` | In che anno è uscita Love Will Tear Us Apart di Joy Division? → 1980 | stessa risposta «1980» |
| `azzardo#169` | In che anno sono stati firmati gli accordi di Dayton? → 1995 | `azzardo#237` | In che anno è uscita Common People di Pulp? → 1995 | stessa risposta «1995» |
| `azzardo#171` | In che anno è iniziata l'invasione dell'Iraq? → 2003 | `azzardo#240` | In che anno è uscita Seven Nation Army di The White Stripes? → 2003 | stessa risposta «2003» |
| `azzardo#172` | In che anno è avvenuto l'attentato al Bataclan? → 2015 | `azzardo#258` | In che anno è avvenuto l'attentato di Sarajevo? → 1914 | testo simile (Jaccard 0.60) |
| `azzardo#174` | In che anno l'OMS ha dichiarato la pandemia di COVID-19? → 2020 | `azzardo#342` | Quanti milioni di abitanti ha Romania? → 19 | la risposta «19» compare nel testo dell'altra |
| `azzardo#177` | In che anno è entrata in vigore la Costituzione italiana? → 1948 | `azzardo#268` | In che anno è iniziato il blocco di Berlino? → 1948 | stessa risposta «1948» |
| `azzardo#177` | In che anno è entrata in vigore la Costituzione italiana? → 1948 | `timeline#70` | Entrata in vigore della Costituzione italiana | gruppo comune «costituzione-italiana» (gruppo) |
| `azzardo#178` | In che anno è nata la NATO? → 1949 | `azzardo#269` | In che anno è nata la Repubblica Popolare Cinese? → 1949 | stessa risposta «1949» |
| `azzardo#185` | Qual è l'anno di nascita di Charles Darwin? → 1809 | `azzardo#202` | Qual è l'anno di nascita di Edgar Allan Poe? → 1809 | stessa risposta «1809» |
| `azzardo#185` | Qual è l'anno di nascita di Charles Darwin? → 1809 | `azzardo#203` | Qual è l'anno di nascita di Charles Dickens? → 1812 | testo simile (Jaccard 0.60) |
| `azzardo#191` | Qual è l'anno di nascita di Vincent van Gogh? → 1853 | `azzardo#256` | In che anno è iniziata la guerra di Crimea? → 1853 | stessa risposta «1853» |
| `azzardo#198` | Qual è l'anno di nascita di Agatha Christie? → 1890 | `azzardo#201` | Qual è l'anno di nascita di H.P. Lovecraft? → 1890 | stessa risposta «1890» |
| `azzardo#215` | In che anno è uscita Space Oddity di David Bowie? → 1969 | `azzardo#223` | In che anno è uscita Heroes di David Bowie? → 1977 | gruppo comune «david-bowie» (gruppo) |
| `azzardo#215` | In che anno è uscita Space Oddity di David Bowie? → 1969 | `azzardo#227` | In che anno è uscita Under Pressure di Queen e David Bowie? → 1981 | gruppo comune «david-bowie» (gruppo) |
| `azzardo#219` | In che anno è uscita Money di Pink Floyd? → 1973 | `azzardo#220` | In che anno è uscita Jolene di Dolly Parton? → 1973 | stessa risposta «1973» |
| `azzardo#221` | In che anno è uscita Born to Run di Bruce Springsteen? → 1975 | `azzardo#222` | In che anno è uscita Dancing in the Dark di Bruce Springsteen? → 1984 | entità comuni: bruce, springsteen |
| `azzardo#222` | In che anno è uscita Dancing in the Dark di Bruce Springsteen? → 1984 | `azzardo#230` | In che anno è uscita When Doves Cry di Prince? → 1984 | stessa risposta «1984» |
| `azzardo#222` | In che anno è uscita Dancing in the Dark di Bruce Springsteen? → 1984 | `timeline#95` | Pubblicato 1984 di Orwell | la risposta «1984» compare nel testo dell'altra |
| `azzardo#223` | In che anno è uscita Heroes di David Bowie? → 1977 | `azzardo#227` | In che anno è uscita Under Pressure di Queen e David Bowie? → 1981 | gruppo comune «david-bowie» (gruppo) |
| `azzardo#227` | In che anno è uscita Under Pressure di Queen e David Bowie? → 1981 | `azzardo#228` | In che anno è uscita Tainted Love di Soft Cell? → 1981 | stessa risposta «1981» |
| `azzardo#230` | In che anno è uscita When Doves Cry di Prince? → 1984 | `timeline#95` | Pubblicato 1984 di Orwell | la risposta «1984» compare nel testo dell'altra |
| `azzardo#231` | In che anno è uscita Take On Me di a-ha? → 1985 | `azzardo#232` | In che anno è uscita West End Girls di Pet Shop Boys? → 1985 | stessa risposta «1985» |
| `azzardo#233` | In che anno è uscita Sweet Child o' Mine di Guns N' Roses? → 1987 | `azzardo#234` | In che anno è uscita Where the Streets Have No Name di U2? → 1987 | stessa risposta «1987» |
| `azzardo#238` | In che anno è uscita Paranoid Android di Radiohead? → 1997 | `azzardo#239` | In che anno è uscita Song 2 di Blur? → 1997 | stessa risposta «1997» |
| `azzardo#241` | In che anno è caduta Costantinopoli? → 1453 | `azzardo#242` | In che anno è finita la Guerra dei Cent'anni? → 1453 | stessa risposta «1453» |
| `azzardo#241` | In che anno è caduta Costantinopoli? → 1453 | `timeline#114` | Caduta di Costantinopoli | gruppo comune «caduta-costantinopoli» (gruppo) |
| `azzardo#243` | In che anno è iniziata la Guerra delle Due Rose? → 1455 | `azzardo#244` | In che anno Gutenberg stampò la sua Bibbia? → 1455 | stessa risposta «1455» |
| `azzardo#246` | In che anno è stato firmato il Trattato di Tordesillas? → 1494 | `azzardo#259` | In che anno è stato firmato il Trattato di Versailles? → 1919 | testo simile (Jaccard 0.60) |
| `azzardo#256` | In che anno è iniziata la guerra di Crimea? → 1853 | `azzardo#270` | In che anno è iniziata la guerra di Corea? → 1950 | testo simile (Jaccard 0.60) |
| `azzardo#257` | In che anno si è tenuta la Conferenza di Berlino? → 1884 | `azzardo#265` | In che anno si è tenuta la Conferenza di Yalta? → 1945 | testo simile (Jaccard 0.60) |
| `azzardo#261` | In che anno sono state approvate le leggi razziali in Italia? → 1938 | `azzardo#262` | In che anno è avvenuta la Notte dei cristalli? → 1938 | stessa risposta «1938» |
| `azzardo#265` | In che anno si è tenuta la Conferenza di Yalta? → 1945 | `azzardo#266` | In che anno è iniziato il processo di Norimberga? → 1945 | stessa risposta «1945» |
| `azzardo#271` | Quanti paesi confinano con Italia? → 6 | `azzardo#321` | Quanti paesi confinano con India? → 6 | stessa risposta «6» |
| `azzardo#271` | Quanti paesi confinano con Italia? → 6 | `azzardo#330` | Quanti paesi confinano con Sudafrica? → 6 | stessa risposta «6» |
| `azzardo#271` | Quanti paesi confinano con Italia? → 6 | `azzardo#339` | Quanti milioni di abitanti ha Danimarca? → 6 | stessa risposta «6» |
| `azzardo#271` | Quanti paesi confinano con Italia? → 6 | `azzardo#340` | Quanti milioni di abitanti ha Finlandia? → 6 | stessa risposta «6» |
| `azzardo#272` | Quanti paesi confinano con Francia? → 8 | `azzardo#276` | Quanti paesi confinano con Austria? → 8 | stessa risposta «8» |
| `azzardo#272` | Quanti paesi confinano con Francia? → 8 | `azzardo#291` | Quanti paesi confinano con Serbia? → 8 | stessa risposta «8» |
| `azzardo#272` | Quanti paesi confinano con Francia? → 8 | `azzardo#328` | Quanti paesi confinano con Turchia? → 8 | stessa risposta «8» |
| `azzardo#273` | Quanti paesi confinano con Germania? → 9 | `azzardo#345` | Quanti milioni di abitanti ha Austria? → 9 | stessa risposta «9» |
| `azzardo#273` | Quanti paesi confinano con Germania? → 9 | `azzardo#346` | Quanti milioni di abitanti ha Svizzera? → 9 | stessa risposta «9» |
| `azzardo#274` | Quanti paesi confinano con Spagna? → 5 | `azzardo#275` | Quanti paesi confinano con Svizzera? → 5 | stessa risposta «5» |
| `azzardo#274` | Quanti paesi confinano con Spagna? → 5 | `azzardo#287` | Quanti paesi confinano con Slovacchia? → 5 | stessa risposta «5» |
| `azzardo#274` | Quanti paesi confinano con Spagna? → 5 | `azzardo#290` | Quanti paesi confinano con Croazia? → 5 | stessa risposta «5» |
| `azzardo#274` | Quanti paesi confinano con Spagna? → 5 | `azzardo#292` | Quanti paesi confinano con Romania? → 5 | stessa risposta «5» |
| `azzardo#274` | Quanti paesi confinano con Spagna? → 5 | `azzardo#293` | Quanti paesi confinano con Bulgaria? → 5 | stessa risposta «5» |
| `azzardo#274` | Quanti paesi confinano con Spagna? → 5 | `azzardo#296` | Quanti paesi confinano con Macedonia del Nord? → 5 | stessa risposta «5» |
| `azzardo#274` | Quanti paesi confinano con Spagna? → 5 | `azzardo#297` | Quanti paesi confinano con Montenegro? → 5 | stessa risposta «5» |
| `azzardo#274` | Quanti paesi confinano con Spagna? → 5 | `azzardo#302` | Quanti paesi confinano con Argentina? → 5 | stessa risposta «5» |
| `azzardo#274` | Quanti paesi confinano con Spagna? → 5 | `azzardo#304` | Quanti paesi confinano con Perù? → 5 | stessa risposta «5» |
| `azzardo#274` | Quanti paesi confinano con Spagna? → 5 | `azzardo#305` | Quanti paesi confinano con Colombia? → 5 | stessa risposta «5» |
| `azzardo#274` | Quanti paesi confinano con Spagna? → 5 | `azzardo#308` | Quanti paesi confinano con Bolivia? → 5 | stessa risposta «5» |
| `azzardo#274` | Quanti paesi confinano con Spagna? → 5 | `azzardo#324` | Quanti paesi confinano con Kazakistan? → 5 | stessa risposta «5» |
| `azzardo#274` | Quanti paesi confinano con Spagna? → 5 | `azzardo#325` | Quanti paesi confinano con Uzbekistan? → 5 | stessa risposta «5» |
| `azzardo#274` | Quanti paesi confinano con Spagna? → 5 | `azzardo#338` | Quanti milioni di abitanti ha Norvegia? → 5 | stessa risposta «5» |
| `azzardo#274` | Quanti paesi confinano con Spagna? → 5 | `azzardo#347` | Quanti milioni di abitanti ha Irlanda? → 5 | stessa risposta «5» |
| `azzardo#274` | Quanti paesi confinano con Spagna? → 5 | `azzardo#350` | Quanti milioni di abitanti ha Slovacchia? → 5 | stessa risposta «5» |
| `azzardo#275` | Quanti paesi confinano con Svizzera? → 5 | `azzardo#287` | Quanti paesi confinano con Slovacchia? → 5 | stessa risposta «5» |
| `azzardo#275` | Quanti paesi confinano con Svizzera? → 5 | `azzardo#290` | Quanti paesi confinano con Croazia? → 5 | stessa risposta «5» |
| `azzardo#275` | Quanti paesi confinano con Svizzera? → 5 | `azzardo#292` | Quanti paesi confinano con Romania? → 5 | stessa risposta «5» |
| `azzardo#275` | Quanti paesi confinano con Svizzera? → 5 | `azzardo#293` | Quanti paesi confinano con Bulgaria? → 5 | stessa risposta «5» |
| `azzardo#275` | Quanti paesi confinano con Svizzera? → 5 | `azzardo#296` | Quanti paesi confinano con Macedonia del Nord? → 5 | stessa risposta «5» |
| `azzardo#275` | Quanti paesi confinano con Svizzera? → 5 | `azzardo#297` | Quanti paesi confinano con Montenegro? → 5 | stessa risposta «5» |
| `azzardo#275` | Quanti paesi confinano con Svizzera? → 5 | `azzardo#302` | Quanti paesi confinano con Argentina? → 5 | stessa risposta «5» |
| `azzardo#275` | Quanti paesi confinano con Svizzera? → 5 | `azzardo#304` | Quanti paesi confinano con Perù? → 5 | stessa risposta «5» |
| `azzardo#275` | Quanti paesi confinano con Svizzera? → 5 | `azzardo#305` | Quanti paesi confinano con Colombia? → 5 | stessa risposta «5» |
| `azzardo#275` | Quanti paesi confinano con Svizzera? → 5 | `azzardo#308` | Quanti paesi confinano con Bolivia? → 5 | stessa risposta «5» |
| `azzardo#275` | Quanti paesi confinano con Svizzera? → 5 | `azzardo#324` | Quanti paesi confinano con Kazakistan? → 5 | stessa risposta «5» |
| `azzardo#275` | Quanti paesi confinano con Svizzera? → 5 | `azzardo#325` | Quanti paesi confinano con Uzbekistan? → 5 | stessa risposta «5» |
| `azzardo#275` | Quanti paesi confinano con Svizzera? → 5 | `azzardo#338` | Quanti milioni di abitanti ha Norvegia? → 5 | stessa risposta «5» |
| `azzardo#275` | Quanti paesi confinano con Svizzera? → 5 | `azzardo#347` | Quanti milioni di abitanti ha Irlanda? → 5 | stessa risposta «5» |
| `azzardo#275` | Quanti paesi confinano con Svizzera? → 5 | `azzardo#350` | Quanti milioni di abitanti ha Slovacchia? → 5 | stessa risposta «5» |
| `azzardo#276` | Quanti paesi confinano con Austria? → 8 | `azzardo#291` | Quanti paesi confinano con Serbia? → 8 | stessa risposta «8» |
| `azzardo#276` | Quanti paesi confinano con Austria? → 8 | `azzardo#328` | Quanti paesi confinano con Turchia? → 8 | stessa risposta «8» |
| `azzardo#277` | Quanti paesi confinano con Portogallo? → 1 | `azzardo#281` | Quanti paesi confinano con Danimarca? → 1 | stessa risposta «1» |
| `azzardo#277` | Quanti paesi confinano con Portogallo? → 1 | `azzardo#299` | Quanti paesi confinano con Irlanda? → 1 | stessa risposta «1» |
| `azzardo#277` | Quanti paesi confinano con Portogallo? → 1 | `azzardo#300` | Quanti paesi confinano con Regno Unito? → 1 | stessa risposta «1» |
| `azzardo#277` | Quanti paesi confinano con Portogallo? → 1 | `azzardo#319` | Quanti paesi confinano con Canada? → 1 | stessa risposta «1» |
| `azzardo#278` | Quanti paesi confinano con Belgio? → 4 | `azzardo#286` | Quanti paesi confinano con Cechia? → 4 | stessa risposta «4» |
| `azzardo#278` | Quanti paesi confinano con Belgio? → 4 | `azzardo#289` | Quanti paesi confinano con Slovenia? → 4 | stessa risposta «4» |
| `azzardo#278` | Quanti paesi confinano con Belgio? → 4 | `azzardo#294` | Quanti paesi confinano con Grecia? → 4 | stessa risposta «4» |
| `azzardo#278` | Quanti paesi confinano con Belgio? → 4 | `azzardo#295` | Quanti paesi confinano con Albania? → 4 | stessa risposta «4» |
| `azzardo#278` | Quanti paesi confinano con Belgio? → 4 | `azzardo#312` | Quanti paesi confinano con Guatemala? → 4 | stessa risposta «4» |
| `azzardo#278` | Quanti paesi confinano con Belgio? → 4 | `azzardo#326` | Quanti paesi confinano con Turkmenistan? → 4 | stessa risposta «4» |
| `azzardo#279` | Quanti paesi confinano con Paesi Bassi? → 2 | `azzardo#283` | Quanti paesi confinano con Svezia? → 2 | stessa risposta «2» |
| `azzardo#279` | Quanti paesi confinano con Paesi Bassi? → 2 | `azzardo#307` | Quanti paesi confinano con Ecuador? → 2 | stessa risposta «2» |
| `azzardo#279` | Quanti paesi confinano con Paesi Bassi? → 2 | `azzardo#310` | Quanti paesi confinano con Uruguay? → 2 | stessa risposta «2» |
| `azzardo#279` | Quanti paesi confinano con Paesi Bassi? → 2 | `azzardo#314` | Quanti paesi confinano con El Salvador? → 2 | stessa risposta «2» |
| `azzardo#279` | Quanti paesi confinano con Paesi Bassi? → 2 | `azzardo#315` | Quanti paesi confinano con Nicaragua? → 2 | stessa risposta «2» |
| `azzardo#279` | Quanti paesi confinano con Paesi Bassi? → 2 | `azzardo#316` | Quanti paesi confinano con Costa Rica? → 2 | stessa risposta «2» |
| `azzardo#279` | Quanti paesi confinano con Paesi Bassi? → 2 | `azzardo#317` | Quanti paesi confinano con Panama? → 2 | stessa risposta «2» |
| `azzardo#279` | Quanti paesi confinano con Paesi Bassi? → 2 | `azzardo#318` | Quanti paesi confinano con Stati Uniti? → 2 | stessa risposta «2» |
| `azzardo#279` | Quanti paesi confinano con Paesi Bassi? → 2 | `azzardo#323` | Quanti paesi confinano con Mongolia? → 2 | stessa risposta «2» |
| `azzardo#279` | Quanti paesi confinano con Paesi Bassi? → 2 | `azzardo#343` | Quanti milioni di abitanti ha Paesi Bassi? → 18 | entità comuni: bassi, paesi |
| `azzardo#280` | Quanti paesi confinano con Lussemburgo? → 3 | `azzardo#282` | Quanti paesi confinano con Norvegia? → 3 | stessa risposta «3» |
| `azzardo#280` | Quanti paesi confinano con Lussemburgo? → 3 | `azzardo#284` | Quanti paesi confinano con Finlandia? → 3 | stessa risposta «3» |
| `azzardo#280` | Quanti paesi confinano con Lussemburgo? → 3 | `azzardo#298` | Quanti paesi confinano con Bosnia ed Erzegovina? → 3 | stessa risposta «3» |
| `azzardo#280` | Quanti paesi confinano con Lussemburgo? → 3 | `azzardo#303` | Quanti paesi confinano con Cile? → 3 | stessa risposta «3» |
| `azzardo#280` | Quanti paesi confinano con Lussemburgo? → 3 | `azzardo#306` | Quanti paesi confinano con Venezuela? → 3 | stessa risposta «3» |
| `azzardo#280` | Quanti paesi confinano con Lussemburgo? → 3 | `azzardo#309` | Quanti paesi confinano con Paraguay? → 3 | stessa risposta «3» |
| `azzardo#280` | Quanti paesi confinano con Lussemburgo? → 3 | `azzardo#311` | Quanti paesi confinano con Messico? → 3 | stessa risposta «3» |
| `azzardo#280` | Quanti paesi confinano con Lussemburgo? → 3 | `azzardo#313` | Quanti paesi confinano con Honduras? → 3 | stessa risposta «3» |
| `azzardo#281` | Quanti paesi confinano con Danimarca? → 1 | `azzardo#299` | Quanti paesi confinano con Irlanda? → 1 | stessa risposta «1» |
| `azzardo#281` | Quanti paesi confinano con Danimarca? → 1 | `azzardo#300` | Quanti paesi confinano con Regno Unito? → 1 | stessa risposta «1» |
| `azzardo#281` | Quanti paesi confinano con Danimarca? → 1 | `azzardo#319` | Quanti paesi confinano con Canada? → 1 | stessa risposta «1» |
| `azzardo#282` | Quanti paesi confinano con Norvegia? → 3 | `azzardo#284` | Quanti paesi confinano con Finlandia? → 3 | stessa risposta «3» |
| `azzardo#282` | Quanti paesi confinano con Norvegia? → 3 | `azzardo#298` | Quanti paesi confinano con Bosnia ed Erzegovina? → 3 | stessa risposta «3» |
| `azzardo#282` | Quanti paesi confinano con Norvegia? → 3 | `azzardo#303` | Quanti paesi confinano con Cile? → 3 | stessa risposta «3» |
| `azzardo#282` | Quanti paesi confinano con Norvegia? → 3 | `azzardo#306` | Quanti paesi confinano con Venezuela? → 3 | stessa risposta «3» |
| `azzardo#282` | Quanti paesi confinano con Norvegia? → 3 | `azzardo#309` | Quanti paesi confinano con Paraguay? → 3 | stessa risposta «3» |
| `azzardo#282` | Quanti paesi confinano con Norvegia? → 3 | `azzardo#311` | Quanti paesi confinano con Messico? → 3 | stessa risposta «3» |
| `azzardo#282` | Quanti paesi confinano con Norvegia? → 3 | `azzardo#313` | Quanti paesi confinano con Honduras? → 3 | stessa risposta «3» |
| `azzardo#283` | Quanti paesi confinano con Svezia? → 2 | `azzardo#307` | Quanti paesi confinano con Ecuador? → 2 | stessa risposta «2» |
| `azzardo#283` | Quanti paesi confinano con Svezia? → 2 | `azzardo#310` | Quanti paesi confinano con Uruguay? → 2 | stessa risposta «2» |
| `azzardo#283` | Quanti paesi confinano con Svezia? → 2 | `azzardo#314` | Quanti paesi confinano con El Salvador? → 2 | stessa risposta «2» |
| `azzardo#283` | Quanti paesi confinano con Svezia? → 2 | `azzardo#315` | Quanti paesi confinano con Nicaragua? → 2 | stessa risposta «2» |
| `azzardo#283` | Quanti paesi confinano con Svezia? → 2 | `azzardo#316` | Quanti paesi confinano con Costa Rica? → 2 | stessa risposta «2» |
| `azzardo#283` | Quanti paesi confinano con Svezia? → 2 | `azzardo#317` | Quanti paesi confinano con Panama? → 2 | stessa risposta «2» |
| `azzardo#283` | Quanti paesi confinano con Svezia? → 2 | `azzardo#318` | Quanti paesi confinano con Stati Uniti? → 2 | stessa risposta «2» |
| `azzardo#283` | Quanti paesi confinano con Svezia? → 2 | `azzardo#323` | Quanti paesi confinano con Mongolia? → 2 | stessa risposta «2» |
| `azzardo#284` | Quanti paesi confinano con Finlandia? → 3 | `azzardo#298` | Quanti paesi confinano con Bosnia ed Erzegovina? → 3 | stessa risposta «3» |
| `azzardo#284` | Quanti paesi confinano con Finlandia? → 3 | `azzardo#303` | Quanti paesi confinano con Cile? → 3 | stessa risposta «3» |
| `azzardo#284` | Quanti paesi confinano con Finlandia? → 3 | `azzardo#306` | Quanti paesi confinano con Venezuela? → 3 | stessa risposta «3» |
| `azzardo#284` | Quanti paesi confinano con Finlandia? → 3 | `azzardo#309` | Quanti paesi confinano con Paraguay? → 3 | stessa risposta «3» |
| `azzardo#284` | Quanti paesi confinano con Finlandia? → 3 | `azzardo#311` | Quanti paesi confinano con Messico? → 3 | stessa risposta «3» |
| `azzardo#284` | Quanti paesi confinano con Finlandia? → 3 | `azzardo#313` | Quanti paesi confinano con Honduras? → 3 | stessa risposta «3» |
| `azzardo#285` | Quanti paesi confinano con Polonia? → 7 | `azzardo#288` | Quanti paesi confinano con Ungheria? → 7 | stessa risposta «7» |
| `azzardo#285` | Quanti paesi confinano con Polonia? → 7 | `azzardo#327` | Quanti paesi confinano con Iran? → 7 | stessa risposta «7» |
| `azzardo#285` | Quanti paesi confinano con Polonia? → 7 | `azzardo#329` | Quanti paesi confinano con Algeria? → 7 | stessa risposta «7» |
| `azzardo#286` | Quanti paesi confinano con Cechia? → 4 | `azzardo#289` | Quanti paesi confinano con Slovenia? → 4 | stessa risposta «4» |
| `azzardo#286` | Quanti paesi confinano con Cechia? → 4 | `azzardo#294` | Quanti paesi confinano con Grecia? → 4 | stessa risposta «4» |
| `azzardo#286` | Quanti paesi confinano con Cechia? → 4 | `azzardo#295` | Quanti paesi confinano con Albania? → 4 | stessa risposta «4» |
| `azzardo#286` | Quanti paesi confinano con Cechia? → 4 | `azzardo#312` | Quanti paesi confinano con Guatemala? → 4 | stessa risposta «4» |
| `azzardo#286` | Quanti paesi confinano con Cechia? → 4 | `azzardo#326` | Quanti paesi confinano con Turkmenistan? → 4 | stessa risposta «4» |
| `azzardo#287` | Quanti paesi confinano con Slovacchia? → 5 | `azzardo#290` | Quanti paesi confinano con Croazia? → 5 | stessa risposta «5» |
| `azzardo#287` | Quanti paesi confinano con Slovacchia? → 5 | `azzardo#292` | Quanti paesi confinano con Romania? → 5 | stessa risposta «5» |
| `azzardo#287` | Quanti paesi confinano con Slovacchia? → 5 | `azzardo#293` | Quanti paesi confinano con Bulgaria? → 5 | stessa risposta «5» |
| `azzardo#287` | Quanti paesi confinano con Slovacchia? → 5 | `azzardo#296` | Quanti paesi confinano con Macedonia del Nord? → 5 | stessa risposta «5» |
| `azzardo#287` | Quanti paesi confinano con Slovacchia? → 5 | `azzardo#297` | Quanti paesi confinano con Montenegro? → 5 | stessa risposta «5» |
| `azzardo#287` | Quanti paesi confinano con Slovacchia? → 5 | `azzardo#302` | Quanti paesi confinano con Argentina? → 5 | stessa risposta «5» |
| `azzardo#287` | Quanti paesi confinano con Slovacchia? → 5 | `azzardo#304` | Quanti paesi confinano con Perù? → 5 | stessa risposta «5» |
| `azzardo#287` | Quanti paesi confinano con Slovacchia? → 5 | `azzardo#305` | Quanti paesi confinano con Colombia? → 5 | stessa risposta «5» |
| `azzardo#287` | Quanti paesi confinano con Slovacchia? → 5 | `azzardo#308` | Quanti paesi confinano con Bolivia? → 5 | stessa risposta «5» |
| `azzardo#287` | Quanti paesi confinano con Slovacchia? → 5 | `azzardo#324` | Quanti paesi confinano con Kazakistan? → 5 | stessa risposta «5» |
| `azzardo#287` | Quanti paesi confinano con Slovacchia? → 5 | `azzardo#325` | Quanti paesi confinano con Uzbekistan? → 5 | stessa risposta «5» |
| `azzardo#287` | Quanti paesi confinano con Slovacchia? → 5 | `azzardo#338` | Quanti milioni di abitanti ha Norvegia? → 5 | stessa risposta «5» |
| `azzardo#287` | Quanti paesi confinano con Slovacchia? → 5 | `azzardo#347` | Quanti milioni di abitanti ha Irlanda? → 5 | stessa risposta «5» |
| `azzardo#287` | Quanti paesi confinano con Slovacchia? → 5 | `azzardo#350` | Quanti milioni di abitanti ha Slovacchia? → 5 | stessa risposta «5» |
| `azzardo#288` | Quanti paesi confinano con Ungheria? → 7 | `azzardo#327` | Quanti paesi confinano con Iran? → 7 | stessa risposta «7» |
| `azzardo#288` | Quanti paesi confinano con Ungheria? → 7 | `azzardo#329` | Quanti paesi confinano con Algeria? → 7 | stessa risposta «7» |
| `azzardo#289` | Quanti paesi confinano con Slovenia? → 4 | `azzardo#294` | Quanti paesi confinano con Grecia? → 4 | stessa risposta «4» |
| `azzardo#289` | Quanti paesi confinano con Slovenia? → 4 | `azzardo#295` | Quanti paesi confinano con Albania? → 4 | stessa risposta «4» |
| `azzardo#289` | Quanti paesi confinano con Slovenia? → 4 | `azzardo#312` | Quanti paesi confinano con Guatemala? → 4 | stessa risposta «4» |
| `azzardo#289` | Quanti paesi confinano con Slovenia? → 4 | `azzardo#326` | Quanti paesi confinano con Turkmenistan? → 4 | stessa risposta «4» |
| `azzardo#290` | Quanti paesi confinano con Croazia? → 5 | `azzardo#292` | Quanti paesi confinano con Romania? → 5 | stessa risposta «5» |
| `azzardo#290` | Quanti paesi confinano con Croazia? → 5 | `azzardo#293` | Quanti paesi confinano con Bulgaria? → 5 | stessa risposta «5» |
| `azzardo#290` | Quanti paesi confinano con Croazia? → 5 | `azzardo#296` | Quanti paesi confinano con Macedonia del Nord? → 5 | stessa risposta «5» |
| `azzardo#290` | Quanti paesi confinano con Croazia? → 5 | `azzardo#297` | Quanti paesi confinano con Montenegro? → 5 | stessa risposta «5» |
| `azzardo#290` | Quanti paesi confinano con Croazia? → 5 | `azzardo#302` | Quanti paesi confinano con Argentina? → 5 | stessa risposta «5» |
| `azzardo#290` | Quanti paesi confinano con Croazia? → 5 | `azzardo#304` | Quanti paesi confinano con Perù? → 5 | stessa risposta «5» |
| `azzardo#290` | Quanti paesi confinano con Croazia? → 5 | `azzardo#305` | Quanti paesi confinano con Colombia? → 5 | stessa risposta «5» |
| `azzardo#290` | Quanti paesi confinano con Croazia? → 5 | `azzardo#308` | Quanti paesi confinano con Bolivia? → 5 | stessa risposta «5» |
| `azzardo#290` | Quanti paesi confinano con Croazia? → 5 | `azzardo#324` | Quanti paesi confinano con Kazakistan? → 5 | stessa risposta «5» |
| `azzardo#290` | Quanti paesi confinano con Croazia? → 5 | `azzardo#325` | Quanti paesi confinano con Uzbekistan? → 5 | stessa risposta «5» |
| `azzardo#290` | Quanti paesi confinano con Croazia? → 5 | `azzardo#338` | Quanti milioni di abitanti ha Norvegia? → 5 | stessa risposta «5» |
| `azzardo#290` | Quanti paesi confinano con Croazia? → 5 | `azzardo#347` | Quanti milioni di abitanti ha Irlanda? → 5 | stessa risposta «5» |
| `azzardo#290` | Quanti paesi confinano con Croazia? → 5 | `azzardo#350` | Quanti milioni di abitanti ha Slovacchia? → 5 | stessa risposta «5» |
| `azzardo#291` | Quanti paesi confinano con Serbia? → 8 | `azzardo#328` | Quanti paesi confinano con Turchia? → 8 | stessa risposta «8» |
| `azzardo#292` | Quanti paesi confinano con Romania? → 5 | `azzardo#293` | Quanti paesi confinano con Bulgaria? → 5 | stessa risposta «5» |
| `azzardo#292` | Quanti paesi confinano con Romania? → 5 | `azzardo#296` | Quanti paesi confinano con Macedonia del Nord? → 5 | stessa risposta «5» |
| `azzardo#292` | Quanti paesi confinano con Romania? → 5 | `azzardo#297` | Quanti paesi confinano con Montenegro? → 5 | stessa risposta «5» |
| `azzardo#292` | Quanti paesi confinano con Romania? → 5 | `azzardo#302` | Quanti paesi confinano con Argentina? → 5 | stessa risposta «5» |
| `azzardo#292` | Quanti paesi confinano con Romania? → 5 | `azzardo#304` | Quanti paesi confinano con Perù? → 5 | stessa risposta «5» |
| `azzardo#292` | Quanti paesi confinano con Romania? → 5 | `azzardo#305` | Quanti paesi confinano con Colombia? → 5 | stessa risposta «5» |
| `azzardo#292` | Quanti paesi confinano con Romania? → 5 | `azzardo#308` | Quanti paesi confinano con Bolivia? → 5 | stessa risposta «5» |
| `azzardo#292` | Quanti paesi confinano con Romania? → 5 | `azzardo#324` | Quanti paesi confinano con Kazakistan? → 5 | stessa risposta «5» |
| `azzardo#292` | Quanti paesi confinano con Romania? → 5 | `azzardo#325` | Quanti paesi confinano con Uzbekistan? → 5 | stessa risposta «5» |
| `azzardo#292` | Quanti paesi confinano con Romania? → 5 | `azzardo#338` | Quanti milioni di abitanti ha Norvegia? → 5 | stessa risposta «5» |
| `azzardo#292` | Quanti paesi confinano con Romania? → 5 | `azzardo#347` | Quanti milioni di abitanti ha Irlanda? → 5 | stessa risposta «5» |
| `azzardo#292` | Quanti paesi confinano con Romania? → 5 | `azzardo#350` | Quanti milioni di abitanti ha Slovacchia? → 5 | stessa risposta «5» |
| `azzardo#293` | Quanti paesi confinano con Bulgaria? → 5 | `azzardo#296` | Quanti paesi confinano con Macedonia del Nord? → 5 | stessa risposta «5» |
| `azzardo#293` | Quanti paesi confinano con Bulgaria? → 5 | `azzardo#297` | Quanti paesi confinano con Montenegro? → 5 | stessa risposta «5» |
| `azzardo#293` | Quanti paesi confinano con Bulgaria? → 5 | `azzardo#302` | Quanti paesi confinano con Argentina? → 5 | stessa risposta «5» |
| `azzardo#293` | Quanti paesi confinano con Bulgaria? → 5 | `azzardo#304` | Quanti paesi confinano con Perù? → 5 | stessa risposta «5» |
| `azzardo#293` | Quanti paesi confinano con Bulgaria? → 5 | `azzardo#305` | Quanti paesi confinano con Colombia? → 5 | stessa risposta «5» |
| `azzardo#293` | Quanti paesi confinano con Bulgaria? → 5 | `azzardo#308` | Quanti paesi confinano con Bolivia? → 5 | stessa risposta «5» |
| `azzardo#293` | Quanti paesi confinano con Bulgaria? → 5 | `azzardo#324` | Quanti paesi confinano con Kazakistan? → 5 | stessa risposta «5» |
| `azzardo#293` | Quanti paesi confinano con Bulgaria? → 5 | `azzardo#325` | Quanti paesi confinano con Uzbekistan? → 5 | stessa risposta «5» |
| `azzardo#293` | Quanti paesi confinano con Bulgaria? → 5 | `azzardo#338` | Quanti milioni di abitanti ha Norvegia? → 5 | stessa risposta «5» |
| `azzardo#293` | Quanti paesi confinano con Bulgaria? → 5 | `azzardo#347` | Quanti milioni di abitanti ha Irlanda? → 5 | stessa risposta «5» |
| `azzardo#293` | Quanti paesi confinano con Bulgaria? → 5 | `azzardo#350` | Quanti milioni di abitanti ha Slovacchia? → 5 | stessa risposta «5» |
| `azzardo#294` | Quanti paesi confinano con Grecia? → 4 | `azzardo#295` | Quanti paesi confinano con Albania? → 4 | stessa risposta «4» |
| `azzardo#294` | Quanti paesi confinano con Grecia? → 4 | `azzardo#312` | Quanti paesi confinano con Guatemala? → 4 | stessa risposta «4» |
| `azzardo#294` | Quanti paesi confinano con Grecia? → 4 | `azzardo#326` | Quanti paesi confinano con Turkmenistan? → 4 | stessa risposta «4» |
| `azzardo#295` | Quanti paesi confinano con Albania? → 4 | `azzardo#312` | Quanti paesi confinano con Guatemala? → 4 | stessa risposta «4» |
| `azzardo#295` | Quanti paesi confinano con Albania? → 4 | `azzardo#326` | Quanti paesi confinano con Turkmenistan? → 4 | stessa risposta «4» |
| `azzardo#296` | Quanti paesi confinano con Macedonia del Nord? → 5 | `azzardo#297` | Quanti paesi confinano con Montenegro? → 5 | stessa risposta «5» |
| `azzardo#296` | Quanti paesi confinano con Macedonia del Nord? → 5 | `azzardo#302` | Quanti paesi confinano con Argentina? → 5 | stessa risposta «5» |
| `azzardo#296` | Quanti paesi confinano con Macedonia del Nord? → 5 | `azzardo#304` | Quanti paesi confinano con Perù? → 5 | stessa risposta «5» |
| `azzardo#296` | Quanti paesi confinano con Macedonia del Nord? → 5 | `azzardo#305` | Quanti paesi confinano con Colombia? → 5 | stessa risposta «5» |
| `azzardo#296` | Quanti paesi confinano con Macedonia del Nord? → 5 | `azzardo#308` | Quanti paesi confinano con Bolivia? → 5 | stessa risposta «5» |
| `azzardo#296` | Quanti paesi confinano con Macedonia del Nord? → 5 | `azzardo#324` | Quanti paesi confinano con Kazakistan? → 5 | stessa risposta «5» |
| `azzardo#296` | Quanti paesi confinano con Macedonia del Nord? → 5 | `azzardo#325` | Quanti paesi confinano con Uzbekistan? → 5 | stessa risposta «5» |
| `azzardo#296` | Quanti paesi confinano con Macedonia del Nord? → 5 | `azzardo#338` | Quanti milioni di abitanti ha Norvegia? → 5 | stessa risposta «5» |
| `azzardo#296` | Quanti paesi confinano con Macedonia del Nord? → 5 | `azzardo#347` | Quanti milioni di abitanti ha Irlanda? → 5 | stessa risposta «5» |
| `azzardo#296` | Quanti paesi confinano con Macedonia del Nord? → 5 | `azzardo#350` | Quanti milioni di abitanti ha Slovacchia? → 5 | stessa risposta «5» |
| `azzardo#297` | Quanti paesi confinano con Montenegro? → 5 | `azzardo#302` | Quanti paesi confinano con Argentina? → 5 | stessa risposta «5» |
| `azzardo#297` | Quanti paesi confinano con Montenegro? → 5 | `azzardo#304` | Quanti paesi confinano con Perù? → 5 | stessa risposta «5» |
| `azzardo#297` | Quanti paesi confinano con Montenegro? → 5 | `azzardo#305` | Quanti paesi confinano con Colombia? → 5 | stessa risposta «5» |
| `azzardo#297` | Quanti paesi confinano con Montenegro? → 5 | `azzardo#308` | Quanti paesi confinano con Bolivia? → 5 | stessa risposta «5» |
| `azzardo#297` | Quanti paesi confinano con Montenegro? → 5 | `azzardo#324` | Quanti paesi confinano con Kazakistan? → 5 | stessa risposta «5» |
| `azzardo#297` | Quanti paesi confinano con Montenegro? → 5 | `azzardo#325` | Quanti paesi confinano con Uzbekistan? → 5 | stessa risposta «5» |
| `azzardo#297` | Quanti paesi confinano con Montenegro? → 5 | `azzardo#338` | Quanti milioni di abitanti ha Norvegia? → 5 | stessa risposta «5» |
| `azzardo#297` | Quanti paesi confinano con Montenegro? → 5 | `azzardo#347` | Quanti milioni di abitanti ha Irlanda? → 5 | stessa risposta «5» |
| `azzardo#297` | Quanti paesi confinano con Montenegro? → 5 | `azzardo#350` | Quanti milioni di abitanti ha Slovacchia? → 5 | stessa risposta «5» |
| `azzardo#298` | Quanti paesi confinano con Bosnia ed Erzegovina? → 3 | `azzardo#303` | Quanti paesi confinano con Cile? → 3 | stessa risposta «3» |
| `azzardo#298` | Quanti paesi confinano con Bosnia ed Erzegovina? → 3 | `azzardo#306` | Quanti paesi confinano con Venezuela? → 3 | stessa risposta «3» |
| `azzardo#298` | Quanti paesi confinano con Bosnia ed Erzegovina? → 3 | `azzardo#309` | Quanti paesi confinano con Paraguay? → 3 | stessa risposta «3» |
| `azzardo#298` | Quanti paesi confinano con Bosnia ed Erzegovina? → 3 | `azzardo#311` | Quanti paesi confinano con Messico? → 3 | stessa risposta «3» |
| `azzardo#298` | Quanti paesi confinano con Bosnia ed Erzegovina? → 3 | `azzardo#313` | Quanti paesi confinano con Honduras? → 3 | stessa risposta «3» |
| `azzardo#299` | Quanti paesi confinano con Irlanda? → 1 | `azzardo#300` | Quanti paesi confinano con Regno Unito? → 1 | stessa risposta «1» |
| `azzardo#299` | Quanti paesi confinano con Irlanda? → 1 | `azzardo#319` | Quanti paesi confinano con Canada? → 1 | stessa risposta «1» |
| `azzardo#300` | Quanti paesi confinano con Regno Unito? → 1 | `azzardo#319` | Quanti paesi confinano con Canada? → 1 | stessa risposta «1» |
| `azzardo#300` | Quanti paesi confinano con Regno Unito? → 1 | `timeline#73` | Uscita del Regno Unito dall'Unione Europea | entità comuni: regno, unito |
| `azzardo#301` | Quanti paesi confinano con Brasile? → 10 | `azzardo#335` | Quanti milioni di abitanti ha Portogallo? → 10 | stessa risposta «10» |
| `azzardo#301` | Quanti paesi confinano con Brasile? → 10 | `azzardo#336` | Quanti milioni di abitanti ha Grecia? → 10 | stessa risposta «10» |
| `azzardo#301` | Quanti paesi confinano con Brasile? → 10 | `azzardo#348` | Quanti milioni di abitanti ha Ungheria? → 10 | stessa risposta «10» |
| `azzardo#302` | Quanti paesi confinano con Argentina? → 5 | `azzardo#304` | Quanti paesi confinano con Perù? → 5 | stessa risposta «5» |
| `azzardo#302` | Quanti paesi confinano con Argentina? → 5 | `azzardo#305` | Quanti paesi confinano con Colombia? → 5 | stessa risposta «5» |
| `azzardo#302` | Quanti paesi confinano con Argentina? → 5 | `azzardo#308` | Quanti paesi confinano con Bolivia? → 5 | stessa risposta «5» |
| `azzardo#302` | Quanti paesi confinano con Argentina? → 5 | `azzardo#324` | Quanti paesi confinano con Kazakistan? → 5 | stessa risposta «5» |
| `azzardo#302` | Quanti paesi confinano con Argentina? → 5 | `azzardo#325` | Quanti paesi confinano con Uzbekistan? → 5 | stessa risposta «5» |
| `azzardo#302` | Quanti paesi confinano con Argentina? → 5 | `azzardo#338` | Quanti milioni di abitanti ha Norvegia? → 5 | stessa risposta «5» |
| `azzardo#302` | Quanti paesi confinano con Argentina? → 5 | `azzardo#347` | Quanti milioni di abitanti ha Irlanda? → 5 | stessa risposta «5» |
| `azzardo#302` | Quanti paesi confinano con Argentina? → 5 | `azzardo#350` | Quanti milioni di abitanti ha Slovacchia? → 5 | stessa risposta «5» |
| `azzardo#303` | Quanti paesi confinano con Cile? → 3 | `azzardo#306` | Quanti paesi confinano con Venezuela? → 3 | stessa risposta «3» |
| `azzardo#303` | Quanti paesi confinano con Cile? → 3 | `azzardo#309` | Quanti paesi confinano con Paraguay? → 3 | stessa risposta «3» |
| `azzardo#303` | Quanti paesi confinano con Cile? → 3 | `azzardo#311` | Quanti paesi confinano con Messico? → 3 | stessa risposta «3» |
| `azzardo#303` | Quanti paesi confinano con Cile? → 3 | `azzardo#313` | Quanti paesi confinano con Honduras? → 3 | stessa risposta «3» |
| `azzardo#304` | Quanti paesi confinano con Perù? → 5 | `azzardo#305` | Quanti paesi confinano con Colombia? → 5 | stessa risposta «5» |
| `azzardo#304` | Quanti paesi confinano con Perù? → 5 | `azzardo#308` | Quanti paesi confinano con Bolivia? → 5 | stessa risposta «5» |
| `azzardo#304` | Quanti paesi confinano con Perù? → 5 | `azzardo#324` | Quanti paesi confinano con Kazakistan? → 5 | stessa risposta «5» |
| `azzardo#304` | Quanti paesi confinano con Perù? → 5 | `azzardo#325` | Quanti paesi confinano con Uzbekistan? → 5 | stessa risposta «5» |
| `azzardo#304` | Quanti paesi confinano con Perù? → 5 | `azzardo#338` | Quanti milioni di abitanti ha Norvegia? → 5 | stessa risposta «5» |
| `azzardo#304` | Quanti paesi confinano con Perù? → 5 | `azzardo#347` | Quanti milioni di abitanti ha Irlanda? → 5 | stessa risposta «5» |
| `azzardo#304` | Quanti paesi confinano con Perù? → 5 | `azzardo#350` | Quanti milioni di abitanti ha Slovacchia? → 5 | stessa risposta «5» |
| `azzardo#305` | Quanti paesi confinano con Colombia? → 5 | `azzardo#308` | Quanti paesi confinano con Bolivia? → 5 | stessa risposta «5» |
| `azzardo#305` | Quanti paesi confinano con Colombia? → 5 | `azzardo#324` | Quanti paesi confinano con Kazakistan? → 5 | stessa risposta «5» |
| `azzardo#305` | Quanti paesi confinano con Colombia? → 5 | `azzardo#325` | Quanti paesi confinano con Uzbekistan? → 5 | stessa risposta «5» |
| `azzardo#305` | Quanti paesi confinano con Colombia? → 5 | `azzardo#338` | Quanti milioni di abitanti ha Norvegia? → 5 | stessa risposta «5» |
| `azzardo#305` | Quanti paesi confinano con Colombia? → 5 | `azzardo#347` | Quanti milioni di abitanti ha Irlanda? → 5 | stessa risposta «5» |
| `azzardo#305` | Quanti paesi confinano con Colombia? → 5 | `azzardo#350` | Quanti milioni di abitanti ha Slovacchia? → 5 | stessa risposta «5» |
| `azzardo#306` | Quanti paesi confinano con Venezuela? → 3 | `azzardo#309` | Quanti paesi confinano con Paraguay? → 3 | stessa risposta «3» |
| `azzardo#306` | Quanti paesi confinano con Venezuela? → 3 | `azzardo#311` | Quanti paesi confinano con Messico? → 3 | stessa risposta «3» |
| `azzardo#306` | Quanti paesi confinano con Venezuela? → 3 | `azzardo#313` | Quanti paesi confinano con Honduras? → 3 | stessa risposta «3» |
| `azzardo#307` | Quanti paesi confinano con Ecuador? → 2 | `azzardo#310` | Quanti paesi confinano con Uruguay? → 2 | stessa risposta «2» |
| `azzardo#307` | Quanti paesi confinano con Ecuador? → 2 | `azzardo#314` | Quanti paesi confinano con El Salvador? → 2 | stessa risposta «2» |
| `azzardo#307` | Quanti paesi confinano con Ecuador? → 2 | `azzardo#315` | Quanti paesi confinano con Nicaragua? → 2 | stessa risposta «2» |
| `azzardo#307` | Quanti paesi confinano con Ecuador? → 2 | `azzardo#316` | Quanti paesi confinano con Costa Rica? → 2 | stessa risposta «2» |
| `azzardo#307` | Quanti paesi confinano con Ecuador? → 2 | `azzardo#317` | Quanti paesi confinano con Panama? → 2 | stessa risposta «2» |
| `azzardo#307` | Quanti paesi confinano con Ecuador? → 2 | `azzardo#318` | Quanti paesi confinano con Stati Uniti? → 2 | stessa risposta «2» |
| `azzardo#307` | Quanti paesi confinano con Ecuador? → 2 | `azzardo#323` | Quanti paesi confinano con Mongolia? → 2 | stessa risposta «2» |
| `azzardo#308` | Quanti paesi confinano con Bolivia? → 5 | `azzardo#324` | Quanti paesi confinano con Kazakistan? → 5 | stessa risposta «5» |
| `azzardo#308` | Quanti paesi confinano con Bolivia? → 5 | `azzardo#325` | Quanti paesi confinano con Uzbekistan? → 5 | stessa risposta «5» |
| `azzardo#308` | Quanti paesi confinano con Bolivia? → 5 | `azzardo#338` | Quanti milioni di abitanti ha Norvegia? → 5 | stessa risposta «5» |
| `azzardo#308` | Quanti paesi confinano con Bolivia? → 5 | `azzardo#347` | Quanti milioni di abitanti ha Irlanda? → 5 | stessa risposta «5» |
| `azzardo#308` | Quanti paesi confinano con Bolivia? → 5 | `azzardo#350` | Quanti milioni di abitanti ha Slovacchia? → 5 | stessa risposta «5» |
| `azzardo#309` | Quanti paesi confinano con Paraguay? → 3 | `azzardo#311` | Quanti paesi confinano con Messico? → 3 | stessa risposta «3» |
| `azzardo#309` | Quanti paesi confinano con Paraguay? → 3 | `azzardo#313` | Quanti paesi confinano con Honduras? → 3 | stessa risposta «3» |
| `azzardo#310` | Quanti paesi confinano con Uruguay? → 2 | `azzardo#314` | Quanti paesi confinano con El Salvador? → 2 | stessa risposta «2» |
| `azzardo#310` | Quanti paesi confinano con Uruguay? → 2 | `azzardo#315` | Quanti paesi confinano con Nicaragua? → 2 | stessa risposta «2» |
| `azzardo#310` | Quanti paesi confinano con Uruguay? → 2 | `azzardo#316` | Quanti paesi confinano con Costa Rica? → 2 | stessa risposta «2» |
| `azzardo#310` | Quanti paesi confinano con Uruguay? → 2 | `azzardo#317` | Quanti paesi confinano con Panama? → 2 | stessa risposta «2» |
| `azzardo#310` | Quanti paesi confinano con Uruguay? → 2 | `azzardo#318` | Quanti paesi confinano con Stati Uniti? → 2 | stessa risposta «2» |
| `azzardo#310` | Quanti paesi confinano con Uruguay? → 2 | `azzardo#323` | Quanti paesi confinano con Mongolia? → 2 | stessa risposta «2» |
| `azzardo#311` | Quanti paesi confinano con Messico? → 3 | `azzardo#313` | Quanti paesi confinano con Honduras? → 3 | stessa risposta «3» |
| `azzardo#312` | Quanti paesi confinano con Guatemala? → 4 | `azzardo#326` | Quanti paesi confinano con Turkmenistan? → 4 | stessa risposta «4» |
| `azzardo#314` | Quanti paesi confinano con El Salvador? → 2 | `azzardo#315` | Quanti paesi confinano con Nicaragua? → 2 | stessa risposta «2» |
| `azzardo#314` | Quanti paesi confinano con El Salvador? → 2 | `azzardo#316` | Quanti paesi confinano con Costa Rica? → 2 | stessa risposta «2» |
| `azzardo#314` | Quanti paesi confinano con El Salvador? → 2 | `azzardo#317` | Quanti paesi confinano con Panama? → 2 | stessa risposta «2» |
| `azzardo#314` | Quanti paesi confinano con El Salvador? → 2 | `azzardo#318` | Quanti paesi confinano con Stati Uniti? → 2 | stessa risposta «2» |
| `azzardo#314` | Quanti paesi confinano con El Salvador? → 2 | `azzardo#323` | Quanti paesi confinano con Mongolia? → 2 | stessa risposta «2» |
| `azzardo#315` | Quanti paesi confinano con Nicaragua? → 2 | `azzardo#316` | Quanti paesi confinano con Costa Rica? → 2 | stessa risposta «2» |
| `azzardo#315` | Quanti paesi confinano con Nicaragua? → 2 | `azzardo#317` | Quanti paesi confinano con Panama? → 2 | stessa risposta «2» |
| `azzardo#315` | Quanti paesi confinano con Nicaragua? → 2 | `azzardo#318` | Quanti paesi confinano con Stati Uniti? → 2 | stessa risposta «2» |
| `azzardo#315` | Quanti paesi confinano con Nicaragua? → 2 | `azzardo#323` | Quanti paesi confinano con Mongolia? → 2 | stessa risposta «2» |
| `azzardo#316` | Quanti paesi confinano con Costa Rica? → 2 | `azzardo#317` | Quanti paesi confinano con Panama? → 2 | stessa risposta «2» |
| `azzardo#316` | Quanti paesi confinano con Costa Rica? → 2 | `azzardo#318` | Quanti paesi confinano con Stati Uniti? → 2 | stessa risposta «2» |
| `azzardo#316` | Quanti paesi confinano con Costa Rica? → 2 | `azzardo#323` | Quanti paesi confinano con Mongolia? → 2 | stessa risposta «2» |
| `azzardo#317` | Quanti paesi confinano con Panama? → 2 | `azzardo#318` | Quanti paesi confinano con Stati Uniti? → 2 | stessa risposta «2» |
| `azzardo#317` | Quanti paesi confinano con Panama? → 2 | `azzardo#323` | Quanti paesi confinano con Mongolia? → 2 | stessa risposta «2» |
| `azzardo#318` | Quanti paesi confinano con Stati Uniti? → 2 | `azzardo#323` | Quanti paesi confinano con Mongolia? → 2 | stessa risposta «2» |
| `azzardo#320` | Quanti paesi confinano con Cina? → 14 | `azzardo#322` | Quanti paesi confinano con Russia? → 14 | stessa risposta «14» |
| `azzardo#321` | Quanti paesi confinano con India? → 6 | `azzardo#330` | Quanti paesi confinano con Sudafrica? → 6 | stessa risposta «6» |
| `azzardo#321` | Quanti paesi confinano con India? → 6 | `azzardo#339` | Quanti milioni di abitanti ha Danimarca? → 6 | stessa risposta «6» |
| `azzardo#321` | Quanti paesi confinano con India? → 6 | `azzardo#340` | Quanti milioni di abitanti ha Finlandia? → 6 | stessa risposta «6» |
| `azzardo#324` | Quanti paesi confinano con Kazakistan? → 5 | `azzardo#325` | Quanti paesi confinano con Uzbekistan? → 5 | stessa risposta «5» |
| `azzardo#324` | Quanti paesi confinano con Kazakistan? → 5 | `azzardo#338` | Quanti milioni di abitanti ha Norvegia? → 5 | stessa risposta «5» |
| `azzardo#324` | Quanti paesi confinano con Kazakistan? → 5 | `azzardo#347` | Quanti milioni di abitanti ha Irlanda? → 5 | stessa risposta «5» |
| `azzardo#324` | Quanti paesi confinano con Kazakistan? → 5 | `azzardo#350` | Quanti milioni di abitanti ha Slovacchia? → 5 | stessa risposta «5» |
| `azzardo#325` | Quanti paesi confinano con Uzbekistan? → 5 | `azzardo#338` | Quanti milioni di abitanti ha Norvegia? → 5 | stessa risposta «5» |
| `azzardo#325` | Quanti paesi confinano con Uzbekistan? → 5 | `azzardo#347` | Quanti milioni di abitanti ha Irlanda? → 5 | stessa risposta «5» |
| `azzardo#325` | Quanti paesi confinano con Uzbekistan? → 5 | `azzardo#350` | Quanti milioni di abitanti ha Slovacchia? → 5 | stessa risposta «5» |
| `azzardo#327` | Quanti paesi confinano con Iran? → 7 | `azzardo#329` | Quanti paesi confinano con Algeria? → 7 | stessa risposta «7» |
| `azzardo#330` | Quanti paesi confinano con Sudafrica? → 6 | `azzardo#339` | Quanti milioni di abitanti ha Danimarca? → 6 | stessa risposta «6» |
| `azzardo#330` | Quanti paesi confinano con Sudafrica? → 6 | `azzardo#340` | Quanti milioni di abitanti ha Finlandia? → 6 | stessa risposta «6» |
| `azzardo#335` | Quanti milioni di abitanti ha Portogallo? → 10 | `azzardo#336` | Quanti milioni di abitanti ha Grecia? → 10 | stessa risposta «10» |
| `azzardo#335` | Quanti milioni di abitanti ha Portogallo? → 10 | `azzardo#348` | Quanti milioni di abitanti ha Ungheria? → 10 | stessa risposta «10» |
| `azzardo#336` | Quanti milioni di abitanti ha Grecia? → 10 | `azzardo#348` | Quanti milioni di abitanti ha Ungheria? → 10 | stessa risposta «10» |
| `azzardo#337` | Quanti milioni di abitanti ha Svezia? → 11 | `azzardo#349` | Quanti milioni di abitanti ha Cechia? → 11 | stessa risposta «11» |
| `azzardo#338` | Quanti milioni di abitanti ha Norvegia? → 5 | `azzardo#347` | Quanti milioni di abitanti ha Irlanda? → 5 | stessa risposta «5» |
| `azzardo#338` | Quanti milioni di abitanti ha Norvegia? → 5 | `azzardo#350` | Quanti milioni di abitanti ha Slovacchia? → 5 | stessa risposta «5» |
| `azzardo#339` | Quanti milioni di abitanti ha Danimarca? → 6 | `azzardo#340` | Quanti milioni di abitanti ha Finlandia? → 6 | stessa risposta «6» |
| `azzardo#345` | Quanti milioni di abitanti ha Austria? → 9 | `azzardo#346` | Quanti milioni di abitanti ha Svizzera? → 9 | stessa risposta «9» |
| `azzardo#347` | Quanti milioni di abitanti ha Irlanda? → 5 | `azzardo#350` | Quanti milioni di abitanti ha Slovacchia? → 5 | stessa risposta «5» |
| `timeline#8` | Caduta del Muro di Berlino | `timeline#119` | Costruzione del Muro di Berlino | gruppo comune «muro-berlino» (gruppo) |
| `timeline#10` | Apertura del Canale di Suez | `timeline#16` | La nave Ever Given blocca il Canale di Suez | gruppo comune «canale-suez» (gruppo) |
| `timeline#19` | Einstein pubblica la relatività ristretta | `timeline#133` | Einstein pubblica la relatività generale | gruppo comune «einstein-relativita» (gruppo) |
| `timeline#33` | L'Italia vince il Campionato europeo di calcio | `timeline#138` | Italia-Germania 4-3 ai Mondiali del Messico | gruppo comune «italia-calcio» (gruppo) |
| `timeline#33` | L'Italia vince il Campionato europeo di calcio | `timeline#140` | L'Italia vince i Mondiali di calcio in Spagna | gruppo comune «italia-calcio» (gruppo) |
| `timeline#33` | L'Italia vince il Campionato europeo di calcio | `timeline#141` | L'Italia ospita i Mondiali di calcio | gruppo comune «italia-calcio» (gruppo) |
| `timeline#33` | L'Italia vince il Campionato europeo di calcio | `timeline#142` | L'Italia vince i Mondiali di calcio in Germania | gruppo comune «italia-calcio» (gruppo) |
| `timeline#63` | Apre il Museum of Modern Art di New York | `timeline#173` | Apre il Guggenheim Museum di New York | gruppo comune «new-york-musei» (gruppo) |
| `timeline#98` | Inizia il manga Astro Boy | `timeline#99` | Debutta l'anime Astro Boy | gruppo comune «astro-boy» (gruppo) |
| `timeline#110` | Nintendo pubblica Mario Bros. | `timeline#217` | Esce Super Mario Bros. per NES | gruppo comune «mario-bros» (gruppo) |
| `timeline#138` | Italia-Germania 4-3 ai Mondiali del Messico | `timeline#140` | L'Italia vince i Mondiali di calcio in Spagna | gruppo comune «italia-calcio» (gruppo) |
| `timeline#138` | Italia-Germania 4-3 ai Mondiali del Messico | `timeline#141` | L'Italia ospita i Mondiali di calcio | gruppo comune «italia-calcio» (gruppo) |
| `timeline#138` | Italia-Germania 4-3 ai Mondiali del Messico | `timeline#142` | L'Italia vince i Mondiali di calcio in Germania | gruppo comune «italia-calcio» (gruppo) |
| `timeline#140` | L'Italia vince i Mondiali di calcio in Spagna | `timeline#141` | L'Italia ospita i Mondiali di calcio | gruppo comune «italia-calcio» (gruppo) |
| `timeline#140` | L'Italia vince i Mondiali di calcio in Spagna | `timeline#142` | L'Italia vince i Mondiali di calcio in Germania | gruppo comune «italia-calcio» (gruppo) |
| `timeline#141` | L'Italia ospita i Mondiali di calcio | `timeline#142` | L'Italia vince i Mondiali di calcio in Germania | gruppo comune «italia-calcio» (gruppo) |
| `timeline#150` | Esce Il Signore degli Anelli: La Compagnia dell'Anello | `timeline#205` | Esce Il Signore degli Anelli | gruppo comune «signore-anelli» (gruppo) |
