package com.quizzone.service;

import org.json.JSONArray;
import org.json.JSONObject;
import org.springframework.core.io.Resource;
import org.springframework.web.client.RestTemplate;

import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;

/**
 * Simula le serate chiamando i generatori reali del gioco, non una copia
 * delle loro regole: {@link MusicRoundService#nextRoundPayload(long)},
 * {@link KaraokeService#selezione(long)},
 * {@link QuestionBankService#generateQuestionJson(String, String, String, java.util.function.Predicate)},
 * {@link QuestionBankService#generateArenaBatch(String, int, java.util.function.Predicate)},
 * {@link QuestionBankService#quizBatch(String, int, java.util.function.Predicate)},
 * {@link QuestionBankService#scossaBoard(int, int, int)} e
 * {@link PartyGameService#startRound(long, String, String, int)}.
 *
 * <p>Le risorse sono quelle del pacchetto in esame, così la simulazione guarda
 * gli stessi JSON che il pannello controlla. I generatori usano un seme fisso:
 * il verdetto è ripetibile e non cambia da un clic all'altro.</p>
 */
final class EveningSimulator {

    record Outcome(int rounds, int emptyRounds, int repeats, Map<String, Integer> minimums) {
    }

    private static final long SEED = 20261219L;

    private final Resource musicThemesResource;
    private final Resource mediaResource;
    private final Resource cluesResource;
    private final Resource questionsResource;
    private final Resource azzardoResource;
    private final Resource bombaResource;
    private final Resource timelineResource;
    private final Resource karaokeResource;
    private final Resource lyricsResource;

    EveningSimulator(Resource musicThemesResource, Resource mediaResource, Resource cluesResource,
            Resource questionsResource, Resource azzardoResource, Resource bombaResource,
            Resource timelineResource, Resource karaokeResource, Resource lyricsResource) {
        this.musicThemesResource = musicThemesResource;
        this.mediaResource = mediaResource;
        this.cluesResource = cluesResource;
        this.questionsResource = questionsResource;
        this.azzardoResource = azzardoResource;
        this.bombaResource = bombaResource;
        this.timelineResource = timelineResource;
        this.karaokeResource = karaokeResource;
        this.lyricsResource = lyricsResource;
    }

