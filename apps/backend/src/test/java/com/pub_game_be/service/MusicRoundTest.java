package com.pub_game_be.service;

import com.pub_game_be.config.MusicThemePin;
import com.pub_game_be.reliability.StateBlobService;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Un round di Musica sono un tema e cinque manche. La partita sono quattro
 * round della scaletta: tema e brani non si ripetono nella stessa partita.
 */
class MusicRoundTest {

    private LocalMediaBankService media;
    private StateBlobService blobs;
    private KaraokeService karaoke;
    private final Map<String, String> store = new HashMap<>();

    @BeforeEach
    void setUp() {
        media = new LocalMediaBankService("", new ClassPathResource("questions/media-it.json"));
        karaoke = new KaraokeService();
        blobs = mock(StateBlobService.class);
        store.clear();

        when(blobs.load(anyLong(), anyString())).thenAnswer(invocation ->
                Optional.ofNullable(store.get(invocation.getArgument(0) + ":" + invocation.getArgument(1))));
        doAnswer(invocation -> {
            store.put(invocation.getArgument(0) + ":" + invocation.getArgument(1), invocation.getArgument(2));
            return null;
        }).when(blobs).save(anyLong(), anyString(), anyString());
    }

    private JSONObject next(MusicRoundService service, long gameId) {
        String payload = service.nextRoundPayload(gameId);
        assertThat(payload).as("payload Musica").isNotNull();
        return new JSONObject(payload);
    }

    @Test
    void ogniRoundHaUnTemaEDaCinqueManche() {
        MusicRoundService service = new MusicRoundService(media, blobs, karaoke);

        JSONObject payload = next(service, 1L);

        assertThat(payload.getString("type")).isEqualTo("MUSIC");
        assertThat(payload.getInt("round")).isEqualTo(1);
        assertThat(payload.getJSONArray("themes").length()).isEqualTo(11);
        assertThat(payload.getString("theme")).isIn(
                toList(payload.getJSONArray("themes")));

        JSONArray songs = payload.getJSONArray("songs");
        assertThat(songs.length()).isEqualTo(5);
        for (int index = 0; index < songs.length(); index++) {
            JSONObject song = songs.getJSONObject(index);
            assertThat(song.getString("title")).isNotBlank();
            assertThat(song.getString("artist")).isNotBlank();
            assertThat(song.getString("year")).isNotBlank();
            assertThat(song.getString("previewUrl")).startsWith("/media/music/");
        }
    }

    @Test
    void ilRoundRispettaIlMixEDistingueGliArtisti() {
        MusicRoundService service = new MusicRoundService(media, blobs, karaoke);

        JSONObject payload = next(service, 2L);
        Map<String, String> difficultyByTitle = new HashMap<>();
        for (LocalMediaBankService.TaggedTrack track : media.taggedTracks()) {
            difficultyByTitle.put(track.title(), track.difficulty());
        }

        Map<String, Integer> mix = new HashMap<>();
        Set<String> artists = new HashSet<>();
        JSONArray songs = payload.getJSONArray("songs");
        for (int index = 0; index < songs.length(); index++) {
            JSONObject song = songs.getJSONObject(index);
            mix.merge(difficultyByTitle.get(song.getString("title")), 1, Integer::sum);
            artists.add(QuestionHistoryService.normalize(song.getString("artist")));
        }

        assertThat(mix.get("hit")).isEqualTo(2);
        assertThat(mix.get("medium")).isEqualTo(2);
        assertThat(mix.get("hard")).isEqualTo(1);
        assertThat(artists).hasSize(5);
    }

    @Test
    void ilPinDeiTestFissaIlTema() {
        // T-5: il tema «Colonne sonore» esce una volta su undici, troppo poco per
        // una prova E2E. Il pin dei soli test lo mette in testa al sacchetto.
        MusicRoundService service = new MusicRoundService(media, blobs, karaoke,
                new MusicThemePin(MusicRoundService.SOUNDTRACK_THEME, ""));

        JSONObject payload = next(service, 4L);

        assertThat(payload.getString("theme")).isEqualTo(MusicRoundService.SOUNDTRACK_THEME);
        assertThat(payload.getString("question")).isEqualTo(MusicRoundService.SOUNDTRACK_QUESTION);
        JSONArray songs = payload.getJSONArray("songs");
        for (int index = 0; index < songs.length(); index++) {
            assertThat(songs.getJSONObject(index).getString("work"))
                    .as("opera del brano " + index).isNotBlank();
        }
    }

    @Test
    void ilTemaPubblicitaChiedeLaCampagnaENonLaCanzone() {
        MusicRoundService service = new MusicRoundService(media, blobs, karaoke,
                new MusicThemePin(MusicRoundService.AD_THEME, ""));

        JSONObject payload = next(service, 5L);

        assertThat(payload.getString("theme")).isEqualTo(MusicRoundService.AD_THEME);
        assertThat(payload.getString("question")).isEqualTo(MusicRoundService.AD_QUESTION);
        JSONArray songs = payload.getJSONArray("songs");
        for (int index = 0; index < songs.length(); index++) {
            assertThat(songs.getJSONObject(index).getString("campaign"))
                    .as("campagna del brano " + index).isNotBlank();
        }
    }

