package com.quizzone.reliability;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Parametri della affidabilità di partita.
 *
 * <p>La finestra di risposta è autorevole sul server: un telefono non può
 * decidere da solo che il proprio round è ancora aperto. Il default è largo
 * (400 secondi) perché l'Azzardo a otto manche dura 336 secondi più la
 * tolleranza, ma resta un limite esplicito contro risposte arrivate dopo un
 * riavvio o dopo un minuto di schermo bloccato.</p>
 */
@Component
@ConfigurationProperties(prefix = "game.reliability")
@Data
public class ReliabilityProperties {

    /**
     * Tetto della finestra di risposta del round, in secondi. La Bomba con venti
     * squadre dura 430 s (30 di lettura + 20 turni da 20 s): il tetto la copre.
     */
    private int answerWindowSeconds = 480;

    /** Senza heartbeat per questo tempo il dispositivo è considerato offline. */
    private int heartbeatTimeoutSeconds = 25;

    /** Quanti eventi restituire al massimo in una sincronizzazione. */
    private int eventHistoryLimit = 200;

    /** Durata di riferimento dell'Arena: base della rampa facile/media/difficile. */
    private int arenaSeconds = 130;

    /** Quante sessioni per dispositivo conservare nella diagnostica. */
    private int sessionHistoryLimit = 20;
}
