import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { KaraokeSyncPanelComponent } from './karaoke-sync-panel.component';
import { KaraokeManche, KaraokeService } from '../../bonus/karaoke/karaoke.service';

const manche: KaraokeManche = {
  manche: 1,
  punti: 100,
  titolo: 'Brano prova',
  artista: 'Artista prova',
  anno: 2020,
  file: '/media/music/prova.m4a',
  offsetMs: 0,
  syncOffsetMs: 0,
  syncVerified: false,
  testiPronti: true,
  righe: [
    { indice: 1, inizioMs: 0, testo: 'Prima riga' },
    { indice: 2, inizioMs: 3000, testo: 'Seconda riga' },
  ],
  risposte: [],
};

describe('KaraokeSyncPanelComponent', () => {
  let fixture: ComponentFixture<KaraokeSyncPanelComponent>;
  let component: KaraokeSyncPanelComponent;
  let service: {
    getBanca: ReturnType<typeof vi.fn>;
    saveSync: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    service = {
      getBanca: vi.fn(() => of([{ ...manche }])),
      saveSync: vi.fn((titolo: string, syncOffsetMs: number, syncVerified?: boolean) =>
        of({ titolo, syncOffsetMs, syncVerified: syncVerified ?? false })),
    };
    await TestBed.configureTestingModule({
      imports: [KaraokeSyncPanelComponent],
      providers: [{ provide: KaraokeService, useValue: service }],
    }).compileComponents();
    fixture = TestBed.createComponent(KaraokeSyncPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('carica la banca e seleziona il primo brano con testo', () => {
    expect(component.readySongs().length).toBe(1);
    expect(component.selectedTitle()).toBe('Brano prova');
    expect(component.offset()).toBe(0);
  });

  it('i pulsanti ±100 ms salvano syncOffsetMs sul server', () => {
    component.shift(100);
    expect(service.saveSync).toHaveBeenCalledWith('Brano prova', 100, undefined);
    expect(component.offset()).toBe(100);

    component.shift(-100);
    expect(service.saveSync).toHaveBeenCalledWith('Brano prova', 0, undefined);
    expect(component.offset()).toBe(0);
  });

  it('SEGNA VERIFICATA salva syncVerified=true e aggiorna il brano', () => {
    component.toggleVerified();
    expect(service.saveSync).toHaveBeenCalledWith('Brano prova', 0, true);
    expect(component.selected()?.syncVerified).toBe(true);
  });

  it('se il salvataggio fallisce mostra errore e ripristina l’offset', () => {
    service.saveSync.mockReturnValue(throwError(() => new Error('offline')));
    component.shift(100);
    expect(component.offset()).toBe(0);
    expect(component.error()).toContain('Salvataggio non riuscito');
  });
});
