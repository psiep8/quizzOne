package com.quizzone.service;

import com.quizzone.dto.MusicTrackDto;
import com.quizzone.service.QuestionConnections.Ref;
import org.json.JSONArray;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.Comparator;
import java.util.Deque;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Random;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Predicate;

/**
 * Serve le domande leggendo la banca pre-generata (questions/questions-it.json).
 *
 * Nessun modello AI a runtime: le domande si generano una volta su un'altra
 * macchina con scripts/generate-questions/generate.py. Così una serata al pub
 * non dipende da internet, dal rate limit o dalla latenza di un provider.
 */
@Service
public class QuestionBankService {

    /** Domanda arena pronta per un dispositivo, con le chiavi di deduplica. */
    public record ArenaQuestion(String json, String question, String correctAnswer, String category,
            String key, String answerKey, String difficulty) {
    }

    /**
     * Tabellone Bomba: affermazioni vere salva-vita e affermazioni false (bombe).
     * `difficulty` è la fascia dell'argomento scelto (`facile`, `media`,
     * `difficile`); i tabelloni di riserva e i test usano `misto`.
     */
    public record ScossaBoard(String prompt, List<String> safe, List<String> intruders, String difficulty) {
        public ScossaBoard(String prompt, List<String> safe, List<String> intruders) {
            this(prompt, safe, intruders, "misto");
        }
    }

    /** Riga della banca Bomba: un'affermazione che è vera o falsa, con la fonte. */
    public record BombaStatement(String id, String category, String statement, boolean truth, String source) {
    }

    /** F-23: argomento «quali di questi…?» con salvi e bombe già separati. */
    public record BombaTopic(String id, String prompt, List<String> safe, List<String> intruders,
            List<String> sources, String difficulty) {
    }

    /**
     * Riga della banca domande. `band` è la fascia di Ultima spiaggia
     * dichiarata nel JSON (`spiaggiaBand`): null per le domande che non la hanno.
     */
    public record BankQuestion(String id, String category, String type, String difficulty,
            String band, String question, String correctAnswer, List<String> options,
            String explanation, String group, boolean nonCollegare) {
        public BankQuestion(String id, String category, String type, String difficulty,
                String band, String question, String correctAnswer, List<String> options,
                String explanation) {
            this(id, category, type, difficulty, band, question, correctAnswer, options, explanation, null, false);
        }
    }

    private static final String[] PROVERBS = {
            "Chi dorme non piglia pesci",
            "L'abito non fa il monaco",
            "Chi va piano va sano e va lontano",
            "Non è tutto oro quel che luccica",
            "Tra il dire e il fare c'è di mezzo il mare",
            "A caval donato non si guarda in bocca",
            "Chi semina vento raccoglie tempesta",
            "Meglio un uovo oggi che una gallina domani",
            "Tanto va la gatta al lardo che ci lascia lo zampino",
            "Meglio soli che male accompagnati",
            "Tra moglie e marito non mettere il dito",
            "Chi troppo vuole nulla stringe",
            "Il lupo perde il pelo ma non il vizio",
            "Rosso di sera bel tempo si spera",
            "Chi fa da sé fa per tre",
            "Il gioco non vale la candela",
            "Chi trova un amico trova un tesoro",
            "Non tutte le ciambelle riescono col buco",
            "Chi è causa del suo mal pianga sé stesso",
            "Quando il gatto non c'è i topi ballano",
            "Chi ben comincia è a metà dell'opera",
            "L'erba del vicino è sempre più verde",
            "Chi va con lo zoppo impara a zoppicare",
            "Chi non risica non rosica",
            "Meglio prevenire che curare",
            "Chi di spada ferisce di spada perisce",
            "Chi di speranza vive disperato muore",
            "Non tutto il male viene per nuocere",
            "Chi ha orecchie per intendere intenda",
            "A buon intenditor poche parole",
            "Chi non muore si rivede",
            "A mali estremi estremi rimedi",
            "Il buon giorno si vede dal mattino",
            "Una mela al giorno toglie il medico di torno",
            "Non c'è due senza tre",
            "Tutte le strade portano a Roma",
            "Le bugie hanno le gambe corte",
            "L'occasione fa l'uomo ladro",
            "La notte porta consiglio",
            "Paese che vai usanza che trovi",
            "Ogni promessa è debito",
            "Chi tace acconsente",
            "Meglio tardi che mai",
            "Patti chiari amicizia lunga",
            "Can che abbaia non morde",
            "L'unione fa la forza",
            "Tutto fumo e niente arrosto",
            "Il mattino ha l'oro in bocca",
            "Occhio non vede cuore non duole",
            "Il fine giustifica i mezzi",
            "Batti il ferro finché è caldo",
            "Non dire gatto se non ce l'hai nel sacco",
            "Una rondine non fa primavera",
            "Occhio per occhio dente per dente",
            "Il sangue non è acqua",
            "Tale padre tale figlio",
            "Chi la dura la vince",
            "Chi cerca trova",
            "Volere è potere",
            "Prima il dovere poi il piacere",
            "I muri hanno orecchie",
            "Le disgrazie non vengono mai sole"
    };

    /** Tenuta di sicurezza: se la banca non è ancora stata generata, il gioco resta vivo. */
    private static final List<BankQuestion> EMERGENCY = List.of(
            new BankQuestion("em-1", "Geografia e Viaggi", "QUIZ", "facile", null, "Qual è la capitale d'Italia?",
                    "Roma", List.of("Milano", "Roma", "Napoli", "Torino"), null),
            new BankQuestion("em-2", "Scienza e Spazio", "TRUE_FALSE", "facile", null,
                    "L'acqua bolle a 100 gradi Celsius al livello del mare.",
                    "VERO", List.of("VERO", "FALSO"), "Alla pressione atmosferica standard."),
            new BankQuestion("em-3", "Arte e Architettura", "QUIZ", "facile", null, "Chi ha dipinto la Gioconda?",
                    "Leonardo da Vinci",
                    List.of("Michelangelo", "Raffaello", "Leonardo da Vinci", "Caravaggio"), null),
            new BankQuestion("em-4", "Lingua e Letteratura", "QUIZ", "facile", null,
                    "Chi ha scritto la Divina Commedia?", "Dante Alighieri",
                    List.of("Petrarca", "Dante Alighieri", "Boccaccio", "Manzoni"), null),
            new BankQuestion("em-5", "Scienza e Spazio", "QUIZ", "facile", null,
                    "Qual è il pianeta più vicino al Sole?", "Mercurio",
                    List.of("Venere", "Marte", "Mercurio", "Giove"), null),
            new BankQuestion("em-6", "Natura e Animali", "QUIZ", "facile", null,
                    "Quante zampe ha un ragno?", "Otto",
                    List.of("Sei", "Otto", "Dieci", "Dodici"), null)
    );

    private final List<BankQuestion> bank;
    private final TMDBImageService tmdbImageService;
    private final AppleMusicCuratorService appleMusicCuratorService;
    private final CelebrityImageService celebrityImageService;
    private final AzzardoMediaService azzardoMediaService;
    private final LocalMediaBankService localMedia;
    private final MusicRoundService musicRounds;
    private final Random random;
    private final Resource questionsResource;
    private final Resource azzardoResource;
    private final Resource bombaResource;

    /** Manche di un round Quiz / Indovina chi: lette anche dalla simulazione. */
    static final int QUIZ_MANCHES = 4;
    static final int IMAGE_BLUR_MANCHES = 4;

    /** Sotto questo numero di domande l'arena finisce le scorte della categoria. */
    private static final int MIN_ARENA_QUESTIONS = 10;
    /** Livelli di Ultima spiaggia: uno per occorrenza, usabile una volta per squadra. */
    private static final int[] ULTIMA_SPIAGGIA_LEVELS = { 100, 200, 300, 400, 500 };

    /**
     * Cinque fasce distinte, una per livello: facile, medio-facile, media,
     * medio-difficile, difficile. Ogni domanda della banca dichiara la sua in
     * `spiaggiaBand`; una categoria senza le cinque fasce non si usa.
     */
    private static final String[] ULTIMA_SPIAGGIA_BANDS =
            { "facile", "medio-facile", "media", "medio-difficile", "difficile" };
    private static final int QUIZ_QUESTIONS = 4;

    /** Le cinque combinazioni di difficolta del Quiz, una per round. */
    private static final String[][] QUIZ_PATTERNS = {
            { "facile", "facile", "facile", "medio" },
            { "facile", "facile", "medio", "medio" },
            { "facile", "medio", "medio", "difficile" },
            { "facile", "facile", "medio", "difficile" },
            { "facile", "medio", "difficile", "difficile" }
    };

    /** Banca di Azzardo: una domanda numerica per categoria e livello. */
    private record AzzardoQuestion(int level, String category, String question, String unit,
            double value, double step, String group, boolean nonCollegare) {
        AzzardoQuestion(int level, String category, String question, String unit,
                double value, double step) {
            this(level, category, question, unit, value, step, null, false);
        }
    }

    static final List<String> AZZARDO_CATEGORIES =
            List.of("CELEBRITÀ", "CANZONI", "PAESI", "STORIA");
    static final int AZZARDO_MANCHES = 8;

    /** Tenuta minima se il file della banca manca: una domanda per categoria e livello. */
    private static final List<AzzardoQuestion> AZZARDO_EMERGENCY = List.of(
            new AzzardoQuestion(1, "CELEBRITÀ", "Qual è l'anno di nascita di Albert Einstein?", "anno", 1879, 2),
            new AzzardoQuestion(1, "CANZONI", "In che anno è uscita Imagine di John Lennon?", "anno", 1971, 2),
            new AzzardoQuestion(1, "PAESI", "Quanti paesi confinano con l'Italia?", "paesi confinanti", 6, 1),
            new AzzardoQuestion(1, "STORIA", "In che anno è caduto il Muro di Berlino?", "anno", 1989, 2),
            new AzzardoQuestion(2, "CELEBRITÀ", "Qual è l'anno di nascita di Madonna?", "anno", 1958, 3),
            new AzzardoQuestion(2, "CANZONI", "In che anno è uscita Hotel California di Eagles?", "anno", 1976, 3),
            new AzzardoQuestion(2, "PAESI", "Quanti paesi confinano con il Brasile?", "paesi confinanti", 10, 1),
            new AzzardoQuestion(2, "STORIA", "In che anno è stato assassinato John Kennedy?", "anno", 1963, 3),
            new AzzardoQuestion(3, "CELEBRITÀ", "Qual è l'anno di nascita di Stephen Hawking?", "anno", 1942, 4),
            new AzzardoQuestion(3, "CANZONI", "In che anno è uscita Stairway to Heaven di Led Zeppelin?", "anno", 1971, 4),
            new AzzardoQuestion(3, "PAESI", "Quanti milioni di abitanti ha l'Italia?", "milioni di abitanti", 59, 5),
            new AzzardoQuestion(3, "STORIA", "In che anno è caduta Costantinopoli?", "anno", 1453, 4)
    );

    /** Banca caricata da questions/azzardo-it.json. */
    private final List<AzzardoQuestion> azzardoQuestions;

    /** Domande già estratte nella serata per gameId (NF-07): oltre al testo, il fatto collegato. */
    private final Map<Long, List<QuestionConnections.Ref>> gameLedger = new ConcurrentHashMap<>();
    /** Profili normalizzati in cache: le estrazioni ripetute non ricalcolano il testo. */
    private final Map<BankQuestion, QuestionConnections.Profile> bankProfiles = new ConcurrentHashMap<>();
    private final Map<AzzardoQuestion, QuestionConnections.Profile> azzardoProfiles = new ConcurrentHashMap<>();
    private final Map<String, String> factKeyCache = new ConcurrentHashMap<>();

    /** Banca caricata da questions/bomba-it.json. */
    private final List<BombaStatement> bombaStatements;
    /** Argomenti F-23, pescati senza ripetizioni finché la scorta dura. */
    private final List<BombaTopic> bombaTopics;
    /** Fasce della banca Bomba, in ordine crescente. */
    static final List<String> BOMBA_DIFFICULTIES = List.of("facile", "media", "difficile");
    /** Argomenti già usciti nella serata, per id: si azzera a nuovo giro. */
    private final Set<String> bombaTopicsUsed = new HashSet<>();

