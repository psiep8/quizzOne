package com.quizzone.service;

import com.quizzone.dto.MusicTrackDto;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Random;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * NF-07: nessuna domanda collegata nella stessa estrazione (round o serata),
 * fallback senza blocchi e determinismo con lo stesso seme/gameId.
 */
class QuestionBankConnectionsTest {

    private static final Set<String> STOPWORDS = Set.copyOf(List.of(
            "a", "ad", "al", "allo", "alla", "ai", "agli", "alle", "con", "col", "da", "dal", "dallo", "dalla",
            "dai", "dagli", "dalle", "di", "del", "dello", "della", "dei", "degli", "delle", "e", "ed", "o", "od",
            "ma", "se", "che", "chi", "cui", "non", "ne", "per", "tra", "fra", "su", "sul", "sullo", "sulla",
            "sui", "sugli", "sulle", "in", "nel", "nello", "nella", "nei", "negli", "nelle", "il", "lo", "la",
            "i", "gli", "le", "un", "uno", "una", "sono", "era", "erano", "fu", "furono", "ha", "hanno",
            "aveva", "avevano", "essere", "stato", "stata", "stati", "state", "come", "dove", "quando", "quale",
            "quali", "quanti", "quante", "quanto", "quanta", "cosa", "perche", "piu", "meno", "molto", "dopo",
            "prima", "durante", "contro", "senza", "sopra", "sotto", "anche", "ancora", "gia", "mai", "sempre",
            "ogni", "tutto", "tutti", "tutta", "tutte", "questo", "questa", "questi", "queste", "quello", "quella",
            "quelli", "quelle", "suo", "sua", "suoi", "sue", "loro", "si", "ci", "vi", "ti", "mi", "me", "te",
            "lui", "lei", "noi", "voi", "dei", "degli", "qual", "quale", "quali"));

    record Q(String id, String question, String answer, String category, String group, boolean nonCollegare) {
    }

    private static String normalize(String value) {
        return value == null ? "" : java.text.Normalizer.normalize(value.toLowerCase(Locale.ROOT), java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "").replaceAll("[^a-z0-9]+", " ").trim();
    }

    private static List<String> tokens(String value) {
        List<String> result = new ArrayList<>();
        for (String token : normalize(value).split(" ")) {
            if (token.length() >= 2 && !STOPWORDS.contains(token)) result.add(token);
        }
        return result;
    }

    private static Set<String> trigrams(String value) {
        String compact = normalize(value).replace(" ", "");
        Set<String> result = new HashSet<>();
        for (int i = 0; i + 2 < compact.length(); i++) result.add(compact.substring(i, i + 3));
        return result;
    }

    private static double jaccard(Set<String> first, Set<String> second) {
        if (first.isEmpty() && second.isEmpty()) return 1;
        if (first.isEmpty() || second.isEmpty()) return 0;
        int common = 0;
        for (String value : first) if (second.contains(value)) common++;
        return (double) common / (first.size() + second.size() - common);
    }

    private static boolean linked(Q a, Q b) {
        if (a.group() != null && !a.group().isBlank() && normalize(a.group()).equals(normalize(b.group()))) return true;
        String answerA = normalize(a.answer());
        String answerB = normalize(b.answer());
        boolean genericA = Set.of("vero", "falso").contains(answerA);
        boolean genericB = Set.of("vero", "falso").contains(answerB);
        if (!answerA.isBlank() && !genericA && answerA.equals(answerB)) return true;
        if (a.nonCollegare() || b.nonCollegare()) return false;

        List<String> tokensA = tokens(a.question());
        List<String> tokensB = tokens(b.question());
        if (containsPhrase(tokensB, tokens(a.answer())) || containsPhrase(tokensA, tokens(b.answer()))) return true;

        Set<String> entitiesA = entities(a.question(), a.answer());
        Set<String> entitiesB = entities(b.question(), b.answer());
        List<String> common = new ArrayList<>();
        for (String entity : entitiesA) if (entitiesB.contains(entity)) common.add(entity);
        if (common.size() >= 2 && common.stream().anyMatch(e -> e.matches(".*[a-z].*"))) return true;
        if (jaccard(new HashSet<>(tokensA), new HashSet<>(tokensB)) >= 0.60) return true;
        return jaccard(trigrams(a.question()), trigrams(b.question())) >= 0.90;
    }

