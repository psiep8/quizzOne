package com.quizzone.service;

import com.quizzone.controller.BombaController;
import com.quizzone.reliability.StateBlobService;
import com.quizzone.service.QuestionBankService.BombaTopic;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

/**
 * N-29: le due Bombe della scaletta (atto 4 e atto 5) devono usare la fascia
 * giusta e non riproporre lo stesso argomento. Con due squadre il tabellone ha
 * cinque caselle e una bomba, come in sala.
 */
@SpringBootTest
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:bomba-due-round;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
class BombaTwoRoundsTest {

    @Autowired
    private QuestionBankService bank;

    @Autowired
    private BombaController controller;

    @Test
    void iDueRoundDellaSerataCresconoSenzaRipetersi() {
        bank.resetBombaTopics();
        BombaService bomba = new BombaService(bank, mock(StateBlobService.class), 20, 0);
        long gameId = 950_001L;

        JSONObject primo = bomba.start(gameId, List.of("Anna", "Bruno"), 4);
        JSONObject secondo = bomba.start(gameId, List.of("Anna", "Bruno"), 5);

        assertThat(difficultyOf(primo.getString("prompt"))).as("Bomba dell'atto 4").isEqualTo("media");
        assertThat(difficultyOf(secondo.getString("prompt"))).as("Bomba dell'atto 5").isEqualTo("difficile");
        assertThat(secondo.getString("prompt")).as("argomento diverso fra i due round")
                .isNotEqualTo(primo.getString("prompt"));
        assertThat(primo.getJSONArray("cells").length()).as("tabellone con due squadre").isEqualTo(5);
        assertThat(secondo.getJSONArray("cells").length()).as("tabellone con due squadre").isEqualTo(5);

        bomba.reset(gameId);
    }

    @Test
    void unoStartVecchioNonSostituisceIlRoundNuovo() {
        bank.resetBombaTopics();
        BombaService bomba = new BombaService(bank, mock(StateBlobService.class), 20, 0);
        long gameId = 950_002L;

        JSONObject nuovo = bomba.start(gameId, List.of("Anna", "Bruno"), 4, 12);
        JSONObject inRitardo = bomba.start(gameId, List.of("Anna", "Bruno"), 3, 11);

        // Il preload vecchio non ha aperto un altro tabellone.
        assertThat(inRitardo.getString("prompt")).isEqualTo(nuovo.getString("prompt"));
        assertThat(inRitardo.getInt("roundIndex")).isEqualTo(12);

        bomba.reset(gameId);
    }

    @Test
    void ilControllerPassaIlRoundIndexAlloStart() {
        long gameId = 950_003L;
        var nuovo = controller.start(gameId, Map.of(
                "players", List.of("Anna", "Bruno"), "act", 4, "roundIndex", 12));
        var inRitardo = controller.start(gameId, Map.of(
                "players", List.of("Anna", "Bruno"), "act", 3, "roundIndex", 11));

        assertThat(nuovo.getStatusCode().value()).isEqualTo(200);
        assertThat(inRitardo.getStatusCode().value()).isEqualTo(200);
        JSONObject stato = new JSONObject(inRitardo.getBody());
        JSONObject atteso = new JSONObject(nuovo.getBody());
        assertThat(stato.getInt("roundIndex")).isEqualTo(12);
        assertThat(stato.getString("prompt")).isEqualTo(atteso.getString("prompt"));
        controller.reset(gameId);
    }

    private String difficultyOf(String prompt) {
        return bank.bombaTopics().stream()
                .filter(topic -> topic.prompt().equals(prompt))
                .map(BombaTopic::difficulty)
                .findFirst()
                .orElseThrow(() -> new AssertionError("Argomento Bomba assente: " + prompt));
    }
}