    /** Mazzo dei proverbi della Ruota: si estrae senza rimpiazzo, uno alla volta. */
    private final Deque<String> proverbBag = new ArrayDeque<>();
    /** Ultimi proverbi usciti, anche nelle serate precedenti: tornano in fondo al mazzo. */
    private final Deque<String> proverbsRecentlyPlayed = new ArrayDeque<>();
    /** Quanti proverbi ricordare da una serata alla successiva. */
    private static final int PROVERBS_HISTORY = 12;
    /** Quanti proverbi ricordare da una serata alla successiva. */
    @Autowired
    public QuestionBankService(TMDBImageService tmdbImageService,
            AppleMusicCuratorService appleMusicCuratorService,
            CelebrityImageService celebrityImageService,
            AzzardoMediaService azzardoMediaService,
            LocalMediaBankService localMedia,
            MusicRoundService musicRounds) {
        this(tmdbImageService, appleMusicCuratorService, celebrityImageService,
                azzardoMediaService, localMedia, musicRounds,
                new ClassPathResource("questions/questions-it.json"),
                new ClassPathResource("questions/azzardo-it.json"),
                new ClassPathResource("questions/bomba-it.json"), new Random());
    }

    /** Stesso generatore con risorse e seme espliciti, per simulazione e test. */
    QuestionBankService(TMDBImageService tmdbImageService,
            AppleMusicCuratorService appleMusicCuratorService,
            CelebrityImageService celebrityImageService,
            AzzardoMediaService azzardoMediaService,
            LocalMediaBankService localMedia,
            MusicRoundService musicRounds,
            Resource questionsResource,
            Resource azzardoResource,
            Resource bombaResource,
            Random random) {
        this.tmdbImageService = tmdbImageService;
        this.appleMusicCuratorService = appleMusicCuratorService;
        this.celebrityImageService = celebrityImageService;
        this.azzardoMediaService = azzardoMediaService;
        this.localMedia = localMedia;
        this.musicRounds = musicRounds;
        this.questionsResource = questionsResource;
        this.azzardoResource = azzardoResource;
        this.bombaResource = bombaResource;
        this.random = random;
        this.bank = loadBank();
        this.azzardoQuestions = loadAzzardo();
        this.bombaStatements = loadBombaStatements();
        this.bombaTopics = loadBombaTopics();

        logBankSummary();
    }

    /** Payload del round: le domande vengono dalla banca, gli altri tipi sono locali. */
    public String generateQuestionJson(String category, String type, String difficulty) {
        return generateQuestionJson(category, type, difficulty, key -> true);
    }

    /**
     * Come sopra, ma scarta le domande già uscite nella partita: se la
     * categoria è esaurita si allarga alle altre categorie dello stesso tipo,
     * così una domanda non esce mai due volte.
     */
    public String generateQuestionJson(String category, String type, String difficulty,
            Predicate<String> isAvailable) {
        return generateQuestionJsonInternal(null, category, type, difficulty, isAvailable);
    }

    /** Variante con partita: lo stesso filtro evita anche i collegamenti nella serata. */
    public String generateQuestionJson(long gameId, String category, String type, String difficulty) {
        return generateQuestionJson(gameId, category, type, difficulty, key -> true);
    }

    public String generateQuestionJson(long gameId, String category, String type, String difficulty,
            Predicate<String> isAvailable) {
        return generateQuestionJsonInternal(gameId, category, type, difficulty, isAvailable);
    }

    /** Scorciatoia per i giochi senza categoria (Image Blur, Quiz, Azzardo, Ultima spiaggia). */
    public String generateQuestionJson(long gameId, String type, String difficulty,
            Predicate<String> isAvailable) {
        return generateQuestionJsonInternal(gameId, null, type, difficulty, isAvailable);
    }

    private String generateQuestionJsonInternal(Long gameId, String category, String type, String difficulty,
            Predicate<String> isAvailable) {
        String requested = type == null ? "QUIZ" : type.toUpperCase(Locale.ROOT);

        return switch (requested) {
            case "WHEEL_OF_FORTUNE", "WHEEL_FORTUNE", "PROVERB" -> pickRandomProverb(isAvailable);
            case "MUSIC" -> musicPayload();
            case "ARENA" -> arenaWrapper();
            case "ULTIMA_SPIAGGIA" -> ultimaSpiaggiaPayload(category, isAvailable, gameId);
            case "AZZARDO" -> azzardoPayload(category, difficulty, isAvailable, gameId);
            case "IMAGE_BLUR" -> celebrityPayload(category, isAvailable, gameId);
            case "QUIZ" -> quizPayload(category, isAvailable, gameId);
            default -> fromBank(category, requested, isAvailable, gameId);
        };
    }

    /**
     * Pacchetto arena letto dalla banca: istantaneo, nessuna chiamata esterna.
     * Il nome "batch" resta perché è la forma usata dal pool.
     */
    public List<ArenaQuestion> generateArenaBatch(String category, int count, Predicate<ArenaQuestion> isAvailable) {
        return generateArenaBatch((Long) null, category, count, isAvailable);
    }

    public List<ArenaQuestion> generateArenaBatch(long gameId, String category, int count,
            Predicate<ArenaQuestion> isAvailable) {
        return generateArenaBatch(Long.valueOf(gameId), category, count, isAvailable);
    }

    private List<ArenaQuestion> generateArenaBatch(Long gameId, String category, int count,
            Predicate<ArenaQuestion> isAvailable) {
        QuestionConnections.Picker picker = picker(gameId);
        List<BankQuestion> primary = new ArrayList<>();
        List<BankQuestion> secondary = new ArrayList<>();
        for (BankQuestion question : allQuestions()) {
            // Arena è solo Vero/Falso: una domanda con quattro opzioni non è
            // giocabile sul telefono mentre il cerchio si stringe.
            if (!"TRUE_FALSE".equals(question.type())) {
                continue;
            }
            if (category == null || question.category().equalsIgnoreCase(category)) {
                primary.add(question);
            } else {
                secondary.add(question);
            }
        }

        List<ArenaQuestion> accepted = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        acceptArenaCandidates(primary, count, isAvailable, picker, accepted, seen);
        if (accepted.size() < count && !secondary.isEmpty()) {
            acceptArenaCandidates(secondary, count, isAvailable, picker, accepted, seen);
        }
        remember(gameId, picker.selected());
        return accepted;
    }

    private void acceptArenaCandidates(List<BankQuestion> candidates, int count,
            Predicate<ArenaQuestion> isAvailable, QuestionConnections.Picker picker,
            List<ArenaQuestion> accepted, Set<String> seen) {
        List<BankQuestion> shuffled = new ArrayList<>(candidates);
        Collections.shuffle(shuffled, random);

        // La banca non ha lo stesso numero di VERO e FALSO: servirla così com'è
        // renderebbe conveniente indovinare sempre VERO. Il pacchetto arena
        // alterna le due risposte, così in partita il 50% resta vero.
        List<BankQuestion> trueQuestions = new ArrayList<>();
        List<BankQuestion> falseQuestions = new ArrayList<>();
        for (BankQuestion question : shuffled) {
            if ("VERO".equalsIgnoreCase(question.correctAnswer())) {
                trueQuestions.add(question);
            } else if ("FALSO".equalsIgnoreCase(question.correctAnswer())) {
                falseQuestions.add(question);
            }
        }

        boolean startWithTrue = random.nextBoolean();
        List<BankQuestion> balanced = new ArrayList<>();
        for (int index = 0; index < Math.max(trueQuestions.size(), falseQuestions.size()); index++) {
            if (startWithTrue) {
                if (index < trueQuestions.size()) {
                    balanced.add(trueQuestions.get(index));
                }
                if (index < falseQuestions.size()) {
                    balanced.add(falseQuestions.get(index));
                }
            } else {
                if (index < falseQuestions.size()) {
                    balanced.add(falseQuestions.get(index));
                }
                if (index < trueQuestions.size()) {
                    balanced.add(trueQuestions.get(index));
                }
            }
        }

        for (BankQuestion question : balanced) {
            if (accepted.size() >= count) {
                break;
            }
            QuestionConnections.Profile profile = profile(question);
            if (!picker.allows(profile)) {
                continue;
            }
            Optional<String> payload = toPayload(question);
            if (payload.isEmpty()) {
                continue;
            }
            // Le Vero/Falso non hanno una chiave di risposta utile: la sola
            // risposta possibile è "vero" o "falso", e usarla come chiave
            // esaurirebbe la banca dopo due domande.
            String answerKey = "TRUE_FALSE".equals(question.type())
                    ? ""
                    : QuestionHistoryService.answerKey(question.correctAnswer(), question.category());
            ArenaQuestion arena = new ArenaQuestion(payload.get(), question.question(), question.correctAnswer(),
                    question.category(),
                    QuestionHistoryService.key(question.question(), question.correctAnswer(), question.category()),
                    answerKey,
                    normalizeArenaDifficulty(question.difficulty()));
            if (seen.add(arena.key()) && isAvailable.test(arena) && picker.add(profile)) {
                accepted.add(arena);
            }
        }
    }

    /** Una domanda arena non ancora uscita, preferendo la categoria richiesta. */
    public Optional<ArenaQuestion> generateArenaQuestion(String category, Predicate<ArenaQuestion> isAvailable) {
        return generateArenaQuestion((Long) null, category, isAvailable);
    }

    public Optional<ArenaQuestion> generateArenaQuestion(long gameId, String category,
            Predicate<ArenaQuestion> isAvailable) {
        return generateArenaQuestion(Long.valueOf(gameId), category, isAvailable);
    }

    private Optional<ArenaQuestion> generateArenaQuestion(Long gameId, String category,
            Predicate<ArenaQuestion> isAvailable) {
        if (category != null) {
            List<ArenaQuestion> sameCategory = generateArenaBatch(gameId, category, 1, isAvailable);
            if (!sameCategory.isEmpty()) {
                return Optional.of(sameCategory.get(0));
            }
        }
        List<ArenaQuestion> anyCategory = generateArenaBatch(gameId, null, 1, isAvailable);
        return anyCategory.isEmpty() ? Optional.empty() : Optional.of(anyCategory.get(0));
    }

    public Optional<ArenaQuestion> fallbackArenaQuestion(String category, Predicate<ArenaQuestion> isAvailable) {
        return fallbackArenaQuestion((Long) null, category, isAvailable);
    }

    public Optional<ArenaQuestion> fallbackArenaQuestion(long gameId, String category,
            Predicate<ArenaQuestion> isAvailable) {
        return fallbackArenaQuestion(Long.valueOf(gameId), category, isAvailable);
    }

    private Optional<ArenaQuestion> fallbackArenaQuestion(Long gameId, String category,
            Predicate<ArenaQuestion> isAvailable) {
        return generateArenaQuestion(gameId, category, isAvailable);
    }

    public Optional<ArenaQuestion> fallbackArenaQuestion(Predicate<ArenaQuestion> isAvailable) {
        return fallbackArenaQuestion((Long) null, null, isAvailable);
    }

    public Optional<ArenaQuestion> fallbackArenaQuestion(long gameId, Predicate<ArenaQuestion> isAvailable) {
        return fallbackArenaQuestion(Long.valueOf(gameId), null, isAvailable);
    }

