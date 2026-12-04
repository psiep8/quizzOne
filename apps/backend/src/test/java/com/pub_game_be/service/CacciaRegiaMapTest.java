package com.pub_game_be.service;

import com.pub_game_be.config.E2ETimeScale;
import com.pub_game_be.reliability.StateBlobService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * La mappa scelta dalla regia vive sul server: vale anche se la TV è su un
 * altro dispositivo e resta dopo un riavvio del backend.
 */
class CacciaRegiaMapTest {

    private final Map<String, String> blobs = new HashMap<>();
    private CacciaMapLoader loader;

    @BeforeEach
    void setUp() {
        loader = mock(CacciaMapLoader.class);
        CacciaMap map = new CacciaMap("palata", "Palata", "© OpenStreetMap contributors",
                200, 200, 1.0, 200, 200, walk(), 10, 10);
        when(loader.load("palata")).thenReturn(map);
        when(loader.load("boh")).thenThrow(new IllegalArgumentException("Mappa non trovata: boh"));
    }

    @Test
    void senzaSceltaDellaRegiaNonCEUnaMappa() {
        assertThat(service().regia().optString("mapSlug")).isEmpty();
    }

    @Test
    void laMappaDellaRegiaRestaDopoUnRiavvio() {
        service().setRegia("palata");

        // Un servizio nuovo rilegge lo stesso blob: è il riavvio del backend.
        assertThat(service().regia().optString("mapSlug")).isEqualTo("palata");
    }

    @Test
    void unaMappaInesistenteNonSiSalva() {
        CacciaService service = service();

        assertThatThrownBy(() -> service.setRegia("boh"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThat(service.regia().optString("mapSlug")).isEmpty();
    }

    /** Lo stesso blob su una nuova istanza: la scelta non vive nella memoria. */
    private CacciaService service() {
        StateBlobService stateBlobs = mock(StateBlobService.class);
        when(stateBlobs.load(anyLong(), anyString())).thenAnswer(invocation -> Optional.ofNullable(
                blobs.get(invocation.getArgument(0) + ":" + invocation.getArgument(1))));
        doAnswer(invocation -> {
            blobs.put(invocation.getArgument(0) + ":" + invocation.getArgument(1),
                    invocation.getArgument(2));
            return null;
        }).when(stateBlobs).save(anyLong(), anyString(), anyString());
        return new CacciaService(stateBlobs, loader, mock(SimpMessagingTemplate.class),
                0, 5.0, 1.5, false, new E2ETimeScale(1, ""));
    }

    private static byte[] walk() {
        int width = 200;
        int height = 200;
        byte[] walk = new byte[((width + 7) >> 3) * height];
        Arrays.fill(walk, (byte) 0xFF);
        return walk;
    }
}