    @Test
    void ilRoundPubblicitaNonRipeteLaStessaCampagna() {
        LocalMediaBankService adMedia = mock(LocalMediaBankService.class);
        List<LocalMediaBankService.TaggedTrack> tracks = List.of(
                adTrack("Hit 1", "Artista 1", "hit", "Campagna condivisa"),
                adTrack("Hit 2", "Artista 2", "hit", "Campagna condivisa"),
                adTrack("Hit 3", "Artista 3", "hit", "Campagna diversa"),
                adTrack("Medium 1", "Artista 4", "medium", "Campagna media 1"),
                adTrack("Medium 2", "Artista 5", "medium", "Campagna media 2"),
                adTrack("Medium 3", "Artista 6", "medium", "Campagna media 3"),
                adTrack("Hard 1", "Artista 7", "hard", "Campagna difficile"));
        when(adMedia.musicThemes()).thenReturn(List.of(MusicRoundService.AD_THEME));
        when(adMedia.byTheme(MusicRoundService.AD_THEME)).thenReturn(tracks);
        MusicRoundService service = new MusicRoundService(adMedia, blobs, karaoke,
                new MusicThemePin(MusicRoundService.AD_THEME, ""));

        JSONArray songs = next(service, 6L).getJSONArray("songs");
        Set<String> campaigns = new HashSet<>();
        for (int index = 0; index < songs.length(); index++) {
            assertThat(campaigns.add(songs.getJSONObject(index).getString("campaign")))
                    .as("campagna ripetuta nel round").isTrue();
        }
        assertThat(campaigns).hasSize(5);
    }

    @Test
    void ilRoundColonneSonoreNonRipeteLaStessaOpera() {
        LocalMediaBankService soundtrackMedia = mock(LocalMediaBankService.class);
        List<LocalMediaBankService.TaggedTrack> tracks = List.of(
                soundtrackTrack("Hit 1", "Artista 1", "hit", "Opera condivisa"),
                soundtrackTrack("Hit 2", "Artista 2", "hit", "Opera condivisa"),
                soundtrackTrack("Hit 3", "Artista 3", "hit", "Opera diversa"),
                soundtrackTrack("Medium 1", "Artista 4", "medium", "Opera media 1"),
                soundtrackTrack("Medium 2", "Artista 5", "medium", "Opera media 2"),
                soundtrackTrack("Medium 3", "Artista 6", "medium", "Opera media 3"),
                soundtrackTrack("Hard 1", "Artista 7", "hard", "Opera difficile"));
        when(soundtrackMedia.musicThemes()).thenReturn(List.of(MusicRoundService.SOUNDTRACK_THEME));
        when(soundtrackMedia.byTheme(MusicRoundService.SOUNDTRACK_THEME)).thenReturn(tracks);
        MusicRoundService service = new MusicRoundService(soundtrackMedia, blobs, karaoke,
                new MusicThemePin(MusicRoundService.SOUNDTRACK_THEME, ""));

        JSONArray songs = next(service, 7L).getJSONArray("songs");
        Set<String> works = new HashSet<>();
        for (int index = 0; index < songs.length(); index++) {
            assertThat(works.add(songs.getJSONObject(index).getString("work")))
                    .as("opera ripetuta nel round").isTrue();
        }
        assertThat(works).hasSize(5);
    }

    @Test
    void quattroRoundNonRipetonoTemaNeBrano() {
        MusicRoundService service = new MusicRoundService(media, blobs, karaoke);

        Set<String> themes = new HashSet<>();
        Set<String> songs = new HashSet<>();
        List<String> artistsInRound = new ArrayList<>();

        for (int round = 1; round <= 4; round++) {
            JSONObject payload = next(service, 3L);
            assertThat(payload.getInt("round")).isEqualTo(round);
            assertThat(themes.add(payload.getString("theme")))
                    .as("tema ripetuto in partita: " + payload.getString("theme"))
                    .isTrue();

            artistsInRound.clear();
            JSONArray list = payload.getJSONArray("songs");
            for (int index = 0; index < list.length(); index++) {
                JSONObject song = list.getJSONObject(index);
                String key = QuestionHistoryService.normalize(song.getString("artist"))
                        + "|" + QuestionHistoryService.normalize(song.getString("title"));
                assertThat(songs.add(key)).as("brano ripetuto: " + key).isTrue();
                artistsInRound.add(QuestionHistoryService.normalize(song.getString("artist")));
            }
            assertThat(artistsInRound).doesNotHaveDuplicates();
        }

        assertThat(themes).hasSize(4);
        assertThat(songs).hasSize(20);
    }

