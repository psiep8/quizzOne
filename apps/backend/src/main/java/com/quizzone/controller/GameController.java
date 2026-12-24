package com.quizzone.controller;

import com.quizzone.domain.enums.GameStatus;
import com.quizzone.domain.enums.GameType;
import com.quizzone.domain.enums.RoundStatus;
import com.quizzone.domain.game.Game;
import com.quizzone.domain.game_round.GameRound;
import com.quizzone.reliability.GameStateService;
import com.quizzone.reliability.IdempotencyService;
import com.quizzone.reliability.ScoreboardService;
import com.quizzone.reliability.RoundScoreService;
import com.quizzone.reliability.StateBlobService;
import com.quizzone.reliability.DeviceSessionService;
import com.quizzone.reliability.domain.DeviceSessionEntity;
import com.quizzone.reliability.ButtonTestService;
import com.quizzone.repository.GameRepository;
import com.quizzone.repository.GameRoundRepository;
import com.quizzone.service.BombaService;
import com.quizzone.service.CacciaService;
import com.quizzone.service.GameService;
import com.quizzone.service.QuestionHistoryService;
import com.quizzone.service.QuestionPoolService;
import com.quizzone.service.PartyGameService;
import com.quizzone.service.QuestionBankService;
import com.quizzone.service.SimpleRoundService;
import com.quizzone.service.UltimaSpiaggiaLevelService;
import org.json.JSONObject;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.bind.annotation.*;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Predicate;

@RestController
@RequestMapping("/games")
public class GameController {

    private final GameRepository gameRepo;
    private final GameRoundRepository gameRoundRepository;
    private final SimpleRoundService simpleRoundService;
    private final GameService gameService;
    private final QuestionBankService questionBank;
    private final SimpMessagingTemplate messagingTemplate;
    private final QuestionHistoryService questionHistory;
    private final QuestionPoolService questionPoolService;
    private final PartyGameService partyGameService;
    private final GameStateService gameStateService;
    private final IdempotencyService idempotencyService;
    private final UltimaSpiaggiaLevelService ultimaSpiaggiaLevelService;
    private final BombaService bombaService;
    private final CacciaService cacciaService;
    private final StateBlobService stateBlobs;
    private final ScoreboardService scoreboard;
    private final RoundScoreService roundScores;
    private final DeviceSessionService deviceSessions;
    private final ButtonTestService buttonTests;

    public GameController(GameRepository gameRepo,
            GameRoundRepository gameRoundRepository,
            SimpleRoundService simpleRoundService,
            GameService gameService,
            QuestionBankService questionBank,
            SimpMessagingTemplate messagingTemplate,
            QuestionHistoryService questionHistory,
            QuestionPoolService questionPoolService,
            PartyGameService partyGameService,
            GameStateService gameStateService,
            IdempotencyService idempotencyService,
            UltimaSpiaggiaLevelService ultimaSpiaggiaLevelService,
            BombaService bombaService, CacciaService cacciaService, StateBlobService stateBlobs,
            ScoreboardService scoreboard, RoundScoreService roundScores,
            DeviceSessionService deviceSessions, ButtonTestService buttonTests) {
        this.gameRepo = gameRepo;
        this.gameRoundRepository = gameRoundRepository;
        this.simpleRoundService = simpleRoundService;
        this.gameService = gameService;
        this.questionBank = questionBank;
        this.messagingTemplate = messagingTemplate;
        this.questionHistory = questionHistory;
        this.questionPoolService = questionPoolService;
        this.partyGameService = partyGameService;
        this.gameStateService = gameStateService;
        this.idempotencyService = idempotencyService;
        this.ultimaSpiaggiaLevelService = ultimaSpiaggiaLevelService;
        this.bombaService = bombaService;
        this.cacciaService = cacciaService;
        this.stateBlobs = stateBlobs;
        this.scoreboard = scoreboard;
        this.roundScores = roundScores;
        this.deviceSessions = deviceSessions;
        this.buttonTests = buttonTests;
    }

    /**
     * Partita in corso per una TV appena aperta (altro dispositivo o browser
     * pulito): l'ID non deve essere digitato a mano né dipendere dallo storage
     * locale del dispositivo precedente.
     */
    @GetMapping("/active")
    public Map<String, Object> activeGame(@RequestParam(value = "current", required = false) Long current) {
        Map<String, Object> out = new LinkedHashMap<>();
        // La partita con un round in corso vince su una lobby nuova e vuota:
        // una TV ricaricata a metà serata non deve saltare altrove. Se però la
        // TV chiede esplicitamente `current` (l'ID che aveva in memoria) e il
        // round in corso è di un'altra partita, si torna alla più recente: una
        // partita nuova non deve ereditare il round rimasto aperto da prima.
        Long running = gameStateService.latestRunningGameId()
                .filter(gameRepo::existsById)
                .orElse(null);
        Long gameId;
        if (running != null && (current == null || running.equals(current))) {
            gameId = running;
        } else {
            // La partita più recente, anche prima che abbia uno stato: una TV
            // nuova deve poter entrare subito in lobby. Se non esiste ancora
            // una riga Game si ripiega sull'ultimo stato salvato.
            gameId = gameRepo.findTopByOrderByIdDesc()
                    .map(Game::getId)
                    .orElse(running != null ? running : gameStateService.latestGameId().orElse(null));
        }
        out.put("gameId", gameId);
        return out;
    }

