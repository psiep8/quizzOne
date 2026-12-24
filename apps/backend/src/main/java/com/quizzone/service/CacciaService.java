package com.quizzone.service;

import com.quizzone.config.E2ETimeScale;
import com.quizzone.reliability.StateBlobService;
import jakarta.annotation.PreDestroy;
import org.json.JSONArray;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;

/**
 * Caccia al tesoro — stato autorevole sul server.
 *
 * <p>Il telefono muove il personaggio in locale e manda solo la posizione
 * (circa dieci volte al secondo). Il server controlla sequenza, velocità e
 * cella calpestabile, decide il contatto con i tesori e assegna i punti; i
 * tesori non trovati non escono mai dal server. La TV riceve uno snapshot
 * pubblico con gli omini e le X già trovate, il telefono riceve solo la sua
 * posizione corretta e i suoi eventi.</p>
 *
 * <p>Il round vive in un blob H2: un riavvio ricarica fase, timer, giocatori,
 * tesori (compresi quelli ancora nascosti) e punti.</p>
 */
@Service
public class CacciaService {

    public static final String BLOB = "caccia-round";
    public static final String TYPE = "CACCIA";
    public static final Set<String> CHARACTERS = Set.of("uomo", "donna");
    public static final Set<String> THEMES = Set.of(
            "editorial-acid", "desert-heritage", "arctic-noir", "deep-ocean",
            "kpop-aesthetic", "neon-cyberpunk", "sunset-pop", "premium-gold");
    public static final Set<String> DIRECTIONS = Set.of("giu", "su", "sinistra", "destra");

    private static final int MAX_PLAYERS = 20;
    private static final int MAX_NAME = 40;
    /** Tetto dei forzieri: il doppio dei giocatori massimi. */
    private static final int MAX_TREASURES = MAX_PLAYERS * 2;
    private static final int MAX_CAP = 2_000;
    private static final double MIN_TREASURE_START_M = 40.0;
    /** Distanza preferita tra forzieri; si stringe se i tesori sono tanti. */
    private static final double TREASURE_SPACING_M = 30.0;
    /** Premio per fascia di lontananza: vicino ai luoghi famosi vale meno. */
    private static final int[] TREASURE_VALUES = {50, 100, 200, 300};
    /** Fasce dell'aiuto caldo/freddo: mai la distanza o la posizione esatta. */
    private static final double HERE_HINT_M = 3.0;
    private static final double HOT_HINT_M = 10.0;
    private static final double WARM_HINT_M = 25.0;
    private static final double COLD_HINT_M = 50.0;
    /** Otto settori, in senso orario da est; y cresce verso sud. */
    private static final String[] COMPASS = {"E", "SE", "S", "SO", "O", "NO", "N", "NE"};
    private static final long SNAPSHOT_MS = 200;
    private static final long PERSIST_MS = 500;
    private static final long WALL_COOLDOWN_MS = 250;
    /** Tolleranza del singolo pacchetto: copre il jitter, non un saltino. */
    private static final double POSITION_TOLERANCE_M = 0.15;
    /**
     * Tempo minimo riconosciuto fra due pacchetti consecutivi. I frame del
     * client escono ogni 100 ms; sotto carico arrivano a raffica (stesso ms) e
     * il controllo di velocità usava l'istante di consegna, correggendo anche
     * chi si muove regolarmente.
     */
    private static final double MIN_FRAME_SECONDS = 0.1;
    /** Finestra della velocità media: piccoli salti ripetuti non passano. */
    private static final long SPEED_WINDOW_MS = 500;
    private static final double SPEED_WINDOW_TOLERANCE_M = 0.15;

    static final class Player {
        final String name;
        String character = "uomo";
        double x;
        double y;
        String direction = "giu";
        int points;
        int treasures;
        long lastSeq = -1;
        long lastAt;
        long lastWallAt;
        boolean joined;
        /** Posizioni accettate negli ultimi 1000 ms, per la velocità media. */
        final List<double[]> path = new ArrayList<>();

        private Player(String name, double x, double y) {
            this.name = name;
            this.x = x;
            this.y = y;
        }
    }

    static final class Treasure {
        final int id;
        final double x;
        final double y;
        final int value;
        String foundBy;
        long foundAt;

        private Treasure(int id, double x, double y, int value) {
            this.id = id;
            this.x = x;
            this.y = y;
            this.value = value;
        }

        boolean found() {
            return foundBy != null;
        }
    }

    static final class Round {
        final long gameId;
        final CacciaMap map;
        final String theme;
        final int durationSeconds;
        final boolean assignPoints;
        final int capPoints;
        final Map<String, Player> players = new LinkedHashMap<>();
        final List<Treasure> treasures = new ArrayList<>();
        String phase = "LOBBY";
        private long introEndsAt;
        private long playDeadline;
        private long pausedAt;
        private long lastTickSecond;
        private long lastSnapshotAt;
        private long lastPersistAt;
        private boolean active = true;
        private ScheduledFuture<?> task;

        private Round(long gameId, CacciaMap map, String theme, int durationSeconds,
                      boolean assignPoints, int capPoints) {
            this.gameId = gameId;
            this.map = map;
            this.theme = theme;
            this.durationSeconds = durationSeconds;
            this.assignPoints = assignPoints;
            this.capPoints = capPoints;
        }
    }

    private final StateBlobService stateBlobs;
    private final CacciaMapLoader maps;
    private final SimpMessagingTemplate messaging;
    private final int introSeconds;
    private final double maxSpeedMps;
    private final double treasureRadiusM;
    /** Solo E2E: mette un tesoro sulla partenza per verificare la raccolta. */
    private final boolean e2eNearStart;
    /** Solo prova visiva: mostra i tesori di prova vicino alla partenza. */
    private final boolean e2eVisibleTreasures;
    private final ConcurrentMap<Long, Round> rounds = new ConcurrentHashMap<>();
    private final ScheduledExecutorService scheduler = Executors.newScheduledThreadPool(2, runnable -> {
        Thread thread = new Thread(runnable, "quizzone-caccia");
        thread.setDaemon(true);
        return thread;
    });

