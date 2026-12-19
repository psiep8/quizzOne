package com.quizzone.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class MediaCheckServiceTest {

    @TempDir
    Path root;

    @Test
    void nessunPercorsoAssolutoNellaRisposta() throws Exception {
        fixtureCompleta();

        var result = new MediaCheckService(root, false).runNow(false);
        String json = new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(result);
        String absolute = root.toAbsolutePath().toString();

        assertThat(json).doesNotContain(absolute);
        assertThat(json).doesNotContain(absolute.replace("\\", "/"));
        assertThat(json).doesNotContain(absolute.replace("\\", "\\\\"));
    }

    @Test
    void funzionaDalPacchettoSenzaCartelleSorgente() {
        Path frontend = Path.of("..", "frontend", "public").toAbsolutePath().normalize();

        var result = new MediaCheckService(root, false, List.of(frontend)).runNow(false);

        assertThat(result.ready()).isTrue();
        assertThat(result.missing()).isEmpty();
    }

    @Test
    void laVocePresenteNonFinisceNeiMancanti() throws Exception {
        fixtureCompleta();

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isTrue();
        assertThat(result.missing()).isEmpty();
        assertThat(result.orphans()).isEmpty();
        assertThat(result.categories()).extracting("id")
                .contains("musica", "indovina_chi", "karaoke", "caccia", "loop_suoni", "immagini_domande", "banche_domande");
    }

    @Test
    void ilFileAssenteVieneSegnalatoConMotivoAssente() throws Exception {
        fixtureCompleta();
        Files.delete(staticDir().resolve("media/music/tema-a-0.m4a"));

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.missing()).anySatisfy(item -> {
            assertThat(item.id()).isEqualTo("music:0:audio");
            assertThat(item.reason()).isEqualTo("assente");
            assertThat(item.file()).isEqualTo("/media/music/tema-a-0.m4a");
        });
    }

    @Test
    void ilFileVuotoVieneSegnalatoConMotivoVuoto() throws Exception {
        fixtureCompleta();
        Files.writeString(staticDir().resolve("media/music/tema-a-0.m4a"), "");

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.missing()).anySatisfy(item -> {
            assertThat(item.id()).isEqualTo("music:0:audio");
            assertThat(item.reason()).isEqualTo("vuoto");
        });
    }

    @Test
    void ilJsonRottoVieneSegnalatoConMotivoIlleggibile() throws Exception {
        fixtureCompleta();
        Files.writeString(questions().resolve("music-themes.json"), "{rotto");

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.missing()).anySatisfy(item -> {
            assertThat(item.id()).isEqualTo("bank:music-themes.json");
            assertThat(item.reason()).isEqualTo("illeggibile");
        });
    }

    @Test
    void unFileSenzaVoceVieneSegnalatoComeOrfano() throws Exception {
        fixtureCompleta();
        Files.writeString(staticDir().resolve("media/music/orfano.m4a"), "xxxx");

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.orphans()).contains("/media/music/orfano.m4a");
    }

    @Test
    void unPercorsoConTraversalNonEsceDallaCartellaStatic() throws Exception {
        fixtureCompleta();
        var themes = Files.readString(questions().resolve("music-themes.json"));
        Files.writeString(questions().resolve("music-themes.json"),
                themes.replace("/media/music/tema-a-0.m4a", "/media/../../segreto.m4a"));

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.missing()).anySatisfy(item -> {
            assertThat(item.id()).isEqualTo("music:0:audio");
            assertThat(item.reason()).isEqualTo("formato_errato");
            assertThat(item.file()).doesNotContain("..");
        });
    }

    @Test
    void ilVerdettoContaLeDomandeQuiz() throws Exception {
        fixtureCompleta();
        scriviDomande(0, 0, 20, 20);

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.verdictIssues()).anyMatch(issue -> issue.toLowerCase().contains("quiz"));
    }

    @Test
    void iTipiSconosciutiNonContano() throws Exception {
        fixtureCompleta();
        StringBuilder rows = new StringBuilder();
        for (int i = 0; i < 20; i++) {
            appendQuestion(rows, "altro-" + i, "ALTRO", null, "Storia");
            appendQuestion(rows, "tf-" + i, "TRUE_FALSE", null, "Storia");
            appendQuestion(rows, "tennis-" + i, "TENNIS_BATTLE", null, "Storia");
        }
        Files.writeString(questions().resolve("questions-it.json"),
                "{\"questions\":[" + rows + "]}");

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.verdictIssues()).anyMatch(issue -> issue.contains("domande QUIZ 0"));
    }

    @Test
    void diciannoveQuizNonBastanoEVentiBastano() throws Exception {
        fixtureCompleta();
        scriviDomande(19, 0, 20, 20);
        assertThat(new MediaCheckService(root, false).runNow(false).verdictIssues())
                .anyMatch(issue -> issue.contains("domande QUIZ 19"));

        scriviDomande(20, 0, 20, 20);
        assertThat(new MediaCheckService(root, false).runNow(false).verdictIssues())
                .noneMatch(issue -> issue.contains("domande QUIZ"));
    }

    @Test
    void ilVerdettoContaLeDomandeTrueFalse() throws Exception {
        fixtureCompleta();
        scriviDomande(0, 5, 0, 20);

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.verdictIssues()).anyMatch(issue -> issue.contains("TRUE_FALSE"));
    }

    @Test
    void diciannoveVeroFalseNonBastano() throws Exception {
        fixtureCompleta();
        scriviDomande(0, 5, 19, 20);

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.verdictIssues()).anyMatch(issue -> issue.contains("domande TRUE_FALSE 19"));
    }

    @Test
    void ilVerdettoContaLeDomandeTennis() throws Exception {
        fixtureCompleta();
        scriviDomande(0, 5, 20, 0);

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.verdictIssues()).anyMatch(issue -> issue.contains("TENNIS_BATTLE"));
    }

    @Test
    void diciannoveTennisNonBastano() throws Exception {
        fixtureCompleta();
        scriviDomande(0, 5, 20, 19);

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.verdictIssues()).anyMatch(issue -> issue.contains("domande TENNIS_BATTLE 19"));
    }

    @Test
    void ilVerdettoRichiedeLeCinqueFasceDiUltimaSpiaggia() throws Exception {
        fixtureCompleta();
        scriviDomande(20, 0, 20, 20);

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.verdictIssues()).anyMatch(issue -> issue.toLowerCase().contains("ultima spiaggia"));
    }

    @Test
    void quattroRoundCompletiDiUltimaSpiaggiaNonBastano() throws Exception {
        fixtureCompleta();
        scriviDomande(0, 4, 20, 20);

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.verdictIssues()).anyMatch(issue -> issue.contains("round completi 4"));
    }

    @Test
    void leFasceDiviseTraCategorieNonFormanoUnRound() throws Exception {
        fixtureCompleta();
        StringBuilder rows = new StringBuilder();
        List<String> bands = List.of("facile", "medio-facile", "media", "medio-difficile", "difficile");
        for (int b = 0; b < bands.size(); b++) {
            for (int i = 0; i < 5; i++) {
                appendQuestion(rows, "q-" + b + "-" + i, "QUIZ", bands.get(b), "Categoria " + b);
            }
        }
        for (int i = 0; i < 20; i++) {
            appendQuestion(rows, "tf-" + i, "TRUE_FALSE", null, "Storia");
            appendQuestion(rows, "tennis-" + i, "TENNIS_BATTLE", null, "Storia");
        }
        Files.writeString(questions().resolve("questions-it.json"),
                "{\"questions\":[" + rows + "]}");

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.verdictIssues()).anyMatch(issue -> issue.contains("round completi 0"));
        assertThat(result.verdictIssues()).noneMatch(issue -> issue.contains("senza domande"));
    }

    @Test
    void ilVerdettoRichiedeCategorieELivelliDiAzzardo() throws Exception {
        fixtureCompleta();
        StringBuilder azzardo = new StringBuilder("[");
        for (int i = 0; i < 16; i++) {
            if (i > 0) azzardo.append(',');
            azzardo.append("{\"id\":\"a").append(i)
                    .append("\",\"level\":1,\"category\":\"CELEBRITÀ\",\"question\":\"Domanda\"}");
        }
        Files.writeString(questions().resolve("azzardo-it.json"), azzardo.append(']').toString());

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.verdictIssues())
                .anyMatch(issue -> issue.toLowerCase().contains("azzardo") && issue.contains("CELEBRITÀ"));
    }

    @Test
    void unaDomandaMenoPerCoppiaDiAzzardoNonBasta() throws Exception {
        fixtureCompleta();
        scriviAzzardo(1, true);

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.verdictIssues()).anyMatch(issue -> issue.contains("ha 1 domande"));
    }

    @Test
    void leDomandeAzzardoVuoteNonContano() throws Exception {
        fixtureCompleta();
        scriviAzzardo(2, false);

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.verdictIssues()).anyMatch(issue -> issue.contains("ha 0 domande"));
    }

    @Test
    void laCopertinaDellAzzardoCanzonePresenteNonVaSegnalata() throws Exception {
        fixtureCompleta();
        scriviAzzardoCanzone();

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.missing())
                .noneMatch(item -> item.id().startsWith("azzardo:"));
    }

    @Test
    void laCopertinaDellAzzardoCanzoneMancanteVieneSegnalata() throws Exception {
        fixtureCompleta();
        scriviAzzardoCanzone();
        Files.delete(staticDir().resolve("media/covers/tema-a-0.jpg"));

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.missing()).anySatisfy(item -> {
            assertThat(item.id()).isEqualTo("azzardo:0:cover");
            assertThat(item.category()).isEqualTo("musica");
            assertThat(item.game()).isEqualTo("AZZARDO");
            assertThat(item.reason()).isEqualTo("assente");
        });
    }

    @Test
    void ilVerdettoRichiedeLeAffermazioniBomba() throws Exception {
        fixtureCompleta();
        scriviBomba(0, 0);

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.verdictIssues())
                .anyMatch(issue -> issue.toLowerCase().contains("bomba") && issue.toLowerCase().contains("affermazioni"));
    }

    @Test
    void noveAffermazioniBombaNonBastano() throws Exception {
        fixtureCompleta();
        scriviBomba(9, 0);

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.verdictIssues()).anyMatch(issue -> issue.contains("affermazioni 9"));
    }

    @Test
    void leAffermazioniBombaNonValideNonContano() throws Exception {
        fixtureCompleta();
        scriviBomba(8, 2);

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.verdictIssues()).anyMatch(issue -> issue.contains("affermazioni 8"));
    }

    @Test
    void ilVerdettoRichiedeLeScelteBonus() throws Exception {
        fixtureCompleta();
        scriviScelteBonus(0, 0);

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.verdictIssues()).anyMatch(issue -> issue.toLowerCase().contains("bonus"));
    }

    @Test
    void quattroScelteBonusNonBastano() throws Exception {
        fixtureCompleta();
        scriviScelteBonus(4, 0);

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.verdictIssues()).anyMatch(issue -> issue.contains("manche valide 4"));
    }

    @Test
    void leScelteBonusNonValideNonContano() throws Exception {
        fixtureCompleta();
        scriviScelteBonus(4, 3);

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.verdictIssues()).anyMatch(issue -> issue.contains("manche valide 4"));
    }

    @Test
    void laCanzoneKaraokeSenzaTestoVieneSegnalata() throws Exception {
        fixtureCompleta();
        String bank = Files.readString(questions().resolve("karaoke-bank.json"));
        Files.writeString(questions().resolve("karaoke-bank.json"),
                bank.replace("\"canzoni\":[",
                        "\"canzoni\":[{\"titolo\":\"Senza testo\",\"artista\":\"Nessuno\","
                                + "\"file\":\"/media/music/karaoke-1.m4a\"},"));

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.missing()).anySatisfy(item -> {
            assertThat(item.id()).isEqualTo("karaoke:0:testo");
            assertThat(item.reason()).isEqualTo("assente");
        });
    }

    @Test
    void ilVerdettoDiventaNonProntoSeMancaUnLoop() throws Exception {
        fixtureCompleta();
        Files.delete(frontendPublic().resolve("assets/audio/loop/atto-1.m4a"));

        var result = new MediaCheckService(root, false).runNow(false);

        assertThat(result.ready()).isFalse();
        assertThat(result.missing()).anySatisfy(item -> {
            assertThat(item.id()).startsWith("loop:");
            assertThat(item.category()).isEqualTo("loop_suoni");
            assertThat(item.reason()).isEqualTo("assente");
        });
        assertThat(result.verdictIssues()).anyMatch(issue -> issue.toLowerCase().contains("loop"));
    }

    private Path questions() {
        return root.resolve("apps/backend/src/main/resources/questions");
    }

    private Path staticDir() {
        return root.resolve("apps/backend/src/main/resources/static");
    }

    private Path frontendPublic() {
        return root.resolve("apps/frontend/public");
    }

    private void fixtureCompleta() throws Exception {
        Files.createDirectories(questions());
        Files.createDirectories(staticDir().resolve("media/music"));
        Files.createDirectories(staticDir().resolve("media/covers"));
        Files.createDirectories(staticDir().resolve("media/people"));

        String[] banks = MediaCheckService.requiredBanks().toArray(String[]::new);
        for (String bank : banks) {
            Files.writeString(questions().resolve(bank), "{}\n");
        }
        scriviDomande(0, 5, 20, 20);
        scriviAzzardo(2, true);
        scriviBomba(10, 0);
        Files.writeString(questions().resolve("timeline-it.json"), idsJson("events", "t", 18));
        scriviScelteBonus(5, 0);
        StringBuilder ambitiJson = new StringBuilder("{\"persone\":[");
        StringBuilder indiziJson = new StringBuilder("{\"persone\":[");
        StringBuilder mediaJson = new StringBuilder("{\"music\":[],\"people\":[");
        for (int i = 1; i <= 12; i++) {
            if (i > 1) { ambitiJson.append(','); indiziJson.append(','); mediaJson.append(','); }
            String nome = "Mario Testa " + i;
            ambitiJson.append("{\"nome\":\"").append(nome).append("\"}");
            indiziJson.append("{\"nome\":\"").append(nome).append("\",\"ambito\":1,\"indizi\":[")
                    .append("{\"testo\":\"uno\"},{\"testo\":\"due\"},{\"testo\":\"tre\"},{\"testo\":\"quattro\"}]}");
            mediaJson.append("{\"name\":\"").append(nome).append("\",\"file\":\"/media/people/mario-")
                    .append(i).append(".jpg\"}");
            Files.writeString(staticDir().resolve("media/people/mario-" + i + ".jpg"), "immagine-valida");
        }
        ambitiJson.append("]}");
        indiziJson.append("]}");
        mediaJson.append("]}");
        Files.writeString(questions().resolve("celebrita-ambiti.json"), ambitiJson.toString());
        Files.writeString(questions().resolve("celebrita-indizi.json"), indiziJson.toString());
        Files.writeString(questions().resolve("media-it.json"), mediaJson.toString());

        // Musica: quattro temi, ognuno con un round completo (2 hit, 2 medium, 1 hard).
        String[] themes = {"Tema A", "Tema B", "Tema C", "Tema D"};
        StringBuilder themesJson = new StringBuilder("{\"themes\":[");
        for (int t = 0; t < themes.length; t++) {
            if (t > 0) themesJson.append(',');
            themesJson.append('"').append(themes[t]).append('"');
        }
        themesJson.append("],\"tracks\":[");
        String[] bands = {"hit", "hit", "medium", "medium", "hard"};
        StringBuilder tracks = new StringBuilder();
        for (int t = 0; t < themes.length; t++) {
            for (int i = 0; i < bands.length; i++) {
                String slug = "tema-" + (char) ('a' + t) + "-" + i;
                if (tracks.length() > 0) tracks.append(',');
                tracks.append("{\"file\":\"/media/music/").append(slug).append(".m4a\",")
                        .append("\"title\":\"Titolo ").append(slug).append("\",")
                        .append("\"artist\":\"Artista ").append(slug).append("\",")
                        .append("\"theme\":\"").append(themes[t]).append("\",")
                        .append("\"difficulty\":\"").append(bands[i]).append("\",")
                        .append("\"albumCover\":\"/media/covers/").append(slug).append(".jpg\"}");
                Files.writeString(staticDir().resolve("media/music/" + slug + ".m4a"), "audio-valido");
                Files.writeString(staticDir().resolve("media/covers/" + slug + ".jpg"), "cover-valida");
            }
        }
        themesJson.append(tracks).append("]}");
        Files.writeString(questions().resolve("music-themes.json"), themesJson.toString());

        // Karaoke: cinque canzoni con clip, testi e almeno tre righe.
        StringBuilder songs = new StringBuilder("{\"canzoni\":[");
        StringBuilder lyrics = new StringBuilder("{\"manche\":[");
        for (int i = 1; i <= 5; i++) {
            if (i > 1) { songs.append(','); lyrics.append(','); }
            String file = "/media/music/karaoke-" + i + ".m4a";
            songs.append("{\"manche\":").append(i).append(",\"titolo\":\"Canzone ").append(i)
                    .append("\",\"artista\":\"Artista ").append(i).append("\",\"file\":\"").append(file).append("\"}");
            lyrics.append("{\"manche\":").append(i).append(",\"titolo\":\"Canzone ").append(i)
                    .append("\",\"file\":\"").append(file).append("\",\"righe\":[")
                    .append("{\"inizioMs\":0,\"testo\":\"uno\"},{\"inizioMs\":1000,\"testo\":\"due\"},")
                    .append("{\"inizioMs\":2000,\"testo\":\"tre\"}]}");
            Files.writeString(staticDir().resolve("media/music/karaoke-" + i + ".m4a"), "clip-karaoke");
        }
        songs.append("]}");
        lyrics.append("]}");
        Files.writeString(questions().resolve("karaoke-bank.json"), songs.toString());
        Files.writeString(questions().resolve("lyrics-bonus-it.json"), lyrics.toString());

        // Caccia: indice, manifest, scena con POI, chunk e personaggi.
        Path hunt = frontendPublic().resolve("assets/treasure-hunt");
        Path palata = hunt.resolve("palata");
        Files.createDirectories(palata.resolve("phone"));
        Files.createDirectories(palata.resolve("personaggi"));
        Files.writeString(palata.resolve("personaggi/personaggi.json"), "{\"temi\":[\"tema1\"]}");
        Files.writeString(palata.resolve("personaggi/tema1-uomo.png"), "png-uomo");
        Files.writeString(palata.resolve("personaggi/tema1-donna.png"), "png-donna");
        Files.writeString(hunt.resolve("index.json"), "{\"maps\":[{\"id\":\"palata\",\"map\":\"palata/map-tv.png\","
                + "\"scene\":\"palata/scene.json\",\"walk\":\"palata/walk.bin\","
                + "\"manifest\":\"palata/manifest.json\",\"checks_passed\":true}]}");
        Files.writeString(palata.resolve("scene.json"), "{\"places\":[{\"id\":\"piazza\"}]}");
        Files.writeString(palata.resolve("walk.bin"), "walk");
        Files.writeString(palata.resolve("map-tv.png"), "mappa");
        Files.writeString(palata.resolve("phone/chunk-00-00.png"), "chunk");
        Files.writeString(palata.resolve("manifest.json"),
                "{\"files\":{\"scene.json\":\"x\",\"walk.bin\":\"x\",\"map-tv.png\":\"x\"},"
                        + "\"phone_chunks\":[{\"file\":\"phone/chunk-00-00.png\"}]}");

        // Loop e suoni: tutti i file attesi presenti.
        Files.createDirectories(frontendPublic().resolve("assets/audio"));
        for (String loop : MediaCheckService.expectedLoops()) {
            Path file = frontendPublic().resolve(loop);
            Files.createDirectories(file.getParent());
            Files.writeString(file, "loop-audio");
        }
        for (String sound : MediaCheckService.expectedSounds()) {
            Path file = frontendPublic().resolve(sound);
            Files.createDirectories(file.getParent());
            Files.writeString(file, "suono-audio");
        }
    }

    private void scriviDomande(int quizSenzaFasce, int perFascia, int trueFalse, int tennis) throws Exception {
        StringBuilder rows = new StringBuilder();
        for (int i = 0; i < quizSenzaFasce; i++) {
            appendQuestion(rows, "q-" + i, "QUIZ", null, "Storia");
        }
        if (perFascia > 0) {
            for (String band : List.of("facile", "medio-facile", "media", "medio-difficile", "difficile")) {
                for (int i = 0; i < perFascia; i++) {
                    appendQuestion(rows, "q-" + band + "-" + i, "QUIZ", band, "Storia");
                }
            }
        }
        for (int i = 0; i < trueFalse; i++) {
            appendQuestion(rows, "tf-" + i, "TRUE_FALSE", null, "Storia");
        }
        for (int i = 0; i < tennis; i++) {
            appendQuestion(rows, "tennis-" + i, "TENNIS_BATTLE", null, "Storia");
        }
        Files.writeString(questions().resolve("questions-it.json"),
                "{\"questions\":[" + rows + "]}");
    }

    private static void appendQuestion(StringBuilder rows, String id, String type, String band, String category) {
        if (rows.length() > 0) rows.append(',');
        rows.append("{\"id\":\"").append(id).append("\",\"type\":\"").append(type)
                .append("\",\"category\":\"").append(category).append('"');
        if (band != null) rows.append(",\"spiaggiaBand\":\"").append(band).append('"');
        rows.append('}');
    }

    private void scriviAzzardoCanzone() throws Exception {
        Files.writeString(questions().resolve("azzardo-it.json"),
                "[{\"id\":\"a1\",\"level\":1,\"category\":\"CANZONI\","
                        + "\"question\":\"In che anno è uscita Titolo tema-a-0 di Artista tema-a-0?\"}]");
    }

    private void scriviAzzardo(int perCoppia, boolean conTesto) throws Exception {
        StringBuilder azzardo = new StringBuilder("[");
        for (int level = 1; level <= 3; level++) {
            for (String category : List.of("CELEBRITÀ", "CANZONI", "PAESI", "STORIA")) {
                for (int i = 0; i < perCoppia; i++) {
                    if (azzardo.length() > 1) azzardo.append(',');
                    azzardo.append("{\"id\":\"a").append(level).append('-').append(category).append('-').append(i)
                            .append("\",\"level\":").append(level)
                            .append(",\"category\":\"").append(category).append('"');
                    if (conTesto) {
                        azzardo.append(",\"question\":\"Domanda ").append(level).append('-').append(i).append('"');
                    }
                    azzardo.append('}');
                }
            }
        }
        Files.writeString(questions().resolve("azzardo-it.json"), azzardo.append(']').toString());
    }

    private void scriviBomba(int valide, int invalide) throws Exception {
        StringBuilder statements = new StringBuilder();
        for (int i = 1; i <= valide + invalide; i++) {
            if (i > 1) statements.append(',');
            statements.append("{\"id\":\"s").append(i).append("\",");
            if (i <= valide) {
                statements.append("\"statement\":\"Frase ").append(i)
                        .append("\",\"true\":").append(i % 2 == 0);
            } else if (i % 2 == 0) {
                statements.append("\"statement\":\"\",\"true\":true");
            } else {
                statements.append("\"statement\":\"Senza booleano\"");
            }
            statements.append('}');
        }
        Files.writeString(questions().resolve("bomba-it.json"),
                "{\"topics\":[{\"id\":\"b1\"},{\"id\":\"b2\"}],\"statements\":[" + statements + "]}");
    }

    private void scriviScelteBonus(int valide, int invalide) throws Exception {
        StringBuilder scelte = new StringBuilder();
        for (int i = 1; i <= valide + invalide; i++) {
            if (i > 1) scelte.append(',');
            String titolo = "Canzone bonus " + i;
            String artista = "Artista " + i;
            String file = "/media/music/karaoke-" + i + ".m4a";
            if (i > valide) {
                switch ((i - valide) % 3) {
                    case 0 -> file = "";
                    case 1 -> titolo = "";
                    default -> artista = "";
                }
            }
            scelte.append("{\"manche\":").append(i).append(",\"punti\":")
                    .append(100 + Math.min(4, i - 1) * 50)
                    .append(",\"titolo\":\"").append(titolo)
                    .append("\",\"artista\":\"").append(artista)
                    .append("\",\"file\":\"").append(file).append("\"}");
        }
        Files.writeString(questions().resolve("bonus-scelte.json"), "{\"manche\":[" + scelte + "]}");
    }

    private static String idsJson(String key, String prefix, int count) {
        return "{\"" + key + "\":" + idsArray(prefix, count) + "}";
    }

    private static String idsArray(String prefix, int count) {
        StringBuilder out = new StringBuilder("[");
        for (int i = 1; i <= count; i++) {
            if (i > 1) out.append(',');
            out.append("{\"id\":\"").append(prefix).append(i).append("\"}");
        }
        return out.append(']').toString();
    }
}
