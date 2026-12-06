package com.quizzone.controller;

import com.quizzone.service.CacciaService;
import org.json.JSONArray;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.bind.annotation.*;

import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * Mano di un bonus creata dal server per i test end-to-end.
 *
 * <p>I bonus si aprono solo dall'ordine della regia via WebSocket e la scena si
 * chiude appena non arriva una mano: nei test la regia non è collegata, quindi
 * la TV mostrava il bonus per meno di un secondo. Qui il server costruisce la
 * mano (giocatori, mazzo, carte) e trasmette l'avvio sul topic di stato, così
 * la TV apre la scena con dati veri e la tiene aperta.</p>
 *
 * <p>Solo banco di prova: la chiamata richiede {@code X-Control-Secret}, lo
 * stesso segreto della regia.</p>
 */
@RestController
@RequestMapping("/e2e")
public class E2eBonusController {

    private static final String CACCIA_MAP_DEFAULT = "palata";
    private static final String CACCIA_THEME_DEFAULT = "editorial-acid";
    private static final int CACCIA_SECONDS = 180;

    private final SimpMessagingTemplate messaging;
    private final CacciaService caccia;
    private final String controlSecret;

    public E2eBonusController(
            SimpMessagingTemplate messaging,
            CacciaService caccia,
            @Value("${game.security.control-secret:}") String controlSecret) {
        this.messaging = messaging;
        this.caccia = caccia;
        this.controlSecret = controlSecret == null ? "" : controlSecret.trim();
    }

    /**
     * Crea la mano del bonus {@code type} e la trasmette alla TV.
     *
     * <p>Body: {@code {"players": ["MANUALE-1", "MANUALE-2"]}}. Risposta: il
     * messaggio trasmesso, così il test può controllare cosa è partito.</p>
     */
    @PostMapping("/games/{gameId}/bonus/{type}/hand")
    public ResponseEntity<String> mano(
            @PathVariable long gameId,
            @PathVariable String type,
            @RequestHeader(value = "X-Control-Secret", required = false) String suppliedSecret,
            @RequestBody(required = false) String body) {
        if (!autorizzato(suppliedSecret)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("{\"error\":\"control secret\"}");
        }

        String tipo = type == null ? "" : type.trim().toUpperCase();
        List<String> players = giocatori(body);
        if (players.isEmpty()) players.add("MANUALE-1");
        // La Caccia non vive di solo WebSocket: la lobby (e i pulsanti DONNA /
        // ENTRA IN LOBBY sui telefoni) la crea il servizio, come fa la regia.
        if ("CACCIA".equals(tipo)) {
            String errore = avviaLobbyCaccia(gameId, players, mapSlug(body));
            if (errore != null) {
                return ResponseEntity.status(HttpStatus.CONFLICT)
                        .body(new JSONObject().put("error", errore).toString());
            }
        }


        JSONObject messaggio = new JSONObject()
                .put("action", "ADMIN_START_BONUS")
                .put("type", tipo)
                .put("players", new JSONArray(players));
        JSONObject resume = manoPerTipo(tipo, players);
        if (resume != null) messaggio.put("resume", resume);

        messaging.convertAndSend("/topic/game/" + gameId + "/status", (Object) messaggio.toString());
        return ResponseEntity.ok(messaggio.toString());
    }

    /**
     * Apre la lobby della Caccia: i telefoni scelgono DONNA ed entrano.
     *
     * <p>Il `begin` non si chiama qui: la partita parte quando i tavoli sono
     * dentro, altrimenti i pulsanti della lobby spariscono subito.</p>
     */
    private String avviaLobbyCaccia(long gameId, List<String> players, String mapSlug) {
        try {
            caccia.start(gameId, mapSlug, CACCIA_THEME_DEFAULT, CACCIA_SECONDS, true, 0, players);
            return null;
        } catch (IllegalArgumentException | IllegalStateException error) {
            // Il messaggio va al test: senza lobby i telefoni non hanno DONNA.
            return error.getMessage();
        }
    }

    /** Fa partire la Caccia dopo che i tavoli sono entrati in lobby. */
    @PostMapping("/games/{gameId}/caccia/begin")
    public ResponseEntity<String> iniziaCaccia(
            @PathVariable long gameId,
            @RequestHeader(value = "X-Control-Secret", required = false) String suppliedSecret) {
        if (!autorizzato(suppliedSecret)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("{\"error\":\"control secret\"}");
        }
        try {
            return ResponseEntity.ok(caccia.begin(gameId).toString());
        } catch (IllegalArgumentException | IllegalStateException error) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body("{\"error\":\"begin\"}");
        }
    }

    private String mapSlug(String body) {
        if (body == null || body.isBlank()) return CACCIA_MAP_DEFAULT;
        try {
            String slug = new JSONObject(body).optString("mapSlug", CACCIA_MAP_DEFAULT).trim();
            return slug.isEmpty() ? CACCIA_MAP_DEFAULT : slug;
        } catch (RuntimeException ignored) {
            return CACCIA_MAP_DEFAULT;
        }
    }

    /** La mano vera, per i bonus che sanno ripartire da uno stato salvato. */
    private JSONObject manoPerTipo(String tipo, List<String> players) {
        if (!"SETTE_E_MEZZO".equals(tipo)) return null;
        return new JSONObject()
                .put("order", new JSONArray(players))
                .put("index", 0)
                .put("deck", new JSONArray(List.of(
                        "7", "K", "5", "A", "3", "Q", "2", "J", "4", "6", "10", "9", "8", "7")))
                .put("hand", new JSONArray(List.of("7", "K")))
                .put("bank", new JSONArray(List.of("5", "A")))
                .put("phase", "DECIDE")
                .put("secondsLeft", 120)
                .put("savedAt", System.currentTimeMillis())
                .put("sceneStartedAt", System.currentTimeMillis());
    }

    private List<String> giocatori(String body) {
        List<String> players = new ArrayList<>();
        if (body == null || body.isBlank()) return players;
        try {
            JSONArray array = new JSONObject(body).optJSONArray("players");
            if (array == null) return players;
            for (int i = 0; i < array.length(); i += 1) {
                String nome = String.valueOf(array.opt(i)).trim();
                if (!nome.isEmpty()) players.add(nome);
            }
        } catch (RuntimeException ignored) {
            // Body non JSON: si usa il giocatore di default.
        }
        return players;
    }

    private boolean autorizzato(String supplied) {
        if (controlSecret.isEmpty() || supplied == null) return false;
        return MessageDigest.isEqual(
                supplied.trim().getBytes(StandardCharsets.UTF_8),
                controlSecret.getBytes(StandardCharsets.UTF_8));
    }
}