    public CacciaService(
            StateBlobService stateBlobs,
            CacciaMapLoader maps,
            SimpMessagingTemplate messaging,
            @Value("${quizzone.caccia.intro-seconds:15}") int introSeconds,
            @Value("${quizzone.caccia.max-speed-mps:6.0}") double maxSpeedMps,
            @Value("${quizzone.caccia.treasure-radius-m:1.5}") double treasureRadiusM,
            @Value("${quizzone.caccia.e2e-near-start:false}") boolean e2eNearStart,
            @Value("${quizzone.caccia.e2e-visible-treasures:false}") boolean e2eVisibleTreasures,
            E2ETimeScale timeScale) {
        this.stateBlobs = stateBlobs;
        this.maps = maps;
        this.messaging = messaging;
        // Il fattore resta 1 in serata: solo i test E2E lo abbassano.
        this.introSeconds = timeScale.seconds(Math.max(0, introSeconds));
        this.maxSpeedMps = Math.max(1.0, maxSpeedMps);
        this.treasureRadiusM = Math.max(0.2, Math.min(10.0, treasureRadiusM));
        this.e2eNearStart = e2eNearStart;
        this.e2eVisibleTreasures = e2eVisibleTreasures;
    }

    // ------------------------------------------------------------------ avvio

    public JSONObject start(long gameId, String mapSlug, String rawTheme, int requestedDuration,
                            boolean assignPoints, int requestedCap, List<String> rawPlayers) {
        CacciaMap map = maps.load(mapSlug);
        List<String> players = normalizePlayers(rawPlayers);
        String theme = normalizeTheme(rawTheme);
        int duration = Math.max(1, Math.min(600, requestedDuration));
        int cap = Math.max(0, Math.min(MAX_CAP, requestedCap));

        reset(gameId);
        Round round = new Round(gameId, map, theme, duration, assignPoints, cap);
        List<double[]> starts = startPositions(map, players.size());
        for (int index = 0; index < players.size(); index++) {
            double[] point = starts.get(index);
            round.players.put(players.get(index).toLowerCase(Locale.ROOT),
                    new Player(players.get(index), point[0], point[1]));
        }
        round.treasures.addAll(generateTreasures(round, players.size()));
        rounds.put(gameId, round);
        persist(round);
        // I telefoni già aperti prima dell'AVVIA non hanno visto nessuna lobby:
        // senza questo evento restavano fuori e non potevano scegliere DONNA.
        publishPhase(round, "LOBBY", null);
        // B12: i telefoni vanno da soli sulla route della caccia.
        publishNav(round, "PLAY");
        return publicState(round, System.currentTimeMillis());
    }

    public JSONObject join(long gameId, String rawPlayer, String rawCharacter) {
        Round round = requireRound(gameId);
        synchronized (round) {
            ensureActive(round);
            Player player = player(round, rawPlayer);
            if (player == null) {
                throw new IllegalArgumentException("Giocatore non riconosciuto");
            }
            String character = rawCharacter == null ? "uomo" : rawCharacter.trim().toLowerCase(Locale.ROOT);
            if (!CHARACTERS.contains(character)) {
                throw new IllegalArgumentException("Personaggio non valido");
            }
            player.character = character;
            player.joined = true;
            if ("PLAY".equals(round.phase)) {
                // Join tardivo: si parte dalla cella iniziale, non da dove
                // capita; la prima posizione non è un teletrasporto.
                player.lastAt = System.currentTimeMillis();
                player.path.clear();
            }
            persist(round);
            publishPlayer(round, player);
            publishPublic(round, System.currentTimeMillis());
            return playerState(round, player, System.currentTimeMillis(), false, null);
        }
    }

    /** Lascia la lobby e mostra l'intro; a fine intro parte il timer. */
    public JSONObject begin(long gameId) {
        Round round = requireRound(gameId);
        synchronized (round) {
            ensureActive(round);
            if (!"LOBBY".equals(round.phase)) {
                return publicState(round, System.currentTimeMillis());
            }
            long now = System.currentTimeMillis();
            if (introSeconds == 0) {
                enterPlay(round, now);
            } else {
                round.phase = "INTRO";
                round.introEndsAt = now + introSeconds * 1000L;
                publishPhase(round, "INTRO", null);
                // Un tick al secondo pubblica il tempo che resta: la TV e i
                // telefoni mostrano il countdown, non un numero fermo.
                schedule(round, 1000);
            }
            persist(round);
            return publicState(round, now);
        }
    }

    public JSONObject pause(long gameId) {
        Round round = requireRound(gameId);
        synchronized (round) {
            if (!round.active || !"PLAY".equals(round.phase)) {
                return publicState(round, System.currentTimeMillis());
            }
            long now = System.currentTimeMillis();
            round.phase = "PAUSA";
            round.pausedAt = now;
            cancel(round);
            persist(round);
            publishPhase(round, "PAUSA", null);
            publishPublic(round, now);
            return publicState(round, now);
        }
    }

    public JSONObject resume(long gameId) {
        Round round = requireRound(gameId);
        synchronized (round) {
            if (!round.active || !"PAUSA".equals(round.phase)) {
                return publicState(round, System.currentTimeMillis());
            }
            long now = System.currentTimeMillis();
            long remaining = Math.max(0, round.playDeadline - round.pausedAt);
            round.phase = "PLAY";
            round.playDeadline = now + remaining;
            round.pausedAt = 0;
            for (Player player : round.players.values()) {
                player.lastAt = now;
                player.path.clear();
            }
            persist(round);
            publishPhase(round, "PLAY", null);
            schedule(round, Math.min(1000, remaining));
            publishPublic(round, now);
            return publicState(round, now);
        }
    }

    public JSONObject stop(long gameId) {
        Round round = requireRound(gameId);
        synchronized (round) {
            finish(round);
            return publicState(round, System.currentTimeMillis());
        }
    }

    public void reset(long gameId) {
        clear(gameId, false);
    }

    /**
     * Reset dalla TV (nuova partita): oltre allo stato si congedano i telefoni,
     * altrimenti restano sulla mappa di una caccia che non esiste più.
     */
    public void resetAndLeave(long gameId) {
        clear(gameId, true);
    }