    /** Chiave di deduplica per un payload già costruito. */
    public static String payloadDedupeKey(String jsonPayload) {
        try {
            JSONObject obj = new JSONObject(jsonPayload);
            JSONArray manches = obj.optJSONArray("manches");
            if (manches != null && !manches.isEmpty()) {
                // Indovina chi: la chiave copre tutte e tre le manches, non solo
                // la prima foto, altrimenti due pacchetti simili collidono.
                StringBuilder signature = new StringBuilder();
                for (int index = 0; index < manches.length(); index++) {
                    JSONObject manche = manches.optJSONObject(index);
                    if (manche == null) continue;
                    signature.append(manche.optString("manche", "")).append('|')
                            .append(manche.optString("correctAnswer", "")).append('|')
                            .append(manche.optString("points", "")).append('|');
                }
                return "manches|" + UUID.nameUUIDFromBytes(
                        signature.toString().getBytes(StandardCharsets.UTF_8));
            }
            JSONArray rounds = obj.optJSONArray("rounds");
            if (rounds != null && !rounds.isEmpty()) {
                // Ultima spiaggia contiene piu domande: la chiave deve descrivere
                // l'intero pacchetto, non il titolo fisso del round.
                StringBuilder signature = new StringBuilder();
                for (int index = 0; index < rounds.length(); index++) {
                    JSONObject round = rounds.optJSONObject(index);
                    if (round == null) {
                        continue;
                    }
                    signature.append(round.optString("category", "")).append('|');
                    JSONArray questions = round.optJSONArray("questions");
                    if (questions == null) {
                        continue;
                    }
                    for (int questionIndex = 0; questionIndex < questions.length(); questionIndex++) {
                        JSONObject question = questions.optJSONObject(questionIndex);
                        if (question == null) {
                            continue;
                        }
                        signature.append(question.optString("question", "")).append('|')
                                .append(question.optString("correctAnswer", "")).append('|');
                    }
                }
                return "bundle|" + UUID.nameUUIDFromBytes(
                        signature.toString().getBytes(StandardCharsets.UTF_8));
            }
            // Azzardo e Quiz mettono le domande in `questions`: il titolo del
            // round è fisso ("Azzardo: otto manche"), quindi senza questa
            // firma due pacchetti diversi nella stessa categoria avrebbero la
            // stessa chiave e il secondo verrebbe rifiutato come doppione.
            JSONArray questions = obj.optJSONArray("questions");
            if (questions != null && !questions.isEmpty()) {
                StringBuilder signature = new StringBuilder();
                for (int index = 0; index < questions.length(); index++) {
                    JSONObject question = questions.optJSONObject(index);
                    if (question == null) {
                        continue;
                    }
                    signature.append(question.optString("category", "")).append('|')
                            .append(question.optString("question", "")).append('|');
                    String answer = question.optString("correctAnswer", "");
                    if (answer.isEmpty()) {
                        answer = String.valueOf(question.opt("value"));
                    }
                    signature.append(answer).append('|');
                }
                return "questions|" + UUID.nameUUIDFromBytes(
                        signature.toString().getBytes(StandardCharsets.UTF_8));
            }

            String question = obj.optString("question", "");
            String answer = obj.optString("correctAnswer", obj.optString("songTitle", ""));
            String category = obj.optString("category", "");
            if (!question.isBlank() || !answer.isBlank()) {
                return QuestionHistoryService.key(question, answer, category);
            }
        } catch (Exception ignored) {
            // payload non JSON (es. proverbio): si usa il testo normalizzato
        }
        return "raw|" + QuestionHistoryService.normalize(jsonPayload);
    }

    /**
     * Domande quiz per l'Tennis: quattro opzioni, difficoltà richiesta.
     * Restituisce righe pronte per il frontend (nessun payload AI a runtime).
     */
    public List<Map<String, Object>> quizBatch(String difficulty, int count) {
        return quizBatch(difficulty, count, question -> true);
    }

    /**
     * Variante con filtro: il chiamante esclude le domande già uscite nella
     * partita, così l'Tennis non ripesca lo stesso fatto due volte.
     */
    public List<Map<String, Object>> quizBatch(String difficulty, int count,
            Predicate<BankQuestion> isAvailable) {
        return quizBatch((Long) null, difficulty, count, isAvailable);
    }

    public List<Map<String, Object>> quizBatch(long gameId, String difficulty, int count,
            Predicate<BankQuestion> isAvailable) {
        return quizBatch(Long.valueOf(gameId), difficulty, count, isAvailable);
    }

    private List<Map<String, Object>> quizBatch(Long gameId, String difficulty, int count,
            Predicate<BankQuestion> isAvailable) {
        int wanted = Math.max(1, Math.min(60, count));
        QuestionConnections.Picker picker = picker(gameId);
        List<Map<String, Object>> rows = new ArrayList<>();

        // Tennis ha una banca dedicata di domande corte: se manca qualcosa si
        // completa con i QUIZ normali, non viceversa.
        List<BankQuestion> tennis = new ArrayList<>();
        for (BankQuestion question : allQuestions()) {
            if (!"TENNIS_BATTLE".equals(question.type()) || question.options().size() != 4) {
                continue;
            }
            if (difficulty != null && !difficulty.isBlank() && !"MIXED".equalsIgnoreCase(difficulty)
                    && !question.difficulty().equalsIgnoreCase(difficulty)) {
                continue;
            }
            tennis.add(question);
        }
        Collections.shuffle(tennis, random);
        addTennisRows(rows, tennis, wanted, isAvailable, picker);

        if (rows.size() < wanted) {
            List<BankQuestion> quiz = new ArrayList<>();
            for (BankQuestion question : allQuestions()) {
                if (!"QUIZ".equals(question.type()) || question.options().size() != 4) {
                    continue;
                }
                if (difficulty != null && !difficulty.isBlank() && !"MIXED".equalsIgnoreCase(difficulty)
                        && !question.difficulty().equalsIgnoreCase(difficulty)
                        && !tennisDifficulty(question.difficulty()).equalsIgnoreCase(difficulty)) {
                    continue;
                }
                quiz.add(question);
            }
            Collections.shuffle(quiz, random);
            addTennisRows(rows, quiz, wanted, isAvailable, picker);
        }

        if (rows.size() < wanted) {
            List<BankQuestion> emergency = new ArrayList<>(emergencyQuizCandidates());
            Collections.shuffle(emergency, random);
            addTennisRows(rows, emergency, wanted, isAvailable, picker);
        }
        remember(gameId, picker.selected());
        return rows;
    }

    private void addTennisRows(List<Map<String, Object>> rows, List<BankQuestion> candidates, int wanted,
            Predicate<BankQuestion> isAvailable, QuestionConnections.Picker picker) {
        for (BankQuestion question : candidates) {
            if (rows.size() >= wanted) {
                return;
            }
            if (!isAvailable.test(question)) {
                continue;
            }
            QuestionConnections.Profile profile = profile(question);
            if (!picker.allows(profile) || !picker.add(profile)) {
                continue;
            }
            rows.add(Map.of(
                    "question", question.question(),
                    "options", question.options(),
                    "correctAnswer", question.correctAnswer(),
                    "correctIndex", Math.max(0, question.options().indexOf(question.correctAnswer())),
                    "difficulty", tennisDifficulty(question.difficulty())));
        }
    }

    /**
     * Cavallo di Battaglia: otto domande flash della categoria scelta dalla
     * squadra, preferendo le difficili. La risposta corretta viaggia con la
     * domanda perché è la TV a validare i tocchi dei telefoni.
     */
    public List<Map<String, Object>> cavalloQuestions(String category, int count) {
        return cavalloQuestions(category, count, question -> true);
    }

    /** Variante con filtro: il Cavallo non ripete domande già uscite. */
    public List<Map<String, Object>> cavalloQuestions(String category, int count,
            Predicate<BankQuestion> isAvailable) {
        return cavalloQuestions((Long) null, category, count, isAvailable);
    }

    public List<Map<String, Object>> cavalloQuestions(long gameId, String category, int count,
            Predicate<BankQuestion> isAvailable) {
        return cavalloQuestions(Long.valueOf(gameId), category, count, isAvailable);
    }

    private List<Map<String, Object>> cavalloQuestions(Long gameId, String category, int count,
            Predicate<BankQuestion> isAvailable) {
        int wanted = Math.max(1, Math.min(60, count));
        QuestionConnections.Picker picker = picker(gameId);
        List<BankQuestion> hard = new ArrayList<>();
        List<BankQuestion> medium = new ArrayList<>();
        List<BankQuestion> otherHard = new ArrayList<>();
        List<BankQuestion> otherMedium = new ArrayList<>();

        for (BankQuestion question : allQuestions()) {
            if (!isCavalloPlayable(question)) {
                continue;
            }
            boolean sameCategory = category == null || category.isBlank()
                    || question.category().equalsIgnoreCase(category);
            if (!sameCategory) {
                if (isHardDifficulty(question.difficulty())) {
                    otherHard.add(question);
                } else {
                    otherMedium.add(question);
                }
                continue;
            }
            if (isHardDifficulty(question.difficulty())) {
                hard.add(question);
            } else {
                medium.add(question);
            }
        }

        List<BankQuestion> pool = new ArrayList<>();
        for (List<BankQuestion> group : List.of(hard, medium, otherHard, otherMedium)) {
            Collections.shuffle(group, random);
            pool.addAll(group);
        }
        pool.addAll(emergencyQuizCandidates());

        List<Map<String, Object>> rows = new ArrayList<>();
        for (BankQuestion question : pool) {
            if (rows.size() >= wanted) {
                break;
            }
            if (!isAvailable.test(question)) {
                continue;
            }
            QuestionConnections.Profile profile = profile(question);
            if (!picker.allows(profile) || !picker.add(profile)) {
                continue;
            }
            List<String> options = new ArrayList<>(question.options());
            Collections.shuffle(options, random);
            rows.add(Map.of(
                    "question", question.question(),
                    "options", options,
                    "correctAnswer", question.correctAnswer(),
                    "correctIndex", Math.max(0, options.indexOf(question.correctAnswer())),
                    "category", question.category(),
                    "difficulty", question.difficulty()));
        }
        remember(gameId, picker.selected());
        return rows;
    }

    /** Il Cavallo usa solo domande con opzioni toccabili dal telefono. */
    private boolean isCavalloPlayable(BankQuestion question) {
        if (!"QUIZ".equals(question.type()) && !"TRUE_FALSE".equals(question.type())) {
            return false;
        }
        return question.options().size() >= 2 && question.options().contains(question.correctAnswer());
    }

    private boolean isHardDifficulty(String difficulty) {
        return "difficile".equalsIgnoreCase(difficulty) || "hard".equalsIgnoreCase(difficulty);
    }

    /** Difficolta della banca normalizzata: facile, medio, difficile. */
    private String normalizeArenaDifficulty(String difficulty) {
        String value = difficulty == null ? "" : difficulty.toLowerCase(Locale.ROOT);
        return switch (value) {
            case "facile", "easy" -> "facile";
            case "difficile", "hard" -> "difficile";
            default -> "medio";
        };
    }

    /** Le difficoltà della banca sono in italiano; l'Tennis usa le sigle. */
    private String tennisDifficulty(String difficulty) {
        return switch (difficulty == null ? "" : difficulty.toLowerCase(Locale.ROOT)) {
            case "easy", "facile" -> "EASY";
            case "hard", "difficile" -> "HARD";
            default -> "MEDIUM";
        };
    }

    /**
     * Tabellone della Bomba: affermazioni vere e false. Ogni casella è una
     * frase che si può verificare; le false cambiano un solo dettaglio e sono
     * le bombe. Non si chiede più "quale non appartiene".
     */
    public ScossaBoard scossaBoard(int cells, int bombs) {
        return scossaBoard(cells, bombs, 5);
    }

