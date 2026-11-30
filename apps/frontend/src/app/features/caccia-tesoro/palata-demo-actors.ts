import { Injectable, signal } from '@angular/core';

import {
  Cell,
  PALATA_TEAMS,
  PalataActorsSource,
  PalataSnapshot,
  EMPTY_SNAPSHOT,
} from './palata-actors';

const BOT_MS = 340;
const COIN_CHANCE = 0.35;
const WALKABLE = new Set(['R', 'G']);

const OFFSETS: readonly Cell[] = [
  [0, 0],
  [2, 0],
  [0, 2],
  [-2, 0],
];

/**
 * Sorgente finta per la TV: quattro puntini che vagano di cella in cella e
 * lasciano una moneta ogni tanto. Serve solo a vedere la vista finché le
 * posizioni vere non arrivano dal server; si sostituisce fornendo un'altra
 * `PALATA_ACTORS_SOURCE` sulla route.
 */
@Injectable()
export class PalataDemoActors implements PalataActorsSource {
  private readonly state = signal<PalataSnapshot>(EMPTY_SNAPSHOT);
  readonly snapshot = this.state.asReadonly();

  private grid: readonly string[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;

  start(grid: readonly string[], start: Cell): void {
    this.stop();
    this.grid = grid;
    const actors = PALATA_TEAMS.map((team, index) => {
      const [dx, dy] = OFFSETS[index % OFFSETS.length];
      const cell = this.nearestWalkable(start[0] + dx, start[1] + dy) ?? start;
      return { id: team.name.toLowerCase(), label: team.name, color: team.color, cell };
    });
    this.state.set({ actors, coins: [] });
    this.timer = setInterval(() => this.tick(), BOT_MS);
  }

  stop(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private tick(): void {
    const { actors, coins } = this.state();
    const nextCoins = new Map(coins.map((cell) => [`${cell[0]},${cell[1]}`, cell]));
    const moved = actors.map((actor) => {
      const options = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].filter(([dx, dy]) => this.isWalkable(actor.cell[0] + dx, actor.cell[1] + dy));
      if (options.length === 0) {
        return actor;
      }
      const [dx, dy] = options[Math.floor(Math.random() * options.length)];
      const cell: Cell = [actor.cell[0] + dx, actor.cell[1] + dy];
      if (Math.random() < COIN_CHANCE) {
        nextCoins.set(`${cell[0]},${cell[1]}`, cell);
      }
      return { ...actor, cell };
    });
    this.state.set({ actors: moved, coins: [...nextCoins.values()] });
  }

  private isWalkable(x: number, y: number): boolean {
    const row = this.grid[y];
    return Boolean(row && WALKABLE.has(row[x]));
  }

  private nearestWalkable(x: number, y: number): Cell | null {
    for (let radius = 0; radius <= 4; radius += 1) {
      for (let dy = -radius; dy <= radius; dy += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) {
            continue;
          }
          if (this.isWalkable(x + dx, y + dy)) {
            return [x + dx, y + dy];
          }
        }
      }
    }
    return null;
  }
}
