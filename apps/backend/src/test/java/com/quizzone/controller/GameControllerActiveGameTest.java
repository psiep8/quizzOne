package com.quizzone.controller;

import com.quizzone.domain.game.Game;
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
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * La TV ricaricata a metà serata non deve saltare a una lobby nuova: se c'è un
 * round in corso, `/games/active` restituisce quella partita.
 */
class GameControllerActiveGameTest {

    private final GameRepository gameRepo = mock(GameRepository.class);
    private final GameStateService gameState = mock(GameStateService.class);

    private GameController controller() {
        return new GameController(
                gameRepo,
                mock(GameRoundRepository.class),
                mock(SimpleRoundService.class),
                mock(GameService.class),
                mock(QuestionBankService.class),
                mock(SimpMessagingTemplate.class),
                mock(QuestionHistoryService.class),
                mock(QuestionPoolService.class),
                mock(PartyGameService.class),
                gameState,
                mock(IdempotencyService.class),
                mock(UltimaSpiaggiaLevelService.class),
                mock(BombaService.class),
                mock(StateBlobService.class),
                mock(ScoreboardService.class),
                mock(RoundScoreService.class),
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
}
