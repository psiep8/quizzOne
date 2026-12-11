package com.quizzone.service;

import java.util.List;

/**
 * Mappa della caccia come la conosce il server: dimensioni, punto di partenza e
 * maschera calpestabile cotta dal generatore.
 *
 * <p>La maschera è la stessa di {@code walk.bin}: bit row-major, MSB a sinistra,
 * 1 = calpestabile. Il server non si fida della posizione del telefono e può
 * quindi rifiutare una cella che il client dichiara libera.</p>
 */
public final class CacciaMap {

    private final String slug;
    private final String name;
    private final String attribution;
    private final double widthM;
    private final double heightM;
    private final double meterPerCell;
    private final int cols;
    private final int rows;
    private final byte[] walk;
    private final double startX;
    private final double startY;
    /** Luoghi con un nome (piazza, chiesa, bar): i posti «famosi» della mappa. */
    private final List<Place> places;

    /** Luogo nominato della scena, in metri. */
    public record Place(String name, double x, double y) {
    }

    public CacciaMap(
            String slug,
            String name,
            String attribution,
            double widthM,
            double heightM,
            double meterPerCell,
            int cols,
            int rows,
            byte[] walk,
            double startX,
            double startY) {
        this(slug, name, attribution, widthM, heightM, meterPerCell, cols, rows, walk,
                startX, startY, List.of());
    }

    public CacciaMap(
            String slug,
            String name,
            String attribution,
            double widthM,
            double heightM,
            double meterPerCell,
            int cols,
            int rows,
            byte[] walk,
            double startX,
            double startY,
            List<Place> places) {
        if (widthM <= 0 || heightM <= 0 || meterPerCell <= 0 || cols < 1 || rows < 1) {
            throw new IllegalArgumentException("Mappa della caccia non valida");
        }
        int rowBytes = (cols + 7) >> 3;
        if (walk == null || walk.length != rowBytes * rows) {
            throw new IllegalArgumentException(
                    "walk.bin: " + (walk == null ? 0 : walk.length) + " byte, attesi "
                            + (rowBytes * rows) + " per " + cols + "x" + rows);
        }
        this.slug = slug;
        this.name = name;
        this.attribution = attribution;
        this.widthM = widthM;
        this.heightM = heightM;
        this.meterPerCell = meterPerCell;
        this.cols = cols;
        this.rows = rows;
        this.walk = walk.clone();
        this.startX = clamp(startX, 0, widthM);
        this.startY = clamp(startY, 0, heightM);
        this.places = places == null ? List.of() : places.stream()
                .filter(place -> place != null
                        && Double.isFinite(place.x()) && Double.isFinite(place.y()))
                .toList();
    }

    public String slug() {
        return slug;
    }

    public String name() {
        return name;
    }

    public String attribution() {
        return attribution;
    }

    public double widthM() {
        return widthM;
    }

    public double heightM() {
        return heightM;
    }

    public double meterPerCell() {
        return meterPerCell;
    }

    public double startX() {
        return startX;
    }

    /** Luoghi nominati della mappa; vuoto se la scena non li ha. */
    public List<Place> places() {
        return places;
    }

    public double startY() {
        return startY;
    }

    /** La cella che contiene il punto è calpestabile? */
    public boolean walkable(double x, double y) {
        if (!Double.isFinite(x) || !Double.isFinite(y)) {
            return false;
        }
        int cellX = (int) Math.floor(x / meterPerCell);
        int cellY = (int) Math.floor(y / meterPerCell);
        if (cellX < 0 || cellY < 0 || cellX >= cols || cellY >= rows) {
            return false;
        }
        int rowBytes = (cols + 7) >> 3;
        int index = cellY * rowBytes + (cellX >> 3);
        return (walk[index] & (0x80 >>> (cellX & 7))) != 0;
    }

    private static double clamp(double value, double min, double max) {
        return Math.max(min, Math.min(max, value));
    }
}