    private void clear(long gameId, boolean leavePlayers) {
        Round round = rounds.remove(gameId);
        if (round != null) {
            synchronized (round) {
                round.active = false;
                cancel(round);
                if (leavePlayers) publishNav(round, "BACK");
            }
        }
        stateBlobs.forget(gameId, BLOB);
    }

    // -------------------------------------------------------------- posizioni

    public JSONObject position(long gameId, String rawPlayer, double x, double y, String direction, long seq) {
        return positionAt(gameId, rawPlayer, x, y, direction, seq, System.currentTimeMillis());
    }

    JSONObject positionAt(long gameId, String rawPlayer, double x, double y, String direction, long seq, long now) {
        Round round = requireRound(gameId);
        synchronized (round) {
            Player player = player(round, rawPlayer);
            if (player == null) {
                throw new IllegalArgumentException("Giocatore non riconosciuto");
            }
            if (!"PLAY".equals(round.phase)) {
                return correction(round, player, "phase", now);
            }
            if (!Double.isFinite(x) || !Double.isFinite(y)) {
                return correction(round, player, "invalid", now);
            }
            if (seq <= player.lastSeq) {
                return correction(round, player, "stale", now);
            }
            double distance = Math.hypot(x - player.x, y - player.y);
            boolean first = player.lastAt == 0;
            if (!first) {
                double elapsedSeconds = Math.max(MIN_FRAME_SECONDS, Math.max(0, (now - player.lastAt) / 1000.0));
                // Un pacchetto non può valere più della velocità per il tempo
                // trascorso: il margine piccolo copre il jitter, non 1,9 m.
                if (distance > maxSpeedMps * elapsedSeconds + POSITION_TOLERANCE_M) {
                    return correction(round, player, "speed", now);
                }
                // Piccoli salti ogni 100 ms passavano uno per uno: la somma
                // del percorso nell'ultima finestra deve restare nella velocità.
                prunePath(player, now);
                if (now - player.lastAt <= SPEED_WINDOW_MS
                        && distanceInWindow(player, x, y) > maxSpeedMps + SPEED_WINDOW_TOLERANCE_M) {
                    return correction(round, player, "speed", now);
                }
            }
            if (!round.map.walkable(x, y)) {
                return correction(round, player, "wall", now);
            }

            player.x = x;
            player.y = y;
            player.direction = normalizeDirection(direction);
            player.lastSeq = seq;
            player.lastAt = now;
            player.path.add(new double[]{x, y, now});

            Treasure found = nearestTreasure(round, player);
            if (found != null) {
                collect(round, player, found, now);
            }
            if (now - round.lastPersistAt >= PERSIST_MS) {
                persist(round);
            }
            publishPlayer(round, player);
            if (now - round.lastSnapshotAt >= SNAPSHOT_MS) {
                round.lastSnapshotAt = now;
                publishPublic(round, now);
            }
            return playerState(round, player, now, false, null);
        }
    }

    /** Usato dal timer e dai test per far avanzare intro e scadenza. */
    public void tickAt(long gameId, long now) {
        Round round = rounds.get(gameId);
        if (round == null) {
            round = loadRound(gameId);
        }
        if (round == null) {
            return;
        }
        synchronized (round) {
            if (!round.active) {
                return;
            }
            if ("INTRO".equals(round.phase)) {
                if (now >= round.introEndsAt) {
                    enterPlay(round, now);
                    persist(round);
                    return;
                }
                // Countdown della TV e dei telefoni: lo stato pubblico porta il
                // tempo che resta, così il numero scende anche senza eventi.
                publishPublic(round, now);
                schedule(round, 1000);
                return;
            }
            if ("PLAY".equals(round.phase) && now >= round.playDeadline) {
                finish(round);
                return;
            }
            if ("PLAY".equals(round.phase)) {
                long seconds = secondsLeft(round, now);
                if (seconds > 0 && seconds <= 10 && seconds != round.lastTickSecond) {
                    round.lastTickSecond = seconds;
                    JSONObject tick = event(round, "TICK")
                            .put("kind", "TICK")
                            .put("secondsLeft", seconds)
                            .put("sound", "cacciaUltimi10");
                    publishPublicEvent(round, tick);
                    publishToPlayers(round, tick);
                }
                schedule(round, 1000);
            }
        }
    }

    // ------------------------------------------------------------------ stato

    public JSONObject state(long gameId, String rawPlayer) {
        Round round = loadRound(gameId);
        if (round == null) {
            return emptyState(gameId);
        }
        tickAt(gameId, System.currentTimeMillis());
        synchronized (round) {
            Player player = player(round, rawPlayer);
            if (player != null) {
                return playerState(round, player, System.currentTimeMillis(), false, null);
            }
            return publicState(round, System.currentTimeMillis());
        }
    }

    /**
     * Punti e tesori delle squadre, nell'ordine della classifica. Il servizio
     * punteggi li salva come classifica della partita: qui non si scrive niente
     * e non si espongono i tesori ancora nascosti.
     */
    public List<JSONObject> scoreboardEntries(long gameId) {
        Round round = loadRound(gameId);
        if (round == null) {
            return List.of();
        }
        List<JSONObject> entries = new ArrayList<>();
        synchronized (round) {
            for (Player player : round.players.values()) {
                entries.add(new JSONObject()
                        .put("playerName", player.name)
                        .put("totalPoints", player.points)
                        .put("correctAnswers", player.treasures)
                        .put("wrongAnswers", 0));
            }
        }
        entries.sort((left, right) -> Integer.compare(
                right.optInt("totalPoints"), left.optInt("totalPoints")));
        return entries;
    }

