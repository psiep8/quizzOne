package com.quizzone.security;

import org.json.JSONObject;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.TestPropertySource;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Il filtro REST deve girare dopo la catena di sicurezza e leggere la sessione
 * già autenticata: con il secchio anonimo non scatterebbe al terzo `sync`.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:rate-limit-http;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "game.rate-limit.rest-burst=2",
        "game.rate-limit.rest-refill-per-second=0.001"
})
class RateLimitHttpIntegrationTest {

    @LocalServerPort
    int port;

    private final HttpClient http = HttpClient.newHttpClient();

    @Test
    void ilFiltroRealeLimitaLaSessioneAutenticataEPoiRisponde429() throws Exception {
        String first = session("rate-http-tv-1");
        String second = session("rate-http-tv-2");

        assertThat(sync(first).statusCode()).isEqualTo(200);
        assertThat(sync(first).statusCode()).isEqualTo(200);
        HttpResponse<String> limited = sync(first);
        assertThat(limited.statusCode()).isEqualTo(429);
        assertThat(limited.headers().firstValue("Retry-After")).isPresent();
        assertThat(Long.parseLong(limited.headers().firstValue("Retry-After").orElse("0"))).isGreaterThanOrEqualTo(1);
        assertThat(limited.body()).contains("rate-limited");

        // Un'altra sessione non eredita il secchio esaurito della prima.
        assertThat(sync(second).statusCode()).isEqualTo(200);
    }

    private String session(String deviceId) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/games/1/session"))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(
                        "{\"deviceId\":\"" + deviceId + "\",\"role\":\"TV\"}"))
                .build();
        HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        return new JSONObject(response.body()).getString("sessionToken");
    }

    private HttpResponse<String> sync(String token) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/games/1/sync"))
                .header("X-Session-Token", token)
                .GET()
                .build();
        return http.send(request, HttpResponse.BodyHandlers.ofString());
    }
}
