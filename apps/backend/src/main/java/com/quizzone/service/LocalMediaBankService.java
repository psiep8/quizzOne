package com.quizzone.service;

import org.json.JSONArray;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.OptionalInt;
import java.util.Set;

/**
 * Banca media locale: canzoni, copertine e volti già dentro il backend.
 *
 * <p>L'indice è scritto da {@code scripts/generate-questions/generate_media.py}.
 * Quando il file esiste i round non chiamano più iTunes, TMDB o Wikipedia:
 * quello che non c'è nella banca resta vuoto e la TV mostra il segnaposto.
 * Così la serata funziona anche senza internet, non solo con una rete lenta.</p>
 */
@Service
public class LocalMediaBankService {

    /** Brano con anteprima e copertina già scaricate. */
    public record Track(String title, String artist, String year, String albumCover, String file) {
    }

    /**
     * Brano della banca Musica con i tag della serata: famiglia (`theme`) e
     * era reale di uscita, più la difficoltà usata per il mix del round.
     */
    /** I sei temi musicali: alimentano anche i temi d'epoca (mai Pubblicità o Colonne sonore). */
    private static final Set<String> MUSICAL_FAMILY_THEMES = Set.of(
            "Italiano", "Rock", "Dance & disco", "Pop", "Latino & tormentoni", "Rap & trap");

    public record TaggedTrack(String title, String artist, String year, String albumCover, String file,
            String theme, String era, String decade, String difficulty, double startAt,
            String work, String workKind, String campaign) {

        /** Opera del brano (film, serie, cartone): vuota fuori da «Colonne sonore». */
        public boolean hasWork() {
            return work != null && !work.isBlank();
        }

        /** Campagna dello spot (marca, soggetto, anno): solo in «Pubblicità». */
        public boolean hasCampaign() {
            return campaign != null && !campaign.isBlank();
        }
    }

    /** Volto con foto e testo biografico per gli indizi, tutto in locale. */
    public record Person(String name, String file, String description, String extract,
            String category) {
    }

    /**
     * Indizio della banca Celebrità: testo, livello (ampio o specifico) e fonte.
     * I quattro indizi di una persona arrivano già nell'ordine giusto, dal più
     * ampio al più specifico, e non contengono il nome.
     */
    public record Clue(String livello, String testo, String fonte, String tipo) {
    }

    private final List<Track> tracks = new ArrayList<>();
    private final Map<String, Person> people = new LinkedHashMap<>();
    private final Map<String, Track> tracksByKey = new LinkedHashMap<>();
    private final Map<String, Track> tracksByFile = new LinkedHashMap<>();
    private final List<TaggedTrack> taggedTracks = new ArrayList<>();
    private final Map<String, List<TaggedTrack>> tracksByTheme = new LinkedHashMap<>();
    private final Map<String, List<TaggedTrack>> tracksByEra = new LinkedHashMap<>();
    private final List<String> musicThemes = new ArrayList<>();
    private final Map<String, List<Clue>> cluesByName = new LinkedHashMap<>();
    private final Map<String, Integer> ambitoByName = new LinkedHashMap<>();
    private final Map<String, String> sottoAmbitoByName = new LinkedHashMap<>();
    private final List<String> namesWithClues = new ArrayList<>();
    private final String configuredBaseUrl;
    private final Resource mediaResource;
    private final Resource musicThemesResource;
    private final Resource cluesResource;

    @Autowired
    public LocalMediaBankService(
            @Value("${game.media-base-url:}") String mediaBaseUrl,
            @Value("${game.media-index:classpath:questions/media-it.json}") Resource mediaResource) {
        this(mediaBaseUrl, mediaResource,
                new ClassPathResource("questions/music-themes.json"),
                new ClassPathResource("questions/celebrita-indizi.json"));
    }

    /** Stesse regole di caricamento, con risorse esplicite (simulazione e test). */
    LocalMediaBankService(String mediaBaseUrl, Resource mediaResource,
            Resource musicThemesResource, Resource cluesResource) {
        this.configuredBaseUrl = mediaBaseUrl == null ? "" : mediaBaseUrl.trim();
        this.mediaResource = mediaResource;
        this.musicThemesResource = musicThemesResource;
        this.cluesResource = cluesResource;
        load();
    }

    public boolean hasTracks() {
        return !tracks.isEmpty() || !taggedTracks.isEmpty();
    }

    public boolean hasPeople() {
        return !people.isEmpty();
    }

    public List<Track> tracks() {
        return List.copyOf(tracks);
    }

