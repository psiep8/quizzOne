package com.quizzone.security;

import com.quizzone.reliability.DeviceSessionService;
import com.quizzone.reliability.domain.DeviceSessionEntity;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Explicitly grants public and player routes; every other API route is regia-only. */
public class SessionAuthenticationFilter extends OncePerRequestFilter {
    private static final Pattern GAME_PATH = Pattern.compile("^/games/(\\d+)(?:/(.*))?$");
    private static final Set<String> PLAYER_GET = Set.of("sync", "arena-question", "bomba/state",
            "speed-rush/task", "basket/state", "button-test/me", "quiz/answers", "caccia/state");
    /**
     * Letture che servono anche alla regia non ancora abbinata: la diagnostica
     * arriva senza eventi (il controller toglie i payload con le soluzioni),
     * quindi non aggiunge nulla a quello che i telefoni vedono già in TV.
     */
    private static final Set<String> GUEST_GET = Set.of("diagnostics");
    private static final Set<String> PLAYER_POST = Set.of("session/heartbeat", "session/disconnect",
            "arena-answer", "timeline-answer", "time-buzzer/stop", "bomba/pick",
            "speed-rush/answer", "basket/shot", "button-test/step", "button-test/ping", "quiz/answer",
            // N-52: il telefono carica il selfie del tavolo.
            "photos");
    /**
     * TV registrata senza segreto: lobby e presenza, niente regia. Può
     * sincronizzarsi (il controller toglie le soluzioni) e tenere viva la
     * sessione; ogni altra rotta — codici, round, reset, checkpoint — è chiusa.
     */
    private static final Set<String> SCREEN_GET = Set.of("sync", "diagnostics", "pairing-code", "caccia/state",
            // Dati già in chiaro sulla TV della lobby: prova pulsanti, seme
            // dell'ingresso bonus e punti dei round chiusi.
            "button-test", "bonus-entrance", "round-scores");
    private static final Set<String> SCREEN_POST = Set.of("session/heartbeat", "session/disconnect",
            "pairing-code",
            // Il checkpoint del round è lo stato che la TV ha già a schermo: la
            // lobby lo salva a ogni manche, altrimenti dopo un refresh riparte
            // da zero. Non apre né chiude il round: quello resta alla regia.
            "tv-state",
            // Anche il bonus dell'atto è uno stato della TV: segna se è partito
            // o è chiuso, così un refresh non lo salta e non lo riapre.
            "bonus-state",
            // La TV della caccia chiude il tesoro e salva la classifica, ma non
            // può avviare, fermare o riaprire il round: quello resta alla regia.
            "caccia/scoreboard");
    /**
     * Il rinnovo della sessione deve arrivare al controller anche con un token
     * scaduto: lì diventa un 410 "ri-registra", non un 401 che il client non
     * può distinguere da una credenziale di regia sbagliata.
     */
    private static final Set<String> SESSION_POST = Set.of("session", "session/heartbeat",
            "session/disconnect",
            // Autenticato dal segreto di regia nel controller, non da un token di sessione.
            "pairing-code");
    /** Pagine e file serviti dal jar: devono essere leggibili prima del login. */
    private static final Set<String> PUBLIC_GET = Set.of("/", "/index.html", "/favicon.ico",
            "/manifest.webmanifest", "/ngsw.json", "/ngsw-worker.js", "/games/active", "/error",
            "/sim-duo.html", "/sim-boot.html", "/quad.html",
            // Stato della banca Karaoke: solo un booleano, lo mostra la lobby TV.
            "/karaoke/pronostico",
            // Sonda di salute: la interroga Docker, non ha una sessione.
            "/health");
    private static final Set<String> SPA_ROUTES = Set.of("/tv", "/play", "/admin", "/basket",
            "/bonus-preview", "/selfie", "/selfie-tv", "/poster", "/diplomi");
    private static final Pattern STATIC_ASSET = Pattern.compile(
            "^/(?:[\\w.-]+/)*[\\w.-]+\\.(?:js|css|ico|png|svg|webp|avif|jpg|jpeg|gif|woff2?|ttf|otf|webmanifest|json)$");
    private final DeviceSessionService sessions;

