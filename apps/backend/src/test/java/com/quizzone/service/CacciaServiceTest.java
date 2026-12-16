package com.quizzone.service;

import com.quizzone.config.E2ETimeScale;
import com.quizzone.reliability.StateBlobService;
import org.json.JSONObject;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * La caccia non si fida del telefono: sequenza, velocità e cella vengono
 * controllate qui. I test usano una mappa piccola e una maschera finta, così
 * non dipendono dagli asset generati (che restano fuori da Git).
 */
class CacciaServiceTest {

    private final Map<String, String> saved = new HashMap<>();
    private StateBlobService stateBlobs;
    private SimpMessagingTemplate messaging;
    private CacciaService service;
    private CacciaMap map;

    @BeforeEach
    void setUp() {
        stateBlobs = mock(StateBlobService.class);
        when(stateBlobs.load(anyLong(), anyString())).thenAnswer(invocation -> Optional.ofNullable(
                saved.get(invocation.getArgument(0) + ":" + invocation.getArgument(1))));
        doAnswer(invocation -> {
            saved.put(invocation.getArgument(0) + ":" + invocation.getArgument(1), invocation.getArgument(2));
            return null;
        }).when(stateBlobs).save(anyLong(), anyString(), anyString());
        doAnswer(invocation -> {
            saved.remove(invocation.getArgument(0) + ":" + invocation.getArgument(1));
            return null;
        }).when(stateBlobs).forget(anyLong(), anyString());
        messaging = mock(SimpMessagingTemplate.class);
        map = fixtureMap();
        CacciaMapLoader loader = mock(CacciaMapLoader.class);
        when(loader.load("fixture")).thenReturn(map);
        service = new CacciaService(stateBlobs, loader, messaging, 0, 5.0, 1.5, false, false,
                new E2ETimeScale(1, ""));
    }

    @Test
    void avvioPubblicaLaLobbyAiTelefoniGiaAperti() {
        service.start(3_015L, "fixture", "sunset-pop", 180, false, 600, List.of("Anna", "Bruno"));

        assertThat(publicPayloads()).anyMatch(payload -> payload.contains("\"phase\":\"LOBBY\"")
                && payload.contains("\"secondsLeft\":180")
                && payload.contains("\"durationSeconds\":180")
                && payload.contains("\"theme\":\"sunset-pop\""));
    }

    @Test
    void allAvvioIlNavArrivaAncheSulCanaleDiStatoDellaPartita() {
        service.start(3_021L, "fixture", "sunset-pop", 180, false, 600, List.of("Anna", "Bruno"));
        service.begin(3_021L);

        ArgumentCaptor<String> destinations = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Object> payloads = ArgumentCaptor.forClass(Object.class);
        verify(messaging, atLeastOnce()).convertAndSend(destinations.capture(), payloads.capture());

        boolean navSulloStato = false;
        for (int index = 0; index < destinations.getAllValues().size(); index++) {
            String destinazione = destinations.getAllValues().get(index);
            String payload = String.valueOf(payloads.getAllValues().get(index));
            if (destinazione.equals("/topic/game/3021/status")
                    && payload.contains("\"action\":\"CACCIA_NAV\"")
                    && payload.contains("\"to\":\"PLAY\"")) {
                navSulloStato = true;
            }
        }
        assertThat(navSulloStato)
                .as("un telefono fermo sul fine round ascolta solo /status: senza il nav resta lì")
                .isTrue();
    }

