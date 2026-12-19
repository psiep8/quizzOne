import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { of, throwError } from 'rxjs';

import { MediaAdminPanelComponent } from './media-admin-panel.component';
import { MediaAdminService, MediaCheckResult, MediaJobStatus } from '../../../core/services/media-admin.service';

const checkResult: MediaCheckResult = {
  status: 'DONE',
  checkedAt: 1700000000000,
  deep: false,
  total: 5,
  present: 3,
  missingCount: 2,
  light: 'rosso',
  ready: false,
  categories: [
    { id: 'musica', label: 'Musica', total: 2, present: 1, missing: 1, light: 'rosso' },
    { id: 'karaoke', label: 'Karaoke', total: 2, present: 1, missing: 1, light: 'rosso' },
    { id: 'loop_suoni', label: 'Loop e suoni', total: 1, present: 1, missing: 0, light: 'verde' },
  ],
  verdictIssues: ['musica: brani utilizzabili 1, servono almeno 20'],
  missing: [
    {
      id: 'music:0:audio', category: 'musica', game: 'MUSICA', title: 'Titolo A',
      file: '/media/music/a.m4a', status: 'missing', reason: 'assente',
    },
    {
      id: 'lyrics:0:audio', category: 'karaoke', game: 'KARAOKE', title: 'Canzone B',
      file: '/media/music/karaoke.m4a', status: 'missing', reason: 'vuoto',
    },
  ],
  orphans: ['/media/music/orfano.m4a'],
  commands: [{ id: 'scarica-musica', command: 'npm run scarica:musica' }],
  metrics: { braniMusica: 1 },
};

const jobsAvailable: MediaJobStatus = {
  available: true,
  profileAllowed: true,
  toolsAvailable: true,
  activeJob: null,
  state: 'IDLE',
  exitCode: null,
  jobs: [
    { id: 'scarica-musica', label: 'Scarica i brani musicali', command: 'npm run scarica:musica' },
    { id: 'karaoke-testi', label: 'Scarica i testi karaoke', command: 'npm run karaoke:testi' },
  ],
  log: [],
};

async function setup(overrides: Record<string, any> = {}) {
  const service = {
    check: vi.fn(() => of(checkResult)),
    jobs: vi.fn(() => of(jobsAvailable)),
    startJob: vi.fn(() => of(jobsAvailable)),
    cancelJob: vi.fn(() => of(jobsAvailable)),
    ...overrides,
  };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [MediaAdminPanelComponent],
    providers: [{ provide: MediaAdminService, useValue: service }],
  });
  const fixture: ComponentFixture<MediaAdminPanelComponent> = TestBed.createComponent(MediaAdminPanelComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, component: fixture.componentInstance, service };
}

