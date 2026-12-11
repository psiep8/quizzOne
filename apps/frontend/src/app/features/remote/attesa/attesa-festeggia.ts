/**
 * Coriandoli quadrati dei momenti premio (spec §5).
 *
 * Solo quattro momenti: prova del telefono superata, punti guadagnati dopo il
 * reveal, primo posto in classifica, ingresso di un bonus. Mai in loop:
 * 40 pezzi, quadrati, gravità alta, circa un secondo. Con
 * `prefers-reduced-motion` non parte nulla.
 */
let ultimoLancio = 0;

function token(nome: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(nome).trim() || '#15150f';
}

export function festeggia(): void {
  if (typeof document === 'undefined') return;
  // jsdom (dalla 31.2) ha `matchMedia` ma non disegna su canvas: senza
  // `CanvasRenderingContext2D` canvas-confetti resta senza contesto 2D.
  if (typeof window.CanvasRenderingContext2D !== 'function') return;
  if (typeof window.matchMedia !== 'function') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // Un tocco o due eventi vicini non devono sommare due piogge.
  const adesso = Date.now();
  if (adesso - ultimoLancio < 450) return;
  ultimoLancio = adesso;

  void import('canvas-confetti').then((mod: any) => {
    const confetti = mod.default ?? mod;
    confetti({
      particleCount: 40,
      spread: 58,
      startVelocity: 27,
      gravity: 1.4,
      ticks: 58,
      scalar: 0.9,
      shapes: ['square'],
      colors: [
        token('--acid'),
        token('--tomato'),
        token('--mustard'),
        token('--cobalt'),
        token('--mint'),
        token('--coal'),
      ],
      disableForReducedMotion: true,
      zIndex: 80,
    });
  });
}
