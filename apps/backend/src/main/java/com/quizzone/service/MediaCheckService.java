package com.quizzone.service;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.OptionalDouble;
import java.util.HexFormat;
import java.util.Random;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Controllo di ciò che serve alla serata: confronta le voci delle banche JSON
 * con i file realmente presenti nel pacchetto in uso.
 *
 * <p>I criteri ricalcano gli script di verifica del repository
 * ({@code scripts/kit/verifica-contenuti.mjs}, {@code check:musica-audio},
 * {@code check:karaoke}, {@code check:foto-celebrita}, {@code check:caccia-mappa}):
 * ogni voce assente, vuota, illeggibile, di formato errato o con durata anomala
 * viene riportata con un motivo. Il servizio è in sola lettura, non accetta
 * percorsi dall'esterno e non espone mai percorsi assoluti del disco.</p>
 */
@Service
public class MediaCheckService {

    public static final String CAT_MUSICA = "musica";
    public static final String CAT_INDOVINA_CHI = "indovina_chi";
    public static final String CAT_KARAOKE = "karaoke";
    public static final String CAT_CACCIA = "caccia";
    public static final String CAT_LOOP_SUONI = "loop_suoni";
    public static final String CAT_IMMAGINI = "immagini_domande";
    public static final String CAT_BANCHE = "banche_domande";

    /**
     * Soglie minime lette dal modello di gioco:
     * - schedule.ts: 4 round MUSIC, 3 IMAGE_BLUR, 5 QUIZ, 3 TIMELINE, 2 AZZARDO, 2 BOMBA;
     * - MusicRoundService.MANCHES = 5; ImageBlur: 4 manche per round;
     * - Quiz: 4 manche per round; Azzardo: 8 manche per round;
     * - Arena: 20 Vero/Falso per il pool di un round (GameController.prepareArena, count=20);
     * - Tennis: 20 domande TENNIS_BATTLE per la banca piena (tennis-battle.mode.ts);
     * - Ultima spiaggia: 5 occorrenze, ognuna con una categoria e cinque fasce;
     * - Azzardo: 2 domande per categoria e livello 1-3 (8 manche / 4 categorie, levelForDifficulty);
     * - Bomba: 2 round da almeno 5 affermazioni (BombaService.cellsFor(2));
     * - Timeline: 3 round da 4, 6 e 8 eventi (18 in tutto);
     * - KaraokeService.MANCHE_PER_PARTITA = 5; bonus scelte = 5 manche.
     * Le ripetizioni fra serate sono coperte dalla capacità per tema (2 hit + 2 medium + 1 hard).
     */
    static final int MUSIC_ROUNDS = 4;
    static final int MUSIC_MANCHES = 5;
    private static final List<String> MUSIC_ERA_THEMES = List.of("Anni '70-'80", "Anni '90-2000", "Anni 2010-oggi");
    private static final Set<String> MUSIC_MUSICAL_THEMES = Set.of(
            "Italiano", "Rock", "Dance & disco", "Pop", "Latino & tormentoni", "Rap & trap");
    static final int IMAGE_BLUR_ROUNDS = 3;
    static final int IMAGE_BLUR_MANCHES = 4;
    static final int KARAOKE_MANCHES = 5;
    static final int QUIZ_ROUNDS = 5;
    static final int QUIZ_MANCHES = 4;
    static final int TIMELINE_MIN_EVENTS = 18;
    static final int AZZARDO_MANCHES = 8;
    static final int AZZARDO_LEVELS = 3;
    static final int BOMBA_ROUNDS = 2;
    static final int TRUE_FALSE_MIN_QUESTIONS = 20;
    static final int TENNIS_MIN_QUESTIONS = 20;
    static final int ULTIMA_SPIAGGIA_ROUNDS = 5;
    static final int BOMBA_MIN_STATEMENTS = BOMBA_ROUNDS * BombaService.cellsFor(2);

    private static final List<String> AZZARDO_CATEGORIES =
            List.of("CELEBRITÀ", "CANZONI", "PAESI", "STORIA");
    private static final List<String> ULTIMA_SPIAGGIA_BANDS =
            List.of("facile", "medio-facile", "media", "medio-difficile", "difficile");
    /** Stessa forma delle domande CANZONI di Azzardo: «In che anno è uscita X di Y?». */
    private static final Pattern AZZARDO_SONG = Pattern.compile(
            "uscit[oa] (.+?) di (.+?)\\?\\s*$", Pattern.CASE_INSENSITIVE);

    private static final List<String> REQUIRED_BANKS = List.of(
            "questions-it.json", "azzardo-it.json", "bomba-it.json", "timeline-it.json",
            "bonus-scelte.json", "celebrita-ambiti.json", "celebrita-indizi.json", "media-it.json",
            "music-themes.json", "karaoke-bank.json", "lyrics-bonus-it.json");

    private static final List<String> LOOPS = List.of(
            "atto-1", "atto-2", "atto-3", "atto-4", "atto-5", "biglie", "classifica",
            "gioco-arena", "gioco-azzardo", "gioco-biglie", "gioco-bomba", "gioco-caccia",
            "gioco-casino-finale", "gioco-casino", "gioco-cavallo", "gioco-sette-e-mezzo",
            "gioco-speed-rush", "gioco-tennis", "gioco-timeline", "gioco-ultima-spiaggia", "lobby");

    private static final List<String> SOUNDS = List.of(
            "attesa/clock", "attesa/heartbeat",
            "bonus/bonusEntrance-1", "bonus/bonusEntrance-2", "bonus/bonusEntrance-3",
            "bonus/bonusEntrance-4", "bonus/bonusEntrance-5",
            "caccia/caccia-caldo", "caccia/caccia-conferma", "caccia/caccia-fine", "caccia/caccia-muro",
            "caccia/caccia-passo-1", "caccia/caccia-passo-2", "caccia/caccia-scelta",
            "caccia/caccia-tesoro-100", "caccia/caccia-tesoro-200", "caccia/caccia-tesoro-50",
            "caccia/caccia-ultimi10", "caccia/caccia-via", "caccia/caccia-x",
            "casino/rouletteLanding", "casino/rouletteTicks",
            "gioco/bell", "gioco/bombSiren", "gioco/coins", "gioco/correct", "gioco/elimination",
            "gioco/explosion", "gioco/fuse", "gioco/gong", "gioco/marbleHit", "gioco/marbleSurfaceHard",
            "gioco/marbleSurfaceSoft", "gioco/marbleWall", "gioco/musicaScratchIn", "gioco/musicaScratchOut",
            "gioco/racket", "gioco/reveal", "gioco/timeUp", "gioco/uuuh", "gioco/wrong",
            "interface/confirm", "interface/countdownBong", "interface/countdownTick", "interface/error",
            "interface/join", "interface/rankReveal-1", "interface/rankReveal-2", "interface/slotSpin",
            "interface/slotStop", "interface/slotWin", "interface/tick", "interface/whoosh",
            "sala/applause", "sala/drumroll", "sala/podium", "sala/podiumReveal-1",
            "sala/podiumReveal-2", "sala/podiumReveal-3");

    private static final Set<String> AUDIO_EXT = Set.of(".m4a", ".mp3", ".ogg", ".wav");
    private static final Set<String> IMAGE_EXT = Set.of(".jpg", ".jpeg", ".png", ".webp");

    public record Item(String id, String category, String game, String title, String file, String status, String reason) {
    }

    public record CategorySummary(String id, String label, int total, int present, int missing, String light) {
    }

    public record Command(String id, String command) {
    }

    public record CategoryAnomaly(String id, String category, String game, String title, String file, String detail) {
    }

    public record Simulation(int evenings, int rounds, int emptyRounds, int repeats,
            List<String> issues, Map<String, Integer> minimums) {
    }

    public record HttpReport(int checked, int failed, String baseUrl, List<String> failures) {
    }

    public record PlaybackCheck(String status, int checked, int failed, boolean autoplayBlocked,
            List<String> failures, String message) {
    }

    public record UrlCheck(boolean ok, int status, String detail) {
    }

    @FunctionalInterface
    public interface UrlProbe {
        UrlCheck check(String logicalUrl);

        default String baseUrl() {
            return "";
        }
    }

    @FunctionalInterface
    public interface PlaybackProbe {
        PlaybackCheck check(Path root, boolean deep, List<String> urls, List<String> audioUrls);
    }

    public record Result(
            String status,
            long checkedAt,
            boolean deep,
            int total,
            int present,
            int missingCount,
            String light,
            boolean ready,
            List<CategorySummary> categories,
            List<String> verdictIssues,
            List<Item> missing,
            List<String> orphans,
            List<Command> commands,
            Map<String, Integer> metrics,
            String version,
            String checkedAtIso,
            String fingerprint,
            Map<String, String> fingerprints,
            List<CategoryAnomaly> categoryAnomalies,
            Simulation simulation,
            HttpReport http,
            PlaybackCheck playback,
            String summary,
            boolean stale,
            String staleReason,
            String progress,
            int progressPercent) {

        public static Result running() {
            return running("controllo in corso", 0);
        }

        public static Result running(String progress, int progressPercent) {
            return base("RUNNING", System.currentTimeMillis(), false, 0, 0, 0, "giallo", false,
                    List.of(), List.of("Controllo in corso"), List.of(), List.of(), List.of(), Map.of(),
                    progress, progressPercent);
        }

        public static Result empty() {
            return base("IDLE", 0L, false, 0, 0, 0, "giallo", false,
                    List.of(), List.of("Controllo non ancora eseguito"), List.of(), List.of(), List.of(), Map.of(),
                    "in attesa", 0);
        }

        public static Result error(long checkedAt, boolean deep, String message) {
            return base("ERROR", checkedAt, deep, 0, 0, 0, "rosso", false,
                    List.of(), List.of(message), List.of(), List.of(), List.of(), Map.of(),
                    "errore", 100);
        }

        static Result base(String status, long checkedAt, boolean deep, int total, int present,
                int missingCount, String light, boolean ready, List<CategorySummary> categories,
                List<String> verdictIssues, List<Item> missing, List<String> orphans,
                List<Command> commands, Map<String, Integer> metrics, String progress, int progressPercent) {
            return new Result(status, checkedAt, deep, total, present, missingCount, light, ready,
                    categories, verdictIssues, missing, orphans, commands, metrics,
                    "", checkedAt > 0 ? Instant.ofEpochMilli(checkedAt).toString() : "", "", Map.of(),
                    List.of(), new Simulation(0, 0, 0, 0, List.of(), Map.of()),
                    new HttpReport(0, 0, "", List.of()),
                    new PlaybackCheck("NON_ESEGUITO", 0, 0, false, List.of(), "Prova non eseguita"),
                    "", false, null, progress, progressPercent);
        }
    }

    private static final long CACHE_TTL_MS = 5_000L;
    private static final int SIMULATION_EVENINGS = 20;
    private static final int HTTP_FAILURES_MAX = 50;

    private final Path root;
    private final Path questionsDir;
    private final Path staticDir;
    private final List<Path> frontendRoots;
    private final boolean sourceQuestions;
    private final boolean sourceStatic;
    private final boolean sourceFrontend;
    private final boolean defaultDeep;
    private final UrlProbe urlProbe;
    private final PlaybackProbe playbackProbe;
    private final String version;
    private volatile Result lastResult;
    private volatile boolean running;
    private volatile String progressText = "in attesa";
    private volatile int progressPercent;

    @Autowired
    public MediaCheckService(@Value("${game.media-check.root:}") String configuredRoot,
            @Value("${spring.web.resources.static-locations:}") String staticLocations,
            @Value("${game.media-base-url:}") String mediaBaseUrl,
            @Value("${server.port:8080}") int serverPort,
            @Value("${server.address:127.0.0.1}") String serverAddress) {
        this(resolveRoot(configuredRoot), false, parseStaticLocations(staticLocations),
                httpProbe(mediaBaseUrl, serverPort, serverAddress),
                new NodePlaybackProbe(mediaBaseUrl, serverPort, serverAddress));
    }

    MediaCheckService(Path root, boolean defaultDeep) {
        this(root, defaultDeep, List.of());
    }

    MediaCheckService(Path root, boolean defaultDeep, List<Path> extraFrontendRoots) {
        this(root, defaultDeep, extraFrontendRoots,
                url -> new UrlCheck(true, 200, "probe disattivata"),
                (path, deep, urls, audioUrls) -> new PlaybackCheck("NON_ESEGUITO", 0, 0, false,
                        List.of(), "Prova Playwright non eseguita in questo contesto"));
    }

    MediaCheckService(Path root, boolean defaultDeep, List<Path> extraFrontendRoots,
            UrlProbe urlProbe, PlaybackProbe playbackProbe) {
        this.root = root.toAbsolutePath().normalize();
        this.questionsDir = this.root.resolve("apps/backend/src/main/resources/questions");
        this.staticDir = this.root.resolve("apps/backend/src/main/resources/static");
        this.sourceQuestions = Files.isDirectory(this.questionsDir);
        this.sourceStatic = Files.isDirectory(this.staticDir);
        List<Path> roots = new ArrayList<>();
        Path publicDir = this.root.resolve("apps/frontend/public").normalize();
        if (Files.isDirectory(publicDir)) roots.add(publicDir);
        for (Path extra : extraFrontendRoots) {
            if (extra != null && Files.isDirectory(extra)) roots.add(extra.toAbsolutePath().normalize());
        }
        this.sourceFrontend = !roots.isEmpty();
        if (roots.isEmpty()) roots.add(publicDir);
        this.frontendRoots = List.copyOf(roots);
        this.defaultDeep = defaultDeep;
        this.urlProbe = urlProbe;
        this.playbackProbe = playbackProbe;
        this.version = readVersion(this.root);
    }

    static List<String> requiredBanks() {
        return REQUIRED_BANKS;
    }

    static List<String> expectedLoops() {
        return LOOPS.stream().map(name -> "assets/audio/loop/" + name + ".m4a").toList();
    }

    static List<String> expectedSounds() {
        return SOUNDS.stream().map(name -> "assets/audio/" + name + ".m4a").toList();
    }

    /** Esegue il controllo in modo sincrono (usato dai test e dal job asincrono). */
    public Result runNow(boolean deep) {
        markProgress("avvio controllo", 1);
        Result result = compute(deep || defaultDeep);
        lastResult = result;
        return result;
    }