    private JSONObject publicState(Round round, long now) {
        JSONObject state = baseState(round, "CACCIA_STATE", now);
        state.put("phase", round.phase);
        state.put("secondsLeft", secondsLeft(round, now));
        state.put("durationSeconds", round.durationSeconds);
        state.put("theme", round.theme);
        state.put("map", new JSONObject()
                .put("slug", round.map.slug())
                .put("name", round.map.name())
                .put("width_m", round.map.widthM())
                .put("height_m", round.map.heightM())
                .put("attribution", round.map.attribution()));
        JSONArray players = new JSONArray();
        for (Player player : round.players.values()) {
            players.put(playerJson(player));
        }
        state.put("players", players);
        JSONArray found = new JSONArray();
        int remaining = 0;
        for (Treasure treasure : round.treasures) {
            if (treasure.found()) {
                found.put(treasureJson(treasure));
            } else {
                remaining++;
            }
        }
        state.put("found", found);
        state.put("remaining", remaining);
        if (e2eVisibleTreasures) state.put("visibleTreasures", visibleTreasures(round));
        state.put("assignPoints", round.assignPoints);
        state.put("capPoints", round.capPoints);
        state.put("introSeconds", introSeconds);
        return state;
    }

    private JSONObject playerState(Round round, Player player, long now, boolean corrected, String reason) {
        JSONObject state = baseState(round, "CACCIA_POSITION", now);
        state.put("phase", round.phase);
        state.put("secondsLeft", secondsLeft(round, now));
        state.put("theme", round.theme);
        if ("PLAY".equals(round.phase)) {
            JSONObject hint = hint(round, player);
            if (hint != null) state.put("hint", hint);
        }
        state.put("name", player.name);
        state.put("character", player.character);
        state.put("x", round(player.x));
        state.put("y", round(player.y));
        state.put("direction", player.direction);
        state.put("points", player.points);
        state.put("treasures", player.treasures);
        state.put("lastSeq", player.lastSeq);
        state.put("corrected", corrected);
        // C-4b: dopo un refresh il telefono chiede di nuovo questa vista e
        // deve sapere che la squadra è ancora dentro la caccia. Senza `joined`
        // il joystick restava spento, nessuna posizione partiva e il telefono
        // sembrava fuori dalla partita pur essendo in PLAY.
        state.put("joined", player.joined);
        if (e2eVisibleTreasures) state.put("visibleTreasures", visibleTreasures(round));
        if (reason != null) {
            state.put("reason", reason);
        }
        state.put("map", new JSONObject()
                .put("slug", round.map.slug())
                .put("name", round.map.name())
                .put("width_m", round.map.widthM())
                .put("height_m", round.map.heightM()));
        return state;
    }

    /** Aiuto a fasce: una banda di distanza, mai le coordinate del tesoro. */
    private JSONObject hint(Round round, Player player) {
        Treasure nearest = null;
        double best = Double.MAX_VALUE;
        for (Treasure treasure : round.treasures) {
            if (treasure.found()) continue;
            double distance = distance(player.x, player.y, treasure.x, treasure.y);
            if (distance < best) {
                best = distance;
                nearest = treasure;
            }
        }
        if (nearest == null) return null;
        String band = best <= HERE_HINT_M ? "here"
                : best <= HOT_HINT_M ? "hot"
                : best <= WARM_HINT_M ? "warm"
                : best <= COLD_HINT_M ? "cold" : "ice";
        double angle = Math.toDegrees(Math.atan2(nearest.y - player.y, nearest.x - player.x));
        int sector = (int) Math.round(angle / 45.0);
        if (sector < 0) sector += 8;
        return new JSONObject()
                .put("hotCold", band)
                .put("compass", COMPASS[sector % 8]);
    }

    private JSONObject correction(Round round, Player player, String reason, long now) {
        if ("wall".equals(reason) && now - player.lastWallAt >= WALL_COOLDOWN_MS) {
            player.lastWallAt = now;
            JSONObject wall = event(round, "CACCIA_EVENT")
                    .put("kind", "WALL")
                    .put("reason", "wall")
                    .put("sound", "cacciaMuro")
                    .put("name", player.name);
            publishPlayerEvent(round, player, wall);
        }
        JSONObject state = playerState(round, player, now, true, reason);
        publishPlayerRaw(round, player, state);
        return state;
    }

    private void collect(Round round, Player player, Treasure treasure, long now) {
        treasure.foundBy = player.name;
        treasure.foundAt = now;
        player.treasures += 1;
        int awarded = 0;
        if (round.assignPoints) {
            awarded = Math.min(treasure.value, Math.max(0, round.capPoints - player.points));
            player.points += awarded;
        }
        JSONObject found = event(round, "CACCIA_EVENT")
                .put("kind", "TREASURE_FOUND")
                .put("treasureId", treasure.id)
                .put("name", player.name)
                .put("x", round(treasure.x))
                .put("y", round(treasure.y))
                .put("value", treasure.value)
                .put("points", awarded)
                .put("treasures", player.treasures)
                .put("remaining", remaining(round))
                .put("sound", "cacciaTesoro")
                // Tre varianti audio: il premio più alto (200, 300) usa la più ricca.
                .put("variant", treasure.value >= 200 ? 2 : treasure.value >= 100 ? 1 : 0);
        publishPublicEvent(round, found);
        publishPlayerEvent(round, player, found);
        JSONObject x = event(round, "CACCIA_X")
                .put("kind", "X")
                .put("name", player.name)
                .put("x", round(treasure.x))
                .put("y", round(treasure.y))
                .put("value", treasure.value)
                .put("sound", "cacciaX");
        publishPublicEvent(round, x);
        round.lastSnapshotAt = now;
        persist(round);
        publishPublic(round, now);
    }

    private void enterPlay(Round round, long now) {
        round.phase = "PLAY";
        round.playDeadline = now + round.durationSeconds * 1000L;
        round.pausedAt = 0;
        round.lastTickSecond = round.durationSeconds;
        // La prima posizione non è un teletrasporto: il cronometro parte con
        // tutti sulla partenza. Chi arriva dopo può muoversi solo alla velocità
        // plausibile dal punto in cui il server lo conosce.
        for (Player player : round.players.values()) {
            player.lastAt = now;
            player.path.clear();
        }
        publishPhase(round, "PLAY", "cacciaVia");
        schedule(round, Math.min(1000, round.durationSeconds * 1000L));
    }

