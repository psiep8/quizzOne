package com.quizzone.service;

import com.quizzone.reliability.StateBlobService;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

import java.lang.reflect.Field;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** NF-03: classifica per arrivo/progresso, conto 20 s, rete 150 s, chiusura immediata. */
@SpringBootTest
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:speed-nf03;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
class SpeedRushNf03Test {

    private static final int FIRST = 800;
    private static final int LAST = -400;

    @Autowired
    private SpeedRushService speedRush;

    @Autowired
    private StateBlobService stateBlobs;

    @Test
    void dueSquadreSenzaArriviAPercentualiDiverseNonPrendonoEntrambeIlPrimoPosto() throws Exception {
        long gameId = 830_001L;
        speedRush.start(gameId, List.of("Anna", "Bruno"), "nf03-due");
        forceProgress(gameId, "Anna", 94);
        forceProgress(gameId, "Bruno", 92);

        JSONArray results = speedRush.finish(gameId);

        assertThat(results.getJSONObject(0).getInt("rank")).isEqualTo(1);
        assertThat(results.getJSONObject(0).getInt("points")).isEqualTo(800);
        assertThat(results.getJSONObject(1).getInt("rank")).isEqualTo(2);
        assertThat(results.getJSONObject(1).getInt("points")).isEqualTo(-400);
    }

    @Test
    void treSquadreUnaArrivataEDueNoMantengonoLOrdineDiProgresso() throws Exception {
        long gameId = 830_002L;
        speedRush.start(gameId, List.of("Anna", "Bruno", "Carla"), "nf03-tre");
        finishPlayer(gameId, "Anna");
        forceProgress(gameId, "Bruno", 80);
        forceProgress(gameId, "Carla", 40);

        JSONArray results = speedRush.finish(gameId);

        assertThat(resultNames(results)).containsExactly("Anna", "Bruno", "Carla");
        assertThat(results.getJSONObject(0).getInt("rank")).isEqualTo(1);
        assertThat(results.getJSONObject(1).getInt("rank")).isEqualTo(2);
        assertThat(results.getJSONObject(2).getInt("rank")).isEqualTo(3);
        assertThat(results.getJSONObject(0).getInt("points")).isEqualTo(800);
        assertThat(results.getJSONObject(1).getInt("points")).isEqualTo(0);
        assertThat(results.getJSONObject(2).getInt("points")).isEqualTo(-400);
    }

    @Test
    void paritaDiProgressoCondivideIlRangoEUsaLaMediaDeiPosti() throws Exception {
        long gameId = 830_003L;
        speedRush.start(gameId, List.of("Anna", "Bruno"), "nf03-pari");
        forceProgress(gameId, "Anna", 50);
        forceProgress(gameId, "Bruno", 50);

        JSONArray results = speedRush.finish(gameId);

        // Posti 1 e 2 per 2 squadre: (800 + -400) / 2 = 200.
        assertThat(results.getJSONObject(0).getInt("rank")).isEqualTo(1);
        assertThat(results.getJSONObject(1).getInt("rank")).isEqualTo(1);
        assertThat(results.getJSONObject(0).getInt("points")).isEqualTo(200);
        assertThat(results.getJSONObject(1).getInt("points")).isEqualTo(200);
    }

    @Test
    void aParitaDiProgressoChiLoRaggiungePrimaVince() throws Exception {
        long gameId = 830_004L;
        speedRush.start(gameId, List.of("Anna", "Bruno"), "nf03-spareggio");
        forceProgress(gameId, "Anna", 50);
        forceProgress(gameId, "Bruno", 50);
        forceProgressAt(gameId, "Anna", 1_000L);
        forceProgressAt(gameId, "Bruno", 2_000L);

        JSONArray results = speedRush.finish(gameId);

        assertThat(resultNames(results)).containsExactly("Anna", "Bruno");
        assertThat(results.getJSONObject(0).getInt("rank")).isEqualTo(1);
        assertThat(results.getJSONObject(0).getInt("points")).isEqualTo(800);
        assertThat(results.getJSONObject(1).getInt("rank")).isEqualTo(2);
        assertThat(results.getJSONObject(1).getInt("points")).isEqualTo(-400);
    }