    /** Banca Musica taggata (music-themes.json): vuota se il file non c'è. */
    public boolean hasMusicThemes() {
        return !taggedTracks.isEmpty();
    }

    public List<TaggedTrack> taggedTracks() {
        return List.copyOf(taggedTracks);
    }

    /** Gli undici temi della serata, nell'ordine dichiarato dal file. */
    public List<String> musicThemes() {
        return List.copyOf(musicThemes);
    }

    /** Brani di una famiglia (Italiano, Rock, Dance & disco, …). */
    public List<TaggedTrack> byTheme(String theme) {
        return List.copyOf(tracksByTheme.getOrDefault(theme, List.of()));
    }

    /** Brani di un'era (Anni '70-'80, Anni '90-2000, Anni 2010-oggi). */
    public List<TaggedTrack> byEra(String era) {
        return List.copyOf(tracksByEra.getOrDefault(era, List.of()));
    }

    /**
     * I quattro indizi della banca (già senza nome e con la fonte). Lista vuota
     * quando la persona non è nella banca: in quel caso restano gli indizi
     * ricavati dalla biografia locale.
     */
    public List<Clue> clues(String name) {
        String key = QuestionHistoryService.normalize(name);
        if (key.isBlank()) {
            return List.of();
        }
        return cluesByName.getOrDefault(key, List.of());
    }

    /**
     * Tutti i nomi con quattro indizi, nell'ordine del file: è il pool dei volti
     * per la manche IMAGE_BLUR, non solo chi ha una foto scaricata.
     */
    public List<String> namesWithClues() {
        return List.copyOf(namesWithClues);
    }

    public Optional<Person> person(String name) {
        String key = QuestionHistoryService.normalize(name);
        if (key.isBlank()) {
            return Optional.empty();
        }
        return Optional.ofNullable(people.get(key));
    }

    /**
     * Ambito primario dichiarato nella banca indizi (1–4), indipendente dalla
     * foto: resta disponibile anche in un clone senza {@code media-it.json}.
     */
    public OptionalInt ambito(String name) {
        String key = QuestionHistoryService.normalize(name);
        Integer ambito = key.isBlank() ? null : ambitoByName.get(key);
        return ambito == null ? OptionalInt.empty() : OptionalInt.of(ambito);
    }

    /** Sotto-ambito primario (arte, cinema, sport, …) della stessa banca. */
    public String sottoAmbito(String name) {
        String key = QuestionHistoryService.normalize(name);
        return key.isBlank() ? "" : sottoAmbitoByName.getOrDefault(key, "");
    }

    /**
     * Cerca il brano della domanda. iTunes aggiunge spesso sottotitoli tra
     * parentesi ("Imagine (Remastered)"), quindi dopo l'uguaglianza esatta si
     * accetta anche un titolo che inizia con quello cercato.
     */
    public Optional<Track> findTrack(String title, String artist) {
        String cleanTitle = QuestionHistoryService.normalize(title);
        String cleanArtist = QuestionHistoryService.normalize(artist);
        if (cleanTitle.isBlank()) {
            return Optional.empty();
        }

        Track exact = tracksByKey.get(cleanTitle + "|" + cleanArtist);
        if (exact != null) {
            return Optional.of(exact);
        }
        for (TaggedTrack tagged : taggedTracks) {
            if (QuestionHistoryService.normalize(tagged.title()).equals(cleanTitle)
                    && QuestionHistoryService.normalize(tagged.artist()).equals(cleanArtist)) {
                return Optional.of(asTrack(tagged));
            }
        }

        for (Track track : tracks) {
            if (matches(track.title(), track.artist(), cleanTitle, cleanArtist)) {
                return Optional.of(track);
            }
        }
        // La banca temi versionata contiene molti più brani di media-it:
        // anche le domande Azzardo possono usare audio e copertina locali.
        for (TaggedTrack tagged : taggedTracks) {
            if (matches(tagged.title(), tagged.artist(), cleanTitle, cleanArtist)) {
                return Optional.of(asTrack(tagged));
            }
        }

        // Nessun ripiego sul solo titolo: una cover di un altro artista non
        // è la canzone della domanda. Meglio la manche senza audio.
        return Optional.empty();
    }

    private static boolean matches(String title, String artist, String cleanTitle, String cleanArtist) {
        String trackTitle = QuestionHistoryService.normalize(title);
        boolean sameTitle = trackTitle.equals(cleanTitle)
                || trackTitle.startsWith(cleanTitle + " ")
                || cleanTitle.startsWith(trackTitle + " ");
        if (!sameTitle) {
            return false;
        }
        String trackArtist = QuestionHistoryService.normalize(artist);
        return cleanArtist.isBlank()
                || trackArtist.contains(cleanArtist)
                || cleanArtist.contains(trackArtist);
    }

