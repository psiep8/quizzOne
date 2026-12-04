package com.pub_game_be.controller;

import com.pub_game_be.reliability.ScoreboardService;
import com.pub_game_be.reliability.domain.DeviceSessionEntity;
import com.pub_game_be.service.CacciaService;
import org.json.JSONObject;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Caccia al tesoro: la regia apre la lobby e comanda le fasi; TV e telefoni
 * leggono lo stato dal server. Le posizioni arrivano dal canale STOMP dedicato,
 * non da questi endpoint.
 */
@RestController
@RequestMapping("/games")
public class CacciaController {

    private final CacciaService caccia;
    private final ScoreboardService scoreboard;

    public CacciaController(CacciaService caccia, ScoreboardService scoreboard) {
        this.caccia = caccia;
        this.scoreboard = scoreboard;
    }

    /** Mappa scelta dalla regia: la legge la TV, anche su un altro dispositivo. */
    @GetMapping("/caccia/regia")
    public ResponseEntity<String> regia() {
        return json(caccia.regia());
    }

    @PostMapping("/caccia/regia")
    public ResponseEntity<String> regia(@RequestBody Map<String, Object> body) {
        try {
            return json(caccia.setRegia(readString(body.get("mapSlug"))));
        } catch (IllegalArgumentException | IllegalStateException error) {
            return error(error.getMessage());
        }
    }

    @PostMapping("/{gameId}/caccia/start")
    public ResponseEntity<String> start(@PathVariable("gameId") Long gameId,
            @RequestBody Map<String, Object> body) {
        try {
            return json(caccia.start(
                    gameId,
                    readString(body.get("mapSlug")),
                    readString(body.get("theme")),
                    readInt(body.get("durationSeconds"), 180),
                    Boolean.TRUE.equals(body.get("assignPoints")),
                    readInt(body.get("capPoints"), 600),
                    readPlayers(body.get("players"))));
        } catch (IllegalArgumentException | IllegalStateException error) {
            return error(error.getMessage());
        }
    }

    @GetMapping("/{gameId}/caccia/state")
    public ResponseEntity<String> state(@PathVariable("gameId") Long gameId,
            @RequestParam(value = "player", required = false) String player,
            @RequestAttribute(value = "pubgame.session", required = false) DeviceSessionEntity session) {
        try {
            // Il telefono può leggere solo la propria vista: il nome nel query
            // string non deve permettere di curiosare nella posizione di un altro.
            if (session != null && "REMOTE".equals(session.getRole())
                    && (session.getPlayerName() == null || !session.getPlayerName().equals(player))) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Squadra diversa dalla sessione");
            }
            return json(caccia.state(gameId, player));
        } catch (IllegalArgumentException error) {
            return error(error.getMessage());
        }
    }

    @PostMapping("/{gameId}/caccia/begin")
    public ResponseEntity<String> begin(@PathVariable("gameId") Long gameId) {
        try {
            return json(caccia.begin(gameId));
        } catch (IllegalArgumentException error) {
            return error(error.getMessage());
        }
    }

    @PostMapping("/{gameId}/caccia/pause")
    public ResponseEntity<String> pause(@PathVariable("gameId") Long gameId) {
        try {
            return json(caccia.pause(gameId));
        } catch (IllegalArgumentException error) {
            return error(error.getMessage());
        }
    }

    @PostMapping("/{gameId}/caccia/resume")
    public ResponseEntity<String> resume(@PathVariable("gameId") Long gameId) {
        try {
            return json(caccia.resume(gameId));
        } catch (IllegalArgumentException error) {
            return error(error.getMessage());
        }
    }

    @PostMapping("/{gameId}/caccia/stop")
    public ResponseEntity<String> stop(@PathVariable("gameId") Long gameId) {
        try {
            return json(caccia.stop(gameId));
        } catch (IllegalArgumentException error) {
            return error(error.getMessage());
        }
    }

    @PostMapping("/{gameId}/caccia/reset")
    public Map<String, Object> reset(@PathVariable("gameId") Long gameId) {
        caccia.reset(gameId);
        scoreboard.forget(gameId);
        return Map.of("reset", true, "gameId", gameId);
    }

    /**
     * La TV chiude un tesoro: i punti della caccia entrano nella classifica
     * generale. Il server compone l'istantanea; la TV non manda punti né nomi.
     */
    @PostMapping("/{gameId}/caccia/scoreboard")
    public Map<String, Object> scoreboard(@PathVariable("gameId") Long gameId) {
        int saved = scoreboard.save(gameId, caccia.scoreboardEntries(gameId));
        return Map.of("saved", saved, "gameId", gameId);
    }

    private List<String> readPlayers(Object raw) {
        List<String> players = new ArrayList<>();
        if (raw instanceof List<?> list) {
            for (Object value : list) {
                players.add(String.valueOf(value));
            }
        }
        return players;
    }

    private int readInt(Object raw, int fallback) {
        if (raw instanceof Number number) return number.intValue();
        try {
            return Integer.parseInt(String.valueOf(raw));
        } catch (NumberFormatException ignored) {
            return fallback;
        }
    }

    private String readString(Object raw) {
        return raw == null ? "" : String.valueOf(raw);
    }

    private ResponseEntity<String> json(JSONObject payload) {
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_JSON)
                .body(payload.toString());
    }

    private ResponseEntity<String> error(String message) {
        return ResponseEntity.badRequest()
                .contentType(MediaType.APPLICATION_JSON)
                .body(new JSONObject().put("error", message).toString());
    }
}
