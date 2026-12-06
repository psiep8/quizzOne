import { demoScriptFor } from '../tv/demo-scripts';
import { MANUAL_ENTRIES } from '../../shared/manual/manual-content';

/**
 * La riga che spiega il gioco alla prima volta, presa dalla demo.
 *
 * <p>Non è testo nuovo: è la battuta TOCCA dello stesso copione che la TV usa
 * nella demo, così telefono e schermata grande dicono la stessa cosa. Un gioco
 * senza demo (o senza battuta TOCCA) non mostra la riga.</p>
 */
export function firstTimeHint(type: string | null | undefined): string | null {
  if (!type) return null;
  const script = demoScriptFor(type);
  const touch = script?.beats.find((beat) => beat.kind === 'TOCCA');
  if (!touch) return null;
  return touch.caption.join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * La pagina di manuale da aprire per un tipo di round.
 *
 * <p>I bonus hanno la chiave `BONUS_…`; Sette e Mezzo in partita è il bonus
 * dopo l'atto 2, quindi porta alla sua scheda. Se la voce non esiste il
 * pulsante AIUTO non compare: meglio nessun pulsante di uno che non apre
 * niente.</p>
 */
export function manualKeyFor(type: string | null | undefined): string | null {
  if (!type) return null;
  const key = type === 'SETTE_E_MEZZO' ? 'BONUS_SETTE_E_MEZZO' : type;
  return MANUAL_ENTRIES.some((entry) => entry.key === key) ? key : null;
}