    public ScossaBoard scossaBoard(int cells, int bombs, int act) {
        int safeNeeded = Math.max(1, cells - bombs);
        int bombsNeeded = Math.max(1, bombs);

        ScossaBoard themed = themedBoard(safeNeeded, bombsNeeded, bombaDifficultyForAct(act));
        if (themed != null) {
            return themed;
        }

        List<String> trueStatements = new ArrayList<>();
        List<String> falseStatements = new ArrayList<>();
        Map<String, List<String>> trueByCategory = new LinkedHashMap<>();
        for (BombaStatement row : bombaStatements) {
            if (row.truth()) {
                trueStatements.add(row.statement());
                trueByCategory.computeIfAbsent(row.category(), key -> new ArrayList<>()).add(row.statement());
            } else {
                falseStatements.add(row.statement());
            }
        }

        // Una categoria sola se ha abbastanza affermazioni vere, altrimenti
        // categorie miste: il tabellone deve restare giocabile con ogni N.
        List<String> categories = new ArrayList<>(trueByCategory.keySet());
        Collections.shuffle(categories, random);
        for (String category : categories) {
            List<String> members = trueByCategory.get(category);
            if (members.size() < safeNeeded || falseStatements.size() < bombsNeeded) {
                continue;
            }
            List<String> safe = new ArrayList<>(members);
            Collections.shuffle(safe, random);
            List<String> intruders = new ArrayList<>(falseStatements);
            Collections.shuffle(intruders, random);
            return new ScossaBoard(boardPrompt(category),
                    List.copyOf(safe.subList(0, safeNeeded)),
                    List.copyOf(intruders.subList(0, bombsNeeded)));
        }

        if (trueStatements.size() >= safeNeeded && falseStatements.size() >= bombsNeeded) {
            Collections.shuffle(trueStatements, random);
            Collections.shuffle(falseStatements, random);
            return new ScossaBoard(boardPrompt("Fatti misti"),
                    List.copyOf(trueStatements.subList(0, safeNeeded)),
                    List.copyOf(falseStatements.subList(0, bombsNeeded)));
        }

        // Banca assente o troppo povera: tabellone di riserva, sempre giocabile.
        List<String> safe = new ArrayList<>(List.of(
                "Roma è la capitale d'Italia.",
                "Il Po è il fiume più lungo d'Italia.",
                "L'acqua bolle a 100 gradi al livello del mare.",
                "Il polpo ha tre cuori.",
                "La Gioconda è di Leonardo da Vinci.",
                "L'Italia ha vinto quattro Mondiali di calcio.",
                "La Terra gira intorno al Sole in circa 365 giorni.",
                "Il Trono di Spade è ambientato a Westeros.",
                "La pizza Margherita è nata a Napoli.",
                "I Beatles erano di Liverpool.",
                "La Divina Commedia è di Dante Alighieri.",
                "Il simbolo chimico dell'oro è Au.",
                "Giove è il pianeta più grande del sistema solare.",
                "Il pianoforte ha 88 tasti.",
                "La Sicilia è la più grande isola del Mediterraneo.",
                "Il primo iPhone fu presentato nel 2007.",
                "L'Everest è la montagna più alta del mondo.",
                "La casa di carta è una serie spagnola.",
                "Il pesto alla genovese è tipico della Liguria.",
                "Il Tour de France è una corsa ciclistica.",
                "La balenottera azzurra è il più grande animale esistente.",
                "Il Muro di Berlino cadde nel 1989."));
        Collections.shuffle(safe, random);
        List<String> intruders = new ArrayList<>(List.of(
                "La capitale dell'Australia è Sydney.",
                "Il Tevere è il fiume più lungo d'Italia.",
                "L'acqua bolle a 90 gradi al livello del mare.",
                "Il polpo ha due cuori.",
                "La Gioconda è di Raffaello.",
                "L'Italia ha vinto tre Mondiali di calcio.",
                "La Terra gira intorno al Sole in circa 24 ore.",
                "Il Trono di Spade è ambientato a Narnia.",
                "La pizza Margherita è nata a Roma.",
                "I Beatles erano di Manchester.",
                "La Divina Commedia è di Petrarca.",
                "Il simbolo chimico dell'argento è Au.",
                "Marte è il pianeta più grande del sistema solare.",
                "Il violino ha cinque corde.",
                "La Sardegna è la più grande isola del Mediterraneo.",
                "Il primo iPhone fu presentato nel 2010.",
                "Il K2 è la montagna più alta del mondo.",
                "La casa di carta è una serie italiana.",
                "Il pesto alla genovese è tipico della Toscana.",
                "Il Tour de France è una corsa automobilistica.",
                "Lo squalo balena è il più grande animale esistente.",
                "Il Muro di Berlino cadde nel 1991."));
        Collections.shuffle(intruders, random);
        return new ScossaBoard(boardPrompt("Fatti misti"),
                safe.subList(0, Math.min(safeNeeded, safe.size())),
                intruders.subList(0, Math.min(bombsNeeded, intruders.size())));
    }

    /** Fascia del tabellone per atto: i due round Bomba (atti 4 e 5) crescono. */
    static String bombaDifficultyForAct(int act) {
        if (act <= 2) {
            return "facile";
        }
        if (act <= 4) {
            return "media";
        }
        return "difficile";
    }

    /** Ordine di pesca: prima la fascia dell'atto, poi i ripieghi. */
    static List<String> bombaTierOrder(String difficulty) {
        return switch (difficulty == null ? "" : difficulty) {
            case "facile" -> List.of("facile", "media", "difficile");
            case "difficile" -> List.of("difficile", "media", "facile");
            default -> List.of("media", "facile", "difficile");
        };
    }

    /**
     * Tabellone F-23: un argomento mai ripetuto nella serata, con 25 salvi e
     * 10 bombe. La fascia dell'atto viene prima; se è esaurita si ripiega sulle
     * altre, così la serata resta giocabile senza saltare la difficoltà finché
     * la scorta la copre. Quando tutti gli argomenti sono usciti, la scorta
     * riparte (secondo giro) invece di lasciare il round senza tabellone.
     */
    private synchronized ScossaBoard themedBoard(int safeNeeded, int bombsNeeded, String difficulty) {
        if (bombaTopics.isEmpty()) {
            return null;
        }
        for (int cycle = 0; cycle < 2; cycle++) {
            for (String tier : bombaTierOrder(difficulty)) {
                List<BombaTopic> fit = new ArrayList<>();
                for (BombaTopic topic : bombaTopics) {
                    if (!tier.equals(topic.difficulty())) continue;
                    if (bombaTopicsUsed.contains(topic.id())) continue;
                    if (topic.safe().size() < safeNeeded || topic.intruders().size() < bombsNeeded) continue;
                    fit.add(topic);
                }
                if (fit.isEmpty()) {
                    continue;
                }
                BombaTopic topic = fit.get(random.nextInt(fit.size()));
                bombaTopicsUsed.add(topic.id());
                List<String> safe = new ArrayList<>(topic.safe());
                List<String> intruders = new ArrayList<>(topic.intruders());
                Collections.shuffle(safe, random);
                Collections.shuffle(intruders, random);
                return new ScossaBoard(topic.prompt(),
                        List.copyOf(safe.subList(0, safeNeeded)),
                        List.copyOf(intruders.subList(0, bombsNeeded)),
                        topic.difficulty());
            }
            if (bombaTopicsUsed.isEmpty()) {
                return null;
            }
            // Giro completo: si riparte da tutti, mantenendo l'ordine delle fasce.
            bombaTopicsUsed.clear();
        }
        return null;
    }

    private String boardPrompt(String category) {
        return "Tabellone «" + category + "»: ogni casella è un'affermazione. "
                + "Se è vera resti in vita, se è falsa è una bomba.";
    }

    /** Banca Bomba caricata: serve ai test per controllare vere e false. */
    List<BombaStatement> bombaBank() {
        return bombaStatements;
    }

    /** Argomenti F-23 caricati: servono ai test e all'audit. */
    public List<BombaTopic> bombaTopics() {
        return bombaTopics;
    }

    /** Nuova serata: la scorta degli argomenti riparte da tutti e 60. */
    public synchronized void resetBombaTopics() {
        bombaTopicsUsed.clear();
    }

    /** Quanti proverbi ha la Ruota: il mazzo si esaurisce dopo tanti round. */
    public int proverbBankSize() {
        return PROVERBS.length;
    }

    public int bankSize() {
        return bank.size();
    }

    /** Riepilogo per il log di avvio: quante domande per categoria. */
    public String bankSummary() {
        if (bank.isEmpty()) {
            return "banca domande assente: esegui scripts/generate-questions/generate.py";
        }
        Map<String, Integer> perCategory = new TreeMap<>();
        for (BankQuestion question : bank) {
            if (!"TENNIS_BATTLE".equals(question.type())) {
                perCategory.merge(question.category(), 1, Integer::sum);
            }
        }
        long tennis = bank.stream().filter(question -> "TENNIS_BATTLE".equals(question.type())).count();
        StringBuilder summary = new StringBuilder("banca domande: ").append(bank.size()).append(" totali");
        perCategory.forEach((category, total) -> summary.append(" | ").append(category).append(' ').append(total));
        summary.append(" | Tennis ").append(tennis);
        return summary.toString();
    }

    /** Avvisi all'avvio: meglio scoprire una categoria povera adesso che al pub. */
    private void logBankSummary() {
        System.out.println(bankSummary());
        if (bank.isEmpty()) {
            return;
        }

        Map<String, Integer> playable = new TreeMap<>();
        for (BankQuestion question : bank) {
            if ("TRUE_FALSE".equals(question.type())) {
                playable.merge(question.category(), 1, Integer::sum);
            }
        }
        playable.forEach((category, total) -> {
            if (total < MIN_ARENA_QUESTIONS) {
                System.out.println("⚠️ " + category + ": " + total
                        + " domande giocabili in arena (sotto le " + MIN_ARENA_QUESTIONS
                        + "): alcune arriveranno da altre categorie.");
            }
        });
    }

    /** Banca caricata, in sola lettura: la usano le prove del Cavallo (N-36). */
    List<BankQuestion> bankQuestions() {
        return List.copyOf(bank);
    }

    private List<BankQuestion> allQuestions() {
        return bank.isEmpty() ? EMERGENCY : bank;
    }

    private List<Ref> playedFor(Long gameId) {
        if (gameId == null || gameId <= 0) {
            return List.of();
        }
        synchronized (gameLedger) {
            return List.copyOf(gameLedger.getOrDefault(gameId, List.of()));
        }
    }

    private void remember(Long gameId, Collection<Ref> refs) {
        if (gameId == null || gameId <= 0 || refs == null || refs.isEmpty()) {
            return;
        }
        synchronized (gameLedger) {
            List<Ref> existing = new ArrayList<>(gameLedger.getOrDefault(gameId, List.of()));
            Set<String> ids = new HashSet<>();
            for (Ref ref : existing) {
                if (ref.id() != null) ids.add(ref.id());
            }
            for (Ref ref : refs) {
                if (ref == null || (ref.id() != null && !ids.add(ref.id()))) {
                    continue;
                }
                existing.add(ref);
            }
            gameLedger.put(gameId, List.copyOf(existing));
        }
    }

    /** Reset partita: la memoria dei collegamenti riparte da zero. */
    public void forgetGame(long gameId) {
        gameLedger.remove(gameId);
    }

    private QuestionConnections.Picker picker(Long gameId) {
        return new QuestionConnections.Picker(playedFor(gameId));
    }

    private Ref ref(BankQuestion question) {
        boolean exemption = question.nonCollegare() || "IMAGE_BLUR".equals(question.type());
        return new Ref(question.id(), question.question(), question.correctAnswer(),
                question.category(), question.group(), exemption);
    }

    private QuestionConnections.Profile profile(BankQuestion question) {
        return bankProfiles.computeIfAbsent(question, current -> QuestionConnections.profile(ref(current)));
    }

    private QuestionConnections.Profile profile(AzzardoQuestion question) {
        return azzardoProfiles.computeIfAbsent(question, current -> QuestionConnections.profile(
                new Ref("az:" + QuestionHistoryService.normalize(current.category()) + ":" + current.level()
                        + ":" + QuestionHistoryService.normalize(current.question()),
                        current.question(), formatNumber(current.value()), current.category(),
                        current.group(), current.nonCollegare())));
    }

    private String factKey(BankQuestion question) {
        String cacheKey = question.id() + "\u0000" + question.category() + "\u0000"
                + question.question() + "\u0000" + question.correctAnswer();
        return factKeyCache.computeIfAbsent(cacheKey, ignored -> QuestionHistoryService.key(
                question.question(), question.correctAnswer(), question.category()));
    }

