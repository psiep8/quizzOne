package com.pub_game_be.controller;

import com.pub_game_be.service.CacciaService;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.stereotype.Controller;

import java.util.Map;

/**
 * Canale STOMP della caccia.
 *
 * <p>È separato dal relay generico di {@code GameWebSocketController}: qui non
 * passano payload da rimbalzare, ma solo due comandi che il servizio controlla
 * e interpreta. L'autorizzazione del ruolo e del nome squadra resta in
 * {@code WebSocketConfig}.</p>
 */
@Controller
public class CacciaWebSocketController {

    private final CacciaService caccia;

    public CacciaWebSocketController(CacciaService caccia) {
        this.caccia = caccia;
    }

    @MessageMapping("/game/{gameId}/caccia")
    public void handle(@DestinationVariable("gameId") Long gameId, Map<String, Object> payload) {
        String action = payload.get("action") instanceof String value ? value : "";
        String player = payload.get("playerName") instanceof String value ? value : "";
        switch (action) {
            case "CACCIA_JOIN" -> caccia.join(
                    gameId,
                    player,
                    payload.get("character") instanceof String character ? character : "uomo");
            case "CACCIA_POS" -> caccia.position(
                    gameId,
                    player,
                    number(payload.get("x")),
                    number(payload.get("y")),
                    payload.get("direction") instanceof String direction ? direction : "giu",
                    sequence(payload.get("seq")));
            default -> throw new IllegalArgumentException("Azione caccia non riconosciuta");
        }
    }

    private double number(Object raw) {
        if (raw instanceof Number value && Double.isFinite(value.doubleValue())) {
            return value.doubleValue();
        }
        return Double.NaN;
    }

    /** Senza una sequenza valida il server tratta il frame come vecchio. */
    private long sequence(Object raw) {
        return raw instanceof Number value ? value.longValue() : Long.MIN_VALUE;
    }
}
