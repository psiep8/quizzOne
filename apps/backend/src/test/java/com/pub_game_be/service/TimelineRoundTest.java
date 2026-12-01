package com.pub_game_be.service;

import com.pub_game_be.reliability.QuestionUsageService;
import com.pub_game_be.reliability.StateBlobService;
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

/** Timeline: 4, 6 o 8 carte secondo l'atto e tabella punti per dimensione. */
class TimelineRoundTest {

    private PartyGameService service() {
        StateBlobService blobs = mock(StateBlobService.class);
        when(blobs.load(anyLong(), anyString())).thenReturn(Optional.empty());
        QuestionUsageService usage = mock(QuestionUsageService.class);
        when(usage.isUsed(anyLong(), anyString())).thenReturn(false);
        return new PartyGameService(blobs, usage);
    }

    /** Usage reale in memoria: `claim` aggiorna le chiavi che `isUsed` vede. */
    private PartyGameService serviceWithUsage() {
        StateBlobService blobs = mock(StateBlobService.class);
        when(blobs.load(anyLong(), anyString())).thenReturn(Optional.empty());
        QuestionUsageService usage = mock(QuestionUsageService.class);
        Set<String> used = new HashSet<>();
        when(usage.isUsed(anyLong(), anyString())).thenAnswer(invocation ->
                used.contains(invocation.getArgument(0) + "|" + invocation.getArgument(1)));
        when(usage.claim(anyLong(), anyString(), nullable(String.class), nullable(String.class),
                nullable(Integer.class))).thenAnswer(invocation ->
                used.add(invocation.getArgument(0) + "|" + invocation.getArgument(1)));
        return new PartyGameService(blobs, usage);
    }

    @Test
    void ogniAttoHaIlSuoNumeroDiCarte() {
        PartyGameService service = service();
        int[][] formats = { { 2, 4 }, { 4, 6 }, { 5, 8 } };
        for (int[] format : formats) {
            int act = format[0];
            int expected = format[1];
            JSONObject payload = new JSONObject(service.startRound(10L + act, "TIMELINE", "Storia", act));
            JSONArray items = payload.getJSONArray("items");
            assertThat(items.length()).as("atto %d", act).isEqualTo(expected);
            assertThat(payload.getInt("count")).as("atto %d", act).isEqualTo(expected);
            assertThat(payload.getString("explain")).contains(expected + " posti");
        }
        assertThat(PartyGameService.timelineCardsForAct(1)).isEqualTo(8);
        assertThat(PartyGameService.timelineCardsForAct(3)).isEqualTo(8);
    }

    @Test
    void treRoundSullaStessaCategoriaNonRipetonoCarte() {
        PartyGameService service = serviceWithUsage();
        Set<String> labels = new HashSet<>();

        int[] acts = { 2, 4, 5 };
        int[] sizes = { 4, 6, 8 };
        for (int actIndex = 0; actIndex < acts.length; actIndex++) {
            int act = acts[actIndex];
            int size = sizes[actIndex];
            JSONObject payload = new JSONObject(service.startRound(40L, "TIMELINE", "Storia", act));
            assertThat(payload.has("poolWarning")).as("atto %d senza ripetizioni", act).isFalse();
            JSONArray items = payload.getJSONArray("items");
            assertThat(items.length()).as("atto %d", act).isEqualTo(size);
            for (int index = 0; index < items.length(); index++) {
                assertThat(labels.add(items.getJSONObject(index).getString("label")))
                        .as("carta ripetuta all'atto %d", act)
                        .isTrue();
            }
        }

        assertThat(labels).hasSize(18);
    }

    @Test
    void leCarteDiUnRoundDistantAlmenoTreAnni() {
        PartyGameService service = service();
        int[] acts = { 2, 4, 5 };
        int[] sizes = { 4, 6, 8 };
        for (int run = 0; run < 30; run++) {
            int act = acts[run % acts.length];
            int size = sizes[run % sizes.length];
            service.startRound(20L + run, "TIMELINE", null, act);
            JSONObject reveal = service.timelineReveal(20L + run);
            JSONArray ordered = reveal.getJSONArray("items");
            assertThat(ordered.length()).as("atto %d", act).isEqualTo(size);
            int previous = Integer.MIN_VALUE;
            for (int index = 0; index < ordered.length(); index++) {
                int year = ordered.getJSONObject(index).getInt("year");
                assertThat(year).as("ordine crescente").isGreaterThan(previous);
                previous = year;
            }
            for (int first = 0; first < ordered.length(); first++) {
                for (int second = first + 1; second < ordered.length(); second++) {
                    int gap = Math.abs(ordered.getJSONObject(first).getInt("year")
                            - ordered.getJSONObject(second).getInt("year"));
                    assertThat(gap).as("distanza fra due carte").isGreaterThanOrEqualTo(3);
                }
            }
        }
    }

