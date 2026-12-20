package com.quizzone.service;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * NF-07: regole deterministiche per capire se due domande sono la stessa cosa
 * o sono collegate. Nessun servizio esterno: solo testo normalizzato.
 *
 * <p>La stessa classe è usata da tutti i generatori (Quiz, Azzardo, Ultima
 * spiaggia, Tennis, Cavallo, Arena, Timeline) e dal controllo di estrazione.
 * Le soglie sono costanti pubbliche coperte da test.</p>
 */
public final class QuestionConnections {

    /** Similarità Jaccard minima fra i token-set delle due domande. */
    public static final double JACCARD_THRESHOLD = 0.60;
    /** Similarità Jaccard minima fra i trigrammi delle due domande. */
    public static final double TRIGRAM_THRESHOLD = 0.90;
    /** Entità distintive comuni minime per considerare due domande collegate. */
    public static final int MIN_SHARED_ENTITIES = 2;
    /** Sotto questa lunghezza un numero non è un'entità distintiva (salvo anni a 3 cifre). */
    public static final int MIN_NUMBER_ENTITY_DIGITS = 3;

    private static final Set<String> STOPWORDS = Set.copyOf(List.of(
            "a", "ad", "al", "allo", "alla", "ai", "agli", "alle", "con", "col", "coi", "da", "dal", "dallo", "dalla",
            "dai", "dagli", "dalle", "di", "del", "dello", "della", "dei", "degli", "delle", "e", "ed", "o", "od",
            "ma", "se", "che", "chi", "cui", "non", "ne", "per", "tra", "fra", "su", "sul", "sullo", "sulla",
            "sui", "sugli", "sulle", "in", "nel", "nello", "nella", "nei", "negli", "nelle", "il", "lo", "la",
            "i", "gli", "le", "un", "uno", "una", "sono", "era", "erano", "fu", "furono", "ha", "hanno",
            "aveva", "avevano", "essere", "stato", "stata", "stati", "state", "come", "dove", "quando", "quale",
            "quali", "quanti", "quante", "quanto", "quanta", "cosa", "perche", "piu", "meno", "molto", "dopo",
            "prima", "durante", "contro", "senza", "sopra", "sotto", "anche", "ancora", "gia", "mai", "sempre",
            "ogni", "tutto", "tutti", "tutta", "tutte", "questo", "questa", "questi", "queste", "quello", "quella",
            "quelli", "quelle", "suo", "sua", "suoi", "sue", "loro", "si", "ci", "vi", "ti", "mi", "me", "te",
            "lui", "lei", "noi", "voi", "degli", "qual"));

    private static final Set<String> GENERIC_ANSWERS = Set.of("vero", "falso");
    private static final Pattern PROPER_NOUN = Pattern.compile("[A-ZÀ-Ý][a-zA-ZÀ-Ý'’-]+");
    private static final Pattern NUMBER = Pattern.compile("\\d+");

    private QuestionConnections() {
    }

    /** Riferimento minimo a una domanda: id, testo, risposta, categoria ed eccezioni JSON. */
    public record Ref(String id, String question, String answer, String category, String group,
            boolean nonCollegare) {
        public Ref(String id, String question, String answer, String category) {
            this(id, question, answer, category, null, false);
        }
    }

    /** Profilo normalizzato di una domanda, calcolato una volta sola dal chiamante. */
    public static final class Profile {
        private final Ref ref;
        private final String group;
        private final String answerNorm;
        private final List<String> answerTokens;
        private final List<String> questionTokens;
        private final Set<String> questionTokenSet;
        private final Set<String> questionTrigrams;
        private final Set<String> entities;

        private Profile(Ref ref) {
            this.ref = ref;
            this.group = normalize(ref.group());
            this.answerNorm = normalize(ref.answer());
            this.answerTokens = tokens(ref.answer());
            this.questionTokens = tokens(ref.question());
            this.questionTokenSet = new HashSet<>(questionTokens);
            this.questionTrigrams = trigrams(ref.question());
            Set<String> found = new LinkedHashSet<>();
            for (String token : answerTokens) {
                if (!GENERIC_ANSWERS.contains(token) && !token.matches("\\d+")) {
                    found.add(token);
                }
            }
            Matcher proper = PROPER_NOUN.matcher(ref.question() == null ? "" : ref.question());
            while (proper.find()) {
                if (proper.start() == 0) {
                    continue;
                }
                String entity = normalize(proper.group());
                if (entity.length() >= 2 && !STOPWORDS.contains(entity) && !GENERIC_ANSWERS.contains(entity)) {
                    found.add(entity);
                }
            }
            Matcher number = NUMBER.matcher(ref.question() == null ? "" : ref.question());
            while (number.find()) {
                if (number.group().length() >= MIN_NUMBER_ENTITY_DIGITS) {
                    found.add(number.group());
                }
            }
            this.entities = Set.copyOf(found);
        }

        public Ref ref() {
            return ref;
        }
    }

    public static Profile profile(Ref ref) {
        return new Profile(ref);
    }

    public static String reason(Ref first, Ref second) {
        return reason(profile(first), profile(second));
    }

