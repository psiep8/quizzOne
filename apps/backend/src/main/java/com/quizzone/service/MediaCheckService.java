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
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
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
            Map<String, Integer> metrics) {

        public static Result running() {
            return new Result("RUNNING", System.currentTimeMillis(), false, 0, 0, 0, "giallo", false,
                    List.of(), List.of(), List.of(), List.of(), List.of(), Map.of());
        }

        public static Result empty() {
            return new Result("IDLE", 0L, false, 0, 0, 0, "giallo", false,
                    List.of(), List.of("Controllo non ancora eseguito"), List.of(), List.of(), List.of(), Map.of());
        }
    }

    private static final long CACHE_TTL_MS = 5_000L;

    private final Path root;
    private final Path questionsDir;
    private final Path staticDir;
    private final List<Path> frontendRoots;
    private final boolean sourceQuestions;
    private final boolean sourceStatic;
    private final boolean sourceFrontend;
    private final boolean defaultDeep;
    private volatile Result lastResult;
    private volatile boolean running;

    @Autowired
    public MediaCheckService(@Value("${game.media-check.root:}") String configuredRoot,
            @Value("${spring.web.resources.static-locations:}") String staticLocations) {
        this(resolveRoot(configuredRoot), false, parseStaticLocations(staticLocations));
    }

    MediaCheckService(Path root, boolean defaultDeep) {
        this(root, defaultDeep, List.of());
    }

    MediaCheckService(Path root, boolean defaultDeep, List<Path> extraFrontendRoots) {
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
        return compute(deep || defaultDeep);
    }

    /**
     * Avvia il controllo in background e restituisce subito lo stato. Se un
     * controllo è già in corso non ne avvia un altro; senza {@code refresh}
     * riusa l'ultimo risultato dello stesso tipo per qualche secondo.
     */
    public synchronized Result check(boolean deep, boolean refresh) {
        if (running) {
            return Result.running();
        }
        Result last = lastResult;
        if (!refresh && last != null && last.deep() == deep && "DONE".equals(last.status())
                && System.currentTimeMillis() - last.checkedAt() < CACHE_TTL_MS) {
            return last;
        }
        running = true;
        CompletableFuture.runAsync(() -> {
            try {
                lastResult = compute(deep);
            } catch (RuntimeException error) {
                lastResult = new Result("ERROR", System.currentTimeMillis(), deep, 0, 0, 0, "rosso", false,
                        List.of(), List.of("Controllo non riuscito: " + error.getMessage()),
                        List.of(), List.of(), List.of(), Map.of());
            } finally {
                running = false;
            }
        });
        return Result.running();
    }

    public Result snapshot() {
        if (running) return Result.running();
        return lastResult == null ? Result.empty() : lastResult;
    }

    public Path root() {
        return root;
    }

    private Result compute(boolean deep) {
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

        List<Item> missing = items.stream().filter(item -> !"present".equals(item.status())).toList();
        Map<String, int[]> counts = new LinkedHashMap<>();
        for (Item item : items) {
            int[] row = counts.computeIfAbsent(item.category(), key -> new int[2]);
            row[0]++;
            if ("present".equals(item.status())) row[1]++;
        }

        List<String> verdictIssues = new ArrayList<>();
        verdictIssues.addAll(verdictIssues(parsed, missing, extraVerdict, people, playableKaraoke));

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
        metrics.put("volti", people.withPhoto());
        metrics.put("indizi", people.withClues());
        metrics.put("testiKaraoke", countPresent(items, CAT_KARAOKE, "lyrics:"));
        metrics.put("canzoniKaraoke", playableKaraoke);
        metrics.put("chunkMappa", countPresent(items, CAT_CACCIA, ":chunk:"));
        metrics.put("personaggiMappa", countPresent(items, CAT_CACCIA, ":personaggio:"));
        metrics.put("loop", countPresent(items, CAT_LOOP_SUONI, "loop:"));
        metrics.put("suoni", countPresent(items, CAT_LOOP_SUONI, "suono:"));
        return new Result("DONE", System.currentTimeMillis(), deep, total, present, missing.size(),
                light, ready, categories, List.copyOf(verdictIssues), List.copyOf(missing),
                List.copyOf(orphans), List.copyOf(commands), Map.copyOf(metrics));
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
            if (!cover.isEmpty()) {
                String coverDisplay = safeLogical(cover);
                String coverId = "music:" + i + ":cover";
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
            if (valid >= 4) {
                withClues++;
            } else {
                items.add(new Item("indizi:" + i, CAT_INDOVINA_CHI, "IMAGE_BLUR", name,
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
            if (hasText && Boolean.TRUE.equals(lyricAudio.get(titleKey))
                    && "present".equals(clipItem.status()) && counted.add(titleKey)) {
                playable++;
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
        if (deep && AUDIO_EXT.equals(allowedExt) && file.path() != null && isDurationAnomalous(file.path())) {
            return new Item(id, category, game, title, display, "missing", "durata_anomala");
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