    /**
     * Avvia il controllo in background e restituisce subito lo stato. Se un
     * controllo è già in corso non ne avvia un altro; senza {@code refresh}
     * riusa l'ultimo risultato dello stesso tipo per qualche secondo, ma solo
     * se le impronte dei JSON non sono cambiate.
     */
    public synchronized Result check(boolean deep, boolean refresh) {
        if (running) {
            return Result.running(progressText, progressPercent);
        }
        Result last = lastResult;
        if (!refresh && last != null && last.deep() == deep && "DONE".equals(last.status())
                && !last.stale() && System.currentTimeMillis() - last.checkedAt() < CACHE_TTL_MS
                && fingerprintNow().equals(last.fingerprint())) {
            return last;
        }
        running = true;
        progressText = "avvio controllo";
        progressPercent = 0;
        CompletableFuture.runAsync(() -> {
            try {
                lastResult = compute(deep);
            } catch (RuntimeException error) {
                lastResult = Result.error(System.currentTimeMillis(), deep,
                        "Controllo non riuscito: " + error.getMessage());
            } finally {
                running = false;
            }
        });
        return Result.running(progressText, progressPercent);
    }

    public Result snapshot() {
        if (running) return Result.running(progressText, progressPercent);
        Result last = lastResult == null ? Result.empty() : lastResult;
        if (!"DONE".equals(last.status()) || last.stale()) return last;
        String current = fingerprintNow();
        if (current.equals(last.fingerprint())) return last;
        return invalidate(last);
    }

    private Result invalidate(Result last) {
        String reason = "File modificati dopo il controllo: ripetere CONTROLLA ORA";
        List<String> issues = new ArrayList<>(last.verdictIssues());
        if (!issues.contains(reason)) issues.add(reason);
        String summary = summaryLine(last.metrics(), last.categoryAnomalies().size(), false, true);
        return new Result(last.status(), last.checkedAt(), last.deep(), last.total(), last.present(),
                last.missingCount(), "rosso", false, last.categories(), List.copyOf(issues),
                last.missing(), last.orphans(), last.commands(), last.metrics(), last.version(),
                last.checkedAtIso(), last.fingerprint(), last.fingerprints(), last.categoryAnomalies(),
                last.simulation(), last.http(), last.playback(), summary, true, reason,
                "da ricontrollare", 100);
    }

    private void markProgress(String text, int percent) {
        progressText = text;
        progressPercent = Math.max(0, Math.min(100, percent));
    }

    public Path root() {
        return root;
    }

    private Result compute(boolean deep) {
        markProgress("banche e file", 8);
        List<Item> items = new ArrayList<>();
        Map<String, JSONObject> parsed = new LinkedHashMap<>();
        Set<String> referencedMedia = new HashSet<>();

        checkBanks(items, parsed);
        checkQuestionsImages(items, parsed, referencedMedia);
        checkMusic(items, parsed, referencedMedia, deep);
        checkAzzardoCovers(items, parsed, referencedMedia);
        PeopleCounts people = checkPeople(items, parsed, referencedMedia);
        int playableKaraoke = checkKaraoke(items, parsed, referencedMedia, deep);
        Map<String, Boolean> extraVerdict = new LinkedHashMap<>();
        checkCaccia(items, referencedMedia, extraVerdict);
        checkAudioAssets(items, deep);
        List<String> orphans = findOrphans(referencedMedia);

        markProgress("coerenza categorie", 30);
        List<CategoryAnomaly> anomalies = findCategoryAnomalies(parsed);

        markProgress("simulazione serate", 42);
        Simulation simulation = simulateEvenings(parsed, people, playableKaraoke, items);

        markProgress("verifica HTTP", 55);
        HttpReport http = probeHttp(items);

        markProgress("prova di riproduzione", 72);
        List<String> playbackUrls = collectPlaybackUrls(items, deep, parsed);
        List<String> audioUrls = collectAudioUrls(items);
        PlaybackCheck playback = playbackProbe.check(root, deep, playbackUrls, audioUrls);
        if (playback == null) {
            playback = new PlaybackCheck("NON_ESEGUITO", 0, 0, false, List.of(),
                    "Prova Playwright non eseguita in questo contesto");
        }

        markProgress("verdetto", 90);
        List<Item> missing = items.stream().filter(item -> !"present".equals(item.status())).toList();
        Map<String, int[]> counts = new LinkedHashMap<>();
        for (Item item : items) {
            int[] row = counts.computeIfAbsent(item.category(), key -> new int[2]);
            row[0]++;
            if ("present".equals(item.status())) row[1]++;
        }

        List<String> verdictIssues = new ArrayList<>();
        verdictIssues.addAll(verdictIssues(parsed, missing, extraVerdict, people, playableKaraoke));
        if (!anomalies.isEmpty()) {
            verdictIssues.add("coerenza categorie: " + anomalies.size()
                    + (anomalies.size() == 1 ? " anomalia" : " anomalie") + " (vedi elenco)");
        }
        verdictIssues.addAll(simulation.issues());
        if ("FALLITO".equals(playback.status())) {
            verdictIssues.add("riproduzione: " + playback.failed() + " file non decodificati in browser headless");
        }

        List<CategorySummary> categories = List.of(
                summarize(CAT_MUSICA, "Musica", counts, missing),
                summarize(CAT_INDOVINA_CHI, "Indovina chi", counts, missing),
                summarize(CAT_KARAOKE, "Karaoke", counts, missing),
                summarize(CAT_CACCIA, "Caccia", counts, missing),
                summarize(CAT_LOOP_SUONI, "Loop e suoni", counts, missing),
                summarize(CAT_IMMAGINI, "Immagini delle domande", counts, missing),
                summarize(CAT_BANCHE, "Banche domande", counts, missing));

        int total = items.size();
        int present = total - missing.size();
        boolean ready = missing.isEmpty() && verdictIssues.isEmpty();
        String light = !missing.isEmpty() ? "rosso" : ready ? "verde" : "giallo";
        List<Command> commands = commandsFor(missing);
        Map<String, Integer> metrics = new LinkedHashMap<>();
        metrics.put("braniMusica", countPresent(items, CAT_MUSICA, ":audio"));
        metrics.put("braniTotali", countTotal(items, CAT_MUSICA, ":audio"));
        metrics.put("volti", people.withPhoto());
        metrics.put("voltiTotali", countTotal(items, CAT_INDOVINA_CHI, "person:"));
        metrics.put("indizi", people.withClues());
        metrics.put("testiKaraoke", countPresent(items, CAT_KARAOKE, "lyrics:"));
        metrics.put("canzoniKaraoke", playableKaraoke);
        metrics.put("chunkMappa", countPresent(items, CAT_CACCIA, ":chunk:"));
        metrics.put("personaggiMappa", countPresent(items, CAT_CACCIA, ":personaggio:"));
        metrics.put("loop", countPresent(items, CAT_LOOP_SUONI, "loop:"));
        metrics.put("suoni", countPresent(items, CAT_LOOP_SUONI, "suono:"));
        metrics.put("audioPresenti", countPresent(items, CAT_LOOP_SUONI, ""));
        metrics.put("audioTotali", countTotal(items, CAT_LOOP_SUONI, ""));
        metrics.put("anomalieCategoria", anomalies.size());
        metrics.put("serateSimulate", simulation.evenings());
        metrics.put("roundVuoti", simulation.emptyRounds());
        metrics.put("ripetizioni", simulation.repeats());
        metrics.put("httpVerificati", http.checked());
        metrics.put("httpFalliti", http.failed());
        metrics.put("riproduzioneVerificati", playback.checked());
        metrics.put("riproduzioneFalliti", playback.failed());
        metrics.put("autoplayBloccato", playback.autoplayBlocked() ? 1 : 0);

        long checkedAt = System.currentTimeMillis();
        Map<String, String> fingerprints = fingerprintFiles();
        String fingerprint = aggregateFingerprint(fingerprints);
        String summary = summaryLine(metrics, anomalies.size(), ready, false);
        markProgress("completato", 100);
        return new Result("DONE", checkedAt, deep, total, present, missing.size(),
                light, ready, categories, List.copyOf(verdictIssues), List.copyOf(missing),
                List.copyOf(orphans), List.copyOf(commands), Map.copyOf(metrics),
                version, Instant.ofEpochMilli(checkedAt).toString(), fingerprint,
                Map.copyOf(fingerprints), List.copyOf(anomalies), simulation, http, playback,
                summary, false, null, "completato", 100);
    }

    // ------------------------------------------------------------------ banche

    private void checkBanks(List<Item> items, Map<String, JSONObject> parsed) {
        for (String name : REQUIRED_BANKS) {
            String logical = "questions/" + name;
            String id = "bank:" + name;
            MediaFile file = questionFile(name);
            if (!file.exists()) {
                items.add(new Item(id, CAT_BANCHE, "SISTEMA", name, logical, "missing", "assente"));
                continue;
            }
            if (file.size() == 0) {
                items.add(new Item(id, CAT_BANCHE, "SISTEMA", name, logical, "missing", "vuoto"));
                continue;
            }
            try {
                String text = file.readString().trim();
                JSONObject json;
                if (text.startsWith("[")) {
                    json = new JSONObject().put("items", new JSONArray(text));
                } else {
                    json = new JSONObject(text);
                }
                parsed.put(name, json);
                items.add(new Item(id, CAT_BANCHE, "SISTEMA", name, logical, "present", null));
            } catch (IOException | JSONException error) {
                items.add(new Item(id, CAT_BANCHE, "SISTEMA", name, logical, "missing", "illeggibile"));
            }
        }
    }

    private void checkQuestionsImages(List<Item> items, Map<String, JSONObject> parsed, Set<String> referenced) {
        for (String name : List.of("questions-it.json", "azzardo-it.json", "bomba-it.json", "timeline-it.json")) {
            JSONObject bank = parsed.get(name);
            if (bank == null) continue;
            String game = switch (name) {
                case "azzardo-it.json" -> "AZZARDO";
                case "bomba-it.json" -> "BOMBA";
                case "timeline-it.json" -> "TIMELINE";
                default -> "QUIZ";
            };
            List<String> paths = new ArrayList<>();
            collectMediaPaths(bank, paths);
            int index = 0;
            for (String raw : paths) {
                String logical = safeLogical(raw);
                String id = "immagine:" + name + ":" + (index++);
                if (!logical.startsWith("/media/")) {
                    items.add(new Item(id, CAT_IMMAGINI, game, name, logical, "missing", "formato_errato"));
                    continue;
                }
                MediaFile file = resolveMedia(logical);
                if (file == null) {
                    items.add(new Item(id, CAT_IMMAGINI, game, name, safeLogical(logical), "missing", "formato_errato"));
                    continue;
                }
                referenced.add(logical);
                items.add(checkFile(id, CAT_IMMAGINI, game, name, logical, file, IMAGE_EXT, false));
            }
        }
    }

    private void collectMediaPaths(Object node, List<String> out) {
        if (node instanceof JSONObject object) {
            for (String key : object.keySet()) {
                Object value = object.opt(key);
                if (value instanceof String text && isImageKey(key) && !text.isBlank() && !text.startsWith("http")) {
                    out.add(text.trim());
                } else {
                    collectMediaPaths(value, out);
                }
            }
        } else if (node instanceof JSONArray array) {
            for (int i = 0; i < array.length(); i++) collectMediaPaths(array.opt(i), out);
        }
    }

    private boolean isImageKey(String key) {
        return Set.of("image", "imageUrl", "imageFile", "photo", "photoFile").contains(key);
    }

    // ------------------------------------------------------------------ musica

    private static void addMusicBand(int[] row, String difficulty) {
        switch (difficulty) {
            case "hit" -> row[0]++;
            case "medium" -> row[1]++;
            case "hard" -> row[2]++;
            default -> { }
        }
    }

    private void checkMusic(List<Item> items, Map<String, JSONObject> parsed, Set<String> referenced, boolean deep) {
        JSONObject bank = parsed.get("music-themes.json");
        if (bank == null) return;
        JSONArray tracks = bank.optJSONArray("tracks");
        if (tracks == null) return;
        for (int i = 0; i < tracks.length(); i++) {
            JSONObject track = tracks.optJSONObject(i);
            if (track == null) continue;
            String title = (track.optString("artist", "") + " — " + track.optString("title", "")).trim();
            String theme = track.optString("theme", "");
            String audio = track.optString("file", "").trim();
            String display = safeLogical(audio);
            String audioId = "music:" + i + ":audio";
            if (!display.startsWith("/media/music/")) {
                items.add(new Item(audioId, CAT_MUSICA, "MUSICA", title, display, "missing", "formato_errato"));
            } else {
                MediaFile file = resolveMedia(display);
                if (file != null) referenced.add(display);
                items.add(file == null
                        ? new Item(audioId, CAT_MUSICA, "MUSICA", title, "/media/[non-valido]", "missing", "formato_errato")
                        : checkFile(audioId, CAT_MUSICA, "MUSICA", title + " [" + theme + "]", display, file, AUDIO_EXT, deep));
            }
            String cover = track.optString("albumCover", "").trim();
            String coverId = "music:" + i + ":cover";
            if (cover.isEmpty()) {
                items.add(new Item(coverId, CAT_MUSICA, "MUSICA", title + " [copertina]",
                        "/media/covers/[assente]", "missing", "assente"));
            } else {
                String coverDisplay = safeLogical(cover);
                if (!coverDisplay.startsWith("/media/")) {
                    items.add(new Item(coverId, CAT_MUSICA, "MUSICA", title + " [copertina]",
                            "/media/[non-valido]", "missing", "formato_errato"));
                } else {
                    MediaFile file = resolveMedia(coverDisplay);
                    if (file != null) referenced.add(coverDisplay);
                    items.add(file == null
                            ? new Item(coverId, CAT_MUSICA, "MUSICA", title + " [copertina]",
                            "/media/[non-valido]", "missing", "formato_errato")
                            : checkFile(coverId, CAT_MUSICA, "MUSICA", title + " [copertina]", coverDisplay,
                            file, IMAGE_EXT, false));
                }
            }
        }
    }

