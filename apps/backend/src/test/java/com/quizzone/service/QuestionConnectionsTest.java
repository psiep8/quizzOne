package com.quizzone.service;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** NF-07: regole deterministiche di collegamento e soglie esplicite. */
class QuestionConnectionsTest {

    private static QuestionConnections.Ref ref(String id, String question, String answer) {
        return new QuestionConnections.Ref(id, question, answer, "Storia");
    }

    @Test
    void napoleoneEwaterlooSonoCollegate() {
        QuestionConnections.Ref napoleone = ref("quiz-storia-04",
                "Quale condottiero francese fu sconfitto nella battaglia di Waterloo?", "Napoleone");
        QuestionConnections.Ref waterloo = ref("quiz-storia-14",
                "Quale battaglia del 1815 segnò la sconfitta definitiva di Napoleone?", "Waterloo");
        assertThat(QuestionConnections.connected(napoleone, waterloo)).isTrue();
        assertThat(QuestionConnections.reason(napoleone, waterloo)).contains("Napoleone");
    }

    @Test
    void dueDomandeDiverseDelloStessoPeriodoNonSonoCollegate() {
        QuestionConnections.Ref garibaldi = ref("a", "Chi guidò la spedizione dei Mille?", "Garibaldi");
        QuestionConnections.Ref guerra = ref("b", "In che anno l'Italia entrò nella Prima guerra mondiale?", "1915");
        QuestionConnections.Ref rivoluzione = ref("c",
                "In che anno è iniziata la Rivoluzione francese?", "1789");
        assertThat(QuestionConnections.connected(garibaldi, guerra)).isFalse();
        assertThat(QuestionConnections.connected(garibaldi, rivoluzione)).isFalse();
    }

    @Test
    void stessaRispostaEdEntityCondiviseSonoCollegate() {
        assertThat(QuestionConnections.reason(
                new QuestionConnections.Ref("a", "Chi fu il primo imperatore romano?", "Augusto", "Storia"),
                new QuestionConnections.Ref("b", "Chi fu il primo imperatore di Roma?", "Augusto", "Geografia")))
                .contains("stessa risposta");
        assertThat(QuestionConnections.reason(
                ref("a", "Quale fiume attraversa Parigi?", "La Senna"),
                ref("b", "Quale museo si trova a Parigi vicino alla Senna?", "Il Louvre")))
                .contains("Senna");

        // Due entità distintive comuni (Muro e Berlino).
        QuestionConnections.Ref muro1989 = ref("a", "In che anno è caduto il Muro di Berlino?", "1989");
        QuestionConnections.Ref muro1975 = ref("b", "Il Muro di Berlino è caduto nel 1975.", "VERO");
        assertThat(QuestionConnections.connected(muro1989, muro1975)).isTrue();
    }

    @Test
    void soglieInCostantiEtestate() {
        assertThat(QuestionConnections.JACCARD_THRESHOLD).isEqualTo(0.60);
        assertThat(QuestionConnections.TRIGRAM_THRESHOLD).isEqualTo(0.90);
        assertThat(QuestionConnections.MIN_SHARED_ENTITIES).isEqualTo(2);

        String question = "Quale è la capitale della Francia?";
        String similar = "Quale è la capitale della Francia?";
        assertThat(QuestionConnections.reason(ref("c", question, "Parigi"), ref("d", similar, "Roma")))
                .contains("Jaccard 1.00");
    }

    @Test
    void gruppoEccesioneNonCollegare() {
        QuestionConnections.Ref first = new QuestionConnections.Ref("a", "Domanda uno", "Risposta uno",
                "Storia", "gruppo-vero", true);
        QuestionConnections.Ref second = new QuestionConnections.Ref("b", "Domanda completamente diversa",
                "Risposta due", "Geografia", "gruppo-vero", false);
        assertThat(QuestionConnections.reason(first, second)).contains("gruppo comune");

        QuestionConnections.Ref simile = new QuestionConnections.Ref("c", "Qual è la capitale della Francia?",
                "Parigi", "Geografia");
        QuestionConnections.Ref simileConEccezione = new QuestionConnections.Ref("d",
                "Qual è la capitale della Francia?", "Roma", "Geografia", null, true);
        assertThat(QuestionConnections.connected(simile, simileConEccezione)).isFalse();
    }

    @Test
    void normalizzazioneEntitaSenzaAccentiPunteggiaturaStopword() {
        assertThat(QuestionConnections.normalize("Perché è così: Città!")).isEqualTo("perche e cosi citta");
        assertThat(QuestionConnections.reason(
                ref("a", "Qual è lo Stato più piccolo del mondo?", "Città del Vaticano"),
                ref("b", "Quale Stato ha la capitale Città del Vaticano?", "Monaco")))
                .contains("Città del Vaticano");
        assertThat(QuestionConnections.connected(
                ref("c", "Qual è la capitale d'Italia?", "Roma"),
                ref("d", "In che anno l'Italia entrò nella Prima guerra mondiale?", "1915")))
                .isFalse();
    }

    @Test
    void ilPickerBloccaAncheNelloStessoRoundESerata() {
        QuestionConnections.Picker picker = new QuestionConnections.Picker(List.of());
        assertThat(picker.add(ref("a", "Quale condottiero francese fu sconfitto nella battaglia di Waterloo?",
                "Napoleone"))).isTrue();
        assertThat(picker.allows(ref("b", "Quale battaglia del 1815 segnò la sconfitta definitiva di Napoleone?",
                "Waterloo"))).isFalse();
        assertThat(picker.selected()).hasSize(1);
        assertThat(picker.allows(ref("c", "Chi guidò la spedizione dei Mille?", "Garibaldi"))).isTrue();
    }
}