    private static Track asTrack(TaggedTrack track) {
        return new Track(track.title(), track.artist(), track.year(), track.albumCover(), track.file());
    }

    /**
     * URL servibile del file locale. Senza MEDIA_BASE_URL si torna il percorso
     * relativo (`/media/...`): lo risolve il client sulla propria origine, così
     * telefono e TV usano lo stesso indirizzo con cui hanno aperto l'app.
     * Un URL assoluto ricavato dalla richiesta sarebbe 127.0.0.1 quando la
     * chiamata passa dal proxy del dev-server, e dai telefoni non si sente nulla.
     */
    public String url(String file) {
        if (file == null || file.isBlank()) {
            return null;
        }
        if (file.startsWith("http://") || file.startsWith("https://")) {
            return file;
        }
        String path = file.startsWith("/") ? file : "/" + file;
        // Una copertina non presente nel pacchetto non diventa un URL rotto:
        // la TV mostra il fallback grafico senza una richiesta 404 in console.
        if (path.startsWith("/media/covers/") && !new ClassPathResource("static" + path).exists()) {
            return null;
        }
        return configuredBaseUrl.isBlank() ? path : configuredBaseUrl + path;
    }

    private void load() {
        Resource resource = this.mediaResource;
        if (!resource.exists()) {
            // L'indice media è locale e non versionato: indizi e temi sono
            // versionati e devono restare disponibili anche in un clone pulito.
            loadMusicThemes();
            loadClues();
            return;
        }
        boolean mediaLoaded = false;
        try (InputStream stream = resource.getInputStream()) {
            JSONObject root = new JSONObject(new String(stream.readAllBytes(), StandardCharsets.UTF_8));

            JSONArray music = root.optJSONArray("music");
            if (music != null) {
                for (int index = 0; index < music.length(); index++) {
                    JSONObject item = music.optJSONObject(index);
                    if (item == null || item.optString("file", "").isBlank()) {
                        continue;
                    }
                    Track track = new Track(
                            item.optString("title", ""),
                            item.optString("artist", ""),
                            item.optString("year", ""),
                            item.optString("albumCover", null),
                            item.optString("file", ""));
                    tracks.add(track);
                    tracksByKey.putIfAbsent(
                            QuestionHistoryService.normalize(track.title()) + "|"
                                    + QuestionHistoryService.normalize(track.artist()),
                            track);
                    tracksByFile.put(track.file(), track);
                }
            }

            JSONArray persons = root.optJSONArray("people");
            if (persons != null) {
                for (int index = 0; index < persons.length(); index++) {
                    JSONObject item = persons.optJSONObject(index);
                    if (item == null || item.optString("file", "").isBlank()) {
                        continue;
                    }
                    Person person = new Person(
                            item.optString("name", ""),
                            item.optString("file", ""),
                            item.optString("description", ""),
                            item.optString("extract", ""),
                            item.optString("category", ""));
                    people.put(QuestionHistoryService.normalize(person.name()), person);
                }
            }

            mediaLoaded = true;
        } catch (Exception error) {
            System.out.println("⚠️ Banca media locale illeggibile (" + error.getMessage()
                    + "): restano indizi e temi versionati.");
        }
        loadMusicThemes();
        loadClues();
        if (mediaLoaded) {
            System.out.println("Banca media locale: " + tracks.size() + " brani, "
                    + taggedTracks.size() + " taggati per la Musica, "
                    + people.size() + " volti, " + cluesByName.size() + " persone con quattro indizi.");
        }
    }

