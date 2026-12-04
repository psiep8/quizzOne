package com.pub_game_be.service;

import org.junit.jupiter.api.Test;

import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

/**
 * N-36 — il Cavallo di Battaglia sono otto manche per categoria.
 *
 * <p>La regola era scritta solo nel registro. Qui si dimostra sulla banca vera:
 * per ogni categoria che la squadra può votare, una richiesta di otto domande
 * restituisce otto domande, tutte di quella categoria, tutte difficili, tutte
 * con la risposta esatta fra le opzioni e senza ripetizioni. Il Cavallo non
 * pesca fuori categoria quando la categoria ne ha abbastanza.</p>
 */
class CavalloQuestionsTest {

    private QuestionBankService bank() {
        return new QuestionBankService(
                mock(TMDBImageService.class),
                mock(AppleMusicCuratorService.class),
                mock(CelebrityImageService.class),
                mock(AzzardoMediaService.class),
                mock(LocalMediaBankService.class),
                mock(MusicRoundService.class));
    }

    /** Le categorie della banca, senza duplicati e nell'ordine del file. */
    private Set<String> categories(QuestionBankService bank) {
        Set<String> names = new LinkedHashSet<>();
        for (QuestionBankService.BankQuestion question : bank.bankQuestions()) {
            names.add(question.category());
        }
        return names;
    }

    @Test
    void ogniCategoriaReggeOttoMancheDifficiliDellaPropriaCategoria() {
        QuestionBankService bank = bank();
        Set<String> categories = categories(bank);
        assertThat(categories).hasSizeGreaterThanOrEqualTo(10);

        for (String category : categories) {
            List<Map<String, Object>> rows = bank.cavalloQuestions(category, 8);

            assertThat(rows).as("categoria %s", category).hasSize(8);
            Set<String> questions = new HashSet<>();
            for (Map<String, Object> row : rows) {
                assertThat(row.get("category")).as("categoria di %s", row.get("question"))
                        .isEqualTo(category);
                assertThat(String.valueOf(row.get("difficulty")).toLowerCase())
                        .as("difficoltà di %s", row.get("question"))
                        .isIn("difficile", "hard");
                @SuppressWarnings("unchecked")
                List<String> options = (List<String>) row.get("options");
                assertThat(options).as("opzioni di %s", row.get("question"))
                        .contains(String.valueOf(row.get("correctAnswer")));
                int correctIndex = ((Number) row.get("correctIndex")).intValue();
                assertThat(options.get(correctIndex)).isEqualTo(row.get("correctAnswer"));
                assertThat(questions.add(String.valueOf(row.get("question"))))
                        .as("domanda ripetuta: %s", row.get("question")).isTrue();
            }
        }
    }

    @Test
    void unaRichiestaPiuGrandeDellaCategoriaRestaNelTettoENonRipete() {
        QuestionBankService bank = bank();
        String category = categories(bank).iterator().next();
        List<Map<String, Object>> rows = bank.cavalloQuestions(category, 60);

        // Oltre le difficili della categoria il Cavallo completa da fuori, ma
        // non supera il tetto e non ripete mai una domanda nello stesso blocco.
        assertThat(rows).isNotEmpty();
        assertThat(rows.size()).isLessThanOrEqualTo(60);
        Set<String> questions = new HashSet<>();
        for (Map<String, Object> row : rows) {
            assertThat(questions.add(String.valueOf(row.get("question"))))
                    .as("domanda ripetuta: %s", row.get("question")).isTrue();
            @SuppressWarnings("unchecked")
            List<String> options = (List<String>) row.get("options");
            assertThat(options).contains(String.valueOf(row.get("correctAnswer")));
        }
    }

    @Test
    void ilFiltroDelleDomandeGiaUsateValeAnchePerIlCavallo() {
        QuestionBankService bank = bank();
        String category = categories(bank).iterator().next();
        List<Map<String, Object>> all = bank.cavalloQuestions(category, 8);
        Set<String> blocked = new HashSet<>();
        for (Map<String, Object> row : all) blocked.add(String.valueOf(row.get("question")));

        List<Map<String, Object>> rows = bank.cavalloQuestions(category, 8,
                question -> !blocked.contains(question.question()));

        // Le otto già usate non tornano: la riserva copre ancora il turno.
        assertThat(rows).hasSize(8);
        for (Map<String, Object> row : rows) {
            assertThat(blocked).doesNotContain(String.valueOf(row.get("question")));
        }
    }
}
