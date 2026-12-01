package com.pub_game_be.service;

import com.pub_game_be.service.QuestionBankService.BombaTopic;
import com.pub_game_be.service.QuestionBankService.ScossaBoard;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * F-23: il tabellone Bomba non è più un elenco di affermazioni ma un argomento
 * «quali di questi…?» con elementi giusti e bombe plausibili già separati.
 */
@SpringBootTest
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:scossa-board;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
class ScossaBoardTest {

    @Autowired
    private QuestionBankService bank;

    @Test
    void almenoSessantaArgomentiConVenticinqueSalviEDieciBombe() {
        List<BombaTopic> topics = bank.bombaTopics();

        assertThat(topics).as("argomenti F-23").hasSizeGreaterThanOrEqualTo(60);
        Set<String> ids = new HashSet<>();
        for (BombaTopic topic : topics) {
            assertThat(ids.add(topic.id())).as("id ripetuto: %s", topic.id()).isTrue();
            assertThat(topic.prompt()).as("%s: domanda", topic.id()).endsWith("?");
            assertThat(topic.safe()).as("%s: salvi", topic.id()).hasSizeGreaterThanOrEqualTo(25);
            assertThat(topic.intruders()).as("%s: bombe", topic.id()).hasSizeGreaterThanOrEqualTo(10);
            assertThat(topic.sources()).as("%s: fonti", topic.id()).isNotEmpty()
                    .allSatisfy(source -> assertThat(source).startsWith("https://"));
            assertThat(topic.difficulty()).as("%s: fascia", topic.id())
                    .isIn("facile", "media", "difficile");
            assertThat(new HashSet<>(topic.safe())).as("%s: salvi duplicati", topic.id())
                    .hasSameSizeAs(topic.safe());
            assertThat(new HashSet<>(topic.intruders())).as("%s: bombe duplicate", topic.id())
                    .hasSameSizeAs(topic.intruders());
            assertThat(topic.safe()).as("%s: salvo e bomba insieme", topic.id())
                    .doesNotContainAnyElementsOf(topic.intruders());
        }
    }

    @Test
    void ogniAttoHaUnTabelloneGiocabileDaDueADieciSquadre() {
        for (int players = 2; players <= 10; players++) {
            int cells = BombaService.cellsFor(players);
            int bombs = BombaService.bombsFor(players);
            for (int act = 1; act <= 5; act++) {
                for (int run = 0; run < 3; run++) {
                    ScossaBoard board = bank.scossaBoard(cells, bombs, act);

                    assertThat(board.prompt()).as("atto %d, %d squadre", act, players).endsWith("?");
                    assertThat(board.safe()).as("celle salva-vita atto %d, %d squadre", act, players)
                            .hasSize(cells - bombs);
                    assertThat(board.intruders()).as("bombe atto %d, %d squadre", act, players)
                            .hasSize(bombs);
                    assertThat(board.difficulty()).as("fascia atto %d, %d squadre", act, players)
                            .isIn("facile", "media", "difficile");

                    List<String> all = new ArrayList<>(board.safe());
                    all.addAll(board.intruders());
                    assertThat(new HashSet<>(all)).as("celle ripetute").hasSameSizeAs(all);
                }
            }
        }
    }

    @Test
    void laFasciaCresceConLAtto() {
        bank.resetBombaTopics();

        assertThat(bank.scossaBoard(12, 4, 1).difficulty()).as("atto 1").isEqualTo("facile");
        assertThat(bank.scossaBoard(12, 4, 2).difficulty()).as("atto 2").isEqualTo("facile");
        assertThat(bank.scossaBoard(12, 4, 3).difficulty()).as("atto 3").isEqualTo("media");
        ScossaBoard primoRound = bank.scossaBoard(12, 4, 4);
        ScossaBoard secondoRound = bank.scossaBoard(12, 4, 5);

        assertThat(primoRound.difficulty()).as("round Bomba dell'atto 4").isEqualTo("media");
        assertThat(secondoRound.difficulty()).as("round Bomba dell'atto 5").isEqualTo("difficile");
    }

