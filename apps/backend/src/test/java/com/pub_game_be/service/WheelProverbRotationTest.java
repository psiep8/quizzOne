package com.pub_game_be.service;

import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

/**
 * Ruota: il mazzo gira senza rimpiazzo (N-34).
 *
 * <p>Nella serata la deduplica per partita bastava già; qui si controlla la
 * rotazione vera — nessuna frase due volte prima che il mazzo finisca — e che
 * le frasi delle serate precedenti restino in fondo al mazzo nuovo.</p>
 */
class WheelProverbRotationTest {

    private QuestionBankService bank() {
        return new QuestionBankService(
                mock(TMDBImageService.class),
                mock(AppleMusicCuratorService.class),
                mock(CelebrityImageService.class),
                mock(AzzardoMediaService.class),
                mock(LocalMediaBankService.class),
                mock(MusicRoundService.class));
    }

    private String draw(QuestionBankService bank) {
        return bank.generateQuestionJson(null, "WHEEL_OF_FORTUNE", "facile", key -> true);
    }

    @Test
    void unGiroDiMazzoNonRipeteNessunProverbio() {
        QuestionBankService bank = bank();
        Set<String> used = new HashSet<>();

        List<String> drawn = new ArrayList<>();
        int rounds = bank.proverbBankSize();
        for (int round = 1; round <= rounds; round++) {
            String proverb = draw(bank);
            assertThat(proverb).as("round %s", round).isNotBlank();
            assertThat(used.add(proverb)).as("round %s ha ripetuto %s", round, proverb).isTrue();
            drawn.add(proverb);
        }
        assertThat(drawn).hasSize(rounds);
    }

    @Test
    void dopoIlGiroLeFrasiRecentiTornanoSoloInFondo() {
        QuestionBankService bank = bank();

        int rounds = bank.proverbBankSize();
        List<String> first = new ArrayList<>();
        for (int round = 0; round < rounds; round++) {
            first.add(draw(bank));
        }
        // Le ultime frasi della serata sono lo storico: la successiva non le riapre.
        List<String> recent = first.subList(first.size() - 12, first.size());

        assertThat(draw(bank)).isNotIn(recent);
    }

    @Test
    void laSecondaMancheNonRipeteLaPrima() {
        QuestionBankService bank = bank();
        String first = "Chi dorme non piglia pesci";

        String second = bank.nextProverb(first, key -> true);

        assertThat(second).isNotBlank().isNotEqualToIgnoringCase(first);
    }

    @Test
    void conTuttoIlMazzoEsclusoLaRuotaRiparteDaCapo() {
        QuestionBankService bank = bank();

        String payload = bank.generateQuestionJson(null, "WHEEL_OF_FORTUNE", "facile", key -> false);

        assertThat(payload).isNotBlank().doesNotContain("{");
    }
}
