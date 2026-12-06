/**
 * Indirizzi di riserva quando il tunnel non c'è.
 *
 * <p>Se i telefoni sono sulla stessa Wi-Fi, l'IP privato del PC basta. Non è
 * un espediente: è la riserva dichiarata del pre-volo. Si escludono loopback,
 * link-local e interfacce virtuali senza IPv4.</p>
 */

import { networkInterfaces } from 'node:os';

export function indirizziLan(interfacce = networkInterfaces()) {
  const fuori = [];
  for (const [nome, elenco] of Object.entries(interfacce ?? {})) {
    for (const voce of elenco ?? []) {
      const famiglia = voce.family;
      if (famiglia !== 'IPv4' && famiglia !== 4) continue;
      if (voce.internal || !voce.address) continue;
      if (voce.address.startsWith('169.254.')) continue;
      fuori.push({ interfaccia: nome, indirizzo: voce.address });
    }
  }
  return fuori.sort((a, b) => a.indirizzo.localeCompare(b.indirizzo, 'it'));
}

export function urlRiserva(indirizzo, porta = 8080) {
  return `http://${indirizzo}:${porta}/play`;
}
