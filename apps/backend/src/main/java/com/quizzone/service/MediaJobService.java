package com.quizzone.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.BufferedReader;
import java.io.File;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.function.Function;

/**
 * Lavori di recupero dei contenuti mancanti (seconda versione del pannello
 * MEDIA). Gira solo nei profili locale/kit, mai in produzione cloud, e solo se
 * sul server ci sono Node e ffmpeg. I comandi sono una lista fissa: l'esterno
 * sceglie un id, mai un comando o un parametro libero. Un lavoro alla volta,
 * con log, annullamento e nuovo controllo automatico alla fine.
 *
 * <p>I file scaricati restano fuori dal repository: origine e licenze sono a
 * carico del proprietario.</p>
 */
@Service
public class MediaJobService {

    public record JobDef(String id, String label, String command) {
    }

    public record Status(
            boolean available,
            boolean profileAllowed,
            boolean toolsAvailable,
            String activeJob,
            String state,
            Integer exitCode,
            List<JobDef> jobs,
            List<String> log) {
    }

    /** Lista chiusa dei lavori: ogni voce corrisponde a uno script npm del progetto. */
    public static final List<JobDef> JOBS = List.of(
            new JobDef("karaoke-testi", "Scarica i testi karaoke", "npm run karaoke:testi"),
            new JobDef("scarica-karaoke", "Scarica le clip karaoke", "npm run scarica:karaoke"),
            new JobDef("scarica-musica", "Scarica i brani musicali", "npm run scarica:musica"),
            new JobDef("volti-genera", "Scarica i volti mancanti", "npm run volti:genera"),
            new JobDef("indizi-genera", "Genera gli indizi mancanti", "npm run indizi:genera"),
            new JobDef("caccia-genera", "Genera i dati della Caccia", "npm run caccia:genera"),
            new JobDef("caccia-palata", "Genera la mappa della Caccia", "npm run caccia:palata -- --no-screens"),
            new JobDef("caccia-personaggi", "Genera i personaggi della Caccia", "npm run caccia:personaggi"),
            new JobDef("contenuti-genera", "Rigenera i contenuti locali", "npm run contenuti:genera"));

    private static final Set<String> ALLOWED_PROFILES = Set.of("local", "kit");
    private static final Set<String> CLOUD_PROFILES = Set.of("prod", "production", "cloud");
    private static final int MAX_LOG_LINES = 200;

    private final Path root;
    private final boolean profileAllowed;
    private final boolean toolsAvailable;
    private final MediaCheckService checkService;
    private final Function<JobDef, List<String>> launcher;
    private final Deque<String> log = new ArrayDeque<>();
    private Process process;
    private Thread reader;
    private volatile String activeJob;
    private volatile String state = "IDLE";
    private volatile Integer exitCode;
    private volatile boolean cancelled;

    @Autowired
    public MediaJobService(@Value("${spring.profiles.active:}") String profiles,
            MediaCheckService checkService) {
        this(checkService.root(), profileAllowed(profiles),
                toolsAvailableOnPath() && Files.isRegularFile(checkService.root().resolve("package.json")),
                checkService, MediaJobService::defaultCommand);
    }

    MediaJobService(Path root, boolean profileAllowed, boolean toolsAvailable,
            MediaCheckService checkService, Function<JobDef, List<String>> launcher) {
        this.root = root;
        this.profileAllowed = profileAllowed;
        this.toolsAvailable = toolsAvailable;
        this.checkService = checkService;
        this.launcher = launcher;
    }

    /** In cloud (prod) i lavori restano spenti; il profilo vuoto è la macchina locale di sviluppo. */
    static boolean profileAllowed(String profiles) {
        if (profiles == null || profiles.isBlank()) return true;
        List<String> list = new ArrayList<>();
        for (String part : profiles.split(",")) {
            String clean = part.trim().toLowerCase(Locale.ROOT);
            if (!clean.isEmpty()) list.add(clean);
        }
        if (list.stream().anyMatch(CLOUD_PROFILES::contains)) return false;
        return list.stream().anyMatch(ALLOWED_PROFILES::contains);
    }

    public Status status() {
        boolean available = profileAllowed && toolsAvailable;
        synchronized (log) {
            return new Status(available, profileAllowed, toolsAvailable, activeJob, state, exitCode,
                    JOBS, List.copyOf(log));
        }
    }