    /**
     * La TV salva la classifica completa dopo ogni variazione di punti.
     *
     * <p>È un'istantanea, non un delta: un retry non somma due volte. Lo
     * snapshot di sincronizzazione la restituisce a chi si ricollega.</p>
     */
    @PutMapping("/{gameId}/leaderboard")
    public Map<String, Object> saveLeaderboard(@PathVariable("gameId") Long gameId,
            @RequestBody(required = false) Map<String, Object> body) {
        int saved = scoreboard.save(gameId, body == null ? null : body.get("entries"));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("saved", saved);
        out.put("gameId", gameId);
        return out;
    }

    /** Classifica salvata: poster e diplomi la leggono anche da un altro dispositivo. */
    @GetMapping("/{gameId}/leaderboard")
    public Map<String, Object> getLeaderboard(@PathVariable("gameId") Long gameId) {
        // JSONArray non è serializzato come lista da Jackson: si converte riga per riga.
        List<Map<String, Object>> rows = new ArrayList<>();
        var saved = scoreboard.entries(gameId);
        for (int index = 0; index < saved.length(); index++) {
            rows.add(saved.getJSONObject(index).toMap());
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("gameId", gameId);
        out.put("entries", rows);
        return out;
    }

    /**
     * La TV salva il dettaglio di un round: punti guadagnati da ogni squadra e
     * totale dopo il round. È una sostituzione per roundIndex, non un delta:
     * un retry non somma due volte.
     */
    @PutMapping("/{gameId}/round-scores/{roundIndex}")
    public ResponseEntity<Object> saveRoundScores(@PathVariable("gameId") Long gameId,
            @PathVariable("roundIndex") int roundIndex,
            @RequestBody(required = false) Map<String, Object> body) {
        try {
            int saved = roundScores.save(gameId, roundIndex,
                    body == null ? null : body.get("type"),
                    body == null ? null : body.get("entries"));
            return ResponseEntity.ok(Map.of(
                    "saved", saved,
                    "gameId", gameId,
                    "roundIndex", roundIndex));
        } catch (IllegalArgumentException invalid) {
            return ResponseEntity.badRequest().body(Map.of("error", "invalid-round-index"));
        }
    }

    /** Storico punti per round e squadra, letto dalla TV per le statistiche. */
    @GetMapping("/{gameId}/round-scores")
    public Map<String, Object> roundScores(@PathVariable("gameId") Long gameId) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("gameId", gameId);
        out.put("rounds", com.quizzone.reliability.JsonSupport
                .toList(roundScores.history(gameId).optJSONArray("rounds")));
        return out;
    }

    @PostMapping
    public Game create() {
        Game g = new Game();
        g.setStatus(GameStatus.CREATED);
        return gameRepo.save(g);
    }

    /** Compatibilità per i chiamanti Java che non conoscono il round della scaletta. */
    public GameRound generateAiRound(Long gameId, String category, String type, String difficulty) {
        return generateAiRound(gameId, category, type, difficulty, null, null);
    }

