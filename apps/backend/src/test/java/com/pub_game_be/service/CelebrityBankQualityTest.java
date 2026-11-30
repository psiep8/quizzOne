package com.pub_game_be.service;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * N-21 e N-22: la banca Celebrità basta per quattro manche e i suoi indizi
 * sono di tipi diversi, senza anagrafica nei primi due.
 */
@SpringBootTest
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:celebrity-bank-quality;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
class CelebrityBankQualityTest {

    @Autowired
    private LocalMediaBankService localMedia;

    @Test
    void almenoSessantaPersonePerOgnunoDeiQuattroAmbiti() {
        Map<Integer, Long> perAmbito = localMedia.namesWithClues().stream()
                .map(nome -> localMedia.ambito(nome).orElse(0))
                .filter(ambito -> ambito >= 1 && ambito <= 4)
                .collect(java.util.stream.Collectors.groupingBy(
                        ambito -> ambito, java.util.stream.Collectors.counting()));

        assertThat(perAmbito).containsKeys(1, 2, 3, 4);
        for (int ambito = 1; ambito <= 4; ambito++) {
            assertThat(perAmbito.get(ambito))
                    .as("persone disponibili per l'ambito %s", ambito)
                    .isGreaterThanOrEqualTo(60);
        }
    }

    @Test
    void quattroTipiDiversiSenzaAnagraficaneiPrimiDue() {
        for (String nome : localMedia.namesWithClues()) {
            List<LocalMediaBankService.Clue> indizi = localMedia.clues(nome);
            assertThat(indizi).as("indizi di %s", nome).hasSize(4);

            Set<String> tipi = new HashSet<>();
            for (LocalMediaBankService.Clue indizio : indizi) {
                tipi.add(indizio.tipo());
            }
            assertThat(tipi).as("tipi diversi per %s", nome).hasSize(4);

            for (int index = 0; index < 2; index++) {
                String testo = indizi.get(index).testo();
                assertThat(indizi.get(index).tipo())
                        .as("anagrafica fuori dai primi due di %s", nome)
                        .isNotEqualTo("anagrafica");
                assertThat(testo)
                        .as("nessuna nascita nei primi due indizi di %s", nome)
                        .doesNotMatch("(?i)^(nasce|nacque|nato|nata)\\b.*");
            }

            long anagrafiche = indizi.stream().filter(indizio -> "anagrafica".equals(indizio.tipo())).count();
            assertThat(anagrafiche).as("al massimo un'indizio anagrafico di %s", nome).isLessThanOrEqualTo(1);
        }
    }
}