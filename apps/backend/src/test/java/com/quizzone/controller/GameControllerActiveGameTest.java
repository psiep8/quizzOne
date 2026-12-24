package com.quizzone.controller;

import com.quizzone.domain.game.Game;
import com.quizzone.domain.game_round.GameRound;
import com.quizzone.reliability.ButtonTestService;
import com.quizzone.reliability.DeviceSessionService;
import com.quizzone.reliability.GameStateService;
import com.quizzone.reliability.IdempotencyService;
import com.quizzone.reliability.RoundScoreService;
import com.quizzone.reliability.ScoreboardService;
import com.quizzone.reliability.StateBlobService;
import com.quizzone.repository.GameRepository;
import com.quizzone.repository.GameRoundRepository;
import com.quizzone.service.BombaService;
import com.quizzone.service.CacciaService;
import com.quizzone.service.GameService;
import com.quizzone.service.PartyGameService;
import com.quizzone.service.QuestionBankService;
import com.quizzone.service.QuestionHistoryService;
import com.quizzone.service.QuestionPoolService;
import com.quizzone.service.SimpleRoundService;
import com.quizzone.service.UltimaSpiaggiaLevelService;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * La TV ricaricata a metà serata non deve saltare a una lobby nuova: se c'è un
 * round in corso, `/games/active` restituisce quella partita.
 */
class GameControllerActiveGameTest {

    private final GameRepository gameRepo = mock(GameRepository.class);
    private final GameStateService gameState = mock(GameStateService.class);

    private GameController controller() {
        return controller(mock(GameRoundRepository.class), mock(QuestionBankService.class),
                mock(RoundScoreService.class));
    }

    private GameController controller(GameRoundRepository gameRounds, QuestionBankService questionBank,
            RoundScoreService roundScores) {
        return new GameController(
                gameRepo,
                gameRounds,
                mock(SimpleRoundService.class),
                mock(GameService.class),
                questionBank,
                mock(SimpMessagingTemplate.class),
                mock(QuestionHistoryService.class),
                mock(QuestionPoolService.class),
                mock(PartyGameService.class),
                gameState,
                mock(IdempotencyService.class),
                mock(UltimaSpiaggiaLevelService.class),
                mock(BombaService.class),
                mock(CacciaService.class),
                mock(StateBlobService.class),
                mock(ScoreboardService.class),
                roundScores,
                mock(DeviceSessionService.class),
                mock(ButtonTestService.class));
    }

    @Test
    void conUnRoundInCorsoLaTvRestaSullaPartitaInCorso() {
        Game newest = mock(Game.class);
        when(newest.getId()).thenReturn(3L);
        when(gameRepo.findTopByOrderByIdDesc()).thenReturn(Optional.of(newest));
        when(gameState.latestRunningGameId()).thenReturn(Optional.of(2L));
        when(gameRepo.existsById(2L)).thenReturn(true);

        Map<String, Object> out = controller().activeGame(2L);

        assertThat(out.get("gameId")).isEqualTo(2L);
    }

    @Test
    void unaTvNuovaSenzaMemoriaSiRiagganciaAlRoundInCorso() {
        Game newest = mock(Game.class);
        when(newest.getId()).thenReturn(3L);
        when(gameRepo.findTopByOrderByIdDesc()).thenReturn(Optional.of(newest));
        when(gameState.latestRunningGameId()).thenReturn(Optional.of(2L));
        when(gameRepo.existsById(2L)).thenReturn(true);

        assertThat(controller().activeGame(null).get("gameId")).isEqualTo(2L);
    }

    @Test
    void unaPartitaNuovaNonEreditaIlRoundRimastoApertoDaPrima() {
        Game newest = mock(Game.class);
        when(newest.getId()).thenReturn(3L);
        when(gameRepo.findTopByOrderByIdDesc()).thenReturn(Optional.of(newest));
        when(gameState.latestRunningGameId()).thenReturn(Optional.of(2L));
        when(gameRepo.existsById(2L)).thenReturn(true);

        assertThat(controller().activeGame(3L).get("gameId")).isEqualTo(3L);
    }

    @Test
    void senzaRoundInCorsoPrendeLaPartitaPiuRecente() {
        Game newest = mock(Game.class);
        when(newest.getId()).thenReturn(3L);
        when(gameRepo.findTopByOrderByIdDesc()).thenReturn(Optional.of(newest));
        when(gameState.latestRunningGameId()).thenReturn(Optional.empty());

        assertThat(controller().activeGame(3L).get("gameId")).isEqualTo(3L);
    }

    @Test
    void seLaPartitaInCorsoNonEscePiuRipiegaSullUltima() {
        Game newest = mock(Game.class);
        when(newest.getId()).thenReturn(3L);
        when(gameRepo.findTopByOrderByIdDesc()).thenReturn(Optional.of(newest));
        when(gameState.latestRunningGameId()).thenReturn(Optional.of(2L));
        when(gameRepo.existsById(2L)).thenReturn(false);

        assertThat(controller().activeGame(2L).get("gameId")).isEqualTo(3L);
    }

    @Test
    void rigiocaRoundAzzeraIRoundDalPuntoDiRiapertura() {
        GameRoundRepository gameRounds = mock(GameRoundRepository.class);
        QuestionBankService questionBank = mock(QuestionBankService.class);
        RoundScoreService roundScores = mock(RoundScoreService.class);
        Game game = mock(Game.class);
        when(gameRepo.findById(7L)).thenReturn(Optional.of(game));
        when(questionBank.musicPayload(7L)).thenReturn("{\"type\":\"MUSIC\"}");
        when(gameRounds.save(any(GameRound.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(gameState.startRound(anyLong(), anyString(), anyInt(), anyString(), anyString()))
                .thenReturn(new GameStateService.Change(1L, 1L, "evt-1"));

        GameRound saved = controller(gameRounds, questionBank, roundScores)
                .generateAiRound(7L, "Musica", "MUSIC", "medio", 5, 4);

        assertThat(saved.getRoundIndex()).isEqualTo(4);
        assertThat(saved.getRoundStartId()).isEqualTo("evt-1");
        verify(gameRounds).deleteByGameIdAndRoundIndexGreaterThanEqual(7L, 4);
        verify(roundScores).forgetFrom(7L, 4);
        verify(gameState).forgetBonusAct(7L);
        verify(gameRounds).save(any(GameRound.class));
        verify(gameState).startRound(eq(7L), eq("MUSIC"), eq(4), eq("g7-r4"), anyString());
    }

    @Test
    void seLaGenerazioneFallisceNonCancellaIRoundEsistenti() {
        GameRoundRepository gameRounds = mock(GameRoundRepository.class);
        QuestionBankService questionBank = mock(QuestionBankService.class);
        RoundScoreService roundScores = mock(RoundScoreService.class);
        when(questionBank.musicPayload(7L)).thenThrow(new IllegalStateException("banca vuota"));

        assertThatThrownBy(() -> controller(gameRounds, questionBank, roundScores)
                .generateAiRound(7L, "Musica", "MUSIC", "medio", 5, 4))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("banca vuota");

        verify(gameRounds, never()).deleteByGameIdAndRoundIndexGreaterThanEqual(anyLong(), anyInt());
        verify(roundScores, never()).forgetFrom(anyLong(), anyInt());
        verify(gameState, never()).forgetBonusAct(anyLong());
    }
}
