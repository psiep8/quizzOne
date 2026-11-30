import { TreasureHuntCell } from '../../treasure-hunt/treasure-hunt-game.component';

/** Tre monete ogni quattro partecipanti, arrotondate. */
export const COINS_PER_PLAYER = 3 / 4;

/** Le celle su cui si può camminare nel gioco: strada e prato. */
const WALKABLE = new Set(['R', 'G']);

/** Le monete del bonus: tre quarti dei partecipanti, almeno una. */
export function coinCountFor(players: number): number {
  if (!Number.isFinite(players) || players <= 0) {
    return 0;
  }
  return Math.max(1, Math.round(players * COINS_PER_PLAYER));
}

/**
 * Sceglie dove mettere le monete sulla griglia del telefono.
 *
 * Una moneta copre 2x2 celle del telefono (una cella della TV): viene presa
 * solo se **tutte e quattro** sono calpestabili, così non finisce mai su un
 * tetto o dentro un muro. Le celle restituite sono in coordinate della TV.
 */
export function pickCoins(
  phoneGrid: readonly string[],
  count: number,
  random: () => number = Math.random,
): TreasureHuntCell[] {
  const rows = phoneGrid.length;
  const columns = phoneGrid[0]?.length ?? 0;
  const walkable = (x: number, y: number): boolean =>
    Boolean(phoneGrid[y] && WALKABLE.has(phoneGrid[y][x]));

  const candidates: TreasureHuntCell[] = [];
  for (let y = 0; y + 1 < rows; y += 2) {
    for (let x = 0; x + 1 < columns; x += 2) {
      const open =
        walkable(x, y) && walkable(x + 1, y) && walkable(x, y + 1) && walkable(x + 1, y + 1);
      if (open) {
        candidates.push([x / 2, y / 2]);
      }
    }
  }

  const wanted = Math.min(Math.max(0, Math.floor(count)), candidates.length);
  for (let index = candidates.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [candidates[index], candidates[swap]] = [candidates[swap], candidates[index]];
  }
  return candidates.slice(0, wanted);
}