    /**
     * Copertine delle manche CANZONI di Azzardo: il brano arriva dalla banca
     * temi (stessa regola di LocalMediaBankService.findTrack), quindi qui si
     * controlla che il file della copertina dichiarato esista davvero.
     */
    private void checkAzzardoCovers(List<Item> items, Map<String, JSONObject> parsed, Set<String> referenced) {
        JSONObject bank = parsed.get("azzardo-it.json");
        JSONObject music = parsed.get("music-themes.json");
        if (bank == null || music == null) return;
        JSONArray rows = bank.optJSONArray("items");
        JSONArray tracks = music.optJSONArray("tracks");
        if (rows == null || tracks == null) return;
        for (int index = 0; index < rows.length(); index++) {
            JSONObject row = rows.optJSONObject(index);
            if (row == null) continue;
            if (!"CANZONI".equalsIgnoreCase(row.optString("category", "").trim())) continue;
            String question = row.optString("question", "").trim();
            if (question.isBlank()) continue;
            Matcher matcher = AZZARDO_SONG.matcher(question);
            if (!matcher.find()) continue;
            String title = matcher.group(1).trim();
            String artist = matcher.group(2).trim();
            JSONObject match = findThemeTrack(tracks, title, artist);
            if (match == null) continue;
            String id = "azzardo:" + index + ":cover";
            String label = (match.optString("artist", "") + " — " + match.optString("title", "")).trim()
                    + " [copertina]";
            String cover = coverForThemeTrack(parsed, match).trim();
            if (cover.isEmpty()) {
                items.add(new Item(id, CAT_MUSICA, "AZZARDO", label,
                        "/media/covers/[assente]", "missing", "assente"));
                continue;
            }
            String display = safeLogical(cover);
            if (!display.startsWith("/media/")) {
                items.add(new Item(id, CAT_MUSICA, "AZZARDO", label,
                        "/media/[non-valido]", "missing", "formato_errato"));
                continue;
            }
            MediaFile file = resolveMedia(display);
            if (file != null) referenced.add(display);
            items.add(file == null
                    ? new Item(id, CAT_MUSICA, "AZZARDO", label,
                            "/media/[non-valido]", "missing", "formato_errato")
                    : checkFile(id, CAT_MUSICA, "AZZARDO", label, display, file, IMAGE_EXT, false));
        }
    }

    private JSONObject findThemeTrack(JSONArray tracks, String title, String artist) {
        String cleanTitle = normalize(title);
        String cleanArtist = normalize(artist);
        if (cleanTitle.isBlank()) return null;
        JSONObject prefixMatch = null;
        for (int i = 0; i < tracks.length(); i++) {
            JSONObject track = tracks.optJSONObject(i);
            if (track == null) continue;
            String trackTitle = normalize(track.optString("title", ""));
            String trackArtist = normalize(track.optString("artist", ""));
            if (trackTitle.equals(cleanTitle) && trackArtist.equals(cleanArtist)) {
                return track;
            }
            if (prefixMatch != null) continue;
            boolean sameTitle = trackTitle.equals(cleanTitle)
                    || trackTitle.startsWith(cleanTitle + " ")
                    || cleanTitle.startsWith(trackTitle + " ");
            boolean sameArtist = cleanArtist.isBlank()
                    || trackArtist.contains(cleanArtist)
                    || cleanArtist.contains(trackArtist);
            if (sameTitle && sameArtist) prefixMatch = track;
        }
        return prefixMatch;
    }

    private String coverForThemeTrack(Map<String, JSONObject> parsed, JSONObject track) {
        String file = track.optString("file", "").trim();
        JSONObject media = parsed.get("media-it.json");
        JSONArray music = media == null ? null : media.optJSONArray("music");
        for (int i = 0; music != null && i < music.length(); i++) {
            JSONObject item = music.optJSONObject(i);
            if (item == null || !file.equals(item.optString("file", "").trim())) continue;
            String cover = item.optString("albumCover", "").trim();
            if (!cover.isEmpty()) return cover;
        }
        return track.optString("albumCover", "").trim();
    }

    // ------------------------------------------------------------------ volti

    private record PeopleCounts(int withPhoto, int withClues) {
    }

    private PeopleCounts checkPeople(List<Item> items, Map<String, JSONObject> parsed, Set<String> referenced) {
        JSONObject media = parsed.get("media-it.json");
        Map<String, String> filesByName = new HashMap<>();
        Set<String> namesWithPhoto = new HashSet<>();
        if (media != null) {
            JSONArray people = media.optJSONArray("people");
            for (int i = 0; people != null && i < people.length(); i++) {
                JSONObject person = people.optJSONObject(i);
                if (person == null) continue;
                String name = person.optString("name", "").trim();
                String raw = person.optString("file", "").trim();
                String display = safeLogical(raw);
                filesByName.put(normalize(name), display);
                String id = "person:" + i;
                if (!display.startsWith("/media/people/")) {
                    items.add(new Item(id, CAT_INDOVINA_CHI, "IMAGE_BLUR", name,
                            display.startsWith("/media/") ? "/media/[non-valido]" : display,
                            "missing", "formato_errato"));
                } else {
                    MediaFile file = resolveMedia(display);
                    if (file != null) referenced.add(display);
                    Item result = file == null
                            ? new Item(id, CAT_INDOVINA_CHI, "IMAGE_BLUR", name,
                            "/media/[non-valido]", "missing", "formato_errato")
                            : checkFile(id, CAT_INDOVINA_CHI, "IMAGE_BLUR", name, display, file, IMAGE_EXT, false);
                    items.add(result);
                    if ("present".equals(result.status())) namesWithPhoto.add(normalize(name));
                }
            }
        }
        JSONObject ambiti = parsed.get("celebrita-ambiti.json");
        JSONArray persone = ambiti == null ? null : ambiti.optJSONArray("persone");
        for (int i = 0; persone != null && i < persone.length(); i++) {
            JSONObject persona = persone.optJSONObject(i);
            if (persona == null) continue;
            String name = persona.optString("nome", "").trim();
            if (name.isBlank()) continue;
            if (!filesByName.containsKey(normalize(name))) {
                String slug = slugify(name);
                items.add(new Item("ambito:" + i, CAT_INDOVINA_CHI, "IMAGE_BLUR", name,
                        "/media/people/" + slug + ".jpg", "missing", "assente"));
            }
        }
        JSONObject indizi = parsed.get("celebrita-indizi.json");
        JSONArray clues = indizi == null ? null : indizi.optJSONArray("persone");
        int withClues = 0;
        Set<String> clueNamesWithIssues = new HashSet<>();
        Map<String, Integer> clueCounts = new HashMap<>();
        for (int i = 0; clues != null && i < clues.length(); i++) {
            JSONObject persona = clues.optJSONObject(i);
            if (persona == null) continue;
            String name = persona.optString("nome", "").trim();
            JSONArray list = persona.optJSONArray("indizi");
            int valid = 0;
            if (list != null) {
                for (int c = 0; c < list.length(); c++) {
                    JSONObject clue = list.optJSONObject(c);
                    if (clue != null && !clue.optString("testo", "").isBlank()) valid++;
                }
            }
            clueCounts.put(normalize(name), valid);
            if (valid >= 4) {
                withClues++;
            } else {
                clueNamesWithIssues.add(normalize(name));
                items.add(new Item("indizi:" + i, CAT_INDOVINA_CHI, "IMAGE_BLUR", name,
                        "questions/celebrita-indizi.json", "missing", "assente"));
            }
        }
        // Ogni volto della banca ambiti deve avere una voce indizi con almeno 4 indizi.
        for (int i = 0; persone != null && i < persone.length(); i++) {
            JSONObject persona = persone.optJSONObject(i);
            if (persona == null) continue;
            String name = persona.optString("nome", "").trim();
            if (name.isBlank()) continue;
            String key = normalize(name);
            if (clueCounts.getOrDefault(key, 0) < 4 && !clueNamesWithIssues.contains(key)) {
                items.add(new Item("ambito:indizi:" + i, CAT_INDOVINA_CHI, "IMAGE_BLUR", name,
                        "questions/celebrita-indizi.json", "missing", "assente"));
            }
        }
        return new PeopleCounts(namesWithPhoto.size(), withClues);
    }

    // ----------------------------------------------------------------- karaoke

    private int checkKaraoke(List<Item> items, Map<String, JSONObject> parsed, Set<String> referenced, boolean deep) {
        Set<String> lyricTitles = new HashSet<>();
        Map<String, Boolean> lyricAudio = new HashMap<>();
        JSONObject lyrics = parsed.get("lyrics-bonus-it.json");
        JSONArray manche = lyrics == null ? null : lyrics.optJSONArray("manche");
        for (int i = 0; manche != null && i < manche.length(); i++) {
            JSONObject row = manche.optJSONObject(i);
            if (row == null) continue;
            String title = row.optString("titolo", "").trim();
            String titleKey = title.toLowerCase(Locale.ROOT);
            String raw = row.optString("file", "").trim();
            String display = safeLogical(raw);
            String id = "lyrics:" + i + ":audio";
            JSONArray righe = row.optJSONArray("righe");
            boolean hasText = false;
            if (righe == null || righe.length() < 3) {
                items.add(new Item("lyrics:" + i + ":righe", CAT_KARAOKE, "KARAOKE", title,
                        "questions/lyrics-bonus-it.json", "missing", "vuoto"));
            } else if (!titleKey.isBlank()) {
                lyricTitles.add(titleKey);
                hasText = true;
            }
            Item audioItem;
            if (!display.startsWith("/media/")) {
                audioItem = new Item(id, CAT_KARAOKE, "KARAOKE", title, "/media/[non-valido]",
                        "missing", "formato_errato");
            } else {
                MediaFile file = resolveMedia(display);
                if (file != null) referenced.add(display);
                audioItem = file == null
                        ? new Item(id, CAT_KARAOKE, "KARAOKE", title, "/media/[non-valido]", "missing", "formato_errato")
                        : checkFile(id, CAT_KARAOKE, "KARAOKE", title, display, file, AUDIO_EXT, deep);
            }
            items.add(audioItem);
            if (hasText && "present".equals(audioItem.status())) lyricAudio.put(titleKey, true);
        }
        JSONObject bank = parsed.get("karaoke-bank.json");
        JSONArray songs = bank == null ? null : bank.optJSONArray("canzoni");
        int playable = 0;
        Set<String> counted = new HashSet<>();
        for (int i = 0; songs != null && i < songs.length(); i++) {
            JSONObject song = songs.optJSONObject(i);
            if (song == null) continue;
            String songTitle = song.optString("titolo", "").trim();
            String titleKey = songTitle.toLowerCase(Locale.ROOT);
            String title = (songTitle + " — " + song.optString("artista", "")).trim();
            boolean hasText = !titleKey.isBlank() && lyricTitles.contains(titleKey);
            if (!hasText) {
                items.add(new Item("karaoke:" + i + ":testo", CAT_KARAOKE, "KARAOKE", title,
                        "questions/lyrics-bonus-it.json", "missing", "assente"));
            }
            String raw = song.optString("file", "").trim();
            String display = safeLogical(raw);
            String id = "karaoke:" + i + ":clip";
            Item clipItem;
            if (!display.startsWith("/media/")) {
                clipItem = new Item(id, CAT_KARAOKE, "KARAOKE", title, "/media/[non-valido]",
                        "missing", "formato_errato");
            } else {
                MediaFile file = resolveMedia(display);
                if (file != null) referenced.add(display);
                clipItem = file == null
                        ? new Item(id, CAT_KARAOKE, "KARAOKE", title, "/media/[non-valido]", "missing", "formato_errato")
                        : checkFile(id, CAT_KARAOKE, "KARAOKE", title, display, file, AUDIO_EXT, deep);
            }
            items.add(clipItem);
            boolean syncVerified = song.optBoolean("syncVerified", false);
            if (hasText && syncVerified && Boolean.TRUE.equals(lyricAudio.get(titleKey))
                    && "present".equals(clipItem.status()) && counted.add(titleKey)) {
                playable++;
            }
            // Copertina del brano karaoke dalla stessa banca media locale.
            JSONObject music = parsed.get("music-themes.json");
            JSONArray tracks = music == null ? null : music.optJSONArray("tracks");
            JSONObject match = tracks == null ? null
                    : findThemeTrack(tracks, song.optString("titolo", ""), song.optString("artista", ""));
            String cover = match == null ? "" : coverForThemeTrack(parsed, match);
            String coverId = "karaoke:" + i + ":cover";
            String coverTitle = title + " [copertina]";
            String coverDisplay = safeLogical(cover);
            if (cover.isEmpty()) {
                items.add(new Item(coverId, CAT_KARAOKE, "KARAOKE", coverTitle,
                        "/media/covers/[assente]", "missing", "assente"));
            } else if (!coverDisplay.startsWith("/media/")) {
                items.add(new Item(coverId, CAT_KARAOKE, "KARAOKE", coverTitle,
                        "/media/[non-valido]", "missing", "formato_errato"));
            } else {
                MediaFile file = resolveMedia(coverDisplay);
                if (file != null) referenced.add(coverDisplay);
                items.add(file == null
                        ? new Item(coverId, CAT_KARAOKE, "KARAOKE", coverTitle,
                        "/media/[non-valido]", "missing", "formato_errato")
                        : checkFile(coverId, CAT_KARAOKE, "KARAOKE", coverTitle, coverDisplay,
                        file, IMAGE_EXT, false));
            }
        }
        return playable;
    }

    // ------------------------------------------------------------------ caccia

