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
    void leRotteDelFrontendSiApronoSenzaSessioneAncheSuCacciaESelfie() throws Exception {
        var filter = new SessionAuthenticationFilter(mock(DeviceSessionService.class));
        for (String path : new String[] {
                "/audio", "/crediti", "/sette-e-mezzo", "/caccia", "/caccia/play", "/caccia/prova",
                "/selfie", "/selfie-tv", "/poster", "/diplomi", "/demo/prova", "/attesa-demo"
        }) {
            var request = new MockHttpServletRequest("GET", path);
            request.setServletPath(path);
            var response = new MockHttpServletResponse();
            var chain = new MockFilterChain();

            filter.doFilter(request, response, chain);

            assertThat(response.getStatus()).as(path).isEqualTo(200);
            assertThat(chain.getRequest()).as(path + " apre il frontend senza sessione").isNotNull();
        }

        // Solo la lettura: un POST sulla stessa rotta resta chiuso.
        var post = new MockHttpServletRequest("POST", "/caccia");
        post.setServletPath("/caccia");
        var postResponse = new MockHttpServletResponse();
        filter.doFilter(post, postResponse, new MockFilterChain());
        assertThat(postResponse.getStatus()).isEqualTo(401);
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
    void laTvDellaLobbyLeggeLaCacciaMaNonNeScriveLaClassifica() throws Exception {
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

        // Uno schermo di lobby non può sovrascrivere la classifica della caccia.
        var scoreboard = new MockHttpServletRequest("POST", "/games/7/caccia/scoreboard");
        scoreboard.setServletPath("/games/7/caccia/scoreboard");
        scoreboard.addHeader("X-Session-Token", "tv-token");
        var scoreboardResponse = new MockHttpServletResponse();
        filter.doFilter(scoreboard, scoreboardResponse, new MockFilterChain());
        assertThat(scoreboardResponse.getStatus()).isEqualTo(403);

        var start = new MockHttpServletRequest("POST", "/games/7/caccia/start");
        start.setServletPath("/games/7/caccia/start");
        start.addHeader("X-Session-Token", "tv-token");
        var startResponse = new MockHttpServletResponse();
        filter.doFilter(start, startResponse, new MockFilterChain());
        assertThat(startResponse.getStatus()).isEqualTo(403);
    }

    @Test
    void laTvDiRegiaScriveCheckpointBonusEClassificaCaccia() throws Exception {
        DeviceSessionService sessions = mock(DeviceSessionService.class);
        DeviceSessionEntity tv = new DeviceSessionEntity();
        tv.setGameId(7L);
        tv.setRole("TV");
        tv.setRegia(true);
        when(sessions.authenticate("tv-token")).thenReturn(Optional.of(tv));
        var filter = new SessionAuthenticationFilter(sessions);

        for (String path : new String[] { "tv-state", "bonus-state", "caccia/scoreboard" }) {
            var request = new MockHttpServletRequest("POST", "/games/7/" + path);
            request.setServletPath("/games/7/" + path);
            request.addHeader("X-Session-Token", "tv-token");
            var response = new MockHttpServletResponse();
            filter.doFilter(request, response, new MockFilterChain());
            assertThat(response.getStatus()).as(path).isEqualTo(200);
        }
    }

    @Test
    void laTvDellaLobbyNonScriveCheckpointNeStatoBonus() throws Exception {
        DeviceSessionService sessions = mock(DeviceSessionService.class);
        DeviceSessionEntity tv = new DeviceSessionEntity();
        tv.setGameId(7L);
        tv.setRole("TV");
        when(sessions.authenticate("tv-token")).thenReturn(Optional.of(tv));
        var filter = new SessionAuthenticationFilter(sessions);

        for (String path : new String[] { "tv-state", "bonus-state", "sette-mezzo-state" }) {
            var request = new MockHttpServletRequest("POST", "/games/7/" + path);
            request.setServletPath("/games/7/" + path);
            request.addHeader("X-Session-Token", "tv-token");
            var response = new MockHttpServletResponse();
            filter.doFilter(request, response, new MockFilterChain());
            assertThat(response.getStatus()).as(path).isEqualTo(403);
        }
        // Aprire un round resta cosa della regia.
        var round = new MockHttpServletRequest("POST", "/games/7/round");
        round.setServletPath("/games/7/round");
        round.addHeader("X-Session-Token", "tv-token");
        var roundResponse = new MockHttpServletResponse();
        filter.doFilter(round, roundResponse, new MockFilterChain());
        assertThat(roundResponse.getStatus()).isEqualTo(403);

        // La lettura e la presenza restano aperte alla lobby.
        var sync = new MockHttpServletRequest("GET", "/games/7/sync");
        sync.setServletPath("/games/7/sync");
        sync.addHeader("X-Session-Token", "tv-token");
        var syncResponse = new MockHttpServletResponse();
        filter.doFilter(sync, syncResponse, new MockFilterChain());
        assertThat(syncResponse.getStatus()).isEqualTo(200);
    }

    @Test
    void laFotoSiLeggeSenzaSessioneMaIlPercorsoSulDiscoNo() throws Exception {
        DeviceSessionService sessions = mock(DeviceSessionService.class);
        DeviceSessionEntity phone = new DeviceSessionEntity();
        phone.setGameId(7L);
        phone.setRole("REMOTE");
        phone.setPlayerName("Anna");
        when(sessions.authenticate("phone-token")).thenReturn(Optional.of(phone));
        DeviceSessionEntity regia = new DeviceSessionEntity();
        regia.setGameId(7L);
        regia.setRole("TV");
        regia.setRegia(true);
        when(sessions.authenticate("tv-token")).thenReturn(Optional.of(regia));
        var filter = new SessionAuthenticationFilter(sessions);

        var file = new MockHttpServletRequest("GET", "/games/7/photos/anna/file");
        file.setServletPath("/games/7/photos/anna/file");
        var fileResponse = new MockHttpServletResponse();
        filter.doFilter(file, fileResponse, new MockFilterChain());
        assertThat(fileResponse.getStatus()).isEqualTo(200);

        var path = new MockHttpServletRequest("GET", "/games/7/photos/anna/path");
        path.setServletPath("/games/7/photos/anna/path");
        var pathResponse = new MockHttpServletResponse();
        filter.doFilter(path, pathResponse, new MockFilterChain());
        assertThat(pathResponse.getStatus()).isEqualTo(401);

        var pathPhone = new MockHttpServletRequest("GET", "/games/7/photos/anna/path");
        pathPhone.setServletPath("/games/7/photos/anna/path");
        pathPhone.addHeader("X-Session-Token", "phone-token");
        var pathPhoneResponse = new MockHttpServletResponse();
        filter.doFilter(pathPhone, pathPhoneResponse, new MockFilterChain());
        assertThat(pathPhoneResponse.getStatus()).isEqualTo(403);

        var pathRegia = new MockHttpServletRequest("GET", "/games/7/photos/anna/path");
        pathRegia.setServletPath("/games/7/photos/anna/path");
        pathRegia.addHeader("X-Session-Token", "tv-token");
        var pathRegiaResponse = new MockHttpServletResponse();
        filter.doFilter(pathRegia, pathRegiaResponse, new MockFilterChain());
        assertThat(pathRegiaResponse.getStatus()).isEqualTo(200);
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
