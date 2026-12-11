/**
 * Mappa della caccia: manifest, scena, maschera calpestabile e pezzi PNG.
 *
 * <p>Gli asset stanno in `public/assets/treasure-hunt` (ignorati da git, li
 * rigenera `npm run caccia:genera`). Il telefono non riceve mai tesori: qui
 * legge solo geometria, calpestabilità e pezzi di mappa.</p>
 */

import { PHONE_PPM } from './caccia-engine';

export const CACCIA_BASE = '/assets/treasure-hunt';

export interface CacciaChunk {
  file: string;
  row: number;
  column: number;
  x_px: number;
  y_px: number;
  width_px: number;
  height_px: number;
}

export interface CacciaWalkGrid {
  width: number;
  height: number;
  meter_per_cell: number;
  encoding: string;
  bytes: number;
}

export interface CacciaManifest {
  format_version: number;
  id: string;
  name: string;
  generated_at: string;
  attribution: string;
  license: string;
  width_m: number;
  height_m: number;
  meter_per_cell: number;
  scene: string;
  walk: string;
  map: string;
  phone: string;
  phone_chunks: CacciaChunk[];
  /** I pezzi del telefono sono pixel art a tessere, 8 px/m (16 px = 2 m). */
  phone_pixels_per_meter?: number;
  phone_image_size_px?: [number, number];
  image_size_px: [number, number];
  walk_grid: CacciaWalkGrid;
}

export interface CacciaPlace {
  id: string;
  name: string | null;
  short: string;
  kind: string;
  x: number;
  y: number;
  cell: [number, number];
  snap_m: number;
}

export interface CacciaPolygon {
  id: string;
  polygon: [number, number][];
}

export interface CacciaRoad {
  id: string;
  name?: string | null;
  highway?: string;
  points?: [number, number][];
}

export interface CacciaArea extends CacciaPolygon {
  kind: string;
}

export interface CacciaScene {
  width_m: number;
  height_m: number;
  meter_per_cell: number;
  start: { x: number; y: number; cell: [number, number]; snap_m: number };
  places: CacciaPlace[];
  buildings: CacciaPolygon[];
  roads: CacciaRoad[];
  areas: CacciaArea[];
  checks?: { passed?: boolean };
  render?: { pixels_per_meter: number; style: string };
}

export interface CacciaIndexMap {
  id: string;
  name: string;
  generated_at?: string;
  width_m?: number;
  height_m?: number;
  bounds_wgs84?: { west: number; south: number; east: number; north: number };
  map: string;
  scene: string;
  walk: string;
  manifest: string;
  checks_passed: boolean;
}

export interface CacciaIndex {
  maps: CacciaIndexMap[];
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return (await response.json()) as T;
}

export async function loadCacciaIndex(base: string = CACCIA_BASE): Promise<CacciaIndex> {
  return fetchJson<CacciaIndex>(`${base}/index.json`);
}

/**
 * Maschera calpestabile: bit row-major, MSB a sinistra, 1 = calpestabile.
 * Stessa codifica di `pack_mask` in `scripts/caccia/scene.py`.
 */
export function unpackWalk(payload: Uint8Array, width: number, height: number): Uint8Array {
  const rowBytes = (width + 7) >> 3;
  if (payload.length !== rowBytes * height) {
    throw new Error(
      `walk.bin: ${payload.length} byte, attesi ${rowBytes * height} per ${width}×${height}`,
    );
  }
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      data[y * width + x] = (payload[y * rowBytes + (x >> 3)] >> (7 - (x & 7))) & 1;
    }
  }
  return data;
}

export class CacciaMap {
  private constructor(
    readonly slug: string,
    readonly manifest: CacciaManifest,
    readonly scene: CacciaScene,
    readonly walk: Uint8Array,
  ) {}

