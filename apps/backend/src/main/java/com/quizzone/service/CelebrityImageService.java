package com.quizzone.service;

import org.json.JSONObject;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

@Service
public class CelebrityImageService {

    private static final String WIKI_SUMMARY_URL =
            "https://%s.wikipedia.org/api/rest_v1/page/summary/%s";

    /**
     * Nomi ambigui: la voce semplice è un'altra persona o una disambigua.
     * Achille Lauro, per esempio, senza il titolo qualificato restituisce il
     * politico e non il cantante, quindi nessuna foto utile.
     */
    private static final Map<String, String> WIKI_TITLES = Map.ofEntries(
            Map.entry("carlo conti", "Carlo Conti (conduttore televisivo)"),
            Map.entry("madonna", "Madonna (cantante)"),
            Map.entry("annalisa", "Annalisa (cantante)"),
            Map.entry("adele", "Adele (cantante)"),
            Map.entry("elisa", "Elisa (cantante 1977)"),
            Map.entry("amadeus", "Amadeus (conduttore televisivo)"),
            Map.entry("zucchero", "Zucchero Fornaciari"),
            Map.entry("blanco", "Blanco (cantante)"),
            Map.entry("ultimo", "Ultimo (cantautore)"),
            Map.entry("giorgia", "Giorgia (cantante 1971)"),
            Map.entry("salmo", "Salmo (rapper)"),
            Map.entry("rosalia", "Rosalía (cantante)"),
            Map.entry("tom holland", "Tom Holland (attore)"),
            Map.entry("achille lauro", "Achille Lauro (cantante)"),
            Map.entry("alessandro borghi", "Alessandro Borghi (attore)"),
            Map.entry("novak djokovic", "Novak Đoković"));

    /** Titolo Wikipedia per un nome: quello qualificato quando serve. */
    private static String wikiTitle(String celebrityName) {
        String key = Normalizer.normalize(String.valueOf(celebrityName), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT)
                .trim();
        return WIKI_TITLES.getOrDefault(key, celebrityName);
    }

    private final RestTemplate restTemplate;
    private final Map<String, Optional<WikiSummary>> summaries = new ConcurrentHashMap<>();

    /**
     * Riepilogo pubblico della voce: la foto e le frasi biografiche arrivano
     * dalla stessa chiamata, così non servono chiavi TMDB o Pexels.
     */
    public record WikiSummary(String imageUrl, String description, String extract,
                              int imageWidth, int imageHeight) {
    }

    public CelebrityImageService(RestTemplate restTemplate) {
        this.restTemplate = restTemplate;
    }

    /**
     * Foto della celebrità da Wikipedia. Restituisce null se la voce non ha
     * un'immagine: meglio il segnaposto con l'iniziale che la foto di un'altra
     * persona presa da un archivio generico.
     */
    public String getReliableImageUrl(String celebrityName) {
        return summary(celebrityName)
                .map(WikiSummary::imageUrl)
                .filter(url -> url != null && !url.isBlank())
                .orElse(null);
    }

    /**
     * Frasi già ripulite dal nome: vanno mostrate una alla volta come indizi.
     * La descrizione breve viene prima, poi le frasi biografiche.
     */
    public List<String> getClues(String celebrityName) {
        if (celebrityName == null || celebrityName.isBlank()) {
            return List.of();
        }
        return summary(celebrityName)
                .map(found -> cluesFrom(celebrityName, found))
                .orElse(List.of());
    }

    /** Riepilogo con cache: la stessa celebrità non chiama Wikipedia due volte. */
    public Optional<WikiSummary> summary(String celebrityName) {
        if (celebrityName == null || celebrityName.isBlank()) {
            return Optional.empty();
        }
        String key = QuestionHistoryService.normalize(celebrityName);
        Optional<WikiSummary> cached = summaries.get(key);
        if (cached != null) {
            return cached;
        }

        Optional<WikiSummary> found = fetch("it", celebrityName);
        if (found.isEmpty()) {
            found = fetch("en", celebrityName);
        }
        // Solo i successi restano in cache: se la rete era giù al primo
        // tentativo, la domanda successiva può riprovare.
        if (found.isPresent()) {
            summaries.put(key, found);
        }
        return found;
    }

