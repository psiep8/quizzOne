package com.pub_game_be.service;

import com.pub_game_be.reliability.StateBlobService;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * N-31: chi arriva sulle sole bombe non deve pagare.
 *
 * <p>Tabellone finto di una casella sicura e una bomba: presa la sicura, l'altra
 * squadra non ha scelta. La sua scelta disinnesca la bomba, chiude il round senza
 * malus né eliminazione e lo dice con l'evento {@code defused}. Vale anche se a
 * scadere è il tempo invece della scelta.</p>
 */
class BombaDefusedRoundTest {

    private BombaService service(int turnSeconds) {
        QuestionBankService bank = mock(QuestionBankService.class);
        when(bank.scossaBoard(anyInt(), anyInt(), anyInt())).thenReturn(
                new QuestionBankService.ScossaBoard("Argomento di prova",
                        List.of("Sicura"), List.of("Bomba")));
        return new BombaService(bank, mock(StateBlobService.class), turnSeconds, 0);
    }

    @Test
    void chiEcostrettoAScegliereDisinnescaSenzaPagare() {
        BombaService bomba = service(20);
        long gameId = 940_001L;
        JSONObject start = bomba.start(gameId, List.of("Anna", "Bruno"), 1);

        int safe = cellByLabel(start, "Sicura");
        int bomb = cellByLabel(start, "Bomba");

        // Anna prende l'unica casella sicura: sul tavolo resta solo la bomba.
        JSONObject afterSafe = bomba.pick(gameId, "Anna", safe);
        assertThat(afterSafe.getBoolean("active")).as("il round resta aperto").isTrue();
        assertThat(afterSafe.getString("turn")).isEqualTo("Bruno");

        // Bruno non ha scelta: la bomba si disinnesca e il round si chiude.
        JSONObject ended = bomba.pick(gameId, "Bruno", bomb);
        assertThat(ended.getBoolean("active")).isFalse();
        assertThat(ended.getBoolean("defused")).isTrue();
        JSONObject event = ended.getJSONObject("lastEvent");
        assertThat(event.getString("kind")).isEqualTo("defused");
        assertThat(event.getString("player")).isEqualTo("Bruno");
        assertThat(event.getInt("penalty")).isZero();

        // Nessuno paga, nessuno è fuori, e a round chiuso il tabellone si scopre.
        assertThat(ended.getJSONArray("eliminated").length()).isZero();
        assertThat(bomba.state(gameId, "Bruno").getJSONObject("you").getInt("penalty")).isZero();
        assertThat(bomba.state(gameId, "Bruno").getJSONObject("you").getBoolean("out")).isFalse();
        assertThat(bomba.state(gameId, "Anna").getJSONObject("you").getInt("penalty")).isZero();
        assertThat(cellById(ended.getJSONArray("cells"), bomb).getBoolean("bomb")).isTrue();

        bomba.reset(gameId);
    }

    @Test
    void ancheIlTempoScadutoSulleSoleBombeNonCostaNulla() throws Exception {
        BombaService bomba = service(1);
        long gameId = 940_002L;
        JSONObject start = bomba.start(gameId, List.of("Anna", "Bruno"), 1);

        bomba.pick(gameId, "Anna", cellByLabel(start, "Sicura"));

        JSONObject ended = null;
        for (int attempt = 0; attempt < 40 && ended == null; attempt++) {
            JSONObject state = bomba.state(gameId, "Bruno");
            if (!state.getBoolean("active")) {
                ended = state;
            } else {
                Thread.sleep(100);
            }
        }

        assertThat(ended).as("il round deve chiudersi allo scadere del turno").isNotNull();
        assertThat(ended.getBoolean("defused")).isTrue();
        assertThat(ended.getJSONObject("lastEvent").getString("kind")).isEqualTo("defused");
        assertThat(ended.getJSONArray("eliminated").length()).isZero();
        assertThat(bomba.state(gameId, "Bruno").getJSONObject("you").getInt("penalty")).isZero();

        bomba.reset(gameId);
    }

    private static int cellByLabel(JSONObject state, String label) {
        JSONArray cells = state.getJSONArray("cells");
        for (int index = 0; index < cells.length(); index++) {
            JSONObject cell = cells.getJSONObject(index);
            if (label.equals(cell.getString("label"))) {
                return cell.getInt("id");
            }
        }
        throw new AssertionError("Casella «" + label + "» assente dal tabellone");
    }

    private static JSONObject cellById(JSONArray cells, int id) {
        for (int index = 0; index < cells.length(); index++) {
            JSONObject cell = cells.getJSONObject(index);
            if (cell.getInt("id") == id) {
                return cell;
            }
        }
        throw new AssertionError("Casella " + id + " assente dallo stato");
    }
}
