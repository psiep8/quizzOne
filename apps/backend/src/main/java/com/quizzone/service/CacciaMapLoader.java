package com.quizzone.service;

import org.json.JSONArray;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

/**
 * Legge gli asset della caccia (manifest, scena e {@code walk.bin}) dalla
 * cartella generata da {@code npm run caccia:genera}.
 *
 * <p>In sviluppo la cartella è sotto il frontend; in produzione si può
 * indicare con {@code quizzone.caccia.assets-root}. Il percorso predefinito
 * prova sia la radice del repository sia {@code apps/backend}, così il comando
 * funziona da entrambe le cartelle.</p>
 */
@Component
public class CacciaMapLoader {

    static final String DEFAULT_ASSETS = "apps/frontend/public/assets/treasure-hunt";
    private static final List<String> FALLBACKS = List.of(
            DEFAULT_ASSETS,
            "../frontend/public/assets/treasure-hunt",
            "public/assets/treasure-hunt");

    private final Path configuredRoot;
    private final ConcurrentMap<String, CacciaMap> cache = new ConcurrentHashMap<>();

    public CacciaMapLoader(@Value("${quizzone.caccia.assets-root:}") String configuredRoot) {
        this.configuredRoot = configuredRoot == null || configuredRoot.isBlank()
                ? null
                : Path.of(configuredRoot.trim());
    }

    public CacciaMap load(String slug) {
        String key = slug == null ? "" : slug.trim();
        if (key.isEmpty()) {
            throw new IllegalArgumentException("Serve lo slug della mappa della caccia");
        }
        return cache.computeIfAbsent(key, this::read);
    }

    private CacciaMap read(String slug) {
        Path root = root();
        Path folder = root.resolve(slug);
        JSONObject manifest = readJson(folder.resolve("manifest.json"));
        JSONObject grid = manifest.optJSONObject("walk_grid");
        if (grid == null) {
            throw new IllegalStateException("manifest.json: manca walk_grid per " + slug);
        }
        int cols = grid.getInt("width");
        int rows = grid.getInt("height");
        double meterPerCell = manifest.optDouble("meter_per_cell", grid.optDouble("meter_per_cell", 1.0));
        Path walkPath = folder.resolve(manifest.optString("walk", "walk.bin"));
        byte[] walk;
        try {
            walk = Files.readAllBytes(walkPath);
        } catch (IOException error) {
            throw new IllegalStateException("walk.bin non leggibile per " + slug + ": " + error.getMessage(), error);
        }

        JSONObject scene = readJson(folder.resolve(manifest.optString("scene", "scene.json")));
        JSONObject start = scene.optJSONObject("start");
        double width = manifest.getDouble("width_m");
        double height = manifest.getDouble("height_m");
        double startX = start == null ? width / 2 : start.optDouble("x", width / 2);
        double startY = start == null ? height / 2 : start.optDouble("y", height / 2);
        return new CacciaMap(
                slug,
                manifest.optString("name", slug),
                manifest.optString("attribution", "© OpenStreetMap contributors"),
                width,
                height,
                meterPerCell,
                cols,
                rows,
                walk,
                startX,
                startY,
                places(scene));
    }

    /**
     * Luoghi nominati della scena, in metri. Servono a dare meno punti ai
     * forzieri vicino ai posti famosi e più punti a quelli sperduti.
     */
    private List<CacciaMap.Place> places(JSONObject scene) {
        List<CacciaMap.Place> places = new ArrayList<>();
        JSONArray rows = scene.optJSONArray("places");
        if (rows == null) return places;
        for (Object value : rows) {
            if (!(value instanceof JSONObject row)) continue;
            double x = row.optDouble("x", Double.NaN);
            double y = row.optDouble("y", Double.NaN);
            if (!Double.isFinite(x) || !Double.isFinite(y)) continue;
            String name = row.optString("short", row.optString("name", ""));
            places.add(new CacciaMap.Place(name, x, y));
        }
        return places;
    }

    private Path root() {
        if (configuredRoot != null) {
            if (!Files.isDirectory(configuredRoot)) {
                throw new IllegalStateException("quizzone.caccia.assets-root non esiste: " + configuredRoot);
            }
            return configuredRoot;
        }
        for (String candidate : FALLBACKS) {
            Path path = Path.of(candidate);
            if (Files.isDirectory(path)) {
                return path;
            }
        }
        throw new IllegalStateException(
                "Asset della caccia non trovati; rigenerali con npm run caccia:genera "
                        + "oppure indica quizzone.caccia.assets-root");
    }

    private JSONObject readJson(Path path) {
        try {
            return new JSONObject(Files.readString(path, StandardCharsets.UTF_8));
        } catch (IOException error) {
            throw new IllegalStateException(path + " non leggibile: " + error.getMessage(), error);
        }
    }
}