    private static boolean containsPhrase(List<String> haystack, List<String> needle) {
        if (needle.isEmpty() || needle.stream().allMatch(STOPWORDS::contains)) return false;
        for (int i = 0; i + needle.size() <= haystack.size(); i++) {
            boolean same = true;
            for (int j = 0; j < needle.size(); j++) {
                if (!haystack.get(i + j).equals(needle.get(j))) { same = false; break; }
            }
            if (same) return true;
        }
        return false;
    }

    private static Set<String> entities(String question, String answer) {
        Set<String> result = new HashSet<>();
        for (String token : tokens(answer)) {
            if (!Set.of("vero", "falso").contains(token) && !token.matches("\\d+")) result.add(token);
        }
        java.util.regex.Matcher matcher = java.util.regex.Pattern
                .compile("[A-ZÀ-Ý][a-zA-ZÀ-Ý'’-]+").matcher(question == null ? "" : question);
        while (matcher.find()) {
            if (matcher.start() == 0) continue;
            String entity = normalize(matcher.group());
            if (entity.length() >= 2 && !STOPWORDS.contains(entity)) result.add(entity);
        }
        matcher = java.util.regex.Pattern.compile("\\d+").matcher(question == null ? "" : question);
        while (matcher.find()) {
            if (matcher.group().length() >= 3) result.add(matcher.group());
        }
        return result;
    }

    private static QuestionBankService service(Resource questions) {
        return service(questions, new Random(20261220L), null);
    }

    private static QuestionBankService service(Resource questions, Random random, List<String> log) {
        TMDBImageService tmdb = mock(TMDBImageService.class);
        AppleMusicCuratorService music = mock(AppleMusicCuratorService.class);
        CelebrityImageService celebrity = mock(CelebrityImageService.class);
        AzzardoMediaService azzardoMedia = mock(AzzardoMediaService.class);
        when(azzardoMedia.forQuestion(anyString(), anyString())).thenReturn(null);
        return new QuestionBankService(tmdb, music, celebrity, azzardoMedia, null, null,
                questions,
                new ClassPathResource("questions/azzardo-it.json"),
                new ClassPathResource("questions/bomba-it.json"),
                random);
    }

    private static List<Q> questionsInPayload(String payload, String idPrefix, String categoryFallback) {
        JSONObject json = new JSONObject(payload);
        List<Q> questions = new ArrayList<>();
        JSONArray array = json.optJSONArray("questions");
        if (array == null) return questions;
        for (int i = 0; i < array.length(); i++) {
            JSONObject item = array.optJSONObject(i);
            if (item == null) continue;
            String answer = item.has("correctAnswer") ? item.optString("correctAnswer", "")
                    : String.valueOf(item.opt("value"));
            questions.add(new Q(idPrefix + "-" + i, item.optString("question", ""), answer,
                    item.optString("category", categoryFallback), item.optString("gruppo", null), false));
        }
        return questions;
    }

    private static void assertNoLinkedPairs(List<Q> questions, String context) {
        for (int i = 0; i < questions.size(); i++) {
            for (int j = i + 1; j < questions.size(); j++) {
                Q first = questions.get(i);
                Q second = questions.get(j);
                assertThat(linked(first, second))
                        .as("%s: collegate [%s] %s (%s) e [%s] %s (%s)",
                                context, first.id(), first.question(), first.answer(),
                                second.id(), second.question(), second.answer())
                        .isFalse();
            }
        }
    }

