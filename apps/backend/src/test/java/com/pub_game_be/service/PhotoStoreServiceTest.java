package com.pub_game_be.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Path;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PhotoStoreServiceTest {

    private static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0, 16, 'J', 'F', 'I', 'F', 0, 1};

    @TempDir
    Path temp;

    private PhotoStoreService store() {
        return new PhotoStoreService(temp.toString());
    }

    @Test
    void salvaElencaELeggeLaFotoDiUnaSquadra() {
        PhotoStoreService service = store();

        PhotoStoreService.Foto saved = service.save(7, "I Senza Filtri", JPEG);

        assertThat(saved.url()).isEqualTo("/games/7/photos/i-senza-filtri/file");
        assertThat(service.list(7)).extracting(PhotoStoreService.Foto::team).containsExactly("i-senza-filtri");
        assertThat(service.file(7, "i-senza-filtri")).isPresent();
        assertThat(service.contentType(service.file(7, "i-senza-filtri").orElseThrow())).isEqualTo("image/jpeg");
    }

    @Test
    void laSecondaFotoSostituisceLaPrima() {
        PhotoStoreService service = store();
        service.save(3, "Rossi", JPEG);

        PhotoStoreService.Foto second = service.save(3, "Rossi", JPEG);

        assertThat(service.list(3)).hasSize(1);
        assertThat(second.savedAt()).isNotBlank();
    }

    @Test
    void rifiutaFormatiCheNonSonoImmagini() {
        assertThatThrownBy(() -> PhotoStoreService.imageExtension("ciao mondo!!".getBytes()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Formato");
    }

    @Test
    void iNomiConPercorsiRestanoDentroLaCartellaDellaPartita() {
        PhotoStoreService service = store();

        PhotoStoreService.Foto saved = service.save(1, "../../etc/passwd", JPEG);

        assertThat(saved.team()).isEqualTo("etc-passwd");
        assertThat(temp.resolve("1/etc-passwd.jpg")).exists();
        assertThat(temp.resolve("etc-passwd.jpg")).doesNotExist();
        assertThatThrownBy(() -> service.save(1, "!!!", JPEG))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("mancante");
    }

    @Test
    void cancellaUnaFotoOTutteQuelleDellaPartita() {
        PhotoStoreService service = store();
        service.save(5, "Rossi", JPEG);
        service.save(5, "Blu", JPEG);
        service.save(6, "Altra serata", JPEG);

        assertThat(service.delete(5, "rossi")).isTrue();
        assertThat(service.list(5)).hasSize(1);
        assertThat(service.deleteAll(5)).isEqualTo(1);
        assertThat(service.list(5)).isEmpty();
        assertThat(service.list(6)).hasSize(1);
    }

    @Test
    void listaVuotaSeLaPartitaNonHaFoto() {
        assertThat(store().list(99)).isEqualTo(List.of());
    }
}
