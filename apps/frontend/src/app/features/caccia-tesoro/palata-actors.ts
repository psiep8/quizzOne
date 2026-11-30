import { InjectionToken, Signal } from '@angular/core';

/** Cella della griglia (colonna, riga). */
export type Cell = readonly [number, number];

export interface PalataTeam {
  readonly name: string;
  readonly color: string;
}

/** Colori delle squadre: sono gli accenti del tema, non tinte inventate. */
export const PALATA_TEAMS: readonly PalataTeam[] = [
  { name: 'ROSSI', color: '#ff4d2e' },
  { name: 'GIALLI', color: '#ffc53d' },
  { name: 'BLU', color: '#2f5bff' },
  { name: 'VERDI', color: '#8be3c4' },
];

export type PalataGender = 'uomo' | 'donna';

export const PALATA_GENDERS: readonly { id: PalataGender; label: string }[] = [
  { id: 'donna', label: 'DONNA' },
  { id: 'uomo', label: 'UOMO' },
];

/**
 * Riga della sprite sheet: prima i quattro uomini, poi le quattro donne, nello
 * stesso ordine di `PALATA_TEAMS` (vedi `CHARACTERS` in `tools/palata_sprites.py`).
 */
export function spriteRow(gender: PalataGender, teamIndex: number): number {
  return (gender === 'donna' ? PALATA_TEAMS.length : 0) + teamIndex;
}

/** Giocatore o squadra da disegnare sulla mappa. */
export interface PalataActor {
  readonly id: string;
  readonly label: string;
  readonly color: string;
  readonly cell: Cell;
}

/** Quello che il disegno della TV deve mostrare. */
export interface PalataSnapshot {
  readonly actors: readonly PalataActor[];
  readonly coins: readonly Cell[];
}

export const EMPTY_SNAPSHOT: PalataSnapshot = { actors: [], coins: [] };

/**
 * Sorgente dei dati della vista TV. Oggi c'è la demo (`PalataDemoActors`); quando
 * arriveranno i dati veri basta fornire un'altra implementazione su questa
 * injection token, il disegno non cambia.
 */
export interface PalataActorsSource {
  readonly snapshot: Signal<PalataSnapshot>;
  start(grid: readonly string[], start: Cell): void;
  stop(): void;
}

export const PALATA_ACTORS_SOURCE = new InjectionToken<PalataActorsSource>(
  'PALATA_ACTORS_SOURCE',
);