    @Test
    void unitariSulConfronto() {
        Q napoleone = new Q("a", "Quale condottiero francese fu sconfitto nella battaglia di Waterloo?",
                "Napoleone", "Storia", null, false);
        Q waterloo = new Q("b", "Quale battaglia del 1815 segnò la sconfitta definitiva di Napoleone?",
                "Waterloo", "Storia", null, false);
        Q altroPeriodo = new Q("c", "Chi guidò la spedizione dei Mille?",
                "Garibaldi", "Storia", null, false);
        Q stessoPeriodo = new Q("d", "In che anno l'Italia entrò nella Prima guerra mondiale?",
                "1915", "Storia", null, false);
        assertThat(linked(napoleone, waterloo)).as("Napoleone e Waterloo").isTrue();
        assertThat(linked(altroPeriodo, stessoPeriodo)).as("due domande diverse dello stesso periodo").isFalse();
        assertThat(linked(new Q("e", "Chi fu il primo imperatore romano?", "Augusto", "Storia", null, false),
                new Q("f", "Chi fu il primo imperatore di Roma?", "Augusto", "Storia", null, false)))
                .as("stessa categoria e stessa risposta").isTrue();
        assertThat(linked(new Q("g", "Qual è la capitale della Francia?", "Parigi", "Geografia", null, false),
                new Q("h", "Quale monumento simbolo di Parigi è una torre di ferro?", "La Torre Eiffel",
                        "Geografia", null, false))).as("risposta nel testo").isTrue();
    }

    @Test
    void nessunaCoppiaCollegataNelloStessoRoundPerOgniCategoria() {
        QuestionBankService bank = service(new ClassPathResource("questions/questions-it.json"));
        Set<String> categories = new java.util.TreeSet<>();
        for (QuestionBankService.BankQuestion question : bank.bankQuestions()) {
            if ("QUIZ".equals(question.type())) categories.add(question.category());
        }
        assertThat(categories).isNotEmpty();
        for (String category : categories) {
            for (int draw = 0; draw < 1000; draw++) {
                long gameId = 500_000L + draw;
                String payload = bank.generateQuestionJson(gameId, category, "QUIZ", "medio", key -> true);
                List<Q> questions = questionsInPayload(payload, "quiz-" + draw, category);
                assertThat(questions).as("round completo in %s all'estrazione %d", category, draw).hasSize(4);
                assertNoLinkedPairs(questions, category + " round " + draw);
            }
        }
    }

    @Test
    void nessunaCoppiaCollegataNellaStessaSerata() {
        QuestionBankService bank = service(new ClassPathResource("questions/questions-it.json"));
        List<Q> played = new ArrayList<>();
        for (int round = 0; round < 12; round++) {
            String payload = bank.generateQuestionJson(777_001L, "Storia", "QUIZ", "medio", key -> true);
            List<Q> questions = questionsInPayload(payload, "serata-" + round, "Storia");
            assertThat(questions).as("round completo").hasSize(4);
            assertNoLinkedPairs(played, "storico prima del round " + round);
            for (Q question : questions) {
                for (Q previous : played) {
                    assertThat(linked(question, previous))
                            .as("serata: [%s] %s (%s) collegata a [%s] %s (%s)",
                                    question.id(), question.question(), question.answer(),
                                    previous.id(), previous.question(), previous.answer())
                            .isFalse();
                }
                played.add(question);
            }
        }
    }

