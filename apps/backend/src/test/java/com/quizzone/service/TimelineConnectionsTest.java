package com.quizzone.service;

import com.quizzone.reliability.QuestionUsageService;
import com.quizzone.reliability.StateBlobService;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;

import java.util.HashSet;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.nullable;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** NF-07: la Timeline applica lo stesso filtro di collegamento delle altre banche. */
class TimelineConnectionsTest {

    private static final String BANK = """
            { "events": [
              {"label":"Caduta del Muro di Berlino","year":1989,"category":"Storia","difficulty":1,"source":"https://example.org/1"},
              {"label":"Costruzione del Muro di Berlino","year":1961,"category":"Politica","difficulty":4,"source":"https://example.org/2"},
              {"label":"Invenzione della stampa a caratteri mobili","year":1450,"category":"Tecnologia","difficulty":3,"source":"https://example.org/3"},
              {"label":"Scoperta dell'America da parte di Colombo","year":1492,"category":"Geografia","difficulty":2,"source":"https://example.org/4"},
              {"label":"Primo volo dei fratelli Wright","year":1903,"category":"Scienza","difficulty":5,"source":"https://example.org/5"},
              {"label":"Nascita di Dante Alighieri","year":1265,"category":"Arte","difficulty":3,"source":"https://example.org/6"},
              {"label":"Fondazione di Roma","year":753,"category":"Cultura","difficulty":2,"source":"https://example.org/7"},
              {"label":"Rivoluzione industriale in Inghilterra","year":1760,"category":"Economia","difficulty":4,"source":"https://example.org/8"}
            ] }
            """;

    @Test
    void nessunaCartaCollegataNelloStessoRound() {
        StateBlobService blobs = mock(StateBlobService.class);
        when(blobs.load(anyLong(), anyString())).thenReturn(Optional.empty());
        QuestionUsageService usage = mock(QuestionUsageService.class);
        Set<String> used = new HashSet<>();
        when(usage.isUsed(anyLong(), anyString())).thenAnswer(invocation ->
                used.contains(invocation.getArgument(0) + "|" + invocation.getArgument(1)));
        when(usage.claim(anyLong(), anyString(), nullable(String.class), nullable(String.class),
                nullable(Integer.class))).thenAnswer(invocation ->
                used.add(invocation.getArgument(0) + "|" + invocation.getArgument(1)));

        PartyGameService service = new PartyGameService(blobs, usage);
        for (int game = 0; game < 50; game++) {
            long gameId = 2_000_000L + game;
            JSONObject payload = new JSONObject(service.startRound(gameId, "TIMELINE", null, 2));
            JSONArray items = payload.getJSONArray("items");
            boolean cade = false;
            boolean costruzione = false;
            for (int i = 0; i < items.length(); i++) {
                String label = items.getJSONObject(i).getString("label");
                if (label.contains("Caduta del Muro di Berlino")) cade = true;
                if (label.contains("Costruzione del Muro di Berlino")) costruzione = true;
            }
            assertThat(cade && costruzione)
                    .as("Timeline: Muro di Berlino 1961 e 1989 nello stesso round (partita %d)", game)
                    .isFalse();
        }
    }
}
