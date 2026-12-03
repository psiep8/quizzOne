package com.pub_game_be.controller;

import com.pub_game_be.config.E2ETimeScale;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Sonda di salute per Docker e per il controllo a freddo prima di una serata.
 *
 * <p>Risponde se il processo è in piedi e sa servire richieste. Volutamente non
 * interroga il database: un guasto del DB deve far fallire i round, non far
 * riavviare il container in loop mentre la serata è in corso.</p>
 *
 * <p>Riporta anche il fattore di tempo accelerato: i test che misurano tempi e
 * frame lo leggono per dimostrare di girare a tempo reale.</p>
 */
@RestController
public class HealthController {

    private final E2ETimeScale timeScale;

    public HealthController(E2ETimeScale timeScale) {
        this.timeScale = timeScale;
    }

    @GetMapping("/health")
    public Map<String, String> health() {
        Map<String, String> out = new LinkedHashMap<>();
        out.put("status", "ok");
        out.put("time", Instant.now().toString());
        out.put("timeScale", String.valueOf(timeScale.factor()));
        return out;
    }
}