    @Test
    void poolInsufficienteRipiegaSenzaBlocchiENessunCollegamento() {
        String json = """
                { "questions": [
                  {"id":"s1","category":"Storia","type":"QUIZ","difficulty":"facile","question":"Quale condottiero francese fu sconfitto nella battaglia di Waterloo?","correctAnswer":"Napoleone","options":["Napoleone","Giulio Cesare","Carlo Magno","Alessandro Magno"]},
                  {"id":"s2","category":"Storia","type":"QUIZ","difficulty":"medio","question":"Quale battaglia del 1815 segnò la sconfitta definitiva di Napoleone?","correctAnswer":"Waterloo","options":["Waterloo","Lepanto","Austerlitz","Trafalgar"]},
                  {"id":"g1","category":"Geografia e Viaggi","type":"QUIZ","difficulty":"medio","question":"Qual è la capitale della Francia?","correctAnswer":"Parigi","options":["Parigi","Lione","Marsiglia","Nizza"]}
                ] }
                """;
        Resource resource = new ByteArrayResource(json.getBytes(StandardCharsets.UTF_8));
        QuestionBankService bank = service(resource);
        String payload = bank.generateQuestionJson(991_001L, "Storia", "QUIZ", "medio", key -> true);
        List<Q> questions = questionsInPayload(payload, "fallback", "Storia");
        assertThat(questions).as("mai round incompleto").hasSize(4);
        assertNoLinkedPairs(questions, "fallback categoria affine");
        JSONObject parsed = new JSONObject(payload);
        assertThat(parsed.optString("poolWarning", "")).as("avviso pool in regia").isNotBlank();
        String ultima = bank.generateQuestionJson(991_002L, "Storia", "ULTIMA_SPIAGGIA", "medio", key -> true);
        JSONObject ultimaJson = new JSONObject(ultima);
        assertThat(ultimaJson.optJSONArray("questions")).as("Ultima spiaggia completa").hasSize(5);
        assertThat(ultimaJson.optString("poolWarning", "")).isNotBlank();
    }

    @Test
    void stessoSemeEGameIdDannoLoStessoRisultato() {
        QuestionBankService first = service(new ClassPathResource("questions/questions-it.json"), new Random(424242L), null);
        QuestionBankService second = service(new ClassPathResource("questions/questions-it.json"), new Random(424242L), null);
        for (int round = 0; round < 6; round++) {
            String a = first.generateQuestionJson(123_456L, "Storia", "QUIZ", "medio", key -> true);
            String b = second.generateQuestionJson(123_456L, "Storia", "QUIZ", "medio", key -> true);
            assertThat(a).as("determinismo round %d", round).isEqualTo(b);
        }
    }

    @Test
    void azzardoTimelineTennisUltimaSpiaggiaUsanoLoStessoFiltro() {
        QuestionBankService bank = service(new ClassPathResource("questions/questions-it.json"));
        String azzardo = bank.generateQuestionJson(300_001L, null, "AZZARDO", "facile", key -> true);
        List<Q> azzardoQuestions = questionsInPayload(azzardo, "az", "AZZARDO");
        assertThat(azzardoQuestions).hasSize(8);
        assertNoLinkedPairs(azzardoQuestions, "azzardo");

        String ultima = bank.generateQuestionJson(300_002L, null, "ULTIMA_SPIAGGIA", "medio", key -> true);
        List<Q> ultimaQuestions = questionsInPayload(ultima, "us", "ULTIMA_SPIAGGIA");
        assertThat(ultimaQuestions).hasSize(5);
        assertNoLinkedPairs(ultimaQuestions, "ultima spiaggia");

        List<Q> tennisRows = new ArrayList<>();
        for (var row : bank.quizBatch("MIXED", 60, question -> true)) {
            tennisRows.add(new Q("tb-" + tennisRows.size(), String.valueOf(row.get("question")),
                    String.valueOf(row.get("correctAnswer")), null, null, false));
        }
        assertThat(tennisRows).hasSize(60);
        assertNoLinkedPairs(tennisRows, "tennis");

        List<Q> cavalloRows = new ArrayList<>();
        for (var row : bank.cavalloQuestions("Storia", 30, question -> true)) {
            cavalloRows.add(new Q("cv-" + cavalloRows.size(), String.valueOf(row.get("question")),
                    String.valueOf(row.get("correctAnswer")), String.valueOf(row.get("category")), null, false));
        }
        assertThat(cavalloRows).isNotEmpty();
        assertNoLinkedPairs(cavalloRows, "cavallo");

        List<QuestionBankService.ArenaQuestion> arena = bank.generateArenaBatch("Storia", 20, candidate -> true);
        List<Q> arenaRows = new ArrayList<>();
        for (var row : arena) {
            arenaRows.add(new Q(row.key(), row.question(), row.correctAnswer(), row.category(), null, false));
        }
        assertThat(arenaRows).hasSize(20);
        assertNoLinkedPairs(arenaRows, "arena");
    }
}
