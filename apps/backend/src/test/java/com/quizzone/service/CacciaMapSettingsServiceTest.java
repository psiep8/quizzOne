package com.quizzone.service;

import org.json.JSONObject;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CacciaMapSettingsServiceTest {

    @TempDir
    Path temp;

    @Test
    void senzaFileUsaLaSuperficieCollaudata() {
        CacciaMapSettingsService service = new CacciaMapSettingsService(
                temp.resolve("data/caccia/impostazioni.json").toString());

        JSONObject settings = service.read();

        assertThat(settings.getDouble("superficie_km2")).isEqualTo(3.46);
        assertThat(settings.getInt("raggio_m")).isEqualTo(1050);
        assertThat(settings.getJSONObject("centri").isEmpty()).isTrue();
    }

    @Test
    void salvaIlCentroSenzaPerdereGliAltri() {
        Path file = temp.resolve("data/caccia/impostazioni.json");
        CacciaMapSettingsService service = new CacciaMapSettingsService(file.toString());

        service.saveCenter("palata", "Palata", 41.8879, 14.7885);
        JSONObject updated = service.saveCenter("roma", "Roma, Piazza Navona", 41.8992, 12.4731);

        assertThat(updated.getJSONObject("centri").getJSONObject("palata").getString("nome"))
                .isEqualTo("Palata");
        assertThat(updated.getJSONObject("centri").getJSONObject("roma").getDouble("lat"))
                .isEqualTo(41.8992);
        assertThat(file.toFile()).exists();
    }

    @Test
    void rifiutaCoordinateFuoriDalMondo() {
        CacciaMapSettingsService service = new CacciaMapSettingsService(
                temp.resolve("data/caccia/impostazioni.json").toString());

        assertThatThrownBy(() -> service.saveCenter("palata", "Palata", 120, 14))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Coordinate");
    }
}
