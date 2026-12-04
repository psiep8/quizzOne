package com.quizzone.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Tempo accelerato dei soli test E2E.
 *
 * <p>Il fattore arriva da {@code QUIZZONE_E2E_TIMESCALE} (binding rilassato di
 * {@code quizzone.e2e.timescale}). Quando la variabile non c'è vale 1, quindi il
 * flag è spento e la serata vera non cambia di un secondo; i test che misurano
 * un tempo (budget di frame, durata della barra, test a 20 telefoni veri) non lo
 * accendono mai.</p>
 *
 * <p>In produzione un fattore diverso da 1 è un errore di configurazione e
 * ferma l'avvio: un backend con intro e timer accorciati in sala falserebbe
 * tempi, punteggi e prove.</p>
 */
@Component
public class E2ETimeScale {

    /** Fattore minimo: sotto, pause e intro spariscono invece di accorciarsi. */
    public static final double MIN_FACTOR = 0.05;

    private static final String PROD_PROFILE = "prod";

    private final double factor;
    private final boolean active;

    public E2ETimeScale(
            @Value("${quizzone.e2e.timescale:1}") double factor,
            @Value("${spring.profiles.active:}") String profiles) {
        if (!Double.isFinite(factor) || factor <= 0 || factor > 1) {
            throw new IllegalArgumentException(
                    "QUIZZONE_E2E_TIMESCALE deve stare tra 0 e 1 (1 = tempo reale): " + factor);
        }
        boolean prod = false;
        for (String profile : profiles.split(",")) {
            if (PROD_PROFILE.equalsIgnoreCase(profile.trim())) {
                prod = true;
            }
        }
        if (prod && factor != 1) {
            throw new IllegalStateException(
                    "QUIZZONE_E2E_TIMESCALE=" + factor + " non è ammesso in produzione: "
                            + "il tempo accelerato è riservato ai test E2E.");
        }
        this.factor = factor;
        this.active = factor != 1;
    }

    /** Fattore attivo: 1 in serata, più piccolo nei test E2E. */
    public double factor() {
        return factor;
    }

    /** Vero solo quando un test E2E ha acceso il tempo accelerato. */
    public boolean active() {
        return active;
    }

    /** Millisecondi alla velocità dei test (mai sotto zero). */
    public long millis(long realMillis) {
        if (!active || realMillis <= 0) {
            return Math.max(0, realMillis);
        }
        return Math.max(1, Math.round(realMillis * factor));
    }

    /** Secondi alla velocità dei test, arrotondati per difetto. */
    public int seconds(int realSeconds) {
        if (!active || realSeconds <= 0) {
            return Math.max(0, realSeconds);
        }
        return (int) Math.floor(realSeconds * factor);
    }
}