    private List<BankQuestion> emergencyQuizCandidates() {
        List<BankQuestion> result = new ArrayList<>();
        for (BankQuestion question : EMERGENCY) {
            if ("QUIZ".equals(question.type()) && question.options().size() == 4) {
                result.add(question);
            }
        }
        return result;
    }

    /**
     * Azzardo: otto manche, due giri da quattro categorie (celebrità, canzoni,
     * paesi, storia) con quattro opzioni numeriche vicine tra loro. Il livello
     * arriva dalla difficoltà del round: 1 facile, 2 media, 3 difficile.
     */
    private String azzardoPayload(String category, String difficulty, Predicate<String> isAvailable, Long gameId) {
        int level = levelForDifficulty(difficulty);
        JSONArray questions = new JSONArray();
        Set<String> used = new HashSet<>();
        QuestionConnections.Picker picker = picker(gameId);
        String warning = null;

        for (int lap = 0; lap < AZZARDO_MANCHES / AZZARDO_CATEGORIES.size(); lap++) {
            for (String wanted : AZZARDO_CATEGORIES) {
                Optional<AzzardoQuestion> chosen = azzardoQuestion(wanted, level, used, picker, isAvailable);
                if (chosen.isEmpty()) {
                    continue;
                }
                AzzardoQuestion question = chosen.get();
                if (!question.category().equalsIgnoreCase(wanted) || question.level() != level) {
                    warning = "Pool Azzardo insufficiente: completato con domande di altre categorie o livelli.";
                }
                questions.put(azzardoQuestionPayload(question));
            }
        }
        remember(gameId, picker.selected());

        JSONObject payload = new JSONObject();
        payload.put("type", "AZZARDO");
        payload.put("level", level);
        payload.put("odds", level + 1);
        payload.put("question", "Azzardo: otto manche");
        payload.put("category", category == null ? "" : category);
        payload.put("questions", questions);
        if (warning != null) {
            payload.put("poolWarning", warning);
        }
        payload.put("explain", "Otto manche numeriche, due giri da quattro categorie. Dodici fiches da 50 punti "
                + "vanno puntate tutte: le fiches giuste pagano 50 x quota (2, 3 o 4) x copertura "
                + "(1 risposta 1,0; 2 0,2; 3 0,1; 4 0,05), le sbagliate perdono una parte che scende "
                + "manche dopo manche e riparte a ogni giro. Le non puntate si perdono, chi non punta paga fino a 500.");
        return payload.toString();
    }

    /** Una domanda della categoria e del livello richiesti, senza collegamenti con quelle già uscite. */
    private Optional<AzzardoQuestion> azzardoQuestion(String category, int level, Set<String> used,
            QuestionConnections.Picker picker, Predicate<String> isAvailable) {
        List<AzzardoQuestion> source = azzardoQuestions.isEmpty() ? AZZARDO_EMERGENCY : azzardoQuestions;
        Optional<AzzardoQuestion> chosen = pickAzzardo(source, used, picker, isAvailable,
                question -> question.level() == level && question.category().equalsIgnoreCase(category));
        if (chosen.isEmpty()) {
            chosen = pickAzzardo(source, used, picker, isAvailable, question -> question.level() == level);
        }
        if (chosen.isEmpty()) {
            chosen = pickAzzardo(source, used, picker, isAvailable,
                    question -> question.category().equalsIgnoreCase(category));
        }
        if (chosen.isEmpty()) {
            chosen = pickAzzardo(source, used, picker, isAvailable, question -> true);
        }
        if (chosen.isEmpty()) {
            chosen = pickAzzardo(AZZARDO_EMERGENCY, used, picker, isAvailable, question -> true);
        }
        if (chosen.isEmpty()) {
            // Ultima rete di sicurezza: mai un round Azzardo incompleto.
            List<AzzardoQuestion> fallback = new ArrayList<>(AZZARDO_EMERGENCY);
            Collections.shuffle(fallback, random);
            chosen = fallback.stream().filter(question -> !used.contains(question.question())).findFirst();
        }
        chosen.ifPresent(question -> {
            used.add(question.question());
            picker.add(profile(question));
        });
        return chosen;
    }

    private Optional<AzzardoQuestion> pickAzzardo(List<AzzardoQuestion> source, Set<String> used,
            QuestionConnections.Picker picker, Predicate<String> isAvailable,
            Predicate<AzzardoQuestion> filter) {
        List<AzzardoQuestion> pool = new ArrayList<>();
        for (AzzardoQuestion question : source) {
            if (!filter.test(question) || used.contains(question.question())) {
                continue;
            }
            String key = QuestionHistoryService.key(question.question(), formatNumber(question.value()),
                    question.category());
            if (!isAvailable.test(key)) {
                continue;
            }
            QuestionConnections.Profile profile = profile(question);
            if (picker.allows(profile)) {
                pool.add(question);
            }
        }
        if (pool.isEmpty()) {
            return Optional.empty();
        }
        Collections.shuffle(pool, random);
        return Optional.of(pool.get(0));
    }

    private static String formatNumber(double value) {
        if (Double.isFinite(value) && value == Math.rint(value)) {
            return Long.toString((long) value);
        }
        return java.math.BigDecimal.valueOf(value).stripTrailingZeros().toPlainString();
    }

    private JSONObject azzardoQuestionPayload(AzzardoQuestion question) {
        double step = Math.max(0.0001, question.step());
        List<Double> values = new ArrayList<>();
        for (double offset : new double[] { -2, -1, 0, 1 }) {
            values.add(round2(question.value() + offset * step));
        }
        Collections.shuffle(values, random);

        JSONArray options = new JSONArray();
        int answerIndex = -1;
        for (int i = 0; i < values.size(); i++) {
            double value = values.get(i);
            options.put(value);
            if (answerIndex < 0 && Math.abs(value - question.value()) < 0.0001) {
                answerIndex = i;
            }
        }

        JSONObject payload = new JSONObject();
        payload.put("question", question.question());
        payload.put("category", question.category());
        payload.put("unit", question.unit());
        payload.put("value", question.value());
        payload.put("options", options);
        payload.put("answerIndex", Math.max(0, answerIndex));

        JSONObject media = azzardoMediaService.forQuestion(question.category(), question.question());
        if (media != null) {
            payload.put("media", media);
        }
        return payload;
    }

    private int levelForDifficulty(String difficulty) {
        if (difficulty == null) {
            return 2;
        }
        return switch (difficulty.toLowerCase(Locale.ROOT)) {
            case "facile", "easy" -> 1;
            case "difficile", "hard" -> 3;
            default -> 2;
        };
    }

    private double round2(double value) {
        return Math.round(value * 100) / 100.0;
    }

    private String fromBank(String category, String type, Predicate<String> isAvailable, Long gameId) {
        QuestionConnections.Picker picker = picker(gameId);
        Optional<String> sameCategory = pickPayload(category, type, isAvailable, picker);
        if (sameCategory.isPresent()) {
            remember(gameId, picker.selected());
            return sameCategory.get();
        }
        Optional<String> fallback = pickPayload(null, type, isAvailable, picker);
        String payload = fallback.orElseGet(() -> emergencyPayload(type, category));
        if (fallback.isPresent() && category != null && !category.isBlank()) {
            payload = withPoolWarning(payload,
                    "Pool insufficiente per «" + category + "»: completato con una domanda di un'altra categoria.");
        }
        remember(gameId, picker.selected());
        return payload;
    }

    /** Mescola i candidati e restituisce il primo payload con domanda non ancora uscita. */
    private Optional<String> pickPayload(String category, String type, Predicate<String> isAvailable,
            QuestionConnections.Picker picker) {
        List<BankQuestion> shuffled = candidates(category, type);
        Collections.shuffle(shuffled, random);
        for (BankQuestion question : shuffled) {
            QuestionConnections.Profile profile = profile(question);
            if (!picker.allows(profile)) {
                continue;
            }
            Optional<String> payload = toPayload(question);
            if (payload.isPresent() && isAvailable.test(payloadDedupeKey(payload.get())) && picker.add(profile)) {
                return payload;
            }
        }
        return Optional.empty();
    }

    private static String withPoolWarning(String payload, String warning) {
        try {
            return new JSONObject(payload).put("poolWarning", warning).toString();
        } catch (Exception ignored) {
            return payload;
        }
    }

    /** I quattro ambiti della banca Celebrità, nell'ordine delle manche. */
    private static final List<String> IMAGE_BLUR_AMBIT_NAMES = List.of(
            "Arte, Letteratura, Storia, Scienza",
            "Musica",
            "Cinema, TV, Spettacolo, Attualità",
            "Sport, Motori");
    // Quattro manche da 500: il round vale 2000, da −2000 a +2000.
    private static final int[] IMAGE_BLUR_MANCHE_POINTS = { 500, 500, 500, 500 };
    // La lunghezza dell'array resta la fonte del minimo: IMAGE_BLUR_MANCHES è solo l'accesso.

    /**
     * Volto da indovinare: il pool è la banca Celebrità — oltre centosettanta
     * persone, ognuna con quattro indizi e la fonte — e non le sei domande
     * fisse della banca. Con la banca volti installata restano solo le persone
     * che hanno davvero una foto locale: il segnaposto vale per un clone senza
     * media, dove nessuna immagine è disponibile offline. Senza banca indizi si
     * torna alle domande fisse, come prima.
     */
    private String celebrityPayload(String category, Predicate<String> isAvailable, Long gameId) {
        QuestionConnections.Picker picker = picker(gameId);
        List<String> people = new ArrayList<>(localMedia.namesWithClues());
        // BUG-INDOVINA-01: con la banca volti installata si pesca solo chi ha
        // una foto locale. Prima il pool comprendeva anche le persone senza
        // volto (tutto l'ambito 1) e la TV mostrava «IMMAGINE NON DISPONIBILE».
        if (localMedia.hasPeople()) {
            people.removeIf(name -> localMedia.person(name).isEmpty());
        }
        if (people.isEmpty()) {
            return fromBank(category, "IMAGE_BLUR", isAvailable, gameId);
        }

        // Una persona per ambito: quattro manche con categorie davvero diverse.
        // Chi non ha l'ambito nel file resta nel gruppo di riserva e viene usato
        // solo se un ambito è rimasto senza nomi.
        Map<Integer, List<String>> byAmbit = new LinkedHashMap<>();
        for (int ambit = 1; ambit <= 4; ambit++) {
            byAmbit.put(ambit, new ArrayList<>());
        }
        List<String> spare = new ArrayList<>();
        for (String name : people) {
            int ambit = localMedia.ambito(name)
                    .orElseGet(() -> localMedia.person(name)
                            .map(person -> ambitForCategory(person.category()))
                            .orElse(0));
            if (ambit >= 1 && ambit <= 4) {
                byAmbit.get(ambit).add(name);
            } else {
                spare.add(name);
            }
        }
        byAmbit.values().forEach(group -> Collections.shuffle(group, random));
        Collections.shuffle(spare, random);

        List<String> chosen = new ArrayList<>(4);
        for (int ambit = 1; ambit <= 4; ambit++) {
            for (String name : byAmbit.get(ambit)) {
                if (!chosen.contains(name) && picker.allows(voltoRef(name))) {
                    chosen.add(name);
                    break;
                }
            }
        }
        for (String name : spare) {
            if (chosen.size() >= 4) break;
            if (!chosen.contains(name) && picker.allows(voltoRef(name))) chosen.add(name);
        }
        for (String name : people) {
            if (chosen.size() >= 4) break;
            if (!chosen.contains(name) && picker.allows(voltoRef(name))) chosen.add(name);
        }
        if (chosen.size() < 4) {
            return fromBank(category, "IMAGE_BLUR", isAvailable, gameId);
        }

        List<QuestionConnections.Ref> chosenRefs = new ArrayList<>();
        JSONArray manches = new JSONArray();
        for (int index = 0; index < 4; index++) {
            String name = chosen.get(index);
            BankQuestion question = new BankQuestion(
                    "volto:" + name, "Celebrità", "IMAGE_BLUR", "facile", "",
                    "Chi è questa persona?", name, List.of(), null, null, true);
            chosenRefs.add(ref(question));
            Optional<String> single = toPayload(question);
            if (single.isEmpty()) continue;
            JSONObject manche = new JSONObject(single.get());
            manche.put("manche", index + 1);
            // L'ambito è quello primario della banca indizi, non la posizione:
            // così il payload dichiara la stessa categoria con cui è stato scelto.
            int ambito = localMedia.ambito(name).orElse(index + 1);
            manche.put("ambito", ambito);
            manche.put("ambitoNome", IMAGE_BLUR_AMBIT_NAMES.get(ambito - 1));
            manche.put("categoryLabel", IMAGE_BLUR_AMBIT_NAMES.get(ambito - 1));
            manche.put("points", IMAGE_BLUR_MANCHE_POINTS[index]);
            manches.put(manche);
        }
        if (manches.length() < 4) {
            return fromBank(category, "IMAGE_BLUR", isAvailable, gameId);
        }

        JSONObject payload = new JSONObject(manches.getJSONObject(0).toString());
        payload.put("type", "IMAGE_BLUR");
        payload.put("category", "Celebrità");
        payload.put("categoryLabel", IMAGE_BLUR_AMBIT_NAMES.get(0));
        payload.put("question", "Chi è questa persona?");
        payload.put("manches", manches);
        payload.put("totalManches", manches.length());
        payload.put("manche", 1);
        String serialized = payload.toString();
        // Stessa deduplica delle altre modalità: se il pacchetto di quattro volti è
        // già uscito si ripiega sulla banca fissa invece di ripeterlo.
        if (isAvailable.test(payloadDedupeKey(serialized))) {
            picker.addAll(chosenRefs);
            remember(gameId, picker.selected());
            return serialized;
        }
        return fromBank(category, "IMAGE_BLUR", isAvailable, gameId);
    }

