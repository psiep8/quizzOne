package com.quizzone.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.ClassPathResource;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Banca del Karaoke: almeno dieci canzoni, gli artisti richiesti, cinque
 * manche senza ripetizioni e punti che dipendono dalla posizione.
 */
class KaraokeServiceTest {

    private final KaraokeService service = new KaraokeService();

    @Test
    void laBancaHaAlmenoDieciCanzoni() {
        assertThat(service.banca()).hasSizeGreaterThanOrEqualTo(10);
    }

    @Test
    void titoliEFileSonoUnici() {
        assertThat(service.banca()).extracting(KaraokeService.Brano::titolo)
                .doesNotHaveDuplicates();
        assertThat(service.banca()).extracting(KaraokeService.Brano::file)
                .doesNotHaveDuplicates();
    }

    @Test
    void ogniCanzoneHaTitoloArtistaEAudioServito() {
        for (KaraokeService.Brano brano : service.banca()) {
            assertThat(brano.titolo()).as("titolo").isNotBlank();
            assertThat(brano.artista()).as("artista di %s", brano.titolo()).isNotBlank();
            assertThat(brano.file()).as("file di %s", brano.titolo())
                    .startsWith("/media/music/")
                    .endsWith(".m4a");
            // Le clip stanno in static/media, cartella locale e ignorata da git:
            // qui si controlla che il percorso sia quello servito, non il file.
            ClassPathResource clip = new ClassPathResource("static" + brano.file());
            assertThat(clip.getPath()).as("clip di %s", brano.titolo())
                    .matches("static/media/music/[a-z0-9-]+\\.m4a");
        }
    }

    @Test
    void laBancaCopreGliArtistiRichiesti() {
        Set<String> artisti = service.banca().stream()
                .map((brano) -> brano.artista().toLowerCase())
                .collect(Collectors.toSet());

        assertThat(artisti).contains("vasco rossi", "ligabue", "cesare cremonini",
                "lucio dalla", "lucio battisti", "rino gaetano");
    }

    @Test
    void laBancaHaAlmenoTreCanzoniRecenti() {
        long recenti = service.banca().stream().filter((brano) -> brano.anno() >= 2018).count();

        assertThat(recenti).isGreaterThanOrEqualTo(3);
    }

    @Test
    void laPartitaPescaCinqueMancheSenzaRipetizioni() {
        List<KaraokeService.Manche> manches = service.selezione(42);

        assertThat(manches).hasSize(KaraokeService.MANCHE_PER_PARTITA);
        assertThat(manches).extracting(KaraokeService.Manche::titolo).doesNotHaveDuplicates();
        assertThat(manches).extracting(KaraokeService.Manche::file).doesNotHaveDuplicates();
        assertThat(manches).extracting(KaraokeService.Manche::manche)
                .containsExactly(1, 2, 3, 4, 5);
    }

    @Test
    void iPuntiDipendonoDallaPosizioneDellaManche() {
        for (long seed : new long[] { 0, 1, 7, 2026 }) {
            assertThat(service.selezione(seed)).extracting(KaraokeService.Manche::punti)
                    .as("seed %d", seed)
                    .containsExactly(100, 150, 200, 250, 300);
        }
    }

    @Test
    void pp06LaManchePortaLaCopertinaDallaStessaBancaMediaDiMusicaEAzzardo() {
        LocalMediaBankService local = mock(LocalMediaBankService.class);
        when(local.findTrack(anyString(), anyString()))
                .thenReturn(Optional.of(new LocalMediaBankService.Track(
                        "La solitudine", "Laura Pausini", "1993",
                        "/media/covers/laura-pausini-la-solitudine.jpg",
                        "/media/music/laura-pausini-la-solitudine.m4a")));
        when(local.url("/media/covers/laura-pausini-la-solitudine.jpg"))
                .thenReturn("/media/covers/laura-pausini-la-solitudine.jpg");

        KaraokeService conCopertine = new KaraokeService(local);

        assertThat(conCopertine.selezione(42))
                .extracting(KaraokeService.Manche::albumCover)
                .containsOnly("/media/covers/laura-pausini-la-solitudine.jpg");
    }

