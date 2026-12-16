package com.quizzone.config;

import com.quizzone.reliability.DeviceSessionService;
import com.quizzone.reliability.domain.DeviceSessionEntity;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.Message;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.security.access.AccessDeniedException;

import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Il topic nudo {@code /topic/game/{id}} portava il {@code GameRound} completo
 * (payload e soluzioni): nessun dispositivo deve poterlo sottoscrivere. Servono
 * solo i topic con suffisso, e lo stato resta aperto anche allo schermo senza
 * regia.
 */
class WebSocketConfigTest {

    private static final String TOKEN = "tv-token";

    @Test
    void ilTopicNudoConIlRoundCompletoNonSiPuoSottoscrivere() {
        ChannelInterceptor interceptor = interceptorFor(false);

        assertThatThrownBy(() -> interceptor.preSend(subscribe("/topic/game/7"), null))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void loSchermoSenzaRegiaPuoSottoscrivereLoStato() {
        ChannelInterceptor interceptor = interceptorFor(false);

        assertThatCode(() -> interceptor.preSend(subscribe("/topic/game/7/status"), null))
                .doesNotThrowAnyException();
    }

    @Test
    void ilTelefonoNonSiIscriveAlCanaleDelleRisposteAltrui() {
        ChannelInterceptor telefono = interceptorForTelefono("Anna");
        assertThatThrownBy(() -> telefono.preSend(subscribe("/topic/game/7/responses"), null))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> telefono.preSend(subscribe("/topic/game/7/admin"), null))
                .isInstanceOf(AccessDeniedException.class);

        ChannelInterceptor tv = interceptorFor(true);
        assertThatCode(() -> tv.preSend(subscribe("/topic/game/7/responses"), null))
                .doesNotThrowAnyException();
    }

    @Test
    void ilTelefonoPuoLeggereIlPubblicoEMaiIlTopicDiUnAltro() {
        ChannelInterceptor interceptor = interceptorForTelefono("Anna");

        assertThatCode(() -> interceptor.preSend(subscribe("/topic/game/7/caccia"), null))
                .doesNotThrowAnyException();
        assertThatCode(() -> interceptor.preSend(subscribe("/topic/game/7/caccia/player/Anna"), null))
                .doesNotThrowAnyException();
        assertThatThrownBy(() -> interceptor.preSend(subscribe("/topic/game/7/caccia/player/Bruno"), null))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void ilTelefonoPuoMuovereSoloSeStessoETraComandiCaccia() {
        ChannelInterceptor interceptor = interceptorForTelefono("Anna");

        assertThatCode(() -> interceptor.preSend(send("/app/game/7/caccia",
                "{\"action\":\"CACCIA_POS\",\"playerName\":\"Anna\",\"x\":1,\"y\":2,\"seq\":1}"), null))
                .doesNotThrowAnyException();
        assertThatThrownBy(() -> interceptor.preSend(send("/app/game/7/caccia",
                "{\"action\":\"CACCIA_POS\",\"playerName\":\"Bruno\",\"x\":1,\"y\":2,\"seq\":1}"), null))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> interceptor.preSend(send("/app/game/7/caccia",
                "{\"action\":\"CACCIA_STATE\",\"playerName\":\"Anna\"}"), null))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void ilTelefonoPuoPubblicareSoloPerSeStesso() {
        ChannelInterceptor interceptor = interceptorForTelefono("Anna");

        assertThatCode(() -> interceptor.preSend(send("/app/game/7/caccia",
                "{\"action\":\"CACCIA_POS\",\"playerName\":\"Anna\",\"x\":1,\"y\":2,\"seq\":1}"), null))
                .doesNotThrowAnyException();
        assertThatThrownBy(() -> interceptor.preSend(send("/app/game/7/caccia",
                "{\"action\":\"CACCIA_POS\",\"playerName\":\"Bruno\",\"x\":1,\"y\":2,\"seq\":1}"), null))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void laTvPuoLeggereIlPubblicoMaNonIlCanalePrivato() {
        ChannelInterceptor interceptor = interceptorFor(false);

        assertThatCode(() -> interceptor.preSend(subscribe("/topic/game/7/caccia"), null))
                .doesNotThrowAnyException();
        assertThatThrownBy(() -> interceptor.preSend(subscribe("/topic/game/7/caccia/player/Anna"), null))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void laTvRegiaPuoSottoscrivereGliStessiTopicDelloSchermo() {
        ChannelInterceptor interceptor = interceptorFor(true);

        assertThatCode(() -> interceptor.preSend(subscribe("/topic/game/7/status"), null))
                .doesNotThrowAnyException();
        assertThatThrownBy(() -> interceptor.preSend(subscribe("/topic/game/7"), null))
                .isInstanceOf(AccessDeniedException.class);
    }

    private ChannelInterceptor interceptorFor(boolean regia) {
        DeviceSessionService sessions = mock(DeviceSessionService.class);
        DeviceSessionEntity tv = new DeviceSessionEntity();
        tv.setGameId(7L);
        tv.setRole("TV");
        tv.setSessionToken(TOKEN);
        tv.setSecurityVersion(1);
        tv.setRegia(regia);
        when(sessions.authenticate(TOKEN)).thenReturn(Optional.of(tv));
        return new WebSocketConfig(sessions, "http://127.0.0.1:4200").clientInboundAuthorization();
    }

    private ChannelInterceptor interceptorForTelefono(String playerName) {
        DeviceSessionService sessions = mock(DeviceSessionService.class);
        DeviceSessionEntity phone = new DeviceSessionEntity();
        phone.setGameId(7L);
        phone.setRole("REMOTE");
        phone.setPlayerName(playerName);
        phone.setSessionToken(TOKEN);
        phone.setSecurityVersion(1);
        when(sessions.authenticate(TOKEN)).thenReturn(Optional.of(phone));
        return new WebSocketConfig(sessions, "http://127.0.0.1:4200").clientInboundAuthorization();
    }

    private Message<byte[]> subscribe(String destination) {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        accessor.setDestination(destination);
        Map<String, Object> attributes = new HashMap<>();
        attributes.put("token", TOKEN);
        accessor.setSessionAttributes(attributes);
        return MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
    }

    private Message<byte[]> send(String destination, String payload) {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SEND);
        accessor.setDestination(destination);
        Map<String, Object> attributes = new HashMap<>();
        attributes.put("token", TOKEN);
        accessor.setSessionAttributes(attributes);
        return MessageBuilder.createMessage(payload.getBytes(StandardCharsets.UTF_8), accessor.getMessageHeaders());
    }
}