    private static QuestionConnections.Ref voltoRef(String name) {
        return new QuestionConnections.Ref("volto:" + name, "Chi è questa persona?", name, "Celebrità",
                null, true);
    }

    /** Categoria della banca media → uno dei tre ambiti delle manche. */
    private static int ambitForCategory(String category) {
        String value = category == null ? "" : category.trim().toLowerCase(Locale.ROOT);
        return switch (value) {
            case "musica" -> 2;
            case "sport", "cinema", "televisione", "tv", "spettacolo" -> 3;
            case "storia", "arte", "scienza", "letteratura" -> 1;
            default -> 0;
        };
    }

    private List<BankQuestion> candidates(String category, String type) {
        List<BankQuestion> found = new ArrayList<>();
        for (BankQuestion question : allQuestions()) {
            if (!question.type().equalsIgnoreCase(type)) {
                continue;
            }
            if (category != null && !question.category().equalsIgnoreCase(category)) {
                continue;
            }
            if (question.question().isBlank() || question.correctAnswer().isBlank()) {
                continue;
            }
            found.add(question);
        }
        return found;
    }

    private Optional<String> toPayload(BankQuestion question) {
        JSONObject payload = new JSONObject();
        payload.put("question", question.question());
        payload.put("type", question.type());
        payload.put("category", question.category());
        payload.put("difficulty", question.difficulty());
        payload.put("correctAnswer", question.correctAnswer());
        payload.put("options", question.options().isEmpty() ? JSONObject.NULL : new JSONArray(question.options()));
        if (question.explanation() != null && !question.explanation().isBlank()) {
            payload.put("explanation", question.explanation());
        }
        if ("IMAGE_BLUR".equals(question.type())) {
            CelebrityPhoto photo = resolveCelebrityPhoto(question.correctAnswer());
            String imageUrl = photo == null ? null : photo.url();
            // La domanda resta giocabile anche senza foto: la TV mostra il
            // segnaposto con l'iniziale invece di saltare il round.
            payload.put("imageUrl", imageUrl == null ? "" : imageUrl);
            payload.put("imageFallback", imageUrl == null || imageUrl.isBlank());
            // Foto di riserva per la TV: se il file locale è sparito, la
            // schermata passa alla voce Wikipedia senza restare sul segnaposto.
            String fallbackImageUrl = "";
            if (imageUrl != null && !imageUrl.isBlank()) {
                String reliable = celebrityImageService.getReliableImageUrl(question.correctAnswer());
                fallbackImageUrl = reliable == null ? "" : reliable;
            }
            payload.put("fallbackImageUrl", fallbackImageUrl);

            // Misure della foto: la TV riserva la cornice della proporzione
            // giusta prima che l'immagine arrivi (0 = misura sconosciuta, e la
            // TV ripiega sul 4/3).
            payload.put("imageWidth", photo == null ? 0 : photo.width());
            payload.put("imageHeight", photo == null ? 0 : photo.height());

            // Indizi già ripuliti dal nome: la TV ne svela uno ogni pochi
            // secondi, dal più vago al più diretto.
            List<String> clues = cluesFor(question.correctAnswer());
            if (!clues.isEmpty()) {
                payload.put("clues", new JSONArray(clues));
            }
        }
        return Optional.of(payload.toString());
    }

    /**
     * Foto del personaggio: prima la banca media locale, poi TMDB, infine
     * Wikipedia. Quest'ultima non richiede chiavi ed evita che la TV resti
     * senza volto quando TMDB non è configurato. Se manca anche lì, la TV
     * mostra il segnaposto con l'iniziale.
     */
    /** Foto con le sue misure: 0×0 quando la fonte non le dichiara. */
    private record CelebrityPhoto(String url, int width, int height) {
    }

    private CelebrityPhoto resolveCelebrityPhoto(String celebrity) {
        LocalMediaBankService.Person localPhoto = localMedia.person(celebrity).orElse(null);
        if (localPhoto != null) {
            return new CelebrityPhoto(localMedia.url(localPhoto.file()), 0, 0);
        }
        // Chi non ha la foto locale non resta senza volto: si prova TMDB e poi
        // Wikipedia. Il ripiego remoto è anche la rete di sicurezza quando il
        // file locale indicato dall'indice non esiste più.

        String imageUrl = tmdbImageService.getCelebrityImageUrl(celebrity);
        if (imageUrl != null && !imageUrl.isBlank()) {
            return new CelebrityPhoto(imageUrl, 0, 0);
        }

        // Senza chiave TMDB la foto restava vuota. Wikipedia non richiede
        // chiavi e copre tutte le celebrità della banca; la stessa risposta
        // porta anche le misure dell'immagine, senza chiamate in più.
        return celebrityImageService.summary(celebrity)
                .filter(found -> found.imageUrl() != null && !found.imageUrl().isBlank())
                .map(found -> new CelebrityPhoto(
                        found.imageUrl(), found.imageWidth(), found.imageHeight()))
                .orElse(null);
    }

    /**
     * Indizi: dalla banca locale quando c'è, altrimenti da Wikipedia. Con la
     * banca installata non si esce comunque in rete.
     */
    private List<String> cluesFor(String celebrity) {
        // Prima la banca degli indizi versionata: quattro frasi vere, già ordinate
        // dal più ampio al più specifico e con la fonte. Senza, restano gli
        // indizi ricavati dalla biografia come prima.
        List<LocalMediaBankService.Clue> curated = localMedia.clues(celebrity);
        if (curated.size() == 4) {
            return curated.stream().map(LocalMediaBankService.Clue::testo).toList();
        }

        LocalMediaBankService.Person local = localMedia.person(celebrity).orElse(null);
        if (local != null) {
            return celebrityImageService.cluesFromLocal(
                    celebrity, local.description(), local.extract());
        }
        return localMedia.hasPeople() ? List.of() : celebrityImageService.getClues(celebrity);
    }

    /**
     * Ultima spiaggia: una sola manche per occorrenza. La categoria viene
     * estratta per questa occorrenza e resta fissa; ogni squadra sceglie un
     * livello mai consumato nelle occorrenze precedenti della stessa partita.
     * Il payload contiene le cinque domande, una per livello.
     */
    private String ultimaSpiaggiaPayload(String category, Predicate<String> isAvailable, Long gameId) {
        List<String> categories = ultimaSpiaggiaCategories();
        if (categories.isEmpty()) {
            return ultimaSpiaggiaFallback(category, isAvailable, gameId);
        }

        Collections.shuffle(categories, random);
        if (category != null && !category.isBlank()) {
            for (int index = 0; index < categories.size(); index++) {
                if (categories.get(index).equalsIgnoreCase(category)) {
                    categories.add(0, categories.remove(index));
                    break;
                }
            }
        }

        // Si usa la prima categoria che abbia cinque domande nuove e non
        // collegate: le occorrenze successive avranno una nuova estrazione.
        for (String candidate : categories) {
            QuestionConnections.Picker picker = picker(gameId);
            JSONObject round = ultimaSpiaggiaRound(1, candidate, isAvailable, new HashSet<>(), picker);
            if (round == null) {
                continue;
            }

            JSONObject payload = new JSONObject();
            payload.put("type", "ULTIMA_SPIAGGIA");
            payload.put("category", round.optString("category", ""));
            payload.put("question", "Ultima spiaggia");
            payload.put("questions", round.getJSONArray("questions"));
            // Un solo round: il campo resta per la compatibilità e per la
            // chiave di deduplica dell'intero pacchetto di cinque domande.
            payload.put("rounds", new JSONArray().put(round));
            if (category != null && !category.isBlank() && !candidate.equalsIgnoreCase(category)) {
                payload.put("poolWarning", "Pool insufficiente per «" + category
                        + "»: Ultima spiaggia completata con la categoria affine «" + candidate + "».");
            }
            payload.put("explain", "Una categoria per occorrenza. Ogni squadra sceglie un livello "
                    + "da 100 a 500 mai usato nelle occorrenze precedenti; giusta paga il livello, "
                    + "sbagliata o scaduta costa metà.");
            remember(gameId, picker.selected());
            return payload.toString();
        }

        return ultimaSpiaggiaFallback(category, isAvailable, gameId);
    }

    private JSONObject ultimaSpiaggiaRound(int roundNumber, String category,
            Predicate<String> isAvailable, Set<String> used, QuestionConnections.Picker picker) {
        JSONArray questions = new JSONArray();
        Set<String> roundUsed = new HashSet<>(used);

        for (int index = 0; index < ULTIMA_SPIAGGIA_LEVELS.length; index++) {
            BankQuestion picked = pickUltimaSpiaggiaQuestion(
                    category, ULTIMA_SPIAGGIA_BANDS[index], isAvailable, roundUsed, picker);
            if (picked == null) {
                return null;
            }
            roundUsed.add(QuestionHistoryService.key(
                    picked.question(), picked.correctAnswer(), picked.category()));
            // Stesso testo, risposta scritta in modo diverso: per il giocatore
            // resta la stessa domanda, quindi non deve occupare un altro livello.
            roundUsed.add(questionTextKey(picked));

            List<String> options = new ArrayList<>(picked.options());
            Collections.shuffle(options, random);
            questions.put(new JSONObject()
                    .put("level", ULTIMA_SPIAGGIA_LEVELS[index])
                    // Fascia reale della domanda: così un livello alto non può
                    // spacciare una facile per difficile senza che si veda.
                    .put("difficulty", picked.band() == null ? picked.difficulty() : picked.band())
                    .put("question", picked.question())
                    .put("category", picked.category())
                    .put("options", new JSONArray(options))
                    .put("correctAnswer", picked.correctAnswer()));
        }

        used.addAll(roundUsed);
        return new JSONObject()
                .put("round", roundNumber)
                .put("category", category)
                .put("questions", questions);
    }

    private List<String> ultimaSpiaggiaCategories() {
        List<String> categories = new ArrayList<>();
        for (BankQuestion question : allQuestions()) {
            if ("QUIZ".equals(question.type()) && question.options().size() == 4
                    && !question.category().isBlank()
                    && !categories.contains(question.category())) {
                categories.add(question.category());
            }
        }
        return categories;
    }