    public synchronized Status start(String id) {
        if (!profileAllowed || !toolsAvailable) {
            throw new IllegalStateException("job non disponibile in questo profilo o senza Node/ffmpeg");
        }
        if (activeJob != null) {
            throw new IllegalStateException("un job è già in corso");
        }
        JobDef job = JOBS.stream().filter(item -> item.id().equals(id)).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("job sconosciuto"));
        boolean deep = checkService.snapshot().deep();
        List<String> command = launcher.apply(job);
        ProcessBuilder builder = new ProcessBuilder(command)
                .directory(root.toFile())
                .redirectErrorStream(true);
        builder.environment().put("NO_COLOR", "1");
        synchronized (log) {
            log.clear();
        }
        try {
            Process started = builder.start();
            process = started;
            activeJob = job.id();
            state = "RUNNING";
            exitCode = null;
            cancelled = false;
            reader = new Thread(() -> readOutput(started), "media-job-log");
            reader.setDaemon(true);
            reader.start();
            Thread waiter = new Thread(() -> waitJob(started, deep), "media-job-wait");
            waiter.setDaemon(true);
            waiter.start();
        } catch (IOException error) {
            activeJob = null;
            state = "ERROR";
            appendLog("[errore] avvio non riuscito");
            throw new IllegalStateException("avvio del job non riuscito");
        }
        return status();
    }

    public Status cancel() {
        Process running;
        synchronized (this) {
            running = process;
            if (running == null || activeJob == null) return status();
            cancelled = true;
            try {
                running.descendants().forEach(ProcessHandle::destroyForcibly);
            } catch (RuntimeException ignored) {
                // Il processo può essere già terminato.
            }
            running.destroyForcibly();
        }
        return status();
    }

    private void waitJob(Process started, boolean deep) {
        int code = -1;
        try {
            code = started.waitFor();
        } catch (InterruptedException ignored) {
            Thread.currentThread().interrupt();
        }
        try {
            if (reader != null) reader.join(2000);
        } catch (InterruptedException ignored) {
            Thread.currentThread().interrupt();
        }
        synchronized (this) {
            if (process == started) process = null;
            exitCode = code;
            activeJob = null;
            state = cancelled ? "CANCELLED" : code == 0 ? "DONE" : "ERROR";
        }
        // Alla fine del lavoro (anche annullato) il controllo riparte da solo.
        try {
            checkService.check(deep, true);
        } catch (RuntimeException ignored) {
            // Il prossimo CONTROLLA ORA mostrerà comunque lo stato aggiornato.
        }
    }

    private void readOutput(Process started) {
        try (BufferedReader input = new BufferedReader(
                new InputStreamReader(started.getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = input.readLine()) != null) appendLog(line);
        } catch (IOException ignored) {
            // Processo chiuso o annullato.
        }
    }

    private void appendLog(String line) {
        synchronized (log) {
            log.addLast(line.length() > 400 ? line.substring(0, 400) : line);
            while (log.size() > MAX_LOG_LINES) log.removeFirst();
        }
    }

    private static List<String> defaultCommand(JobDef job) {
        List<String> tokens = List.of(job.command().trim().split("\\s+"));
        if (isWindows()) {
            List<String> wrapped = new ArrayList<>();
            wrapped.add("cmd.exe");
            wrapped.add("/c");
            wrapped.addAll(tokens);
            return wrapped;
        }
        return tokens;
    }

    private static boolean toolsAvailableOnPath() {
        return onPath("node") && onPath("ffmpeg");
    }

    private static boolean onPath(String executable) {
        String path = System.getenv("PATH");
        if (path == null || path.isBlank()) return false;
        boolean windows = isWindows();
        List<String> names = windows
                ? List.of(executable + ".exe", executable + ".cmd", executable + ".bat", executable)
                : List.of(executable);
        for (String folder : path.split(java.util.regex.Pattern.quote(File.pathSeparator))) {
            if (folder.isBlank()) continue;
            for (String name : names) {
                try {
                    Path candidate = Path.of(folder, name);
                    if (Files.isRegularFile(candidate) && (windows || Files.isExecutable(candidate))) {
                        return true;
                    }
                } catch (RuntimeException ignored) {
                    // Voce di PATH non valida.
                }
            }
        }
        return false;
    }

    private static boolean isWindows() {
        return System.getProperty("os.name", "").toLowerCase(Locale.ROOT).contains("win");
    }
}
