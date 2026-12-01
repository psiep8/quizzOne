package com.pub_game_be.service;

import com.pub_game_be.reliability.StateBlobService;
import com.pub_game_be.service.QuestionBankService.BombaTopic;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

import java.util.List;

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

    private String difficultyOf(String prompt) {
        return bank.bombaTopics().stream()
                .filter(topic -> topic.prompt().equals(prompt))
                .map(BombaTopic::difficulty)
                .findFirst()
                .orElseThrow(() -> new AssertionError("Argomento Bomba assente: " + prompt));
    }
}
