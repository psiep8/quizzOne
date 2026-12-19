/**
 * PP-06: un solo posto per i campi media dei brani.
 *
 * Musica, Azzardo e Karaoke arrivano da payload con nomi diversi (`title` /
 * `titolo`, `previewUrl` / `file`, `albumCover` / `coverUrl`). Qui si
 * normalizzano anteprima, copertina, titolo e artista, così i tre giochi usano
 * lo stesso modulo e gli stessi fallback.
 */
export interface TrackMediaLike {
  title?: string | null;
  songTitle?: string | null;
  titolo?: string | null;
  artist?: string | null;
  artista?: string | null;
  previewUrl?: string | null;
  file?: string | null;
  albumCover?: string | null;
  coverUrl?: string | null;
}

function clean(value: unknown): string {
  return String(value ?? '').trim();
}

export function trackTitle(track: TrackMediaLike | null | undefined): string {
  return clean(track?.title) || clean(track?.songTitle) || clean(track?.titolo);
}

export function trackArtist(track: TrackMediaLike | null | undefined): string {
  return clean(track?.artist) || clean(track?.artista);
}

export function trackPreviewUrl(track: TrackMediaLike | null | undefined): string {
  return clean(track?.previewUrl) || clean(track?.file);
}

export function trackCoverUrl(track: TrackMediaLike | null | undefined): string {
  return clean(track?.albumCover) || clean(track?.coverUrl);
}

/** Iniziale maiuscola per il fallback grafico della copertina. */
export function coverLetter(track: TrackMediaLike | null | undefined): string {
  const source = trackTitle(track) || trackArtist(track);
  const match = source.match(/[\p{L}\p{N}]/u);
  return (match ? match[0] : 'A').toUpperCase();
}
