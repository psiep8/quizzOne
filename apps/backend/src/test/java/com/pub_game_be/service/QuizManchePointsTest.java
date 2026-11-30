package com.pub_game_be.service;

import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Valore delle quattro manche del Quiz: i cinque mix di difficoltà che la banca
 * gioca davvero e la somma del round, che deve restare 1000.
 */
class QuizManchePointsTest {

    /** I cinque mix di `QuestionBankService.QUIZ_PATTERNS`, nell'ordine delle manche. */
    private static final List<String> FACILE_FACILE_FACILE_MEDIO =
            List.of("facile", "facile", "facile", "medio");
    private static final List<String> FACILE_FACILE_MEDIO_MEDIO =
            List.of("facile", "facile", "medio", "medio");
    private static final List<String> FACILE_MEDIO_MEDIO_DIFFICILE =
            List.of("facile", "medio", "medio", "difficile");
    private static final List<String> FACILE_FACILE_MEDIO_DIFFICILE =
            List.of("facile", "facile", "medio", "difficile");
    private static final List<String> FACILE_MEDIO_DIFFICILE_DIFFICILE =
            List.of("facile", "medio", "difficile", "difficile");

    @Test
    void iCinqueMixValgonoLeQuoteConcordate() {
        // Tre facili e una media: 200 a testa alle facili, 400 alla media.
        assertThat(QuizService.manchePoints(FACILE_FACILE_FACILE_MEDIO))
                .containsExactly(200, 200, 200, 400);
        // Due facili e due medie.
        assertThat(QuizService.manchePoints(FACILE_FACILE_MEDIO_MEDIO))
                .containsExactly(167, 167, 333, 333);
        // Una facile, due medie e una difficile.
        assertThat(QuizService.manchePoints(FACILE_MEDIO_MEDIO_DIFFICILE))
                .containsExactly(125, 250, 250, 375);
        // Due facili, una media e una difficile.
        assertThat(QuizService.manchePoints(FACILE_FACILE_MEDIO_DIFFICILE))
                .containsExactly(143, 143, 286, 428);
        // Una facile, una media e due difficili.
        assertThat(QuizService.manchePoints(FACILE_MEDIO_DIFFICILE_DIFFICILE))
                .containsExactly(111, 222, 333, 334);
    }

    @Test
    void laSommaDelRoundRestaMille() {
        for (List<String> mix : List.of(
                FACILE_FACILE_FACILE_MEDIO,
                FACILE_FACILE_MEDIO_MEDIO,
                FACILE_MEDIO_MEDIO_DIFFICILE,
                FACILE_FACILE_MEDIO_DIFFICILE,
                FACILE_MEDIO_DIFFICILE_DIFFICILE)) {
            int[] points = QuizService.manchePoints(mix);
            assertThat(Arrays.stream(points).sum())
                    .as("mix %s", mix)
                    .isEqualTo(1000);
            assertThat(Arrays.stream(points).map(value -> -value).sum())
                    .as("minimo del mix %s", mix)
                    .isEqualTo(-1000);
        }
    }
}
