package com.quizzone.reliability;

import com.quizzone.controller.GameWebSocketController;
import com.quizzone.controller.PartyGamesController;
import org.json.JSONObject;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.TestPropertySource;

import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * PP-01: a tempo accelerato, ogni manche rinnova la scadenza del round e
 * resta giocabile anche con una regia che attende 90 s fra una manche e l'altra.
 * La scadenza del round resta una rete di sicurezza; la manche aperta vince.
 */
@SpringBootTest
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:manchedeadline;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
class MancheDeadlineTest {

    private static final long TOLERANCE_MS = 30_000L;
    private static final long INTRO_MS = 8_000L;
    private static final long DIRECTOR_WAIT_MS = 90_000L;
    private static final long WHEEL_MANCHE_MS = 60_000L;
    private static final long BUZZER_MANCHE_MS = 20_000L;

    @Autowired
    private GameStateService gameState;

    @Autowired
    private PartyGamesController party;

    @Autowired
    private GameWebSocketController ws;

    @Autowired
    private StateBlobService stateBlobs;

    private final AtomicLong clock = new AtomicLong(10_000_000L);

    @AfterEach
    void ripristinaOrologio() {
        gameState.resetClock();
    }

    private void advance(long ms) {
        clock.addAndGet(ms);
    }

    private long deadline(long gameId) {
        return gameState.roundDeadline(gameId).orElseThrow();
    }

    private Map<String, Object> startVoting(long gameId, String type, int manche) {
        return ws.relayStatus(gameId, Map.of(
                "action", "START_VOTING", "type", type, "manche", manche));
    }

    /**
     * Ogni istante della manche appartiene alla manche: il server dice aperto
     * dall'apertura fino all'ultimo millisecondo.
     */
    private void assertMancheApertaPerIntero(long gameId, String type, long from, long mancheMs) {
        for (long t = 0; t <= mancheMs; t += 1_000) {
            clock.set(from + t);
            assertThat(gameState.isRoundOpen(gameId)).as("%s aperto a %d ms", type, t).isTrue();
            assertThat(gameState.isActiveRoundType(gameId, type)).as("%s attivo a %d ms", type, t).isTrue();
        }
    }

    @Test
    void ruotaDueMancheConRegiaLenta() {
        gameState.useClock(clock::get);
        long gameId = 810L;
        gameState.startRound(gameId, "WHEEL_OF_FORTUNE", 1, "g810-r1", "{}");
        assertThat(deadline(gameId)).isEqualTo(clock.get() + 125_000L + TOLERANCE_MS);

        // Introduzione tenuta in pausa dalla TV: il tempo fermo non consuma il round.
        gameState.pauseRound(gameId);
        advance(INTRO_MS);
        assertThat(gameState.resumeRound(gameId)).isEqualTo(INTRO_MS);
        long afterIntro = clock.get();
        assertThat(deadline(gameId)).isEqualTo(afterIntro + 125_000L + TOLERANCE_MS);

        // Manche 1: il via della TV passa dal relay del server, che la apre.
        Map<String, Object> start1 = startVoting(gameId, "WHEEL_OF_FORTUNE", 1);
        long d1 = ((Number) start1.get("roundDeadlineAt")).longValue();
        assertThat(d1).isEqualTo(deadline(gameId));
        assertThat(d1).isGreaterThanOrEqualTo(afterIntro + WHEEL_MANCHE_MS);
        long manche1Start = clock.get();
        assertMancheApertaPerIntero(gameId, "WHEEL_OF_FORTUNE", manche1Start, WHEEL_MANCHE_MS);

        // L'istante dopo la fine della manche non è più da giocare: la regia
        // mostra il proverbio e attende 90 s prima della manche 2.
        clock.set(manche1Start + WHEEL_MANCHE_MS + 6_000 + DIRECTOR_WAIT_MS);
        assertThat(gameState.isRoundOpen(gameId)).as("vecchia scadenza consumata dall'attesa").isFalse();

        // Manche 2: il nuovo via rinnova la scadenza da adesso.
        long manche2Open = clock.get();
        Map<String, Object> start2 = startVoting(gameId, "WHEEL_OF_FORTUNE", 2);
        long d2 = ((Number) start2.get("roundDeadlineAt")).longValue();
        assertThat(d2).isEqualTo(manche2Open + WHEEL_MANCHE_MS + TOLERANCE_MS);
        assertThat(gameState.isRoundOpen(gameId)).isTrue();
        assertMancheApertaPerIntero(gameId, "WHEEL_OF_FORTUNE", manche2Open, WHEEL_MANCHE_MS);

        // Ultima manche finita: la TV chiude il round e i telefoni non rispondono più.
        clock.set(manche2Open + WHEEL_MANCHE_MS + 6_000);
        gameState.closeRound(gameId, "round-ended");
        advance(1);
        assertThat(gameState.isRoundOpen(gameId)).isFalse();
        assertThat(ws.relayStatus(gameId, Map.of(
                "action", "PLAYER_PRENOTATO", "name", "Anna", "type", "WHEEL_OF_FORTUNE"))).isNull();
    }