    private List<BankQuestion> ultimaSpiaggiaPool(String category) {
        List<BankQuestion> pool = new ArrayList<>();
        for (BankQuestion question : allQuestions()) {
            if (!"QUIZ".equals(question.type()) || question.options().size() != 4) {
                continue;
            }
            if (!question.category().equalsIgnoreCase(category)) {
                continue;
            }
            pool.add(question);
        }
        return pool;
    }

    /**
     * Una domanda nuova per il livello, nella categoria del round. Se la
     * categoria non ha una domanda della fascia, il round si scarta e la
     * chiamante prova un'altra categoria.
     */
    private BankQuestion pickUltimaSpiaggiaQuestion(String category, String band,
            Predicate<String> isAvailable, Set<String> used, QuestionConnections.Picker picker) {
        List<BankQuestion> pool = ultimaSpiaggiaPool(category);

        List<BankQuestion> sameBand = new ArrayList<>();
        for (BankQuestion question : pool) {
            // Solo la fascia dichiarata: il ripiego su un'altra fascia era il
            // difetto che faceva arrivare una facile sul livello 500.
            if (question.band() != null && question.band().equalsIgnoreCase(band)) {
                sameBand.add(question);
            }
        }
        Collections.shuffle(sameBand, random);
        for (BankQuestion question : sameBand) {
            if (!isFresh(question, isAvailable, used)) {
                continue;
            }
            QuestionConnections.Profile profile = profile(question);
            if (picker.allows(profile) && picker.add(profile)) {
                return question;
            }
        }
        return null;
    }

    private String ultimaSpiaggiaFallback(String requested, Predicate<String> isAvailable, Long gameId) {
        QuestionConnections.Picker picker = picker(gameId);
        List<BankQuestion> preferred = new ArrayList<>();
        List<BankQuestion> other = new ArrayList<>();
        for (BankQuestion question : allQuestions()) {
            if (!"QUIZ".equals(question.type()) || question.options().size() != 4) {
                continue;
            }
            if (requested != null && !requested.isBlank() && question.category().equalsIgnoreCase(requested)) {
                preferred.add(question);
            } else {
                other.add(question);
            }
        }
        Collections.shuffle(preferred, random);
        Collections.shuffle(other, random);
        List<BankQuestion> pool = new ArrayList<>(preferred);
        pool.addAll(other);
        pool.addAll(emergencyQuizCandidates());

        Set<String> used = new HashSet<>();
        List<BankQuestion> picked = new ArrayList<>();
        for (BankQuestion question : pool) {
            if (picked.size() >= 5) break;
            if (!isFresh(question, isAvailable, used)) continue;
            QuestionConnections.Profile profile = profile(question);
            if (!picker.allows(profile) || !picker.add(profile)) continue;
            picked.add(question);
            used.add(QuestionHistoryService.key(question.question(), question.correctAnswer(), question.category()));
            used.add(questionTextKey(question));
        }
        // Rete di sicurezza: mai un round Ultima spiaggia incompleto.
        for (BankQuestion question : emergencyQuizCandidates()) {
            if (picked.size() >= 5) break;
            if (picked.contains(question)) continue;
            picked.add(question);
        }
        // Se anche la banca di riserva fosse troppo corta, si completa con le
        // domande già in banca senza mai lasciare il round a metà.
        for (BankQuestion question : allQuestions()) {
            if (picked.size() >= 5) break;
            if (picked.contains(question)) continue;
            if ("QUIZ".equals(question.type()) && question.options().size() == 4) {
                picked.add(question);
            }
        }

        String roundCategory = requested != null && !requested.isBlank()
                ? requested : picked.get(0).category();
        JSONArray questions = new JSONArray();
        for (int index = 0; index < Math.min(5, picked.size()); index++) {
            BankQuestion question = picked.get(index);
            List<String> options = new ArrayList<>(question.options());
            Collections.shuffle(options, random);
            questions.put(new JSONObject()
                    .put("level", ULTIMA_SPIAGGIA_LEVELS[index])
                    .put("difficulty", question.band() == null ? question.difficulty() : question.band())
                    .put("question", question.question())
                    .put("category", question.category())
                    .put("options", new JSONArray(options))
                    .put("correctAnswer", question.correctAnswer()));
        }
        JSONObject round = new JSONObject()
                .put("round", 1)
                .put("category", roundCategory)
                .put("questions", questions);
        JSONObject payload = new JSONObject();
        payload.put("type", "ULTIMA_SPIAGGIA");
        payload.put("category", roundCategory);
        payload.put("question", "Ultima spiaggia");
        payload.put("questions", questions);
        payload.put("rounds", new JSONArray().put(round));
        payload.put("poolWarning", "Pool Ultima spiaggia insufficiente: completato con domande di altre categorie o di riserva.");
        payload.put("explain", "Una categoria per occorrenza. Ogni squadra sceglie un livello "
                + "da 100 a 500 mai usato nelle occorrenze precedenti; giusta paga il livello, "
                + "sbagliata o scaduta costa metà.");
        remember(gameId, picker.selected());
        return payload.toString();
    }

    private boolean isFresh(BankQuestion question, Predicate<String> isAvailable, Set<String> used) {
        String key = factKey(question);
        return !used.contains(key) && !used.contains(questionTextKey(question)) && isAvailable.test(key);
    }

    /** Deduplica per testo: la stessa domanda non cambia se cambia la risposta. */
    private String questionTextKey(BankQuestion question) {
        return "text|" + QuestionHistoryService.normalize(question.question());
    }

    /**
     * Quiz a quattro manches: quattro domande della stessa categoria con la
     * combinazione di difficolta del round. Ogni domanda porta con se il tetto
     * punti del mix (vedi {@link QuizService#manchePoints}), cosi quattro
     * risposte esatte a tempo zero valgono esattamente 1000 punti.
     */
    private String quizPayload(String category, Predicate<String> isAvailable, Long gameId) {
        String[] pattern = QUIZ_PATTERNS[random.nextInt(QUIZ_PATTERNS.length)];
        List<BankQuestion> picked = new ArrayList<>();
        Set<String> used = new HashSet<>();
        QuestionConnections.Picker picker = picker(gameId);
        String warning = null;

        for (String difficulty : pattern) {
            BankQuestion question = pickQuizQuestion(category, difficulty, isAvailable, used, picker);
            if (question == null) {
                question = pickQuizQuestion(null, difficulty, isAvailable, used, picker);
            }
            if (question == null) {
                // Banca corta: si accetta anche una difficolta diversa, ma la
                // domanda resta nuova e giocabile.
                question = pickQuizQuestion(category, null, isAvailable, used, picker);
            }
            if (question == null) {
                question = pickQuizQuestion(null, null, isAvailable, used, picker);
            }
            if (question == null) {
                continue;
            }
            if (category != null && !category.isBlank() && !question.category().equalsIgnoreCase(category)) {
                warning = "Pool insufficiente per «" + category
                        + "»: completato con domande di una categoria affine.";
            }
            picked.add(question);
            used.add(factKey(question));
        }

        // Riempimento dalla banca di riserva: il round resta sempre da quattro.
        if (picked.size() < QUIZ_QUESTIONS) {
            List<BankQuestion> emergency = new ArrayList<>(emergencyQuizCandidates());
            Collections.shuffle(emergency, random);
            for (BankQuestion question : emergency) {
                if (picked.size() >= QUIZ_QUESTIONS) break;
                String key = factKey(question);
                if (used.contains(key) || !isAvailable.test(key)) continue;
                QuestionConnections.Profile profile = profile(question);
                if (!picker.allows(profile) || !picker.add(profile)) continue;
                picked.add(question);
                used.add(key);
            }
            warning = "Pool insufficiente per «" + (category == null ? "Quiz" : category)
                    + "»: completato con domande di riserva.";
        }
        // Rete di sicurezza estrema: mai un round Quiz incompleto.
        for (BankQuestion question : emergencyQuizCandidates()) {
            if (picked.size() >= QUIZ_QUESTIONS) break;
            if (!picked.contains(question)) picked.add(question);
        }
        remember(gameId, picker.selected());

        List<String> difficulties = new ArrayList<>();
        for (BankQuestion question : picked) {
            difficulties.add(question.difficulty());
        }
        int[] manchePoints = QuizService.manchePoints(difficulties);

        JSONArray questions = new JSONArray();
        for (int index = 0; index < picked.size(); index++) {
            BankQuestion question = picked.get(index);
            int maxPoints = manchePoints[index];

            List<String> options = new ArrayList<>(question.options());
            Collections.shuffle(options, random);
            questions.put(new JSONObject()
                    .put("question", question.question())
                    .put("options", new JSONArray(options))
                    .put("correctAnswer", question.correctAnswer())
                    .put("difficulty", normalizeQuizDifficulty(question.difficulty()))
                    .put("maxPoints", maxPoints)
                    .put("category", question.category()));
        }

        JSONObject first = questions.getJSONObject(0);
        JSONObject payload = new JSONObject();
        payload.put("type", "QUIZ");
        payload.put("question", first.getString("question"));
        payload.put("options", first.getJSONArray("options"));
        payload.put("correctAnswer", first.getString("correctAnswer"));
        payload.put("category", first.optString("category", category == null ? "" : category));
        payload.put("difficulty", normalizeQuizDifficulty(picked.get(0).difficulty()));
        payload.put("questions", questions);
        payload.put("manches", questions.length());
        if (warning != null) {
            payload.put("poolWarning", warning);
        }
        payload.put("explain", "Quattro manches: ogni domanda vale fino a 1000 diviso per il peso "
                + "della sua difficolta. Rispondere subito vale il massimo, il tempo taglia i punti.");
        return payload.toString();
    }

    /** Una domanda Quiz mai usata, preferendo la categoria e la difficolta richieste. */
    private BankQuestion pickQuizQuestion(String category, String difficulty,
            Predicate<String> isAvailable, Set<String> used, QuestionConnections.Picker picker) {
        List<BankQuestion> candidates = new ArrayList<>();
        for (BankQuestion question : allQuestions()) {
            if (!"QUIZ".equals(question.type()) || question.options().size() != 4
                    || question.options().isEmpty()) {
                continue;
            }
            if (category != null && !question.category().equalsIgnoreCase(category)) {
                continue;
            }
            if (difficulty != null && !question.difficulty().equalsIgnoreCase(difficulty)) {
                continue;
            }
            String key = factKey(question);
            if (used.contains(key)) {
                continue;
            }
            QuestionConnections.Profile profile = profile(question);
            if (!picker.allows(profile)) {
                continue;
            }
            if (!isAvailable.test(key)) {
                continue;
            }
            candidates.add(question);
        }
        if (candidates.isEmpty()) {
            return null;
        }
        BankQuestion chosen = candidates.get(random.nextInt(candidates.size()));
        if (!picker.add(profile(chosen))) {
            return null;
        }
        return chosen;
    }

    private String normalizeQuizDifficulty(String difficulty) {
        String value = difficulty == null ? "" : difficulty.toLowerCase(Locale.ROOT);
        return switch (value) {
            case "facile", "easy" -> "facile";
            case "difficile", "hard" -> "difficile";
            default -> "medio";
        };
    }

    private String pickRandomProverb() {
        return PROVERBS[random.nextInt(PROVERBS.length)];
    }

    /**
     * Proverbio non ancora uscito nella partita, pescato a rotazione: il mazzo
     * contiene ogni frase una volta sola e si ricarica solo quando è finito.
     * Le frasi uscite nelle serate precedenti restano in fondo, così la prima
     * Ruota della serata non riapre con quella di ieri. La chiave passata a
     * {@code isAvailable} è la stessa che il controller prenota con
     * {@link #payloadDedupeKey(String)}. Se la partita ha già usato tutto il
     * mazzo si riparte da capo invece di far fallire il round.
     */
    private synchronized String pickRandomProverb(Predicate<String> isAvailable) {
        for (int attempt = 0; attempt < PROVERBS.length * 2; attempt++) {
            if (proverbBag.isEmpty()) {
                refillProverbBag();
            }
            String candidate = proverbBag.poll();
            if (isAvailable.test(payloadDedupeKey(candidate))) {
                rememberProverb(candidate);
                return candidate;
            }
        }
        return pickRandomProverb();
    }