    @Test
    void iTesoriNascostiNonEsconoNeiPayloadPubbliciNeInQuelliDelTelefono() {
        service.start(3_001L, "fixture", "sunset-pop", 180, false, 600, List.of("Anna", "Bruno"));
        service.begin(3_001L);
        service.join(3_001L, "Anna", "donna");

        CacciaService.Round round = service.roundForTest(3_001L);
        assertThat(round.treasures).hasSizeGreaterThanOrEqualTo(3);
        assertThat(round.treasures).allMatch(treasure -> !treasure.found());

        JSONObject pubblico = service.state(3_001L, null);
        JSONObject privato = service.state(3_001L, "Anna");
        assertThat(pubblico.getJSONArray("found").isEmpty()).isTrue();
        assertThat(pubblico.getJSONArray("players").length()).isEqualTo(2);
        assertThat(privato.has("found")).isFalse();
        assertThat(privato.has("players")).isFalse();
        assertThat(privato.has("treasureId")).isFalse();
        assertThat(privato.getString("character")).isEqualTo("donna");
        assertThat(privato.getString("theme")).isEqualTo("sunset-pop");

        // La risposta del telefono non deve contenere le coordinate dei tesori
        // ancora nascosti. I numeri possono coincidere per caso con una
        // posizione, quindi si controllano le chiavi che li renderebbero tesori.
        assertThat(privato.toString()).doesNotContain("\"treasures\":[");
        assertThat(pubblico.toString()).doesNotContain("\"treasures\":[");
        assertThat(privatePayloads()).allMatch(payload -> !payload.contains("\"found\"")
                && !payload.contains("\"treasureId\""));
    }

    @Test
    void ventiSquadrePartonoDaCelleCalpestabili() {
        List<String> players = java.util.stream.IntStream.rangeClosed(1, 20)
                .mapToObj(index -> "Squadra " + index)
                .toList();
        service.start(3_010L, "fixture", "sunset-pop", 180, false, 600, players);

        CacciaService.Round round = service.roundForTest(3_010L);
        assertThat(round.players).hasSize(20);
        assertThat(round.players.values())
                .allMatch(player -> map.walkable(player.x, player.y));
    }

    @Test
    void iTesoriSonoIlDoppioDeiPartecipantiESparsiSuTuttaLaMappa() {
        service.start(3_011L, "fixture", "sunset-pop", 180, false, 600,
                List.of("Anna", "Bruno", "Carla", "Dino"));

        CacciaService.Round round = service.roundForTest(3_011L);
        assertThat(round.treasures).hasSize(8);
        assertThat(round.treasures).allMatch(treasure -> map.walkable(treasure.x, treasure.y));

        // Sparsi su tutta la mappa: ogni quadrante ha almeno un forziere.
        for (int colonna = 0; colonna < 2; colonna++) {
            for (int riga = 0; riga < 2; riga++) {
                int latoX = colonna;
                int latoY = riga;
                assertThat(round.treasures).anyMatch(treasure ->
                        (treasure.x >= 100) == (latoX == 1) && (treasure.y >= 100) == (latoY == 1));
            }
        }

        // Il premio cresce con la lontananza dai luoghi famosi (qui la partenza).
        java.util.Comparator<CacciaService.Treasure> lontananza = java.util.Comparator.comparingDouble(
                treasure -> Math.hypot(treasure.x - 100, treasure.y - 100));
        CacciaService.Treasure vicino = round.treasures.stream().min(lontananza).orElseThrow();
        CacciaService.Treasure sperduto = round.treasures.stream().max(lontananza).orElseThrow();
        assertThat(vicino.value).isEqualTo(50);
        assertThat(sperduto.value).isEqualTo(300);
    }

