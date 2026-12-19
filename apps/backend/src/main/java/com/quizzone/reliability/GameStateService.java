package com.quizzone.reliability;

import com.quizzone.domain.game_round.GameRound;
import com.quizzone.reliability.domain.GameEventEntity;
import com.quizzone.reliability.domain.GameStateEntity;
import com.quizzone.reliability.repository.GameEventRepository;
import com.quizzone.reliability.repository.GameStateRepository;
import com.quizzone.repository.GameRoundRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import org.json.JSONArray;
import org.json.JSONObject;
import org.json.JSONTokener;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;
import java.util.function.Consumer;
import java.util.function.LongSupplier;
import java.util.function.Supplier;

/**
 * Stato autorevole della partita, event log e snapshot.
 *
 * <p>Ogni mutazione significativa passa da qui: lo stato e l'evento vengono
 * scritti nella stessa transazione, quindi non esiste un evento pubblicato per
 * una modifica che il database non ha confermato. La sequenza per partita è
 * univoca e permette al client di chiedere esattamente gli eventi mancanti.</p>
 */
@Service
public class GameStateService {

    /** Esito di una mutazione: cosa dire al client per allinearlo. */
    public record Change(long version, long seq, String eventId) {
    }

    /** Esito del salvataggio di una sessione bonus. */
    public record BonusSave(boolean saved, long revision) {
    }

    private final GameStateRepository states;
    private final GameEventRepository events;
    private final GameRoundRepository rounds;
    private final ReliabilityProperties props;
    private final TransactionTemplate tx;
    private final TransactionTemplate ensureTx;
    private final EntityManager entityManager;
    private final StateBlobService stateBlobs;
    /** Un lock per partita: riduce il contention, ma il seq è deciso dal DB. */
    private final ConcurrentMap<Long, Object> eventLocks = new ConcurrentHashMap<>();
    private final ConcurrentMap<Long, Object> roundCommandLocks = new ConcurrentHashMap<>();
    /** Pause TV in corso: alla ripresa la scadenza viene allungata di quanto è durata. */
    private final ConcurrentMap<Long, Long> roundPauses = new ConcurrentHashMap<>();
    /** La pausa è anche su database: un riavvio non deve perdere il tempo fermo. */
    public static final String ROUND_PAUSE_BLOB = "round-pause";
    /** Round già annunciati dalla TV: il telefono non deve anticiparne il contenuto. */
    private final ConcurrentMap<Long, String> announcedRoundKeys = new ConcurrentHashMap<>();
    /** Orologio del server: i test lo sostituiscono per simulare attese lunghe. */
    private volatile LongSupplier clock = System::currentTimeMillis;