    @GetMapping("/{gameId}/generate-ai-round")
    public GameRound generateAiRound(@PathVariable("gameId") Long gameId,
            @RequestParam("category") String category,
            @RequestParam("type") String type,
            @RequestParam("difficulty") String difficulty,
            @RequestParam(value = "round", required = false) Integer scheduleRound,
            @RequestParam(value = "restartRound", required = false) Integer restartRound) {

        // Riapertura esplicita dalla regia (rigioca round / round indietro):
        // il round torna allo stesso indice e i successivi vengono scartati,
        // così scaletta, storico punti e stato server restano allineati.
        boolean restarting = restartRound != null && restartRound >= 0;
        int roundIndex;
        if (restarting) {
            roundIndex = Math.min(127, restartRound);
        } else {
            // Il prossimo indice è il massimo esistente + 1, non il conteggio: un
            // round saltato con AVANTI non crea una riga e il conteggio farebbe
            // ricollidere l'indice con quello del round precedente.
            roundIndex = gameRoundRepository.findFirstByGameIdOrderByRoundIndexDesc(gameId)
                    .map(round -> round.getRoundIndex() + 1)
                    .orElse(0);
        }
        // La TV conosce il round della scaletta anche quando il presentatore
        // salta qualche gioco: l'atto non va dedotto dall'indice salvato, che
        // resta indietro. Senza il parametro resta il calcolo storico.
        int act = scheduleRound != null && scheduleRound > 0
                ? Math.min(5, Math.max(1, ((Math.min(40, scheduleRound) - 1) / 8) + 1))
                : Math.min(5, (roundIndex / 8) + 1);

        String aiPayload;
        if ("MUSIC".equalsIgnoreCase(type)) {
            // Un round di Musica è un tema e cinque brani: tema e brani usati
            // vivono nello stato della partita, quindi la deduplica della banca
            // domande non c'entra (e non deve prenotare un payload con 5 brani).
            aiPayload = questionBank.musicPayload(gameId);
        } else if (partyGameService.handles(type)) {
            // Timeline, Bomba, Speed Rush e Tennis Battle non usano la banca
            // domande: il payload (e lo stato del round) vive nel servizio party.
            aiPayload = partyGameService.startRound(gameId, type, category, act);
            if (aiPayload == null) {
                throw new RuntimeException("Tipo di gioco non gestito: " + type);
            }
        } else {
            // La deduplica la fa la banca: se la domanda è già uscita ne pesca un'altra.
            aiPayload = questionBank.generateQuestionJson(gameId, category, type, difficulty,
                    key -> !questionHistory.isUsed(gameId, key));
            // Arena non ha una domanda nel payload: le sue domande vengono
            // prenotate una per dispositivo da /arena-question. Il wrapper è
            // identico a ogni round, quindi non va passato dalla deduplica.
            if (!"ARENA".equalsIgnoreCase(type) && !"MUSIC".equalsIgnoreCase(type)) {
                // Prenotazione atomica: la domanda risulta uscita solo quando il
                // database conferma. Se un'altra richiesta l'ha presa nello stesso
                // istante si ripesca, invece di mostrarla due volte.
                String questionKey = QuestionBankService.payloadDedupeKey(aiPayload);
                if (!questionHistory.claim(gameId, questionKey, questionKey, type)) {
                    aiPayload = questionBank.generateQuestionJson(gameId, category, type, difficulty,
                            key -> !questionHistory.isUsed(gameId, key));
                    questionKey = QuestionBankService.payloadDedupeKey(aiPayload);
                    if (!questionHistory.claim(gameId, questionKey, questionKey, type)) {
                        throw new IllegalStateException("Nessuna domanda nuova disponibile per la categoria "
                                + category + ": il pool è esaurito.");
                    }
                }
            }
        }

        if ("ULTIMA_SPIAGGIA".equalsIgnoreCase(type)) {
            aiPayload = attachUltimaSpiaggiaLevels(aiPayload, gameId);
        }

        Game game = gameRepo.findById(gameId)
                .orElseThrow(() -> new RuntimeException("Gioco non trovato"));

        // La cancellazione avviene solo dopo aver generato il nuovo round: se
        // la banca domande o il generatore falliscono, lo storico resta intatto.
        if (restarting) {
            gameRoundRepository.deleteByGameIdAndRoundIndexGreaterThanEqual(gameId, roundIndex);
            roundScores.forgetFrom(gameId, roundIndex);
            // I bonus degli atti riavvolti tornano disponibili insieme ai punti.
            gameStateService.forgetBonusAct(gameId);
        }

        GameRound round = new GameRound();
        round.setGame(game);

        round.setType(GameType.valueOf(type.toUpperCase()));

        round.setStatus(RoundStatus.VOTING);

        String normalizedPayload = aiPayload;
        if (type != null && ("WHEEL_OF_FORTUNE".equalsIgnoreCase(type)
                || "WHEEL_FORTUNE".equalsIgnoreCase(type)
                || "PROVERB".equalsIgnoreCase(type))) {
            normalizedPayload = normalizeWheelPayload(aiPayload, gameId);
        }

        round.setPayload(normalizedPayload);

        round.setRoundIndex(roundIndex);

        GameRound savedRound = gameRoundRepository.save(round);

        // Il round è aperto solo ora: domanda riservata e round salvato. La
        // scadenza è calcolata dal server e resta valida dopo un riavvio.
        var opening = gameStateService.startRound(gameId,
                type == null ? "QUIZ" : type.toUpperCase(Locale.ROOT),
                roundIndex, "g" + gameId + "-r" + roundIndex, normalizedPayload);
        savedRound.setRoundStartId(opening.eventId());

        // Il round completo (payload e soluzioni) non va in broadcast: la TV lo
        // riceve in risposta e nessun altro dispositivo deve vederlo.
        return savedRound;
    }

    /** Attesa suggerita al telefono quando l'arena non è ancora aperta. */
    private static final long ARENA_RETRY_AFTER_MS = 150;

