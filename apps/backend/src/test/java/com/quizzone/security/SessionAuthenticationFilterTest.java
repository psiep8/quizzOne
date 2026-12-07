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

class SessionAuthenticationFilterTest {

    @Test
    void healthIsPublicWithoutSession() throws Exception {
        var filter = new SessionAuthenticationFilter(mock(DeviceSessionService.class));
        var request = new MockHttpServletRequest("GET", "/health");
        request.setServletPath("/health");
        var response = new MockHttpServletResponse();
        var chain = new MockFilterChain();

        filter.doFilter(request, response, chain);

        assertThat(response.getStatus()).isEqualTo(200);
        assertThat(chain.getRequest()).as("la richiesta supera il filtro").isNotNull();
    }

    @Test
    void ilLinkCortoDelTelefonoRestaPubblico() throws Exception {
        var filter = new SessionAuthenticationFilter(mock(DeviceSessionService.class));
        var request = new MockHttpServletRequest("GET", "/p/1");
        request.setServletPath("/p/1");
        var response = new MockHttpServletResponse();
        var chain = new MockFilterChain();

        filter.doFilter(request, response, chain);

        assertThat(response.getStatus()).isEqualTo(200);
        assertThat(chain.getRequest()).as("il link /p/1 apre il frontend senza sessione").isNotNull();
    }

    @Test
    void ilTelefonoLeggeSoloLaPropriaCaccia() throws Exception {
        DeviceSessionService sessions = mock(DeviceSessionService.class);
        DeviceSessionEntity phone = new DeviceSessionEntity();
        phone.setGameId(7L);
        phone.setRole("REMOTE");
        phone.setPlayerName("Anna");
        when(sessions.authenticate("phone-token")).thenReturn(Optional.of(phone));
        var filter = new SessionAuthenticationFilter(sessions);

        var own = new MockHttpServletRequest("GET", "/games/7/caccia/state");
        own.setServletPath("/games/7/caccia/state");
        own.addHeader("X-Session-Token", "phone-token");
        own.addParameter("player", "Anna");
        var ownResponse = new MockHttpServletResponse();
        var ownChain = new MockFilterChain();
        filter.doFilter(own, ownResponse, ownChain);
        assertThat(ownResponse.getStatus()).isEqualTo(200);
        assertThat(ownChain.getRequest()).isNotNull();

        var other = new MockHttpServletRequest("GET", "/games/7/caccia/state");
        other.setServletPath("/games/7/caccia/state");
        other.addHeader("X-Session-Token", "phone-token");
        other.addParameter("player", "Bruno");
        var otherResponse = new MockHttpServletResponse();
        filter.doFilter(other, otherResponse, new MockFilterChain());
        assertThat(otherResponse.getStatus()).isEqualTo(403);
    }

    @Test
    void laTvDellaLobbySalvaSoloLaClassificaDellaCaccia() throws Exception {
        DeviceSessionService sessions = mock(DeviceSessionService.class);
        DeviceSessionEntity tv = new DeviceSessionEntity();
        tv.setGameId(7L);
        tv.setRole("TV");
        when(sessions.authenticate("tv-token")).thenReturn(Optional.of(tv));
        var filter = new SessionAuthenticationFilter(sessions);

        var state = new MockHttpServletRequest("GET", "/games/7/caccia/state");
        state.setServletPath("/games/7/caccia/state");
        state.addHeader("X-Session-Token", "tv-token");
        var stateResponse = new MockHttpServletResponse();
        filter.doFilter(state, stateResponse, new MockFilterChain());
        assertThat(stateResponse.getStatus()).isEqualTo(200);

        var scoreboard = new MockHttpServletRequest("POST", "/games/7/caccia/scoreboard");
        scoreboard.setServletPath("/games/7/caccia/scoreboard");
        scoreboard.addHeader("X-Session-Token", "tv-token");
        var scoreboardResponse = new MockHttpServletResponse();
        filter.doFilter(scoreboard, scoreboardResponse, new MockFilterChain());
        assertThat(scoreboardResponse.getStatus()).isEqualTo(200);

        var start = new MockHttpServletRequest("POST", "/games/7/caccia/start");
        start.setServletPath("/games/7/caccia/start");
        start.addHeader("X-Session-Token", "tv-token");
        var startResponse = new MockHttpServletResponse();
        filter.doFilter(start, startResponse, new MockFilterChain());
        assertThat(startResponse.getStatus()).isEqualTo(403);
    }

    @Test
    void otherRegiaRoutesStillNeedASession() throws Exception {
        var filter = new SessionAuthenticationFilter(mock(DeviceSessionService.class));
        var request = new MockHttpServletRequest("GET", "/health/segreto");
        request.setServletPath("/health/segreto");
        var response = new MockHttpServletResponse();

        filter.doFilter(request, response, new MockFilterChain());

        assertThat(response.getStatus()).isEqualTo(401);
    }
}
