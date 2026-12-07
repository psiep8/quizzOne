package com.quizzone.service;

import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Locale;

/**
 * Configurazione locale della Caccia: superficie, raggio e centri delle mappe.
 *
 * <p>Il file è lo stesso letto da {@code npm run caccia:configura}: la regia
 * cerca un luogo nel pannello e salva il centro senza dover modificare il JSON
 * a mano. In un'installazione del kit il file vive nella cartella dati del kit,
 * quindi la regia continua a funzionare anche senza il repository.</p>
 */
@Service
public class CacciaMapSettingsService {

    private static final double SUPERFICIE_KM2 = 3.46;
    private static final int RAGGIO_M = 1050;

    private final Path file;
    private Path risolto;

    public CacciaMapSettingsService(
            @Value("${quizzone.caccia.settings-file:data/caccia/impostazioni.json}") String percorso) {
        this.file = Path.of(percorso == null || percorso.isBlank()
                ? "data/caccia/impostazioni.json" : percorso.trim());
    }

    /** Configurazione corrente; se il file non c'è restituisce i valori collaudati. */
    public synchronized JSONObject read() {
        Path path = resolve();
        if (path == null || !Files.isRegularFile(path)) {
            return defaults();
        }
        try {
            String raw = Files.readString(path, StandardCharsets.UTF_8);
            JSONObject parsed = new JSONObject(raw);
            return normalize(parsed);
        } catch (IOException | RuntimeException ignored) {
            return defaults();
        }
    }

    /**
     * Salva il centro per la mappa scelta. Non cancella gli altri centri: una
     * città nuova si aggiunge, una già presente si sposta.
     */
    public synchronized JSONObject saveCenter(String rawSlug, String rawName, double lat, double lon) {
        String slug = slug(rawSlug);
        String name = rawName == null ? "" : rawName.trim();
        if (slug.isEmpty()) {
            throw new IllegalArgumentException("Scegli una mappa prima di salvare il centro");
        }
        if (name.isEmpty()) {
            throw new IllegalArgumentException("Serve il nome del luogo");
        }
        if (!Double.isFinite(lat) || lat < -90 || lat > 90
                || !Double.isFinite(lon) || lon < -180 || lon > 180) {
            throw new IllegalArgumentException("Coordinate non valide");
        }

        JSONObject current = read();
        JSONObject centers = current.optJSONObject("centri");
        if (centers == null) {
            centers = new JSONObject();
            current.put("centri", centers);
        }
        centers.put(slug, new JSONObject()
                .put("nome", name)
                .put("lat", lat)
                .put("lon", lon));
        current.put("centri", centers);

        Path path = resolveForWrite();
        try {
            Files.createDirectories(path.getParent());
            Path temp = path.resolveSibling(path.getFileName() + ".tmp");
            Files.writeString(temp, current.toString(2) + System.lineSeparator(), StandardCharsets.UTF_8);
            Files.move(temp, path, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException error) {
            throw new IllegalStateException("Non riesco a salvare il centro mappa", error);
        }
        return current;
    }

    /**
     * Il file sta nella radice del repository in sviluppo; nel kit il percorso
     * relativo parte dalla cartella di lavoro del server.
     */
    private Path resolve() {
        if (risolto != null && Files.isRegularFile(risolto)) {
            return risolto;
        }
        if (file.isAbsolute()) {
            return risolto = file;
        }
        Path here = Path.of(System.getProperty("user.dir", ".")).toAbsolutePath();
        for (Path dir = here; dir != null; dir = dir.getParent()) {
            Path candidate = dir.resolve(file);
            if (Files.isRegularFile(candidate)) {
                return risolto = candidate;
            }
            Path dataDir = dir.resolve("data/caccia");
            if (Files.isDirectory(dataDir)) {
                return risolto = dir.resolve(file);
            }
        }
        return risolto = here.resolve(file);
    }

    private Path resolveForWrite() {
        return resolve();
    }

    private static JSONObject defaults() {
        JSONObject fallback = new JSONObject()
                .put("format_version", 1)
                .put("superficie_km2", SUPERFICIE_KM2)
                .put("raggio_m", RAGGIO_M);
        fallback.put("centri", new JSONObject());
        return fallback;
    }

    private static JSONObject normalize(JSONObject raw) {
        JSONObject result = new JSONObject()
                .put("format_version", raw.optInt("format_version", 1))
                .put("superficie_km2", raw.optDouble("superficie_km2", SUPERFICIE_KM2))
                .put("raggio_m", raw.optInt("raggio_m", RAGGIO_M));
        JSONObject centers = raw.optJSONObject("centri");
        result.put("centri", centers == null ? new JSONObject() : centers);
        String note = raw.optString("nota", "");
        if (!note.isBlank()) result.put("nota", note);
        return result;
    }

    private static String slug(String raw) {
        String value = raw == null ? "" : raw.trim().toLowerCase(Locale.ROOT);
        return value.replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
    }
}
