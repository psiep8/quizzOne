package com.quizzone.service;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.util.HashSet;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assumptions.assumeFalse;
import static org.junit.jupiter.api.Assumptions.assumeTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

/**
 * Indovina chi: quattro manche, una per ambito, da 500 punti ciascuna.
 *
 * <p>Le fonti delle foto (TMDB e Wikipedia) sono simulate: il test deve provare
 * il <b>payload</b>, non la rete. Prima dipendeva dalla voce estratta — se la
 * persona non aveva una foto su Wikipedia il test diventava rosso a caso — e
 * faceva due chiamate vere a ogni manche.</p>
 */
@SpringBootTest
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:image-blur-manche;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "game.azzardo.media.enabled=false"
})
class ImageBlurManchePayloadTest {

        @Autowired
    private QuestionBankService bank;

    @Autowired
    private LocalMediaBankService localMedia;

    @MockitoBean
    private TMDBImageService tmdbImages;

    @MockitoBean
    private CelebrityImageService celebrityImages;

    /** Foto finta con misure: la TV deve riceverle così come sono. */
    private void fotoDisponibile() {
        when(tmdbImages.getCelebrityImageUrl(any())).thenReturn(null);
        when(celebrityImages.summary(any())).thenReturn(Optional.of(
                new CelebrityImageService.WikiSummary(
                        "https://example.test/volto.jpg", "attrice", "biografia", 640, 480)));
    }

    /** Nessuna fonte ha la foto: resta il segnaposto con l'iniziale. */
    private void fotoAssente() {
        when(tmdbImages.getCelebrityImageUrl(any())).thenReturn(null);
        when(celebrityImages.summary(any())).thenReturn(Optional.empty());
    }

    /**
     * N-20: ogni persona ha un solo ambito primario e la manche usa quello.
     *
     * <p>Senza l'indice media (come in CI) la vecchia selezione perdeva
     * l'ambito e pescava chiunque: Beyoncé poteva finire nella manche 1. Il
     * payload deve dichiarare l'ambito reale della persona, non la posizione.</p>
     */
    @Test
    void ogniMancheUsaLAmbitoPrimarioDellaPersona() {
        fotoDisponibile();

        for (int giro = 0; giro < 12; giro++) {
            JSONObject payload = new JSONObject(
                    bank.generateQuestionJson("CELEBRITÀ", "IMAGE_BLUR", "facile"));
            JSONArray manches = payload.getJSONArray("manches");

            for (int index = 0; index < manches.length(); index++) {
                JSONObject manche = manches.getJSONObject(index);
                String persona = manche.getString("correctAnswer");
                int atteso = localMedia.ambito(persona).orElseThrow();

                assertThat(manche.getInt("ambito"))
                        .as("ambito reale di %s nella manche %s", persona, index + 1)
                        .isEqualTo(atteso);
                assertThat(atteso)
                        .as("una persona per ambito, senza sconfinamenti")
                        .isEqualTo(index + 1);
            }
        }
    }

    @Test
    void quattroMancheConAmbitiEPuntiPieni() {
        fotoDisponibile();
        JSONObject payload = new JSONObject(
                bank.generateQuestionJson("CELEBRITÀ", "IMAGE_BLUR", "facile"));

        JSONArray manches = payload.getJSONArray("manches");
        assertThat(manches.length()).as("quattro manche").isEqualTo(4);
        assertThat(payload.getInt("totalManches")).isEqualTo(4);

        int[] expectedPoints = { 500, 500, 500, 500 };
        Set<String> categories = new HashSet<>();
        Set<String> answers = new HashSet<>();
        for (int index = 0; index < manches.length(); index++) {
            JSONObject manche = manches.getJSONObject(index);
            assertThat(manche.getInt("manche")).as("indice manche").isEqualTo(index + 1);
            assertThat(manche.getInt("points")).as("punti manche %s", index + 1)
                    .isEqualTo(expectedPoints[index]);
            assertThat(manche.getString("categoryLabel")).as("ambito manche %s", index + 1)
                    .isNotBlank();
            assertThat(manche.getString("correctAnswer")).as("risposta manche %s", index + 1)
                    .isNotBlank();
            assertThat(manche.getBoolean("imageFallback")).as("niente segnaposto manche %s", index + 1)
                    .isFalse();
            // Le misure servono alla TV per riservare la cornice prima del
            // caricamento: devono esserci sempre, zero quando non si sanno.
            assertThat(manche.has("imageWidth")).as("misure manche %s", index + 1).isTrue();
            if (localMedia.hasPeople()) {
                // La banca volti locale vince sulle fonti remote simulate.
                assertThat(manche.getString("imageUrl")).as("foto locale manche %s", index + 1)
                        .startsWith("/media/people/");
                assertThat(manche.getInt("imageWidth")).as("misure ignote manche %s", index + 1)
                        .isZero();
                assertThat(manche.getInt("imageHeight")).as("misure ignote manche %s", index + 1)
                        .isZero();
            } else {
                assertThat(manche.getString("imageUrl")).as("foto manche %s", index + 1)
                        .isEqualTo("https://example.test/volto.jpg");
                assertThat(manche.getInt("imageWidth")).isEqualTo(640);
                assertThat(manche.getInt("imageHeight")).isEqualTo(480);
            }

            categories.add(manche.getString("categoryLabel"));
            answers.add(manche.getString("correctAnswer"));
        }

        assertThat(categories).as("un ambito diverso per manche").hasSize(4);
        assertThat(answers).as("quattro persone diverse").hasSize(4);
        assertThat(expectedPoints[0] + expectedPoints[1] + expectedPoints[2] + expectedPoints[3])
                .as("il round vale 2000 punti")
                .isEqualTo(2000);
    }

