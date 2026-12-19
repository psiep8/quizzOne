package com.quizzone.service;

import org.json.JSONObject;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Parità con `node scripts/kit/verifica-contenuti.mjs`: lo script e il pannello
 * devono vedere gli stessi contenuti sul disco della macchina.
 */
class MediaCheckParityTest {

    @Test
    void gliStessiConteggiDiContenutiVerifica() throws Exception {
        Path root = Path.of("../..").toAbsolutePath().normalize();
        Process process = new ProcessBuilder("node", "scripts/kit/verifica-contenuti.mjs", "--json", "--no-frontend")
                .directory(root.toFile())
                .redirectError(ProcessBuilder.Redirect.DISCARD)
                .start();
        String out = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        assertThat(process.waitFor()).as(out).isZero();

        JSONObject script = new JSONObject(out);
        JSONObject report = script.getJSONObject("report");
        MediaCheckService.Result result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.missing()).isEmpty();
        assertThat(result.ready()).isTrue();
        assertThat(result.metrics().get("braniMusica")).isEqualTo(report.getInt("brani"));
        assertThat(result.metrics().get("testiKaraoke")).isEqualTo(report.getInt("testiKaraoke"));
        assertThat(result.metrics().get("volti")).isEqualTo(report.getInt("volti"));
        assertThat(result.metrics().get("chunkMappa")).isEqualTo(report.getInt("chunkMappa"));
        assertThat(result.metrics().get("personaggiMappa")).isEqualTo(report.getInt("personaggiMappa"));
    }

    @Test
    void ilRefertoCliEsponeGliStessiCampiDelPannello() throws Exception {
        Path root = Path.of("../..").toAbsolutePath().normalize();
        Process process = new ProcessBuilder("node", "scripts/kit/controllo-pre-serata.mjs", "--json", "--no-http", "--no-playback", "--no-frontend")
                .directory(root.toFile())
                .redirectError(ProcessBuilder.Redirect.DISCARD)
                .start();
        String out = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        assertThat(process.waitFor()).as(out).isZero();

        JSONObject cli = new JSONObject(out);
        MediaCheckService.Result result = new MediaCheckService(root, false).runNow(false);
        JSONObject panel = new JSONObject(new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(result));

        assertThat(cli.getString("summary")).isEqualTo(panel.getString("summary"));
        assertThat(cli.getString("version")).isEqualTo(panel.getString("version"));
        assertThat(cli.getJSONObject("metrics").getInt("braniMusica"))
                .isEqualTo(panel.getJSONObject("metrics").getInt("braniMusica"));
        assertThat(cli.getJSONArray("categoryAnomalies").length())
                .isEqualTo(panel.getJSONArray("categoryAnomalies").length());
        assertThat(cli.getJSONObject("simulation").getInt("emptyRounds"))
                .isEqualTo(panel.getJSONObject("simulation").getInt("emptyRounds"));
    }
}