  static async load(slug: string, base: string = CACCIA_BASE): Promise<CacciaMap> {
    const root = `${base}/${slug}`;
    const manifest = await fetchJson<CacciaManifest>(`${root}/manifest.json`);
    const [scene, walkBytes] = await Promise.all([
      fetchJson<CacciaScene>(`${root}/${manifest.scene}`),
      fetch(`${root}/${manifest.walk}`),
    ]);
    if (!walkBytes.ok) throw new Error(`${root}/${manifest.walk}: HTTP ${walkBytes.status}`);
    const payload = new Uint8Array(await walkBytes.arrayBuffer());
    const grid = manifest.walk_grid;
    return new CacciaMap(slug, manifest, scene, unpackWalk(payload, grid.width, grid.height));
  }

  get widthM(): number {
    return this.manifest.width_m;
  }

  get heightM(): number {
    return this.manifest.height_m;
  }

  get start(): { x: number; y: number } {
    return { x: this.scene.start.x, y: this.scene.start.y };
  }

  /** Pixel della mappa per metro: `map-tv.png` è renderizzata a 2 px/m. */
  get mapPixelsPerMeter(): number {
    return this.manifest.image_size_px[0] / this.manifest.width_m;
  }

  /** I pezzi del telefono hanno una scala propria (8 px/m), senza targhette. */
  get phonePixelsPerMeter(): number {
    return this.manifest.phone_pixels_per_meter ?? this.mapPixelsPerMeter;
  }

  isWalkableCell(cx: number, cy: number): boolean {
    const grid = this.manifest.walk_grid;
    if (cx < 0 || cy < 0 || cx >= grid.width || cy >= grid.height) return false;
    return this.walk[cy * grid.width + cx] === 1;
  }

  isWalkable(x: number, y: number): boolean {
    return this.isWalkableCell(Math.floor(x), Math.floor(y));
  }
}

/**
 * Pezzi PNG del telefono, caricati a richiesta.
 *
 * <p>La mappa del telefono è pixel art a tessere da 16 px (2 m), resa pezzo per
 * pezzo dal generatore e ritagliata in pezzi da 1024 px: qui si disegna solo ciò
 * che tocca la vista, alla scala della camera (0,8× per la vista larga).
 * I nomi dei luoghi non sono nelle tessere: li scrive il componente del telefono.</p>
 */
export class CacciaChunks {
  private readonly images = new Map<string, HTMLImageElement>();
  private readonly failed = new Set<string>();

  constructor(private readonly map: CacciaMap, private readonly base: string) {}

  /** Disegna i pezzi visibili con la loro scala intera (2× per Palata). */
  draw(
    ctx: CanvasRenderingContext2D,
    leftM: number,
    topM: number,
    ppm: number = PHONE_PPM,
  ): void {
    const manifest = this.map.manifest;
    const phonePpm = this.map.phonePixelsPerMeter;
    const scale = ppm / phonePpm;
    const rightM = leftM + ctx.canvas.width / ppm;
    const bottomM = topM + ctx.canvas.height / ppm;
    for (const chunk of manifest.phone_chunks) {
      const xM = chunk.x_px / phonePpm;
      const yM = chunk.y_px / phonePpm;
      const wM = chunk.width_px / phonePpm;
      const hM = chunk.height_px / phonePpm;
      if (xM + wM <= leftM || yM + hM <= topM || xM >= rightM || yM >= bottomM) continue;
      const image = this.image(chunk.file);
      if (image === null) continue;
      const dx = Math.round((xM - leftM) * ppm);
      const dy = Math.round((yM - topM) * ppm);
      ctx.drawImage(image, dx, dy, Math.round(chunk.width_px * scale), Math.round(chunk.height_px * scale));
    }
  }

  private image(file: string): HTMLImageElement | null {
    const cached = this.images.get(file);
    if (cached) return cached.complete && cached.naturalWidth > 0 ? cached : null;
    if (this.failed.has(file)) return null;
    const image = new Image();
    image.decoding = 'async';
    image.src = `${this.base}/${this.map.slug}/${file}`;
    image.addEventListener('error', () => this.failed.add(file));
    this.images.set(file, image);
    return null;
  }
}

export function mapImageUrl(map: CacciaMap, base: string = CACCIA_BASE): string {
  return `${base}/${map.slug}/${map.manifest.map}`;
}
