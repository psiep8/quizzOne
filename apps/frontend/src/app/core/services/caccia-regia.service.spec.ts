import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { CacciaApiService } from './caccia-api.service';
import { CacciaRegiaService } from './caccia-regia.service';

describe('CacciaRegiaService — la mappa scelta dalla regia', () => {
  let saved: string[];

  beforeEach(() => {
    localStorage.clear();
    saved = [];
    TestBed.configureTestingModule({
      providers: [{
        provide: CacciaApiService,
        useValue: {
          regiaMap: () => of({ mapSlug: 'mercato' }),
          saveRegiaMap: (mapSlug: string) => {
            saved.push(mapSlug);
            return of({ mapSlug });
          },
        },
      }],
    });
  });

  it('parte senza mappa: niente slug fisso nel codice', async () => {
    const service = TestBed.inject(CacciaRegiaService);

    expect(service.mapSlug()).toBe('');
  });

  it('prende dal server la mappa scelta dalla regia', async () => {
    const service = TestBed.inject(CacciaRegiaService);

    expect(await new Promise((resolve) => service.load().subscribe(resolve))).toBe('mercato');
    expect(service.mapSlug()).toBe('mercato');
    // La copia locale serve all'avvio senza rete.
    expect(localStorage.getItem('cacciaRegiaMap')).toBe('mercato');
  });

  it('salva sul server la scelta e la ricorda al refresh', () => {
    const service = TestBed.inject(CacciaRegiaService);

    service.choose('palata');

    expect(saved).toEqual(['palata']);
    expect(service.mapSlug()).toBe('palata');
    expect(localStorage.getItem('cacciaRegiaMap')).toBe('palata');
  });

  it('scarta una scelta vuota e non riscrive la stessa mappa', () => {
    const service = TestBed.inject(CacciaRegiaService);
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    service.choose('palata');
    expect(setItem).toHaveBeenCalledTimes(1);
    saved.length = 0;
    setItem.mockClear();

    service.choose('');
    service.choose('palata');

    expect(saved).toEqual([]);
    expect(service.mapSlug()).toBe('palata');
    expect(setItem).not.toHaveBeenCalled();

    setItem.mockRestore();
  });

  it('se il server tace vale la copia locale', async () => {
    TestBed.overrideProvider(CacciaApiService, {
      useValue: {
        regiaMap: () => throwError(() => new Error('offline')),
        saveRegiaMap: () => throwError(() => new Error('offline')),
      },
    });
    const service = TestBed.inject(CacciaRegiaService);
    service.choose('palata');

    expect(await new Promise((resolve) => service.load().subscribe(resolve))).toBe('palata');
  });
});