    private void checkCaccia(List<Item> items, Set<String> referenced, Map<String, Boolean> extra) {
        String indexLogical = "assets/treasure-hunt/index.json";
        MediaFile indexFile = resolveFrontend(indexLogical);
        if (indexFile == null || !indexFile.exists()) {
            items.add(new Item("caccia:index", CAT_CACCIA, "CACCIA", "Indice mappe",
                    indexLogical, "missing", "assente"));
            extra.put("caccia", false);
            return;
        }
        JSONObject index;
        try {
            index = new JSONObject(indexFile.readString());
        } catch (IOException | JSONException error) {
            items.add(new Item("caccia:index", CAT_CACCIA, "CACCIA", "Indice mappe",
                    indexLogical, "missing", "illeggibile"));
            extra.put("caccia", false);
            return;
        }
        items.add(new Item("caccia:index", CAT_CACCIA, "CACCIA", "Indice mappe",
                indexLogical, "present", null));
        JSONArray maps = index.optJSONArray("maps");
        boolean ready = maps != null && maps.length() > 0;
        if (!ready) {
            items.add(new Item("caccia:index:maps", CAT_CACCIA, "CACCIA", "Indice mappe [elenco]",
                    indexLogical, "missing", "vuoto"));
        }
        for (int m = 0; maps != null && m < maps.length(); m++) {
            JSONObject map = maps.optJSONObject(m);
            if (map == null) {
                items.add(new Item("caccia:map:" + m, CAT_CACCIA, "CACCIA", "Mappa " + m,
                        indexLogical, "missing", "vuoto"));
                ready = false;
                continue;
            }
            String id = map.optString("id", "map" + m);
            String mapLogical = safeRelative(map.optString("map", ""));
            String folder = parentFolder(mapLogical);
            for (String key : List.of("map", "scene", "walk", "manifest")) {
                String raw = map.optString(key, "").trim();
                String relative = safeRelative(raw);
                String logical = "assets/treasure-hunt/" + relative;
                Item item;
                if (!relative.equals(raw) || raw.isBlank()) {
                    item = new Item("caccia:" + id + ":" + key, CAT_CACCIA, "CACCIA", "Mappa " + id,
                            "assets/treasure-hunt/[non-valido]", "missing", "formato_errato");
                } else {
                    MediaFile file = resolveFrontend(logical);
                    if (file == null) {
                        item = new Item("caccia:" + id + ":" + key, CAT_CACCIA, "CACCIA", "Mappa " + id,
                                logical, "missing", "formato_errato");
                    } else {
                        referenced.add(logical);
                        item = checkFile("caccia:" + id + ":" + key, CAT_CACCIA, "CACCIA",
                                "Mappa " + id + " [" + key + "]", logical, file, null, false);
                    }
                }
                items.add(item);
                if (!"present".equals(item.status())) ready = false;
            }
            String manifestLogical = "assets/treasure-hunt/" + safeRelative(map.optString("manifest", ""));
            MediaFile manifestFile = resolveFrontend(manifestLogical);
            if (manifestFile != null && manifestFile.exists()) {
                try {
                    JSONObject manifest = new JSONObject(manifestFile.readString());
                    JSONArray chunks = manifest.optJSONArray("phone_chunks");
                    if (chunks == null || chunks.length() == 0) {
                        items.add(new Item("caccia:" + id + ":chunks", CAT_CACCIA, "CACCIA",
                                "Mappa " + id + " [pezzi telefono]", manifestLogical, "missing", "assente"));
                        ready = false;
                    } else {
                        for (int c = 0; c < chunks.length(); c++) {
                            JSONObject chunk = chunks.optJSONObject(c);
                            String relative = chunk == null ? "" : chunk.optString("file", "");
                            String safe = safeRelative(relative);
                            String logical = "assets/treasure-hunt/" + (folder.isBlank() ? "" : folder + "/") + safe;
                            MediaFile file = safe.equals(relative) && !relative.isBlank()
                                    ? resolveFrontend(logical) : null;
                            Item item = file == null
                                    ? new Item("caccia:" + id + ":chunk:" + c, CAT_CACCIA, "CACCIA",
                                    "Mappa " + id + " [chunk " + c + "]", logical, "missing", "formato_errato")
                                    : checkFile("caccia:" + id + ":chunk:" + c, CAT_CACCIA, "CACCIA",
                                    "Mappa " + id + " [chunk " + c + "]", logical, file, IMAGE_EXT, false);
                            items.add(item);
                            if (!"present".equals(item.status())) ready = false;
                        }
                    }
                } catch (IOException | JSONException error) {
                    items.add(new Item("caccia:" + id + ":manifest", CAT_CACCIA, "CACCIA",
                            "Mappa " + id + " [manifest]", manifestLogical, "missing", "illeggibile"));
                    ready = false;
                }
            }
            String sceneLogical = "assets/treasure-hunt/" + safeRelative(map.optString("scene", ""));
            MediaFile sceneFile = resolveFrontend(sceneLogical);
            if (sceneFile != null && sceneFile.exists()) {
                try {
                    JSONObject scene = new JSONObject(sceneFile.readString());
                    JSONArray places = scene.optJSONArray("places");
                    if (places == null || places.length() == 0) {
                        items.add(new Item("caccia:" + id + ":pois", CAT_CACCIA, "CACCIA",
                                "Mappa " + id + " [POI]", sceneLogical, "missing", "assente"));
                        ready = false;
                    }
                } catch (IOException | JSONException error) {
                    items.add(new Item("caccia:" + id + ":pois", CAT_CACCIA, "CACCIA",
                            "Mappa " + id + " [POI]", sceneLogical, "missing", "illeggibile"));
                    ready = false;
                }
            }
        }
        // Fogli personaggio: un uomo e una donna per ogni tema dichiarato dal frontend.
        String charactersLogical = "assets/treasure-hunt/palata/personaggi/personaggi.json";
        MediaFile charactersFile = resolveFrontend(charactersLogical);
        if (charactersFile == null || !charactersFile.exists()) {
            items.add(new Item("caccia:personaggi", CAT_CACCIA, "CACCIA", "Fogli personaggio",
                    charactersLogical, "missing", "assente"));
            ready = false;
        } else {
            try {
                JSONObject themes = new JSONObject(charactersFile.readString());
                JSONArray themeList = themes.optJSONArray("temi");
                if (themeList == null || themeList.length() == 0) {
                    items.add(new Item("caccia:personaggi", CAT_CACCIA, "CACCIA", "Fogli personaggio",
                            charactersLogical, "missing", "vuoto"));
                    ready = false;
                } else {
                    int validThemes = 0;
                    for (int t = 0; t < themeList.length(); t++) {
                        String theme = themeList.optString(t, "").trim();
                        if (theme.isBlank()) continue;
                        validThemes++;
                        for (String kind : List.of("uomo", "donna")) {
                            String logical = "assets/treasure-hunt/palata/personaggi/" + theme + "-" + kind + ".png";
                            MediaFile file = resolveFrontend(logical);
                            Item item = checkFile("caccia:personaggio:" + theme + ":" + kind, CAT_CACCIA, "CACCIA",
                                    "Personaggio " + theme + " (" + kind + ")", logical, file, IMAGE_EXT, false);
                            items.add(item);
                            if (!"present".equals(item.status())) ready = false;
                        }
                    }
                    if (validThemes == 0) {
                        items.add(new Item("caccia:personaggi", CAT_CACCIA, "CACCIA", "Fogli personaggio",
                                charactersLogical, "missing", "vuoto"));
                        ready = false;
                    }
                }
            } catch (IOException | JSONException error) {
                items.add(new Item("caccia:personaggi", CAT_CACCIA, "CACCIA", "Fogli personaggio",
                        charactersLogical, "missing", "illeggibile"));
                ready = false;
            }
        }
        extra.put("caccia", ready);
    }

    // ------------------------------------------------------------ loop e suoni

    private void checkAudioAssets(List<Item> items, boolean deep) {
        for (String logical : expectedLoops()) {
            String name = logical.substring(logical.lastIndexOf('/') + 1);
            MediaFile file = resolveFrontend(logical);
            items.add(checkFile("loop:" + name, CAT_LOOP_SUONI, "AUDIO", "Loop " + name,
                    logical, file, AUDIO_EXT, deep));
        }
        for (String logical : expectedSounds()) {
            String name = logical.substring(logical.lastIndexOf('/') + 1);
            MediaFile file = resolveFrontend(logical);
            items.add(checkFile("suono:" + name, CAT_LOOP_SUONI, "AUDIO", "Suono " + name,
                    logical, file, AUDIO_EXT, deep));
        }
    }

    // ------------------------------------------------ coerenza e simulazione

    private List<CategoryAnomaly> findCategoryAnomalies(Map<String, JSONObject> parsed) {
        List<CategoryAnomaly> out = new ArrayList<>();
        checkMusicAnomalies(parsed, out);
        checkQuestionsAnomalies(parsed, out);
        checkAzzardoAnomalies(parsed, out);
        checkTimelineAnomalies(parsed, out);
        checkBombaAnomalies(parsed, out);
        checkKaraokeAnomalies(parsed, out);
        return List.copyOf(out);
    }

    private void anomaly(List<CategoryAnomaly> out, String category, String game, String title,
            String file, String detail) {
        out.add(new CategoryAnomaly("anomalia:" + out.size(), category, game, title, file, detail));
    }

    private void checkMusicAnomalies(Map<String, JSONObject> parsed, List<CategoryAnomaly> out) {
        JSONObject bank = parsed.get("music-themes.json");
        if (bank == null) return;
        JSONArray tracks = bank.optJSONArray("tracks");
        if (tracks == null) return;
        Set<String> declared = new LinkedHashSet<>();
        JSONArray themesArray = bank.optJSONArray("themes");
        for (int i = 0; themesArray != null && i < themesArray.length(); i++) {
            String theme = themesArray.optString(i, "").trim();
            if (!theme.isEmpty()) declared.add(theme);
        }
        Set<String> seenTracks = new HashSet<>();
        Set<String> seenFiles = new HashSet<>();
        Map<String, String> seenCampaigns = new HashMap<>();
        for (int i = 0; i < tracks.length(); i++) {
            JSONObject track = tracks.optJSONObject(i);
            if (track == null) continue;
            String title = (track.optString("artist", "").trim() + " — "
                    + track.optString("title", "").trim()).trim();
            String theme = track.optString("theme", "").trim();
            String difficulty = track.optString("difficulty", "").trim();
            String file = "questions/music-themes.json";
            if (theme.isEmpty()) {
                anomaly(out, CAT_MUSICA, "MUSICA", title, file, "tema mancante");
            } else if (!declared.contains(theme)) {
                anomaly(out, CAT_MUSICA, "MUSICA", title, file, "tema non valido: " + theme);
            }
            double rawYear = track.optDouble("year", Double.NaN);
            boolean yearOk = Double.isFinite(rawYear) && rawYear == Math.rint(rawYear)
                    && rawYear >= 1900 && rawYear <= 2100;
            String era = track.optString("era", "").trim();
            if (!yearOk) {
                anomaly(out, CAT_MUSICA, "MUSICA", title, file,
                        "anno non valido: " + track.opt("year"));
            } else {
                String expectedEra = musicEraFor((int) rawYear);
                if (expectedEra != null && !expectedEra.equals(era)) {
                    anomaly(out, CAT_MUSICA, "MUSICA", title, file,
                            "era incoerente: attesa «" + expectedEra + "», trovata «" + era + "»");
                } else if (expectedEra == null && !era.isEmpty()) {
                    anomaly(out, CAT_MUSICA, "MUSICA", title, file,
                            "era non ammessa per anno " + (int) rawYear + ": «" + era + "»");
                }
                int decade = track.optInt("decade", Integer.MIN_VALUE);
                int expectedDecade = ((int) rawYear / 10) * 10;
                if (decade != expectedDecade) {
                    anomaly(out, CAT_MUSICA, "MUSICA", title, file,
                            "decennio incoerente: " + track.opt("decade") + " invece di " + expectedDecade);
                }
            }
            if (!Set.of("hit", "medium", "hard").contains(difficulty)) {
                anomaly(out, CAT_MUSICA, "MUSICA", title, file,
                        "difficoltà non ammessa: " + difficulty);
            }
            String work = track.optString("work", "").trim();
            String workKind = track.optString("workKind", "").trim();
            if ("Colonne sonore".equals(theme)) {
                if (work.isEmpty()) {
                    anomaly(out, CAT_MUSICA, "MUSICA", title, file,
                            "opera mancante per tema Colonne sonore");
                }
                if (!Set.of("film", "serie", "cartone").contains(workKind)) {
                    anomaly(out, CAT_MUSICA, "MUSICA", title, file,
                            "workKind non ammesso: " + workKind);
                }
            } else if (!work.isEmpty() || track.has("workKind")) {
                anomaly(out, CAT_MUSICA, "MUSICA", title, file,
                        "work/workKind fuori da Colonne sonore");
            }
            String campaign = track.optString("campaign", "").trim();
            if ("Pubblicità".equals(theme)) {
                if (campaign.isEmpty()) {
                    anomaly(out, CAT_MUSICA, "MUSICA", title, file,
                            "campagna mancante per tema Pubblicità");
                } else {
                    Matcher yearMatcher = Pattern.compile("(\\d{4})\\s*\\)\\s*$").matcher(campaign);
                    int campaignYear = yearMatcher.find() ? Integer.parseInt(yearMatcher.group(1)) : -1;
                    if (campaignYear < 2006 || campaignYear > 2026) {
                        anomaly(out, CAT_MUSICA, "MUSICA", title, file,
                                "campagna senza anno 2006-2026: " + campaign);
                    }
                    String key = normalize(campaign);
                    if (seenCampaigns.containsKey(key) && !key.isEmpty()) {
                        anomaly(out, CAT_MUSICA, "MUSICA", title, file,
                                "campagna duplicata: " + campaign);
                    } else if (!key.isEmpty()) {
                        seenCampaigns.put(key, title);
                    }
                }
            } else if (!campaign.isEmpty() || track.has("campaign")) {
                anomaly(out, CAT_MUSICA, "MUSICA", title, file,
                        "campagna fuori da Pubblicità");
            }
            String key = normalize(track.optString("artist", "")) + "|"
                    + normalize(track.optString("title", ""));
            if (!seenTracks.add(key)) {
                anomaly(out, CAT_MUSICA, "MUSICA", title, file, "brano duplicato nella banca");
            }
            String normalizedFile = normalize(track.optString("file", ""));
            if (!normalizedFile.isEmpty() && !seenFiles.add(normalizedFile)) {
                anomaly(out, CAT_MUSICA, "MUSICA", title, file, "file audio usato da più brani");
            }
        }
    }

    private static String musicEraFor(int year) {
        if (year >= 2010) return "Anni 2010-oggi";
        if (year >= 1990) return "Anni '90-2000";
        if (year >= 1970) return "Anni '70-'80";
        return null;
    }

