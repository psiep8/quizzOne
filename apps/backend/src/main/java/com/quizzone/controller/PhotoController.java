package com.quizzone.controller;

import com.quizzone.reliability.domain.DeviceSessionEntity;
import com.quizzone.service.PhotoStoreService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Map;

/**
 * Foto dei tavoli (N-52): upload dal telefono, elenco per la regia e file per
 * TV/poster.
 *
 * <p>Sono file locali della serata: il telefono manda la foto, la regia la vede
 * arrivare, il poster la stampa. Niente account e niente nuvola: la cartella si
 * cancella con un pulsante a fine serata.</p>
 */
@RestController
@RequestMapping("/games/{gameId}/photos")
public class PhotoController {

    private final PhotoStoreService photos;

    public PhotoController(PhotoStoreService photos) {
        this.photos = photos;
    }

    /** Carica la foto di una squadra: multipart con `photo` e `team`. */
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> upload(
            @PathVariable long gameId,
            @RequestParam("team") String team,
            @RequestParam("photo") MultipartFile photo,
            HttpServletRequest request) {
        try {
            if (photo == null || photo.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Foto mancante"));
            }
            // Un telefono può caricare solo la foto della propria squadra:
            // il nome nel multipart non è una credenziale. La regia (TV/ADMIN)
            // resta libera di caricare per conto di un tavolo.
            Object principal = request.getAttribute("quizzone.session");
            if (principal instanceof DeviceSessionEntity session && "REMOTE".equals(session.getRole())) {
                String own = session.getPlayerName() == null ? "" : PhotoStoreService.slug(session.getPlayerName());
                if (!own.equals(PhotoStoreService.slug(team))) {
                    return ResponseEntity.status(HttpStatus.FORBIDDEN)
                            .body(Map.of("error", "Foto di un'altra squadra"));
                }
            }
            PhotoStoreService.Foto saved = photos.save(gameId, team, photo.getBytes());
            return ResponseEntity.ok(Map.of(
                    "team", saved.team(),
                    "url", saved.url(),
                    "savedAt", saved.savedAt(),
                    "bytes", saved.bytes()));
        } catch (IllegalArgumentException error) {
            return ResponseEntity.badRequest().body(Map.of("error", error.getMessage()));
        } catch (IOException error) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Foto non letta"));
        }
    }

    /** Elenco delle foto della partita. */
    @GetMapping
    public Map<String, Object> list(@PathVariable long gameId) {
        List<PhotoStoreService.Foto> items = photos.list(gameId);
        return Map.of("gameId", gameId, "photos", items);
    }

    /** Il file vero e proprio: la TV lo mostra, il poster lo incorpora. */
    @GetMapping("/{team}/file")
    public ResponseEntity<Resource> file(@PathVariable long gameId, @PathVariable String team) {
        return photos.file(gameId, team)
                .map(path -> ResponseEntity.ok()
                        .contentType(MediaType.parseMediaType(photos.contentType(path)))
                        .cacheControl(CacheControl.noStore())
                        .header("X-Content-Type-Options", "nosniff")
                        .body((Resource) new FileSystemResource(path)))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    /** Cancella la foto di una squadra (rifatta o sbagliata). */
    @DeleteMapping("/{team}")
    public Map<String, Object> delete(@PathVariable long gameId, @PathVariable String team) {
        return Map.of("removed", photos.delete(gameId, team) ? 1 : 0);
    }

    /** Cancella tutte le foto della serata. */
    @DeleteMapping
    public Map<String, Object> deleteAll(@PathVariable long gameId) {
        return Map.of("removed", photos.deleteAll(gameId));
    }

    /** Percorso del file per i test e per un eventuale backup. */
    @GetMapping("/{team}/path")
    public Map<String, Object> path(@PathVariable long gameId, @PathVariable String team) {
        return photos.file(gameId, team)
                .map(path -> Map.<String, Object>of("path", path.toString()))
                .orElseGet(() -> Map.of("path", ""));
    }
}
