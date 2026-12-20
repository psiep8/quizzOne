package com.quizzone.reliability;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

import java.util.LinkedHashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * PP-01: la finestra di risposta di ogni gioco nasce dalla stessa fonte dei
 * tempi del gioco (`game-timings.ts` -> `game-timings.json`), non da una
 * tabella parallela destinata a restare indietro.
 */
@SpringBootTest
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:reliability-window;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
class RoundWindowTest {

    private static final long TOLERANCE_SECONDS = 30;
    /** Tetto globale `game.reliability.answer-window-seconds`. */
    private static final long ANSWER_WINDOW_SECONDS = 480;

    @Autowired
    private GameStateService gameState;

    /** Durata reale del round, come nei tempi del gioco (`docs/TEMPI-SERATA.md`). */
    private static Map<String, Long> roundSeconds() {
        Map<String, Long> rounds = new LinkedHashMap<>();
        // NF-01: 4 manche con lettura (tetto 5 s), attesa e reveal.
        rounds.put("QUIZ", 4 * (15 + 5 + 3 + 3L));
        // NF-02: 5 manche (30 s ascolto + 16 s reveal + 18/10 s fade) + 4 respiri da 15/10 s.
        rounds.put("MUSIC", 5 * (30 + 16L) + 5 * 18L / 10 + 4 * 15L / 10);
        // NF-06: 4 manche con 8 s di reveal ciascuna.
        rounds.put("IMAGE_BLUR", 4 * (45 + 8L));
        rounds.put("WHEEL_OF_FORTUNE", 125L);
        rounds.put("TIMELINE", 45L);
        rounds.put("TIME_BUZZER", 3 * (5 + 20 + 5 + 5L));
        rounds.put("BOMBA", 30 + 8 * 20L);
        // NF-03: 150 s di rete di sicurezza + 20 s di conto alla rovescia.
        rounds.put("SPEED_RUSH", 170L);
        rounds.put("TENNIS_BATTLE", 300L);
        rounds.put("BIGLIE", 8 + 10L + 2 * (3 + 70) + 4 + 7);
        rounds.put("ARENA", 130L);
        rounds.put("AZZARDO", 8 * (30 + 7L) + 7 * 8 + 5);
        rounds.put("ULTIMA_SPIAGGIA", 12 + 20 + 10L);
        return rounds;
    }

    @Test
    void ogniGiocoHaLaFinestraDellaSuaDurata() {
        long gameId = 900L;
        for (Map.Entry<String, Long> round : roundSeconds().entrySet()) {
            gameId++;
            gameState.startRound(gameId, round.getKey(), 0, "g" + gameId + "-r0", "{}");

            long deadline = gameState.roundDeadline(gameId).orElseThrow();
            long windowSeconds = Math.round((deadline - System.currentTimeMillis()) / 1000.0);
            // La Bomba copre la sala più grande (20 squadre), non solo le 8 della tabella.
            long declared = "BOMBA".equals(round.getKey())
                    ? 30 + 20 * 20L
                    : round.getValue();
            long expected = Math.min(ANSWER_WINDOW_SECONDS, declared + TOLERANCE_SECONDS);

            assertThat(windowSeconds)
                    .as("finestra di %s", round.getKey())
                    .isEqualTo(expected);
        }
    }

    @Test
    void laBombaCopreAncheLaSalaPiuGrande() {
        long gameId = 940L;
        gameState.startRound(gameId, "BOMBA", 0, "g940-r0", "{}");

        long deadline = gameState.roundDeadline(gameId).orElseThrow();
        long windowSeconds = Math.round((deadline - System.currentTimeMillis()) / 1000.0);

        // Lettura 30 s + venti turni da 20 s + tolleranza: la finestra globale
        // non deve tagliare una Bomba da venti squadre.
        assertThat(windowSeconds).isGreaterThanOrEqualTo(30 + 20 * 20L);
    }

    @Test
    void ilTimeBuzzerRestaApertoPerTutteETreLeManche() {
        gameState.startRound(950L, "TIME_BUZZER", 0, "g950-r0", "{}");

        long deadline = gameState.roundDeadline(950L).orElseThrow();
        long windowSeconds = Math.round((deadline - System.currentTimeMillis()) / 1000.0);

        assertThat(windowSeconds).isEqualTo(3 * (5 + 20 + 5 + 5) + TOLERANCE_SECONDS);
    }
}