    @Test
    void laStessaPartitaRiceveLaStessaSelezione() {
        List<String> prima = service.selezione(313).stream()
                .map(KaraokeService.Manche::titolo).toList();
        List<String> dopo = service.selezione(313).stream()
                .map(KaraokeService.Manche::titolo).toList();

        assertThat(dopo).containsExactlyElementsOf(prima);
    }

    @Test
    void laSelezioneCambiaFraPartiteDiverse() {
        List<String> prima = service.selezione(1).stream()
                .map(KaraokeService.Manche::titolo).toList();
        List<String> dopo = service.selezione(999).stream()
                .map(KaraokeService.Manche::titolo).toList();

        assertThat(dopo).isNotEqualTo(prima);
    }

    @Test
    void ogniMancheRecenteeCopertaAlmenoUnaVolta() {
        // Su un giro di seed le canzoni cantabili devono poter uscire tutte: se la
        // selezione restasse sempre sulle stesse non sarebbe un pescaggio.
        Set<String> viste = new java.util.HashSet<>();
        for (long seed = 0; seed < 200; seed++) {
            service.selezione(seed).forEach((manche) -> viste.add(manche.titolo()));
        }

        assertThat(viste).containsAll(service.banca().stream()
                .filter(KaraokeService.Brano::testiPronti)
                .map(KaraokeService.Brano::titolo)
                .toList());
        assertThat(viste).hasSizeLessThanOrEqualTo(service.banca().size());
    }

    @Test
    void syncOffsetMsSpostaLeRigheDellaBancaEDellaManche(@TempDir Path dir) throws Exception {
        Path bank = scrivi(dir, "karaoke-bank.json", bankJson("Test Sync", true, -200));
        Path lyrics = scrivi(dir, "lyrics-bonus-it.json", lyricsJson("Test Sync"));
        KaraokeService local = new KaraokeService(bank, lyrics);

        assertThat(local.banca()).hasSize(1);
        assertThat(local.banca().get(0).syncOffsetMs()).isEqualTo(-200);
        assertThat(local.banca().get(0).syncVerified()).isTrue();
        assertThat(local.banca().get(0).righe()).extracting(KaraokeService.Line::inizioMs)
                .containsExactly(0, 1000);

        List<KaraokeService.Manche> manches = local.selezione(7);
        assertThat(manches).hasSize(1);
        assertThat(manches.get(0).syncOffsetMs()).isEqualTo(-200);
        assertThat(manches.get(0).righe()).extracting(KaraokeService.Line::inizioMs)
                .containsExactly(0, 1000);
    }

    @Test
    void syncOffsetMsPositivoRitardaLeRigheSenzaToccareOffsetMs(@TempDir Path dir) throws Exception {
        Path bank = scrivi(dir, "karaoke-bank.json", bankJson("Test Sync", true, 350));
        Path lyrics = scrivi(dir, "lyrics-bonus-it.json", lyricsJson("Test Sync"));
        KaraokeService local = new KaraokeService(bank, lyrics);

        assertThat(local.banca().get(0).offsetMs()).isEqualTo(50_000);
        assertThat(local.banca().get(0).righe()).extracting(KaraokeService.Line::inizioMs)
                .containsExactly(350, 1550);
    }

    @Test
    void iBraniSenzaSyncVerifiedNonEntranoInScaletta(@TempDir Path dir) throws Exception {
        Path bank = scrivi(dir, "karaoke-bank.json", """
                {"canzoni":[
                  {"titolo":"Verificata","artista":"Artista","anno":2024,"file":"/media/music/a.m4a","offsetMs":1000,"syncVerified":true},
                  {"titolo":"Da ascoltare","artista":"Artista","anno":2024,"file":"/media/music/b.m4a","offsetMs":1000},
                  {"titolo":"Rifiutata","artista":"Artista","anno":2024,"file":"/media/music/c.m4a","offsetMs":1000,"syncVerified":false}
                ]}
                """);
        Path lyrics = scrivi(dir, "lyrics-bonus-it.json", """
                {"manche":[
                  {"titolo":"Verificata","offsetMs":1000,"righe":[{"indice":1,"inizioMs":0,"testo":"uno"},{"indice":2,"inizioMs":1500,"testo":"due"}],"righeCorrette":[{"indice":3,"testo":"tre"}]},
                  {"titolo":"Da ascoltare","offsetMs":1000,"righe":[{"indice":1,"inizioMs":0,"testo":"uno"},{"indice":2,"inizioMs":1500,"testo":"due"}],"righeCorrette":[{"indice":3,"testo":"tre"}]},
                  {"titolo":"Rifiutata","offsetMs":1000,"righe":[{"indice":1,"inizioMs":0,"testo":"uno"},{"indice":2,"inizioMs":1500,"testo":"due"}],"righeCorrette":[{"indice":3,"testo":"tre"}]}
                ]}
                """);
        KaraokeService local = new KaraokeService(bank, lyrics);

        assertThat(local.pronostico().pronte()).isEqualTo(1);
        assertThat(local.pronostico().ok()).isFalse();
        assertThat(local.selezione(3)).extracting(KaraokeService.Manche::titolo)
                .containsExactly("Verificata");
    }

