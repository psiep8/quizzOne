package com.quizzone.config;

import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class SpaForwardControllerTest {

    @Test
    void tutteLeRotteDelFrontendVengonoInoltrateAIndexHtml() throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new SpaForwardController()).build();
        for (String path : new String[] {
                "/tv", "/play", "/admin", "/p/ABC123", "/basket",
                "/audio", "/crediti", "/sette-e-mezzo",
                "/caccia", "/caccia/play", "/caccia/prova",
                "/selfie", "/selfie-tv", "/poster", "/diplomi",
                "/bonus-preview", "/bonus-preview/musica",
                "/demo/prova", "/attesa-demo"
        }) {
            mvc.perform(get(path))
                    .andExpect(status().isOk())
                    .andExpect(forwardedUrl("/index.html"));
        }
    }
}
