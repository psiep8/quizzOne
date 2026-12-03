package com.pub_game_be.config;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class MusicThemePinTest {

    @Test
    void spentoDiDefault() {
        MusicThemePin pin = new MusicThemePin(null, "");

        assertThat(pin.active()).isFalse();
        assertThat(pin.theme()).isEmpty();
    }

    @Test
    void fissaIlTemaQuandoIlTestLoChiede() {
        MusicThemePin pin = new MusicThemePin("  Colonne sonore ", "");

        assertThat(pin.active()).isTrue();
        assertThat(pin.theme()).isEqualTo("Colonne sonore");
    }

    @Test
    void inProduzioneNonEAmmesso() {
        assertThatThrownBy(() -> new MusicThemePin("Colonne sonore", "prod"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("PUBGAME_MUSIC_THEME");

        // Con il pin spento anche il profilo di produzione parte.
        assertThat(new MusicThemePin("", "prod").active()).isFalse();
    }
}
