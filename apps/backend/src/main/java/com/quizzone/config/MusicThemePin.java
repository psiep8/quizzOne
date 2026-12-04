package com.quizzone.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Tema di Musica fissato dai soli test E2E.
 *
 * <p>Il tema lo sceglie il server a caso tra quelli non ancora usati nella
 * partita. La prova T-5 ha bisogno di un round sul tema «Colonne sonore», che
 * altrimenti esce una volta ogni dieci: {@code QUIZZONE_MUSIC_THEME} (binding
 * rilassato di {@code quizzone.music.theme}) mette quel tema in testa al
 * sacchetto. Vuoto di default, quindi la serata vera non cambia di un brano.</p>
 *
 * <p>In produzione un tema fissato è un errore di configurazione e ferma
 * l'avvio: una serata con la Musica sempre sullo stesso tema falserebbe la
 * scaletta.</p>
 */
@Component
public class MusicThemePin {

    private static final String PROD_PROFILE = "prod";

    private final String theme;

    public MusicThemePin(
            @Value("${quizzone.music.theme:}") String theme,
            @Value("${spring.profiles.active:}") String profiles) {
        String clean = theme == null ? "" : theme.trim();
        if (!clean.isEmpty() && isProd(profiles)) {
            throw new IllegalStateException(
                    "QUIZZONE_MUSIC_THEME=" + clean + " non è ammesso in produzione: "
                            + "il tema fissato serve ai soli test E2E.");
        }
        this.theme = clean;
    }

    /** Pin spento: il servizio senza Spring (test unitari) parte da qui. */
    public static MusicThemePin off() {
        return new MusicThemePin("", "");
    }

    /** Vero solo quando un test E2E ha fissato il tema. */
    public boolean active() {
        return !theme.isEmpty();
    }

    /** Tema richiesto dai test, stringa vuota quando il pin è spento. */
    public String theme() {
        return theme;
    }

    private static boolean isProd(String profiles) {
        for (String profile : profiles.split(",")) {
            if (PROD_PROFILE.equalsIgnoreCase(profile.trim())) {
                return true;
            }
        }
        return false;
    }
}