    private void finish(Round round) {
        round.phase = "FINE";
        round.active = false;
        cancel(round);
        persist(round);
        publishPhase(round, "FINE", "cacciaFine");
        publishPublic(round, System.currentTimeMillis());
        // B12: a fine caccia i telefoni tornano alla pagina di prima.
        publishNav(round, "BACK");
    }

    /**
     * B12 — dove devono stare i telefoni.
     *
     * <p>Viaggia su tre canali perché lo stesso telefono può essere sulla
     * pagina di gioco (canale di stato della partita), già dentro la caccia
     * (canale pubblico) o in ascolto del proprio canale privato. Il link
     * manuale resta come ripiego: se il messaggio si perde, il pannello è
     * ancora lì.</p>
     */
    private void publishNav(Round round, String to) {
        JSONObject event = new JSONObject()
                .put("type", TYPE)
                .put("action", "CACCIA_NAV")
                .put("gameId", round.gameId)
                .put("to", to);
        publishPublicRaw(round, event);
        publishToPlayers(round, event);
        // I telefoni fermi sul fine round ascoltano solo il canale di stato:
        // senza questo invio la mappa resta in TV e loro non si muovono.
        messaging.convertAndSend("/topic/game/" + round.gameId + "/status", (Object) event.toString());
    }

    private void publishPhase(Round round, String phase, String sound) {
        long now = System.currentTimeMillis();
        JSONObject event = event(round, "CACCIA_EVENT")
                .put("kind", "PHASE")
                .put("phase", phase)
                .put("secondsLeft", secondsLeft(round, now))
                .put("durationSeconds", round.durationSeconds)
                .put("theme", round.theme);
        if (sound != null) {
            event.put("sound", sound);
        }
        publishPublicEvent(round, event);
        publishToPlayers(round, event);
    }

    private JSONObject baseState(Round round, String action, long now) {
        return new JSONObject()
                .put("type", TYPE)
                .put("action", action)
                .put("gameId", round.gameId)
                .put("serverAt", now);
    }

    private JSONObject event(Round round, String action) {
        return new JSONObject()
                .put("type", TYPE)
                .put("action", action)
                .put("gameId", round.gameId)
                .put("at", System.currentTimeMillis());
    }

    private JSONObject playerJson(Player player) {
        return new JSONObject()
                .put("name", player.name)
                .put("character", player.character)
                .put("x", round(player.x))
                .put("y", round(player.y))
                .put("direction", player.direction)
                .put("points", player.points)
                .put("treasures", player.treasures)
                .put("joined", player.joined);
    }

    private JSONObject treasureJson(Treasure treasure) {
        return new JSONObject()
                .put("id", treasure.id)
                .put("name", treasure.foundBy)
                .put("x", round(treasure.x))
                .put("y", round(treasure.y))
                .put("value", treasure.value)
                .put("foundAt", treasure.foundAt);
    }

    private long secondsLeft(Round round, long now) {
        long clock = "PAUSA".equals(round.phase) ? round.pausedAt : now;
        if ("PLAY".equals(round.phase) || "PAUSA".equals(round.phase)) {
            return Math.max(0, (round.playDeadline - clock + 999) / 1000);
        }
        if ("INTRO".equals(round.phase)) {
            return Math.max(0, (round.introEndsAt - clock + 999) / 1000);
        }
        if ("LOBBY".equals(round.phase)) {
            return round.durationSeconds;
        }
        return 0;
    }

    private int remaining(Round round) {
        int remaining = 0;
        for (Treasure treasure : round.treasures) {
            if (!treasure.found()) remaining++;
        }
        return remaining;
    }

    /** Solo prova visiva: elenco dei tesori ancora da prendere. */
    private JSONArray visibleTreasures(Round round) {
        JSONArray list = new JSONArray();
        for (Treasure treasure : round.treasures) {
            if (treasure.found()) continue;
            list.put(new JSONObject()
                    .put("id", treasure.id)
                    .put("x", round(treasure.x))
                    .put("y", round(treasure.y))
                    .put("value", treasure.value));
        }
        return list;
    }

    // ------------------------------------------------------------- generazione

    private List<double[]> startPositions(CacciaMap map, int count) {
        List<double[]> positions = new ArrayList<>();
        positions.add(new double[]{map.startX(), map.startY()});
        int ring = 1;
        while (positions.size() < count && ring <= 200) {
            double radius = ring * 2.0;
            int onRing = Math.max(8, ring * 8);
            for (int index = 0; index < onRing && positions.size() < count; index++) {
                double angle = (Math.PI * 2 * index) / onRing;
                double x = map.startX() + Math.cos(angle) * radius;
                double y = map.startY() + Math.sin(angle) * radius;
                if (map.walkable(x, y) && !duplicate(positions, x, y)) {
                    positions.add(new double[]{x, y});
                }
            }
            ring++;
        }
        while (positions.size() < count) {
            positions.add(new double[]{map.startX(), map.startY()});
        }
        return positions;
    }

    /**
     * Forzieri su tutta la mappa: il doppio dei partecipanti, uno per cella di
     * una griglia larga, così escono sia nel paese sia fuori. Il valore cresce
     * con la lontananza dal luogo nominato più vicino (piazza, chiesa, bar).
     */
    private List<Treasure> generateTreasures(Round round, int players) {
        int target = Math.min(MAX_TREASURES, Math.max(3, players * 2));
        List<Treasure> treasures = new ArrayList<>();
        // Solo la configurazione E2E mette un tesoro sulla partenza: il test
        // Playwright deve poter raccogliere senza conoscere i tesori nascosti.
        if (e2eNearStart && players > 0) {
            treasures.add(new Treasure(1, round.map.startX(), round.map.startY(), 200));
        }
        if (e2eVisibleTreasures && players > 0) {
            addTestTreasuresNearStart(round, treasures);
        }
        List<double[]> taken = new ArrayList<>();
        for (Treasure treasure : treasures) {
            taken.add(new double[]{treasure.x, treasure.y});
        }
        List<double[]> spots = spreadSpots(round, target - treasures.size(), taken);
        int[] values = valuesByRemoteness(round.map, spots);
        for (int index = 0; index < spots.size(); index++) {
            double[] spot = spots.get(index);
            treasures.add(new Treasure(treasures.size() + 1, spot[0], spot[1], values[index]));
        }
        if (treasures.size() < target) {
            throw new IllegalStateException("Mappa troppo piccola per " + target + " tesori");
        }
        return treasures;
    }

