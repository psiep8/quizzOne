import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, Input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReliabilityService } from '../../../core/services/reliability.service';
import { WebSocketService } from '../../../core/websocket/web-socket.service';

/** N-46: dopo un distacco breve la badge non deve lampeggiare. */
export const RECONNECT_GRACE_MS = 2500;

/**
 * Indicatore di connessione: dice subito se il dispositivo è online, se sta
 * riprovando o se ha perso la rete. È volutamente discreto: informa senza
 * coprire il gioco.
 */
@Component({
  selector: 'app-connection-badge',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // L'input `role` distingue TV/telefono/admin; l'attributo ARIA deve essere
  // un ruolo valido: la badge è un indicatore di stato live, non un ruolo
  // personalizzato (axe: aria-roles).
  host: {
    '[attr.role]': '"status"',
    '[attr.aria-live]': '"polite"',
  },
  template: `
    <div
      class="conn-badge"
      [class.online]="!warning()"
      [class.reconnecting]="warning() && ws.connectionState() !== 'offline'"
      [class.offline]="warning() && ws.connectionState() === 'offline'"
      [attr.title]="detail()"
    >
      <span class="dot"></span>
      <span class="label">{{ label() }}</span>
      @if (reliability.syncing()) {
        <span class="extra">SYNC</span>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .conn-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        /*
         * Misura fissa: passando da TV a Sincronizzo (o mostrando il chip SYNC)
         * la badge non deve allargarsi, altrimenti l'angolo in alto a destra si
         * sposta a ogni cambio di stato.
         */
        width: 168px;
        box-sizing: border-box;
        white-space: nowrap;
        padding: 4px 8px;
        border-radius: 0;
        font-family: var(--font-mono, monospace);
        /*
         * 0.7rem è la misura massima che tiene «SINCRONIZZO» e il chip SYNC
         * nei 168px fissi: a 0.8rem servirebbero ~190px e la badge coprirebbe
         * ancora di più l'HUD in alto a destra (BUG-TRASV-02).
         */
        font-size: 0.7rem;
        font-weight: 700;
        letter-spacing: 0.1em;
        line-height: 1;
        text-transform: uppercase;
        border: 2px solid var(--coal);
        background: var(--paper-hi);
        color: var(--coal);
        box-shadow: 3px 3px 0 var(--coal);
        pointer-events: none;
      }
      .dot {
        width: 8px;
        height: 8px;
        flex: 0 0 8px;
        border-radius: 50%;
        background: currentColor;
        border: 1px solid var(--coal);
      }
      .online {
        background: var(--mint);
        color: var(--on-mint);
      }
      .reconnecting {
        background: var(--mustard);
        color: var(--on-mustard);
      }
      .offline {
        background: var(--tomato);
        color: var(--on-tomato, var(--coal));
      }
      .extra {
        padding: 1px 3px;
        background: var(--acid);
        color: var(--on-acid);
      }
    `,
  ],
})
export class ConnectionBadge {
  readonly reliability = inject(ReliabilityService);
  readonly ws = inject(WebSocketService);

  @Input() role = 'REMOTE';

  /**
   * N-46 — «Riconnessione» non è un flash: si mostra solo se il distacco dura
   * almeno 2,5 s. Un heartbeat lento o un sync che si incrocia non deve
   * cambiare l'etichetta per un fotogramma.
   */
  readonly waitingForReconnect = signal(false);
  /** Un solo posto decide se lo stato preoccupato è visibile. */
  readonly warning = computed(() => !this.reliability.online() && this.waitingForReconnect());
  private graceTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      if (this.reliability.online()) {
        this.clearGrace();
        this.waitingForReconnect.set(false);
        return;
      }
      if (this.graceTimer || this.waitingForReconnect()) return;
      this.graceTimer = setTimeout(() => {
        this.graceTimer = undefined;
        if (!this.reliability.online()) this.waitingForReconnect.set(true);
      }, RECONNECT_GRACE_MS);
    });
    inject(DestroyRef).onDestroy(() => this.clearGrace());
  }

  readonly label = computed(() => {
    if (this.reliability.syncing()) return 'Sincronizzo';
    if (!this.warning()) return this.role;
    return this.ws.connectionState() === 'offline' ? 'Offline' : 'Riconnessione';
  });

  readonly detail = computed(() => {
    const parts = [
      `Stato: ${this.reliability.online() ? 'online' : this.ws.connectionState()}`,
      `Versione stato: ${this.reliability.stateVersion()}`,
      `Eventi ricevuti: ${this.reliability.seq()}`,
      `Riconnessioni: ${this.reliability.reconnectCount()}`,
    ];
    if (this.reliability.lastError()) {
      parts.push(`Ultimo errore: ${this.reliability.lastError()}`);
    }
    if (this.reliability.duplicateDisplay()) {
      parts.push('Un altro schermo TV è collegato a questa partita.');
    }
    return parts.join(' · ');
  });

  private clearGrace(): void {
    if (this.graceTimer) clearTimeout(this.graceTimer);
    this.graceTimer = undefined;
  }
}