    @Test
    void ilCaldoFreddoArrivaAlTelefonoSenzaCoordinateDeiTesori() {
        service.start(3_016L, "fixture", "sunset-pop", 180, false, 600, List.of("Anna", "Bruno"));
        service.begin(3_016L);
        CacciaService.Round round = service.roundForTest(3_016L);
        CacciaService.Player anna = round.players.get("anna");
        CacciaService.Treasure treasure = round.treasures.get(0);
        // Isola il tesoro scelto: gli altri non devono entrare nella banda.
        round.treasures.stream().filter(other -> other != treasure)
                .forEach(other -> other.foundBy = "test");

        anna.x = treasure.x - 5;
        anna.y = treasure.y;
        JSONObject caldo = service.state(3_016L, "Anna").getJSONObject("hint");
        assertThat(caldo.getString("hotCold")).isEqualTo("hot");
        assertThat(caldo.getString("compass")).isEqualTo("E");
        assertThat(caldo.length()).isEqualTo(2);
        assertThat(caldo.has("x")).isFalse();
        assertThat(caldo.has("y")).isFalse();

        anna.x = treasure.x - 20;
        assertThat(service.state(3_016L, "Anna").getJSONObject("hint").getString("hotCold"))
                .isEqualTo("warm");
        anna.x = treasure.x - 40;
        assertThat(service.state(3_016L, "Anna").getJSONObject("hint").getString("hotCold"))
                .isEqualTo("cold");

        String[] labels = {"E", "SE", "S", "SO", "O", "NO", "N", "NE"};
        // Il giocatore sta dal lato opposto: la bussola punta al tesoro.
        int[][] offsets = {{-6, 0}, {-6, -6}, {0, -6}, {6, -6}, {6, 0}, {6, 6}, {0, 6}, {-6, 6}};
        for (int i = 0; i < labels.length; i++) {
            anna.x = treasure.x + offsets[i][0];
            anna.y = treasure.y + offsets[i][1];
            assertThat(service.state(3_016L, "Anna").getJSONObject("hint").getString("compass"))
                    .as(labels[i])
                    .isEqualTo(labels[i]);
        }
    }

    @Test
    void unMuroCorreggeLaPosizioneESuonaIlColpo() {
        service.start(3_002L, "fixture", "sunset-pop", 180, false, 600, List.of("Anna", "Bruno"));
        service.begin(3_002L);
        // Il test parte da una posizione nota e simula un tragitto lungo già
        // trascorso: così il rifiuto che arriva è quello del muro, non della
        // velocità (la partita vera parte dalla stessa cella).
        service.roundForTest(3_002L).players.get("anna").lastAt = 0;
        long now = System.currentTimeMillis();

        JSONObject result = service.positionAt(3_002L, "Anna", 50.5, 50.5, "giu", 1, now);

        assertThat(result.getBoolean("corrected")).isTrue();
        assertThat(result.getString("reason")).isEqualTo("wall");
        assertThat(result.getDouble("x")).isEqualTo(100.0);
        assertThat(sentPayloads()).anyMatch(payload -> payload.contains("\"sound\":\"cacciaMuro\""));
    }

    @Test
    void unaVelocitaImpossibileVieneRifiutata() {
        service.start(3_003L, "fixture", "sunset-pop", 180, false, 600, List.of("Anna", "Bruno"));
        service.begin(3_003L);
        long now = System.currentTimeMillis();

        JSONObject first = service.positionAt(3_003L, "Anna", 100.1, 100.1, "destra", 1, now + 100);
        assertThat(first.getBoolean("corrected")).isFalse();

        JSONObject second = service.positionAt(3_003L, "Anna", 190.5, 100.5, "destra", 2, now + 200);

        assertThat(second.getBoolean("corrected")).isTrue();
        assertThat(second.getString("reason")).isEqualTo("speed");
        assertThat(second.getDouble("x")).isEqualTo(100.1);
    }

    @Test
    void piccoliSaltiRipetutiOgni100MsVengonoRifiutati() {
        service.start(3_012L, "fixture", "sunset-pop", 180, false, 600, List.of("Anna", "Bruno"));
        service.begin(3_012L);
        CacciaService.Player anna = service.roundForTest(3_012L).players.get("anna");
        long base = System.currentTimeMillis();
        anna.lastAt = base;
        anna.x = 100;
        anna.y = 100;

        boolean corrected = false;
        for (int step = 1; step <= 12; step++) {
            // Sei metri al secondo con la massima di cinque: il singolo
            // pacchetto passa (0,6 m in 100 ms), la finestra no.
            JSONObject result = service.positionAt(3_012L, "Anna", 100 + step * 0.6, 100, "destra", step,
                    base + step * 100L);
            corrected = result.getBoolean("corrected");
            if (corrected) {
                assertThat(result.getString("reason")).isEqualTo("speed");
                break;
            }
        }
        assertThat(corrected).as("la finestra di mezzo secondo deve fermare i saltini").isTrue();
    }