    private Optional<WikiSummary> fetch(String language, String celebrityName) {
        try {
            String page = URLEncoder.encode(wikiTitle(celebrityName).replace(' ', '_'), StandardCharsets.UTF_8)
                    .replace("+", "_");
            String url = String.format(WIKI_SUMMARY_URL, language, page);

            ResponseEntity<String> response = restTemplate.getForEntity(url, String.class);
            if (!response.getStatusCode().is2xxSuccessful() || response.getBody() == null) {
                return Optional.empty();
            }

            JSONObject json = new JSONObject(response.getBody());
            if ("disambiguation".equalsIgnoreCase(json.optString("type"))) {
                return Optional.empty();
            }

            String imageUrl = null;
            int imageWidth = 0;
            int imageHeight = 0;
            // Le misure arrivano con la stessa risposta della foto: sono quelle
            // che permettono alla TV di riservare subito la cornice giusta.
            JSONObject thumbnail = json.optJSONObject("thumbnail");
            if (thumbnail != null) {
                imageUrl = thumbnail.optString("source", null);
                imageWidth = thumbnail.optInt("width", 0);
                imageHeight = thumbnail.optInt("height", 0);
            }
            if (imageUrl == null || imageUrl.isBlank()) {
                JSONObject original = json.optJSONObject("originalimage");
                if (original != null) {
                    imageUrl = original.optString("source", null);
                    imageWidth = original.optInt("width", 0);
                    imageHeight = original.optInt("height", 0);
                }
            }

            String description = json.optString("description", "");
            String extract = json.optString("extract", "");
            if ((imageUrl == null || imageUrl.isBlank())
                    && description.isBlank() && extract.isBlank()) {
                return Optional.empty();
            }

            return Optional.of(new WikiSummary(
                    imageUrl == null ? "" : imageUrl,
                    description,
                    extract,
                    imageWidth,
                    imageHeight));
        } catch (Exception ignored) {
            return Optional.empty();
        }
    }

    /**
     * Indizi dalla banca locale: stesso taglio di quelli di Wikipedia, ma
     * senza chiamate di rete. La banca li salva insieme alla foto.
     */
    public List<String> cluesFromLocal(String celebrityName, String description, String extract) {
        return cluesFrom(celebrityName, new WikiSummary("",
                description == null ? "" : description,
                extract == null ? "" : extract,
                0, 0));
    }

    private List<String> cluesFrom(String celebrityName, WikiSummary summary) {
        LinkedHashSet<String> clues = new LinkedHashSet<>();
        addClue(clues, summary.description(), celebrityName);

        String extract = summary.extract();
        if (extract != null && !extract.isBlank()) {
            for (String sentence : extract.split("(?<=[.!?])\\s+")) {
                // F-18: la prima frase di solito è «Nome è un attore…». Si
                // tiene il predicato dopo «è» e si butta il nome, invece di
                // scartare tutta la frase: gli indizi arrivano a quattro.
                addClue(clues, predicateOf(sentence, celebrityName), celebrityName);
                if (clues.size() >= 8) {
                    break;
                }
            }
        }

        addDerivedClues(clues, celebrityName, summary.description());
        return List.copyOf(clues);
    }

    /**
     * Se la frase nomina la celebrità, restituisce solo ciò che segue «è»:
     * «Sophia Loren, pseudonimo di …, è un'attrice italiana» diventa
     * «Un'attrice italiana», senza nome né nome di nascita.
     */
    private String predicateOf(String sentence, String celebrityName) {
        boolean namesHerself = sentence.toLowerCase(Locale.ROOT)
                .contains(celebrityName.toLowerCase(Locale.ROOT))
                || revealsName(sentence, celebrityName);
        if (!namesHerself) return sentence;

        String lower = sentence.toLowerCase(Locale.ROOT);
        int verb = lower.indexOf(" è ");
        if (verb < 0) return sentence;
        String predicate = sentence.substring(verb + 3).trim();
        if (predicate.isEmpty()) return sentence;
        return Character.toUpperCase(predicate.charAt(0)) + predicate.substring(1);
    }