    @Test
    void timeBuzzerTreMancheConRegiaLenta() {
        gameState.useClock(clock::get);
        long gameId = 820L;
        gameState.startRound(gameId, "TIME_BUZZER", 1, "g820-r1", "{}");

        // Annuncio TV: introduzione in pausa e poi ripresa.
        gameState.pauseRound(gameId);
        advance(INTRO_MS);
        gameState.resumeRound(gameId);

        for (int manche = 1; manche <= 3; manche++) {
            if (manche > 1) {
                // Reveal 6 s + attesa della regia 90 s fra una manche e l'altra.
                advance(6_000 + DIRECTOR_WAIT_MS);
            }
            if (manche == 3) {
                // Con la vecchia scadenza di round il round è già chiuso qui.
                assertThat(gameState.isRoundOpen(gameId)).isFalse();
            }
            long openedAt = clock.get();
            ResponseEntity<Object> start = party.timeBuzzerStart(gameId, Map.of("manche", manche));
            assertThat(start.getStatusCode().value()).isEqualTo(200);
            Map<?, ?> body = (Map<?, ?>) start.getBody();
            long deadlineAt = ((Number) body.get("deadlineAt")).longValue();
            assertThat(deadlineAt).as("scadenza manche %d", manche)
                    .isGreaterThanOrEqualTo(openedAt + BUZZER_MANCHE_MS + TOLERANCE_MS);
            if (manche > 1) {
                // Dopo l'attesa della regia la vecchia scadenza è consumata:
                // il via della manche la rinnova esattamente da adesso.
                assertThat(deadlineAt).as("rinnovo manche %d", manche)
                        .isEqualTo(openedAt + BUZZER_MANCHE_MS + TOLERANCE_MS);
            }
            assertThat(((Number) body.get("startedAt")).longValue()).isEqualTo(openedAt);
            assertThat(gameState.isRoundOpen(gameId)).isTrue();

            long startedAt = new JSONObject(stateBlobs.load(gameId, "time-buzzer-start").orElseThrow())
                    .getLong("startedAt");
            // In ogni istante della manche il telefono può fermare il tempo.
            for (long elapsed = 0; elapsed <= BUZZER_MANCHE_MS; elapsed += 1_000) {
                clock.set(startedAt + elapsed);
                long ms = Math.max(1, elapsed);
                assertThat(party.timeBuzzerStop(gameId, Map.of("playerName", "Anna", "ms", ms))
                        .getStatusCode().value())
                        .as("manche %d a %d ms", manche, elapsed)
                        .isEqualTo(200);
            }
            // L'istante dopo la fine della manche no.
            clock.set(startedAt + BUZZER_MANCHE_MS + 1);
            assertThat(party.timeBuzzerStop(gameId, Map.of(
                    "playerName", "Anna", "ms", BUZZER_MANCHE_MS + 1)).getStatusCode().value())
                    .as("manche %d oltre la fine", manche)
                    .isEqualTo(409);
        }
    }

