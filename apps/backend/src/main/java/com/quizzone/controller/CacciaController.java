package com.quizzone.controller;

import com.quizzone.reliability.ScoreboardService;
import com.quizzone.reliability.domain.DeviceSessionEntity;
import com.quizzone.service.CacciaGeocoderService;
import com.quizzone.service.CacciaMapSettingsService;
import com.quizzone.service.CacciaService;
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
    private final CacciaMapSettingsService mapSettings;
    private final CacciaGeocoderService geocoder;
    private final ScoreboardService scoreboard;

    public CacciaController(CacciaService caccia, CacciaMapSettingsService mapSettings,
            CacciaGeocoderService geocoder, ScoreboardService scoreboard) {
        this.caccia = caccia;
        this.mapSettings = mapSettings;
        this.geocoder = geocoder;
        this.scoreboard = scoreboard;
    }

    /** Superficie, raggio e centri salvati: li usa il pannello CACCIA. */
    @GetMapping("/caccia/map-settings")
    public ResponseEntity<String> mapSettings() {
        return json(mapSettings.read());
    }

    /** La regia salva il centro scelto per la mappa, senza toccare il JSON a mano. */
    @PostMapping("/caccia/map-settings")
    public ResponseEntity<String> saveMapCenter(@RequestBody Map<String, Object> body) {
        try {
            return json(mapSettings.saveCenter(
                    readString(body.get("slug")),
                    readString(body.get("nome")),
                    readDouble(body.get("lat")),
                    readDouble(body.get("lon"))));
        } catch (IllegalArgumentException | IllegalStateException error) {
            return error(error.getMessage());
        }
    }

    /** Cerca un luogo dal server: Nominatim non manda CORS al browser. */
    @GetMapping("/caccia/geocode")
    public ResponseEntity<String> geocode(@RequestParam("q") String query) {
        try {
            return ResponseEntity.ok()
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(geocoder.search(query).toString());
        } catch (IllegalArgumentException error) {
            return error(error.getMessage());
        } catch (IllegalStateException error) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(new JSONObject().put("error", error.getMessage()).toString());
        }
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
            @RequestAttribute(value = "quizzone.session", required = false) DeviceSessionEntity session) {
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
    public Map<String, Object> scoreboard(@PathVariable("gameId") Long gameId,
            @RequestAttribute("quizzone.session") DeviceSessionEntity session) {
        // La classifica della caccia la scrive solo la regia (ADMIN o TV con
        // segreto): uno schermo di lobby non può sovrascriverla (MT-B19).
        boolean regia = "ADMIN".equals(session.getRole())
                || ("TV".equals(session.getRole()) && session.regiaAttiva());
        if (!regia || !session.getGameId().equals(gameId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "tv-regia-required");
        }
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

    private double readDouble(Object raw) {
        if (raw instanceof Number number) return number.doubleValue();
        if (raw == null) return Double.NaN;
        return Double.parseDouble(String.valueOf(raw));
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
