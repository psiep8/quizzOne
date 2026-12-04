import { TestBed } from '@angular/core/testing';

import { CacciaRegiaService } from './caccia-regia.service';

describe('CacciaRegiaService — la mappa scelta dalla regia', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('parte senza mappa: niente slug fisso nel codice', () => {
    const service = TestBed.inject(CacciaRegiaService);

    expect(service.mapSlug()).toBe('');
  });

  it('ricorda la scelta anche dopo un refresh', () => {
    TestBed.inject(CacciaRegiaService).choose('palata');

    const restarted = TestBed.inject(CacciaRegiaService);

    expect(restarted.mapSlug()).toBe('palata');
  });

  it('scarta una scelta vuota e non riscrive la stessa mappa', () => {
    const service = TestBed.inject(CacciaRegiaService);
    service.choose('palata');
    const setItem = vi.spyOn(Storage.prototype, 'setItem');

    service.choose('');
    service.choose('palata');

    expect(service.mapSlug()).toBe('palata');
    expect(setItem).not.toHaveBeenCalled();

    setItem.mockRestore();
  });
});
