package com.quizzone.controller;

import com.quizzone.config.E2ETimeScale;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class HealthControllerTest {

    @Test
    void rispondeOkSenzaDatabase() {
        var body = new HealthController(new E2ETimeScale(1, "")).health();

        assertThat(body).containsEntry("status", "ok");
        assertThat(body.get("time")).isNotBlank();
        assertThat(body).containsEntry("timeScale", "1.0");
    }
}