    /**
     * Un forziere per cella di una griglia larga, in ordine mescolato ma fisso:
     * la mappa intera riceve tesori, non solo il centro. Se le celle non
     * bastano, si cerca su tutta la mappa stringendo la distanza minima.
     */
    private List<double[]> spreadSpots(Round round, int count, List<double[]> taken) {
        List<double[]> spots = new ArrayList<>();
        if (count <= 0) return spots;
        CacciaMap map = round.map;
        double spacing = spacingFor(map, count);
        Random random = new Random(0x5CACC1A + round.gameId * 31);
        int cols = Math.max(1, (int) Math.round(Math.sqrt(count * (map.widthM() / map.heightM()))));
        int rows = Math.max(1, (int) Math.ceil(count / (double) cols));
        double cellW = map.widthM() / cols;
        double cellH = map.heightM() / rows;
        List<int[]> cells = new ArrayList<>();
        for (int row = 0; row < rows; row++) {
            for (int col = 0; col < cols; col++) {
                cells.add(new int[]{col, row});
            }
        }
        Collections.shuffle(cells, random);
        for (int[] cell : cells) {
            if (spots.size() >= count) break;
            for (int attempt = 0; attempt < 12; attempt++) {
                double x = cell[0] * cellW + 2 + random.nextDouble() * Math.max(1, cellW - 4);
                double y = cell[1] * cellH + 2 + random.nextDouble() * Math.max(1, cellH - 4);
                if (acceptSpot(map, x, y, spots, taken, spacing)) {
                    spots.add(new double[]{x, y});
                    break;
                }
            }
        }
        // Mappa stretta o molto costruita: non si deve fermare la serata.
        for (int giro = 0; spots.size() < count && giro < 5; giro++) {
            if (giro > 0) spacing = Math.max(10.0, spacing * 0.85);
            int attempts = 0;
            while (spots.size() < count && attempts < 20_000) {
                attempts++;
                double x = 2 + random.nextDouble() * Math.max(1, map.widthM() - 4);
                double y = 2 + random.nextDouble() * Math.max(1, map.heightM() - 4);
                if (acceptSpot(map, x, y, spots, taken, spacing)) {
                    spots.add(new double[]{x, y});
                }
            }
        }
        return spots;
    }

    /** La distanza minima scende quando i forzieri sono tanti per la mappa. */
    private double spacingFor(CacciaMap map, int count) {
        double area = map.widthM() * map.heightM();
        double needed = Math.sqrt(area / Math.max(1, count)) * 0.6;
        return Math.max(12.0, Math.min(TREASURE_SPACING_M, needed));
    }

    private boolean acceptSpot(CacciaMap map, double x, double y,
                               List<double[]> spots, List<double[]> taken, double spacing) {
        if (!map.walkable(x, y)) return false;
        if (distance(x, y, map.startX(), map.startY()) < MIN_TREASURE_START_M) return false;
        for (double[] other : spots) {
            if (distance(x, y, other[0], other[1]) < spacing) return false;
        }
        for (double[] other : taken) {
            if (distance(x, y, other[0], other[1]) < spacing) return false;
        }
        return true;
    }

    /**
     * Premio per fascia: quartili della distanza dal luogo nominato più vicino.
     * I forzieri vicino a piazza, chiesa o bar valgono 50, quelli sperduti 300.
     */
    private int[] valuesByRemoteness(CacciaMap map, List<double[]> spots) {
        int count = spots.size();
        int[] values = new int[count];
        List<Integer> order = new ArrayList<>();
        for (int index = 0; index < count; index++) order.add(index);
        order.sort((a, b) -> {
            int cmp = Double.compare(remoteness(map, spots.get(a)), remoteness(map, spots.get(b)));
            return cmp != 0 ? cmp : Integer.compare(a, b);
        });
        for (int rank = 0; rank < count; rank++) {
            int band = Math.min(TREASURE_VALUES.length - 1, (rank * TREASURE_VALUES.length) / count);
            values[order.get(rank)] = TREASURE_VALUES[band];
        }
        return values;
    }

    /** Metri dal luogo nominato più vicino; la partenza vale come piazza. */
    private double remoteness(CacciaMap map, double[] spot) {
        double nearest = distance(spot[0], spot[1], map.startX(), map.startY());
        for (CacciaMap.Place place : map.places()) {
            nearest = Math.min(nearest, distance(spot[0], spot[1], place.x(), place.y()));
        }
        return nearest;
    }

    private boolean duplicate(List<double[]> positions, double x, double y) {
        return positions.stream().anyMatch(point -> distance(point[0], point[1], x, y) < 0.5);
    }

    /**
     * Tesori di prova visibili, a 10–24 m dalla partenza. Non toccano il gioco
     * normale: si attivano solo con `quizzone.caccia.e2e-visible-treasures`.
     */
    private void addTestTreasuresNearStart(Round round, List<Treasure> treasures) {
        int[] valori = {50, 100, 200};
        double[][] punti = {
                {12, 0}, {14, 60}, {18, 120}, {16, 180}, {20, 240},
                {12, 300}, {10, 30}, {22, 150}, {15, 210}, {24, 330}
        };
        for (double[] punto : punti) {
            if (treasures.size() >= 3) return;
            double raggio = punto[0];
            double angolo = Math.toRadians(punto[1]);
            double x = round.map.startX() + Math.cos(angolo) * raggio;
            double y = round.map.startY() + Math.sin(angolo) * raggio;
            if (!round.map.walkable(x, y)) continue;
            if (treasures.stream().anyMatch(t -> distance(x, y, t.x, t.y) < 5)) continue;
            treasures.add(new Treasure(treasures.size() + 1, x, y, valori[treasures.size()]));
        }
        // Se la piazza è stretta, cerca ad anelli intorno alla partenza.
        for (int giro = 0; treasures.size() < 3 && giro < 24; giro++) {
            double raggio = 8 + giro * 2;
            for (int passo = 0; passo < 24 && treasures.size() < 3; passo++) {
                double angolo = Math.toRadians(passo * 15);
                double x = round.map.startX() + Math.cos(angolo) * raggio;
                double y = round.map.startY() + Math.sin(angolo) * raggio;
                if (!round.map.walkable(x, y)) continue;
                if (treasures.stream().anyMatch(t -> distance(x, y, t.x, t.y) < 5)) continue;
                treasures.add(new Treasure(treasures.size() + 1, x, y, valori[treasures.size()]));
            }
        }
    }