    /**
     * Banca Musica: gli undici temi e i brani taggati dal generatore
     * `scripts/banche/tagga-musica.mjs`. La copertina arriva dall'indice media,
     * così il tema non duplica i dati del download.
     */
    private void loadMusicThemes() {
        Resource resource = musicThemesResource;
        if (resource == null || !resource.exists()) {
            System.out.println("Banca Musica assente (music-themes.json): si usa il ripiego a brano singolo.");
            return;
        }
        try (InputStream stream = resource.getInputStream()) {
            JSONObject root = new JSONObject(new String(stream.readAllBytes(), StandardCharsets.UTF_8));
            JSONArray declared = root.optJSONArray("themes");
            for (int index = 0; declared != null && index < declared.length(); index++) {
                String theme = declared.optString(index, "").trim();
                if (!theme.isBlank()) {
                    musicThemes.add(theme);
                }
            }
            JSONArray rows = root.optJSONArray("tracks");
            for (int index = 0; rows != null && index < rows.length(); index++) {
                JSONObject item = rows.optJSONObject(index);
                if (item == null) {
                    continue;
                }
                String file = item.optString("file", "").trim();
                if (file.isBlank()) {
                    continue;
                }
                Track media = tracksByFile.get(file);
                // La copertina arriva dall'indice media quando c'è; sui cloni
                // puliti l'indice non è versionato, quindi vale il percorso
                // scritto nella banca temi.
                String albumCover = media != null && media.albumCover() != null
                        && !media.albumCover().isBlank()
                        ? media.albumCover()
                        : item.optString("albumCover", "").trim();
                TaggedTrack track = new TaggedTrack(
                        item.optString("title", media == null ? "" : media.title()),
                        item.optString("artist", media == null ? "" : media.artist()),
                        item.optString("year", media == null ? "" : media.year()),
                        albumCover.isBlank() ? null : albumCover,
                        file,
                        item.optString("theme", ""),
                        item.optString("era", ""),
                        item.optString("decade", ""),
                        item.optString("difficulty", ""),
                        // M-05: punto di partenza opzionale della clip. Zero se
                        // il brano non ne ha bisogno; nessun effetto sull'audio.
                        Math.max(0, item.optDouble("startAt", 0)),
                        // T-5: l'opera del tema «Colonne sonore» (film, serie,
                        // cartone). Negli altri temi i campi non ci sono.
                        item.optString("work", "").trim(),
                        item.optString("workKind", "").trim(),
                        // F-2: la campagna è la soluzione del tema Pubblicità.
                        item.optString("campaign", "").trim());
                taggedTracks.add(track);
                tracksByTheme.computeIfAbsent(track.theme(), key -> new ArrayList<>()).add(track);
                // I temi d'epoca pescano solo dai temi musicali: Pubblicità e
                // Colonne sonore restano nei loro round dedicati.
                if (!track.era().isBlank() && MUSICAL_FAMILY_THEMES.contains(track.theme())) {
                    tracksByEra.computeIfAbsent(track.era(), key -> new ArrayList<>()).add(track);
                }
            }
        } catch (Exception error) {
            System.out.println("⚠️ Banca Musica illeggibile (" + error.getMessage()
                    + "): si usa il ripiego a brano singolo.");
        }
    }

    /**
     * Banca degli indizi, versionata: quattro indizi per persona, ognuno con il
     * livello e la fonte. Se il file manca si continua con gli indizi ricavati
     * dalla biografia, come prima.
     */
    private void loadClues() {
        Resource resource = cluesResource;
        if (resource == null || !resource.exists()) {
            return;
        }
        try (InputStream stream = resource.getInputStream()) {
            JSONObject root = new JSONObject(new String(stream.readAllBytes(), StandardCharsets.UTF_8));
            JSONArray persone = root.optJSONArray("persone");
            if (persone == null) {
                return;
            }
            for (int index = 0; index < persone.length(); index++) {
                JSONObject persona = persone.optJSONObject(index);
                if (persona == null) continue;
                String name = persona.optString("nome", "").trim();
                JSONArray indizi = persona.optJSONArray("indizi");
                if (name.isBlank() || indizi == null || indizi.length() != 4) {
                    continue;
                }
                List<Clue> list = new ArrayList<>(4);
                for (int clueIndex = 0; clueIndex < indizi.length(); clueIndex++) {
                    JSONObject item = indizi.optJSONObject(clueIndex);
                    if (item == null) continue;
                    String testo = item.optString("testo", "").trim();
                    if (testo.isBlank()) continue;
                    list.add(new Clue(item.optString("livello", ""), testo, item.optString("fonte", ""), item.optString("tipo", "")));
                }
                if (list.size() == 4) {
                    String key = QuestionHistoryService.normalize(name);
                    cluesByName.put(key, List.copyOf(list));
                    namesWithClues.add(name);
                    int ambito = persona.optInt("ambito", 0);
                    if (ambito >= 1 && ambito <= 4) {
                        ambitoByName.put(key, ambito);
                    }
                    sottoAmbitoByName.put(key, persona.optString("sottoAmbito", "").trim());
                }
            }
        } catch (Exception error) {
            System.out.println("⚠️ Banca indizi illeggibile (" + error.getMessage() + "): si usano gli indizi dalla biografia.");
        }
    }

}
