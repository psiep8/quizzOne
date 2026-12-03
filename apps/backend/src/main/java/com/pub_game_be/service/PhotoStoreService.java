package com.pub_game_be.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * Foto dei tavoli (N-52).
 *
 * <p>Le foto restano sulla macchina della serata, in
 * {@code data/photos/<partita>/<squadra>.<ext>}: nessun servizio esterno, nessun
 * account, nessun caricamento sul cloud. Il nome della squadra diventa uno slug
 * sicuro (niente {@code ..}, niente separatori) e il tipo si riconosce dai primi
 * byte del file, non dall'estensione dichiarata dal browser.</p>
 */
@Service
public class PhotoStoreService {

    /** Oltre questo peso una foto del telefono non serve: si rifiuta. */
    public static final int MAX_BYTES = 8 * 1024 * 1024;

    private static final Pattern SLUG = Pattern.compile("[a-z0-9][a-z0-9-]{0,39}");
    private static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF};
    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G'};

    private final Path baseDir;

    public PhotoStoreService(@Value("${game.photos.dir:data/photos}") String dir) {
        this.baseDir = Path.of(dir);
    }

    /** Fotografia salvata: URL relativo e quando è arrivata. */
    public record Foto(String team, String url, String savedAt, long bytes) {
    }

    /** Salva (o sostituisce) la foto di una squadra. */
    public Foto save(long gameId, String team, byte[] data) {
        String slug = slug(team);
        String ext = imageExtension(data);
        Path dir = gameDir(gameId);
        try {
            Files.createDirectories(dir);
            Path target = dir.resolve(slug + "." + ext);
            Files.write(target, data);
            // Una nuova foto sostituisce anche un formato diverso.
            for (String other : List.of("jpg", "png", "webp")) {
                if (!other.equals(ext)) {
                    Files.deleteIfExists(dir.resolve(slug + "." + other));
                }
            }
            return new Foto(slug, url(gameId, slug), Instant.now().toString(), data.length);
        } catch (IOException error) {
            throw new IllegalStateException("Foto non salvata: " + error.getMessage(), error);
        }
    }

    /** Foto presenti per la partita, in ordine di squadra. */
    public List<Foto> list(long gameId) {
        Path dir = gameDir(gameId);
        if (!Files.isDirectory(dir)) {
            return List.of();
        }
        List<Foto> out = new ArrayList<>();
        try (var files = Files.list(dir)) {
            files.filter(Files::isRegularFile).forEach(path -> {
                String name = path.getFileName().toString();
                int dot = name.lastIndexOf('.');
                if (dot <= 0) {
                    return;
                }
                try {
                    out.add(new Foto(
                            name.substring(0, dot),
                            url(gameId, name.substring(0, dot)),
                            Files.getLastModifiedTime(path).toInstant().toString(),
                            Files.size(path)));
                } catch (IOException ignored) {
                    // Un file appena spostato non entra nell'elenco: si riprova al prossimo giro.
                }
            });
        } catch (IOException error) {
            throw new IllegalStateException("Elenco foto non leggibile: " + error.getMessage(), error);
        }
        out.sort(Comparator.comparing(Foto::team));
        return out;
    }

    /** Byte della foto, se c'è. */
    public Optional<Path> file(long gameId, String team) {
        String slug = slug(team);
        Path dir = gameDir(gameId);
        for (String ext : List.of("jpg", "png", "webp")) {
            Path candidate = dir.resolve(slug + "." + ext);
            if (Files.isRegularFile(candidate)) {
                return Optional.of(candidate);
            }
        }
        return Optional.empty();
    }

    public String contentType(Path file) {
        String name = file.getFileName().toString().toLowerCase(Locale.ROOT);
        if (name.endsWith(".png")) {
            return "image/png";
        }
        if (name.endsWith(".webp")) {
            return "image/webp";
        }
        return "image/jpeg";
    }

    /** Cancella la foto di una squadra. */
    public boolean delete(long gameId, String team) {
        Optional<Path> file = file(gameId, team);
        try {
            if (file.isPresent()) {
                Files.deleteIfExists(file.get());
                return true;
            }
            return false;
        } catch (IOException error) {
            throw new IllegalStateException("Foto non cancellata: " + error.getMessage(), error);
        }
    }

    /** Cancella tutte le foto della partita (restano le altre serate). */
    public int deleteAll(long gameId) {
        Path dir = gameDir(gameId);
        if (!Files.isDirectory(dir)) {
            return 0;
        }
        int removed = 0;
        try (var files = Files.list(dir)) {
            for (Path path : files.filter(Files::isRegularFile).toList()) {
                Files.deleteIfExists(path);
                removed++;
            }
        } catch (IOException error) {
            throw new IllegalStateException("Foto non cancellate: " + error.getMessage(), error);
        }
        return removed;
    }

    /** Nome squadra → pezzo di nome file innocuo. */
    public static String slug(String team) {
        String cleaned = team == null ? "" : team.trim().toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-+|-+$)", "");
        if (cleaned.isEmpty()) {
            throw new IllegalArgumentException("Nome squadra mancante");
        }
        if (!SLUG.matcher(cleaned).matches()) {
            cleaned = cleaned.substring(0, 40).replaceAll("-+$", "");
        }
        if (!SLUG.matcher(cleaned).matches()) {
            throw new IllegalArgumentException("Nome squadra non valido");
        }
        return cleaned;
    }

    private Path gameDir(long gameId) {
        if (gameId <= 0) {
            throw new IllegalArgumentException("Partita non valida");
        }
        return baseDir.resolve(Long.toString(gameId));
    }

    private String url(long gameId, String slug) {
        return "/games/" + gameId + "/photos/" + slug + "/file";
    }

    /** Riconosce JPEG, PNG e WebP dai primi byte. */
    static String imageExtension(byte[] data) {
        if (data == null || data.length < 12) {
            throw new IllegalArgumentException("Immagine vuota");
        }
        if (data.length > MAX_BYTES) {
            throw new IllegalArgumentException("Immagine troppo grande");
        }
        if (startsWith(data, JPEG)) {
            return "jpg";
        }
        if (startsWith(data, PNG)) {
            return "png";
        }
        if (data[0] == 'R' && data[1] == 'I' && data[2] == 'F' && data[3] == 'F'
                && data[8] == 'W' && data[9] == 'E' && data[10] == 'B' && data[11] == 'P') {
            return "webp";
        }
        throw new IllegalArgumentException("Formato immagine non supportato");
    }

    private static boolean startsWith(byte[] data, byte[] prefix) {
        if (data.length < prefix.length) {
            return false;
        }
        for (int index = 0; index < prefix.length; index++) {
            if (data[index] != prefix[index]) {
                return false;
            }
        }
        return true;
    }
}
