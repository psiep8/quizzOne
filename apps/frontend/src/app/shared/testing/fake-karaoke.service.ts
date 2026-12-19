import { Observable, of } from 'rxjs';
import { KaraokeManche, KaraokeStatus } from '../../features/bonus/karaoke/karaoke.service';

/**
 * KaraokeService finto per i test della TV: il servizio vero parla HTTP e in
 * `TestBed` senza `HttpClient` farebbe fallire la creazione del componente.
 */
export class FakeKaraokeService {
  status: KaraokeStatus = { canzoni: 64, pronte: 64, minimo: 5, ok: true };
  banca: KaraokeManche[] = [];

  getStatus(): Observable<KaraokeStatus | null> {
    return of(this.status);
  }

  getBanca(): Observable<KaraokeManche[]> {
    return of(this.banca);
  }

  saveSync(titolo: string, syncOffsetMs: number, syncVerified?: boolean): Observable<{
    titolo: string; syncOffsetMs: number; syncVerified: boolean;
  } | null> {
    const song = this.banca.find((row) => row.titolo === titolo);
    if (song) {
      song.syncOffsetMs = syncOffsetMs;
      if (typeof syncVerified === 'boolean') song.syncVerified = syncVerified;
    }
    return of({ titolo, syncOffsetMs, syncVerified: syncVerified ?? song?.syncVerified ?? false });
  }
}
