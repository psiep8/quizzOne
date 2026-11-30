import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { vi } from 'vitest';

import { ConnectionBadge, RECONNECT_GRACE_MS } from './connection-badge.component';
import { ReliabilityService } from '../../../core/services/reliability.service';
import { WebSocketService } from '../../../core/websocket/web-socket.service';

class FakeReliability {
  readonly online = signal(false);
  readonly syncing = signal(false);
  readonly stateVersion = signal(0);
  readonly seq = signal(0);
  readonly reconnectCount = signal(0);
  readonly lastError = signal<string | null>(null);
  readonly duplicateDisplay = signal(false);
}

class FakeWebSocket {
  readonly connectionState = signal<'online' | 'reconnecting' | 'offline'>('reconnecting');
}

describe('ConnectionBadge (N-46)', () => {
  let fixture: ComponentFixture<ConnectionBadge>;
  let reliability: FakeReliability;
  let ws: FakeWebSocket;

  beforeEach(async () => {
    vi.useFakeTimers();
    reliability = new FakeReliability();
    ws = new FakeWebSocket();

    await TestBed.configureTestingModule({
      imports: [ConnectionBadge],
      providers: [
        { provide: ReliabilityService, useValue: reliability },
        { provide: WebSocketService, useValue: ws },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ConnectionBadge);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
  });

  it('un distacco breve non mostra «Riconnessione»', () => {
    reliability.online.set(false);
    fixture.detectChanges();
    vi.advanceTimersByTime(RECONNECT_GRACE_MS - 100);
    fixture.detectChanges();

    expect(fixture.componentInstance.waitingForReconnect()).toBe(false);
    expect(fixture.componentInstance.label()).toBe('REMOTE');
  });

  it('dopo 2,5 s di distacco vero mostra «Riconnessione»', () => {
    reliability.online.set(false);
    fixture.detectChanges();
    vi.advanceTimersByTime(RECONNECT_GRACE_MS);
    fixture.detectChanges();

    expect(fixture.componentInstance.waitingForReconnect()).toBe(true);
    expect(fixture.componentInstance.label()).toBe('Riconnessione');
  });

  it('se il server risponde la badge torna online subito, senza aspettare', () => {
    reliability.online.set(false);
    fixture.detectChanges();
    vi.advanceTimersByTime(RECONNECT_GRACE_MS);
    fixture.detectChanges();
    expect(fixture.componentInstance.label()).toBe('Riconnessione');

    reliability.online.set(true);
    fixture.detectChanges();

    expect(fixture.componentInstance.waitingForReconnect()).toBe(false);
    expect(fixture.componentInstance.label()).toBe('REMOTE');
  });

  it('offline vero: dopo la grazia l’etichetta è Offline', () => {
    ws.connectionState.set('offline');
    reliability.online.set(false);
    fixture.detectChanges();
    vi.advanceTimersByTime(RECONNECT_GRACE_MS);
    fixture.detectChanges();

    expect(fixture.componentInstance.label()).toBe('Offline');
  });
});