    @Test
    void temiSovrappostiNonRiutilizzanoBraniGiaUsciti() {
        LocalMediaBankService overlappingMedia = mock(LocalMediaBankService.class);
        List<String> themes = List.of("Dance & disco", "Anni '70-'80");
        List<LocalMediaBankService.TaggedTrack> tracks = new ArrayList<>();
        for (String difficulty : List.of("hit", "hit", "medium", "medium", "hard")) {
            int ordinal = tracks.size();
            tracks.add(new LocalMediaBankService.TaggedTrack(
                    "Brano " + ordinal,
                    "Artista " + ordinal,
                    "1980",
                    null,
                    "/media/music/brano-" + ordinal + ".m4a",
                    "Dance & disco",
                    "Anni '70-'80",
                    "1980",
                    difficulty,
                    0,
                    "",
                    "",
                    ""));
        }
        when(overlappingMedia.musicThemes()).thenReturn(themes);
        when(overlappingMedia.byTheme("Dance & disco")).thenReturn(tracks);
        when(overlappingMedia.byEra("Anni '70-'80")).thenReturn(tracks);

        MusicRoundService service = new MusicRoundService(overlappingMedia, blobs, karaoke,
                new MusicThemePin("Dance & disco", ""));

        JSONObject first = next(service, 30L);
        String second = service.nextRoundPayload(30L);
        Set<String> songs = new HashSet<>();
        JSONArray list = first.getJSONArray("songs");
        for (int index = 0; index < list.length(); index++) {
            JSONObject song = list.getJSONObject(index);
            String key = QuestionHistoryService.normalize(song.getString("artist"))
                    + "|" + QuestionHistoryService.normalize(song.getString("title"));
            assertThat(songs.add(key)).as("brano ripetuto: " + key).isTrue();
        }

        assertThat(first.getString("theme")).isEqualTo("Dance & disco");
        assertThat(second).isNull();
        assertThat(songs).hasSize(5);
    }

    @Test
    void loStatoDellaPartitaSopravviveAlRiavvio() {
        MusicRoundService service = new MusicRoundService(media, blobs, karaoke);
        Set<String> played = new HashSet<>();
        for (int round = 1; round <= 4; round++) {
            played.add(next(service, 4L).getString("theme"));
        }

        // Nuova istanza, stesso database: il sacchetto riparte da dove era.
        MusicRoundService restarted = new MusicRoundService(media, blobs, karaoke);
        JSONObject fifth = next(restarted, 4L);

        assertThat(played).doesNotContain(fifth.getString("theme"));
        assertThat(fifth.getInt("round")).isEqualTo(5);
    }

    /**
     * M-02: i cinque brani del bonus Karaoke di una partita non compaiono mai
     * nei quattro round di Musica della stessa partita. La banca condivide 41
     * titoli, quindi la garanzia è per partita, non per file.
     */
    @Test
    void quarantaPartiteNonUsanoMaiIBraniDelKaraoke() {
        for (long gameId = 1; gameId <= 40; gameId++) {
            MusicRoundService service = new MusicRoundService(media, blobs, karaoke);
            Set<String> reserved = new HashSet<>();
            for (KaraokeService.Manche manche : karaoke.selezione(gameId)) {
                reserved.add(QuestionHistoryService.normalize(manche.artista())
                        + "|" + QuestionHistoryService.normalize(manche.titolo()));
            }

            for (int round = 1; round <= 4; round++) {
                JSONObject payload = next(service, gameId);
                JSONArray songs = payload.getJSONArray("songs");
                for (int index = 0; index < songs.length(); index++) {
                    JSONObject song = songs.getJSONObject(index);
                    String key = QuestionHistoryService.normalize(song.getString("artist"))
                            + "|" + QuestionHistoryService.normalize(song.getString("title"));
                    assertThat(reserved)
                            .as("partita " + gameId + ": brano del Karaoke in Musica: " + key)
                            .doesNotContain(key);
                }
            }
        }
    }

    @Test
    void ogniTemaDellaBancaReggeUnRound() {
        MusicRoundService service = new MusicRoundService(media, blobs, karaoke);

        assertThat(media.hasMusicThemes()).isTrue();
        assertThat(media.musicThemes()).hasSize(11);
        assertThat(service.unavailableThemes()).isEmpty();
    }

    private List<String> toList(JSONArray array) {
        List<String> values = new ArrayList<>();
        for (int index = 0; index < array.length(); index++) {
            values.add(array.getString(index));
        }
        return values;
    }

    private LocalMediaBankService.TaggedTrack adTrack(
            String title, String artist, String difficulty, String campaign) {
        return new LocalMediaBankService.TaggedTrack(title, artist, "1990", "",
                "/media/music/" + title.toLowerCase().replace(' ', '-') + ".m4a",
                MusicRoundService.AD_THEME, "Anni 90", "1990", difficulty, 0,
                "", "", campaign);
    }

    private LocalMediaBankService.TaggedTrack soundtrackTrack(
            String title, String artist, String difficulty, String work) {
        return new LocalMediaBankService.TaggedTrack(title, artist, "1990", "",
                "/media/music/" + title.toLowerCase().replace(' ', '-') + ".m4a",
                MusicRoundService.SOUNDTRACK_THEME, "Anni 90", "1990", difficulty, 0,
                work, "film", "");
    }
}
