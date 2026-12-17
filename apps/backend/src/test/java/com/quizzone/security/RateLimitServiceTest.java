package com.quizzone.security;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class RateLimitServiceTest {

    private long now = 0;
    private final RateLimitProperties props = new RateLimitProperties();
    private final RateLimitService limits = new RateLimitService(props, () -> now);

    @Test
    void restAutenticatoConsumaLoScattoEPoiSiRicarica() {
        props.setRestBurst(2);
        props.setRestRefillPerSecond(1);

        assertThat(limits.allowRest("tv-token", true)).isTrue();
        assertThat(limits.allowRest("tv-token", true)).isTrue();
        assertThat(limits.allowRest("tv-token", true)).isFalse();
        assertThat(limits.retryAfterRestMillis("tv-token", true)).isPositive();
        // Un'altra sessione ha il suo secchio e non viene rallentata.
        assertThat(limits.allowRest("altro-token", true)).isTrue();

        now += 1_000_000_000L;
        assertThat(limits.allowRest("tv-token", true)).isTrue();
    }

    @Test
    void restAnonimoHaUnSecchioPerIpSeparatoDaQuelloAutenticato() {
        props.setAnonymousBurst(1);
        props.setAnonymousRefillPerSecond(1);
        props.setRestBurst(5);

        assertThat(limits.allowRest("10.0.0.1", false)).isTrue();
        assertThat(limits.allowRest("10.0.0.1", false)).isFalse();
        assertThat(limits.allowRest("10.0.0.2", false)).isTrue();
        assertThat(limits.allowRest("tv-token", true)).isTrue();
    }

    @Test
    void stompLimitaIMessaggiPerSessione() {
        props.setStompBurst(2);
        props.setStompRefillPerSecond(1);

        assertThat(limits.allowStomp("anna-token")).isTrue();
        assertThat(limits.allowStomp("anna-token")).isTrue();
        assertThat(limits.allowStomp("anna-token")).isFalse();
        assertThat(limits.allowStomp("bruno-token")).isTrue();

        now += 1_000_000_000L;
        assertThat(limits.allowStomp("anna-token")).isTrue();
    }

    @Test
    void leSocketAperteContemporaneamenteHannoUnTettoPerToken() {
        props.setConnectBurst(10);
        props.setConnectRefillPerSecond(10);
        props.setMaxSocketsPerToken(2);

        assertThat(limits.allowConnect("tv-token", "s1")).isTrue();
        assertThat(limits.allowConnect("tv-token", "s2")).isTrue();
        assertThat(limits.allowConnect("tv-token", "s3")).isFalse();
        assertThat(limits.allowConnect("altro-token", "s4")).isTrue();

        // La chiusura per id di sessione (quella del listener DISCONNECT) libera il posto.
        limits.closeSocket("s1");
        assertThat(limits.allowConnect("tv-token", "s3")).isTrue();
    }

    @Test
    void ilRitmoDiAperturaSocketSiRicaricaNelTempo() {
        props.setConnectBurst(1);
        props.setConnectRefillPerSecond(0.5);
        props.setMaxSocketsPerToken(10);

        assertThat(limits.allowConnect("tv-token", "s1")).isTrue();
        assertThat(limits.allowConnect("tv-token", "s2")).isFalse();
        limits.closeSocket("tv-token", "s1");

        now += 2_000_000_000L;
        assertThat(limits.allowConnect("tv-token", "s2")).isTrue();
    }

    @Test
    void disattivatoNonLimitaNulla() {
        props.setEnabled(false);
        props.setRestBurst(1);
        props.setStompBurst(1);
        props.setMaxSocketsPerToken(1);

        for (int i = 0; i < 10; i++) {
            assertThat(limits.allowRest("tok", true)).isTrue();
            assertThat(limits.allowStomp("tok")).isTrue();
            assertThat(limits.allowConnect("tok", "s" + i)).isTrue();
        }
    }
}
