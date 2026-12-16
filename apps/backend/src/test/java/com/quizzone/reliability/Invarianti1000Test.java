package com.quizzone.reliability;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Test a proprietà su 1 000 partite simulate: ogni round passa da uno stato
 * finito (CREATED -> RUNNING -> WAITING) senza tornare indietro, ha sempre una
 * scadenza server e un'esplicita uscita, e gli eventi hanno seq crescenti.
 * Usa il vero {@link GameStateService} su H2 in memoria, senza attese reali.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:invarianti-1000;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "game.reliability.answer-window-seconds=300"
})
class Invarianti1000Test {

    private static final String[] ROUND_TYPES = {
            "QUIZ", "MUSIC", "IMAGE_BLUR", "WHEEL_OF_FORTUNE", "TIMELINE", "TIME_BUZZER",
            "BOMBA", "TENNIS_BATTLE", "ULTIMA_SPIAGGIA", "AZZARDO", "ARENA", "SPEED_RUSH"
    };

    @Autowired
    private GameStateService gameState;

    @Test
    void millePartiteRispettanoLeInvariantiDiFaseEScadenza() {
        long base = 900_000L;
        for (int i = 0; i < 1_000; i++) {
            long gameId = base + i;
            String type = ROUND_TYPES[i % ROUND_TYPES.length];

            GameStateService.Change started = gameState.startRound(
                    gameId, type, 1, "property-r1", "{\"property\":true}");
            assertThat(started.seq()).as("seq apertura partita %d", gameId).isPositive();
            assertThat(gameState.hasOpenRound(gameId))
                    .as("round aperto dopo l'avvio, partita %d", gameId).isTrue();
            long deadline = gameState.roundDeadline(gameId).orElseThrow();
            assertThat(deadline).as("scadenza round, partita %d", gameId)
                    .isGreaterThan(System.currentTimeMillis() - 1_000L);

            gameState.markRoundAnnounced(gameId);
            assertThat(gameState.isRoundAnnounced(gameId))
                    .as("annuncio registrato, partita %d", gameId).isTrue();

            GameStateService.Change phase = gameState.appendEvent(
                    gameId, "PLAYER_ANSWERED", "{\"player\":\"Squadra 1\"}");
            assertThat(phase.seq()).as("seq fase, partita %d", gameId).isGreaterThan(started.seq());

            GameStateService.Change closed = gameState.closeRound(gameId, "property-end");
            assertThat(closed.seq()).as("seq chiusura, partita %d", gameId).isGreaterThan(phase.seq());
            assertThat(gameState.hasOpenRound(gameId))
                    .as("nessun round resta in attesa dopo la chiusura, partita %d", gameId).isFalse();
            assertThat(gameState.currentRound(gameId).orElseThrow())
                    .as("esito registrato, partita %d", gameId)
                    .containsEntry("status", "WAITING")
                    .containsEntry("type", type);
        }
    }

    @Test
    void ilRoundSuccessivoAvanzaSoloInAvanti() {
        long gameId = 910_001L;
        GameStateService.Change first = gameState.startRound(
                gameId, "QUIZ", 1, "avanti-r1", "{}");
        gameState.closeRound(gameId, "fine-r1");
        GameStateService.Change second = gameState.startRound(
                gameId, "MUSIC", 2, "avanti-r2", "{}");

        assertThat(second.seq()).isGreaterThan(first.seq());
        assertThat(gameState.currentRound(gameId).orElseThrow())
                .containsEntry("roundIndex", 2)
                .containsEntry("type", "MUSIC");
    }
}
