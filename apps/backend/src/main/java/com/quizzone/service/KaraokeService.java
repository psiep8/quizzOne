package com.quizzone.service;

import org.json.JSONArray;
import org.json.JSONObject;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;

/**
 * Banca del bonus Karaoke.
 *
 * <p>La banca sta in {@code questions/karaoke-bank.json} e ha almeno dieci
 * canzoni; la partita ne pesca cinque senza ripetizioni con un seed stabile
 * (l'id della partita), così lo stesso tavolo rivede le stesse manche anche
 * dopo un refresh o una pausa. I punti dipendono dalla posizione della manche
 * (100/150/200/250/300), non dalla canzone.</p>
 *
 * <p>I testi sincronizzati sono protetti dal diritto d'autore e restano fuori
 * dal repository: {@code scripts/bonus/scarica-testi.mjs} li scrive in
 * {@code questions/lyrics-bonus-it.json} (ignorato da git), che questo servizio
 * unisce alla banca. Se il file locale manca la manche arriva comunque con
 * titolo e audio, ma senza righe: la TV scrive «TESTO NON DISPONIBILE» e il
 * presentatore può lanciare lo script prima della serata.</p>
 *
 * <p>Per ogni brano la banca può avere {@code syncOffsetMs} (spostamento delle
 * righe, positivo = testo più tardi, negativo = testo prima) e
 * {@code syncVerified} (controllo oggettivo superato). Solo i brani con testo
 * pronto e {@code syncVerified=true} entrano in scaletta.</p>
 */
@Service
public class KaraokeService {

    /** Una riga sincronizzata: tempo relativo all'inizio della clip da 30s. */
    public record Line(int indice, int inizioMs, String testo) {
    }

    /** Una canzone della banca, senza punti: la posizione decide i punti. */
    public record Brano(int indice, String titolo, String artista, int anno, String file,
            int offsetMs, int syncOffsetMs, boolean syncVerified,
            boolean testiPronti, List<Line> righe, List<Line> risposte) {
    }

    /** Una manche pronta per la TV. */
    public record Manche(int manche, int punti, String titolo, String artista, int anno,
            String file, String albumCover, int offsetMs, int syncOffsetMs, boolean syncVerified,
            boolean testiPronti, List<Line> righe, List<Line> risposte) {
    }

    /** Punti della manche, dal primo all'ultimo posto della scaletta. */
    public static final List<Integer> PUNTI = List.of(100, 150, 200, 250, 300);

    /** Quante manche gioca una partita. */
    public static final int MANCHE_PER_PARTITA = 5;

    /** Limite ragionevole per la taratura a orecchio in regia. */
    private static final int MAX_SYNC_OFFSET_MS = 5_000;

    /** Stato del bonus per la lobby: quante canzoni hanno un testo completo. */
    public record Pronostico(int canzoni, int pronte, int minimo, boolean ok) {
    }

    /** Dal 2018 in poi: la banca deve avere canzoni recenti per il pubblico giovane. */
    private static final int ANNO_RECENTE = 2018;

    private final JSONObject bankRoot;
    private final JSONObject lyricsRoot;
    private final Path writableBank;
    private final LocalMediaBankService localMedia;
    private volatile List<Brano> banca;

    public KaraokeService() {
        this(readClasspathRoot("questions/karaoke-bank.json"),
                readClasspathRoot("questions/lyrics-bonus-it.json"),
                resolveWritableBank(), null);
    }

    /** Stessa banca media di Musica e Azzardo: copertine con gli stessi fallback. */
    @org.springframework.beans.factory.annotation.Autowired
    public KaraokeService(LocalMediaBankService localMedia) {
        this(readClasspathRoot("questions/karaoke-bank.json"),
                readClasspathRoot("questions/lyrics-bonus-it.json"),
                resolveWritableBank(), localMedia);
    }

    /** Costruttore per i test e per far leggere una banca locale da file. */
    KaraokeService(Path bankPath, Path lyricsPath) {
        this(readFileRoot(bankPath), readFileRoot(lyricsPath), bankPath, null);
    }