    @GetMapping("/{gameId}/arena-question")
    public ResponseEntity<String> getArenaQuestion(@PathVariable("gameId") Long gameId,
            @RequestParam("category") String category,
            @RequestParam(value = "playerId", defaultValue = "anonimo") String playerId) {
        return gameStateService.withRoundLock(gameId, () -> getArenaQuestionLocked(gameId, category, playerId));
    }

    private ResponseEntity<String> getArenaQuestionLocked(Long gameId, String category, String playerId) {
        if (gameStateService.isRoundPaused(gameId)) {
            return ResponseEntity.status(409).body(new JSONObject()
                    .put("error", "round-paused")
                    .put("retryAfterMs", 1000)
                    .toString());
        }
        if (!gameStateService.isActiveRoundType(gameId, "ARENA")) {
            // Il telefono arriva spesso un istante prima dell'apertura del
            // round: 409 con l'attesa consigliata, così ritenta invece di
            // restare senza domanda per tutta la battaglia.
            return ResponseEntity.status(409).body(new JSONObject()
                    .put("error", "round-closed")
                    .put("retryAfterMs", ARENA_RETRY_AFTER_MS)
                    .put("deadlineAt", gameStateService.roundDeadline(gameId).orElse(0L))
                    .toString());
        }

        Predicate<QuestionBankService.ArenaQuestion> isAvailable = candidate -> !questionHistory.isUsed(gameId, candidate.key())
                && !questionHistory.isUsed(gameId, candidate.answerKey());

        // Rampa di difficolta decisa dal server: primo quarto facile, meta
        // centrale media, ultimo quarto difficile. Il lato VERO/FALSO si alterna
        // per partita, cosi indovinare sempre VERO non conviene.
        String band = gameStateService.arenaDifficultyBand(gameId);
        boolean preferTrue = questionHistory.preferTrueSide(gameId);

        QuestionBankService.ArenaQuestion question = pollForBand(gameId, category, band);

        if (question == null) {
            question = pickForBand(questionBank.generateArenaBatch(gameId, category, 10, isAvailable), band, preferTrue);

            if (question == null) {
                List<QuestionBankService.ArenaQuestion> anyCategory = questionBank
                        .generateArenaBatch(gameId, null, 10, isAvailable);
                question = pickForBand(anyCategory, band, preferTrue);
                if (question == null) {
                    question = pickPreferredSide(anyCategory, preferTrue);
                }
                if (question == null && !anyCategory.isEmpty()) {
                    question = anyCategory.get(0);
                }
            }
        }

        if (question == null) {
            question = questionBank.fallbackArenaQuestion(gameId, category, isAvailable)
                    .or(() -> questionBank.fallbackArenaQuestion(gameId, isAvailable))
                    .or(() -> questionBank.fallbackArenaQuestion(gameId, candidate -> true))
                    .orElseThrow(() -> new RuntimeException(
                            "Nessuna domanda disponibile per la categoria " + category));
        }

        // Segna il fatto come uscito: nessun altro dispositivo riceverà la stessa domanda.
        questionHistory.claim(gameId, question.key());
        questionHistory.claim(gameId, question.answerKey());
        questionHistory.countArenaSide(gameId, "VERO".equalsIgnoreCase(question.correctAnswer()));

        String questionId = questionHistory.nextQuestionId(gameId);
        String roundStartId = gameStateService.currentRoundStartId(gameId).orElseThrow();
        questionHistory.assign(gameId, new QuestionHistoryService.ArenaAssignment(questionId, playerId,
                question.question(), question.correctAnswer(), question.category(), roundStartId));

        JSONObject response = new JSONObject(question.json());
        // La risposta esatta resta sul server finché il giocatore non risponde.
        response.remove("correctAnswer");
        response.remove("correctIndex");
        response.remove("explanation");
        response.put("questionId", questionId);
        response.put("playerId", playerId);
        response.put("deadlineAt", gameStateService.roundDeadline(gameId).orElse(0L));
        return ResponseEntity.ok(response.toString());
    }

