package com.pub_game_be.controller;

import com.pub_game_be.reliability.GameStateService;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

/**
 * F-2 — la campagna dello spot non arriva mai ai telefoni.
 *
 * <p>La TV riceve il payload della Musica con `campaign`; `cleanValue` toglie
 * dai messaggi rilanciati ai telefoni la stessa roba che toglie per le Colonne
 * sonore: titolo, artista, opera e campagna. Se questa prova cade, un telefono
 * può leggere la soluzione dell'ostacolo in chiaro.</p>
 */
class MusicCampaignPayloadTest {

    @Test
    void laCampagnaNonEsceNelPayloadDeiTelefoni() {
        GameWebSocketController controller = new GameWebSocketController(
                mock(SimpMessagingTemplate.class), mock(GameStateService.class));

        Map<String, Object> song = new LinkedHashMap<>();
        song.put("title", "Come prima");
        song.put("artist", "Tony Dallara");
        song.put("year", 1957);
        song.put("previewUrl", "/media/music/tony-dallara-come-prima.m4a");
        song.put("campaign", "Coca-Cola — «Pool Boy», Taste the Feeling (2017)");
        Map<String, Object> state = new LinkedHashMap<>();
        state.put("theme", "Pubblicità");
        state.put("question", "Da quale pubblicità?");
        state.put("songs", List.of(song));
        Map<String, Object> status = new LinkedHashMap<>();
        status.put("action", "MUSIC_PHASE");
        status.put("state", state);

        Map<String, Object> clean = controller.relayStatus(1L, status);
        String json = new JSONObject(clean).toString();

        assertThat(json).doesNotContain("campaign");
        assertThat(json).doesNotContain("Coca-Cola");
        assertThat(json).doesNotContain("Come prima");
        assertThat(json).doesNotContain("Tony Dallara");
        // La domanda e il tema restano: servono ai telefoni per la schermata.
        assertThat(json).contains("Da quale pubblicità?");
    }
}