    @Test
    void ilProgressoPiuAltoHaSempreUnRangoMigliorePerOgniDimensione() throws Exception {
        for (int teams : new int[]{2, 3, 5, 8, 20}) {
            long gameId = 831_000L + teams;
            List<String> names = new ArrayList<>();
            for (int index = 0; index < teams; index++) names.add("Squadra" + index);
            speedRush.start(gameId, names, "nf03-girone-" + teams);
            finishPlayer(gameId, names.get(0));
            for (int index = 1; index < teams; index++) {
                forceProgress(gameId, names.get(index), 95 - index * 4);
            }

            JSONArray results = speedRush.finish(gameId);

            assertThat(results.length()).isEqualTo(teams);
            for (int index = 0; index < teams; index++) {
                JSONObject row = results.getJSONObject(index);
                int expectedRank = index + 1;
                assertThat(row.getInt("rank")).as("rango squadre=" + teams).isEqualTo(expectedRank);
                assertThat(row.getInt("points")).as("punti squadre=" + teams)
                        .isEqualTo(RankPoints.points(expectedRank, teams, FIRST, LAST));
                if (index > 0) {
                    int previous = results.getJSONObject(index - 1).getInt("progress");
                    assertThat(row.getInt("progress")).as("progresso ordine squadre=" + teams)
                            .isLessThan(previous);
                }
            }
        }
    }

    @Test
    void ilContoAllaRovesciaParteUnaVoltaSolaEDuraVentiSecondi() throws Exception {
        long gameId = 830_010L;
        speedRush.start(gameId, List.of("Anna", "Bruno", "Carla"), "nf03-conto");

        long before = System.currentTimeMillis();
        finishPlayer(gameId, "Anna");
        JSONObject summary = speedRush.start(gameId, List.of("Anna", "Bruno", "Carla"), "nf03-conto");
        assertThat(summary.getBoolean("countdownActive")).isTrue();
        long countdownEndsAt = summary.getLong("countdownEndsAt");
        long deadlineAt = summary.getLong("deadlineAt");
        assertThat(deadlineAt).isEqualTo(countdownEndsAt);
        assertThat(countdownEndsAt - before).isBetween(19_000L, 22_000L);
        assertThat(summary.getLong("countdownRemainingMs")).isBetween(15_000L, 20_000L);

        Thread.sleep(30);
        finishPlayer(gameId, "Bruno");
        JSONObject afterSecond = speedRush.start(gameId, List.of("Anna", "Bruno", "Carla"), "nf03-conto");
        assertThat(afterSecond.getLong("countdownEndsAt")).isEqualTo(countdownEndsAt);
        assertThat(afterSecond.getLong("deadlineAt")).isEqualTo(deadlineAt);
    }

    @Test
    void senzaArriviLaReteDiSicurezzaChiudeDopoCentoCinquantaSecondi() throws Exception {
        long gameId = 830_011L;
        speedRush.start(gameId, List.of("Anna", "Bruno"), "nf03-rete");
        JSONObject task = speedRush.task(gameId, "Anna").orElseThrow();
        long before = System.currentTimeMillis();
        speedRush.answer(gameId, "Anna", task.getString("taskId"), "RISPOSTA-SBAGLIATA").orElseThrow();

        JSONObject summary = speedRush.start(gameId, List.of("Anna", "Bruno"), "nf03-rete");
        assertThat(summary.getLong("deadlineAt") - before).isBetween(149_000L, 152_000L);
        assertThat(summary.getBoolean("countdownActive")).isFalse();
        assertThat(summary.getLong("remainingMs")).isBetween(145_000L, 150_000L);
    }

    @Test
    void seArrivanoTutteLaCorsaSiChiudeSubito() throws Exception {
        long gameId = 830_012L;
        speedRush.start(gameId, List.of("Anna", "Bruno"), "nf03-tutte");
        finishPlayer(gameId, "Anna");

        JSONObject last = finishPlayer(gameId, "Bruno");

        assertThat(last.getBoolean("raceFinished")).isTrue();
        assertThat(last.getJSONArray("results")).hasSize(2);
        JSONObject summary = speedRush.start(gameId, List.of("Anna", "Bruno"), "nf03-tutte");
        assertThat(summary.getBoolean("active")).isFalse();
        assertThat(summary.getBoolean("countdownActive")).isFalse();
    }

