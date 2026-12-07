package com.quizzone.service;

import com.quizzone.config.RestTemplateConfig;
import org.json.JSONArray;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class CacciaGeocoderServiceTest {

    @Test
    void restituisceSoloNomeECoordinate() {
        RestTemplate rest = new RestTemplate();
        MockRestServiceServer server = MockRestServiceServer.bindTo(rest).build();
        server.expect(requestTo("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=it&q=Palata"))
                .andRespond(withSuccess("""
                        [{"display_name":"Palata, Campobasso, Italia","lat":"41.8879","lon":"14.7885","place_id":1}]
                        """, MediaType.APPLICATION_JSON));

        JSONArray result = new CacciaGeocoderService(rest).search("Palata");

        assertThat(result.length()).isEqualTo(1);
        assertThat(result.getJSONObject(0).getString("display_name")).contains("Palata");
        assertThat(result.getJSONObject(0).getString("lat")).isEqualTo("41.8879");
        assertThat(result.getJSONObject(0).has("place_id")).isFalse();
        server.verify();
    }

    @Test
    void rifiutaUnaRicercaTroppoCortaSenzaChiamareLaRete() {
        RestTemplate rest = new RestTemplate();
        MockRestServiceServer server = MockRestServiceServer.bindTo(rest).build();

        assertThatThrownBy(() -> new CacciaGeocoderService(rest).search("ab"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("tre lettere");

        server.verify();
    }

    @Test
    void mantieneLaQueryConVirgolaEIlUserAgentDelServizio() {
        RestTemplate rest = new RestTemplateConfig().restTemplate();
        MockRestServiceServer server = MockRestServiceServer.bindTo(rest).build();
        server.expect(requestTo(
                        "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=it&q=Palata,%20Campobasso"))
                .andExpect(header("User-Agent", "quizzOne-setup/4.0 (configurazione locale)"))
                .andRespond(withSuccess("[]", MediaType.APPLICATION_JSON));

        new CacciaGeocoderService(rest).search("Palata, Campobasso");

        server.verify();
    }
}