    /**
     * Tick di inattività Arena: è il server a dire quali squadre vanno spinte.
     * Il numero restituito è cumulativo nel round, così un tick successivo
     * recupera una risposta persa. In pausa non maturano nuove penalità.
     */
    @PostMapping("/{gameId}/arena-inactivity")
    public Map<String, Object> arenaInactivity(@PathVariable("gameId") Long gameId,
            @RequestBody(required = false) Map<String, Object> body) {
        JSONObject snapshot = gameStateService.snapshot(gameId);
        boolean paused = snapshot.optBoolean("paused", false);
        long now = System.currentTimeMillis();
        long deadline = snapshot.optLong("roundDeadlineAt", 0L);
        boolean open = paused || deadline == 0L || deadline >= now;
        if (!"ARENA".equals(snapshot.optString("roundType"))
                || !"RUNNING".equals(snapshot.optString("status")) || !open) {
            return Map.of("penalties", List.of(), "serverTime", now);
        }

        List<String> players = new ArrayList<>();
        Object rawPlayers = body == null ? null : body.get("players");
        if (rawPlayers instanceof List<?> list) {
            for (Object row : new LinkedHashSet<>(list)) {
                String name = row == null ? "" : String.valueOf(row).trim();
                if (!name.isEmpty()) {
                    players.add(name);
                }
                if (players.size() >= 32) {
                    break;
                }
            }
        }

        List<Map<String, Object>> penalties = questionHistory
                .claimArenaInactivity(gameId, players, snapshot.optString("roundKey", ""), paused, now)
                .stream()
                .map(row -> Map.<String, Object>of("playerName", row.playerName(), "count", row.penalties()))
                .toList();
        return Map.of("penalties", penalties, "serverTime", now);
    }

    /** Prima domanda del lato richiesto, se disponibile. */
    private QuestionBankService.ArenaQuestion pickPreferredSide(
            List<QuestionBankService.ArenaQuestion> candidates, boolean preferTrue) {
        return candidates.stream()
                .filter(candidate -> "VERO".equalsIgnoreCase(candidate.correctAnswer()) == preferTrue)
                .findFirst()
                .orElse(null);
    }

    /** Prima domanda della fascia attesa, preferendo il lato VERO/FALSO corrente. */
    private QuestionBankService.ArenaQuestion pickForBand(
            List<QuestionBankService.ArenaQuestion> candidates, String band, boolean preferTrue) {
        if (candidates == null || candidates.isEmpty() || band == null) {
            return null;
        }
        QuestionBankService.ArenaQuestion sameSide = candidates.stream()
                .filter(candidate -> band.equalsIgnoreCase(candidate.difficulty()))
                .filter(candidate -> "VERO".equalsIgnoreCase(candidate.correctAnswer()) == preferTrue)
                .findFirst()
                .orElse(null);
        if (sameSide != null) {
            return sameSide;
        }
        return candidates.stream()
                .filter(candidate -> band.equalsIgnoreCase(candidate.difficulty()))
                .findFirst()
                .orElse(null);
    }

    /**
     * Pesca dal pool la prima domanda della fascia attesa, rimettendo davanti le
     * altre: il pacchetto preparato per il round resta disponibile per dopo.
     */
    private QuestionBankService.ArenaQuestion pollForBand(long gameId, String category, String band) {
        List<QuestionBankService.ArenaQuestion> skipped = new ArrayList<>();
        QuestionBankService.ArenaQuestion match = null;
        for (int attempt = 0; attempt < 8; attempt++) {
            QuestionBankService.ArenaQuestion candidate = questionPoolService
                    .poll(gameId, category)
                    .orElse(null);
            if (candidate == null) {
                break;
            }
            if (band != null && band.equalsIgnoreCase(candidate.difficulty())) {
                match = candidate;
                break;
            }
            skipped.add(candidate);
        }
        for (int index = skipped.size() - 1; index >= 0; index--) {
            questionPoolService.offerFirst(gameId, category, skipped.get(index));
        }
        return match;
    }

    /** Ordine della rampa: le facili escono prima, le difficili chiudono il round. */
    private int bandOrder(String difficulty) {
        if (difficulty == null) {
            return 1;
        }
        return switch (difficulty.toLowerCase(Locale.ROOT)) {
            case "facile", "easy" -> 0;
            case "difficile", "hard" -> 2;
            default -> 1;
        };
    }

    private String normalizeWheelPayload(String aiPayload, long gameId) {
        if (aiPayload == null)
            return new JSONObject().put("proverb", "").toString();
        String p = aiPayload.trim();

        String raw = tryExtractRawProverb(p);

        if (raw == null) {
            if (p.startsWith("{")) {
                try {
                    JSONObject obj = new JSONObject(p);
                    if (obj.has("question")) {
                        String q = obj.getString("question");
                        raw = extractProverbFromQuestionText(q);
                    }
                    if (raw == null && obj.has("payload")) {
                        Object nested = obj.get("payload");
                        String nestedStr = String.valueOf(nested);
                        raw = tryExtractRawProverb(nestedStr);
                    }
                } catch (Exception ignored) {
                }
            }
        }

        if (raw == null)
            raw = p;

        JSONObject out = new JSONObject();
        out.put("proverb", raw);
        // N-26: due manche, due proverbi. Il secondo si prenota subito, così
        // non torna né nella stessa serata né nella manche successiva.
        String second = questionBank.nextProverb(raw, key -> !questionHistory.isUsed(gameId, key));
        if (second != null && !second.isBlank()) {
            String secondKey = QuestionBankService.payloadDedupeKey(second);
            questionHistory.claim(gameId, secondKey, secondKey, "WHEEL_OF_FORTUNE");
            out.put("nextProverb", second);
        }
        return out.toString();
    }