    /** Blob della scelta della regia: vale per la serata, non per una partita. */
    private static final String REGIA_BLOB = "caccia-regia";
    /** La regia non ha una partita propria: la scelta vale per la serata. */
    private static final long REGIA_GAME_ID = 0L;

    /** Mappa scelta dalla regia; vuota finché non ne sceglie una. */
    public JSONObject regia() {
        String slug = stateBlobs.load(REGIA_GAME_ID, REGIA_BLOB)
                .map(payload -> new JSONObject(payload).optString("mapSlug", ""))
                .orElse("");
        return new JSONObject().put("mapSlug", slug);
    }

    /** Salva la mappa scelta dalla regia: vale anche per la TV su un altro dispositivo. */
    public JSONObject setRegia(String rawSlug) {
        String slug = rawSlug == null ? "" : rawSlug.trim();
        if (slug.isEmpty()) {
            throw new IllegalArgumentException("Serve la mappa scelta dalla regia");
        }
        // Se la mappa non esiste il caricatore lancia: niente slug inventati.
        CacciaMap map = maps.load(slug);
        stateBlobs.save(REGIA_GAME_ID, REGIA_BLOB,
                new JSONObject().put("mapSlug", map.slug()).toString());
        return new JSONObject().put("mapSlug", map.slug());
    }

    // ------------------------------------------------------------- persistenza

    private void persist(Round round) {
        JSONArray players = new JSONArray();
        for (Player player : round.players.values()) {
            players.put(new JSONObject()
                    .put("name", player.name)
                    .put("character", player.character)
                    .put("x", player.x)
                    .put("y", player.y)
                    .put("direction", player.direction)
                    .put("points", player.points)
                    .put("treasures", player.treasures)
                    .put("lastSeq", player.lastSeq)
                    .put("lastAt", player.lastAt)
                    .put("joined", player.joined));
        }
        JSONArray treasures = new JSONArray();
        for (Treasure treasure : round.treasures) {
            treasures.put(new JSONObject()
                    .put("id", treasure.id)
                    .put("x", treasure.x)
                    .put("y", treasure.y)
                    .put("value", treasure.value)
                    .put("foundBy", treasure.foundBy == null ? JSONObject.NULL : treasure.foundBy)
                    .put("foundAt", treasure.foundAt));
        }
        stateBlobs.save(round.gameId, BLOB, new JSONObject()
                .put("mapSlug", round.map.slug())
                .put("theme", round.theme)
                .put("durationSeconds", round.durationSeconds)
                .put("assignPoints", round.assignPoints)
                .put("capPoints", round.capPoints)
                .put("phase", round.phase)
                .put("introEndsAt", round.introEndsAt)
                .put("playDeadline", round.playDeadline)
                .put("pausedAt", round.pausedAt)
                .put("lastTickSecond", round.lastTickSecond)
                .put("lastSnapshotAt", round.lastSnapshotAt)
                .put("active", round.active)
                .put("players", players)
                .put("treasures", treasures)
                .toString());
        round.lastPersistAt = System.currentTimeMillis();
    }

    private Round loadRound(long gameId) {
        Round current = rounds.get(gameId);
        if (current != null) return current;
        return stateBlobs.load(gameId, BLOB)
                .map(payload -> restore(gameId, new JSONObject(payload)))
                .map(round -> {
                    rounds.putIfAbsent(gameId, round);
                    Round stored = rounds.get(gameId);
                    synchronized (stored) {
                        if (stored.active && ("INTRO".equals(stored.phase) || "PLAY".equals(stored.phase))) {
                            long now = System.currentTimeMillis();
                            long delay = "INTRO".equals(stored.phase)
                                    ? Math.min(1000, Math.max(0, stored.introEndsAt - now))
                                    : Math.min(1000, Math.max(0, stored.playDeadline - now));
                            schedule(stored, delay);
                        }
                    }
                    return stored;
                })
                .orElse(null);
    }

    private Round restore(long gameId, JSONObject saved) {
        CacciaMap map = maps.load(saved.getString("mapSlug"));
        Round round = new Round(gameId, map, saved.getString("theme"),
                saved.getInt("durationSeconds"), saved.getBoolean("assignPoints"), saved.getInt("capPoints"));
        round.phase = saved.getString("phase");
        round.introEndsAt = saved.optLong("introEndsAt", 0);
        round.playDeadline = saved.optLong("playDeadline", 0);
        round.pausedAt = saved.optLong("pausedAt", 0);
        round.lastTickSecond = saved.optLong("lastTickSecond", 0);
        round.lastSnapshotAt = saved.optLong("lastSnapshotAt", 0);
        round.active = saved.optBoolean("active", true);
        for (Object value : saved.getJSONArray("players")) {
            JSONObject row = (JSONObject) value;
            Player player = new Player(row.getString("name"), row.getDouble("x"), row.getDouble("y"));
            player.character = row.optString("character", "uomo");
            player.direction = row.optString("direction", "giu");
            player.points = row.optInt("points", 0);
            player.treasures = row.optInt("treasures", 0);
            player.lastSeq = row.optLong("lastSeq", -1);
            player.lastAt = row.optLong("lastAt", 0);
            player.joined = row.optBoolean("joined", false);
            round.players.put(player.name.toLowerCase(Locale.ROOT), player);
        }
        for (Object value : saved.getJSONArray("treasures")) {
            JSONObject row = (JSONObject) value;
            Treasure treasure = new Treasure(row.getInt("id"), row.getDouble("x"), row.getDouble("y"), row.getInt("value"));
            if (!row.isNull("foundBy")) {
                treasure.foundBy = row.getString("foundBy");
                treasure.foundAt = row.optLong("foundAt", 0);
            }
            round.treasures.add(treasure);
        }
        return round;
    }