    /** Banca e testi da risorse esplicite (simulazione pre-serata). */
    KaraokeService(org.springframework.core.io.Resource bankResource,
            org.springframework.core.io.Resource lyricsResource, LocalMediaBankService localMedia) {
        this(readResourceRoot(bankResource), readResourceRoot(lyricsResource), null, localMedia);
    }

    private KaraokeService(JSONObject bankRoot, JSONObject lyricsRoot, Path writableBank,
            LocalMediaBankService localMedia) {
        this.bankRoot = bankRoot == null ? new JSONObject() : bankRoot;
        this.lyricsRoot = lyricsRoot == null ? new JSONObject() : lyricsRoot;
        this.writableBank = writableBank;
        this.localMedia = localMedia;
        this.banca = build(this.bankRoot, this.lyricsRoot);
    }

    private String coverUrl(String titolo, String artista) {
        if (localMedia == null) return null;
        return localMedia.findTrack(titolo, artista)
                .map(track -> localMedia.url(track.albumCover()))
                .orElse(null);
    }

    /** Tutta la banca, nell'ordine del file. */
    public List<Brano> banca() {
        return banca;
    }

    /**
     * Il bonus è giocabile solo se almeno cinque canzoni hanno il testo
     * sincronizzato e la sincronizzazione verificata: la lobby lo dichiara e
     * la scaletta lo salta, invece di arrivare in TV con «TESTO NON
     * DISPONIBILE» davanti al pubblico.
     */
    public Pronostico pronostico() {
        int pronte = (int) banca.stream()
                .filter(brano -> brano.testiPronti() && brano.syncVerified())
                .count();
        return new Pronostico(banca.size(), pronte, MANCHE_PER_PARTITA, pronte >= MANCHE_PER_PARTITA);
    }

    /**
     * Cinque manche senza ripetizioni, stabili per la stessa partita.
     *
     * @param seed id della partita (0 nelle demo)
     */
    public List<Manche> selezione(long seed) {
        List<Brano> attuali = banca;
        if (attuali.isEmpty()) return List.of();
        // Solo i brani con testo sincronizzato e syncVerified entrano in
        // scaletta: quelli da ascoltare a mano restano in banca ma fuori.
        List<Brano> cantabili = attuali.stream()
                .filter(brano -> brano.testiPronti() && brano.syncVerified())
                .toList();
        if (cantabili.isEmpty()) return List.of();
        List<Brano> mescolata = new ArrayList<>(cantabili);
        Collections.shuffle(mescolata, new Random(seed));

        int quante = Math.min(MANCHE_PER_PARTITA, mescolata.size());
        List<Brano> scelte = new ArrayList<>(mescolata.subList(0, quante));

        // Almeno una canzone recente: una serata senza brani del Duemila
        // lascerebbe fuori proprio il pubblico più giovane.
        boolean recente = scelte.stream().anyMatch((brano) -> brano.anno() >= ANNO_RECENTE);
        if (!recente) {
            Brano cambio = mescolata.stream()
                    .filter((brano) -> brano.anno() >= ANNO_RECENTE && !scelte.contains(brano))
                    .findFirst()
                    .orElse(null);
            if (cambio != null && !scelte.isEmpty()) scelte.set(scelte.size() - 1, cambio);
        }

        List<Manche> manches = new ArrayList<>();
        for (int index = 0; index < scelte.size(); index++) {
            Brano brano = scelte.get(index);
            manches.add(new Manche(
                    index + 1,
                    PUNTI.get(Math.min(index, PUNTI.size() - 1)),
                    brano.titolo(),
                    brano.artista(),
                    brano.anno(),
                    brano.file(),
                    coverUrl(brano.titolo(), brano.artista()),
                    brano.offsetMs(),
                    brano.syncOffsetMs(),
                    brano.syncVerified(),
                    brano.testiPronti(),
                    brano.righe(),
                    brano.risposte()));
        }
        return List.copyOf(manches);
    }