    private String tryExtractRawProverb(String p) {
        if (p == null)
            return null;
        String trimmed = p.trim();

        if (trimmed.startsWith("{")) {
            try {
                JSONObject obj = new JSONObject(trimmed);
                if (obj.has("proverb"))
                    return obj.getString("proverb");
                if (obj.has("payload")) {
                    Object nested = obj.get("payload");
                    String nestedStr = String.valueOf(nested).trim();
                    if (nestedStr.startsWith("{"))
                        return tryExtractRawProverb(nestedStr);
                    return nestedStr;
                }
                if (obj.has("question")) {
                    String q = obj.getString("question");
                    String ext = extractProverbFromQuestionText(q);
                    if (ext != null)
                        return ext;
                }
            } catch (Exception ignored) {
            }
        }

        if ((trimmed.startsWith("\"{") && trimmed.endsWith("}\"")) || trimmed.contains("\\{")) {
            String unquoted = trimmed;
            if (unquoted.startsWith("\"") && unquoted.endsWith("\"")) {
                unquoted = unquoted.substring(1, unquoted.length() - 1);
            }
            unquoted = unquoted.replace("\\\"", "\"");
            unquoted = unquoted.replace("\\\\", "\\");
            return tryExtractRawProverb(unquoted);
        }

        String ext = extractProverbFromQuestionText(trimmed);
        if (ext != null)
            return ext;

        return null;
    }

    private String extractProverbFromQuestionText(String text) {
        if (text == null)
            return null;
        String t = text.trim();

        int first = t.indexOf('\'');
        if (first >= 0) {
            int second = t.indexOf('\'', first + 1);
            if (second > first) {
                String inside = t.substring(first + 1, second).trim();
                if (inside.length() > 3)
                    return inside;
            }
        }

        first = t.indexOf('"');
        if (first >= 0) {
            int second = t.indexOf('"', first + 1);
            if (second > first) {
                String inside = t.substring(first + 1, second).trim();
                if (inside.length() > 3)
                    return inside;
            }
        }

        String marker = "Il proverbio ";
        int idx = t.indexOf(marker);
        if (idx >= 0) {
            int start = idx + marker.length();
            int end = t.indexOf(" significa", start);
            if (end > start) {
                String inside = t.substring(start, end).trim();
                if ((inside.startsWith("\"") && inside.endsWith("\""))
                        || (inside.startsWith("'") && inside.endsWith("'"))) {
                    inside = inside.substring(1, inside.length() - 1);
                }
                if (inside.length() > 3)
                    return inside;
            }
        }

        return null;
    }

    @PostMapping("/{id}/round")
    public GameRound nextRound(
            @PathVariable("id") Long id,
            @RequestParam(value = "difficulty", defaultValue = "EASY") String difficulty) {
        Game game = gameRepo.findById(id)
                .orElseThrow(() -> new RuntimeException("Gioco non trovato"));

        GameRound round = simpleRoundService.createRound(game, difficulty);

        var opening = gameStateService.startRound(id,
                round.getType() == null ? "QUIZ" : round.getType().name(),
                round.getRoundIndex(), "g" + id + "-r" + round.getRoundIndex(), round.getPayload());
        round.setRoundStartId(opening.eventId());

        return round;
    }

    /**
     * Prepara il pacchetto di domande del round: una sola chiamata AI per tutti
     * i telefoni, che poi pescano dal pool senza toccare il provider.
     */
    @GetMapping("/{gameId}/arena/prepare")
    public Map<String, Object> prepareArena(@PathVariable("gameId") Long gameId,
            @RequestParam("category") String category,
            @RequestParam(value = "count", defaultValue = "20") int count) {
        int wanted = Math.max(1, Math.min(30, count));
        Predicate<QuestionBankService.ArenaQuestion> isAvailable = candidate -> !questionHistory.isUsed(gameId, candidate.key())
                && !questionHistory.isUsed(gameId, candidate.answerKey());

        // Il pacchetto del round esce in ordine di difficolta: la rampa facile ->
        // media -> difficile e gia rispettata quando i telefoni pescano dal pool.
        List<QuestionBankService.ArenaQuestion> generated = new ArrayList<>(questionBank
                .generateArenaBatch(gameId, category, wanted, isAvailable));
        generated.sort(Comparator.comparingInt(candidate -> bandOrder(candidate.difficulty())));

        for (QuestionBankService.ArenaQuestion candidate : generated) {
            questionHistory.claim(gameId, candidate.key());
            questionHistory.claim(gameId, candidate.answerKey());
            questionPoolService.offer(gameId, category, candidate);
        }

        return Map.of(
                "category", category,
                "generated", generated.size(),
                "pool", questionPoolService.size(gameId, category));
    }