    public GameStateService(GameStateRepository states, GameEventRepository events,
            GameRoundRepository rounds, ReliabilityProperties props,
            PlatformTransactionManager transactionManager, EntityManager entityManager,
            StateBlobService stateBlobs) {
        this.states = states;
        this.events = events;
        this.rounds = rounds;
        this.props = props;
        this.entityManager = entityManager;
        this.stateBlobs = stateBlobs;
        this.tx = new TransactionTemplate(transactionManager);
        this.ensureTx = new TransactionTemplate(transactionManager);
        this.ensureTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    // ------------------------------------------------------------------ Stato

    /** Serializza i comandi del round con apertura e chiusura nella stessa istanza. */
    public <T> T withRoundLock(long gameId, Supplier<T> action) {
        synchronized (roundCommandLocks.computeIfAbsent(gameId, key -> new Object())) {
            return action.get();
        }
    }

    /** Istante corrente del server (sostituibile nei test a tempo accelerato). */
    public long now() {
        return clock.getAsLong();
    }

    /** Orologio finto per i test: PP-01 simula 90 s di attesa della regia in un colpo. */
    void useClock(LongSupplier custom) {
        this.clock = custom != null ? custom : System::currentTimeMillis;
    }

    void resetClock() {
        this.clock = System::currentTimeMillis;
    }

    /** Identità univoca dell'apertura, anche quando chiave e timestamp vengono riutilizzati. */
    public Optional<String> currentRoundStartId(long gameId) {
        return events.findFirstByGameIdAndTypeOrderBySeqDesc(gameId, "ROUND_STARTED")
                .map(GameEventEntity::getEventId);
    }

    /** Istante server dell'apertura corrente: ordina gli annunci sulla stessa linea. */
    public long roundStartedAt(long gameId) {
        return states.findById(gameId)
                .map(GameStateEntity::getRoundStartedAt)
                .orElse(0L);
    }

    /** Anche le ricevute precedenti alla protezione Arena hanno un evento verificabile. */
    public boolean isCurrentArenaAnswer(long gameId, String eventId, String playerId, String questionId) {
        if (!isActiveRoundType(gameId, "ARENA") || eventId == null || eventId.isBlank()) return false;
        var start = events.findFirstByGameIdAndTypeOrderBySeqDesc(gameId, "ROUND_STARTED");
        var answer = events.findByEventId(eventId);
        if (start.isEmpty() || answer.isEmpty()) return false;
        var event = answer.get();
        if (!Long.valueOf(gameId).equals(event.getGameId()) || !"ARENA_ANSWER".equals(event.getType())
                || event.getSeq() <= start.get().getSeq()) return false;
        JSONObject payload = new JSONObject(event.getPayload());
        return playerId.equals(payload.optString("playerName")) && questionId.equals(payload.optString("questionId"));
    }

    public GameStateEntity state(long gameId) {
        return states.findById(gameId).orElseGet(() -> ensureState(gameId));
    }

    private GameStateEntity ensureState(long gameId) {
        try {
            return ensureTx.execute(status -> states.findById(gameId).orElseGet(() -> {
                GameStateEntity fresh = newState(gameId);
                fresh.setUpdatedAt(now());
                return states.saveAndFlush(fresh);
            }));
        } catch (DataIntegrityViolationException conflict) {
            // Un altro processo ha creato la riga nello stesso istante.
            return states.findById(gameId).orElseThrow(() -> conflict);
        }
    }

    /**
     * Apre un round con riferimenti temporali del server: la scadenza non è
     * calcolata dal telefono e resta valida anche dopo un riavvio.
     */
    public Change startRound(long gameId, String type, int roundIndex, String roundKey, String payload) {
        return withRoundLock(gameId, () -> startRoundLocked(gameId, type, roundIndex, roundKey, payload));
    }

    private Change startRoundLocked(long gameId, String type, int roundIndex, String roundKey, String payload) {
        long now = now();
        forgetPause(gameId);
        long deadline = now + windowSecondsFor(type) * 1000L;
        JSONObject event = new JSONObject()
                .put("type", type)
                .put("roundIndex", roundIndex)
                .put("roundKey", roundKey)
                .put("startedAt", now)
                .put("deadlineAt", deadline);
        return appendEvent(gameId, "ROUND_STARTED", event.toString(), gameId + "-r" + roundIndex, null,
                state -> {
                    state.setStatus("RUNNING");
                    state.setRoundType(type);
                    state.setRoundIndex(roundIndex);
                    state.setRoundKey(roundKey);
                    state.setPayload(payload);
                    state.setRoundStartedAt(now);
                    state.setRoundDeadlineAt(deadline);
                });
    }

    /** Il round accetta ancora risposte? Se nessun round è stato aperto, sì. */
    public boolean isRoundOpen(long gameId) {
        Optional<GameStateEntity> found = states.findById(gameId);
        if (found.isEmpty()) {
            return true;
        }
        GameStateEntity state = found.get();
        Long deadline = state.getRoundDeadlineAt();
        return deadline == null || now() <= deadline;
    }

    /**
     * C'è davvero un round in corso? A differenza di {@link #isRoundOpen},
     * una partita appena creata o appena resettata non conta: senza tipo e
     * senza stato RUNNING non c'è nulla da riprendere. Serve alla diagnostica,
     * dove "round aperto: sì" con `roundType: null` era fuorviante.
     */
    public boolean hasOpenRound(long gameId) {
        return states.findById(gameId)
                .filter(state -> "RUNNING".equals(state.getStatus()))
                .filter(state -> state.getRoundType() != null && !state.getRoundType().isBlank())
                .filter(state -> state.getRoundDeadlineAt() == null
                        || now() <= state.getRoundDeadlineAt())
                .isPresent();
    }

    /**
     * Partita aggiornata più di recente: una TV nuova la usa per riagganciarsi
     * alla serata in corso senza che l'operatore debba digitare l'ID.
     */
    public Optional<Long> latestGameId() {
        return states.findFirstByOrderByUpdatedAtDesc().map(GameStateEntity::getGameId);
    }

    /**
     * Partita con un round in corso (RUNNING con un tipo): una TV che si riapre
     * a metà serata resta su quella anche se nel frattempo è stata creata una
     * lobby nuova e vuota. La scadenza non conta: il reveal può essere in corso.
     */
    public Optional<Long> latestRunningGameId() {
        return states.findByStatusOrderByUpdatedAtDesc("RUNNING").stream()
                .filter(state -> state.getRoundType() != null && !state.getRoundType().isBlank())
                .map(GameStateEntity::getGameId)
                .findFirst();
    }

    /**
     * Il round è aperto su questa modalità? La scadenza non conta.
     *
     * <p>Serve al Time Buzzer: la sua finestra copre una manche, ma il round
     * ne ha tre. La scadenza si allunga con {@link #extendRoundDeadline}.</p>
     */
    public boolean isCurrentRoundType(long gameId, String roundType) {
        return states.findById(gameId)
                .filter(state -> "RUNNING".equals(state.getStatus())
                        && roundType.equals(state.getRoundType()))
                .isPresent();
    }

    /**
     * Allunga la finestra del round corrente di {@code windowMs} da adesso.
     *
     * <p>Non accorcia mai una scadenza già più avanti: la partita non perde
     * tempo di risposta già concesso.</p>
     */
    public void extendRoundDeadline(long gameId, long windowMs) {
        long now = now();
        long deadline = now + windowMs;
        tx.executeWithoutResult(status -> states.extendRoundDeadline(gameId, deadline, now));
    }

    /**
     * Apre una manche del round corrente: la finestra di risposta riparte da
     * adesso per durata della manche più tolleranza.
     *
     * <p>La scadenza del round resta la rete di sicurezza lunga e non viene mai
     * accorciata. Un round chiuso o di un altro tipo non si riapre; le attese
     * della regia fra due manche non consumano la manche successiva.
     * Restituisce la scadenza del round dopo il rinnovo (0 se non c'è).</p>
     */
    public long openManche(long gameId, String type) {
        return withRoundLock(gameId, () -> {
            Optional<GameStateEntity> found = states.findById(gameId);
            if (found.isEmpty()) {
                return 0L;
            }
            GameStateEntity state = found.get();
            long current = state.getRoundDeadlineAt() == null ? 0L : state.getRoundDeadlineAt();
            String currentType = state.getRoundType();
            if (!"RUNNING".equals(state.getStatus()) || currentType == null
                    || (type != null && !type.isBlank() && !type.equalsIgnoreCase(currentType))) {
                return current;
            }
            long window = mancheWindowMs(currentType);
            if (window <= 0) {
                return current;
            }
            long now = now();
            long candidate = now + window;
            if (candidate > current) {
                tx.executeWithoutResult(status -> states.extendRoundDeadline(gameId, candidate, now));
                return candidate;
            }
            return current;
        });
    }

    /** Durata della manche in millisecondi, senza tolleranza. */
    public long mancheLengthMs(String type) {
        if (type == null) {
            return 0L;
        }
        Integer seconds = MANCHE_SECONDS.get(type.toUpperCase(Locale.ROOT));
        return seconds == null ? 0L : seconds * 1000L;
    }

    /** Finestra di una manche aperta: durata della manche più tolleranza. */
    public long mancheWindowMs(String type) {
        int limit = props.getAnswerWindowSeconds();
        if (limit <= 0) {
            return 0L;
        }
        long lengthSeconds = mancheLengthMs(type) / 1000L;
        if (lengthSeconds <= 0) {
            return limit * 1000L;
        }
        return Math.min(limit, lengthSeconds + ROUND_TOLERANCE_SECONDS) * 1000L;
    }

    /** Il round deve essere aperto e appartenere alla modalità richiesta. */
    public boolean isActiveRoundType(long gameId, String roundType) {
        return states.findById(gameId).filter(state -> "RUNNING".equals(state.getStatus())
                && roundType.equals(state.getRoundType())
                && (state.getRoundDeadlineAt() == null || now() <= state.getRoundDeadlineAt()))
                .isPresent();
    }

    public Optional<Long> roundDeadline(long gameId) {
        return states.findById(gameId).map(GameStateEntity::getRoundDeadlineAt);
    }

    /**
     * La TV mette in pausa il round corrente. La scadenza resta ferma per ora:
     * verrà spostata in avanti di tutta la durata della pausa alla ripresa.
     */
    public boolean pauseRound(long gameId) {
        return withRoundLock(gameId, () -> pauseRoundLocked(gameId));
    }

    private boolean pauseRoundLocked(long gameId) {
        boolean running = states.findById(gameId)
                .map(state -> "RUNNING".equals(state.getStatus()))
                .orElse(false);
        if (!running) {
            return false;
        }
        Long existing = roundPauses.get(gameId);
        if (existing == null) {
            existing = savedPause(gameId).orElse(null);
            if (existing != null) roundPauses.putIfAbsent(gameId, existing);
        }
        if (existing != null) {
            return true;
        }
        long now = now();
        roundPauses.put(gameId, now);
        stateBlobs.save(gameId, ROUND_PAUSE_BLOB,
                new JSONObject().put("pausedAt", now).toString());
        return true;
    }

    /**
     * Riprende il round e restituisce i millisecondi di pausa guadagnati.
     *
     * <p>Non riapre un round scaduto: se la deadline era già passata, viene
     * solo spostata in avanti della pausa, restando comunque passata.</p>
     */
    public long resumeRound(long gameId) {
        return withRoundLock(gameId, () -> resumeRoundLocked(gameId));
    }

    private long resumeRoundLocked(long gameId) {
        Long pausedAt = roundPauses.remove(gameId);
        if (pausedAt == null) {
            pausedAt = savedPause(gameId).orElse(null);
        }
        stateBlobs.forget(gameId, ROUND_PAUSE_BLOB);
        if (pausedAt == null) {
            return 0L;
        }
        long delta = Math.max(0L, now() - pausedAt);
        if (delta > 0) {
            tx.executeWithoutResult(status -> states.findById(gameId).ifPresent(state -> {
                Long deadline = state.getRoundDeadlineAt();
                if (deadline != null) {
                    state.setRoundDeadlineAt(deadline + delta);
                }
                state.setUpdatedAt(now());
            }));
        }
        return delta;
    }

    public boolean isRoundPaused(long gameId) {
        if (roundPauses.containsKey(gameId)) {
            return true;
        }
        Optional<GameStateEntity> state = states.findById(gameId);
        if (state.isEmpty() || !"RUNNING".equals(state.get().getStatus())) {
            stateBlobs.forget(gameId, ROUND_PAUSE_BLOB);
            return false;
        }
        Optional<Long> saved = savedPause(gameId);
        saved.ifPresent(pausedAt -> roundPauses.putIfAbsent(gameId, pausedAt));
        return saved.isPresent();
    }

    /**
     * La TV ha finito l'intro e ha mandato START_VOTING. Da questo momento il
     * round può comparire anche a un telefono che si sta riallineando: prima
     * dello annuncio lo snapshot non deve aprire il contenuto del round nuovo.
     *
     * <p>La chiave è salvata in un blob oltre che in memoria: un riavvio del
     * server non fa ricomparire il round a metà serata.</p>
     */
    public void markRoundAnnounced(long gameId) {
        states.findById(gameId)
                .map(GameStateEntity::getRoundKey)
                .filter(key -> key != null && !key.isBlank())
                .ifPresent(key -> {
                    String identity = isCurrentRoundType(gameId, "QUIZ")
                            ? currentRoundStartId(gameId).orElse("") : key;
                    if (identity.isBlank()) return;
                    announcedRoundKeys.put(gameId, identity);
                    stateBlobs.save(gameId, ROUND_ANNOUNCED_BLOB,
                            new JSONObject().put("roundKey", key).put("roundStartId", identity)
                                    .put("at", now()).toString());
                });
    }

    /** Il round corrente è già stato annunciato dalla TV? */
    public boolean isRoundAnnounced(long gameId) {
        Optional<GameStateEntity> found = states.findById(gameId);
        if (found.isEmpty()) {
            return false;
        }
        String key = found.get().getRoundKey();
        if (key == null || key.isBlank()) {
            return false;
        }
        boolean quiz = "QUIZ".equals(found.get().getRoundType());
        String identity = quiz ? currentRoundStartId(gameId).orElse("") : key;
        if (identity.isBlank()) return false;
        if (identity.equals(announcedRoundKeys.get(gameId))) {
            return true;
        }
        Optional<JSONObject> saved = stateBlobs.load(gameId, ROUND_ANNOUNCED_BLOB)
                .map(JSONObject::new);
        if (saved.isPresent() && key.equals(saved.get().optString("roundKey"))
                && (!quiz || identity.equals(saved.get().optString("roundStartId")))) {
            announcedRoundKeys.put(gameId, identity);
            return true;
        }
        return false;
    }

    /** Chiude esplicitamente il round: nessuna risposta tardiva accettata. */
    public Change closeRound(long gameId, String reason) {
        return withRoundLock(gameId, () -> closeRoundLocked(gameId, reason));
    }

    private Change closeRoundLocked(long gameId, String reason) {
        forgetPause(gameId);
        Change change = appendEvent(gameId, "ROUND_CLOSED",
                new JSONObject().put("reason", reason).toString(), null, null,
                state -> {
                    state.setStatus("WAITING");
                    state.setRoundDeadlineAt(now());
                });
        // Round chiuso: la mano Sette e Mezzo non va più ripresa.
        forgetSetteMezzoState(gameId);
        return change;
    }

    /**
     * Registra un evento e la mutazione di stato nello stesso commit.
     *
     * <p>Il seq viene assegnato da un UPDATE atomico su {@code game_state}:
     * è unico anche se più processi scrivono sulla stessa partita. Se l'insert
     * dell'evento viola comunque un vincolo, la transazione viene ritentata.</p>
     */
    public Change appendEvent(long gameId, String type, String payload, String roundKey, String deviceId,
            Consumer<GameStateEntity> mutation) {
        // Join, sync e avvio round possono arrivare nello stesso istante.
        // Il lock Java riduce il contention nel processo; l'unicità del seq è
        // garantita dall'UPDATE atomico sul database, quindi vale anche tra
        // processi diversi.
        Object lock = eventLocks.computeIfAbsent(gameId, key -> new Object());
        synchronized (lock) {
            ensureState(gameId);
            for (int attempt = 0; attempt < 3; attempt++) {
                try {
                    return tx.execute(status -> {
                        long now = now();
                        int advanced = states.advanceSequence(gameId, now);
                        if (advanced != 1) {
                            throw new IllegalStateException("Stato assente per la partita " + gameId);
                        }

                        GameStateEntity state = states.findById(gameId)
                                .orElseThrow(() -> new IllegalStateException("Stato assente per la partita " + gameId));
                        // L'UPDATE nativo ha già incrementato seq e version:
                        // il refresh riporta nell'entità i valori appena scritti
                        // e mantiene il lock della riga fino al commit.
                        entityManager.refresh(state, LockModeType.PESSIMISTIC_WRITE);
                        long nextSeq = state.getSeq();

                        GameEventEntity event = new GameEventEntity();
                        event.setGameId(gameId);
                        event.setSeq(nextSeq);
                        event.setEventId(UUID.randomUUID().toString());
                        event.setType(type);
                        event.setPayload(payload);
                        event.setRoundKey(roundKey);
                        event.setDeviceId(deviceId);
                        event.setCreatedAt(now);

                        if (mutation != null) {
                            mutation.accept(state);
                        }
                        state.setUpdatedAt(now);
                        state.setLastSnapshotAt(now);

                        states.save(state);
                        events.saveAndFlush(event);
                        return new Change(state.getVersion(), nextSeq, event.getEventId());
                    });
                } catch (DataIntegrityViolationException conflict) {
                    // Vincolo violato da un altro scrittore: si riprova.
                }
            }
            throw new IllegalStateException("Impossibile registrare l'evento " + type + " per la partita " + gameId);
        }
    }

    public Change appendEvent(long gameId, String type, String payload) {
        return appendEvent(gameId, type, payload, null, null, null);
    }

    // -------------------------------------------------- Mano Sette e Mezzo

    /** Chiave del blob con la mano Sette e Mezzo in corso (una per partita). */
    public static final String SETTE_MEZZO_BLOB = "sette-mezzo-hand";

    /** Checkpoint TV del round aperto: uno solo, con la modalità che lo ha scritto. */
    public static final String TV_CHECKPOINT_BLOB = "tv-checkpoint";
    /** Bonus dell'atto: avviato o chiuso, così un refresh non lo salta. */
    public static final String BONUS_ACT_BLOB = "bonus-act";
    /** Sessione completa del bonus in corso: stato della scena, punti e pausa. */
    public static final String BONUS_SESSION_BLOB = "bonus-session";

    /** Chiave del blob che ricorda l'ultimo round annunciato dalla TV. */
    public static final String ROUND_ANNOUNCED_BLOB = "round-announced";

    /**
     * Salva il checkpoint TV del round aperto.
     *
     * <p>Un solo checkpoint per partita: vale per la modalità che ha aperto il
     * round, che deve coincidere con {@code mode}. L'identità del round la mette
     * il server, così la TV non può riutilizzare uno stato di un round
     * precedente; la revisione deve crescere, così un invio fuori ordine non
     * riporta indietro il tabellone.</p>
     */
    public boolean saveTvCheckpoint(long gameId, String mode, int roundIndex, long revision, JSONObject state) {
        Object lock = eventLocks.computeIfAbsent(gameId, key -> new Object());
        synchronized (lock) {
            if (mode == null || revision <= 0) return false;
            Optional<JSONObject> previous = tvCheckpoint(gameId);
            if (previous.isPresent() && revision <= previous.get().optLong("revision")) return false;

            // Un bonus non consuma un round: il suo checkpoint è legato alla
            // modalità, non a un round aperto, e vive nello stesso blob.
            if (mode.startsWith("BONUS_")) {
                JSONObject bonus = new JSONObject().put("mode", mode)
                        .put("bonus", true)
                        .put("roundKey", "bonus-" + mode)
                        .put("startedAt", 0L).put("revision", revision)
                        .put("state", state);
                stateBlobs.save(gameId, TV_CHECKPOINT_BLOB, bonus.toString());
                return true;
            }

            GameStateEntity current = states.findById(gameId).orElse(null);
            if (current == null || !"RUNNING".equals(current.getStatus())
                    || mode == null || !mode.equals(current.getRoundType())
                    || current.getRoundIndex() != roundIndex
                    || current.getRoundKey() == null || current.getRoundStartedAt() == null
                    || revision <= 0) return false;
            JSONObject checkpoint = new JSONObject().put("mode", mode)
                    .put("roundKey", current.getRoundKey())
                    .put("startedAt", current.getRoundStartedAt()).put("revision", revision)
                    .put("state", state);
            stateBlobs.save(gameId, TV_CHECKPOINT_BLOB, checkpoint.toString());
            return true;
        }
    }

    /** Checkpoint del round corrente: di un'altra modalità o round non vale. */
    public Optional<JSONObject> tvCheckpoint(long gameId) {
        Optional<JSONObject> stored = stateBlobs.load(gameId, TV_CHECKPOINT_BLOB).map(JSONObject::new);
        // Il checkpoint di un bonus vale anche senza un round aperto.
        if (stored.isPresent() && stored.get().optBoolean("bonus")) return stored;

        GameStateEntity current = states.findById(gameId).orElse(null);
        if (current == null || !"RUNNING".equals(current.getStatus()) || current.getRoundType() == null) {
            return Optional.empty();
        }
        return stored
                .filter(checkpoint -> current.getRoundType().equals(checkpoint.optString("mode"))
                        && checkpoint.optString("roundKey").equals(current.getRoundKey())
                        && current.getRoundStartedAt() != null
                        && checkpoint.optLong("startedAt", -1L) == current.getRoundStartedAt());
    }

    /** Chiusura del bonus: il checkpoint non serve più e non deve riaprire nulla. */
    public void forgetTvCheckpoint(long gameId) {
        stateBlobs.forget(gameId, TV_CHECKPOINT_BLOB);
    }

    /**
     * Bonus dell'atto corrente: la TV segna quando parte e quando si chiude.
     *
     * <p>La chiusura cancella sessione, checkpoint bonus e mano in un colpo
     * solo sotto lo stesso lock dello snapshot: non esiste un istante in cui
     * lo snapshot vede il bonus chiuso ma la sessione ancora viva. Una
     * chiusura in ritardo di un altro atto o tipo non tocca il bonus nuovo.</p>
     */
    public boolean saveBonusAct(long gameId, JSONObject bonus) {
        return saveBonusAct(gameId, bonus, null);
    }

    public boolean saveBonusAct(long gameId, JSONObject bonus, Long revision) {
        return withRoundLock(gameId, () -> {
            JSONObject existing = bonusSession(gameId).orElse(null);
            JSONObject marker = bonusAct(gameId).orElse(null);
            long lastRevision = Math.max(bonusRevision(existing), bonusRevision(marker));
            if ("CLOSED".equals(bonus.optString("status"))) {
                JSONObject current = existing != null ? existing : marker;
                if (current != null
                        && (current.optInt("act", -1) != bonus.optInt("act", -2)
                                || !current.optString("type").equals(bonus.optString("type")))) {
                    // Chiusura vecchia arrivata dopo l'avvio del bonus nuovo.
                    return false;
                }
                boolean restarted = (existing != null && existing.optBoolean("restarted", false))
                        || (marker != null && marker.optBoolean("restarted", false));
                long closeRevision;
                if (revision != null) {
                    // Anche una chiusura in ritardo deve superare l'ultima
                    // revisione: vale dopo un cambio di atto/tipo e dopo un
                    // riavvio dello stesso atto e tipo.
                    if (revision <= lastRevision) return false;
                    closeRevision = revision;
                } else {
                    // Dopo un riavvio esplicito una chiusura senza revisione
                    // non può dimostrare di essere quella del bonus nuovo.
                    if (restarted) return false;
                    closeRevision = lastRevision + 1L;
                }
                // Bonus chiuso: niente stato da riaprire, nemmeno i checkpoint
                // vecchi che vivevano fuori dalla sessione.
                stateBlobs.save(gameId, BONUS_ACT_BLOB, new JSONObject()
                        .put("act", bonus.optInt("act", 0))
                        .put("type", bonus.optString("type"))
                        .put("status", "CLOSED")
                        .put("revision", closeRevision)
                        .put("restarted", restarted)
                        .put("updatedAt", now()).toString());
                stateBlobs.forget(gameId, BONUS_SESSION_BLOB);
                tvCheckpoint(gameId).filter(stored -> stored.optBoolean("bonus"))
                        .ifPresent(stored -> stateBlobs.forget(gameId, TV_CHECKPOINT_BLOB));
                stateBlobs.forget(gameId, SETTE_MEZZO_BLOB);
                return true;
            }
            long markerRevision = revision != null ? revision : lastRevision;
            if (revision != null && revision <= lastRevision) return false;
            stateBlobs.save(gameId, BONUS_ACT_BLOB, new JSONObject()
                    .put("act", bonus.optInt("act", 0))
                    .put("type", bonus.optString("type"))
                    .put("status", bonus.optString("status", "STARTED"))
                    .put("revision", markerRevision)
                    .put("updatedAt", now()).toString());
            return true;
        });
    }

    /**
     * Salva la sessione completa del bonus dell'atto.
     *
     * <p>Lo stato della scena (fase, tempi, carte, domande), i punti gia'
     * maturati nel bonus e la pausa restano sul server: una TV riavviata o un
     * altro schermo di regia riprendono il bonus da qui. La revisione deve
     * crescere, così un checkpoint fuori ordine non torna indietro. Dopo la
     * chiusura, per lo stesso atto e tipo, solo un reset esplicito riapre il
     * bonus: un invio in ritardo non lo fa risorgere.</p>
     */
    public BonusSave saveBonusSession(long gameId, int act, String type, Long revision,
            JSONObject state, boolean stateProvided, JSONArray scores, Boolean paused, boolean reset) {
        return withRoundLock(gameId, () -> {
            JSONObject existing = bonusSession(gameId).orElse(null);
            JSONObject marker = bonusAct(gameId).orElse(null);
            boolean same = existing != null
                    && existing.optInt("act", -1) == act
                    && type.equals(existing.optString("type"));
            long existingRevision = bonusRevision(existing);
            long lastRevision = Math.max(existingRevision, bonusRevision(marker));
            if (!reset) {
                boolean closedSame = marker != null
                        && "CLOSED".equals(marker.optString("status"))
                        && marker.optInt("act", -1) == act
                        && type.equals(marker.optString("type"));
                if (closedSame) return new BonusSave(false, lastRevision);
                // Dopo la chiusura nessun checkpoint o pausa può riaprire una
                // sessione, nemmeno con un altro atto o tipo o con una
                // revisione più alta: serve prima il segno d'avvio del nuovo
                // bonus oppure un reset esplicito.
                if ((stateProvided || paused != null) && marker != null
                        && "CLOSED".equals(marker.optString("status"))) {
                    return new BonusSave(false, lastRevision);
                }
                // La revisione vale per tutto il bonus della partita: un invio
                // vecchio non passa nemmeno cambiando atto o tipo.
                if (revision != null && revision <= lastRevision) {
                    return new BonusSave(false, lastRevision);
                }
                if (!stateProvided && revision == null && existing != null && !same) {
                    return new BonusSave(false, lastRevision);
                }
            }
            long now = now();
            JSONObject session = new JSONObject()
                    .put("act", act)
                    .put("type", type)
                    .put("status", "STARTED")
                    .put("updatedAt", now);
            boolean restarted = reset || (same && existing.optBoolean("restarted", false));
            if (reset) {
                // La revisione non torna a zero: un checkpoint o una chiusura
                // ancora in volo del bonus vecchio non devono passare.
                long nextRevision = Math.max(lastRevision, revision == null ? 0L : revision) + 1L;
                session.put("revision", nextRevision);
                session.put("state", JSONObject.NULL);
                session.put("scores", new JSONArray());
                session.put("paused", false);
            } else if (stateProvided) {
                session.put("revision", revision == null ? lastRevision + 1L : revision);
                session.put("state", state == null ? JSONObject.NULL : state);
                JSONArray nextScores = scores != null
                        ? scores
                        : (same && existing.optJSONArray("scores") != null
                                ? existing.optJSONArray("scores") : new JSONArray());
                session.put("scores", nextScores);
                session.put("paused", paused != null
                        ? paused
                        : (same && existing.optBoolean("paused", false)));
            } else {
                // Solo il segno d'avvio o la pausa: se la sessione e' la
                // stessa, stato e punti gia' salvati restano.
                long nextRevision = revision != null
                        ? revision
                        : (same ? lastRevision : lastRevision + 1L);
                session.put("revision", nextRevision);
                session.put("state", same && existing.has("state")
                        ? existing.opt("state") : JSONObject.NULL);
                session.put("scores", same && existing.optJSONArray("scores") != null
                        ? existing.optJSONArray("scores") : new JSONArray());
                session.put("paused", paused != null
                        ? paused
                        : (same && existing.optBoolean("paused", false)));
            }
            session.put("restarted", restarted);
            long savedRevision = session.optLong("revision", 0L);
            stateBlobs.save(gameId, BONUS_SESSION_BLOB, session.toString());
            stateBlobs.save(gameId, BONUS_ACT_BLOB, new JSONObject()
                    .put("act", act)
                    .put("type", type)
                    .put("status", "STARTED")
                    .put("revision", savedRevision)
                    .put("restarted", restarted)
                    .put("updatedAt", now).toString());
            return new BonusSave(true, savedRevision);
        });
    }

    private static long bonusRevision(JSONObject blob) {
        return blob == null ? 0L : Math.max(0L, blob.optLong("revision", 0L));
    }

    public Optional<JSONObject> bonusSession(long gameId) {
        return stateBlobs.load(gameId, BONUS_SESSION_BLOB).map(JSONObject::new);
    }

    public Optional<JSONObject> bonusAct(long gameId) {
        return stateBlobs.load(gameId, BONUS_ACT_BLOB).map(JSONObject::new);
    }

    public void forgetBonusAct(long gameId) {
        stateBlobs.forget(gameId, BONUS_ACT_BLOB);
        stateBlobs.forget(gameId, BONUS_SESSION_BLOB);
    }

    /** Salva lo snapshot della mano: la TV lo riscrive a ogni cambio di fase. */
    public void saveSetteMezzoState(long gameId, String json) {
        stateBlobs.save(gameId, SETTE_MEZZO_BLOB, json);
    }

    /** Snapshot salvato della mano, se la TV ne ha lasciato uno. */
    public Optional<JSONObject> setteMezzoState(long gameId) {
        return stateBlobs.load(gameId, SETTE_MEZZO_BLOB).map(JSONObject::new);
    }

    /** Cancella la mano salvata quando il round si chiude. */
    public void forgetSetteMezzoState(long gameId) {
        stateBlobs.forget(gameId, SETTE_MEZZO_BLOB);
    }

    // -------------------------------------------------- Snapshot e sincronizzazione

    /** Snapshot completo: è ciò che un client chiede quando torna online. */
    public JSONObject snapshot(long gameId) {
        return withRoundLock(gameId, () -> snapshotLocked(gameId));
    }

    private JSONObject snapshotLocked(long gameId) {
        JSONObject out = new JSONObject();
        GameStateEntity state = states.findById(gameId).orElse(null);

        out.put("gameId", gameId);
        out.put("serverTime", now());
        if (state == null) {
            out.put("version", 0);
            out.put("seq", 0);
            out.put("status", "CREATED");
            out.put("roundIndex", 0);
            out.put("hasState", false);
        } else {
            out.put("hasState", true);
            out.put("version", state.getVersion());
            out.put("seq", state.getSeq());
            out.put("status", state.getStatus());
            out.put("roundIndex", state.getRoundIndex());
            out.put("roundType", state.getRoundType());
            out.put("roundKey", state.getRoundKey());
            if ("RUNNING".equals(state.getStatus())) {
                currentRoundStartId(gameId).ifPresent(id -> out.put("roundStartId", id));
            }
            out.put("roundStartedAt", state.getRoundStartedAt() == null ? JSONObject.NULL : state.getRoundStartedAt());
            out.put("roundDeadlineAt", state.getRoundDeadlineAt() == null ? JSONObject.NULL : state.getRoundDeadlineAt());
            out.put("updatedAt", state.getUpdatedAt() == null ? JSONObject.NULL : state.getUpdatedAt());
            // La pausa TV deve sopravvivere a un refresh del telefono: senza
            // questo campo il client credeva che il round fosse già ripartito.
            boolean paused = isRoundPaused(gameId);
            out.put("paused", paused);
            // L'istante serve alla TV per ricostruire il tempo residuo dopo un
            // refresh: se la pausa è lunga la deadline può essere già passata.
            Long pausedAt = paused ? roundPauses.get(gameId) : null;
            out.put("pausedAt", pausedAt == null ? JSONObject.NULL : pausedAt);
            // Falso solo nella finestra fra apertura del round e START_VOTING:
            // il telefono aspetta l'annuncio invece di mostrare il contenuto.
            out.put("announced", isRoundAnnounced(gameId));
            out.put("payload", parseOrNull(state.getPayload()));
        }

        Optional<GameRound> current = rounds.findFirstByGameIdOrderByRoundIndexDesc(gameId);
        out.put("currentRound", current.map(this::roundJson).orElse(null));
        // Mano Sette e Mezzo salvata dalla TV: serve a riprenderla dopo un refresh.
        out.put("setteMezzoState", setteMezzoState(gameId).orElse(null));
        out.put("tvCheckpoint", tvCheckpoint(gameId).orElse(null));
        // Bonus dell'atto: dopo un refresh la TV lo riapre o sa che è chiuso.
        out.put("bonusAct", bonusAct(gameId).orElse(null));
        // Sessione completa del bonus in corso: stato, punti e pausa.
        out.put("bonusSession", bonusSession(gameId).orElse(null));
        return out;
    }

    /**
     * Azzera la partita: nessun round aperto, contatore a zero, eventi e round
     * cancellati. Serve al reset della TV, che altrimenti ripartiva da round 1
     * mentre il server restava al round della serata precedente.
     */
    public void reset(long gameId) {
        withRoundLock(gameId, () -> {
            resetLocked(gameId);
            return null;
        });
    }

    private void resetLocked(long gameId) {
        stateBlobs.forget(gameId, TV_CHECKPOINT_BLOB);
        stateBlobs.forget(gameId, BONUS_ACT_BLOB);
        stateBlobs.forget(gameId, BONUS_SESSION_BLOB);
        stateBlobs.forget(gameId, SETTE_MEZZO_BLOB);
        tx.executeWithoutResult(status -> {
            events.deleteByGameId(gameId);
            rounds.deleteByGameId(gameId);
            GameStateEntity state = states.findById(gameId).orElseGet(() -> newState(gameId));
            state.setStatus("CREATED");
            state.setRoundType(null);
            state.setRoundIndex(0);
            state.setRoundKey(null);
            state.setPayload(null);
            state.setRoundStartedAt(null);
            state.setRoundDeadlineAt(null);
            state.setSeq(0);
            state.setVersion(state.getVersion() + 1);
            state.setUpdatedAt(now());
            state.setLastSnapshotAt(state.getUpdatedAt());
            states.save(state);
        });
        forgetPause(gameId);
    }

    /**
     * Round corrente come lo conosce lo stato autorevole.
     *
     * <p>L'ultimo {@code game_round} salvato può essere ancora il precedente:
     * nella partita #129 il bot ha letto {@code WHEEL_OF_FORTUNE} mentre il
     * round aperto era {@code TIMELINE}. Qui la verità è {@code game_state};
     * il round salvato serve solo per l'identificativo numerico.</p>
     */
    public Optional<Map<String, Object>> currentRound(long gameId) {
        Optional<GameStateEntity> found = states.findById(gameId);
        if (found.isEmpty() || found.get().getRoundKey() == null) {
            return Optional.empty();
        }
        GameStateEntity state = found.get();
        Integer roundIndex = state.getRoundIndex();
        Optional<GameRound> saved = rounds.findFirstByGameIdOrderByRoundIndexDesc(gameId)
                .filter(round -> roundIndex == null || roundIndex == round.getRoundIndex());

        JSONObject out = new JSONObject();
        out.put("id", saved.map(GameRound::getId).orElse(0L));
        out.put("gameId", gameId);
        out.put("type", state.getRoundType());
        out.put("status", "RUNNING".equals(state.getStatus()) ? "VOTING" : state.getStatus());
        out.put("roundIndex", roundIndex == null ? 0 : roundIndex);
        out.put("roundKey", state.getRoundKey());
        // Stringa, come il payload di GameRound: i client lo parsano da soli.
        // Assente = null: una stringa vuota farebbe esplodere JSON.parse lato client.
        out.put("payload", state.getPayload() == null ? JSONObject.NULL : state.getPayload());
        out.put("deadlineAt", state.getRoundDeadlineAt() == null ? JSONObject.NULL : state.getRoundDeadlineAt());
        // JSONObject non è serializzato da Jackson: la risposta REST passa da una Map.
        return Optional.of(JsonSupport.toMap(out));
    }

    /** Eventi successivi alla sequenza del client, in ordine. */
    public JSONArray eventsSince(long gameId, long sinceSeq) {
        List<GameEventEntity> found = events
                .findByGameIdAndSeqGreaterThanOrderBySeqAsc(gameId, sinceSeq);
        JSONArray array = new JSONArray();
        int limit = Math.max(1, props.getEventHistoryLimit());
        for (GameEventEntity event : found) {
            if (array.length() >= limit) {
                break;
            }
            array.put(eventJson(event));
        }
        return array;
    }

    /** Risposta completa alla riconnessione: snapshot + eventi mancanti. */
    public JSONObject sync(long gameId, long sinceSeq) {
        JSONObject snapshot = snapshot(gameId);
        long currentSeq = snapshot.optLong("seq", 0);
        boolean reset = sinceSeq > currentSeq;
        long from = reset ? 0 : Math.max(0, sinceSeq);
        JSONArray missed = eventsSince(gameId, from);
        long to = missed.isEmpty() ? from : missed.getJSONObject(missed.length() - 1).getLong("seq");

        JSONObject out = new JSONObject();
        out.put("snapshot", snapshot);
        out.put("events", missed);
        out.put("fromSeq", from);
        out.put("toSeq", to);
        out.put("complete", to >= currentSeq);
        out.put("stale", reset);
        out.put("serverTime", now());
        return out;
    }

    public long currentSeq(long gameId) {
        return states.findById(gameId).map(GameStateEntity::getSeq).orElse(0L);
    }

    public long currentVersion(long gameId) {
        return states.findById(gameId).map(GameStateEntity::getVersion).orElse(0L);
    }

    /**
     * Fascia di difficolta delle domande Arena in base al tempo trascorso.
     *
     * <p>Primo quarto facile, meta centrale media, ultimo quarto difficile: il
     * riferimento e il timer del server, non quello del telefono, cosi la rampa
     * resta la stessa anche se un dispositivo si e appena riconnesso.</p>
     */
    public String arenaDifficultyBand(long gameId) {
        Optional<GameStateEntity> found = states.findById(gameId);
        if (found.isEmpty()) {
            return "medio";
        }
        GameStateEntity state = found.get();
        Long started = state.getRoundStartedAt();
        if (started == null) {
            return "medio";
        }

        long windowMs = Math.max(30, props.getArenaSeconds()) * 1000L;
        Long deadline = state.getRoundDeadlineAt();
        if (deadline != null && deadline > started) {
            windowMs = Math.min(windowMs, deadline - started);
        }

        long elapsed = now() - started;
        if (elapsed <= 0) {
            return "facile";
        }
        double ratio = (double) elapsed / (double) windowMs;
        if (ratio <= 0.25) {
            return "facile";
        }
        if (ratio <= 0.75) {
            return "medio";
        }
        return "difficile";
    }

    // --------------------------------------------------------------- Diagnostica

    public Optional<GameEventEntity> lastEvent(long gameId) {
        return events.findFirstByGameIdOrderBySeqDesc(gameId);
    }

    public long eventCount(long gameId) {
        return events.countByGameId(gameId);
    }

    public JSONArray recentEvents(long gameId, int limit) {
        JSONArray array = new JSONArray();
        List<GameEventEntity> recent = events.findTop50ByGameIdOrderBySeqDesc(gameId);
        for (GameEventEntity event : recent) {
            if (array.length() >= limit) {
                break;
            }
            array.put(eventJson(event));
        }
        return array;
    }

    // ------------------------------------------------------------------ Interni

    /** Pausa salvata su database, letta quando la memoria è vuota dopo un riavvio. */
    private Optional<Long> savedPause(long gameId) {
        return stateBlobs.load(gameId, ROUND_PAUSE_BLOB).flatMap(raw -> {
            try {
                long pausedAt = new JSONObject(raw).optLong("pausedAt", 0L);
                return pausedAt > 0 ? Optional.of(pausedAt) : Optional.empty();
            } catch (Exception malformed) {
                return Optional.empty();
            }
        });
    }

    /** Rimuove la pausa da memoria e database, senza allungare la deadline. */
    private void forgetPause(long gameId) {
        roundPauses.remove(gameId);
        stateBlobs.forget(gameId, ROUND_PAUSE_BLOB);
    }

    /**
     * Tempi del gioco: PP-01, una sola fonte. Il JSON è generato da
     * {@code apps/frontend/src/app/shared/models/game-timings.ts} con
     * {@code npm run tempi:genera}; qui non si scrivono numeri a mano.
     */
    private static final JSONObject GAME_TIMINGS = loadGameTimings();
    private static final int ROUND_TOLERANCE_SECONDS = GAME_TIMINGS.optInt("toleranceSeconds", 30);
    private static final Map<String, Integer> ROUND_SECONDS = new HashMap<>();
    private static final Map<String, Integer> MANCHE_SECONDS = new HashMap<>();
    private static final int BOMBA_READING_SECONDS;
    private static final int BOMBA_TURN_SECONDS;
    private static final int BOMBA_MAX_TEAMS;
    private static final long QUIZ_READING_MIN_MS;
    private static final long QUIZ_READING_MAX_MS;

    static {
        JSONObject rounds = GAME_TIMINGS.optJSONObject("rounds");
        if (rounds != null) {
            for (String key : rounds.keySet()) {
                JSONObject row = rounds.optJSONObject(key);
                if (row == null) continue;
                if (row.has("roundSeconds")) ROUND_SECONDS.put(key, row.getInt("roundSeconds"));
                if (row.has("mancheSeconds")) MANCHE_SECONDS.put(key, row.getInt("mancheSeconds"));
            }
        }
        JSONObject bomba = rounds == null ? null : rounds.optJSONObject("BOMBA");
        BOMBA_READING_SECONDS = bomba == null ? 0 : bomba.optInt("readingSeconds", 0);
        BOMBA_TURN_SECONDS = bomba == null ? 0 : bomba.optInt("turnSeconds", 0);
        BOMBA_MAX_TEAMS = bomba == null ? 0 : bomba.optInt("maxTeams", 0);
        JSONObject quiz = rounds == null ? null : rounds.optJSONObject("QUIZ");
        QUIZ_READING_MIN_MS = quiz == null ? 2_500L : quiz.optLong("readingMinMs", 2_500L);
        QUIZ_READING_MAX_MS = quiz == null ? 5_000L : quiz.optLong("readingMaxMs", 5_000L);
        if (ROUND_SECONDS.isEmpty() || MANCHE_SECONDS.isEmpty()) {
            throw new IllegalStateException("game-timings.json senza tempi di gioco");
        }
    }

    private static JSONObject loadGameTimings() {
        try (var in = GameStateService.class.getClassLoader().getResourceAsStream("game-timings.json")) {
            if (in == null) {
                throw new IllegalStateException("game-timings.json mancante nel classpath");
            }
            return new JSONObject(new String(in.readAllBytes(), StandardCharsets.UTF_8));
        } catch (IOException failure) {
            throw new IllegalStateException("game-timings.json illeggibile", failure);
        }
    }

    /** NF-01: limiti della lettura Quiz, dalla stessa fonte dei tempi di gioco. */
    public static long quizReadingMinMs() {
        return QUIZ_READING_MIN_MS;
    }

    public static long quizReadingMaxMs() {
        return QUIZ_READING_MAX_MS;
    }

    /** Durata dichiarata del round; la Bomba copre la sala più grande. */
    private static Integer roundSecondsFor(String type) {
        if (type == null) {
            return null;
        }
        String key = type.toUpperCase(Locale.ROOT);
        if ("BOMBA".equals(key) && BOMBA_READING_SECONDS > 0 && BOMBA_TURN_SECONDS > 0) {
            return BOMBA_READING_SECONDS + BOMBA_MAX_TEAMS * BOMBA_TURN_SECONDS;
        }
        return ROUND_SECONDS.get(key);
    }

    /**
     * La scadenza di round è la rete di sicurezza del gioco: durata del round
     * più una tolleranza. La proprietà globale resta il tetto e il modo per
     * spegnere la finestra nei test.
     */
    private int windowSecondsFor(String type) {
        int limit = props.getAnswerWindowSeconds();
        Integer seconds = roundSecondsFor(type);
        if (seconds == null) {
            return limit;
        }
        return Math.min(limit, seconds + ROUND_TOLERANCE_SECONDS);
    }

    private GameStateEntity newState(long gameId) {
        GameStateEntity fresh = new GameStateEntity();
        fresh.setGameId(gameId);
        fresh.setVersion(1);
        fresh.setSeq(0);
        fresh.setStatus("CREATED");
        fresh.setUpdatedAt(now());
        return fresh;
    }

    private JSONObject roundJson(GameRound round) {
        JSONObject json = new JSONObject();
        json.put("id", round.getId());
        json.put("type", round.getType() == null ? null : round.getType().name());
        json.put("status", round.getStatus() == null ? null : round.getStatus().name());
        json.put("roundIndex", round.getRoundIndex());
        json.put("payload", parseOrNull(round.getPayload()));
        return json;
    }

    private JSONObject eventJson(GameEventEntity event) {
        return new JSONObject()
                .put("seq", event.getSeq())
                .put("eventId", event.getEventId())
                .put("type", event.getType())
                .put("payload", parseOrNull(event.getPayload()))
                .put("roundKey", event.getRoundKey())
                .put("deviceId", event.getDeviceId())
                .put("createdAt", event.getCreatedAt());
    }

    /**
     * Payload JSON di round, stato ed eventi. La colonna `json` restituisce a
     * volte il testo JSON di un testo JSON (un involucro in più): si scarta
     * finché non resta l'oggetto, altrimenti lo snapshot consegna ai client una
     * stringa e la ripresa TV di Musica riparte con songs[] vuoto. Un payload
     * che non è JSON resta la stringa originale.
     */
    private Object parseOrNull(String raw) {
        if (raw == null || raw.isBlank()) {
            return JSONObject.NULL;
        }
        Object value = raw;
        for (int depth = 0; depth < 3 && value instanceof String text; depth++) {
            String trimmed = text.trim();
            char first = trimmed.isEmpty() ? '\0' : trimmed.charAt(0);
            if (first != '{' && first != '[' && first != '"') return text;
            try {
                value = new JSONTokener(trimmed).nextValue();
            } catch (Exception ignored) {
                // Payload non JSON (testo semplice): si restituisce la stringa.
                return text;
            }
        }
        return value;
    }
}