    @Test
    void leTreTabelleSeguonoLaDimensioneDelMazzo() {
        assertThat(PartyGameService.timelinePoints(4)).containsExactly(-200, -100, 0, 100, 200);
        assertThat(PartyGameService.timelinePoints(6)).containsExactly(-200, -100, -50, 0, 100, 200, 300);
        assertThat(PartyGameService.timelinePoints(8)).containsExactly(-200, -200, -100, -50, 0, 100, 200, 300, 400);

        assertThat(PartyGameService.timelineScore(4, 4)).isEqualTo(200);
        assertThat(PartyGameService.timelineScore(0, 4)).isEqualTo(-200);
        assertThat(PartyGameService.timelineScore(6, 6)).isEqualTo(300);
        assertThat(PartyGameService.timelineScore(0, 6)).isEqualTo(-200);
        assertThat(PartyGameService.timelineScore(8, 8)).isEqualTo(400);
        assertThat(PartyGameService.timelineScore(1, 8)).isEqualTo(-200);
    }

    @Test
    void unOrdinePerfettoPagaQuattrocento() {
        PartyGameService service = service();
        JSONObject payload = new JSONObject(service.startRound(30L, "TIMELINE", null, 5));
        String roundId = payload.getString("roundId");
        JSONObject reveal = service.timelineReveal(30L);
        JSONArray ordered = reveal.getJSONArray("items");

        // Gli id delle carte seguono l'ordine vero: si ricostruisce la mappa
        // id -> posizione dal payload e si invia quello.
        JSONArray items = payload.getJSONArray("items");
        java.util.List<Integer> ids = new java.util.ArrayList<>();
        java.util.Map<Integer, String> labels = new java.util.HashMap<>();
        for (int index = 0; index < items.length(); index++) {
            labels.put(items.getJSONObject(index).getInt("id"), items.getJSONObject(index).getString("label"));
            ids.add(items.getJSONObject(index).getInt("id"));
        }
        java.util.List<Integer> perfect = new java.util.ArrayList<>(ids);
        perfect.sort(java.util.Comparator.comparingInt(id -> {
            for (int index = 0; index < ordered.length(); index++) {
                if (ordered.getJSONObject(index).getString("label").equals(labels.get(id))) {
                    return index;
                }
            }
            return 0;
        }));

        PartyGameService.TimelineDecision decision = service
                .submitTimelineDecision(30L, roundId, "Anna", perfect)
                .orElseThrow();

        assertThat(decision.submission().correctPairs()).isEqualTo(8);
        assertThat(decision.submission().score()).isEqualTo(400);
    }

    @Test
    void unOrdinePerfettoDaQuattroPagaDuecento() {
        PartyGameService service = service();
        JSONObject payload = new JSONObject(service.startRound(31L, "TIMELINE", null, 2));
        String roundId = payload.getString("roundId");
        JSONObject reveal = service.timelineReveal(31L);
        JSONArray ordered = reveal.getJSONArray("items");
        JSONArray items = payload.getJSONArray("items");

        java.util.Map<Integer, String> labels = new java.util.HashMap<>();
        java.util.List<Integer> perfect = new java.util.ArrayList<>();
        for (int index = 0; index < items.length(); index++) {
            labels.put(items.getJSONObject(index).getInt("id"), items.getJSONObject(index).getString("label"));
            perfect.add(items.getJSONObject(index).getInt("id"));
        }
        perfect.sort(java.util.Comparator.comparingInt(id -> {
            for (int index = 0; index < ordered.length(); index++) {
                if (ordered.getJSONObject(index).getString("label").equals(labels.get(id))) return index;
            }
            return 0;
        }));

        PartyGameService.TimelineDecision decision = service
                .submitTimelineDecision(31L, roundId, "Anna", perfect)
                .orElseThrow();
        assertThat(decision.submission().correctPairs()).isEqualTo(4);
        assertThat(decision.submission().score()).isEqualTo(200);
    }
}
