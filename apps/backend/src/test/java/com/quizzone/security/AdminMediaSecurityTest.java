package com.quizzone.security;

import com.quizzone.reliability.DeviceSessionService;
import com.quizzone.reliability.domain.DeviceSessionEntity;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Matrice di sicurezza del pannello MEDIA: anonimo 401, telefono e TV di
 * lobby 403, TV di regia e ADMIN 200. Il controllo vive solo nella regia.
 */
class AdminMediaSecurityTest {

    private DeviceSessionService sessionsWithTvLobby(DeviceSessionEntity tv) {
        DeviceSessionService sessions = mock(DeviceSessionService.class);
        DeviceSessionEntity phone = new DeviceSessionEntity();
        phone.setGameId(7L);
        phone.setRole("REMOTE");
        phone.setPlayerName("Anna");
        DeviceSessionEntity regia = new DeviceSessionEntity();
        regia.setGameId(7L);
        regia.setRole("TV");
        regia.setRegia(true);
        DeviceSessionEntity admin = new DeviceSessionEntity();
        admin.setGameId(7L);
        admin.setRole("ADMIN");
        when(sessions.authenticate("phone-token")).thenReturn(Optional.of(phone));
        when(sessions.authenticate("tv-token")).thenReturn(Optional.of(tv));
        when(sessions.authenticate("tv-regia-token")).thenReturn(Optional.of(regia));
        when(sessions.authenticate("admin-token")).thenReturn(Optional.of(admin));
        return sessions;
    }

    private int status(SessionAuthenticationFilter filter, String method, String path, String token) throws Exception {
        var request = new MockHttpServletRequest(method, path);
        request.setServletPath(path);
        if (token != null) request.addHeader("X-Session-Token", token);
        var response = new MockHttpServletResponse();
        filter.doFilter(request, response, new MockFilterChain());
        return response.getStatus();
    }

    @Test
    void anonimoTelefonoETvDiLobbyRestanoFuori() throws Exception {
        DeviceSessionEntity tvLobby = new DeviceSessionEntity();
        tvLobby.setGameId(7L);
        tvLobby.setRole("TV");
        SessionAuthenticationFilter filter = new SessionAuthenticationFilter(sessionsWithTvLobby(tvLobby));

        for (String path : new String[] { "/admin/media/check", "/admin/media/jobs" }) {
            assertThat(status(filter, "GET", path, null)).as("anonimo " + path).isEqualTo(401);
            assertThat(status(filter, "GET", path, "phone-token")).as("telefono " + path).isEqualTo(403);
            assertThat(status(filter, "GET", path, "tv-token")).as("TV lobby " + path).isEqualTo(403);
        }
        assertThat(status(filter, "POST", "/admin/media/jobs", null)).isEqualTo(401);
        assertThat(status(filter, "POST", "/admin/media/jobs", "phone-token")).isEqualTo(403);
        assertThat(status(filter, "POST", "/admin/media/jobs", "tv-token")).isEqualTo(403);
        assertThat(status(filter, "POST", "/admin/media/jobs/cancel", "phone-token")).isEqualTo(403);
    }

    @Test
    void soloRegiaEAdminPassano() throws Exception {
        DeviceSessionEntity tvLobby = new DeviceSessionEntity();
        tvLobby.setGameId(7L);
        tvLobby.setRole("TV");
        SessionAuthenticationFilter filter = new SessionAuthenticationFilter(sessionsWithTvLobby(tvLobby));

        for (String path : new String[] { "/admin/media/check", "/admin/media/jobs" }) {
            assertThat(status(filter, "GET", path, "tv-regia-token")).as("TV regia " + path).isEqualTo(200);
            assertThat(status(filter, "GET", path, "admin-token")).as("ADMIN " + path).isEqualTo(200);
        }
        assertThat(status(filter, "POST", "/admin/media/jobs", "tv-regia-token")).isEqualTo(200);
        assertThat(status(filter, "POST", "/admin/media/jobs/cancel", "admin-token")).isEqualTo(200);
    }
}
