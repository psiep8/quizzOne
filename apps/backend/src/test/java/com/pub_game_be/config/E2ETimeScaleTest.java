package com.pub_game_be.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

/** Il tempo accelerato è dei test: spento di default e impossibile in produzione. */
class E2ETimeScaleTest {

    @Test
    void spentoDiDefaultNonTocchaIMillisecondi() {
        E2ETimeScale scale = new E2ETimeScale(1, "");

        assertFalse(scale.active());
        assertEquals(1.0, scale.factor());
        assertEquals(3_000, scale.millis(3_000));
        assertEquals(15, scale.seconds(15));
    }

    @Test
    void unFattoreE2EAccorciaMillisecondiESecondi() {
        E2ETimeScale scale = new E2ETimeScale(0.5, "e2e");

        assertTrue(scale.active());
        assertEquals(1_500, scale.millis(3_000));
        assertEquals(2, scale.millis(3));
        assertEquals(0, scale.millis(0));
        assertEquals(7, scale.seconds(15));
        assertEquals(1, scale.seconds(3));
    }

    @Test
    void inProduzioneIlTempoAcceleratoFermaLAvvio() {
        IllegalStateException error = assertThrows(
                IllegalStateException.class,
                () -> new E2ETimeScale(0.25, "prod"));

        assertTrue(error.getMessage().contains("PUBGAME_E2E_TIMESCALE"));
    }

    @Test
    void inProduzioneConFattoreUnoSiAvviaNormalmente() {
        E2ETimeScale scale = new E2ETimeScale(1, "prod,prod-mysql");

        assertFalse(scale.active());
        assertEquals(15, scale.seconds(15));
    }

    @Test
    void unFattoreFuoriIntervalloNonPassa() {
        assertThrows(IllegalArgumentException.class, () -> new E2ETimeScale(0, "e2e"));
        assertThrows(IllegalArgumentException.class, () -> new E2ETimeScale(-1, "e2e"));
        assertThrows(IllegalArgumentException.class, () -> new E2ETimeScale(2, "e2e"));
        assertThrows(IllegalArgumentException.class, () -> new E2ETimeScale(Double.NaN, "e2e"));
    }
}