    @Test
    void salvaSyncOffsetESyncVerifiedNellaBanca(@TempDir Path dir) throws Exception {
        Path bank = scrivi(dir, "karaoke-bank.json", bankJson("Test Sync", false, 0));
        Path lyrics = scrivi(dir, "lyrics-bonus-it.json", lyricsJson("Test Sync"));
        KaraokeService local = new KaraokeService(bank, lyrics);

        KaraokeService.Brano saved = local.saveSyncOffset("Test Sync", 150, true);

        assertThat(saved.syncOffsetMs()).isEqualTo(150);
        assertThat(saved.syncVerified()).isTrue();
        assertThat(saved.righe()).extracting(KaraokeService.Line::inizioMs)
                .containsExactly(150, 1350);
        String raw = Files.readString(bank, StandardCharsets.UTF_8);
        assertThat(raw).contains("\"syncOffsetMs\": 150");
        assertThat(raw).contains("\"syncVerified\": true");
        KaraokeService reloaded = new KaraokeService(bank, lyrics);
        assertThat(reloaded.selezione(1)).extracting(KaraokeService.Manche::titolo)
                .containsExactly("Test Sync");
        assertThat(reloaded.banca().get(0).righe().get(1).inizioMs()).isEqualTo(1350);
    }

    private static Path scrivi(Path dir, String name, String content) throws Exception {
        Path path = dir.resolve(name);
        Files.writeString(path, content, StandardCharsets.UTF_8);
        return path;
    }

    private static String bankJson(String title, boolean verified, int syncOffsetMs) {
        return """
                {"canzoni":[{"titolo":"%s","artista":"Artista","anno":2024,
                  "file":"/media/music/test.m4a","offsetMs":50000,
                  "syncOffsetMs":%d,"syncVerified":%s}]}
                """.formatted(title, syncOffsetMs, verified);
    }

    private static String lyricsJson(String title) {
        return """
                {"manche":[{"titolo":"%s","offsetMs":50000,
                  "righe":[{"indice":1,"inizioMs":0,"testo":"uno"},
                           {"indice":2,"inizioMs":1200,"testo":"due"}],
                  "righeCorrette":[{"indice":3,"testo":"tre"}]}]}
                """.formatted(title);
    }

    @Test
    void seIlTestoLocaleCeLeRigheSonoOrdinateAltrimentiIlFallbackEDichiarato() {
        for (KaraokeService.Brano brano : service.banca()) {
            if (brano.righe().isEmpty()) {
                assertThat(brano.testiPronti())
                        .as("testi assenti dichiarati per %s", brano.titolo())
                        .isFalse();
                continue;
            }
            assertThat(brano.testiPronti()).as("testi pronti per %s", brano.titolo()).isTrue();
            assertThat(brano.righe()).allSatisfy((line) -> assertThat(line.testo()).isNotBlank());
            assertThat(brano.risposte()).as("frasi da cantare per %s", brano.titolo()).isNotEmpty();
            for (int index = 1; index < brano.righe().size(); index++) {
                assertThat(brano.righe().get(index).inizioMs())
                        .as("tempi di %s", brano.titolo())
                        .isGreaterThanOrEqualTo(brano.righe().get(index - 1).inizioMs());
            }
            assertThat(brano.righe()).allSatisfy((line) -> assertThat(line.inizioMs())
                    .as("riga dentro la clip di %s", brano.titolo())
                    .isBetween(0, 30_000));
        }
    }
}