describe('MediaAdminPanelComponent', () => {
  it('mostra riepilogo, verdetto, categorie e mancanti', async () => {
    const { fixture } = await setup();
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('NON PRONTO');
    expect(text).toContain('Musica');
    expect(text).toContain('music:0:audio');
    expect(text).toContain('File assente');
    expect(text).toContain('npm run scarica:musica');
    expect(text).toContain('licenze dei contenuti sono a carico del proprietario');
    expect(fixture.nativeElement.querySelector('[data-testid="media-verdict"]').classList).toContain('is-rosso');
    expect(fixture.nativeElement.querySelectorAll('.media-missing tbody tr').length).toBe(2);
  });

  it('filtra i mancanti per categoria, gioco e testo', async () => {
    const { fixture, component } = await setup();

    component.setFilterCategory({ target: { value: 'karaoke' } } as any);
    fixture.detectChanges();
    expect(component.filteredMissing().map((item) => item.id)).toEqual(['lyrics:0:audio']);
    expect(fixture.nativeElement.querySelectorAll('.media-missing tbody tr').length).toBe(1);

    component.setFilterCategory({ target: { value: '' } } as any);
    component.setFilterGame({ target: { value: 'MUSICA' } } as any);
    fixture.detectChanges();
    expect(component.filteredMissing().map((item) => item.id)).toEqual(['music:0:audio']);

    component.setFilterGame({ target: { value: '' } } as any);
    component.setFilterText({ target: { value: 'canzone' } } as any);
    fixture.detectChanges();
    expect(component.filteredMissing().map((item) => item.id)).toEqual(['lyrics:0:audio']);

    component.resetFilters();
    fixture.detectChanges();
    expect(component.filteredMissing()).toHaveLength(2);
  });

  it('mostra lo stato di errore quando il controllo non risponde', async () => {
    const { fixture, component, service } = await setup({
      check: vi.fn(() => of(checkResult)),
    });
    service.check.mockReturnValueOnce(throwError(() => new Error('offline')));

    await component.controllaOra();
    fixture.detectChanges();

    const error = fixture.nativeElement.querySelector('.media-error') as HTMLElement;
    expect(error).not.toBeNull();
    expect(error.getAttribute('role')).toBe('alert');
    expect(error.textContent).toContain('Controllo non disponibile');
  });

  it('nasconde SCARICA MANCANTI se il backend non può eseguire i lavori', async () => {
    const { fixture, component } = await setup({
      jobs: vi.fn(() => of({ ...jobsAvailable, available: false, toolsAvailable: false })),
    });
    fixture.detectChanges();

    const labels = [...fixture.nativeElement.querySelectorAll('button')].map((button) => (button as HTMLElement).textContent ?? '');
    expect(labels.some((label) => label.includes('SCARICA MANCANTI'))).toBe(false);
    expect(labels.some((label) => label.includes('COPIA COMANDI'))).toBe(true);
    expect(component.canDownload()).toBe(false);
  });

  it('copia i comandi e i file mancanti negli appunti', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const { component } = await setup();

    await component.copyCommands();

    expect(writeText).toHaveBeenCalledOnce();
    const copied = writeText.mock.calls[0][0] as string;
    expect(copied).toContain('npm run scarica:musica');
    expect(copied).toContain('/media/music/a.m4a');
    expect(component.notice()).toContain('Comandi copiati');
  });

  it('il pulsante SCARICA MANCANTI compare solo con lavori disponibili e comandi noti', async () => {
    const { fixture } = await setup();
    const labels = [...fixture.nativeElement.querySelectorAll('button')].map((button) => (button as HTMLElement).textContent ?? '');
    expect(labels.some((label) => label.includes('SCARICA MANCANTI'))).toBe(true);
  });

  it('mostra referto PP-07: riepilogo, versione, anomalie, simulazione, HTTP, riproduzione e autoplay', async () => {
    const extended: any = {
      ...checkResult,
      version: '4.0.8',
      checkedAtIso: '2026-12-19T10:00:00Z',
      fingerprint: 'a'.repeat(64),
      fingerprints: { 'questions-it.json': 'b'.repeat(64) },
      stale: false,
      staleReason: null,
      progress: 'completato',
      progressPercent: 100,
      summary: 'Media: NON PRONTO · 1/2 brani · 3/4 volti · 80/80 audio · 1 anomalie di categoria',
      categoryAnomalies: [{
        id: 'music:0:coerenza', category: 'musica', game: 'MUSICA', title: 'Titolo A',
        file: 'music-themes.json', detail: 'era incoerente: attesa Anni 2010-oggi',
      }],
      simulation: {
        evenings: 20, rounds: 40, emptyRounds: 0, repeats: 0,
        issues: [], minimums: { 'musica:Tema A': 5 },
      },
      http: { checked: 120, failed: 0, baseUrl: 'http://127.0.0.1:8080', failures: [] },
      playback: {
        status: 'OK', checked: 12, failed: 0, autoplayBlocked: false,
        failures: [], message: 'Campione riprodotto in Chromium headless',
      },
      metrics: { braniMusica: 1, anomalieCategoria: 1 },
    };
    const { fixture } = await setup({ check: vi.fn(() => of(extended)) });
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Media: NON PRONTO · 1/2 brani · 3/4 volti · 80/80 audio · 1 anomalie di categoria');
    expect(text).toContain('4.0.8');
    expect(text).toContain('a'.repeat(64));
    expect(text).toContain('era incoerente: attesa Anni 2010-oggi');
    expect(text).toContain('Simulazione serate');
    expect(text).toContain('20 serate');
    expect(text).toContain('HTTP');
    expect(text).toContain('120/120');
    expect(text).toContain('Playwright');
    expect(text).toContain('Autoplay');
    expect(text).not.toContain('DA RICONTROLLARE');
  });

  it('segnala il verdetto da ricontrollare se i file sono cambiati e l\'autoplay è bloccato', async () => {
    const stale: any = {
      ...checkResult,
      summary: 'Media: DA RICONTROLLARE · 1/2 brani · 3/4 volti · 80/80 audio · 1 anomalie di categoria',
      stale: true,
      staleReason: 'File modificati dopo il controllo: ripetere CONTROLLA ORA',
      playback: {
        status: 'OK', checked: 12, failed: 0, autoplayBlocked: true,
        failures: [], message: 'Autoplay TV bloccato senza gesto: lo sblocco utente resta necessario',
      },
    };
    const { fixture } = await setup({ check: vi.fn(() => of(stale)) });
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('DA RICONTROLLARE');
    expect(text).toContain('File modificati dopo il controllo');
    expect(text).toContain('Autoplay bloccato');
  });
});
