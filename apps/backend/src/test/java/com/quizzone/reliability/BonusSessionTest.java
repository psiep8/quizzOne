package com.quizzone.reliability;

import com.quizzone.reliability.domain.DeviceSessionEntity;
import com.quizzone.reliability.repository.GameEventRepository;
import com.quizzone.reliability.repository.GameStateRepository;
import com.quizzone.repository.GameRoundRepository;
import jakarta.persistence.EntityManager;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.PlatformTransactionManager;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * La ripresa completa dei bonus vive sul server: stato della scena, punti già
 * maturati, pausa e revisione. Un refresh della TV o un suo riavvio riparte da
 * qui; un invio fuori ordine non torna indietro e i telefoni non vedono nulla.
 */
@SpringBootTest
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:bonus-session;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
class BonusSessionTest {

    @Autowired
    private GameStateService gameState;

    @Autowired
    private ReliabilityProperties properties;

    @Autowired
    private GameStateRepository stateRepository;

    @Autowired
    private GameEventRepository eventRepository;

    @Autowired
    private GameRoundRepository roundRepository;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private StateBlobService stateBlobs;

    @Autowired
    private ReliabilityController reliabilityController;

    @Autowired
    private DeviceSessionService sessions;

    private GameStateService restartedService() {
        return new GameStateService(stateRepository, eventRepository, roundRepository, properties,
                transactionManager, entityManager, stateBlobs);
    }

    private final Map<String, String> tvTokenByDevice = new LinkedHashMap<>();

    private DeviceSessionEntity regiaTv(long gameId, String deviceId) {
        var registration = sessions.register(gameId, deviceId, "TV", "", null);
        sessions.grantRegia(registration.sessionToken());
        tvTokenByDevice.put(deviceId, registration.sessionToken());
        return sessions.authenticate(registration.sessionToken()).orElseThrow();
    }

    private Map<String, Object> started(long gameId, DeviceSessionEntity tv, int act, String type) {
        return Map.of("act", act, "type", type, "status", "STARTED");
    }

    private Map<String, Object> started(long gameId, DeviceSessionEntity tv, int act, String type,
            long revision) {
        Map<String, Object> body = new LinkedHashMap<>(started(gameId, tv, act, type));
        body.put("revision", revision);
        return body;
    }

