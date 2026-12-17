package com.quizzone.controller;

import com.quizzone.reliability.domain.DeviceSessionEntity;
import com.quizzone.service.MediaCheckService;
import com.quizzone.service.MediaJobService;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class AdminMediaControllerTest {

    private final MediaCheckService check = mock(MediaCheckService.class);
    private final MediaJobService jobs = mock(MediaJobService.class);
    private final AdminMediaController controller = new AdminMediaController(check, jobs);

    private DeviceSessionEntity session(String role, boolean regia) {
        DeviceSessionEntity entity = new DeviceSessionEntity();
        entity.setGameId(1L);
        entity.setRole(role);
        entity.setRegia(regia);
        return entity;
    }

    private DeviceSessionEntity admin() {
        return session("ADMIN", false);
    }

    @Test
    void ilControlloRispondeConStatoECacheBreve() {
        MediaCheckService.Result running = MediaCheckService.Result.running();
        when(check.check(false, false)).thenReturn(running);
        MockHttpServletResponse response = new MockHttpServletResponse();

        ResponseEntity<Object> result = controller.check(false, false, admin(), response);

        assertThat(result.getStatusCode().value()).isEqualTo(200);
        assertThat(result.getBody()).isSameAs(running);
        assertThat(response.getHeader("Cache-Control")).contains("max-age=2");
    }

    @Test
    void ilControlloSoloRegia() {
        assertThatThrownBy(() -> controller.check(false, false, null, new MockHttpServletResponse()))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode().value()).isEqualTo(401));
        assertThatThrownBy(() -> controller.check(false, false, session("REMOTE", false), new MockHttpServletResponse()))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode().value()).isEqualTo(403));
        assertThatThrownBy(() -> controller.check(false, false, session("TV", false), new MockHttpServletResponse()))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode().value()).isEqualTo(403));
    }

    @Test
    void parteSoloUnLavoroDellaListaFissa() {
        List<MediaJobService.JobDef> fixed = List.of(new MediaJobService.JobDef("karaoke-testi", "Testi", "npm run karaoke:testi"));
        when(jobs.status()).thenReturn(new MediaJobService.Status(true, true, true, null, "IDLE", null,
                fixed, List.of()));
        MediaJobService.Status started = new MediaJobService.Status(true, true, true, "karaoke-testi", "RUNNING", null,
                fixed, List.of());
        when(jobs.start("karaoke-testi")).thenReturn(started);

        ResponseEntity<Object> ok = controller.start(Map.of("id", "karaoke-testi"), admin());
        assertThat(ok.getStatusCode().value()).isEqualTo(200);
        assertThat(ok.getBody()).isSameAs(started);

        assertThatThrownBy(() -> controller.start(Map.of("id", "comando-libero"), admin()))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode().value()).isEqualTo(400));
        assertThatThrownBy(() -> controller.start(Map.of("id", "karaoke-testi", "args", "x"), admin()))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode().value()).isEqualTo(400));
    }

    @Test
    void lavoriNonDisponibiliInCloudOSenzaNode() {
        MediaJobService.Status unavailable = new MediaJobService.Status(false, false, true, null, "IDLE", null,
                List.of(), List.of());
        when(jobs.status()).thenReturn(unavailable);

        ResponseEntity<Object> listed = controller.jobs(admin());
        assertThat(listed.getStatusCode().value()).isEqualTo(200);
        assertThat(listed.getBody()).isSameAs(unavailable);

        assertThatThrownBy(() -> controller.start(Map.of("id", "karaoke-testi"), admin()))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode().value()).isEqualTo(403));
    }
}
