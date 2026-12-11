package com.quizzone.controller;

import com.quizzone.service.CacciaService;
import org.json.JSONArray;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;

/**
 * Bonus avviati dal server per i test end-to-end.
 *
 * <p>I bonus si aprono solo dall'ordine della regia via WebSocket e la scena si
 * chiude appena non arriva una mano: nei test la regia non è collegata, quindi
 * la TV mostrava il bonus per meno di un secondo. Qui il server costruisce la
 * mano e trasmette l'avvio sul topic di stato, così la TV apre la scena con dati
 * veri e la tiene aperta.</p>
 *
 * <p>Solo banco di prova: ogni chiamata richiede {@code X-Control-Secret}, lo
 * stesso segreto della regia.</p>
 */
@RestController
@RequestMapping("/e2e")
public class E2eBonusController {

    private static final String CACCIA_MAP = "palata";
    private static final String CACCIA_THEME = "editorial-acid";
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
     * <p>Body: {@code {"players": ["MANUALE-1", "MANUALE-2"]}}; risposta: il
     * messaggio trasmesso.</p>
     */
    @PostMapping("/games/{gameId}/bonus/{type}/hand")
    public ResponseEntity<String> mano(
            @PathVariable long gameId,
            @PathVariable String type,
            @RequestHeader(value = "X-Control-Secret", required = false) String suppliedSecret,
            @RequestBody(required = false) String body) {
        if (!autorizzato(suppliedSecret)) return nonAutorizzato();

        String tipo = type.trim().toUpperCase();
        List<String> players = giocatori(body);
        if ("CACCIA".equals(tipo)) {
            // La lobby (e i pulsanti DONNA / ENTRA IN LOBBY) la crea il
            // servizio, come fa la regia: senza, i telefoni restano fuori.
            String errore = apriLobbyCaccia(gameId, players);
            if (errore != null) return ResponseEntity.status(HttpStatus.CONFLICT).body(errore);
        }

        JSONObject messaggio = new JSONObject().put("action", "ADMIN_START_BONUS").put("type", tipo);
        if ("SETTE_E_MEZZO".equals(tipo)) messaggio.put("resume", manoSetteEMezzo(players));
        messaging.convertAndSend("/topic/game/" + gameId + "/status", (Object) messaggio.toString());
        return ResponseEntity.ok(messaggio.toString());
    }

    /** La Caccia parte quando i tavoli sono in lobby (prima i pulsanti servono). */
    @PostMapping("/games/{gameId}/caccia/begin")
    public ResponseEntity<String> iniziaCaccia(
            @PathVariable long gameId,
            @RequestHeader(value = "X-Control-Secret", required = false) String suppliedSecret) {
        if (!autorizzato(suppliedSecret)) return nonAutorizzato();
        try {
            return ResponseEntity.ok(caccia.begin(gameId).toString());
        } catch (IllegalArgumentException | IllegalStateException error) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(messaggioErrore(error));
        }
    }

    /** Mano già pronta: la TV riparte da queste carte invece di rifare il turno. */
    private JSONObject manoSetteEMezzo(List<String> players) {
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

    private String apriLobbyCaccia(long gameId, List<String> players) {
        try {
            caccia.start(gameId, CACCIA_MAP, CACCIA_THEME, CACCIA_SECONDS, true, 1000, players);
            return null;
        } catch (IllegalArgumentException | IllegalStateException error) {
            return messaggioErrore(error);
        }
    }

    private List<String> giocatori(String body) {
        List<String> players = new ArrayList<>();
        JSONObject json = leggi(body);
        JSONArray array = json == null ? null : json.optJSONArray("players");
        if (array != null) {
            for (int i = 0; i < array.length(); i += 1) {
                String nome = String.valueOf(array.opt(i)).trim();
                if (!nome.isEmpty()) players.add(nome);
            }
        }
        if (players.isEmpty()) players.add("MANUALE-1");
        return players;
    }

    private JSONObject leggi(String body) {
        if (body == null || body.isBlank()) return null;
        try {
            return new JSONObject(body);
        } catch (RuntimeException ignored) {
            return null;
        }
    }

    private String messaggioErrore(Exception error) {
        String testo = error.getMessage() == null ? error.getClass().getSimpleName() : error.getMessage();
        return new JSONObject().put("error", testo).toString();
    }

    private ResponseEntity<String> nonAutorizzato() {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("{\"error\":\"control secret\"}");
    }

    private boolean autorizzato(String supplied) {
        if (controlSecret.isEmpty() || supplied == null) return false;
        return MessageDigest.isEqual(
                supplied.trim().getBytes(StandardCharsets.UTF_8),
                controlSecret.getBytes(StandardCharsets.UTF_8));
    }
}