    /**
     * F-18: con una biografia di una sola frase gli indizi restano due. Si
     * aggiungono dati già presenti nella banca (anno di nascita, iniziali,
     * numero di parole del nome), così il contatore arriva almeno a quattro.
     */
    private void addDerivedClues(Set<String> clues, String celebrityName, String description) {
        if (clues.size() >= 4) return;

        if (description != null) {
            java.util.regex.Matcher year = Pattern.compile("\\b(19|20)\\d{2}\\b").matcher(description);
            if (year.find()) {
                addClue(clues, "Classe " + year.group() + ".", celebrityName);
            }
        }
        if (clues.size() >= 4) return;

        String[] parts = celebrityName.trim().split("\\s+");
        StringBuilder initials = new StringBuilder();
        for (String part : parts) {
            if (part.isBlank() || NAME_PARTICLES.contains(part.toLowerCase(Locale.ROOT))) continue;
            if (initials.length() > 0) initials.append(". ");
            initials.append(Character.toUpperCase(part.charAt(0)));
        }
        if (initials.length() > 0) {
            addClue(clues, "Iniziali: " + initials + ".", celebrityName);
        }
        if (clues.size() >= 4) return;

        if (!parts[0].isBlank()) {
            addClue(clues, "Il nome inizia con la lettera "
                    + Character.toUpperCase(parts[0].charAt(0)) + ".", celebrityName);
        }
        if (clues.size() >= 4) return;

        addClue(clues, "Nome e cognome: " + parts.length + " parole.", celebrityName);
    }

    private void addClue(Set<String> clues, String raw, String celebrityName) {
        if (raw == null || raw.isBlank()) {
            return;
        }
        String clue = raw
                .replaceAll("(?i)" + Pattern.quote(celebrityName), " ")
                .replaceAll("\\([^)]*\\)", " ")
                .replaceAll("\\s+", " ")
                .replaceAll("^[\\s,;:–—-]+", "")
                .replaceAll("[\\s,;:–—-]+$", "")
                .trim();

        if (clue.length() < 12 || clue.equalsIgnoreCase(celebrityName)
                || revealsName(clue, celebrityName)) {
            return;
        }
        if (clue.length() > 180) {
            clue = clue.substring(0, 177).trim() + "…";
        }
        clues.add(clue);
    }

    /** Particelle che da sole non identificano la persona. */
    private static final Set<String> NAME_PARTICLES = Set.of(
            "de", "del", "della", "di", "da", "dos", "du", "la", "le",
            "van", "von", "jr", "sr", "ii", "iii", "iv");

    /**
     * Il nome intero viene già rimosso, ma una frase che cita solo il cognome
     * («Jackson ha vinto…») svelerebbe comunque la risposta: va scartata.
     */
    private static boolean revealsName(String text, String celebrityName) {
        if (text == null || text.isBlank() || celebrityName == null || celebrityName.isBlank()) {
            return false;
        }
        String haystack = fold(text);
        for (String token : fold(celebrityName).split("[^\\p{L}0-9]+")) {
            // Anche i nomi corti («Tom», «Bob», «Lee») svelano la risposta:
            // vanno controllati come gli altri, non solo quelli da 4 lettere.
            if (token.length() < 3 || NAME_PARTICLES.contains(token)) {
                continue;
            }
            if (Pattern.compile("(?<!\\p{L})" + Pattern.quote(token) + "(?!\\p{L})")
                    .matcher(haystack).find()) {
                return true;
            }
        }
        return false;
    }

    private static String fold(String value) {
        return Normalizer.normalize(value, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT);
    }
}
