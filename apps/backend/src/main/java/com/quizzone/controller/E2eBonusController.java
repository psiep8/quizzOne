package com.quizzone.controller;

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

    private final SimpMessagingTemplate messaging;
    private final String controlSecret;

    public E2eBonusController(
            SimpMessagingTemplate messaging,
            @Value("${game.security.control-secret:}") String controlSecret) {
        this.messaging = messaging;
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

        JSONObject messaggio = new JSONObject()
                .put("action", "ADMIN_START_BONUS")
                .put("type", tipo)
                .put("players", new JSONArray(players));
        JSONObject resume = manoPerTipo(tipo, players);
        if (resume != null) messaggio.put("resume", resume);

        messaging.convertAndSend("/topic/game/" + gameId + "/status", (Object) messaggio.toString());
        return ResponseEntity.ok(messaggio.toString());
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
