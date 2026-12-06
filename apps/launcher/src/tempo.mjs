/** Attese condivise: i test le sostituiscono per non aspettare davvero. */
export function attesa(ms) {
  return new Promise((risolvi) => setTimeout(risolvi, ms));
}
