package com.quizzone.security;

import com.quizzone.reliability.domain.DeviceSessionEntity;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.assertj.core.api.Assertions.assertThat;

class RestRateLimitFilterTest {

    private long now = 0;
    private final RateLimitProperties props = new RateLimitProperties();
    private final RateLimitService limits = new RateLimitService(props, () -> now);
    private final RestRateLimitFilter filter = new RestRateLimitFilter(limits);

    @Test
    void oltreLoScattoRisponde429SenzaArrivareAlController() throws Exception {
        props.setRestBurst(2);
        props.setRestRefillPerSecond(1);

        for (int i = 0; i < 2; i++) {
            MockFilterChain chain = new MockFilterChain();
            MockHttpServletResponse response = new MockHttpServletResponse();
            filter.doFilter(authenticated("POST", "/games/7/tv-state", "tv-token"), response, chain);
            assertThat(response.getStatus()).isEqualTo(200);
            assertThat(chain.getRequest()).isNotNull();
        }

        MockFilterChain chain = new MockFilterChain();
        MockHttpServletResponse response = new MockHttpServletResponse();
        filter.doFilter(authenticated("POST", "/games/7/tv-state", "tv-token"), response, chain);

        assertThat(response.getStatus()).isEqualTo(429);
        assertThat(response.getHeader("Retry-After")).isEqualTo("1");
        assertThat(response.getContentAsString()).contains("rate-limited");
        assertThat(chain.getRequest()).as("la richiesta in eccesso non raggiunge il controller").isNull();
    }

    @Test
    void leSessioniDiverseNonSiRallentanoTraLoro() throws Exception {
        props.setRestBurst(1);
        props.setRestRefillPerSecond(0.001);

        MockHttpServletResponse first = new MockHttpServletResponse();
        filter.doFilter(authenticated("GET", "/games/7/sync", "anna-token"), first, new MockFilterChain());
        assertThat(first.getStatus()).isEqualTo(200);

        MockHttpServletResponse second = new MockHttpServletResponse();
        filter.doFilter(authenticated("GET", "/games/7/sync", "anna-token"), second, new MockFilterChain());
        assertThat(second.getStatus()).isEqualTo(429);

        MockHttpServletResponse other = new MockHttpServletResponse();
        filter.doFilter(authenticated("GET", "/games/7/sync", "bruno-token"), other, new MockFilterChain());
        assertThat(other.getStatus()).isEqualTo(200);
    }

    @Test
    void leRichiesteAnonimeUsanoLIpELoScattoLiRallenta() throws Exception {
        props.setAnonymousBurst(1);
        props.setAnonymousRefillPerSecond(0.001);

        MockHttpServletRequest first = new MockHttpServletRequest("GET", "/games/active");
        first.setRemoteAddr("10.0.0.1");
        MockHttpServletResponse firstResponse = new MockHttpServletResponse();
        filter.doFilter(first, firstResponse, new MockFilterChain());
        assertThat(firstResponse.getStatus()).isEqualTo(200);

        MockHttpServletRequest second = new MockHttpServletRequest("GET", "/games/active");
        second.setRemoteAddr("10.0.0.1");
        MockHttpServletResponse secondResponse = new MockHttpServletResponse();
        filter.doFilter(second, secondResponse, new MockFilterChain());
        assertThat(secondResponse.getStatus()).isEqualTo(429);

        MockHttpServletRequest other = new MockHttpServletRequest("GET", "/games/active");
        other.setRemoteAddr("10.0.0.2");
        MockHttpServletResponse otherResponse = new MockHttpServletResponse();
        filter.doFilter(other, otherResponse, new MockFilterChain());
        assertThat(otherResponse.getStatus()).isEqualTo(200);
    }

    @Test
    void risorseStaticheESaluteRestanoFuoriDalLimite() throws Exception {
        props.setAnonymousBurst(1);
        props.setAnonymousRefillPerSecond(0.001);

        MockHttpServletResponse first = new MockHttpServletResponse();
        filter.doFilter(new MockHttpServletRequest("GET", "/games/active"), first, new MockFilterChain());
        assertThat(first.getStatus()).isEqualTo(200);

        MockHttpServletResponse health = new MockHttpServletResponse();
        filter.doFilter(new MockHttpServletRequest("GET", "/health"), health, new MockFilterChain());
        assertThat(health.getStatus()).isEqualTo(200);

        MockHttpServletResponse asset = new MockHttpServletResponse();
        filter.doFilter(new MockHttpServletRequest("GET", "/assets/main.js"), asset, new MockFilterChain());
        assertThat(asset.getStatus()).isEqualTo(200);
    }

    private MockHttpServletRequest authenticated(String method, String path, String token) {
        MockHttpServletRequest request = new MockHttpServletRequest(method, path);
        request.setServletPath(path);
        DeviceSessionEntity session = new DeviceSessionEntity();
        session.setGameId(7L);
        session.setRole("TV");
        session.setSessionToken(token);
        request.setAttribute("quizzone.session", session);
        return request;
    }
}
