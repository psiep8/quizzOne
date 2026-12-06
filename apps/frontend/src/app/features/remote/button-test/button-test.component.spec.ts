import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { ButtonTestComponent, latencyTone } from './button-test.component';
import { ButtonTestService } from '../../../core/services/button-test.service';

/** Aspetta che una condizione diventi vera, con un tetto di tempo reale. */
async function attendi(condizione: () => boolean, ms = 4_000): Promise<void> {
  const fine = Date.now() + ms;
  while (!condizione() && Date.now() < fine) {
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
  if (!condizione()) throw new Error('condizione non raggiunta');
}

describe('latencyTone — soglie del collegamento', () => {
  it('verde sotto 150 ms, giallo sotto 400, rosso da 400 in su', () => {
    expect(latencyTone(0)).toBe('ok');
    expect(latencyTone(149)).toBe('ok');
    expect(latencyTone(150)).toBe('warn');
    expect(latencyTone(399)).toBe('warn');
    expect(latencyTone(400)).toBe('bad');
    expect(latencyTone(2_000)).toBe('bad');
    expect(latencyTone(null)).toBeNull();
    expect(latencyTone(undefined)).toBeNull();
    expect(latencyTone(Number.NaN)).toBeNull();
  });
});

describe('ButtonTestComponent — prova automatica', () => {
  let fixture: ComponentFixture<ButtonTestComponent>;
  let component: ButtonTestComponent;
  let nextStep: number;
  let completed: boolean;
  let done: boolean[];
  let latencyMs: number;
  let calls: Array<{ step: number; vibrated?: boolean; latencyMs?: number; flagged?: boolean }>;
  let step: ReturnType<typeof vi.fn>;
  let ping: ReturnType<typeof vi.fn>;

  const team = () => ({
    playerName: 'Anna',
    completedSteps: done.filter(Boolean).length,
    nextStep: completed ? 5 : nextStep,
    done: [...done],
    latencyMs,
    vibrated: null,
    flagged: false,
    skipped: false,
    completed,
    updatedAt: 0,
    steps: 5,
    targetLabel: 'B',
  });

  beforeEach(async () => {
    nextStep = 1;
    completed = false;
    done = [false, false, false, false, false];
    latencyMs = -1;
    calls = [];
    step = vi.fn((_gameId: number, result: any) => {
      calls.push(result);
      if (result.step !== nextStep) return throwError(() => new Error('fuori ordine'));
      done[result.step - 1] = true;
      nextStep = result.step + 1;
      completed = result.step === 5;
      if (result.latencyMs !== undefined) latencyMs = result.latencyMs;
      return of(team());
    });
    ping = vi.fn(() => of({ serverTime: Date.now(), clientAt: Date.now() }));

    await TestBed.configureTestingModule({
      imports: [ButtonTestComponent],
      providers: [
        { provide: ButtonTestService, useValue: { me: () => of(team()), step, ping } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ButtonTestComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('gameId', 1);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    vi.unstubAllGlobals();
  });

  it('misura il collegamento da solo con cinque ping', async () => {
    await attendi(() => component.latency() !== null);
    expect(ping).toHaveBeenCalledTimes(5);
    expect(component.connection()).toBe('ok');
  });

  it('dopo tocco e SÌ chiude vibrazione, trascinamento e collegamento da sola', async () => {
    await attendi(() => component.latency() !== null);
    component.touch();
    component.answerTv(true);

    await attendi(() => calls.some((call) => call.step === 5));
    expect(calls.map((call) => call.step)).toEqual([1, 2, 3, 4, 5]);
    expect(calls.find((call) => call.step === 3)?.vibrated).toBe(false);
    expect(calls.find((call) => call.step === 5)?.latencyMs).toBeGreaterThanOrEqual(0);
    expect(component.completing()).toBe(true);
  });

  it('con NO la TV non è vista e il passo 2 non parte', async () => {
    await attendi(() => component.latency() !== null);
    component.touch();
    component.answerTv(false);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(component.tvSeen()).toBe(false);
    expect(calls.some((call) => call.step === 2)).toBe(false);
    expect(component.message()).toContain('Riapri il link dal QR');
  });

  it('un telefono ricaricato riprende dai passi già fatti', async () => {
    done = [true, true, false, false, false];
    nextStep = 3;
    fixture.destroy();

    fixture = TestBed.createComponent(ButtonTestComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('gameId', 1);
    fixture.detectChanges();

    await attendi(() => calls.some((call) => call.step === 5));
    expect(calls.map((call) => call.step)).toEqual([3, 4, 5]);
    expect(component.touched()).toBe(true);
    expect(component.tvSeen()).toBe(true);
  });

  it('SALTA registra i passi mancanti e segnala la squadra', async () => {
    component.skip();
    await attendi(() => calls.some((call) => call.step === 5));
    expect(calls.map((call) => call.step)).toEqual([1, 2, 3, 4, 5]);
    expect(calls.find((call) => call.step === 5)?.flagged).toBe(true);
  });
});