    @Test
    void ogniFasciaHaAbbastanzaArgomentiPerUnRound() {
        Map<String, Integer> counts = new HashMap<>();
        for (BombaTopic topic : bank.bombaTopics()) {
            counts.merge(topic.difficulty(), 1, Integer::sum);
        }

        assertThat(counts).as("tre fasce").containsKeys("facile", "media", "difficile");
        assertThat(counts.getOrDefault("facile", 0)).as("argomenti facili").isGreaterThanOrEqualTo(10);
        assertThat(counts.getOrDefault("media", 0)).as("argomenti medi").isGreaterThanOrEqualTo(10);
        assertThat(counts.getOrDefault("difficile", 0)).as("argomenti difficili").isGreaterThanOrEqualTo(10);
    }

    @Test
    void iDistrattoriDifficiliNonSonoAmbigui() {
        assertThat(intruders("bomba-geo-capitali-af"))
                .doesNotContain("Città del Capo", "Lagos", "Dar es Salaam", "Marrakech", "Alessandria")
                .contains("Oran", "Kano", "Bulawayo", "Suez", "Port Elizabeth");
        assertThat(intruders("bomba-geo-capitali-asia"))
                .doesNotContain("Karachi")
                .contains("Fukuoka");
        // Colombo non è la capitale ufficiale (Sri Jayawardenepura Kotte) e
        // Singapore è una città-Stato senza una capitale distinta.
        assertThat(safe("bomba-geo-capitali-asia"))
                .doesNotContain("Colombo", "Singapore")
                .contains("Kabul", "Phnom Penh");
        assertThat(intruders("bomba-geo-capitali-america"))
                .doesNotContain("Rio de Janeiro", "Salvador", "New York")
                .contains("Monterrey", "Cali", "Chicago");
        // Mosca, Kiev, Minsk, Tbilisi, Erevan e Baku sono capitali (e il
        // Caucaso è conteso tra Europa e Asia); Istanbul e San Pietroburgo
        // sono capitali storiche. Nessuna può stare tra le bombe.
        assertThat(intruders("bomba-geo-capitali-eu"))
                .doesNotContain("Istanbul", "Mosca", "Kiev", "Minsk", "Tbilisi", "Erevan", "Baku",
                        "San Pietroburgo")
                .contains("Barcellona", "Marsiglia", "Lione", "Amburgo", "Monaco di Baviera", "Zurigo",
                        "Ginevra", "Rotterdam");
        assertThat(intruders("bomba-cul-oscar"))
                .doesNotContain("Il signore degli anelli")
                .contains("Taxi Driver");
    }

    @Test
    void gliArgomentiNonTornanoNellaStessaSerata() {
        bank.resetBombaTopics();
        Set<String> prompts = new HashSet<>();
        Set<String> tiers = new HashSet<>();
        // Più di un giro completo della scorta: ogni prompt deve uscire una
        // volta prima di poter ricominciare; quando la fascia facile finisce,
        // si passa alle altre senza saltare la difficoltà del round.
        for (int index = 0; index < 60; index++) {
            ScossaBoard board = bank.scossaBoard(25, 4, 1);
            tiers.add(board.difficulty());
            assertThat(prompts.add(board.prompt()))
                    .as("argomento ripetuto prima del giro completo: %s", board.prompt())
                    .isTrue();
        }
        assertThat(tiers).containsExactlyInAnyOrder("facile", "media", "difficile");

        // 61° argomento: la scorta è finita, il giro riparte e la ripetizione
        // è ammessa; il tabellone deve restare completo.
        ScossaBoard sixtyFirst = bank.scossaBoard(25, 4, 1);
        assertThat(sixtyFirst.prompt()).isNotBlank();
        assertThat(sixtyFirst.safe()).hasSize(21);
        assertThat(sixtyFirst.intruders()).hasSize(4);
        assertThat(prompts).contains(sixtyFirst.prompt());
        assertThat(sixtyFirst.difficulty()).isIn("facile", "media", "difficile");
    }

    private List<String> intruders(String id) {
        return bank.bombaTopics().stream()
                .filter(topic -> topic.id().equals(id))
                .findFirst()
                .orElseThrow(() -> new AssertionError("Argomento assente: " + id))
                .intruders();
    }

    private List<String> safe(String id) {
        return bank.bombaTopics().stream()
                .filter(topic -> topic.id().equals(id))
                .findFirst()
                .orElseThrow(() -> new AssertionError("Argomento assente: " + id))
                .safe();
    }
}