    @Test
    void timeBuzzerPausaERipresaNonConsumanoLaManche() {
        gameState.useClock(clock::get);
        long gameId = 830L;
        gameState.startRound(gameId, "TIME_BUZZER", 1, "g830-r1", "{}");
        party.timeBuzzerStart(gameId, Map.of("manche", 1));
        long startedAt = new JSONObject(stateBlobs.load(gameId, "time-buzzer-start").orElseThrow())
                .getLong("startedAt");

        clock.set(startedAt + 10_000);
        assertThat(party.timeBuzzerStop(gameId, Map.of("playerName", "Anna", "ms", 10_000))
                .getStatusCode().value()).isEqualTo(200);
        long deadlineBefore = deadline(gameId);

        party.pauseRound(gameId);
        advance(120_000);
        Map<String, Object> resumed = party.resumeRound(gameId);
        long deadlineAfter = ((Number) resumed.get("deadlineAt")).longValue();
        assertThat(deadlineAfter).isEqualTo(deadlineBefore + 120_000);
        long shiftedStart = new JSONObject(stateBlobs.load(gameId, "time-buzzer-start").orElseThrow())
                .getLong("startedAt");
        assertThat(shiftedStart).isEqualTo(startedAt + 120_000);

        // La manche riprende da dove era rimasta: 10 s già trascorsi, 10 s ancora.
        clock.set(shiftedStart + 15_000);
        assertThat(party.timeBuzzerStop(gameId, Map.of("playerName", "Anna", "ms", 15_000))
                .getStatusCode().value()).isEqualTo(200);
        clock.set(shiftedStart + BUZZER_MANCHE_MS + 1);
        assertThat(party.timeBuzzerStop(gameId, Map.of(
                "playerName", "Anna", "ms", BUZZER_MANCHE_MS + 1)).getStatusCode().value()).isEqualTo(409);
    }

    @Test
    void ricaricaDelTelefonoAMetaUltimaManche() {
        gameState.useClock(clock::get);
        long gameId = 840L;
        gameState.startRound(gameId, "TIME_BUZZER", 1, "g840-r1", "{}");
        party.timeBuzzerStart(gameId, Map.of("manche", 1));
        advance(6_000 + DIRECTOR_WAIT_MS);
        party.timeBuzzerStart(gameId, Map.of("manche", 2));
        advance(6_000 + DIRECTOR_WAIT_MS);

        ResponseEntity<Object> third = party.timeBuzzerStart(gameId, Map.of("manche", 3));
        long startedAt = ((Number) ((Map<?, ?>) third.getBody()).get("startedAt")).longValue();
        long deadlineAt = ((Number) ((Map<?, ?>) third.getBody()).get("deadlineAt")).longValue();

        // A metà dell'ultima manche il telefono si ricarica: chiede lo snapshot
        // e ripete il via della manche (idempotente) per riarmare il tasto.
        clock.set(startedAt + 10_000);
        JSONObject snapshot = gameState.snapshot(gameId);
        assertThat(snapshot.getString("roundType")).isEqualTo("TIME_BUZZER");
        assertThat(snapshot.getLong("roundDeadlineAt")).isEqualTo(deadlineAt);
        assertThat(snapshot.getLong("roundDeadlineAt")).isGreaterThan(clock.get() + BUZZER_MANCHE_MS - 1_000);

        ResponseEntity<Object> replay = party.timeBuzzerStart(gameId, Map.of("manche", 3));
        Map<?, ?> replayBody = (Map<?, ?>) replay.getBody();
        assertThat(replayBody.get("replayed")).isEqualTo(true);
        assertThat(((Number) replayBody.get("startedAt")).longValue()).isEqualTo(startedAt);
        assertThat(((Number) replayBody.get("deadlineAt")).longValue()).isEqualTo(deadlineAt);

        // Il telefono ricaricato può ancora rispondere prima della fine.
        clock.set(startedAt + BUZZER_MANCHE_MS);
        assertThat(party.timeBuzzerStop(gameId, Map.of("playerName", "Anna", "ms", BUZZER_MANCHE_MS))
                .getStatusCode().value()).isEqualTo(200);
        clock.set(startedAt + BUZZER_MANCHE_MS + 1);
        assertThat(party.timeBuzzerStop(gameId, Map.of(
                "playerName", "Anna", "ms", BUZZER_MANCHE_MS + 1)).getStatusCode().value()).isEqualTo(409);
    }
}
