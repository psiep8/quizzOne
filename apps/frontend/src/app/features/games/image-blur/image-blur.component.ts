import {ChangeDetectorRef, Component, EventEmitter, Input, Output, ChangeDetectionStrategy, OnChanges, SimpleChanges, inject} from '@angular/core';
import {DomSanitizer, SafeUrl} from '@angular/platform-browser';

@Component({
  selector: 'app-image-blur',
  imports: [],
  templateUrl: './image-blur.component.html',
  styleUrl: './image-blur.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ImageBlur implements OnChanges {
  @Input() displayData: any;
  @Input() timer: number = 0;
  /** Spegne il cerchio del timer al reveal: la soluzione è svelata, il tempo no. */
  @Input() timerVisible = true;

  @Output() onConfirmCorrect = new EventEmitter<void>();
  @Output() onConfirmWrong = new EventEmitter<void>();

  isPortrait = false;
  imgLoaded = false;
  /** La foto principale non si è caricata: si prova il ripiego remoto. */
  fallbackActive = false;
  private lastImageUrl = '';

  /** Soluzione svelata: foto nitida e pannello fisso con nome e squadra. */
  isReveal(): boolean {
    return Boolean(this.displayData?.correctAnswer);
  }

  /** Riga dell'esito: chi ha indovinato, oppure nessuno. */
  revealLabel(): string {
    const winner = String(this.displayData?.revealedBy ?? '').trim();
    return winner ? `${winner} HA INDOVINATO` : 'NESSUNO HA INDOVINATO';
  }

  /**
   * La foto da mostrare. Se quella locale manca (404) si passa al ripiego
   * remoto dello stesso personaggio, senza lasciare la TV sul segnaposto.
   */
  currentUrl(): string {
    const data = this.displayData;
    if (!data) return '';
    if (this.fallbackActive && data.fallbackImageUrl) return data.fallbackImageUrl;
    return data.imageUrl || data.fallbackImageUrl || '';
  }

  /**
   * Manche nuova, foto nuova: si riparte dalla principale e si nasconde
   * l'immagine finché non è caricata. Così la foto chiara non appare mai
   * prima della sfocatura.
   */
  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['displayData']) return;
    const next = String(this.displayData?.imageUrl ?? '');
    if (next === this.lastImageUrl) return;
    this.lastImageUrl = next;
    this.isPortrait = false;
    this.imgLoaded = false;
    this.imgError = false;
    this.fallbackActive = false;
  }

  /**
   * Proporzione della foto dai dati del round: la cornice nasce già della
   * misura giusta, quindi l'immagine che arriva non sposta nulla. `null`
   * quando il round non porta le misure: in quel caso vale il 4/3 del CSS.
   */
  frameRatio(): number | null {
    const width = Number(this.displayData?.imageWidth ?? 0);
    const height = Number(this.displayData?.imageHeight ?? 0);
    if (!(width > 0) || !(height > 0)) return null;
    // Oltre 1:2 e 2:1 la cornice diventerebbe una striscia: si ferma lì.
    return Math.min(2, Math.max(0.5, width / height));
  }
  imgError = false;

  private cdr = inject(ChangeDetectorRef);

  onImgLoad(event: Event): void {
    const img = event.target as HTMLImageElement;
    this.isPortrait = img.naturalHeight > img.naturalWidth;
    this.imgLoaded = true;
    this.imgError = false;
    this.cdr.markForCheck();
  }

  onImgError(): void {
    if (!this.fallbackActive && this.displayData?.fallbackImageUrl) {
      this.fallbackActive = true;
      this.imgLoaded = false;
      this.cdr.markForCheck();
      return;
    }
    this.imgError = true;
    this.imgLoaded = false;
    this.cdr.markForCheck();
  }

  /** Segnaposto con l'iniziale: la TV non resta mai vuota. */
  initial(): string {
    const answer = String(this.displayData?.correctAnswer ?? '').trim();
    return answer ? answer[0].toUpperCase() : '?';
  }

  private sanitizer = inject(DomSanitizer);
  private cachedUrl = '';
  private cachedSafeUrl: SafeUrl | string = '';

  getSafeUrl(url: string | undefined | null): SafeUrl | string {
    if (!url) return '';
    // Stesso oggetto finché l'URL non cambia: senza cache ogni change detection
    // riscriveva `src` sulla stessa foto e ne forzava un nuovo paint.
    if (url === this.cachedUrl) return this.cachedSafeUrl;
    this.cachedUrl = url;
    this.cachedSafeUrl = this.sanitizer.bypassSecurityTrustUrl(url);
    return this.cachedSafeUrl;
  }
}
