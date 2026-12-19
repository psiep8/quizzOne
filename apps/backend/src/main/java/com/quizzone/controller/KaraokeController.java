package com.quizzone.controller;

import com.quizzone.service.KaraokeService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

/**
 * Le manche del bonus Karaoke.
 *
 * <p>{@code gameId} è il seed: la stessa partita riceve sempre le stesse
 * cinque canzoni, pescate senza ripetizioni dalla banca.</p>
 */
@RestController
public class KaraokeController {

    private final KaraokeService karaoke;

    public KaraokeController(KaraokeService karaoke) {
        this.karaoke = karaoke;
    }

    @GetMapping("/karaoke/manche")
    public Map<String, Object> manches(@RequestParam(name = "gameId", defaultValue = "0") long gameId) {
        return Map.of(
                "gameId", gameId,
                "manche", karaoke.selezione(gameId));
    }

    /**
     * Quante canzoni sono cantabili: la lobby della TV mostra il conteggio e la
     * scaletta salta il bonus quando non arrivano a cinque.
     */
    @GetMapping("/karaoke/pronostico")
    public Map<String, Object> pronostico() {
        KaraokeService.Pronostico stato = karaoke.pronostico();
        return Map.of(
                "canzoni", stato.canzoni(),
                "pronte", stato.pronte(),
                "minimo", stato.minimo(),
                "ok", stato.ok());
    }

    /** Banca intera: serve al banco di prova e ai controlli dei testi. */
    @GetMapping("/karaoke/banca")
    public Map<String, Object> banca() {
        return Map.of("canzoni", karaoke.banca());
    }

    /**
     * Taratura in regia (solo sviluppo): salva syncOffsetMs e syncVerified
     * nel file della banca. Il filtro di sessione tiene la rotta chiusa a
     * telefoni e TV di lobby.
     */
    @PostMapping("/karaoke/sync")
    public ResponseEntity<Map<String, Object>> sync(@RequestBody(required = false) Map<String, Object> body) {
        if (body == null || !(body.get("titolo") instanceof String rawTitle)
                || rawTitle.isBlank() || !(body.get("syncOffsetMs") instanceof Number rawOffset)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "servono titolo e syncOffsetMs");
        }
        Boolean verified = body.get("syncVerified") instanceof Boolean value ? value : null;
        try {
            KaraokeService.Brano saved = karaoke.saveSyncOffset(rawTitle.trim(), rawOffset.intValue(), verified);
            return ResponseEntity.ok(Map.of(
                    "titolo", saved.titolo(),
                    "syncOffsetMs", saved.syncOffsetMs(),
                    "syncVerified", saved.syncVerified()));
        } catch (IllegalArgumentException error) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, error.getMessage());
        } catch (IllegalStateException error) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, error.getMessage());
        }
    }
}