    /**
     * La regola dichiarata: senza foto la domanda resta giocabile e la TV mostra
     * il segnaposto con l'iniziale. Prima il test pretendeva una foto sempre e
     * falliva quando la persona estratta non ne aveva una.
     */
    @Test
    void senzaFotoIlPayloadDiceSegnapostoEMisureZero() {
        // Con la banca volti installata ogni manche ha la sua foto; il
        // segnaposto resta la regola di un clone pulito, senza media.
        assumeFalse(localMedia.hasPeople(), "banca volti locale presente");
        fotoAssente();
        JSONObject payload = new JSONObject(
                bank.generateQuestionJson("CELEBRITÀ", "IMAGE_BLUR", "facile"));

        JSONArray manches = payload.getJSONArray("manches");
        for (int index = 0; index < manches.length(); index++) {
            JSONObject manche = manches.getJSONObject(index);
            assertThat(manche.getString("imageUrl")).as("foto manche %s", index + 1).isBlank();
            assertThat(manche.getBoolean("imageFallback")).as("segnaposto manche %s", index + 1).isTrue();
            assertThat(manche.getInt("imageWidth")).as("larghezza manche %s", index + 1).isZero();
            assertThat(manche.getInt("imageHeight")).as("altezza manche %s", index + 1).isZero();
            assertThat(manche.getString("correctAnswer")).as("risposta manche %s", index + 1).isNotBlank();
        }
    }

    /**
     * BUG-INDOVINA-01: con i volti installati nessuna manche può restare senza
     * foto. Prima il pool comprendeva le 209 persone senza immagine (tutto
     * l'ambito 1) e la TV mostrava «IMMAGINE NON DISPONIBILE».
     */
    @Test
    void conLaBancaVoltiOgniMancheHaLaSuaFoto() {
        assumeTrue(localMedia.hasPeople(), "banca volti locale assente");
        for (int giro = 0; giro < 12; giro++) {
            JSONObject payload = new JSONObject(
                    bank.generateQuestionJson("CELEBRITÀ", "IMAGE_BLUR", "facile"));
            JSONArray manches = payload.getJSONArray("manches");
            for (int index = 0; index < manches.length(); index++) {
                JSONObject manche = manches.getJSONObject(index);
                String persona = manche.getString("correctAnswer");
                assertThat(manche.getBoolean("imageFallback"))
                        .as("segnaposto in manche %s (%s)", index + 1, persona)
                        .isFalse();
                assertThat(manche.getString("imageUrl"))
                        .as("foto locale di %s", persona)
                        .startsWith("/media/people/");
            }
        }
    }

    @Test
    void laChiavediDeduplicaCopreTutteLeManche() {
        fotoDisponibile();
        JSONObject first = new JSONObject(
                bank.generateQuestionJson("CELEBRITÀ", "IMAGE_BLUR", "facile"));
        JSONObject changed = new JSONObject(first.toString());
        changed.getJSONArray("manches").getJSONObject(1).put("points", 123);

        assertThat(QuestionBankService.payloadDedupeKey(first.toString()))
                .as("lo stesso pacchetto è idempotente")
                .isEqualTo(QuestionBankService.payloadDedupeKey(first.toString()));
        assertThat(QuestionBankService.payloadDedupeKey(first.toString()))
                .as("due pacchetti con manche diverse non collidono")
                .isNotEqualTo(QuestionBankService.payloadDedupeKey(changed.toString()));
    }
}
