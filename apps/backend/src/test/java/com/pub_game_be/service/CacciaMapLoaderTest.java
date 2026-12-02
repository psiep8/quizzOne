package com.pub_game_be.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CacciaMapLoaderTest {

    @TempDir
    Path temp;

    @Test
    void caricaManifestScenaEWalkBin() throws IOException {
        Path root = temp.resolve("maps");
        Path folder = root.resolve("palata");
        Files.createDirectories(folder);
        Files.writeString(folder.resolve("manifest.json"), """
                {
                  "name": "Palata di prova",
                  "attribution": "test",
                  "width_m": 10.0,
                  "height_m": 10.0,
                  "meter_per_cell": 1.0,
                  "walk_grid": {"width": 10, "height": 10},
                  "walk": "walk.bin",
                  "scene": "scene.json"
                }
                """);
        Files.writeString(folder.resolve("scene.json"), """
                {"start": {"x": 4.5, "y": 6.5}}
                """);
        byte[] walk = new byte[20];
        Arrays.fill(walk, (byte) 0xFF);
        Files.write(folder.resolve("walk.bin"), walk);

        CacciaMap map = new CacciaMapLoader(root.toString()).load("palata");

        assertThat(map.slug()).isEqualTo("palata");
        assertThat(map.name()).isEqualTo("Palata di prova");
        assertThat(map.widthM()).isEqualTo(10.0);
        assertThat(map.heightM()).isEqualTo(10.0);
        assertThat(map.startX()).isEqualTo(4.5);
        assertThat(map.startY()).isEqualTo(6.5);
        assertThat(map.walkable(4.5, 6.5)).isTrue();
        assertThat(map.walkable(10.5, 5.0)).isFalse();
        assertThat(map.walkable(-0.1, 5.0)).isFalse();
    }

    @Test
    void unaMascheraDiDimensioneSbagliataVieneRifiutata() throws IOException {
        Path root = temp.resolve("maps");
        Path folder = root.resolve("rotta");
        Files.createDirectories(folder);
        Files.writeString(folder.resolve("manifest.json"), """
                {
                  "width_m": 10.0, "height_m": 10.0,
                  "walk_grid": {"width": 10, "height": 10},
                  "scene": "scene.json"
                }
                """);
        Files.writeString(folder.resolve("scene.json"), "{\"start\":{\"x\":1,\"y\":1}}");
        Files.write(folder.resolve("walk.bin"), new byte[3]);

        assertThatThrownBy(() -> new CacciaMapLoader(root.toString()).load("rotta"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("walk.bin");
    }
}
