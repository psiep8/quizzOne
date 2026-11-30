/**
 * Una mappa per la caccia al tesoro. Cambiare paese vuol dire aggiungere una
 * voce qui e rigenerare i cinque file nella sua cartella: il componente non
 * conosce più nessun nome proprio.
 *
 * I file che il componente si aspetta dentro `assets`:
 *
 *     map.png          mappa intera per la TV (una immagine, anche grande)
 *     grid.json        griglia dei tile della TV, con `start.cell`
 *     phone-grid.json  griglia del telefono (celle più fini)
 *     phone-atlas.png  atlante delle celle del telefono, una riga di tile
 *     characters.png   personaggi: una riga per ognuno, otto frame da 32 px
 */
export interface TreasureMap {
  readonly id: string;
  /** Nome che compare a schermo, es. "PALATA". */
  readonly name: string;
  /** Quanti metri copre una cella della mappa della TV. */
  readonly metersPerTile: number;
  /** Cartella pubblica con gli asset generati per questo paese. */
  readonly assets: string;
}

export const PALATA_MAP: TreasureMap = {
  id: 'palata',
  name: 'PALATA',
  metersPerTile: 9,
  assets: '/assets/treasure-hunt/palata',
};

/** Le mappe disponibili, per id. */
export const TREASURE_MAPS: Readonly<Record<string, TreasureMap>> = {
  palata: PALATA_MAP,
};

export const DEFAULT_TREASURE_MAP = PALATA_MAP;

export function treasureMapFor(id: string | null | undefined): TreasureMap {
  return (id && TREASURE_MAPS[id]) || DEFAULT_TREASURE_MAP;
}