    // ---------------------------------------------------------------- messaggi

    private void publishPublic(Round round, long now) {
        publishPublicRaw(round, publicState(round, now));
        round.lastSnapshotAt = now;
    }

    private void publishPublicEvent(Round round, JSONObject event) {
        publishPublicRaw(round, event);
    }

    private void publishPublicRaw(Round round, JSONObject payload) {
        messaging.convertAndSend(publicTopic(round.gameId), payload.toString());
    }

    private void publishPlayer(Round round, Player player) {
        publishPlayerRaw(round, player, playerState(round, player, System.currentTimeMillis(), false, null));
    }

    private void publishPlayerEvent(Round round, Player player, JSONObject event) {
        publishPlayerRaw(round, player, event);
    }

    private void publishPlayerRaw(Round round, Player player, JSONObject payload) {
        messaging.convertAndSend(playerTopic(round.gameId, player.name), payload.toString());
    }

    private void publishToPlayers(Round round, JSONObject payload) {
        for (Player player : round.players.values()) {
            publishPlayerRaw(round, player, payload);
        }
    }

    private String publicTopic(long gameId) {
        return "/topic/game/" + gameId + "/caccia";
    }

    private String playerTopic(long gameId, String playerName) {
        // Il telefono codifica il nome con encodeURIComponent (spazi -> %20).
        // URLEncoder usa '+' per gli spazi: la sostituzione allinea i due lati.
        return "/topic/game/" + gameId + "/caccia/player/"
                + URLEncoder.encode(playerName, StandardCharsets.UTF_8).replace("+", "%20");
    }

    // ------------------------------------------------------------------ timer

    private void schedule(Round round, long delayMs) {
        cancel(round);
        if (!round.active) return;
        long delay = Math.max(0, delayMs);
        round.task = scheduler.schedule(
                () -> tickAt(round.gameId, System.currentTimeMillis()),
                delay,
                TimeUnit.MILLISECONDS);
    }

    private static void cancel(Round round) {
        if (round.task != null) {
            round.task.cancel(false);
            round.task = null;
        }
    }

    @PreDestroy
    void shutdown() {
        scheduler.shutdownNow();
    }

    // ------------------------------------------------------------------ util

    /** Punto d'ingresso dei test dello stesso package: non esce dal servizio. */
    Round roundForTest(long gameId) {
        return loadRound(gameId);
    }

    private Round requireRound(long gameId) {
        Round round = loadRound(gameId);
        if (round == null) {
            throw new IllegalArgumentException("Nessuna caccia in corso");
        }
        return round;
    }

    private void ensureActive(Round round) {
        if (!round.active) {
            throw new IllegalArgumentException("La caccia è finita");
        }
    }

    private Player player(Round round, String rawPlayer) {
        if (rawPlayer == null || rawPlayer.isBlank()) return null;
        return round.players.get(rawPlayer.trim().toLowerCase(Locale.ROOT));
    }

    private List<String> normalizePlayers(List<String> raw) {
        if (raw == null) {
            throw new IllegalArgumentException("Serve almeno una squadra");
        }
        Set<String> seen = new HashSet<>();
        List<String> players = new ArrayList<>();
        for (String value : raw) {
            String name = value == null ? "" : value.trim();
            if (name.isEmpty()) continue;
            if (name.length() > MAX_NAME) name = name.substring(0, MAX_NAME);
            if (seen.add(name.toLowerCase(Locale.ROOT))) {
                players.add(name);
            }
            if (players.size() >= MAX_PLAYERS) break;
        }
        if (players.isEmpty()) {
            throw new IllegalArgumentException("Serve almeno una squadra");
        }
        return players;
    }

    private String normalizeTheme(String raw) {
        String theme = raw == null ? "" : raw.trim();
        if (theme.isEmpty()) return "editorial-acid";
        if (!THEMES.contains(theme)) {
            throw new IllegalArgumentException("Tema non valido");
        }
        return theme;
    }

    private String normalizeDirection(String raw) {
        String direction = raw == null ? "" : raw.trim().toLowerCase(Locale.ROOT);
        return DIRECTIONS.contains(direction) ? direction : "giu";
    }

    private void prunePath(Player player, long now) {
        long cutoff = now - SPEED_WINDOW_MS;
        player.path.removeIf(sample -> sample[2] < cutoff);
    }

    /** Percorso compreso tra la posizione validata e il candidato. */
    private double distanceInWindow(Player player, double x, double y) {
        double total = 0;
        double lastX = player.x;
        double lastY = player.y;
        for (double[] sample : player.path) {
            total += distance(lastX, lastY, sample[0], sample[1]);
            lastX = sample[0];
            lastY = sample[1];
        }
        return total + distance(lastX, lastY, x, y);
    }

    private Treasure nearestTreasure(Round round, Player player) {
        Treasure nearest = null;
        double best = treasureRadiusM;
        for (Treasure treasure : round.treasures) {
            if (treasure.found()) continue;
            double distance = distance(player.x, player.y, treasure.x, treasure.y);
            if (distance <= best) {
                best = distance;
                nearest = treasure;
            }
        }
        return nearest;
    }

    private static double distance(double ax, double ay, double bx, double by) {
        return Math.hypot(ax - bx, ay - by);
    }

    private static double round(double value) {
        return Math.round(value * 100) / 100.0;
    }

    private JSONObject emptyState(long gameId) {
        return new JSONObject()
                .put("type", TYPE)
                .put("action", "CACCIA_STATE")
                .put("gameId", gameId)
                .put("phase", "FINE")
                .put("active", false)
                .put("players", new JSONArray())
                .put("found", new JSONArray())
                .put("remaining", 0)
                .put("secondsLeft", 0);
    }
}
