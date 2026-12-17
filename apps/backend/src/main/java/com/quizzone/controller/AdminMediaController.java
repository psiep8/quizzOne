package com.quizzone.controller;

import com.quizzone.reliability.domain.DeviceSessionEntity;
import com.quizzone.service.MediaCheckService;
import com.quizzone.service.MediaJobService;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

/**
 * Pannello MEDIA della regia. Sola lettura sul controllo contenuti; i lavori
 * di recupero sono una lista fissa e restano spenti fuori dai profili locale/kit.
 *
 * <p>La risposta non espone mai percorsi assoluti: i file sono sempre logici
 * ({@code /media/...}, {@code assets/...}, {@code questions/...}).</p>
 */
@RestController
@RequestMapping("/admin/media")
public class AdminMediaController {

    private final MediaCheckService mediaCheck;
    private final MediaJobService jobs;

    public AdminMediaController(MediaCheckService mediaCheck, MediaJobService jobs) {
        this.mediaCheck = mediaCheck;
        this.jobs = jobs;
    }

    /** Controllo asincrono con stato: deep/refresh sono soli booleani, nessun percorso. */
    @GetMapping("/check")
    public ResponseEntity<Object> check(
            @RequestParam(value = "deep", defaultValue = "false") boolean deep,
            @RequestParam(value = "refresh", defaultValue = "false") boolean refresh,
            @RequestAttribute(value = "quizzone.session", required = false) DeviceSessionEntity session,
            HttpServletResponse response) {
        requireRegia(session);
        response.setHeader("Cache-Control", "private, max-age=2");
        return ResponseEntity.ok(mediaCheck.check(deep, refresh));
    }

    /** Stato dei lavori e lista fissa; available=false in cloud o senza Node/ffmpeg. */
    @GetMapping("/jobs")
    public ResponseEntity<Object> jobs(
            @RequestAttribute(value = "quizzone.session", required = false) DeviceSessionEntity session) {
        requireRegia(session);
        return ResponseEntity.ok(jobs.status());
    }

    /** Avvia un solo lavoro scelto dalla lista fissa: body {"id":"..."}, nient'altro. */
    @PostMapping("/jobs")
    public ResponseEntity<Object> start(
            @RequestBody(required = false) Map<String, Object> body,
            @RequestAttribute(value = "quizzone.session", required = false) DeviceSessionEntity session) {
        requireRegia(session);
        if (body == null || body.size() != 1 || !(body.get("id") instanceof String id)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "serve solo il campo id");
        }
        MediaJobService.Status current = jobs.status();
        if (!current.available()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "lavori non disponibili");
        }
        if (current.activeJob() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "un lavoro è già in corso");
        }
        boolean known = current.jobs().stream().anyMatch(job -> job.id().equals(id));
        if (!known) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "lavoro sconosciuto");
        }
        try {
            return ResponseEntity.ok(jobs.start(id));
        } catch (IllegalArgumentException error) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "lavoro sconosciuto");
        } catch (IllegalStateException error) {
            boolean busy = jobs.status().activeJob() != null;
            throw new ResponseStatusException(busy ? HttpStatus.CONFLICT : HttpStatus.FORBIDDEN,
                    busy ? "un lavoro è già in corso" : "lavori non disponibili");
        }
    }

    @PostMapping("/jobs/cancel")
    public ResponseEntity<Object> cancel(
            @RequestAttribute(value = "quizzone.session", required = false) DeviceSessionEntity session) {
        requireRegia(session);
        return ResponseEntity.ok(jobs.cancel());
    }

    private void requireRegia(DeviceSessionEntity session) {
        if (session == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "sessione richiesta");
        }
        boolean regia = "ADMIN".equals(session.getRole())
                || ("TV".equals(session.getRole()) && session.regiaAttiva());
        if (!regia) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "solo regia");
        }
    }
}