    @Test
    void dueFrameAccettatiInRafficaNonVengonoCorretti() {
        service.start(3_015L, "fixture", "sunset-pop", 180, false, 600, List.of("Anna", "Bruno"));
        service.begin(3_015L);
        CacciaService.Player anna = service.roundForTest(3_015L).players.get("anna");
        long base = System.currentTimeMillis();
        anna.lastAt = base;
        anna.x = 100;
        anna.y = 100;

        // Stesso passo del client (4,8 m/s ogni 100 ms) consegnato in raffica:
        // il server non deve scambiare la compressione della rete per velocità.
        for (int step = 1; step <= 3; step++) {
            JSONObject result = service.positionAt(3_015L, "Anna", 100 + step * 0.48, 100, "destra", step,
                    base + 100 + step * 2L);
            assertThat(result.getBoolean("corrected")).as("frame " + step).isFalse();
        }
    }

    @Test
    void unSaltinoDaOttantaCentimetriVieneRifiutatoSubito() {
        service.start(3_014L, "fixture", "sunset-pop", 180, false, 600, List.of("Anna", "Bruno"));
        service.begin(3_014L);
        CacciaService.Player anna = service.roundForTest(3_014L).players.get("anna");
        long base = System.currentTimeMillis();
        anna.lastAt = base;

        JSONObject result = service.positionAt(3_014L, "Anna", anna.x + 0.8, anna.y, "destra", 1,
                base + 100);

        assertThat(result.getBoolean("corrected")).isTrue();
        assertThat(result.getString("reason")).isEqualTo("speed");
    }

    @Test
    void unJoinTardivoNonPuoTeletrasportarsi() {
        service.start(3_013L, "fixture", "sunset-pop", 180, false, 600, List.of("Anna", "Bruno"));
        service.begin(3_013L);
        service.join(3_013L, "Anna", "donna");
        CacciaService.Player anna = service.roundForTest(3_013L).players.get("anna");

        JSONObject result = service.positionAt(3_013L, "Anna", anna.x + 50, anna.y, "destra", 1,
                System.currentTimeMillis() + 100);

        assertThat(result.getBoolean("corrected")).isTrue();
        assertThat(result.getString("reason")).isEqualTo("speed");
    }

    @Test
    void ilTesoroAssegnaPuntiFinoAlTettoESuonaTesoroEX() {
        service.start(3_004L, "fixture", "sunset-pop", 180, true, 10, List.of("Anna", "Bruno"));
        CacciaService.Round round = service.roundForTest(3_004L);
        CacciaService.Treasure treasure = round.treasures.get(0);
        service.begin(3_004L);
        round.players.get("anna").lastAt = 0;
        long now = System.currentTimeMillis();

        JSONObject result = service.positionAt(3_004L, "Anna", treasure.x, treasure.y, "giu", 1, now);

        assertThat(result.getBoolean("corrected")).isFalse();
        assertThat(result.getInt("treasures")).isEqualTo(1);
        assertThat(result.getInt("points")).isEqualTo(Math.min(treasure.value, 10));
        assertThat(treasure.foundBy).isEqualTo("Anna");
        assertThat(sentPayloads()).anyMatch(payload -> payload.contains("\"sound\":\"cacciaTesoro\""));
        assertThat(sentPayloads()).anyMatch(payload -> payload.contains("\"sound\":\"cacciaX\""));
        assertThat(service.scoreboardEntries(3_004L))
                .extracting(row -> row.getString("playerName"))
                .contains("Anna");
        assertThat(service.scoreboardEntries(3_004L).get(0).getInt("correctAnswers")).isEqualTo(1);
    }