    public SessionAuthenticationFilter(DeviceSessionService sessions) {
        this.sessions = sessions;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = request.getServletPath();
        String method = request.getMethod();
        Matcher game = GAME_PATH.matcher(path);
        if ("GET".equals(method) && game.matches() && GUEST_GET.contains(game.group(2))) {
            // Leggibile anche senza sessione, ma se il token c'è il controller lo
            // riceve: con la sessione la diagnostica include gli eventi recenti.
            sessions.authenticate(request.getHeader("X-Session-Token"))
                    .filter(session -> Long.toString(session.getGameId()).equals(game.group(1)))
                    .ifPresent(session -> request.setAttribute("quizzone.session", session));
            response.setHeader("Cache-Control", "no-store");
            chain.doFilter(request, response);
            return;
        }
        // N-52/N-55: classifica e foto si leggono anche dal poster aperto in una
        // scheda senza sessione. Sono le stesse cose già in chiaro in TV; il
        // percorso assoluto sul disco (`/photos/{team}/path`) resta alla regia.
        boolean publicPhotos = game.matches() && ("photos".equals(game.group(2))
                || (game.group(2).startsWith("photos/") && game.group(2).endsWith("/file")));
        if ("GET".equals(method) && game.matches()
                && ("leaderboard".equals(game.group(2)) || publicPhotos)) {
            response.setHeader("Cache-Control", "no-store");
            chain.doFilter(request, response);
            return;
        }
        if (isPublicAsset(path, method)
                || "OPTIONS".equals(method) || path.equals("/ws-quizzone") || path.startsWith("/ws-quizzone/sockjs")
                || ("GET".equals(method) && (path.equals("/categories") || path.equals("/categories/admin")
                        || path.startsWith("/media/")))
                // Banco E2E del bonus: si autentica da sé con X-Control-Secret.
                || path.startsWith("/e2e/")
                || ("POST".equals(method) && game.matches() && SESSION_POST.contains(game.group(2)))) {
            if (path.endsWith("/session")) response.setHeader("Cache-Control", "no-store");
            chain.doFilter(request, response);
            return;
        }
        DeviceSessionEntity session = sessions.authenticate(request.getHeader("X-Session-Token")).orElse(null);
        if (session == null) {
            response.sendError(HttpServletResponse.SC_UNAUTHORIZED);
            return;
        }
        boolean gameRoute = game.matches();
        if (gameRoute && !Long.toString(session.getGameId()).equals(game.group(1))) {
            response.sendError(HttpServletResponse.SC_FORBIDDEN);
            return;
        }
        request.setAttribute("quizzone.session", session);
        if ("REMOTE".equals(session.getRole())) {
            String endpoint = gameRoute ? game.group(2) : null;
            boolean allowed = endpoint != null && (("GET".equals(method) && PLAYER_GET.contains(endpoint))
                    || ("POST".equals(method) && PLAYER_POST.contains(endpoint)));
            if (!allowed) {
                response.sendError(HttpServletResponse.SC_FORBIDDEN);
                return;
            }
            if ("GET".equals(method) && ("arena-question".equals(endpoint) || "bomba/state".equals(endpoint)
                    || "caccia/state".equals(endpoint))) {
                String player = request.getParameter("arena-question".equals(endpoint) ? "playerId" : "player");
                if (session.getPlayerName() == null || !session.getPlayerName().equals(player)) {
                    response.sendError(HttpServletResponse.SC_FORBIDDEN);
                    return;
                }
            }
        } else if ("TV".equals(session.getRole()) && !session.regiaAttiva()) {
            String endpoint = gameRoute ? game.group(2) : null;
            boolean allowed = endpoint != null && (("GET".equals(method) && SCREEN_GET.contains(endpoint))
                    || ("POST".equals(method) && SCREEN_POST.contains(endpoint)));
            if (!allowed) {
                response.sendError(HttpServletResponse.SC_FORBIDDEN);
                return;
            }
        } else if (!Set.of("TV", "ADMIN").contains(session.getRole())) {
            response.sendError(HttpServletResponse.SC_FORBIDDEN);
            return;
        }
        response.setHeader("Cache-Control", "no-store");
        chain.doFilter(request, response);
    }

    /**
     * Asset del frontend e pagine SPA: sono pubblici per definizione, ma restano
     * separati dalle API, che continuano a richiedere una sessione.
     */
    private boolean isPublicAsset(String path, String method) {
        if (!"GET".equals(method) && !"HEAD".equals(method)) {
            return false;
        }
        return PUBLIC_GET.contains(path)
                || SPA_ROUTES.contains(path)
                || path.startsWith("/p/")
                || path.startsWith("/bonus-preview/")
                || path.startsWith("/icons/")
                || path.startsWith("/assets/")
                || STATIC_ASSET.matcher(path).matches();
    }
}
