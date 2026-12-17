package com.quizzone.security;

import com.quizzone.reliability.domain.DeviceSessionEntity;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Limite REST per sessione (o IP se anonima), dopo il filtro di sessione.
 *
 * <p>Gira come filtro servlet dopo la catena di sicurezza: l'attributo
 * {@code quizzone.session} è già valorizzato per le rotte autenticate. Le
 * risorse statiche e la socket STOMP restano fuori da questo secchio.</p>
 */
public class RestRateLimitFilter extends OncePerRequestFilter {

    private final RateLimitService limits;

    public RestRateLimitFilter(RateLimitService limits) {
        this.limits = limits;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = request.getRequestURI();
        String context = request.getContextPath();
        if (context != null && !context.isEmpty() && path != null && path.startsWith(context)) {
            path = path.substring(context.length());
        }
        if (!isLimitedPath(path)) {
            chain.doFilter(request, response);
            return;
        }
        Object identity = request.getAttribute("quizzone.session");
        boolean authenticated = identity instanceof DeviceSessionEntity;
        String key = authenticated
                ? ((DeviceSessionEntity) identity).getSessionToken()
                : clientIp(request);
        if (!limits.allowRest(key, authenticated)) {
            long retryMs = limits.retryAfterRestMillis(key, authenticated);
            long retrySeconds = Math.max(1, (retryMs + 999) / 1000);
            response.setStatus(429);
            response.setHeader("Retry-After", Long.toString(retrySeconds));
            response.setHeader("Cache-Control", "no-store");
            response.setContentType("application/json");
            response.setCharacterEncoding("UTF-8");
            response.getWriter().write("{\"error\":\"rate-limited\",\"message\":\"Troppe richieste: riprova tra poco\"}");
            return;
        }
        chain.doFilter(request, response);
    }

    private boolean isLimitedPath(String path) {
        if (path == null) return false;
        return path.equals("/games") || path.startsWith("/games/")
                || path.startsWith("/e2e/")
                || path.equals("/categories") || path.startsWith("/categories/");
    }

    /** Solo l'indirizzo della connessione: l'header X-Forwarded-For si può falsificare. */
    private String clientIp(HttpServletRequest request) {
        return request.getRemoteAddr() == null ? "sconosciuto" : request.getRemoteAddr();
    }
}
