import { inject, Injectable } from '@angular/core';
import { AudioService } from './audio.service';

/**
 * I cue audio arrivano dal server dentro `CACCIA_POSITION` e `CACCIA_EVENT`.
 * TV e telefono passano tutti da qui: nessun componente sceglie un suono suo.
 */
@Injectable({ providedIn: 'root' })
export class CacciaAudioCues {
  private readonly audio = inject(AudioService);

  handle(payload: any): void {
    if (!payload || typeof payload !== 'object') return;
    switch (payload.sound) {
      case 'cacciaScelta':
        this.audio.playCacciaScelta();
        break;
      case 'cacciaConferma':
        this.audio.playCacciaConferma();
        break;
      case 'cacciaPasso':
        this.audio.playCacciaPasso(Number(payload.variant) || 0);
        break;
      case 'cacciaMuro':
        this.audio.playCacciaMuro();
        break;
      case 'cacciaCaldo':
        this.audio.playCacciaCaldo();
        break;
      case 'cacciaTesoro':
        this.audio.playCacciaTesoro(taglia(Number(payload.value)));
        break;
      case 'cacciaX':
        this.audio.playCacciaX();
        break;
      case 'cacciaVia':
        this.audio.playCacciaVia();
        break;
      case 'cacciaUltimi10':
        this.audio.playCacciaUltimi10();
        break;
      case 'cacciaFine':
        this.audio.playCacciaFine();
        break;
      default:
        break;
    }
  }
}

/** La taglia del tesoro decide variante e timbro del cue. */
function taglia(value: number): 200 | 100 | 50 {
  return value >= 200 ? 200 : value >= 100 ? 100 : 50;
}