    @Test
    void riavvioDelServerAMetaContoConservaIlCountdown() throws Exception {
        long gameId = 830_013L;
        speedRush.start(gameId, List.of("Anna", "Bruno", "Carla"), "nf03-riavvio");
        finishPlayer(gameId, "Anna");
        JSONObject before = speedRush.start(gameId, List.of("Anna", "Bruno", "Carla"), "nf03-riavvio");
        long deadline = before.getLong("deadlineAt");
        long countdownEnds = before.getLong("countdownEndsAt");

        SpeedRushService restarted = new SpeedRushService(stateBlobs);
        JSONObject after = restarted.start(gameId, List.of("Anna", "Bruno", "Carla"), "nf03-riavvio");

        assertThat(after.getBoolean("active")).isTrue();
        assertThat(after.getBoolean("countdownActive")).isTrue();
        assertThat(after.getLong("deadlineAt")).isEqualTo(deadline);
        assertThat(after.getLong("countdownEndsAt")).isEqualTo(countdownEnds);
        assertThat(after.getLong("countdownRemainingMs")).isGreaterThan(15_000L);
        assertThat(after.getInt("finishedCount")).isEqualTo(1);
    }

    @Test
    void pausaERipresaAllunganoAncheIlCountdown() throws Exception {
        long gameId = 830_014L;
        speedRush.start(gameId, List.of("Anna", "Bruno", "Carla"), "nf03-pausa");
        finishPlayer(gameId, "Anna");
        JSONObject before = speedRush.start(gameId, List.of("Anna", "Bruno", "Carla"), "nf03-pausa");
        long deadline = before.getLong("deadlineAt");
        long countdownEnds = before.getLong("countdownEndsAt");

        assertThat(speedRush.pause(gameId)).isTrue();
        Thread.sleep(60);
        long delta = speedRush.resume(gameId);
        JSONObject after = speedRush.start(gameId, List.of("Anna", "Bruno", "Carla"), "nf03-pausa");

        assertThat(delta).isGreaterThanOrEqualTo(40L);
        assertThat(after.getLong("countdownEndsAt")).isEqualTo(countdownEnds + delta);
        assertThat(after.getLong("deadlineAt")).isEqualTo(deadline + delta);
    }

    private JSONObject finishPlayer(long gameId, String playerName) throws Exception {
        forceProgress(gameId, playerName, 98);
        JSONObject task = speedRush.task(gameId, playerName).orElseThrow();
        return speedRush.answer(gameId, playerName, task.getString("taskId"), privateAnswer(gameId, playerName))
                .orElseThrow();
    }

    private List<String> resultNames(JSONArray results) {
        List<String> names = new ArrayList<>();
        for (int index = 0; index < results.length(); index++) {
            names.add(results.getJSONObject(index).getString("playerName"));
        }
        return names;
    }

    @SuppressWarnings("unchecked")
    private Object session(long gameId) throws Exception {
        Field sessionsField = SpeedRushService.class.getDeclaredField("sessions");
        sessionsField.setAccessible(true);
        Map<Long, Object> sessions = (Map<Long, Object>) sessionsField.get(speedRush);
        return sessions.get(gameId);
    }

    @SuppressWarnings("unchecked")
    private Object playerState(long gameId, String playerName) throws Exception {
        Object session = session(gameId);
        Field playersField = session.getClass().getDeclaredField("players");
        playersField.setAccessible(true);
        Map<String, Object> players = (Map<String, Object>) playersField.get(session);
        return players.get(playerName.trim().toLowerCase());
    }

    private void forceProgress(long gameId, String playerName, int progress) throws Exception {
        Object player = playerState(gameId, playerName);
        Field progressField = player.getClass().getDeclaredField("progress");
        progressField.setAccessible(true);
        progressField.setInt(player, progress);
    }

    private void forceProgressAt(long gameId, String playerName, long progressAt) throws Exception {
        Object player = playerState(gameId, playerName);
        Field field = player.getClass().getDeclaredField("progressAt");
        field.setAccessible(true);
        field.setLong(player, progressAt);
    }

    private String privateAnswer(long gameId, String playerName) throws Exception {
        Object player = playerState(gameId, playerName);
        Field taskField = player.getClass().getDeclaredField("task");
        taskField.setAccessible(true);
        Object task = taskField.get(player);
        java.lang.reflect.Method answer = task.getClass().getMethod("answer");
        return String.valueOf(answer.invoke(task));
    }
}
