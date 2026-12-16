package com.quizzone.controller;

import com.quizzone.reliability.domain.DeviceSessionEntity;
import com.quizzone.service.PhotoStoreService;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockMultipartFile;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class PhotoControllerTest {

    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0d, 0x0a, 0x1a, 0x0a};

    private static MockHttpServletRequest requestAs(String role, String playerName) {
        DeviceSessionEntity session = new DeviceSessionEntity();
        session.setRole(role);
        session.setPlayerName(playerName);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setAttribute("quizzone.session", session);
        return request;
    }

    private static MockMultipartFile photo() {
        return new MockMultipartFile("photo", "foto.png", "image/png", PNG);
    }

    @Test
    void unTelefonoNonCaricaLaFotoDiUnAltraSquadra() {
        PhotoStoreService store = mock(PhotoStoreService.class);
        PhotoController controller = new PhotoController(store);

        ResponseEntity<?> response = controller.upload(7, "Bruno", photo(), requestAs("REMOTE", "Anna"));

        assertThat(response.getStatusCode().value()).isEqualTo(403);
        verify(store, never()).save(any(Long.class), any(String.class), any(byte[].class));
    }

    @Test
    void unTelefonoCaricaLaPropriaFotoAncheConNomeNormalizzato() {
        PhotoStoreService store = mock(PhotoStoreService.class);
        when(store.save(eq(7L), eq("anna rossi"), any(byte[].class)))
                .thenReturn(new PhotoStoreService.Foto("anna-rossi", "/games/7/photos/anna-rossi/file",
                        "2026-12-16T00:00:00Z", PNG.length));
        PhotoController controller = new PhotoController(store);

        ResponseEntity<?> response = controller.upload(7, "anna rossi", photo(), requestAs("REMOTE", "Anna Rossi"));

        assertThat(response.getStatusCode().value()).isEqualTo(200);
        verify(store).save(eq(7L), eq("anna rossi"), any(byte[].class));
    }

    @Test
    void laRegiaPuoCaricareLaFotoDiQualsiasiSquadra() {
        PhotoStoreService store = mock(PhotoStoreService.class);
        when(store.save(eq(7L), eq("Bruno"), any(byte[].class)))
                .thenReturn(new PhotoStoreService.Foto("bruno", "/games/7/photos/bruno/file",
                        "2026-12-16T00:00:00Z", PNG.length));
        PhotoController controller = new PhotoController(store);

        ResponseEntity<?> response = controller.upload(7, "Bruno", photo(), requestAs("ADMIN", null));

        assertThat(response.getStatusCode().value()).isEqualTo(200);
    }
}