    public static boolean connected(Ref first, Ref second) {
        return reason(first, second) != null;
    }

    /** Motivo del collegamento, oppure null se le due domande possono uscire insieme. */
    public static String reason(Profile first, Profile second) {
        if (!first.group.isBlank() && first.group.equals(second.group)) {
            return "gruppo comune «" + first.ref.group() + "»";
        }
        boolean genericFirst = GENERIC_ANSWERS.contains(first.answerNorm);
        boolean genericSecond = GENERIC_ANSWERS.contains(second.answerNorm);
        if (!first.answerNorm.isBlank() && !genericFirst && first.answerNorm.equals(second.answerNorm)) {
            return "stessa risposta «" + first.ref.answer() + "»";
        }
        if (first.ref.nonCollegare() || second.ref.nonCollegare()) {
            return null;
        }
        if (containsPhrase(second.questionTokens, first.answerTokens)) {
            return "la risposta «" + first.ref.answer() + "» compare nel testo dell'altra";
        }
        if (containsPhrase(first.questionTokens, second.answerTokens)) {
            return "la risposta «" + second.ref.answer() + "» compare nel testo dell'altra";
        }
        Set<String> common = new TreeSet<>();
        for (String entity : first.entities) {
            if (second.entities.contains(entity)) {
                common.add(entity);
            }
        }
        if (common.size() >= MIN_SHARED_ENTITIES && common.stream().anyMatch(entity -> entity.matches(".*[a-z].*"))) {
            return "entità comuni: " + String.join(", ", common);
        }
        double tokenSimilarity = jaccard(first.questionTokenSet, second.questionTokenSet);
        if (tokenSimilarity >= JACCARD_THRESHOLD) {
            return String.format(Locale.ROOT, "testo simile (Jaccard %.2f)", tokenSimilarity);
        }
        double trigramSimilarity = jaccard(first.questionTrigrams, second.questionTrigrams);
        if (trigramSimilarity >= TRIGRAM_THRESHOLD) {
            return String.format(Locale.ROOT, "trigrammi simili (Jaccard %.2f)", trigramSimilarity);
        }
        return null;
    }

    public static String normalize(String value) {
        if (value == null) {
            return "";
        }
        return Normalizer.normalize(value.toLowerCase(Locale.ROOT), Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .replaceAll("[^a-z0-9]+", " ")
                .trim();
    }

    private static List<String> tokens(String value) {
        List<String> result = new ArrayList<>();
        for (String token : normalize(value).split(" ")) {
            if (token.length() >= 2 && !STOPWORDS.contains(token)) {
                result.add(token);
            }
        }
        return result;
    }

    private static Set<String> trigrams(String value) {
        String compact = normalize(value).replace(" ", "");
        Set<String> result = new HashSet<>();
        for (int index = 0; index + 2 < compact.length(); index++) {
            result.add(compact.substring(index, index + 3));
        }
        return result;
    }

    private static double jaccard(Set<String> first, Set<String> second) {
        if (first.isEmpty() && second.isEmpty()) {
            return 1.0;
        }
        if (first.isEmpty() || second.isEmpty()) {
            return 0.0;
        }
        int common = 0;
        for (String value : first) {
            if (second.contains(value)) {
                common++;
            }
        }
        return (double) common / (first.size() + second.size() - common);
    }

    private static boolean containsPhrase(List<String> haystack, List<String> needle) {
        if (needle.isEmpty()) {
            return false;
        }
        for (int index = 0; index + needle.size() <= haystack.size(); index++) {
            boolean same = true;
            for (int offset = 0; offset < needle.size(); offset++) {
                if (!haystack.get(index + offset).equals(needle.get(offset))) {
                    same = false;
                    break;
                }
            }
            if (same) {
                return true;
            }
        }
        return false;
    }

    /**
     * Selettore di un round/serata: tiene le domande già uscite (dalla partita)
     * e quelle appena scelte, e rifiuta ogni candidato collegato.
     */
    public static final class Picker {
        private final List<Profile> played = new ArrayList<>();
        private final List<Ref> selected = new ArrayList<>();

        public Picker(Collection<Ref> alreadyPlayed) {
            if (alreadyPlayed != null) {
                for (Ref ref : alreadyPlayed) {
                    if (ref != null) {
                        played.add(profile(ref));
                    }
                }
            }
        }

        public boolean allows(Ref candidate) {
            return allows(profile(candidate));
        }

        public boolean allows(Profile candidate) {
            for (Profile previous : played) {
                if (reason(previous, candidate) != null) {
                    return false;
                }
            }
            return true;
        }

        public boolean add(Ref candidate) {
            return add(profile(candidate));
        }

        public boolean add(Profile candidate) {
            if (!allows(candidate)) {
                return false;
            }
            played.add(candidate);
            selected.add(candidate.ref());
            return true;
        }

        public boolean addAll(Collection<Ref> refs) {
            for (Ref ref : refs) {
                if (!add(ref)) {
                    return false;
                }
            }
            return true;
        }

        public List<Ref> selected() {
            return List.copyOf(selected);
        }
    }
}