    @Test
    void inProvaNonAssegnaPuntiAncheConUnTesoro() {
        service.start(3_005L, "fixture", "sunset-pop", 180, false, 600, List.of("Anna", "Bruno"));
        CacciaService.Round round = service.roundForTest(3_005L);
        CacciaService.Treasure treasure = round.treasures.get(0);
        service.begin(3_005L);
        round.players.get("anna").lastAt = 0;

        JSONObject result = service.positionAt(3_005L, "Anna", treasure.x, treasure.y, "giu", 1,
                System.currentTimeMillis());

        assertThat(result.getInt("treasures")).isEqualTo(1);
        assertThat(result.getInt("points")).isZero();
    }

    @Test
    void laPausaFermaIlTimerELaRaccolta() {
        service.start(3_006L, "fixture", "sunset-pop", 180, false, 600, List.of("Anna", "Bruno"));
        service.begin(3_006L);
        JSONObject paused = service.pause(3_006L);
        assertThat(paused.getString("phase")).isEqualTo("PAUSA");
        assertThat(paused.getLong("secondsLeft")).isGreaterThan(170);

        JSONObject blocked = service.positionAt(3_006L, "Anna", 100.2, 100.2, "giu", 1,
                System.currentTimeMillis());
        assertThat(blocked.getBoolean("corrected")).isTrue();
        assertThat(blocked.getString("reason")).isEqualTo("phase");

        JSONObject resumed = service.resume(3_006L);
        assertThat(resumed.getString("phase")).isEqualTo("PLAY");
    }

    @Test
    void gliUltimiDieciSecondiMandanoIlCueUnaVoltaPerSecondo() {
        service.start(3_009L, "fixture", "sunset-pop", 12, false, 600, List.of("Anna", "Bruno"));
        service.begin(3_009L);
        long now = System.currentTimeMillis();

        service.tickAt(3_009L, now + 2_000);
        service.tickAt(3_009L, now + 2_100);

        long ticks = publicPayloads().stream()
                .filter(payload -> payload.contains("\"sound\":\"cacciaUltimi10\""))
                .count();
        assertThat(ticks).isEqualTo(1);
    }

    @Test
    void ilTempoScadutoChiudeLaPartitaESuonaLaFine() {
        service.start(3_007L, "fixture", "sunset-pop", 1, false, 600, List.of("Anna", "Bruno"));
        service.begin(3_007L);

        service.tickAt(3_007L, System.currentTimeMillis() + 2_000);

        JSONObject state = service.state(3_007L, null);
        assertThat(state.getString("phase")).isEqualTo("FINE");
        assertThat(sentPayloads()).anyMatch(payload -> payload.contains("\"sound\":\"cacciaVia\""));
        assertThat(sentPayloads()).anyMatch(payload -> payload.contains("\"sound\":\"cacciaFine\""));
    }

    @Test
    void dopoUnRiavvioRiprendeDaBlobSenzaPerdereTesoriEPosizioni() {
        service.start(3_008L, "fixture", "sunset-pop", 180, false, 600, List.of("Anna", "Bruno"));
        service.begin(3_008L);
        long now = System.currentTimeMillis();
        service.roundForTest(3_008L).players.get("anna").lastAt = 0;
        service.positionAt(3_008L, "Anna", 100.5, 100.5, "destra", 1, now);
        // Il join forza il checkpoint dopo la posizione, senza aspettare il tick.
        service.join(3_008L, "Anna", "donna");
        CacciaService.Round before = service.roundForTest(3_008L);

        CacciaService restarted = new CacciaService(stateBlobs, loader(), messaging, 0, 5.0, 1.5, false, false,
                new E2ETimeScale(1, ""));
        JSONObject state = restarted.state(3_008L, "Anna");
        CacciaService.Round after = restarted.roundForTest(3_008L);

        assertThat(state.getString("phase")).isEqualTo("PLAY");
        assertThat(state.getDouble("x")).isEqualTo(100.5);
        assertThat(state.getString("character")).isEqualTo("donna");
        assertThat(after.treasures).hasSameSizeAs(before.treasures);
        assertThat(after.treasures).allMatch(treasure -> !treasure.found());
    }

