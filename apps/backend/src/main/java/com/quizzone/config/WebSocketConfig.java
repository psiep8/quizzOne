package com.quizzone.config;

import com.quizzone.reliability.DeviceSessionService;
import com.quizzone.reliability.domain.DeviceSessionEntity;
import com.quizzone.security.RateLimitProperties;
import com.quizzone.security.RateLimitService;
import org.json.JSONObject;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.StompWebSocketEndpointRegistration;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {
    private static final Pattern DESTINATION = Pattern.compile(
            "^/(app|topic)/game/(\\d+)/(status|responses|answer|admin|caccia)(?:/player/([^/]+))?$");
    // Visibili al test di allineamento con l'enum del frontend (WsAction): una
    // azione pubblicata da un client e assente qui fa chiudere la sessione (1002).
    static final Set<String> REMOTE_ACTIONS = Set.of("JOIN_GAME", "SCREAM", "PLAYER_AVATAR",
            "SELECT_THEME", "BIGLIE_ACTION", "ULTIMA_SPIAGGIA_ACTION", "AZZARDO_ACTION", "CASINO_ACTION",
            "KARAOKE_ACTION", "SETTE_MEZZO_ACTION", "CAVALLO_ACTION", "TENNIS_BATTLE_ANSWER",
            "BUTTON_TEST_PING", "CACCIA_JOIN", "CACCIA_POS");
    static final Set<String> ADMIN_ACTIONS = Set.of("ADMIN_REQUEST_STATE", "ADMIN_CONFIRM_CORRECT",
            "ADMIN_CONFIRM_WRONG", "ADMIN_NEXT_ROUND", "ADMIN_START_ROUND", "ADMIN_NEXT_MANCHE",
            "ADMIN_SHOW_LEADERBOARD", "ADMIN_TOGGLE_PAUSE", "ADMIN_SHOW_DEMO", "ADMIN_HIDE_DEMO",
            "ADMIN_SHOW_INTRO", "ADMIN_START_BONUS", "ADMIN_STOP_BONUS", "CHRISTMAS_TOGGLE",
            "ADMIN_RESTART_BONUS", "ADMIN_RESUME_ACT", "ADMIN_ACT_PAUSE_SECONDS", "ADMIN_KARAOKE_RESULT",
            "ADMIN_CLOSE_LEADERBOARD", "ADMIN_RESET_GAME", "ADMIN_REPLAY_ROUND",
            "ADMIN_PREVIOUS_ROUND");
    /** Azioni che può pubblicare solo la TV di regia; la lobby resta in ascolto (MT-B19). */
    static final Set<String> TV_ACTIONS = Set.of("SHOW_QUESTION", "START_VOTING", "PLAYER_PRENOTATO",
            "ROUND_ENDED", "ROUND_RECAP", "ROUND_RECAP_END", "LEADERBOARD_SHOWN", "LEADERBOARD_CLOSED",
            "BLOCKED_ERROR", "BONUS_ENDED", "BONUS_STARTED", "ARENA_ELIMINATED", "ARENA_ENDED",
            "GAME_PAUSED", "GAME_RESUMED", "QUIZ_STATE", "TIME_BUZZER_STATE", "TIME_BUZZER_START",
            "ULTIMA_SPIAGGIA_STATE", "AZZARDO_STATE", "AZZARDO_MESSAGE", "SETTE_MEZZO_STATE",
            "TENNIS_BATTLE_STATE", "CASINO_STATE", "KARAOKE_STATE", "CAVALLO_STATE", "BIGLIE_STATE", "ADMIN_STATE",
            "MUSIC_PHASE", "IMAGE_BLUR_REVEAL", "CHRISTMAS_TOGGLE", "BUTTON_TEST_PING", "CACCIA_NAV",
            "ROUND_INTRO", "AUDIO_STATE");
    private static final Logger log = LoggerFactory.getLogger(WebSocketConfig.class);
    private final DeviceSessionService sessions;
    private final String[] origins;
    private final RateLimitService rateLimits;

    /** Costruttore per i test che non hanno bisogno del limite STOMP. */
    public WebSocketConfig(DeviceSessionService sessions, String allowedOrigins) {
        this(sessions, allowedOrigins, new RateLimitService(new RateLimitProperties()));
    }

    @Autowired
    public WebSocketConfig(DeviceSessionService sessions,
            @Value("${game.security.allowed-origins:http://localhost:4200,http://127.0.0.1:4200,http://*.localhost:4200}") String allowedOrigins,
            RateLimitService rateLimits) {
        this.sessions = sessions;
        this.rateLimits = rateLimits;
        this.origins = Arrays.stream(allowedOrigins.split(",")).map(String::trim).toArray(String[]::new);
        if (Arrays.asList(this.origins).contains("*"))
            log.warn("ALLOWED_ORIGINS=*: chiunque raggiunga il server può aprire la socket. "
                    + "Accettabile solo per una serata tra amici, mai come default.");
    }

    @Bean
    public TaskScheduler heartbeatScheduler() {
        ThreadPoolTaskScheduler scheduler = new ThreadPoolTaskScheduler();
        scheduler.setPoolSize(1);
        scheduler.setThreadNamePrefix("ws-heartbeat-");
        scheduler.initialize();
        return scheduler;
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry config) {
        config.enableSimpleBroker("/topic").setHeartbeatValue(new long[] { 10000, 10000 })
                .setTaskScheduler(heartbeatScheduler());
        config.setApplicationDestinationPrefixes("/app");
    }

    public ChannelInterceptor clientInboundAuthorization() {
        return new ChannelInterceptor() {
            @Override
            public Message<?> preSend(Message<?> message, MessageChannel channel) {
                StompHeaderAccessor headers = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
                if (headers == null) return message;
                SimpMessageType type = headers.getMessageType();
                if (SimpMessageType.CONNECT.equals(type)) {
                    String token = headers.getFirstNativeHeader("X-Session-Token");
                    DeviceSessionEntity session = sessions.authenticate(token)
                            .orElseThrow(() -> new AccessDeniedException("Sessione non valida"));
                    if (headers.getSessionAttributes() == null)
                        throw new AccessDeniedException("Sessione non valida");
                    if (!rateLimits.allowConnect(session.getSessionToken(), headers.getSessionId()))
                        throw new AccessDeniedException("Troppe connessioni: riprova tra poco");
                    headers.getSessionAttributes().put("token", token);
                    return message;
                }
                if (SimpMessageType.DISCONNECT.equals(type)) {
                    rateLimits.closeSocket(headers.getSessionId());
                    return message;
                }
                if (!SimpMessageType.MESSAGE.equals(type) && !SimpMessageType.SUBSCRIBE.equals(type)) return message;
                String token = headers.getSessionAttributes() == null ? null :
                        (String) headers.getSessionAttributes().get("token");
                DeviceSessionEntity session = sessions.authenticate(token)
                        .orElseThrow(() -> new AccessDeniedException("Sessione non valida"));
                if (!rateLimits.allowStomp(session.getSessionToken()))
                    throw new AccessDeniedException("Troppe richieste: riprova tra poco");
                String destination = headers.getDestination();
                Matcher match = DESTINATION.matcher(destination == null ? "" : destination);
                if (!match.matches() || !Long.toString(session.getGameId()).equals(match.group(2)))
                    throw new AccessDeniedException("Destinazione non consentita");
                String kind = match.group(3);
                if (SimpMessageType.SUBSCRIBE.equals(type)) {
                    if (!"topic".equals(match.group(1)) || "answer".equals(kind)
                            || ("admin".equals(kind) && !"ADMIN".equals(session.getRole()))
                            // Le risposte rapide dei telefoni portano indice e tempo
                            // altrui: solo TV e regia possono ascoltarle.
                            || ("responses".equals(kind) && "REMOTE".equals(session.getRole())))
                        throw new AccessDeniedException("Sottoscrizione non consentita");
                    if ("caccia".equals(kind) && match.group(4) != null) {
                        String requested;
                        try {
                            requested = URLDecoder.decode(match.group(4), StandardCharsets.UTF_8);
                        } catch (IllegalArgumentException error) {
                            throw new AccessDeniedException("Sottoscrizione non consentita");
                        }
                        if (!"REMOTE".equals(session.getRole())
                                || session.getPlayerName() == null
                                || !session.getPlayerName().equals(requested))
                            throw new AccessDeniedException("Sottoscrizione non consentita");
                    }
                    return message;
                }
                if (!"app".equals(match.group(1)) || "responses".equals(kind) || "admin".equals(kind))
                    throw new AccessDeniedException("Pubblicazione non consentita");
                byte[] bytes = (byte[]) message.getPayload();
                if (bytes.length > 256_000) throw new AccessDeniedException("Messaggio troppo grande");
                JSONObject payload;
                try { payload = new JSONObject(new String(bytes, StandardCharsets.UTF_8)); }
                catch (Exception e) { throw new AccessDeniedException("Messaggio non valido"); }
                if ("REMOTE".equals(session.getRole())) {
                    if (!session.getPlayerName().equals(payload.optString("playerName", "")))
                        throw new AccessDeniedException("Squadra diversa dalla sessione");
                    String action = payload.optString("action");
                    if (("status".equals(kind) || "caccia".equals(kind))
                            && !REMOTE_ACTIONS.contains(action))
                        throw new AccessDeniedException("Azione non consentita");
                } else {
                    String action = payload.optString("action");
                    boolean tvRegia = "TV".equals(session.getRole()) && session.regiaAttiva();
                    boolean permitted = (tvRegia && TV_ACTIONS.contains(action))
                            || ("ADMIN".equals(session.getRole()) && ADMIN_ACTIONS.contains(action));
                    if ("answer".equals(match.group(3)) || !permitted)
                        throw new AccessDeniedException("Azione non consentita");
                }
                return message;
            }
        };
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(clientInboundAuthorization());
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        // Gli errori STOMP arrivano al client con un codice e nel log a WARN.
        registry.setErrorHandler(new GameStompErrorHandler());
        // SockJS usa credenziali: le wildcard (`*`, `http://*.localhost:4200`)
        // passano da allowedOriginPatterns, le origini esatte restano separate.
        List<String> configured = Arrays.asList(origins);
        List<String> exact = configured.stream().filter(origin -> !origin.contains("*")).toList();
        List<String> patterns = configured.stream().filter(origin -> origin.contains("*")).toList();
        StompWebSocketEndpointRegistration plain = registry.addEndpoint("/ws-quizzone");
        StompWebSocketEndpointRegistration sockjs = registry.addEndpoint("/ws-quizzone/sockjs");
        if (!exact.isEmpty()) {
            plain.setAllowedOrigins(exact.toArray(String[]::new));
            sockjs.setAllowedOrigins(exact.toArray(String[]::new));
        }
        if (!patterns.isEmpty()) {
            plain.setAllowedOriginPatterns(patterns.toArray(String[]::new));
            sockjs.setAllowedOriginPatterns(patterns.toArray(String[]::new));
        }
        sockjs.withSockJS();
    }
}
