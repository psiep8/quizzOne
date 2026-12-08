package com.quizzone.service;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;
import java.util.OptionalInt;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * BUG-INDOVINA-01 — la guardia del pool, provata davvero.
 *
 * <p>Il test sul payload passa anche senza guardia finché la banca volti copre
 * tutti: qui la banca è finta e contiene una persona senza foto nello stesso
 * ambito di una che ce l'ha. Senza il filtro in {@code celebrityPayload} quella
 * persona esce in circa metà dei giri; con il filtro non esce mai.</p>
 */
class CelebrityPhotoGuardTest {

    private static final String SENZA_FOTO = "Senza Foto";

    /** Banca finta: quattro volti per i quattro ambiti e un quinto senza foto. */
    private static LocalMediaBankService bancaConUnVoltoMancante() {
        LocalMediaBankService local = mock(LocalMediaBankService.class);
        when(local.hasPeople()).thenReturn(true);
        when(local.namesWithClues()).thenReturn(List.of(
                "Foto Uno", "Foto Due", "Foto Tre", "Foto Quattro", SENZA_FOTO));
        when(local.ambito("Foto Uno")).thenReturn(OptionalInt.of(1));
        when(local.ambito(SENZA_FOTO)).thenReturn(OptionalInt.of(1));
        when(local.ambito("Foto Due")).thenReturn(OptionalInt.of(2));
        when(local.ambito("Foto Tre")).thenReturn(OptionalInt.of(3));
        when(local.ambito("Foto Quattro")).thenReturn(OptionalInt.of(4));
        when(local.clues(anyString())).thenReturn(List.of(
                new LocalMediaBankService.Clue("ampio", "un indizio", "fonte", "professione"),
                new LocalMediaBankService.Clue("ampio", "un indizio", "fonte", "epoca"),
                new LocalMediaBankService.Clue("specifico", "un indizio", "fonte", "carriera"),
                new LocalMediaBankService.Clue("specifico", "un indizio", "fonte", "dettaglio")));
        when(local.person(anyString())).thenAnswer(call -> {
            String nome = (String) call.getArgument(0);
            if (SENZA_FOTO.equals(nome)) return Optional.empty();
            return Optional.of(new LocalMediaBankService.Person(
                    nome,
                    "/media/people/" + nome.toLowerCase().replace(' ', '-') + ".jpg",
                    "descrizione",
                    "estratto",
                    "Storia"));
        });
        when(local.url(anyString())).thenAnswer(call -> call.getArgument(0));
        return local;
    }

    @Test
    void conLaBancaVoltiNonSceglieMaiUnaPersonaSenzaFoto() {
        QuestionBankService bank = new QuestionBankService(
                mock(TMDBImageService.class),
                mock(AppleMusicCuratorService.class),
                mock(CelebrityImageService.class),
                mock(AzzardoMediaService.class),
                bancaConUnVoltoMancante(),
                mock(MusicRoundService.class));

        for (int giro = 0; giro < 200; giro++) {
            JSONObject payload = new JSONObject(
                    bank.generateQuestionJson("CELEBRITÀ", "IMAGE_BLUR", "facile"));
            JSONArray manches = payload.getJSONArray("manches");
            assertThat(manches.length()).as("giro %s", giro + 1).isEqualTo(4);
            for (int index = 0; index < manches.length(); index++) {
                JSONObject manche = manches.getJSONObject(index);
                assertThat(manche.getString("correctAnswer"))
                        .as("giro %s, manche %s", giro + 1, index + 1)
                        .isNotEqualTo(SENZA_FOTO);
                assertThat(manche.getBoolean("imageFallback"))
                        .as("segnaposto in giro %s, manche %s", giro + 1, index + 1)
                        .isFalse();
            }
        }
    }
}