    /**
     * C-4b: il telefono ricaricato a metà caccia chiede `GET /caccia/state` e
     * riceve la vista privata. Fino al 6 dicembre quella vista non diceva
     * `joined`: il telefono si credeva fuori dalla lobby, spegneva il joystick e
     * smetteva di mandare posizioni, quindi il server non poteva né correggerlo
     * né dargli i punti del tesoro. Il campo `joined` è quello che lo fa
     * riprendere davvero.
     */
    @Test
    void laVistaPrivataDiceCheLaSquadraERipresaDopoIlRefresh() {
        service.start(3_020L, "fixture", "sunset-pop", 180, false, 600, List.of("Anna"));
        service.begin(3_020L);
        JSONObject primaDiEntrare = service.state(3_020L, "Anna");
        assertThat(primaDiEntrare.getBoolean("joined")).isFalse();

        service.join(3_020L, "Anna", "donna");
        JSONObject dopoIlRefresh = service.state(3_020L, "Anna");

        assertThat(dopoIlRefresh.getString("action")).isEqualTo("CACCIA_POSITION");
        assertThat(dopoIlRefresh.getBoolean("joined")).isTrue();
        assertThat(dopoIlRefresh.getDouble("x")).isNotNaN();
        assertThat(dopoIlRefresh.getDouble("y")).isNotNaN();
        // La posizione resta quella del server: il telefono non deve
        // ripartire dalla partenza della mappa. `lastSeq` può essere -1 se
        // nessun passo è ancora arrivato: il campo deve esserci lo stesso, è
        // quello da cui il telefono fa ripartire il proprio contatore.
        assertThat(dopoIlRefresh.has("lastSeq")).isTrue();
    }

    private CacciaMapLoader loader() {
        CacciaMapLoader loader = mock(CacciaMapLoader.class);
        when(loader.load("fixture")).thenReturn(map);
        return loader;
    }

    private List<String> sentPayloads() {
        ArgumentCaptor<Object> captor = ArgumentCaptor.forClass(Object.class);
        verify(messaging, atLeastOnce()).convertAndSend(anyString(), captor.capture());
        return captor.getAllValues().stream().map(String::valueOf).toList();
    }

    private List<String> privatePayloads() {
        ArgumentCaptor<String> destinations = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Object> captor = ArgumentCaptor.forClass(Object.class);
        verify(messaging, atLeastOnce()).convertAndSend(destinations.capture(), captor.capture());
        List<String> out = new java.util.ArrayList<>();
        for (int index = 0; index < captor.getAllValues().size(); index++) {
            if (destinations.getAllValues().get(index).contains("/caccia/player/")) {
                out.add(String.valueOf(captor.getAllValues().get(index)));
            }
        }
        return out;
    }

    private List<String> publicPayloads() {
        ArgumentCaptor<String> destinations = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Object> captor = ArgumentCaptor.forClass(Object.class);
        verify(messaging, atLeastOnce()).convertAndSend(destinations.capture(), captor.capture());
        List<String> out = new java.util.ArrayList<>();
        for (int index = 0; index < captor.getAllValues().size(); index++) {
            if (destinations.getAllValues().get(index).endsWith("/caccia")) {
                out.add(String.valueOf(captor.getAllValues().get(index)));
            }
        }
        return out;
    }

    private static CacciaMap fixtureMap() {
        int width = 200;
        int height = 200;
        int rowBytes = (width + 7) >> 3;
        byte[] walk = new byte[rowBytes * height];
        Arrays.fill(walk, (byte) 0xFF);
        // Una cella bloccata vicino al centro: serve al test del muro.
        int blockedX = 50;
        int blockedY = 50;
        walk[blockedY * rowBytes + (blockedX >> 3)] &= (byte) ~(0x80 >>> (blockedX & 7));
        return new CacciaMap("fixture", "Fixture", "test", width, height, 1.0, width, height, walk, 100, 100);
    }
}