    /** Ricarica il mazzo: prima le frasi mai uscite, in fondo quelle recenti. */
    private void refillProverbBag() {
        List<String> deck = new ArrayList<>(List.of(PROVERBS));
        Collections.shuffle(deck, random);
        // Sort stabile: le frasi appena uscite finiscono in fondo al mazzo.
        deck.sort(Comparator.comparing(proverbsRecentlyPlayed::contains));
        proverbBag.addAll(deck);
    }

    /** Tiene memoria delle ultime frasi: è lo storico fra una serata e l'altra. */
    private void rememberProverb(String proverb) {
        proverbsRecentlyPlayed.remove(proverb);
        proverbsRecentlyPlayed.addLast(proverb);
        if (proverbsRecentlyPlayed.size() > PROVERBS_HISTORY) {
            proverbsRecentlyPlayed.removeFirst();
        }
    }

    /**
     * Proverbio diverso dal primo e non ancora uscito nella partita: serve alla
     * seconda manche della Ruota (N-26). Se il mazzo non offre di meglio si
     * riparte dal primo disponibile, invece di far fallire il round.
     */
    public String nextProverb(String exclude, Predicate<String> isAvailable) {
        return pickRandomProverb(key -> isAvailable.test(key)
                && !key.equals(payloadDedupeKey(exclude)));
    }

    private String arenaWrapper() {
        JSONObject wrapper = new JSONObject();
        wrapper.put("type", "ARENA");
        wrapper.put("questions", new JSONArray());
        return wrapper.toString();
    }

    /**
     * Round Musica della partita: tema e cinque manche decisi dal server, con il
     * sacchetto dei temi e i brani già suonati persistiti nello stato della
     * partita (non in campi statici né nel mode della TV).
     */
    public String musicPayload(long gameId) {
        if (musicRounds != null && musicRounds.available()) {
            String payload = musicRounds.nextRoundPayload(gameId);
            if (payload != null) {
                return payload;
            }
            System.out.println("⚠️ Musica: nessun tema con brani nuovi per la partita " + gameId
                    + ": si ripiega sul brano singolo.");
        }
        return musicPayload();
    }

    /** Reset della partita: il sacchetto dei temi e i brani usati ripartono da zero. */
    public void forgetMusicRound(long gameId) {
        if (musicRounds != null) {
            musicRounds.forget(gameId);
        }
    }

    private String musicPayload() {
        if (localMedia.hasTracks()) {
            List<LocalMediaBankService.Track> localTracks = localMedia.tracks();
            LocalMediaBankService.Track localTrack = localTracks.get(random.nextInt(localTracks.size()));
            String cover = localMedia.url(localTrack.albumCover());

            JSONObject payload = new JSONObject();
            payload.put("type", "MUSIC");
            payload.put("songTitle", localTrack.title());
            payload.put("artist", localTrack.artist());
            payload.put("previewUrl", localMedia.url(localTrack.file()));
            payload.put("albumCover", cover == null ? JSONObject.NULL : cover);
            payload.put("year", localTrack.year());
            payload.put("source", "banca-media");
            payload.put("audioReady", true);
            payload.put("payload", JSONObject.NULL);
            return payload.toString();
        }

        MusicTrackDto track = appleMusicCuratorService.getFamousSong();
        if (track.previewUrl == null || track.previewUrl.isBlank()) {
            // Doppia estrazione: la prima può arrivare da una risposta iTunes
            // incompleta. La riserva del servizio ha sempre una preview reale.
            track = appleMusicCuratorService.getFamousSong();
        }

        JSONObject payload = new JSONObject();
        payload.put("type", "MUSIC");
        payload.put("songTitle", track.title);
        payload.put("artist", track.artist);
        payload.put("previewUrl", track.previewUrl);
        payload.put("albumCover", track.albumCover);
        payload.put("year", track.year);
        payload.put("source", track.source);
        payload.put("audioReady", track.previewUrl != null && !track.previewUrl.isBlank());
        payload.put("payload", JSONObject.NULL);
        return payload.toString();
    }

    /** Ultima spiaggia: payload valido costruito dalle domande di emergenza. */
    private String emergencyPayload(String type, String category) {
        BankQuestion question = EMERGENCY.stream()
                .filter(candidate -> candidate.type().equalsIgnoreCase(type))
                .findFirst()
                .orElse(EMERGENCY.get(0));

        JSONObject payload = new JSONObject();
        payload.put("question", question.question());
        payload.put("type", type);
        payload.put("category", category == null ? question.category() : category);
        payload.put("difficulty", question.difficulty());
        payload.put("correctAnswer", question.correctAnswer());
        payload.put("options", question.options().isEmpty() ? JSONObject.NULL : new JSONArray(question.options()));
        return payload.toString();
    }

    private List<BankQuestion> loadBank() {
        Resource resource = questionsResource;
        if (resource == null || !resource.exists()) {
            System.out.println("⚠️ Banca domande assente: il gioco usa solo le domande di emergenza.");
            return List.of();
        }
        try (InputStream stream = resource.getInputStream()) {
            String json = new String(stream.readAllBytes(), StandardCharsets.UTF_8);
            JSONArray items = new JSONObject(json).optJSONArray("questions");
            List<BankQuestion> loaded = new ArrayList<>();
            if (items != null) {
                for (int index = 0; index < items.length(); index++) {
                    JSONObject item = items.optJSONObject(index);
                    if (item == null) {
                        continue;
                    }
                    JSONArray rawOptions = item.optJSONArray("options");
                    List<String> options = new ArrayList<>();
                    if (rawOptions != null) {
                        for (int option = 0; option < rawOptions.length(); option++) {
                            options.add(rawOptions.optString(option));
                        }
                    }
                    String group = item.optString("gruppo", "").trim();
                    loaded.add(new BankQuestion(
                            item.optString("id", "q" + index),
                            item.optString("category", ""),
                            item.optString("type", "QUIZ").toUpperCase(Locale.ROOT),
                            item.optString("difficulty", "medio"),
                            item.has("spiaggiaBand") ? item.optString("spiaggiaBand", "") : null,
                            item.optString("question", ""),
                            item.optString("correctAnswer", ""),
                            List.copyOf(options),
                            item.optString("explanation", null),
                            group.isEmpty() ? null : group,
                            item.optBoolean("nonCollegare", false)));
                }
            }
            System.out.println("Banca domande caricata: " + loaded.size() + " domande.");
            return List.copyOf(loaded);
        } catch (Exception error) {
            System.out.println("⚠️ Banca domande illeggibile (" + error.getMessage() + "): uso le domande di emergenza.");
            return List.of();
        }
    }

    /**
     * Banca Bomba: affermazioni vere e false su fatti verificabili. Le false
     * cambiano un dettaglio solo (anno, luogo, nome), mai un fatto assurdo.
     */
    private List<BombaStatement> loadBombaStatements() {
        Resource resource = bombaResource;
        if (resource == null || !resource.exists()) {
            System.out.println("⚠️ Banca Bomba assente: il tabellone usa le affermazioni di riserva.");
            return List.of();
        }
        try (InputStream stream = resource.getInputStream()) {
            String json = new String(stream.readAllBytes(), StandardCharsets.UTF_8);
            JSONArray rows = new JSONObject(json).optJSONArray("statements");
            List<BombaStatement> loaded = new ArrayList<>();
            for (int index = 0; rows != null && index < rows.length(); index++) {
                JSONObject row = rows.optJSONObject(index);
                if (row == null) {
                    continue;
                }
                String statement = row.optString("statement", "");
                if (statement.isBlank() || !row.has("true")) {
                    continue;
                }
                loaded.add(new BombaStatement(
                        row.optString("id", "bomba-" + index),
                        row.optString("category", "Fatti"),
                        statement,
                        row.optBoolean("true", false),
                        row.optString("source", "")));
            }
            System.out.println("Banca Bomba caricata: " + loaded.size() + " affermazioni.");
            return List.copyOf(loaded);
        } catch (Exception error) {
            System.out.println("⚠️ Banca Bomba illeggibile (" + error.getMessage() + "): uso le affermazioni di riserva.");
            return List.of();
        }
    }

    /**
     * Banca di Azzardo: trenta domande per categoria e livello, generate da
     * scripts/generate-questions/build_azzardo_bank.py. Se il file manca o è
     * illeggibile resta la tenuta minima, così il round parte comunque.
     */
    /** Argomenti «quali di questi…?»: 25 salvi e 10 bombe per voce. */
    private List<BombaTopic> loadBombaTopics() {
        Resource resource = bombaResource;
        if (resource == null || !resource.exists()) {
            return List.of();
        }
        try (InputStream stream = resource.getInputStream()) {
            String json = new String(stream.readAllBytes(), StandardCharsets.UTF_8);
            JSONArray rows = new JSONObject(json).optJSONArray("topics");
            List<BombaTopic> loaded = new ArrayList<>();
            for (int index = 0; rows != null && index < rows.length(); index++) {
                JSONObject row = rows.optJSONObject(index);
                if (row == null) {
                    continue;
                }
                List<String> safe = strings(row.optJSONArray("safe"));
                List<String> intruders = strings(row.optJSONArray("intruders"));
                List<String> sources = strings(row.optJSONArray("sources"));
                String prompt = row.optString("prompt", "").trim();
                String difficulty = row.optString("difficulty", "").trim().toLowerCase(Locale.ROOT);
                if (prompt.isEmpty() || safe.size() < 25 || intruders.size() < 10 || sources.isEmpty()
                        || !BOMBA_DIFFICULTIES.contains(difficulty)) {
                    continue;
                }
                loaded.add(new BombaTopic(row.optString("id", "bomba-top-" + index), prompt,
                        List.copyOf(safe), List.copyOf(intruders), List.copyOf(sources), difficulty));
            }
            System.out.println("Banca Bomba F-23: " + loaded.size() + " argomenti.");
            return List.copyOf(loaded);
        } catch (Exception error) {
            System.out.println("⚠️ Argomenti Bomba illeggibili (" + error.getMessage() + "): uso le affermazioni.");
            return List.of();
        }
    }

    private List<String> strings(JSONArray rows) {
        List<String> values = new ArrayList<>();
        for (int index = 0; rows != null && index < rows.length(); index++) {
            String value = rows.optString(index, "").trim();
            if (!value.isEmpty()) {
                values.add(value);
            }
        }
        return values;
    }

    private List<AzzardoQuestion> loadAzzardo() {
        Resource resource = azzardoResource;
        if (resource == null || !resource.exists()) {
            System.out.println("⚠️ Banca Azzardo assente: uso la tenuta minima.");
            return AZZARDO_EMERGENCY;
        }
        try (InputStream stream = resource.getInputStream()) {
            JSONArray items = new JSONArray(new String(stream.readAllBytes(), StandardCharsets.UTF_8));
            List<AzzardoQuestion> loaded = new ArrayList<>();
            for (int index = 0; index < items.length(); index++) {
                JSONObject item = items.optJSONObject(index);
                if (item == null) {
                    continue;
                }
                String question = item.optString("question", "");
                if (question.isBlank()) {
                    continue;
                }
                String group = item.optString("gruppo", "").trim();
                loaded.add(new AzzardoQuestion(
                        item.optInt("level", 2),
                        item.optString("category", ""),
                        question,
                        item.optString("unit", ""),
                        item.optDouble("value", 0),
                        item.optDouble("step", 1),
                        group.isEmpty() ? null : group,
                        item.optBoolean("nonCollegare", false)));
            }
            System.out.println("Banca Azzardo caricata: " + loaded.size() + " domande.");
            return List.copyOf(loaded);
        } catch (Exception error) {
            System.out.println("⚠️ Banca Azzardo illeggibile (" + error.getMessage() + "): uso la tenuta minima.");
            return AZZARDO_EMERGENCY;
        }
    }

}
