package com.quizzone.security;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.LongSupplier;

/**
 * Token bucket per REST e STOMP, in memoria (MT-B18).
 *
 * <p>REST: un secchio per sessione autenticata o per IP anonimo. STOMP: un
 * secchio per i messaggi di una sessione, uno per l'apertura di nuove socket e
 * un tetto alle socket aperte insieme dallo stesso token. Le chiavi sono i
 * token di sessione, non gli IP: dietro il tunnel molti telefoni condividono
 * l'indirizzo del proxy e non devono rallentarsi tra loro.</p>
 */
@Service
public class RateLimitService {

    private static final int PRUNE_THRESHOLD = 10_000;
    private static final long PRUNE_AGE_NANOS = 10L * 60L * 1_000_000_000L;

    private final RateLimitProperties props;
    private final LongSupplier nanoClock;
    private final Map<String, Bucket> buckets = new ConcurrentHashMap<>();
    private final Map<String, Set<String>> openSockets = new ConcurrentHashMap<>();
    /** Socket STOMP aperte → token che le ha aperte, per liberarle alla disconnessione. */
    private final Map<String, String> socketTokens = new ConcurrentHashMap<>();

    @Autowired
    public RateLimitService(RateLimitProperties props) {
        this(props, System::nanoTime);
    }

    public RateLimitService(RateLimitProperties props, LongSupplier nanoClock) {
        this.props = props;
        this.nanoClock = nanoClock;
    }

    public boolean allowRest(String identity, boolean authenticated) {
        if (!props.isEnabled()) return true;
        boolean anonymous = !authenticated;
        String key = (anonymous ? "rest:ip:" : "rest:session:") + safe(identity);
        int burst = anonymous ? props.getAnonymousBurst() : props.getRestBurst();
        double refill = anonymous ? props.getAnonymousRefillPerSecond() : props.getRestRefillPerSecond();
        return allow(key, burst, refill);
    }

    public long retryAfterRestMillis(String identity, boolean authenticated) {
        boolean anonymous = !authenticated;
        String key = (anonymous ? "rest:ip:" : "rest:session:") + safe(identity);
        Bucket bucket = buckets.get(key);
        if (bucket == null) return 0;
        return bucket.millisUntilAvailable(nanoClock.getAsLong());
    }

    public boolean allowStomp(String sessionToken) {
        if (!props.isEnabled()) return true;
        return allow("stomp:" + safe(sessionToken), props.getStompBurst(), props.getStompRefillPerSecond());
    }

    /**
     * Apre una socket STOMP per il token, se il ritmo di apertura e il tetto
     * di socket contemporanee lo permettono.
     */
    public boolean allowConnect(String sessionToken, String sessionId) {
        if (!props.isEnabled()) return true;
        String token = safe(sessionToken);
        String socket = sessionId == null || sessionId.isBlank()
                ? "socket-" + System.nanoTime() : sessionId;
        Set<String> open = openSockets.computeIfAbsent(token, key -> ConcurrentHashMap.newKeySet());
        synchronized (open) {
            if (!open.contains(socket) && open.size() >= Math.max(1, props.getMaxSocketsPerToken())) {
                return false;
            }
            if (!allow("connect:" + token, props.getConnectBurst(), props.getConnectRefillPerSecond())) {
                return false;
            }
            open.add(socket);
            socketTokens.put(socket, token);
            return true;
        }
    }

    /** Chiude una socket STOMP; idempotente, anche se il frame DISCONNECT non arriva. */
    public void closeSocket(String sessionToken, String sessionId) {
        if (sessionToken == null || sessionId == null) return;
        socketTokens.remove(sessionId, sessionToken);
        Set<String> open = openSockets.get(sessionToken);
        if (open == null) return;
        synchronized (open) {
            open.remove(sessionId);
            if (open.isEmpty()) openSockets.remove(sessionToken, open);
        }
    }

    /** Libera la socket quando il server STOMP notifica la chiusura della sessione. */
    public void closeSocket(String sessionId) {
        if (sessionId == null) return;
        String token = socketTokens.get(sessionId);
        if (token != null) closeSocket(token, sessionId);
    }

    @EventListener
    public void onSessionDisconnect(SessionDisconnectEvent event) {
        closeSocket(event.getSessionId());
    }

    private boolean allow(String key, int burst, double refillPerSecond) {
        long now = nanoClock.getAsLong();
        if (buckets.size() > PRUNE_THRESHOLD) prune(now);
        Bucket bucket = buckets.computeIfAbsent(key,
                ignored -> new Bucket(Math.max(1, burst), Math.max(0.001, refillPerSecond), now));
        return bucket.tryAcquire(now);
    }

    private void prune(long now) {
        buckets.entrySet().removeIf(entry -> entry.getValue().isIdle(now));
    }

    private String safe(String value) {
        return value == null ? "anonimo" : value;
    }

    private static final class Bucket {
        private final double capacity;
        private final double refillPerSecond;
        private double tokens;
        private long lastRefillNanos;
        private long lastUsedNanos;

        private Bucket(int capacity, double refillPerSecond, long now) {
            this.capacity = capacity;
            this.refillPerSecond = refillPerSecond;
            this.tokens = capacity;
            this.lastRefillNanos = now;
            this.lastUsedNanos = now;
        }

        private synchronized boolean tryAcquire(long now) {
            lastUsedNanos = now;
            refill(now);
            if (tokens >= 1.0) {
                tokens -= 1.0;
                return true;
            }
            return false;
        }

        private synchronized long millisUntilAvailable(long now) {
            lastUsedNanos = now;
            refill(now);
            if (tokens >= 1.0) return 0;
            double missing = 1.0 - tokens;
            return (long) Math.ceil(missing / refillPerSecond * 1000.0);
        }

        private synchronized boolean isIdle(long now) {
            refill(now);
            return tokens >= capacity - 1e-9 && now - lastUsedNanos > PRUNE_AGE_NANOS;
        }

        private void refill(long now) {
            if (now > lastRefillNanos) {
                double elapsedSeconds = (now - lastRefillNanos) / 1_000_000_000.0;
                tokens = Math.min(capacity, tokens + elapsedSeconds * refillPerSecond);
                lastRefillNanos = now;
            }
        }
    }
}