    Outcome simulate(int evenings) {
        LocalMediaBankService media = new LocalMediaBankService("", mediaResource,
                musicThemesResource, cluesResource);
        KaraokeService karaoke = new KaraokeService(karaokeResource, lyricsResource, media);
        MusicRoundService music = new MusicRoundService(media, karaoke, new Random(SEED + 1));
        QuestionBankService questions = new QuestionBankService(
                offlineTmdb(), new AppleMusicCuratorService(new RestTemplate()),
                offlineCelebrity(), new AzzardoMediaService(null, null, media, false),
                media, music, questionsResource, azzardoResource, bombaResource, new Random(SEED + 2));
        PartyGameService timeline = new PartyGameService(timelineResource, new Random(SEED + 3));

        Map<String, Integer> minimums = new LinkedHashMap<>();
        minimums.put("musica:round", MediaCheckService.MUSIC_ROUNDS);
        minimums.put("musica:manche", MusicRoundService.MANCHES);
        for (String era : MusicRoundService.ERA_THEMES) {
            minimums.put("musica:era:" + era, MusicRoundService.MANCHES);
        }
        for (String theme : media.musicThemes()) {
            minimums.put("musica:tema:" + theme, MusicRoundService.MANCHES);
        }
        minimums.put("indovina_chi:round", MediaCheckService.IMAGE_BLUR_ROUNDS);
        minimums.put("indovina_chi:volti",
                MediaCheckService.IMAGE_BLUR_ROUNDS * QuestionBankService.IMAGE_BLUR_MANCHES);
        minimums.put("karaoke:canzoni", KaraokeService.MANCHE_PER_PARTITA);
        minimums.put("quiz:round", MediaCheckService.QUIZ_ROUNDS);
        minimums.put("quiz:domande", MediaCheckService.QUIZ_ROUNDS * QuestionBankService.QUIZ_MANCHES);
        int timelineEvents = 0;
        for (int act : new int[] { 2, 4, 5 }) {
            timelineEvents += PartyGameService.timelineCardsForAct(act);
        }
        minimums.put("timeline:eventi", timelineEvents);
        minimums.put("azzardo:domande", 3 * QuestionBankService.AZZARDO_CATEGORIES.size()
                * (QuestionBankService.AZZARDO_MANCHES / QuestionBankService.AZZARDO_CATEGORIES.size()));
        minimums.put("bomba:affermazioni", MediaCheckService.BOMBA_MIN_STATEMENTS);
        minimums.put("true_false:domande", MediaCheckService.TRUE_FALSE_MIN_QUESTIONS);
        minimums.put("tennis:domande", MediaCheckService.TENNIS_MIN_QUESTIONS);
        minimums.put("ultima_spiaggia:round", MediaCheckService.ULTIMA_SPIAGGIA_ROUNDS);

        int rounds = 0;
        int empty = 0;
        int repeats = 0;
        for (int evening = 0; evening < evenings; evening++) {
            long gameId = 1_000_000L + evening;
            questions.resetBombaTopics();
            rounds += MediaCheckService.MUSIC_ROUNDS + MediaCheckService.IMAGE_BLUR_ROUNDS
                    + MediaCheckService.QUIZ_ROUNDS + 1 + 3 + 1 + MediaCheckService.BOMBA_ROUNDS
                    + 1 + 1 + 1 + MediaCheckService.ULTIMA_SPIAGGIA_ROUNDS;

            // Musica: quattro round veri dal sacchetto dei temi e dei brani.
            Set<String> musicUsed = new HashSet<>();
            for (int round = 0; round < MediaCheckService.MUSIC_ROUNDS; round++) {
                String payload = music.nextRoundPayload(gameId);
                if (payload == null) {
                    empty++;
                    continue;
                }
                JSONArray songs = new JSONObject(payload).optJSONArray("songs");
                if (songs == null || songs.length() < MusicRoundService.MANCHES) {
                    empty++;
                    continue;
                }
                for (int i = 0; i < songs.length(); i++) {
                    JSONObject song = songs.optJSONObject(i);
                    if (song == null) continue;
                    String key = QuestionHistoryService.normalize(song.optString("artist", ""))
                            + "|" + QuestionHistoryService.normalize(song.optString("title", ""));
                    if (!musicUsed.add(key)) repeats++;
                }
            }

            // Karaoke: selezione reale legata allo stesso gameId della serata.
            List<KaraokeService.Manche> karaokeManches = karaoke.selezione(gameId);
            if (karaokeManches.size() < KaraokeService.MANCHE_PER_PARTITA) {
                empty++;
            } else {
                Set<String> karaokeTitles = new HashSet<>();
                for (KaraokeService.Manche manche : karaokeManches) {
                    if (!karaokeTitles.add(QuestionHistoryService.normalize(manche.titolo()))) repeats++;
                }
            }

            // Indovina chi: tre round veri da quattro manche ciascuno.
            Set<String> imagePayloads = new HashSet<>();
            for (int round = 0; round < MediaCheckService.IMAGE_BLUR_ROUNDS; round++) {
                String payload = questions.generateQuestionJson(gameId, "IMAGE_BLUR", "medio",
                        key -> !imagePayloads.contains(key));
                JSONObject json = payload == null ? null : new JSONObject(payload);
                JSONArray manches = json == null ? null : json.optJSONArray("manches");
                if (manches == null || manches.length() < QuestionBankService.IMAGE_BLUR_MANCHES) {
                    empty++;
                    continue;
                }
                if (!imagePayloads.add(QuestionBankService.payloadDedupeKey(payload))) repeats++;
            }

            // Quiz: cinque round veri da quattro manche, con deduplica reale.
            Set<String> quizUsed = new HashSet<>();
            for (int round = 0; round < MediaCheckService.QUIZ_ROUNDS; round++) {
                String payload = questions.generateQuestionJson(gameId, "QUIZ", "medio",
                        key -> !quizUsed.contains(key));
                JSONObject json = payload == null ? null : new JSONObject(payload);
                JSONArray manches = json == null ? null : json.optJSONArray("questions");
                if (manches == null || manches.length() < QuestionBankService.QUIZ_MANCHES) {
                    empty++;
                    continue;
                }
                for (int i = 0; i < manches.length(); i++) {
                    JSONObject question = manches.optJSONObject(i);
                    if (question == null) continue;
                    String key = QuestionHistoryService.key(question.optString("question", ""),
                            question.optString("correctAnswer", ""), question.optString("category", ""));
                    if (!quizUsed.add(key)) repeats++;
                }
            }

            // Arena: un round da venti Vero/Falso dal generatore reale.
            Set<String> arenaUsed = new HashSet<>();
            List<QuestionBankService.ArenaQuestion> arena = questions.generateArenaBatch(gameId,
                    null, MediaCheckService.TRUE_FALSE_MIN_QUESTIONS,
                    candidate -> !arenaUsed.contains(candidate.key())
                            && (candidate.answerKey().isBlank() || !arenaUsed.contains(candidate.answerKey())));
            if (arena.size() < MediaCheckService.TRUE_FALSE_MIN_QUESTIONS) {
                empty++;
            } else {
                for (QuestionBankService.ArenaQuestion question : arena) {
                    if (!arenaUsed.add(question.key())) repeats++;
                    if (!question.answerKey().isBlank() && !arenaUsed.add(question.answerKey())) repeats++;
                }
            }

            // Tennis: blocco reale da venti domande miste.
            Set<String> tennisUsed = new HashSet<>();
            List<Map<String, Object>> tennis = questions.quizBatch(gameId, "MIXED",
                    MediaCheckService.TENNIS_MIN_QUESTIONS,
                    question -> !tennisUsed.contains(QuestionHistoryService.key(
                            question.question(), question.correctAnswer(), question.category())));
            if (tennis.size() < MediaCheckService.TENNIS_MIN_QUESTIONS) {
                empty++;
            } else {
                for (Map<String, Object> row : tennis) {
                    String key = QuestionHistoryService.key(
                            String.valueOf(row.getOrDefault("question", "")),
                            String.valueOf(row.getOrDefault("correctAnswer", "")), null);
                    if (!tennisUsed.add(key)) repeats++;
                }
            }

            // Timeline: tre round reali negli atti 2, 4 e 5.
            Set<String> timelineLabels = new HashSet<>();
            for (int act : new int[] { 2, 4, 5 }) {
                String payload = timeline.startRound(gameId, "TIMELINE", null, act);
                JSONObject json = payload == null ? null : new JSONObject(payload);
                JSONArray items = json == null ? null : json.optJSONArray("items");
                int expected = PartyGameService.timelineCardsForAct(act);
                if (items == null || items.length() < expected) {
                    empty++;
                    continue;
                }
                if (json.has("poolWarning")) repeats++;
                for (int i = 0; i < items.length(); i++) {
                    JSONObject item = items.optJSONObject(i);
                    if (item == null) continue;
                    String label = QuestionHistoryService.normalize(item.optString("label", ""));
                    if (!timelineLabels.add(label)) repeats++;
                }
            }

            // Bomba: due tabelloni reali per gli atti 4 e 5.
            for (int act : new int[] { 4, 5 }) {
                int cells = BombaService.cellsFor(2);
                int bombs = BombaService.bombsFor(2);
                QuestionBankService.ScossaBoard board = questions.scossaBoard(cells, bombs, act);
                if (board == null || board.safe().isEmpty() || board.intruders().isEmpty()) {
                    empty++;
                }
            }

            // Azzardo: i tre livelli del generatore reale.
            Set<String> azzardoUsed = new HashSet<>();
            boolean azzardoOk = true;
            for (int level = 1; level <= 3; level++) {
                String difficulty = level == 1 ? "facile" : level == 3 ? "difficile" : "medio";
                String payload = questions.generateQuestionJson(gameId, "AZZARDO", difficulty,
                        key -> !azzardoUsed.contains(key));
                JSONObject json = payload == null ? null : new JSONObject(payload);
                JSONArray manches = json == null ? null : json.optJSONArray("questions");
                if (manches == null || manches.length() < QuestionBankService.AZZARDO_MANCHES) {
                    azzardoOk = false;
                    continue;
                }
                for (int i = 0; i < manches.length(); i++) {
                    JSONObject question = manches.optJSONObject(i);
                    if (question == null) continue;
                    String key = QuestionHistoryService.key(question.optString("question", ""),
                            String.valueOf(question.opt("value")), question.optString("category", ""));
                    if (!azzardoUsed.add(key)) repeats++;
                }
            }
            if (!azzardoOk) empty++;

            // Ultima spiaggia: cinque round reali, uno per occorrenza.
            Set<String> ultimaUsed = new HashSet<>();
            boolean ultimaOk = true;
            for (int round = 0; round < MediaCheckService.ULTIMA_SPIAGGIA_ROUNDS; round++) {
                String payload;
                try {
                    payload = questions.generateQuestionJson(gameId, "ULTIMA_SPIAGGIA", "medio",
                            key -> !ultimaUsed.contains(key));
                } catch (IllegalStateException exhausted) {
                    ultimaOk = false;
                    break;
                }
                JSONObject json = payload == null ? null : new JSONObject(payload);
                JSONArray questionsArray = json == null ? null : json.optJSONArray("questions");
                if (questionsArray == null || questionsArray.length() < 5) {
                    ultimaOk = false;
                    break;
                }
                for (int i = 0; i < questionsArray.length(); i++) {
                    JSONObject question = questionsArray.optJSONObject(i);
                    if (question == null) continue;
                    String key = QuestionHistoryService.key(question.optString("question", ""),
                            question.optString("correctAnswer", ""), question.optString("category", ""));
                    if (!ultimaUsed.add(key)) repeats++;
                }
            }
            if (!ultimaOk) empty++;
        }
        return new Outcome(rounds, empty, repeats, Map.copyOf(minimums));
    }

    private static TMDBImageService offlineTmdb() {
        return new TMDBImageService() {
            @Override
            public String getCelebrityImageUrl(String celebrityName) {
                return null;
            }
        };
    }

    private static CelebrityImageService offlineCelebrity() {
        return new CelebrityImageService(new RestTemplate()) {
            @Override
            public java.util.Optional<WikiSummary> summary(String celebrityName) {
                return java.util.Optional.empty();
            }

            @Override
            public String getReliableImageUrl(String celebrityName) {
                return null;
            }
        };
    }
}
