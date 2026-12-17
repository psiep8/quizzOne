package com.quizzone.controller;

import com.quizzone.reliability.ScoreboardService;
import com.quizzone.reliability.domain.DeviceSessionEntity;
import com.quizzone.service.CacciaGeocoderService;
import com.quizzone.service.CacciaMapSettingsService;
import com.quizzone.service.CacciaService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class CacciaScoreboardAccessTest {

    private final CacciaService caccia = mock(CacciaService.class);
    private final ScoreboardService scoreboard = mock(ScoreboardService.class);
    private final CacciaController controller = new CacciaController(
            caccia, mock(CacciaMapSettingsService.class), mock(CacciaGeocoderService.class), scoreboard);

    @Test
    void laTvDiRegiaScriveLaClassificaDellaCaccia() {
        when(caccia.scoreboardEntries(7L)).thenReturn(List.of());
        when(scoreboard.save(7L, List.of())).thenReturn(0);

        Map<String, Object> result = controller.scoreboard(7L, tv(7L, true));

        assertThat(result).containsEntry("saved", 0).containsEntry("gameId", 7L);
    }

    @Test
    void laTvDiLobbyNonPuoScrivereLaClassificaDellaCaccia() {
        assertThatThrownBy(() -> controller.scoreboard(7L, tv(7L, false)))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> assertThat(((ResponseStatusException) error).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void laRegiaAdminPuoAncoraScrivereLaClassificaDellaCaccia() {
        when(caccia.scoreboardEntries(7L)).thenReturn(List.of());
        when(scoreboard.save(7L, List.of())).thenReturn(0);
        DeviceSessionEntity admin = new DeviceSessionEntity();
        admin.setGameId(7L);
        admin.setRole("ADMIN");

        Map<String, Object> result = controller.scoreboard(7L, admin);

        assertThat(result).containsEntry("saved", 0);
    }

    private DeviceSessionEntity tv(long gameId, boolean regia) {
        DeviceSessionEntity session = new DeviceSessionEntity();
        session.setGameId(gameId);
        session.setRole("TV");
        session.setRegia(regia);
        return session;
    }
}