    /** Il giusto/sbagliato lo decide il server, non il telefono. */
    @PostMapping("/{gameId}/arena-answer")
    public ResponseEntity<Object> answerArenaQuestion(@PathVariable("gameId") Long gameId,
            @RequestBody Map<String, Object> body) {
        return gameStateService.withRoundLock(gameId, () -> answerArenaQuestionLocked(gameId, body));
    }

    private ResponseEntity<Object> answerArenaQuestionLocked(Long gameId, Map<String, Object> body) {
        String playerId = String.valueOf(body.getOrDefault("playerId", "anonimo"));
        String questionId = String.valueOf(body.getOrDefault("questionId", ""));
        String answer = String.valueOf(body.getOrDefault("answer", ""));
        Object rawKey = body.get("idempotencyKey");
        String idempotencyKey = rawKey == null ? null : String.valueOf(rawKey);
        String deviceId = body.get("deviceId") == null ? playerId : String.valueOf(body.get("deviceId"));

        if (gameStateService.isRoundPaused(gameId)) {
            return ResponseEntity.status(409).body(Map.of("error", "round-paused"));
        }
        if (!gameStateService.isActiveRoundType(gameId, "ARENA")) {
            return ResponseEntity.status(409).body(Map.of(
                    "error", "round-closed",
                    "message", "Il round è scaduto: la risposta non è stata registrata.",
                    "deadlineAt", gameStateService.roundDeadline(gameId).orElse(0L)));
        }
        var assignment = questionHistory.assignment(gameId, playerId, questionId);
        // Le assegnazioni legacy senza identità non sono verificabili: il client
        // deve scartarle e richiedere una nuova domanda, senza assegnare punti.
        if (assignment.isPresent() && (assignment.get().roundStartId().isBlank()
                || !gameStateService.currentRoundStartId(gameId).filter(assignment.get().roundStartId()::equals).isPresent())) {
            return ResponseEntity.status(409).body(Map.of("error", "arena-question-stale"));
        }

        // Idempotenza + ACK dopo il commit: se la transazione non conferma il
        // telefono non riceve una conferma, e il retry non duplica i punti.
        Map<String, Object> result = idempotencyService.executeOnce(gameId, idempotencyKey,
                "ARENA_ANSWER", deviceId, () -> questionHistory
                        .answer(gameId, playerId, questionId, answer)
                        .map(arena -> {
                            GameStateService.Change change = gameStateService.appendEvent(gameId, "ARENA_ANSWER", new JSONObject()
                                    .put("playerName", playerId)
                                    .put("questionId", questionId)
                                    .put("correct", arena.correct())
                                    .put("points", arena.points())
                                    .put("totalScore", arena.totalScore())
                                    .toString());
                            Map<String, Object> ok = new LinkedHashMap<>();
                            ok.put("playerName", playerId);
                            ok.put("correct", arena.correct());
                            ok.put("correctAnswer", arena.correctAnswer());
                            ok.put("points", arena.points());
                            ok.put("totalScore", arena.totalScore());
                            ok.put("eventId", change.eventId());
                            ok.put("eventSeq", change.seq());
                            return ok;
                        })
                        .orElse(null));

        if (result == null) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "Domanda non trovata per questo giocatore"));
        }
        // Una ricevuta (anche legacy) vale solo se il suo evento appartiene a
        // questa domanda e segue l'apertura del round Arena corrente.
        if (Boolean.TRUE.equals(result.get("replayed"))
                && !gameStateService.isCurrentArenaAnswer(gameId, String.valueOf(result.get("eventId")), playerId, questionId)) {
            return ResponseEntity.status(409).body(Map.of("error", "round-closed"));
        }
        // Pubblica solo dopo executeOnce: un retry con la stessa chiave non
        // deve assegnare una seconda volta i punti alla classifica della TV.
        if (!Boolean.TRUE.equals(result.get("replayed"))) {
            messagingTemplate.convertAndSend("/topic/game/" + gameId + "/status", (Object) Map.of(
                    "action", "ARENA_ANSWER",
                    "playerName", result.get("playerName"),
                    "isCorrect", result.get("correct"),
                    "points", result.get("points"),
                    "eventId", result.get("eventId"),
                    "eventSeq", result.get("eventSeq")));
        }
        return ResponseEntity.ok(result);
    }

    /**
     * Punteggi dell'arena calcolati dal server.
     *
     * La TV li legge da qui invece di fidarsi del messaggio del telefono: un
     * dispositivo non può più dichiararsi vincente.
     */
    @GetMapping("/{gameId}/arena/scores")
    public Map<String, Object> arenaScores(@PathVariable("gameId") Long gameId) {
        Map<String, Integer> scores = questionHistory.scores(gameId);
        int bestScore = scores.values().stream().mapToInt(Integer::intValue).max().orElse(0);
        return Map.of("gameId", gameId, "scores", scores, "bestScore", bestScore);
    }

    /**
     * Reset completo della partita: stato autorevole, eventi, round, punteggi e
     * giochi party. La TV lo chiama prima di ricaricare, così il contatore dei
     * round riparte da 1 anche sul server.
     */
    @PostMapping("/{gameId}/reset")
    public Map<String, Object> resetGame(@PathVariable("gameId") Long gameId) {
        gameStateService.reset(gameId);
        questionHistory.forget(gameId);
        questionPoolService.clear(gameId);
        ultimaSpiaggiaLevelService.clear(gameId);
        partyGameService.forget(gameId);
        questionBank.forgetGame(gameId);
        questionBank.forgetMusicRound(gameId);
        bombaService.reset(gameId);
        cacciaService.resetAndLeave(gameId);
        scoreboard.forget(gameId);
        roundScores.forget(gameId);
        stateBlobs.forget(gameId, "time-buzzer-start");
        buttonTests.forget(gameId);
        // Il reset è una partita nuova: le squadre non restano agganciate alla
        // serata precedente, mentre TV e regia conservano la loro sessione.
        Map<String, Object> resetEvent = new LinkedHashMap<>();
        resetEvent.put("action", "GAME_RESET");
        resetEvent.put("players", deviceSessions.clearRemotes(gameId));
        messagingTemplate.convertAndSend("/topic/game/" + gameId + "/status", (Object) resetEvent);
        return Map.of("reset", true, "gameId", gameId);
    }

    /** Azzera memoria e punteggi dell'arena (nuova partita o reset dalla TV). */
    @PostMapping("/{gameId}/arena/reset")
    public Map<String, Object> resetArena(@PathVariable("gameId") Long gameId) {
        questionHistory.forget(gameId);
        questionBank.forgetGame(gameId);
        questionPoolService.clear(gameId);
        ultimaSpiaggiaLevelService.clear(gameId);
        return Map.of("reset", true, "gameId", gameId);
    }

    /** La TV registra il livello appena scelto dalla squadra. */
    @PostMapping("/{gameId}/ultima-spiaggia/level")
    public Map<String, Object> recordUltimaSpiaggiaLevel(@PathVariable("gameId") Long gameId,
            @RequestBody Map<String, Object> body) {
        String playerName = String.valueOf(body.getOrDefault("playerName", "")).trim();
        int level = 0;
        try {
            level = Integer.parseInt(String.valueOf(body.getOrDefault("level", "0")));
        } catch (NumberFormatException ignored) {
            // Livello non valido: il service lo scarta.
        }
        ultimaSpiaggiaLevelService.record(gameId, playerName, level);
        return Map.of("gameId", gameId, "playerName", playerName, "level", level);
    }

    private String attachUltimaSpiaggiaLevels(String payload, long gameId) {
        try {
            JSONObject obj = new JSONObject(payload);
            obj.put("usedLevels", ultimaSpiaggiaLevelService.usedLevels(gameId));
            return obj.toString();
        } catch (Exception ignored) {
            return payload;
        }
    }

    /**
     * Chiude il round corrente sul server. La TV lo chiama quando il
     * presentatore preme AVANTI durante un gioco ancora aperto: senza questa
     * chiusura il backend restava su un round mai terminato (e il successivo
     * partiva con un indice sfasato).
     */
    @PostMapping("/{gameId}/round/close")
    public Map<String, Object> closeRound(@PathVariable("gameId") Long gameId,
            @RequestBody(required = false) Map<String, Object> body) {
        String reason = body == null ? "skipped"
                : String.valueOf(body.getOrDefault("reason", "skipped"));
        gameStateService.closeRound(gameId, reason);
        return Map.of("closed", true, "gameId", gameId, "reason", reason);
    }

    /**
     * Round corrente letto dallo stato autorevole.
     *
     * <p>Prima rispondeva l'ultimo {@code game_round} salvato: tra la chiusura
     * del round precedente e il salvataggio del nuovo, per qualche istante il
     * client riceveva il gioco sbagliato (osservato su Timeline).</p>
     */
    @GetMapping("/{gameId}/current-round")
    public ResponseEntity<Object> getCurrentRound(@PathVariable("gameId") Long gameId,
            @RequestAttribute("quizzone.session") DeviceSessionEntity session) {
        // Il payload del round contiene le soluzioni: una TV senza segreto è
        // uno schermo di lobby e non lo legge, come i telefoni.
        boolean regia = "ADMIN".equals(session.getRole())
                || ("TV".equals(session.getRole()) && session.regiaAttiva());
        if (!regia) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error", "regia-required"));
        }
        return gameStateService.currentRound(gameId)
                .<ResponseEntity<Object>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}