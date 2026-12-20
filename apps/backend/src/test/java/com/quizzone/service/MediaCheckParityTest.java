package com.quizzone.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Parità con `node scripts/kit/verifica-contenuti.mjs` e con la CLI
 * `controllo-pre-serata.mjs`: lo script e il pannello devono vedere gli stessi
 * contenuti sul disco della macchina, con la stessa simulazione.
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
        int exitCode = process.waitFor();
        assertThat(exitCode).as(out).isIn(0, 1);

        JSONObject script = new JSONObject(out);
        assertThat(exitCode).as(out).isEqualTo(script.getBoolean("ok") ? 0 : 1);
        JSONObject report = script.getJSONObject("report");
        MediaCheckService.Result result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.status()).isEqualTo("DONE");
        assertThat(result.metrics().get("braniMusica")).isEqualTo(report.getInt("brani"));
        assertThat(result.metrics().get("testiKaraoke")).isEqualTo(report.getInt("testiKaraoke"));
        assertThat(result.metrics().get("volti")).isEqualTo(report.getInt("volti"));
        assertThat(result.metrics().get("chunkMappa")).isEqualTo(report.getInt("chunkMappa"));
        assertThat(result.metrics().get("personaggiMappa")).isEqualTo(report.getInt("personaggiMappa"));
    }

    @Test
    void ilRefertoCliEsponeGliStessiCampiDelPannello() throws Exception {
        Path root = Path.of("../..").toAbsolutePath().normalize();
        Process process = cli(root, "--json", "--no-http", "--no-playback", "--no-frontend").start();
        String out = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        assertThat(process.waitFor()).as(out).isZero();

        JSONObject cli = new JSONObject(out);
        ObjectMapper mapper = new ObjectMapper();
        MediaCheckService.Result result = new MediaCheckService(root, false).runNow(false);
        JSONObject panel = new JSONObject(mapper.writeValueAsString(result));

        assertThat(cli.getString("summary")).isEqualTo(panel.getString("summary"));
        assertThat(cli.getString("version")).isEqualTo(panel.getString("version"));
        assertThat(cli.getJSONObject("metrics").getInt("braniMusica"))
                .isEqualTo(panel.getJSONObject("metrics").getInt("braniMusica"));
        assertThat(cli.getJSONArray("categoryAnomalies").length())
                .isEqualTo(panel.getJSONArray("categoryAnomalies").length());
        JsonNode cliSimulation = mapper.readTree(cli.getJSONObject("simulation").toString());
        JsonNode panelSimulation = mapper.readTree(panel.getJSONObject("simulation").toString());
        assertThat(cliSimulation).isEqualTo(panelSimulation);
        assertThat(cliSimulation.has("minimums")).isTrue();
    }

    @Test
    void laCliSegnalaLeScelteBonusMancanti(@TempDir Path temp) throws Exception {
        Path questions = temp.resolve("apps/backend/src/main/resources/questions");
        Files.createDirectories(questions);
        StringBuilder manche = new StringBuilder("{\"manche\":[");
        for (int i = 1; i <= 4; i++) {
            if (i > 1) manche.append(',');
            manche.append("{\"manche\":").append(i)
                    .append(",\"titolo\":\"Canzone ").append(i)
                    .append("\",\"artista\":\"Artista ").append(i)
                    .append("\",\"file\":\"/media/music/karaoke-").append(i).append(".m4a\"}");
        }
        manche.append("]}");
        Files.writeString(questions.resolve("bonus-scelte.json"), manche.toString());

        Process process = cli(temp, "--json", "--no-http", "--no-playback", "--root", temp.toString()).start();
        String out = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        assertThat(process.waitFor()).as(out).isZero();

        JSONObject report = new JSONObject(out);
        JSONArray issues = report.getJSONArray("verdictIssues");
        assertThat(issues.toList()).anyMatch(issue ->
                String.valueOf(issue).contains("bonus scelte: manche valide 4"));
    }

    private static ProcessBuilder cli(Path root, String... args) {
        Path repoRoot = Path.of("../..").toAbsolutePath().normalize();
        List<String> command = new ArrayList<>();
        command.add("node");
        command.add(repoRoot.resolve("scripts/kit/controllo-pre-serata.mjs").toString());
        command.addAll(List.of(args));
        ProcessBuilder builder = new ProcessBuilder(command)
                .directory(root.toFile())
                .redirectError(ProcessBuilder.Redirect.DISCARD);
        String classpath = System.getProperty("surefire.test.class.path",
                System.getProperty("java.class.path", ""));
        if (!classpath.isBlank()) {
            builder.environment().put("QUIZZONE_SIM_CLASSPATH", classpath);
        }
        String javaHome = System.getProperty("java.home", "");
        if (!javaHome.isBlank()) {
            builder.environment().put("QUIZZONE_JAVA_HOME", javaHome);
        }
        return builder;
    }
}