    private Map<String, Object> closed(int act, String type, Long revision) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("act", act);
        body.put("type", type);
        body.put("status", "CLOSED");
        if (revision != null) body.put("revision", revision);
        return body;
    }

    private Map<String, Object> checkpoint(long gameId, DeviceSessionEntity tv, int act, String type,
            long revision, Object state, Object scores) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("act", act);
        body.put("type", type);
        body.put("status", "STARTED");
        body.put("revision", revision);
        if (state != null) body.put("state", state);
        if (scores != null) body.put("scores", scores);
        return body;
    }

    @Test
    void sessioneCompletaSopravviveAlRiavvioEPoiSiChiude() {
        long gameId = 760L;
        var tv = regiaTv(gameId, "tv760");

        assertThat(reliabilityController.saveBonusAct(gameId, tv,
                started(gameId, tv, 3, "CAVALLO", 1L)).getStatusCode().value()).isEqualTo(200);

        Map<String, Object> scene = Map.of(
                "phase", "QUESTION",
                "secondsLeft", 42,
                "chosenCategory", "MUSICA",
                "questions", List.of(Map.of("question", "Capitale del Giappone?", "correctIndex", 1)));
        var first = checkpoint(gameId, tv, 3, "CAVALLO", 5, scene,
                List.of(Map.of("playerName", "Anna", "score", 300)));
        first.put("paused", true);
        assertThat(reliabilityController.saveBonusAct(gameId, tv, first).getStatusCode().value())
                .isEqualTo(200);

        JSONObject session = restartedService().snapshot(gameId).getJSONObject("bonusSession");
        assertThat(session.getInt("act")).isEqualTo(3);
        assertThat(session.getString("type")).isEqualTo("CAVALLO");
        assertThat(session.getString("status")).isEqualTo("STARTED");
        assertThat(session.getLong("revision")).isEqualTo(5L);
        assertThat(session.getBoolean("paused")).isTrue();
        assertThat(session.getJSONObject("state").getString("phase")).isEqualTo("QUESTION");
        assertThat(session.getJSONObject("state").getInt("secondsLeft")).isEqualTo(42);
        assertThat(session.getJSONObject("state").getJSONArray("questions").length()).isEqualTo(1);
        assertThat(session.getJSONArray("scores").getJSONObject(0).getString("playerName")).isEqualTo("Anna");
        assertThat(session.getJSONArray("scores").getJSONObject(0).getInt("score")).isEqualTo(300);
        JSONObject startedMarker = restartedService().snapshot(gameId).getJSONObject("bonusAct");
        assertThat(startedMarker.getString("status")).isEqualTo("STARTED");
        assertThat(startedMarker.getLong("revision")).isEqualTo(5L);

        // Revisione vecchia: il server tiene lo stato nuovo e risponde 409.
        ResponseEntity<Object> stale = reliabilityController.saveBonusAct(gameId, tv,
                checkpoint(gameId, tv, 3, "CAVALLO", 4,
                        Map.of("phase", "INTRO"), List.of()));
        assertThat(stale.getStatusCode().value()).isEqualTo(409);
        assertThat(gameState.snapshot(gameId).getJSONObject("bonusSession")
                .getJSONObject("state").getString("phase")).isEqualTo("QUESTION");

        // Revisione nuova senza elenco punti: lo stato cambia, i punti restano.
        Map<String, Object> next = checkpoint(gameId, tv, 3, "CAVALLO", 6,
                Map.of("phase", "FINALE", "secondsLeft", 0), null);
        assertThat(reliabilityController.saveBonusAct(gameId, tv, next).getStatusCode().value())
                .isEqualTo(200);
        JSONObject updated = restartedService().snapshot(gameId).getJSONObject("bonusSession");
        assertThat(updated.getLong("revision")).isEqualTo(6L);
        assertThat(updated.getJSONObject("state").getString("phase")).isEqualTo("FINALE");
        assertThat(updated.getJSONArray("scores").getJSONObject(0).getInt("score")).isEqualTo(300);
        assertThat(updated.getBoolean("paused")).isTrue();

        // Un avvio senza stato (ripresa della TV) non cancella la sessione.
        assertThat(reliabilityController.saveBonusAct(gameId, tv,
                started(gameId, tv, 3, "CAVALLO", 7L)).getStatusCode().value()).isEqualTo(200);
        JSONObject kept = restartedService().snapshot(gameId).getJSONObject("bonusSession");
        assertThat(kept.getLong("revision")).isEqualTo(7L);
        assertThat(kept.getJSONObject("state").getString("phase")).isEqualTo("FINALE");
        assertThat(kept.getJSONArray("scores").getJSONObject(0).getInt("score")).isEqualTo(300);

        // Un aggiornamento della sola pausa (Caccia) conserva stato e punti.
        Map<String, Object> pausedOnly = new LinkedHashMap<>();
        pausedOnly.put("act", 3);
        pausedOnly.put("type", "CAVALLO");
        pausedOnly.put("status", "STARTED");
        pausedOnly.put("paused", false);
        assertThat(reliabilityController.saveBonusAct(gameId, tv, pausedOnly).getStatusCode().value())
                .isEqualTo(200);
        JSONObject unpaused = restartedService().snapshot(gameId).getJSONObject("bonusSession");
        assertThat(unpaused.getBoolean("paused")).isFalse();
        assertThat(unpaused.getJSONObject("state").getString("phase")).isEqualTo("FINALE");
        assertThat(unpaused.getJSONArray("scores").getJSONObject(0).getInt("score")).isEqualTo(300);

        // Chiusura: sparisce la sessione e anche i vecchi checkpoint del bonus.
        assertThat(reliabilityController.saveTvCheckpoint(gameId, tv,
                Map.of("mode", "BONUS_CAVALLO", "roundIndex", -1, "revision", 7,
                        "state", Map.of("phase", "QUESTION"))).getStatusCode().value()).isEqualTo(200);
        reliabilityController.saveSetteMezzoState(gameId, Map.of("sessionToken", tvTokenByDevice.get("tv760"),
                "state", Map.of("index", 1)));
        assertThat(reliabilityController.saveBonusAct(gameId, tv, closed(3, "CAVALLO", 8L))
                .getStatusCode().value()).isEqualTo(200);
        JSONObject closed = restartedService().snapshot(gameId);
        assertThat(closed.getJSONObject("bonusAct").getString("status")).isEqualTo("CLOSED");
        assertThat(closed.getJSONObject("bonusAct").getLong("revision")).isEqualTo(8L);
        assertThat(closed.isNull("bonusSession")).isTrue();
        assertThat(closed.isNull("tvCheckpoint")).isTrue();
        assertThat(closed.isNull("setteMezzoState")).isTrue();

        // Checkpoint o avvio arrivati dopo la chiusura non fanno risorgere il bonus,
        // nemmeno se cambiano atto o tipo.
        assertThat(reliabilityController.saveBonusAct(gameId, tv,
                checkpoint(gameId, tv, 3, "CAVALLO", 99, Map.of("phase", "QUESTION"),
                        List.of(Map.of("playerName", "Anna", "score", 300)))).getStatusCode().value())
                .isEqualTo(409);
        assertThat(reliabilityController.saveBonusAct(gameId, tv,
                checkpoint(gameId, tv, 4, "KARAOKE", 7, Map.of("manche", 1), List.of()))
                .getStatusCode().value()).isEqualTo(409);
        // Anche con atto/tipo diverso e revisione alta, dopo CLOSED la sessione
        // non risorge finché non arriva il segno d'avvio del nuovo bonus.
        assertThat(reliabilityController.saveBonusAct(gameId, tv,
                checkpoint(gameId, tv, 4, "KARAOKE", 99, Map.of("manche", 1), List.of()))
                .getStatusCode().value()).isEqualTo(409);
        Map<String, Object> strayPause = new LinkedHashMap<>();
        strayPause.put("act", 4);
        strayPause.put("type", "KARAOKE");
        strayPause.put("status", "STARTED");
        strayPause.put("revision", 99L);
        strayPause.put("paused", true);
        assertThat(reliabilityController.saveBonusAct(gameId, tv, strayPause).getStatusCode().value())
                .isEqualTo(409);
        assertThat(reliabilityController.saveBonusAct(gameId, tv,
                started(gameId, tv, 3, "CAVALLO")).getStatusCode().value()).isEqualTo(409);
        JSONObject stillClosed = restartedService().snapshot(gameId);
        assertThat(stillClosed.isNull("bonusSession")).isTrue();
        assertThat(stillClosed.getJSONObject("bonusAct").getString("status")).isEqualTo("CLOSED");

        // Una chiusura in ritardo di un altro bonus non tocca il segno corrente.
        ResponseEntity<Object> strayClose = reliabilityController.saveBonusAct(gameId, tv,
                closed(2, "KARAOKE", null));
        assertThat(strayClose.getStatusCode().value()).isEqualTo(200);
        assertThat(strayClose.getBody()).isEqualTo(Map.of("saved", false));
        assertThat(restartedService().snapshot(gameId).getJSONObject("bonusAct").getInt("act"))
                .isEqualTo(3);

        // RIAVVIA BONUS (reset esplicito) riapre lo stesso atto e tipo con
        // una revisione più alta di quella della chiusura.
        Map<String, Object> reopen = new LinkedHashMap<>();
        reopen.put("act", 3);
        reopen.put("type", "CAVALLO");
        reopen.put("status", "STARTED");
        reopen.put("reset", true);
        reopen.put("revision", 8L);
        assertThat(reliabilityController.saveBonusAct(gameId, tv, reopen).getStatusCode().value())
                .isEqualTo(200);
        JSONObject reopened = restartedService().snapshot(gameId).getJSONObject("bonusSession");
        assertThat(reopened.getString("status")).isEqualTo("STARTED");
        assertThat(reopened.getLong("revision")).isEqualTo(9L);
        assertThat(reopened.getJSONArray("scores").length()).isZero();

        // Chiusure e checkpoint del vecchio giro dello stesso atto e tipo non
        // passano dopo il riavvio, con o senza revisione.
        assertThat(reliabilityController.saveBonusAct(gameId, tv, closed(3, "CAVALLO", 8L))
                .getBody()).isEqualTo(Map.of("saved", false));
        assertThat(reliabilityController.saveBonusAct(gameId, tv, closed(3, "CAVALLO", null))
                .getBody()).isEqualTo(Map.of("saved", false));
        assertThat(reliabilityController.saveBonusAct(gameId, tv,
                checkpoint(gameId, tv, 3, "CAVALLO", 7, Map.of("manche", 9), List.of()))
                .getStatusCode().value()).isEqualTo(409);
        assertThat(restartedService().snapshot(gameId).getJSONObject("bonusSession")
                .getLong("revision")).isEqualTo(9L);

        // Nuovo bonus in un altro atto e tipo: i suoi invii passano, quelli
        // vecchi no, nemmeno con una chiusura tardiva.
        assertThat(reliabilityController.saveBonusAct(gameId, tv,
                started(gameId, tv, 4, "KARAOKE", 10L)).getStatusCode().value()).isEqualTo(200);
        assertThat(reliabilityController.saveBonusAct(gameId, tv,
                checkpoint(gameId, tv, 4, "KARAOKE", 11, Map.of("manche", 1), List.of()))
                .getStatusCode().value()).isEqualTo(200);
        ResponseEntity<Object> lateClose = reliabilityController.saveBonusAct(gameId, tv,
                closed(3, "CAVALLO", 8L));
        assertThat(lateClose.getBody()).isEqualTo(Map.of("saved", false));
        assertThat(reliabilityController.saveBonusAct(gameId, tv,
                checkpoint(gameId, tv, 3, "CAVALLO", 7, Map.of("manche", 9), List.of()))
                .getStatusCode().value()).isEqualTo(409);
        assertThat(reliabilityController.saveBonusAct(gameId, tv,
                started(gameId, tv, 3, "CAVALLO", 8L)).getStatusCode().value()).isEqualTo(409);
        JSONObject newSession = restartedService().snapshot(gameId).getJSONObject("bonusSession");
        assertThat(newSession.getInt("act")).isEqualTo(4);
        assertThat(newSession.getString("type")).isEqualTo("KARAOKE");
        assertThat(newSession.getString("status")).isEqualTo("STARTED");
        assertThat(newSession.getLong("revision")).isEqualTo(11L);
        assertThat(newSession.getJSONObject("state").getInt("manche")).isEqualTo(1);
        gameState.reset(gameId);
        JSONObject reset = restartedService().snapshot(gameId);
        assertThat(reset.isNull("bonusAct")).isTrue();
        assertThat(reset.isNull("bonusSession")).isTrue();
    }

    @Test
    void sessioneBonusRifiutaDatiNonValidiEModificheEstranee() {
        long gameId = 762L;
        DeviceSessionEntity tv = regiaTv(gameId, "tv762");
        var lobbyRegistration = sessions.register(gameId, "lobby762", "TV", "", null);
        var lobby = sessions.authenticate(lobbyRegistration.sessionToken()).orElseThrow();
        var remoteRegistration = sessions.register(gameId, "remote762", "REMOTE", "Anna", null);
        var remote = sessions.authenticate(remoteRegistration.sessionToken()).orElseThrow();

        // Tipo sconosciuto, atto negativo, stato non oggetto, revisione mancante o nulla.
        assertThat(reliabilityController.saveBonusAct(gameId, tv,
                Map.of("act", 0, "type", "BOH", "status", "STARTED")).getStatusCode().value()).isEqualTo(400);
        assertThat(reliabilityController.saveBonusAct(gameId, tv,
                Map.of("act", -1, "type", "CAVALLO", "status", "STARTED")).getStatusCode().value()).isEqualTo(400);
        assertThat(reliabilityController.saveBonusAct(gameId, tv,
                Map.of("act", 0, "type", "CAVALLO", "status", "STARTED", "revision", 2,
                        "state", List.of("x"))).getStatusCode().value()).isEqualTo(400);
        assertThat(reliabilityController.saveBonusAct(gameId, tv,
                Map.of("act", 0, "type", "CAVALLO", "status", "STARTED",
                        "state", Map.of("phase", "INTRO"))).getStatusCode().value()).isEqualTo(400);
        assertThat(reliabilityController.saveBonusAct(gameId, tv,
                Map.of("act", 0, "type", "CAVALLO", "status", "STARTED", "revision", 0,
                        "state", Map.of("phase", "INTRO"))).getStatusCode().value()).isEqualTo(400);
        // Punti non validi: nome vuoto, punteggio non numero, elenco troppo lungo.
        assertThat(reliabilityController.saveBonusAct(gameId, tv,
                Map.of("act", 0, "type", "CAVALLO", "status", "STARTED", "revision", 2,
                        "state", Map.of(), "scores", List.of(Map.of("playerName", " ", "score", 10))))
                .getStatusCode().value()).isEqualTo(400);
        assertThat(reliabilityController.saveBonusAct(gameId, tv,
                Map.of("act", 0, "type", "CAVALLO", "status", "STARTED", "revision", 2,
                        "state", Map.of(), "scores", List.of(Map.of("playerName", "Anna", "score", "dieci"))))
                .getStatusCode().value()).isEqualTo(400);
        List<Map<String, Object>> many = new ArrayList<>();
        for (int i = 0; i < 65; i++) many.add(Map.of("playerName", "T" + i, "score", 1));
        assertThat(reliabilityController.saveBonusAct(gameId, tv,
                Map.of("act", 0, "type", "CAVALLO", "status", "STARTED", "revision", 2,
                        "state", Map.of(), "scores", many)).getStatusCode().value()).isEqualTo(400);

        // Solo la TV di regia della partita scrive la sessione.
        Map<String, Object> valid = checkpoint(gameId, tv, 0, "CASINO", 3,
                Map.of("manche", 2), List.of());
        assertThat(reliabilityController.saveBonusAct(gameId, lobby, valid).getStatusCode().value()).isEqualTo(403);
        assertThat(reliabilityController.saveBonusAct(gameId, remote, valid).getStatusCode().value()).isEqualTo(403);

        // Riavvio esplicito del bonus: azzera stato e punti, ma non la revisione.
        assertThat(reliabilityController.saveBonusAct(gameId, tv, valid).getStatusCode().value()).isEqualTo(200);
        Map<String, Object> reset = new LinkedHashMap<>();
        reset.put("act", 0);
        reset.put("type", "CASINO");
        reset.put("status", "STARTED");
        reset.put("reset", true);
        assertThat(reliabilityController.saveBonusAct(gameId, tv, reset).getStatusCode().value()).isEqualTo(200);
        JSONObject session = restartedService().snapshot(gameId).getJSONObject("bonusSession");
        // La revisione non torna a zero: supera quella già vista, così un
        // checkpoint ancora in volo del vecchio bonus non può passare.
        assertThat(session.getLong("revision")).isEqualTo(4L);
        assertThat(session.isNull("state")).isTrue();
        assertThat(session.getJSONArray("scores").length()).isZero();
        // Chiusure del vecchio bonus dello stesso atto e tipo: bloccate anche
        // senza revisione, perché il server sa che il bonus è stato riavviato.
        assertThat(reliabilityController.saveBonusAct(gameId, tv, closed(0, "CASINO", 3L))
                .getBody()).isEqualTo(Map.of("saved", false));
        assertThat(reliabilityController.saveBonusAct(gameId, tv, closed(0, "CASINO", null))
                .getBody()).isEqualTo(Map.of("saved", false));
        assertThat(reliabilityController.saveBonusAct(gameId, tv,
                checkpoint(gameId, tv, 0, "CASINO", 3, Map.of("manche", 9), List.of())).getStatusCode().value())
                .isEqualTo(409);
        assertThat(reliabilityController.saveBonusAct(gameId, tv,
                checkpoint(gameId, tv, 0, "CASINO", 5, Map.of("manche", 1), List.of())).getStatusCode().value())
                .isEqualTo(200);
        assertThat(reliabilityController.saveBonusAct(gameId, tv, closed(0, "CASINO", 4L))
                .getBody()).isEqualTo(Map.of("saved", false));
        assertThat(reliabilityController.saveBonusAct(gameId, tv, closed(0, "CASINO", null))
                .getBody()).isEqualTo(Map.of("saved", false));
        assertThat(restartedService().snapshot(gameId).getJSONObject("bonusSession")
                .getLong("revision")).isEqualTo(5L);
    }

    @Test
    void syncNascondeStatoEptPuntiDelBonusATelefoniELobby() {
        long gameId = 764L;
        DeviceSessionEntity tv = regiaTv(gameId, "tv764");
        Map<String, Object> scene = Map.of(
                "phase", "JUDGE",
                "questions", List.of(Map.of("question", "Segreta?", "correctIndex", 2)),
                "answers", List.of("Risposta segreta"));
        assertThat(reliabilityController.saveBonusAct(gameId, tv,
                checkpoint(gameId, tv, 0, "KARAOKE", 9, scene,
                        List.of(Map.of("playerName", "Anna", "score", 100))))
                .getStatusCode().value()).isEqualTo(200);
        assertThat(reliabilityController.saveTvCheckpoint(gameId, tv,
                Map.of("mode", "BONUS_KARAOKE", "roundIndex", -1, "revision", 9, "state", scene))
                .getStatusCode().value()).isEqualTo(200);

        var remoteRegistration = sessions.register(gameId, "remote764", "REMOTE", "Anna", null);
        var lobbyRegistration = sessions.register(gameId, "lobby764", "TV", "", null);
        DeviceSessionEntity remote = sessions.authenticate(remoteRegistration.sessionToken()).orElseThrow();
        DeviceSessionEntity lobby = sessions.authenticate(lobbyRegistration.sessionToken()).orElseThrow();

        Map<String, Object> remoteSync = syncWith(gameId, remote);
        Map<String, Object> remoteSnapshot = (Map<String, Object>) remoteSync.get("snapshot");
        assertThat(remoteSnapshot.get("bonusSession")).isNull();
        assertThat(remoteSnapshot.get("tvCheckpoint")).isNull();
        assertThat(remoteSnapshot.get("setteMezzoState")).isNull();

        Map<String, Object> lobbySync = syncWith(gameId, lobby);
        Map<String, Object> lobbySnapshot = (Map<String, Object>) lobbySync.get("snapshot");
        assertThat(lobbySnapshot.get("bonusSession")).isNull();
        assertThat(lobbySnapshot.get("tvCheckpoint")).isNull();

        Map<String, Object> regiaSync = syncWith(gameId, tv);
        Map<String, Object> regiaSnapshot = (Map<String, Object>) regiaSync.get("snapshot");
        Map<String, Object> session = (Map<String, Object>) regiaSnapshot.get("bonusSession");
        assertThat(session.get("type")).isEqualTo("KARAOKE");
        assertThat(((Map<String, Object>) session.get("state")).get("phase")).isEqualTo("JUDGE");
        assertThat((List<?>) session.get("scores")).hasSize(1);
    }

    @Test
    @SuppressWarnings("unchecked")
    void syncDaAlTelefonoLaVistaArenaDelCheckpointSenzaDatiDiGioco() {
        long gameId = 765L;
        DeviceSessionEntity tv = regiaTv(gameId, "tv765");
        gameState.startRound(gameId, "ARENA", 0, "g765-r0", "{\"questions\":[],\"type\":\"ARENA\"}");
        Map<String, Object> arenaState = Map.of(
                "teams", List.of(
                        Map.of("playerName", "Anna", "distance", 1000, "eliminated", true, "score", 30),
                        Map.of("playerName", "Bruno", "distance", 40, "eliminated", false, "score", 20)),
                "eliminatedPlayers", List.of("Anna"),
                "appliedAnswerSeqs", List.of(7));
        assertThat(reliabilityController.saveTvCheckpoint(gameId, tv,
                Map.of("mode", "ARENA", "roundIndex", 0, "revision", 1, "state", arenaState))
                .getStatusCode().value()).isEqualTo(200);

        var remoteRegistration = sessions.register(gameId, "remote765", "REMOTE", "Anna", null);
        DeviceSessionEntity remote = sessions.authenticate(remoteRegistration.sessionToken()).orElseThrow();
        Map<String, Object> remoteSnapshot = (Map<String, Object>) syncWith(gameId, remote).get("snapshot");
        Map<String, Object> checkpoint = (Map<String, Object>) remoteSnapshot.get("tvCheckpoint");
        assertThat(checkpoint.get("mode")).isEqualTo("ARENA");
        Map<String, Object> state = (Map<String, Object>) checkpoint.get("state");
        assertThat((List<String>) state.get("eliminatedPlayers")).containsExactly("Anna");
        List<Map<String, Object>> teams = (List<Map<String, Object>>) state.get("teams");
        assertThat(teams).hasSize(2);
        assertThat(teams.get(0)).containsEntry("playerName", "Anna")
                .containsEntry("eliminated", true).containsEntry("score", 30L);
        assertThat(teams.get(0)).doesNotContainKey("distance");
        assertThat(state).doesNotContainKey("appliedAnswerSeqs");
    }

    @Test
    @SuppressWarnings("unchecked")
    void syncDaAlTelefonoIlViaTimeBuzzerSenzaTempiNeBersaglio() {
        long gameId = 766L;
        DeviceSessionEntity tv = regiaTv(gameId, "tv766");
        gameState.startRound(gameId, "TIME_BUZZER", 3, "g766-r3",
                "{\"type\":\"TIME_BUZZER\",\"question\":\"Quanto ci metti?\"}");
        Map<String, Object> state = new LinkedHashMap<>();
        state.put("mancheIndex", 2);
        state.put("phase", "running");
        state.put("startedAt", 1_700_000_000_000L);
        state.put("targetMs", 7_340);
        state.put("guesses", List.of(Map.of("playerName", "Anna", "ms", 1_200)));
        state.put("reveal", Map.of("target", 7_340));
        assertThat(reliabilityController.saveTvCheckpoint(gameId, tv,
                Map.of("mode", "TIME_BUZZER", "roundIndex", 3, "revision", 1, "state", state))
                .getStatusCode().value()).isEqualTo(200);

        var remoteRegistration = sessions.register(gameId, "remote766", "REMOTE", "Anna", null);
        DeviceSessionEntity remote = sessions.authenticate(remoteRegistration.sessionToken()).orElseThrow();
        Map<String, Object> remoteSnapshot = (Map<String, Object>) syncWith(gameId, remote).get("snapshot");
        Map<String, Object> checkpoint = (Map<String, Object>) remoteSnapshot.get("tvCheckpoint");
        assertThat(checkpoint.get("mode")).isEqualTo("TIME_BUZZER");
        Map<String, Object> reduced = (Map<String, Object>) checkpoint.get("state");
        assertThat(reduced).containsEntry("mancheIndex", 2).containsEntry("phase", "running");
        assertThat(((Number) reduced.get("startedAt")).longValue()).isEqualTo(1_700_000_000_000L);
        assertThat(reduced).doesNotContainKeys("targetMs", "guesses", "reveal");
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> syncWith(long gameId, DeviceSessionEntity session) {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setAttribute("quizzone.session", session);
        return (Map<String, Object>) reliabilityController.sync(gameId, -1, null, request);
    }
}