    private void checkQuestionsAnomalies(Map<String, JSONObject> parsed, List<CategoryAnomaly> out) {
        JSONObject bank = parsed.get("questions-it.json");
        JSONArray rows = bank == null ? null : bank.optJSONArray("questions");
        for (int i = 0; rows != null && i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row == null) continue;
            String id = row.optString("id", "q" + i);
            String type = row.optString("type", "").trim().toUpperCase(Locale.ROOT);
            String answer = row.optString("correctAnswer", "").trim();
            String file = "questions/questions-it.json";
            if (answer.isEmpty()) {
                anomaly(out, CAT_BANCHE, "QUIZ", id, file, "soluzione mancante");
                continue;
            }
            JSONArray options = row.optJSONArray("options");
            if (options != null && options.length() > 0) {
                int occurrences = 0;
                for (int o = 0; o < options.length(); o++) {
                    if (normalize(options.optString(o, "")).equals(normalize(answer))) occurrences++;
                }
                if (occurrences != 1) {
                    anomaly(out, CAT_BANCHE, "QUIZ", id, file,
                            "soluzione non unica nelle opzioni: " + occurrences + " occorrenze");
                }
            } else if (!"IMAGE_BLUR".equals(type)) {
                anomaly(out, CAT_BANCHE, "QUIZ", id, file, "opzioni mancanti: soluzione non verificabile");
            }
        }
    }

    private void checkAzzardoAnomalies(Map<String, JSONObject> parsed, List<CategoryAnomaly> out) {
        JSONObject bank = parsed.get("azzardo-it.json");
        if (bank == null) return;
        JSONArray rows = bank.optJSONArray("items");
        for (int i = 0; rows != null && i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row == null) continue;
            String id = row.optString("id", "azzardo" + i);
            String question = row.optString("question", "").trim();
            String file = "questions/azzardo-it.json";
            if (question.isEmpty()) {
                anomaly(out, CAT_BANCHE, "AZZARDO", id, file, "domanda mancante");
            }
            Object value = row.opt("value");
            if (!(value instanceof Number) || !Double.isFinite(((Number) value).doubleValue())) {
                anomaly(out, CAT_BANCHE, "AZZARDO", id, file, "soluzione (value) mancante");
            }
        }
    }

    private void checkTimelineAnomalies(Map<String, JSONObject> parsed, List<CategoryAnomaly> out) {
        JSONObject bank = parsed.get("timeline-it.json");
        JSONArray rows = bank == null ? null : bank.optJSONArray("events");
        Set<String> seen = new HashSet<>();
        for (int i = 0; rows != null && i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row == null) continue;
            String label = row.optString("label", "").trim();
            String id = "evento:" + (i + 1);
            String file = "questions/timeline-it.json";
            if (label.isEmpty() || !row.has("year") || !(row.opt("year") instanceof Number)) {
                anomaly(out, CAT_BANCHE, "TIMELINE", id, file, "soluzione mancante (label/anno)");
                continue;
            }
            String key = normalize(label) + "|" + row.optInt("year");
            if (!seen.add(key)) {
                anomaly(out, CAT_BANCHE, "TIMELINE", label, file, "soluzione duplicata");
            }
        }
    }

    private void checkBombaAnomalies(Map<String, JSONObject> parsed, List<CategoryAnomaly> out) {
        JSONObject bank = parsed.get("bomba-it.json");
        JSONArray rows = bank == null ? null : bank.optJSONArray("statements");
        Set<String> seen = new HashSet<>();
        for (int i = 0; rows != null && i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row == null) continue;
            String id = row.optString("id", "bomba" + i);
            String statement = row.optString("statement", "").trim();
            String file = "questions/bomba-it.json";
            if (statement.isEmpty() || !(row.opt("true") instanceof Boolean)) {
                anomaly(out, CAT_BANCHE, "BOMBA", id, file, "soluzione mancante");
                continue;
            }
            if (!seen.add(normalize(statement))) {
                anomaly(out, CAT_BANCHE, "BOMBA", id, file, "soluzione duplicata");
            }
        }
    }

    private void checkKaraokeAnomalies(Map<String, JSONObject> parsed, List<CategoryAnomaly> out) {
        JSONObject bank = parsed.get("karaoke-bank.json");
        JSONArray songs = bank == null ? null : bank.optJSONArray("canzoni");
        if (songs == null) return;
        Set<String> lyricTitles = new HashSet<>();
        JSONObject lyrics = parsed.get("lyrics-bonus-it.json");
        JSONArray manche = lyrics == null ? null : lyrics.optJSONArray("manche");
        for (int i = 0; manche != null && i < manche.length(); i++) {
            JSONObject row = manche.optJSONObject(i);
            if (row == null) continue;
            JSONArray righe = row.optJSONArray("righe");
            if (righe != null && righe.length() >= 3) {
                lyricTitles.add(row.optString("titolo", "").trim().toLowerCase(Locale.ROOT));
            }
        }
        for (int i = 0; i < songs.length(); i++) {
            JSONObject song = songs.optJSONObject(i);
            if (song == null) continue;
            String title = (song.optString("titolo", "").trim() + " — "
                    + song.optString("artista", "").trim()).trim();
            String file = "questions/karaoke-bank.json";
            String titleKey = song.optString("titolo", "").trim().toLowerCase(Locale.ROOT);
            boolean sync = song.optBoolean("syncVerified", false);
            boolean clipPresent = filePresent(song.optString("file", "").trim());
            if (!sync) {
                anomaly(out, CAT_KARAOKE, "KARAOKE", title, file, "syncVerified mancante");
            } else {
                if (!lyricTitles.contains(titleKey) || !clipPresent) {
                    anomaly(out, CAT_KARAOKE, "KARAOKE", title, file, "syncVerified senza testo o clip");
                }
                if (!(song.opt("offsetMs") instanceof Number)) {
                    anomaly(out, CAT_KARAOKE, "KARAOKE", title, file,
                            "sincronia stimata mancante (offsetMs)");
                }
            }
        }
    }

    private boolean filePresent(String logical) {
        if (logical == null || logical.isBlank()) return false;
        MediaFile file = logical.startsWith("/media/") ? resolveMedia(logical) : resolveFrontend(logical.replaceFirst("^/", ""));
        return file != null && file.exists() && file.size() > 0;
    }

    private Simulation simulateEvenings(Map<String, JSONObject> parsed, PeopleCounts people,
            int playableKaraoke, List<Item> items) {
        int empty = 0;
        int repeats = 0;
        int rounds = 0;
        List<String> issues = new ArrayList<>();
        Map<String, Integer> minimums = new LinkedHashMap<>();
        minimums.put("musica:round", MUSIC_ROUNDS);
        minimums.put("musica:manche", MUSIC_MANCHES);
        for (String theme : MUSIC_ERA_THEMES) minimums.put("musica:era:" + theme, MUSIC_MANCHES);
        minimums.put("indovina_chi:volti", IMAGE_BLUR_ROUNDS * IMAGE_BLUR_MANCHES);
        minimums.put("indovina_chi:round", IMAGE_BLUR_ROUNDS);
        minimums.put("karaoke:canzoni", KARAOKE_MANCHES);
        minimums.put("quiz:domande", QUIZ_ROUNDS * QUIZ_MANCHES);
        minimums.put("quiz:round", QUIZ_ROUNDS);
        minimums.put("timeline:eventi", TIMELINE_MIN_EVENTS);
        minimums.put("azzardo:domande", AZZARDO_LEVELS * AZZARDO_CATEGORIES.size() * (AZZARDO_MANCHES / AZZARDO_CATEGORIES.size()));
        minimums.put("bomba:affermazioni", BOMBA_MIN_STATEMENTS);
        minimums.put("true_false:domande", TRUE_FALSE_MIN_QUESTIONS);
        minimums.put("tennis:domande", TENNIS_MIN_QUESTIONS);
        minimums.put("ultima_spiaggia:round", ULTIMA_SPIAGGIA_ROUNDS);

        // Pool Musica: temi dichiarati, difficoltà e file presenti.
        JSONObject music = parsed.get("music-themes.json");
        Set<String> declaredThemes = new LinkedHashSet<>();
        JSONArray themesArray = music == null ? null : music.optJSONArray("themes");
        for (int i = 0; themesArray != null && i < themesArray.length(); i++) {
            String theme = themesArray.optString(i, "").trim();
            if (!theme.isEmpty()) declaredThemes.add(theme);
        }
        JSONArray tracks = music == null ? null : music.optJSONArray("tracks");
        Map<String, List<JSONObject>> musicPools = new LinkedHashMap<>();
        List<String> usableThemes = new ArrayList<>();
        for (String theme : declaredThemes) {
            List<JSONObject> pool = new ArrayList<>();
            for (int i = 0; tracks != null && i < tracks.length(); i++) {
                JSONObject track = tracks.optJSONObject(i);
                if (track == null || !musicTrackPlayableInstance(track)) continue;
                if (MUSIC_ERA_THEMES.contains(theme)) {
                    if (theme.equals(track.optString("era", "").trim())
                            && MUSIC_MUSICAL_THEMES.contains(track.optString("theme", "").trim())) {
                        pool.add(track);
                    }
                } else if (theme.equals(track.optString("theme", "").trim())) {
                    pool.add(track);
                }
            }
            musicPools.put(theme, pool);
            minimums.put("musica:tema:" + theme, MUSIC_MANCHES);
            if (musicThemeHoldsRound(pool)) usableThemes.add(theme);
        }

        List<JSONObject> quizPool = validRows(parsed, "questions-it.json", "questions", row -> {
            String type = row.optString("type", "").trim().toUpperCase(Locale.ROOT);
            if (!"QUIZ".equals(type)) return false;
            return hasUniqueSolution(row);
        });
        List<JSONObject> trueFalsePool = validRows(parsed, "questions-it.json", "questions", row ->
                "TRUE_FALSE".equalsIgnoreCase(row.optString("type", "").trim()) && hasUniqueSolution(row));
        List<JSONObject> tennisPool = validRows(parsed, "questions-it.json", "questions", row ->
                "TENNIS_BATTLE".equalsIgnoreCase(row.optString("type", "").trim()) && hasUniqueSolution(row));
        List<JSONObject> timelinePool = validRows(parsed, "timeline-it.json", "events", row ->
                !row.optString("label", "").isBlank() && row.opt("year") instanceof Number);
        List<JSONObject> bombaPool = validRows(parsed, "bomba-it.json", "statements", row ->
                !row.optString("statement", "").isBlank() && row.opt("true") instanceof Boolean);
        List<JSONObject> choicePool = validRows(parsed, "bonus-scelte.json", "manche", row ->
                !row.optString("titolo", "").isBlank() && !row.optString("artista", "").isBlank()
                        && !row.optString("file", "").isBlank());
        List<JSONObject> azzardoPool = validRows(parsed, "azzardo-it.json", "items", row ->
                !row.optString("question", "").isBlank() && row.opt("value") instanceof Number
                        && AZZARDO_CATEGORIES.contains(row.optString("category", "").trim().toUpperCase(Locale.ROOT))
                        && row.optInt("level", 2) >= 1 && row.optInt("level", 2) <= AZZARDO_LEVELS);
        Map<String, Map<String, Integer>> azzardoCounts = new HashMap<>();
        for (JSONObject row : azzardoPool) {
            String key = row.optInt("level", 2) + "|" + row.optString("category", "").trim().toUpperCase(Locale.ROOT);
            azzardoCounts.computeIfAbsent(key, k -> new HashMap<>()).merge("n", 1, Integer::sum);
        }
        int azzardoPerPair = AZZARDO_MANCHES / AZZARDO_CATEGORIES.size();
        boolean azzardoSufficient = true;
        for (int level = 1; level <= AZZARDO_LEVELS; level++) {
            for (String category : AZZARDO_CATEGORIES) {
                int count = azzardoCounts.getOrDefault(level + "|" + category, Map.of()).getOrDefault("n", 0);
                if (count < azzardoPerPair) azzardoSufficient = false;
            }
        }
        int ultimaRounds = 0;
        for (Map<String, Integer> bands : ultimaBandsByCategory(parsed).values()) {
            int min = Integer.MAX_VALUE;
            for (String band : ULTIMA_SPIAGGIA_BANDS) {
                min = Math.min(min, bands.getOrDefault(band, 0));
            }
            if (min != Integer.MAX_VALUE) ultimaRounds += min;
        }
        boolean azzardoPoolOk = azzardoSufficient && !azzardoPool.isEmpty();
        int musicCapacity = Math.min(MUSIC_ROUNDS, usableThemes.size());
        repeats = duplicateBankCount(parsed);

        for (int evening = 0; evening < SIMULATION_EVENINGS; evening++) {
            rounds += MUSIC_ROUNDS + IMAGE_BLUR_ROUNDS + QUIZ_ROUNDS + 1 + 3 + 1
                    + BOMBA_ROUNDS + 1 + 1 + 1 + ULTIMA_SPIAGGIA_ROUNDS;
            // Musica: 4 round da 5 brani su temi diversi.
            if (musicCapacity < MUSIC_ROUNDS) {
                empty += MUSIC_ROUNDS - musicCapacity;
            } else {
                Set<String> usedKeys = new HashSet<>();
                for (int round = 0; round < MUSIC_ROUNDS; round++) {
                    String theme = usableThemes.get((evening + round) % usableThemes.size());
                    List<JSONObject> picked = pickMusicRound(musicPools.getOrDefault(theme, List.of()), usedKeys);
                    if (picked == null) {
                        empty++;
                    } else {
                        for (JSONObject track : picked) {
                            String key = normalize(track.optString("artist", "")) + "|"
                                    + normalize(track.optString("title", ""));
                            if (!usedKeys.add(key)) repeats++;
                        }
                    }
                }
            }
            // Indovina chi: 3 round da 4 volti distinti.
            if (people.withPhoto() < IMAGE_BLUR_ROUNDS * IMAGE_BLUR_MANCHES
                    || people.withClues() < IMAGE_BLUR_ROUNDS * IMAGE_BLUR_MANCHES) {
                empty += IMAGE_BLUR_ROUNDS;
            }
            // Karaoke: 5 manche da canzoni con testo, clip e syncVerified.
            if (playableKaraoke < KARAOKE_MANCHES) empty++;
            // Bonus scelte: 5 manche valide.
            if (choicePool.size() < KARAOKE_MANCHES) empty++;
            // Quiz, Arena, Tennis.
            empty += emptyForPool(quizPool, QUIZ_ROUNDS * QUIZ_MANCHES, QUIZ_ROUNDS);
            empty += emptyForPool(trueFalsePool, TRUE_FALSE_MIN_QUESTIONS, 1);
            empty += emptyForPool(tennisPool, TENNIS_MIN_QUESTIONS, 1);
            // Timeline, Bomba, Azzardo, Ultima spiaggia.
            empty += emptyForPool(timelinePool, TIMELINE_MIN_EVENTS, 1);
            empty += emptyForPool(bombaPool, BOMBA_MIN_STATEMENTS, BOMBA_ROUNDS);
            if (!azzardoPoolOk || azzardoPool.size() < AZZARDO_MANCHES) empty++;
            if (ultimaRounds < ULTIMA_SPIAGGIA_ROUNDS) empty++;
        }
        if (empty > 0) {
            issues.add("simulazione serate: " + empty + " round vuoti in " + SIMULATION_EVENINGS + " serate");
        }
        if (repeats > 0) {
            issues.add("simulazione serate: " + repeats + " ripetizioni");
        }
        return new Simulation(SIMULATION_EVENINGS, rounds, empty, repeats, List.copyOf(issues), Map.copyOf(minimums));
    }

    private static boolean hasUniqueSolution(JSONObject row) {
        String answer = row.optString("correctAnswer", "").trim();
        if (answer.isEmpty()) return false;
        JSONArray options = row.optJSONArray("options");
        if (options == null || options.length() == 0) return false;
        int count = 0;
        for (int i = 0; i < options.length(); i++) {
            if (normalize(options.optString(i, "")).equals(normalize(answer))) count++;
        }
        return count == 1;
    }

    private boolean musicTrackPlayableInstance(JSONObject track) {
        String file = track.optString("file", "").trim();
        if (!file.startsWith("/media/")) return false;
        MediaFile media = resolveMedia(file);
        return media != null && media.exists() && media.size() > 0;
    }

    private boolean musicThemeHoldsRound(List<JSONObject> pool) {
        int hit = 0, medium = 0, hard = 0;
        for (JSONObject track : pool) {
            switch (track.optString("difficulty", "")) {
                case "hit" -> hit++;
                case "medium" -> medium++;
                case "hard" -> hard++;
                default -> { }
            }
        }
        return hit >= 2 && medium >= 2 && hard >= 1;
    }

    private List<JSONObject> pickMusicRound(List<JSONObject> pool, Set<String> usedKeys) {
        List<JSONObject> out = new ArrayList<>();
        int[] need = {0, 0, 0};
        String[] bands = {"hit", "medium", "hard"};
        int[] wanted = {2, 2, 1};
        for (int b = 0; b < bands.length; b++) {
            for (JSONObject track : pool) {
                if (need[b] >= wanted[b]) break;
                if (!bands[b].equals(track.optString("difficulty", ""))) continue;
                String key = normalize(track.optString("artist", "")) + "|" + normalize(track.optString("title", ""));
                if (usedKeys.contains(key)) continue;
                out.add(track);
                need[b]++;
            }
            if (need[b] < wanted[b]) return null;
        }
        return out;
    }

    private interface RowFilter {
        boolean keep(JSONObject row);
    }

    private List<JSONObject> validRows(Map<String, JSONObject> parsed, String bankName, String arrayKey, RowFilter filter) {
        JSONObject bank = parsed.get(bankName);
        JSONArray rows = bank == null ? null : bank.optJSONArray(arrayKey);
        List<JSONObject> out = new ArrayList<>();
        for (int i = 0; rows != null && i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row != null && filter.keep(row)) out.add(row);
        }
        return out;
    }

    private static int emptyForPool(List<JSONObject> pool, int minimum, int emptyRounds) {
        return pool.size() < minimum ? emptyRounds : 0;
    }

    private static List<String> keysOf(List<JSONObject> rows, java.util.function.Function<JSONObject, String> keyFn) {
        List<String> keys = new ArrayList<>();
        for (JSONObject row : rows) keys.add(keyFn.apply(row));
        return keys;
    }

    private static int duplicateCount(List<String> keys, boolean unusedFlag) {
        Set<String> seen = new HashSet<>();
        int count = 0;
        for (String key : keys) {
            if (key == null || key.isBlank()) continue;
            if (!seen.add(key)) count++;
        }
        return count;
    }

    private int duplicateBankCount(Map<String, JSONObject> parsed) {
        int count = 0;
        List<JSONObject> quiz = validRows(parsed, "questions-it.json", "questions", row ->
                "QUIZ".equalsIgnoreCase(row.optString("type", "").trim()) && hasUniqueSolution(row));
        count += duplicateCount(keysOf(quiz, row -> row.optString("id", "")), true);
        List<JSONObject> timeline = validRows(parsed, "timeline-it.json", "events", row ->
                !row.optString("label", "").isBlank() && row.opt("year") instanceof Number);
        count += duplicateCount(keysOf(timeline, row -> normalize(row.optString("label", "")) + "|" + row.optInt("year")), true);
        List<JSONObject> bomba = validRows(parsed, "bomba-it.json", "statements", row ->
                !row.optString("statement", "").isBlank() && row.opt("true") instanceof Boolean);
        count += duplicateCount(keysOf(bomba, row -> normalize(row.optString("statement", ""))), true);
        return count;
    }

    private List<String> personIds(Map<String, JSONObject> parsed, boolean withClues) {
        JSONObject bank = parsed.get(withClues ? "celebrita-indizi.json" : "celebrita-ambiti.json");
        JSONArray rows = bank == null ? null : bank.optJSONArray("persone");
        List<String> ids = new ArrayList<>();
        for (int i = 0; rows != null && i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row != null) ids.add(normalize(row.optString("nome", "")));
        }
        return ids;
    }

    private Map<String, Map<String, Integer>> ultimaBandsByCategory(Map<String, JSONObject> parsed) {
        Map<String, Map<String, Integer>> bandsByCategory = new HashMap<>();
        JSONObject bank = parsed.get("questions-it.json");
        JSONArray questions = bank == null ? null : bank.optJSONArray("questions");
        for (int i = 0; questions != null && i < questions.length(); i++) {
            JSONObject row = questions.optJSONObject(i);
            if (row == null) continue;
            if (!"QUIZ".equalsIgnoreCase(row.optString("type", "").trim())) continue;
            if (!hasUniqueSolution(row)) continue;
            String band = row.optString("spiaggiaBand", "").trim().toLowerCase(Locale.ROOT);
            if (band.isEmpty()) continue;
            String category = row.optString("category", "").trim();
            if (!category.isEmpty()) {
                bandsByCategory.computeIfAbsent(category, key -> new HashMap<>())
                        .merge(band, 1, Integer::sum);
            }
        }
        return bandsByCategory;
    }

    private HttpReport probeHttp(List<Item> items) {
        Set<String> urls = new LinkedHashSet<>();
        for (Item item : items) {
            if (!"present".equals(item.status())) continue;
            String url = browserUrl(item.file());
            if (url != null) urls.add(url);
        }
        Map<String, UrlCheck> results = new LinkedHashMap<>();
        List<String> failures = new ArrayList<>();
        int checked = 0;
        int failed = 0;
        for (String url : urls) {
            UrlCheck check = urlProbe.check(url);
            checked++;
            results.put(url, check);
            if (check != null && check.ok()) continue;
            failed++;
            if (failures.size() < HTTP_FAILURES_MAX) {
                failures.add(url + (check == null ? "" : " (" + check.detail() + ")"));
            }
        }
        for (int i = 0; i < items.size(); i++) {
            Item item = items.get(i);
            String url = browserUrl(item.file());
            if (url == null) continue;
            UrlCheck check = results.get(url);
            if (check != null && !check.ok()) {
                items.set(i, new Item(item.id(), item.category(), item.game(), item.title(), item.file(),
                        "missing", "non_raggiungibile"));
            }
        }
        String base = urlProbe.baseUrl() == null ? "" : urlProbe.baseUrl();
        return new HttpReport(checked, failed, base, List.copyOf(failures));
    }

    private static String browserUrl(String logical) {
        if (logical == null) return null;
        if (logical.startsWith("/media/") || logical.startsWith("/assets/")) return logical;
        if (logical.startsWith("assets/")) return "/" + logical;
        return null;
    }

    private List<String> collectPlaybackUrls(List<Item> items, boolean deep, Map<String, JSONObject> parsed) {
        List<String> out = new ArrayList<>();
        if (deep) {
            for (Item item : items) {
                if (!"present".equals(item.status())) continue;
                String url = browserUrl(item.file());
                if (url != null && isPlayableUrl(url)) out.add(url);
            }
        } else {
            Set<String> seen = new LinkedHashSet<>();
            addMatching(out, seen, items, "music:", ":audio", 3);
            addMatching(out, seen, items, "music:", ":cover", 2);
            addMatching(out, seen, items, "karaoke:", ":clip", 2);
            addOneFacePerCategory(out, seen, items, parsed);
            addMatching(out, seen, items, "person:", "", 2);
            addMatching(out, seen, items, "loop:", "gioco-azzardo", 1);
            addMatching(out, seen, items, "loop:", "", 1);
            addMatching(out, seen, items, "suono:", "", 1);
            addMatching(out, seen, items, "caccia:", ":map", 1);
            addMatching(out, seen, items, "caccia:", ":chunk", 1);
        }
        return List.copyOf(out);
    }

    private void addOneFacePerCategory(List<String> out, Set<String> seen, List<Item> items,
            Map<String, JSONObject> parsed) {
        Map<String, String> urlByName = new HashMap<>();
        for (Item item : items) {
            if (!"present".equals(item.status()) || !item.id().startsWith("person:")) continue;
            String url = browserUrl(item.file());
            if (url != null) urlByName.put(normalize(item.title()), url);
        }
        JSONObject media = parsed.get("media-it.json");
        JSONArray people = media == null ? null : media.optJSONArray("people");
        Set<String> categories = new HashSet<>();
        for (int i = 0; people != null && i < people.length(); i++) {
            JSONObject person = people.optJSONObject(i);
            if (person == null) continue;
            String category = person.optString("category", "").trim();
            if (category.isEmpty() || categories.contains(category)) continue;
            String url = urlByName.get(normalize(person.optString("name", "")));
            if (url != null && seen.add(url)) {
                categories.add(category);
                out.add(url);
            }
        }
    }

    private void addMatching(List<String> out, Set<String> seen, List<Item> items,
            String idPrefix, String idToken, int limit) {
        int added = 0;
        for (Item item : items) {
            if (added >= limit) break;
            if (!"present".equals(item.status())) continue;
            if (!item.id().startsWith(idPrefix) || (idToken.isEmpty() || !item.id().contains(idToken))) continue;
            String url = browserUrl(item.file());
            if (url == null || !isPlayableUrl(url)) continue;
            if (seen.add(url)) {
                out.add(url);
                added++;
            }
        }
    }

    private static boolean isPlayableUrl(String url) {
        String ext = extension(url);
        return AUDIO_EXT.contains(ext) || IMAGE_EXT.contains(ext)
                || Set.of(".bin", ".json").contains(ext);
    }

    private List<String> collectAudioUrls(List<Item> items) {
        List<String> out = new ArrayList<>();
        for (Item item : items) {
            if (!"present".equals(item.status())) continue;
            String url = browserUrl(item.file());
            if (url == null || !AUDIO_EXT.contains(extension(url))) continue;
            if (!out.contains(url)) out.add(url);
        }
        return List.copyOf(out);
    }

    // -------------------------------------------------------------------- orfani

    private List<String> findOrphans(Set<String> referenced) {
        List<String> orphans = new ArrayList<>();
        Path media = staticDir.resolve("media");
        for (String folder : List.of("music", "covers", "people")) {
            Path dir = media.resolve(folder);
            if (!Files.isDirectory(dir)) continue;
            try (Stream<Path> files = Files.walk(dir)) {
                files.filter(Files::isRegularFile).forEach(file -> {
                    String rel = "/media/" + media.relativize(file).toString().replace('\\', '/');
                    if (!referenced.contains(rel)) orphans.add(rel);
                });
            } catch (IOException ignored) {
                // Cartella illeggibile: il controllo delle voci mancanti lo dirà già.
            }
        }
        Collections.sort(orphans);
        return orphans;
    }

    // ------------------------------------------------------------------ verdetto

    private List<String> verdictIssues(Map<String, JSONObject> parsed, List<Item> missing,
            Map<String, Boolean> extra, PeopleCounts people, int playableKaraoke) {
        List<String> issues = new ArrayList<>();
        if (missing.stream().anyMatch(item -> item.category().equals(CAT_BANCHE))) {
            issues.add("banche domande: file mancante o illeggibile");
        }
        if (missing.stream().anyMatch(item -> item.category().equals(CAT_IMMAGINI))) {
            issues.add("immagini delle domande: file mancanti o non validi");
        }
        // Musica: ogni tema deve reggere almeno un round completo e in totale 4 round da 5 brani.
        JSONObject music = parsed.get("music-themes.json");
        if (music == null) {
            issues.add("musica: banca music-themes.json non leggibile");
        } else {
            JSONArray themesArray = music.optJSONArray("themes");
            Set<String> themes = new LinkedHashSet<>();
            for (int i = 0; themesArray != null && i < themesArray.length(); i++) {
                String theme = themesArray.optString(i, "").trim();
                if (!theme.isBlank()) themes.add(theme);
            }
            Map<String, int[]> bands = new HashMap<>();
            int usable = 0;
            JSONArray tracks = music.optJSONArray("tracks");
            for (int i = 0; tracks != null && i < tracks.length(); i++) {
                JSONObject track = tracks.optJSONObject(i);
                String theme = track == null ? "" : track.optString("theme", "").trim();
                String era = track == null ? "" : track.optString("era", "").trim();
                String display = track == null ? "" : safeLogical(track.optString("file", ""));
                MediaFile file = display.startsWith("/media/") ? resolveMedia(display) : null;
                if (file == null || !file.exists() || file.size() == 0) continue;
                usable++;
                if (themes.contains(theme)) {
                    addMusicBand(bands.computeIfAbsent(theme, key -> new int[3]), track.optString("difficulty", ""));
                }
                // I temi d'epoca contano solo i sei temi musicali: Pubblicità e
                // Colonne sonore non entrano mai nella pool d'epoca.
                if (themes.contains(era) && MUSIC_ERA_THEMES.contains(era)
                        && MUSIC_MUSICAL_THEMES.contains(theme)) {
                    addMusicBand(bands.computeIfAbsent(era, key -> new int[3]), track.optString("difficulty", ""));
                }
            }
            int usableThemes = 0;
            for (String theme : themes) {
                int[] row = bands.getOrDefault(theme, new int[3]);
                if (row[0] >= 2 && row[1] >= 2 && row[2] >= 1) usableThemes++;
            }
            if (usableThemes < themes.size()) {
                issues.add("musica: temi completi " + usableThemes + " su " + themes.size()
                        + ", ogni tema deve reggere 2 hit + 2 medium + 1 hard");
            }
            if (usable < MUSIC_ROUNDS * MUSIC_MANCHES) {
                issues.add("musica: brani utilizzabili " + usable + ", servono almeno "
                        + (MUSIC_ROUNDS * MUSIC_MANCHES) + " per " + MUSIC_ROUNDS + " round da " + MUSIC_MANCHES);
            }
        }
        if (people.withPhoto() < IMAGE_BLUR_ROUNDS * IMAGE_BLUR_MANCHES) {
            issues.add("indovina chi: volti con foto " + people.withPhoto() + ", servono almeno "
                    + (IMAGE_BLUR_ROUNDS * IMAGE_BLUR_MANCHES));
        }
        if (people.withClues() < IMAGE_BLUR_ROUNDS * IMAGE_BLUR_MANCHES) {
            issues.add("indovina chi: persone con quattro indizi " + people.withClues() + ", servono almeno "
                    + (IMAGE_BLUR_ROUNDS * IMAGE_BLUR_MANCHES));
        }
        if (playableKaraoke < KARAOKE_MANCHES) {
            issues.add("karaoke: canzoni con clip, testo e almeno 3 righe " + playableKaraoke
                    + ", servono almeno " + KARAOKE_MANCHES);
        }
        if (!Boolean.TRUE.equals(extra.get("caccia"))) {
            issues.add("caccia: mappa, POI, chunk o personaggi mancanti");
        }
        if (missing.stream().anyMatch(item -> item.category().equals(CAT_LOOP_SUONI))) {
            issues.add("loop/suoni: mancano " + missing.stream().filter(item -> item.category().equals(CAT_LOOP_SUONI)).count()
                    + " file (tutti i loop e i suoni devono essere presenti)");
        }
        checkBankCount(parsed, "bomba-it.json", "topics", BOMBA_ROUNDS, "bomba", issues);
        checkBankCount(parsed, "timeline-it.json", "events", TIMELINE_MIN_EVENTS, "timeline", issues);
        checkQuestionBankTypes(parsed, issues);
        checkAzzardoBankTypes(parsed, issues);
        checkBombaStatements(parsed, issues);
        checkBonusChoices(parsed, issues);
        if (issues.isEmpty() && !missing.isEmpty()) {
            issues.add("mancano " + missing.size() + " contenuti");
        }
        return issues;
    }

    private void checkBankCount(Map<String, JSONObject> parsed, String name, String arrayKey,
            int minimum, String label, List<String> issues) {
        JSONObject json = parsed.get(name);
        JSONArray array = json == null ? null : json.optJSONArray(arrayKey);
        int count = array == null ? 0 : array.length();
        if (count < minimum) {
            issues.add(label + ": " + count + " voci in " + name + ", servono almeno " + minimum);
        }
    }

    private void checkQuestionBankTypes(Map<String, JSONObject> parsed, List<String> issues) {
        JSONObject bank = parsed.get("questions-it.json");
        if (bank == null) return;
        JSONArray questions = bank.optJSONArray("questions");
        int quiz = 0;
        int trueFalse = 0;
        int tennis = 0;
        Map<String, Integer> bandTotals = new HashMap<>();
        Map<String, Map<String, Integer>> bandsByCategory = new HashMap<>();
        for (int index = 0; questions != null && index < questions.length(); index++) {
            JSONObject row = questions.optJSONObject(index);
            if (row == null) continue;
            String type = row.optString("type", "").trim().toUpperCase(Locale.ROOT);
            if ("QUIZ".equals(type)) {
                quiz++;
                String band = row.optString("spiaggiaBand", "").trim().toLowerCase(Locale.ROOT);
                if (band.isEmpty()) continue;
                bandTotals.merge(band, 1, Integer::sum);
                String category = row.optString("category", "").trim();
                if (!category.isEmpty()) {
                    bandsByCategory.computeIfAbsent(category, key -> new HashMap<>())
                            .merge(band, 1, Integer::sum);
                }
            } else if ("TRUE_FALSE".equals(type)) {
                trueFalse++;
            } else if ("TENNIS_BATTLE".equals(type)) {
                tennis++;
            }
        }
        int quizMin = QUIZ_ROUNDS * QUIZ_MANCHES;
        if (quiz < quizMin) {
            issues.add("quiz: domande QUIZ " + quiz + ", servono almeno " + quizMin);
        }
        if (trueFalse < TRUE_FALSE_MIN_QUESTIONS) {
            issues.add("arena: domande TRUE_FALSE " + trueFalse + ", servono almeno "
                    + TRUE_FALSE_MIN_QUESTIONS);
        }
        if (tennis < TENNIS_MIN_QUESTIONS) {
            issues.add("tennis: domande TENNIS_BATTLE " + tennis + ", servono almeno "
                    + TENNIS_MIN_QUESTIONS);
        }
        for (String band : ULTIMA_SPIAGGIA_BANDS) {
            if (bandTotals.getOrDefault(band, 0) == 0) {
                issues.add("ultima spiaggia: fascia " + band + " senza domande");
            }
        }
        int completeRounds = 0;
        for (Map<String, Integer> bands : bandsByCategory.values()) {
            int min = Integer.MAX_VALUE;
            for (String band : ULTIMA_SPIAGGIA_BANDS) {
                min = Math.min(min, bands.getOrDefault(band, 0));
            }
            if (min != Integer.MAX_VALUE) completeRounds += min;
        }
        if (completeRounds < ULTIMA_SPIAGGIA_ROUNDS) {
            issues.add("ultima spiaggia: round completi " + completeRounds + ", servono almeno "
                    + ULTIMA_SPIAGGIA_ROUNDS + " (serve una categoria con tutte e cinque le fasce)");
        }
    }

    private void checkAzzardoBankTypes(Map<String, JSONObject> parsed, List<String> issues) {
        JSONObject bank = parsed.get("azzardo-it.json");
        if (bank == null) return;
        JSONArray rows = bank.optJSONArray("items");
        Map<String, Integer> counts = new HashMap<>();
        for (int index = 0; rows != null && index < rows.length(); index++) {
            JSONObject row = rows.optJSONObject(index);
            if (row == null) continue;
            if (row.optString("question", "").isBlank()) continue;
            int level = row.optInt("level", 2);
            String category = row.optString("category", "").trim().toUpperCase(Locale.ROOT);
            if (level < 1 || level > AZZARDO_LEVELS) continue;
            if (!AZZARDO_CATEGORIES.contains(category)) continue;
            counts.merge(level + "|" + category, 1, Integer::sum);
        }
        int needed = AZZARDO_MANCHES / AZZARDO_CATEGORIES.size();
        for (int level = 1; level <= AZZARDO_LEVELS; level++) {
            for (String category : AZZARDO_CATEGORIES) {
                int count = counts.getOrDefault(level + "|" + category, 0);
                if (count < needed) {
                    issues.add("azzardo: " + category + " livello " + level + " ha " + count
                            + " domande, servono almeno " + needed);
                }
            }
        }
    }

    private void checkBombaStatements(Map<String, JSONObject> parsed, List<String> issues) {
        JSONObject bank = parsed.get("bomba-it.json");
        if (bank == null) return;
        JSONArray rows = bank.optJSONArray("statements");
        int valid = 0;
        for (int index = 0; rows != null && index < rows.length(); index++) {
            JSONObject row = rows.optJSONObject(index);
            if (row == null) continue;
            if (!row.has("true") || row.optString("statement", "").isBlank()) continue;
            valid++;
        }
        if (valid < BOMBA_MIN_STATEMENTS) {
            issues.add("bomba: affermazioni " + valid + ", servono almeno " + BOMBA_MIN_STATEMENTS);
        }
    }

    private void checkBonusChoices(Map<String, JSONObject> parsed, List<String> issues) {
        JSONObject bank = parsed.get("bonus-scelte.json");
        if (bank == null) return;
        JSONArray rows = bank.optJSONArray("manche");
        int valid = 0;
        for (int index = 0; rows != null && index < rows.length(); index++) {
            JSONObject row = rows.optJSONObject(index);
            if (row == null) continue;
            if (row.optString("titolo", "").isBlank()
                    || row.optString("artista", "").isBlank()
                    || row.optString("file", "").isBlank()) {
                continue;
            }
            valid++;
        }
        if (valid < KARAOKE_MANCHES) {
            issues.add("bonus scelte: manche valide " + valid + ", servono almeno " + KARAOKE_MANCHES);
        }
    }

    // ------------------------------------------------------------------- util

    private Item checkFile(String id, String category, String game, String title, String display,
            MediaFile file, Set<String> allowedExt, boolean deep) {
        if (file == null || !file.exists()) {
            return new Item(id, category, game, title, display, "missing", "assente");
        }
        if (file.size() == 0) {
            return new Item(id, category, game, title, display, "missing", "vuoto");
        }
        if (!file.readable()) {
            return new Item(id, category, game, title, display, "missing", "illeggibile");
        }
        if (allowedExt != null && !allowedExt.contains(extension(display))) {
            return new Item(id, category, game, title, display, "missing", "formato_errato");
        }
        if (deep && AUDIO_EXT.equals(allowedExt)) {
            String audioIssue = deepAudioIssue(file);
            if (audioIssue != null) {
                return new Item(id, category, game, title, display, "missing", audioIssue);
            }
        }
        if (deep && IMAGE_EXT.equals(allowedExt)) {
            java.awt.image.BufferedImage image = file.image();
            if (image == null || image.getWidth() <= 0 || image.getHeight() <= 0) {
                return new Item(id, category, game, title, display, "missing", "formato_errato");
            }
        }
        return new Item(id, category, game, title, display, "present", null);
    }

    private CategorySummary summarize(String id, String label, Map<String, int[]> counts, List<Item> missing) {
        int[] row = counts.getOrDefault(id, new int[2]);
        int missingCount = (int) missing.stream().filter(item -> item.category().equals(id)).count();
        String light = missingCount > 0 ? "rosso" : row[0] == 0 ? "giallo" : "verde";
        return new CategorySummary(id, label, row[0], row[1], missingCount, light);
    }

    private List<Command> commandsFor(List<Item> missing) {
        Set<String> categories = new LinkedHashSet<>();
        for (Item item : missing) categories.add(item.category());
        Set<String> ids = new LinkedHashSet<>();
        if (categories.contains(CAT_IMMAGINI)) ids.add("contenuti-genera");
        if (missing.stream().anyMatch(item -> item.category().equals(CAT_MUSICA))) ids.add("scarica-musica");
        if (missing.stream().anyMatch(item -> item.category().equals(CAT_INDOVINA_CHI)
                && item.id().startsWith("indizi:"))) {
            ids.add("indizi-genera");
        }
        if (missing.stream().anyMatch(item -> item.category().equals(CAT_INDOVINA_CHI)
                && (item.id().startsWith("person:") || item.id().startsWith("ambito:")))) {
            ids.add("volti-genera");
        }
        if (missing.stream().anyMatch(item -> item.category().equals(CAT_KARAOKE)
                && (item.id().startsWith("lyrics:") || item.id().endsWith(":testo")))) {
            ids.add("karaoke-testi");
        }
        if (missing.stream().anyMatch(item -> item.category().equals(CAT_KARAOKE)
                && item.id().startsWith("karaoke:") && item.id().endsWith(":clip"))) {
            ids.add("scarica-karaoke");
        }
        if (missing.stream().anyMatch(item -> item.category().equals(CAT_CACCIA)
                && (item.id().contains(":map") || item.id().contains(":scene") || item.id().contains(":walk")
                || item.id().contains(":manifest") || item.id().contains(":chunk:") || item.id().contains(":pois")))) {
            ids.add("caccia-palata");
        }
        if (missing.stream().anyMatch(item -> item.category().equals(CAT_CACCIA)
                && (item.id().contains(":personaggio:") || item.id().equals("caccia:personaggi")))) {
            ids.add("caccia-personaggi");
        }
        if (missing.stream().anyMatch(item -> item.category().equals(CAT_CACCIA)
                && (item.id().equals("caccia:index") || item.id().equals("caccia:index:maps")))) {
            ids.add("caccia-genera");
        }
        if (categories.contains(CAT_LOOP_SUONI)) ids.add("contenuti-genera");
        List<Command> commands = new ArrayList<>();
        for (String id : ids) {
            for (MediaJobService.JobDef job : MediaJobService.JOBS) {
                if (job.id().equals(id)) commands.add(new Command(job.id(), job.command()));
            }
        }
        return commands;
    }

    private OptionalDouble probeDuration(Path file) {
        try {
            Process process = new ProcessBuilder("ffprobe", "-v", "error", "-show_entries",
                    "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", file.toString())
                    .redirectErrorStream(true).start();
            boolean ended = process.waitFor(4, TimeUnit.SECONDS);
            if (!ended) {
                process.destroyForcibly();
                return OptionalDouble.empty();
            }
            String out = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8).trim();
            return OptionalDouble.of(Double.parseDouble(out));
        } catch (Exception ignored) {
            return OptionalDouble.empty();
        }
    }

    private boolean isDurationAnomalous(Path file) {
        OptionalDouble duration = probeDuration(file);
        if (duration.isEmpty()) return false;
        double seconds = duration.getAsDouble();
        return !Double.isFinite(seconds) || seconds <= 0.2 || seconds > 1800;
    }

    private String deepAudioIssue(MediaFile file) {
        if (file.path() == null) return null;
        OptionalDouble duration = probeDuration(file.path());
        if (duration.isEmpty()) return null;
        double seconds = duration.getAsDouble();
        if (!Double.isFinite(seconds) || seconds <= 0.2 || seconds > 1800) return "durata_anomala";
        String codec = probeCodec(file.path());
        if (codec != null && codec.isBlank()) return "formato_errato";
        if (isMostlySilent(file.path(), seconds)) return "silenzio";
        return null;
    }

    /** null = ffprobe non disponibile; stringa vuota = nessun codec audio. */
    private String probeCodec(Path file) {
        try {
            Process process = new ProcessBuilder("ffprobe", "-v", "error", "-select_streams", "a:0",
                    "-show_entries", "stream=codec_name", "-of", "default=noprint_wrappers=1:nokey=1",
                    file.toString()).redirectErrorStream(true).start();
            boolean ended = process.waitFor(4, TimeUnit.SECONDS);
            if (!ended) {
                process.destroyForcibly();
                return null;
            }
            if (process.exitValue() != 0) return "";
            return new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8).trim();
        } catch (IOException error) {
            return null;
        } catch (InterruptedException error) {
            Thread.currentThread().interrupt();
            return null;
        }
    }

    private boolean isMostlySilent(Path file, double durationSeconds) {
        try {
            Process process = new ProcessBuilder("ffmpeg", "-hide_banner", "-nostats", "-i", file.toString(),
                    "-vn", "-af", "silencedetect=noise=-50dB:d=0.5", "-f", "null", "-")
                    .redirectErrorStream(true).start();
            boolean ended = process.waitFor(4, TimeUnit.SECONDS);
            if (!ended) {
                process.destroyForcibly();
                return false;
            }
            String out = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
            Matcher matcher = Pattern.compile("silence_duration:\\s*([0-9.]+)").matcher(out);
            double silent = 0;
            while (matcher.find()) {
                try {
                    silent += Double.parseDouble(matcher.group(1));
                } catch (NumberFormatException ignored) {
                    // Riga non numerica: si ignora.
                }
            }
            return durationSeconds > 0.5 && silent >= durationSeconds * 0.98;
        } catch (IOException error) {
            return false;
        } catch (InterruptedException error) {
            Thread.currentThread().interrupt();
            return false;
        }
    }

    private record MediaFile(String logical, Path path, ClassPathResource resource) {
        boolean exists() {
            return path != null ? Files.isRegularFile(path) : resource != null && resource.exists();
        }

        long size() {
            try {
                if (path != null) return Files.size(path);
                if (resource != null && resource.exists()) {
                    long length = resource.contentLength();
                    if (length >= 0) return length;
                    try (var input = resource.getInputStream()) {
                        return input.read() == -1 ? 0 : 1;
                    }
                }
            } catch (IOException ignored) {
                // File illeggibile o risorsa non disponibile.
            }
            return 0;
        }

        boolean readable() {
            if (path != null) return Files.isReadable(path);
            return resource != null && resource.exists() && resource.isReadable();
        }

        String readString() throws IOException {
            if (path != null) return Files.readString(path, StandardCharsets.UTF_8);
            if (resource != null) return resource.getContentAsString(StandardCharsets.UTF_8);
            throw new IOException("file assente");
        }

        java.awt.image.BufferedImage image() {
            try {
                if (path != null) return javax.imageio.ImageIO.read(path.toFile());
                if (resource != null) {
                    try (var input = resource.getInputStream()) {
                        return javax.imageio.ImageIO.read(input);
                    }
                }
            } catch (IOException ignored) {
                // Immagine illeggibile o non decodificabile.
            }
            return null;
        }
    }

    private MediaFile questionFile(String name) {
        Path path = questionsDir.resolve(name).normalize();
        if (sourceQuestions) return new MediaFile("questions/" + name, path, null);
        ClassPathResource resource = new ClassPathResource("questions/" + name);
        if (resource.exists()) return new MediaFile("questions/" + name, null, resource);
        return new MediaFile("questions/" + name, path, null);
    }

    private MediaFile resolveMedia(String logical) {
        if (logical == null || !logical.startsWith("/media/") || logical.contains("..") || logical.contains("\\")) {
            return null;
        }
        Path candidate = staticDir.resolve(logical.substring(1)).normalize();
        if (!candidate.startsWith(staticDir.normalize())) return null;
        if (sourceStatic) return new MediaFile(logical, candidate, null);
        ClassPathResource resource = new ClassPathResource("static" + logical);
        if (resource.exists()) return new MediaFile(logical, null, resource);
        return new MediaFile(logical, candidate, null);
    }

    private MediaFile resolveFrontend(String logical) {
        if (logical == null || logical.contains("..") || logical.contains("\\") || logical.startsWith("/")) {
            return null;
        }
        Path first = null;
        for (Path root : frontendRoots) {
            Path candidate = root.resolve(logical).normalize();
            if (!candidate.startsWith(root.normalize())) continue;
            if (first == null) first = candidate;
            if (Files.isRegularFile(candidate)) return new MediaFile(logical, candidate, null);
        }
        if (!sourceFrontend) {
            ClassPathResource resource = new ClassPathResource("static/" + logical);
            if (resource.exists()) return new MediaFile(logical, null, resource);
        }
        return first == null ? null : new MediaFile(logical, first, null);
    }

    private static List<Path> parseStaticLocations(String raw) {
        List<Path> out = new ArrayList<>();
        if (raw == null || raw.isBlank()) return out;
        for (String part : raw.split(",")) {
            String value = part.trim();
            if (!value.startsWith("file:")) continue;
            try {
                Path path = Path.of(URI.create(value));
                if (Files.isDirectory(path)) out.add(path.toAbsolutePath().normalize());
            } catch (RuntimeException ignored) {
                // Voce di static-locations non valida: si prova con le altre.
            }
        }
        return out;
    }

    private static String parentFolder(String relative) {
        int slash = relative.lastIndexOf('/');
        return slash < 0 ? "" : relative.substring(0, slash);
    }

    private static String safeLogical(String raw) {
        if (raw == null) return "";
        String value = raw.trim().replace('\\', '/');
        if (value.contains("..")) return "/media/[non-valido]";
        return value;
    }

    private static String safeRelative(String raw) {
        if (raw == null) return "";
        String value = raw.trim().replace('\\', '/').replaceAll("^/+", "");
        return value.contains("..") ? "[non-valido]" : value;
    }

    private static String normalize(String value) {
        return value == null ? "" : java.text.Normalizer.normalize(value.toLowerCase(Locale.ROOT),
                        java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "").replaceAll("[^a-z0-9]+", " ").trim();
    }

    private static String slugify(String value) {
        return normalize(value).replace(' ', '-');
    }

    private static String extension(String name) {
        int dot = name.lastIndexOf('.');
        return dot < 0 ? "" : name.substring(dot).toLowerCase(Locale.ROOT);
    }

    private static int countPresent(List<Item> items, String category, String idToken) {
        return (int) items.stream().filter(item -> item.category().equals(category)
                && "present".equals(item.status()) && item.id().contains(idToken)).count();
    }

    private static int countTotal(List<Item> items, String category, String idToken) {
        return (int) items.stream().filter(item -> item.category().equals(category)
                && item.id().contains(idToken)).count();
    }

    private static String summaryLine(Map<String, Integer> metrics, int anomalies, boolean ready, boolean stale) {
        String state = stale ? "DA RICONTROLLARE" : ready ? "PRONTO" : "NON PRONTO";
        int brani = metrics.getOrDefault("braniMusica", 0);
        int braniTot = metrics.getOrDefault("braniTotali", brani);
        int volti = metrics.getOrDefault("volti", 0);
        int voltiTot = metrics.getOrDefault("voltiTotali", volti);
        int audio = metrics.getOrDefault("audioPresenti", 0);
        int audioTot = metrics.getOrDefault("audioTotali", audio);
        return "Media: " + state + " \u00b7 " + brani + "/" + braniTot + " brani \u00b7 "
                + volti + "/" + voltiTot + " volti \u00b7 " + audio + "/" + audioTot
                + " audio \u00b7 " + anomalies + " anomalie di categoria";
    }

    private static String readVersion(Path root) {
        try {
            Path file = root.resolve("VERSION");
            if (Files.isRegularFile(file)) {
                String value = Files.readString(file, StandardCharsets.UTF_8).trim();
                if (!value.isEmpty()) return value;
            }
        } catch (IOException ignored) {
            // Versione non leggibile: si prova dal manifest.
        }
        Package pkg = MediaCheckService.class.getPackage();
        if (pkg != null && pkg.getImplementationVersion() != null
                && !pkg.getImplementationVersion().isBlank()) {
            return pkg.getImplementationVersion().trim();
        }
        return "sconosciuta";
    }

    private Map<String, String> fingerprintFiles() {
        Map<String, String> out = new LinkedHashMap<>();
        for (String name : REQUIRED_BANKS) {
            MediaFile file = questionFile(name);
            if (!file.exists()) {
                out.put(name, "assente");
                continue;
            }
            try {
                out.put(name, sha256(file.readString()));
            } catch (IOException error) {
                out.put(name, "illeggibile");
            }
        }
        return out;
    }

    private String fingerprintNow() {
        return aggregateFingerprint(fingerprintFiles());
    }

    private static String aggregateFingerprint(Map<String, String> fingerprints) {
        StringBuilder all = new StringBuilder();
        for (Map.Entry<String, String> entry : fingerprints.entrySet()) {
            all.append(entry.getKey()).append('=').append(entry.getValue()).append('\n');
        }
        return sha256(all.toString());
    }

    private static String sha256(String text) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(text.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception error) {
            return "";
        }
    }

    private static String resolveBaseUrl(String mediaBaseUrl, int serverPort, String serverAddress) {
        if (mediaBaseUrl != null && !mediaBaseUrl.isBlank()) {
            String value = mediaBaseUrl.trim();
            while (value.endsWith("/")) value = value.substring(0, value.length() - 1);
            return value;
        }
        String host = serverAddress == null || serverAddress.isBlank() || "0.0.0.0".equals(serverAddress)
                ? "127.0.0.1" : serverAddress.trim();
        return "http://" + host + ":" + serverPort;
    }

    private static UrlProbe httpProbe(String mediaBaseUrl, int serverPort, String serverAddress) {
        return new RealUrlProbe(resolveBaseUrl(mediaBaseUrl, serverPort, serverAddress));
    }

    static final class RealUrlProbe implements UrlProbe {
        private final String baseUrl;
        private final HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(2))
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();

        RealUrlProbe(String baseUrl) {
            this.baseUrl = baseUrl;
        }

        @Override
        public String baseUrl() {
            return baseUrl;
        }

        @Override
        public UrlCheck check(String logicalUrl) {
            String full = baseUrl + logicalUrl;
            try {
                HttpRequest head = HttpRequest.newBuilder(URI.create(full))
                        .timeout(Duration.ofSeconds(4))
                        .method("HEAD", HttpRequest.BodyPublishers.noBody()).build();
                HttpResponse<Void> response = client.send(head, HttpResponse.BodyHandlers.discarding());
                int status = response.statusCode();
                if (status >= 200 && status < 300) return new UrlCheck(true, status, "HEAD " + status);
                // HEAD può non essere supportato: si ripiega su GET reale.
                HttpRequest get = HttpRequest.newBuilder(URI.create(full))
                        .timeout(Duration.ofSeconds(5))
                        .GET().build();
                HttpResponse<Void> getResponse = client.send(get, HttpResponse.BodyHandlers.discarding());
                int getStatus = getResponse.statusCode();
                boolean ok = getStatus >= 200 && getStatus < 300;
                return new UrlCheck(ok, getStatus, (ok ? "GET " : "GET ") + getStatus);
            } catch (InterruptedException error) {
                Thread.currentThread().interrupt();
                return new UrlCheck(false, 0, "interrotto");
            } catch (Exception error) {
                return new UrlCheck(false, 0, error.getClass().getSimpleName() + ": " + error.getMessage());
            }
        }
    }

    private static final class NodePlaybackProbe implements PlaybackProbe {
        private final String baseUrl;

        NodePlaybackProbe(String mediaBaseUrl, int serverPort, String serverAddress) {
            this.baseUrl = resolveBaseUrl(mediaBaseUrl, serverPort, serverAddress);
        }

        @Override
        public PlaybackCheck check(Path root, boolean deep, List<String> urls, List<String> audioUrls) {
            Path script = root.resolve("scripts/kit/prova-riproduzione.mjs");
            if (!Files.isRegularFile(script)) {
                return new PlaybackCheck("NON_ESEGUITO", 0, 0, false, List.of(),
                        "Script Playwright assente: prova di riproduzione non eseguita");
            }
            try {
                JSONObject request = new JSONObject();
                request.put("baseUrl", baseUrl);
                request.put("deep", deep);
                request.put("urls", new JSONArray(urls));
                request.put("audioUrls", new JSONArray(audioUrls));
                Process process = new ProcessBuilder("node", script.toString(), "--json",
                        deep ? "--tutte" : "--campione")
                        .directory(root.toFile())
                        .redirectError(ProcessBuilder.Redirect.DISCARD)
                        .start();
                try (var stdin = process.getOutputStream()) {
                    stdin.write(request.toString().getBytes(StandardCharsets.UTF_8));
                }
                boolean ended = process.waitFor(120, TimeUnit.SECONDS);
                if (!ended) {
                    process.destroyForcibly();
                    return new PlaybackCheck("FALLITO", 0, 0, false, List.of("timeout"),
                            "Prova Playwright oltre il tempo massimo");
                }
                String out = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8).trim();
                if (out.isEmpty()) {
                    return new PlaybackCheck("FALLITO", 0, 0, false, List.of("uscita vuota"),
                            "Prova Playwright senza referto");
                }
                JSONObject json = new JSONObject(out);
                List<String> failures = new ArrayList<>();
                JSONArray failArray = json.optJSONArray("failures");
                for (int i = 0; failArray != null && i < failArray.length(); i++) {
                    failures.add(failArray.optString(i));
                }
                return new PlaybackCheck(
                        json.optString("status", "FALLITO"),
                        json.optInt("checked", 0),
                        json.optInt("failed", failures.size()),
                        json.optBoolean("autoplayBlocked", false),
                        List.copyOf(failures),
                        json.optString("message", ""));
            } catch (IOException error) {
                return new PlaybackCheck("NON_ESEGUITO", 0, 0, false, List.of(),
                        "Node/Playwright non disponibile: " + error.getMessage());
            } catch (InterruptedException error) {
                Thread.currentThread().interrupt();
                return new PlaybackCheck("FALLITO", 0, 0, false, List.of("interrotto"),
                        "Prova Playwright interrotta");
            } catch (RuntimeException error) {
                return new PlaybackCheck("FALLITO", 0, 0, false, List.of(error.getMessage() == null ? "errore" : error.getMessage()),
                        "Prova Playwright non riuscita: " + error.getMessage());
            }
        }
    }

    private static Path resolveRoot(String configured) {
        if (configured != null && !configured.isBlank()) {
            return Path.of(configured.trim()).toAbsolutePath().normalize();
        }
        Path base = Path.of(".").toAbsolutePath().normalize();
        List<Path> candidates = List.of(base, base.resolve("..").normalize(), base.resolve("../..").normalize());
        for (Path candidate : candidates) {
            if (Files.isDirectory(candidate.resolve("apps/backend/src/main/resources/questions"))) {
                return candidate;
            }
        }
        return base;
    }
}