    /**
     * Taratura in regia: salva {@code syncOffsetMs} (e, se presente,
     * {@code syncVerified}) nel file della banca e aggiorna subito le righe
     * servite a TV e telefono.
     */
    public synchronized Brano saveSyncOffset(String titolo, int syncOffsetMs, Boolean syncVerified) {
        if (Math.abs(syncOffsetMs) > MAX_SYNC_OFFSET_MS) {
            throw new IllegalArgumentException("syncOffsetMs fuori intervallo: " + syncOffsetMs);
        }
        JSONArray rows = bankRows(bankRoot);
        if (rows == null) throw new IllegalArgumentException("banca Karaoke assente");
        String key = normalize(titolo);
        JSONObject row = null;
        for (int index = 0; index < rows.length(); index++) {
            JSONObject candidate = rows.optJSONObject(index);
            if (candidate != null && normalize(candidate.optString("titolo", "")).equals(key)) {
                row = candidate;
                break;
            }
        }
        if (row == null) throw new IllegalArgumentException("brano Karaoke non trovato: " + titolo);
        row.put("syncOffsetMs", syncOffsetMs);
        if (syncVerified != null) row.put("syncVerified", syncVerified);

        if (writableBank != null) {
            writeBank(bankRoot, writableBank);
        } else {
            throw new IllegalStateException(
                    "salvataggio sync disponibile solo in sviluppo: karaoke-bank.json non scrivibile");
        }
        this.banca = build(bankRoot, lyricsRoot);
        final String wanted = key;
        return banca.stream()
                .filter(brano -> normalize(brano.titolo()).equals(wanted))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("brano Karaoke non trovato: " + titolo));
    }

    private List<Brano> build(JSONObject root, JSONObject lyricsRoot) {
        JSONArray bank = bankRows(root);
        if (bank == null || bank.isEmpty()) {
            return List.of();
        }
        JSONArray local = lyricsRoot == null ? null : lyricsRoot.optJSONArray("manche");
        Map<String, JSONObject> lyricsByTitle = new LinkedHashMap<>();
        if (local != null) {
            for (int index = 0; index < local.length(); index++) {
                JSONObject row = local.optJSONObject(index);
                if (row == null) continue;
                lyricsByTitle.put(normalize(row.optString("titolo", "")), row);
            }
        }

        List<Brano> result = new ArrayList<>();
        for (int index = 0; index < bank.length(); index++) {
            JSONObject row = bank.optJSONObject(index);
            if (row == null) continue;
            String title = row.optString("titolo", "");
            // Il testo si cerca per titolo: la selezione rimescola le manche,
            // quindi il numero del file locale non vale più.
            JSONObject lyrics = lyricsByTitle.get(normalize(title));
            int syncOffset = row.optInt("syncOffsetMs", 0);
            boolean verified = row.optBoolean("syncVerified", false);

            List<Line> lines = lyrics == null
                    ? List.of()
                    : lines(lyrics.optJSONArray("righe"), syncOffset);
            List<Line> answers = lyrics == null
                    ? List.of()
                    : lines(lyrics.optJSONArray("righeCorrette"), 0);
            int offset = lyrics == null ? Math.max(0, row.optInt("offsetMs", 0))
                    : Math.max(0, lyrics.optInt("offsetMs", row.optInt("offsetMs", 0)));

            result.add(new Brano(
                    row.optInt("manche", index + 1),
                    title,
                    row.optString("artista", ""),
                    row.optInt("anno", 0),
                    row.optString("file", ""),
                    offset,
                    syncOffset,
                    verified,
                    !lines.isEmpty(),
                    lines,
                    answers));
        }
        return List.copyOf(result);
    }

    private List<Line> lines(JSONArray rows, int syncOffsetMs) {
        if (rows == null) return List.of();
        List<Line> result = new ArrayList<>();
        for (int index = 0; index < rows.length(); index++) {
            JSONObject row = rows.optJSONObject(index);
            if (row == null || row.optString("testo", "").isBlank()) continue;
            // Unico punto in cui syncOffsetMs sposta le righe: TV e telefono
            // leggono le stesse righe già corrette dal servizio.
            int inizio = Math.max(0, row.optInt("inizioMs", 0) + syncOffsetMs);
            result.add(new Line(
                    row.optInt("indice", index + 1),
                    inizio,
                    row.optString("testo", "")));
        }
        return List.copyOf(result);
    }

    private static JSONArray bankRows(JSONObject root) {
        if (root == null) return null;
        JSONArray rows = root.optJSONArray("canzoni");
        return rows != null ? rows : root.optJSONArray("manche");
    }

    private static JSONObject readClasspathRoot(String path) {
        ClassPathResource resource = new ClassPathResource(path);
        if (!resource.exists()) return null;
        return readResourceRoot(resource);
    }

    private static JSONObject readResourceRoot(org.springframework.core.io.Resource resource) {
        if (resource == null || !resource.exists()) return null;
        try (InputStream stream = resource.getInputStream()) {
            return new JSONObject(new String(stream.readAllBytes(), StandardCharsets.UTF_8));
        } catch (Exception ignored) {
            return null;
        }
    }

    private static JSONObject readFileRoot(Path path) {
        if (path == null || !Files.exists(path)) return null;
        try {
            return new JSONObject(Files.readString(path, StandardCharsets.UTF_8));
        } catch (Exception ignored) {
            return null;
        }
    }

    private static Path resolveWritableBank() {
        for (Path candidate : List.of(
                Path.of("src", "main", "resources", "questions", "karaoke-bank.json"),
                Path.of("apps", "backend", "src", "main", "resources", "questions", "karaoke-bank.json"))) {
            if (Files.isRegularFile(candidate) && Files.isWritable(candidate)) {
                return candidate.toAbsolutePath().normalize();
            }
        }
        try {
            ClassPathResource resource = new ClassPathResource("questions/karaoke-bank.json");
            if (resource.isFile()) {
                Path path = resource.getFile().toPath();
                if (Files.isRegularFile(path) && Files.isWritable(path)) {
                    return path.toAbsolutePath().normalize();
                }
            }
        } catch (Exception ignored) {
            // jar o risorsa non scrivibile: la taratura resta spenta in produzione
        }
        return null;
    }

    private static void writeBank(JSONObject root, Path target) {
        try {
            Path parent = target.toAbsolutePath().getParent();
            if (parent != null) Files.createDirectories(parent);
            Path temp = Files.createTempFile(parent, "karaoke-bank-", ".json");
            Files.writeString(temp, root.toString(2) + System.lineSeparator(), StandardCharsets.UTF_8);
            try {
                Files.move(temp, target, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
            } catch (Exception atomicFailed) {
                Files.move(temp, target, StandardCopyOption.REPLACE_EXISTING);
            }
            mirrorToClasspath(root, target);
        } catch (Exception error) {
            throw new IllegalStateException("banca Karaoke non scrivibile: " + error.getMessage(), error);
        }
    }

    /** In sviluppo la classe caricata viene da target/classes: aggiorna anche quella copia. */
    private static void mirrorToClasspath(JSONObject root, Path alreadyWritten) {
        try {
            ClassPathResource resource = new ClassPathResource("questions/karaoke-bank.json");
            if (!resource.isFile()) return;
            Path classpathCopy = resource.getFile().toPath().toAbsolutePath().normalize();
            if (classpathCopy.equals(alreadyWritten.toAbsolutePath().normalize())) return;
            if (!Files.isWritable(classpathCopy)) return;
            Files.writeString(classpathCopy, root.toString(2) + System.lineSeparator(), StandardCharsets.UTF_8);
        } catch (Exception ignored) {
            // la copia locale della banca non serve in produzione
        }
    }

    private String normalize(String value) {
        return QuestionHistoryService.normalize(value)
                .toLowerCase(Locale.ROOT);
    }
}
