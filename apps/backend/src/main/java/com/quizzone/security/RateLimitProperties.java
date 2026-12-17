package com.quizzone.security;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Limiti applicativi REST e STOMP (MT-B18).
 *
 * <p>Un client autenticato può mandare molte richieste o aprire molte socket:
 * qui vive il token bucket per sessione e per IP anonimo. I default sono larghi
 * per una serata con 20 telefoni e stretti abbastanza da fermare un client che
 * impazzisce. Si possono spegnere o calibrare da configurazione.</p>
 */
@Component
@ConfigurationProperties(prefix = "game.rate-limit")
@Data
public class RateLimitProperties {

    /** False spegne entrambi i limiti (solo per prove locali mirate). */
    private boolean enabled = true;

    /** REST autenticato: scatto e ricarica al secondo per sessione. */
    private int restBurst = 80;
    private double restRefillPerSecond = 40;

    /** REST anonimo: scatto e ricarica al secondo per IP. */
    private int anonymousBurst = 200;
    private double anonymousRefillPerSecond = 80;

    /** STOMP SEND/SUBSCRIBE: scatto e ricarica al secondo per sessione. */
    private int stompBurst = 100;
    private double stompRefillPerSecond = 50;

    /** Nuove socket STOMP: scatto e ricarica al secondo per sessione. */
    private int connectBurst = 12;
    private double connectRefillPerSecond = 2;

    /** Socket STOMP aperte contemporaneamente dallo stesso token. */
    private int maxSocketsPerToken = 8;
}
