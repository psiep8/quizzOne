/**
 * Aggiornamenti incrementali del kit.
 *
 * <p>Non esiste un "installa tutto da capo": il manifest dichiara i file e i
 * loro hash, quindi si scarica solo ciò che manca o non torna. Una versione
 * nuova cambia il manifest e invalida i pacchetti nel stato; i file già validi
 * vengono comunque saltati dal controllo sha256.</p>
 */

import { pacchettiDaScaricare, prontoPerGiocare } from './stato.mjs';

export function confrontaVersioni(a, b) {
  const parti = (valore) => String(valore ?? '').split('.').map((parte) => Number(parte) || 0);
  const sinistra = parti(a);
  const destra = parti(b);
  for (let i = 0; i < Math.max(sinistra.length, destra.length); i++) {
    const differenza = (sinistra[i] ?? 0) - (destra[i] ?? 0);
    if (differenza !== 0) return Math.sign(differenza);
  }
  return 0;
}

export function pianoAggiornamento(stato, manifest) {
  const pacchetti = pacchettiDaScaricare(stato, manifest);
  return {
    disponibile: pacchetti.length > 0,
    versioneAttuale: stato?.manifestVersion ?? null,
    versioneNuova: manifest?.version ?? null,
    pacchetti: pacchetti.map((pacchetto) => ({
      id: pacchetto.id,
      nome: pacchetto.name,
      bytes: pacchetto.bytes,
      file: pacchetto.files.length,
    })),
    pronto: prontoPerGiocare(stato, manifest, manifest?.version).ok,
  };
}
