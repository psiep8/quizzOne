import { VERSIONE_SITO, json } from '../_lib/core.js';

/** GET /api/health — solo stato e versione, nessun dato interno. */
export async function onRequestGet() {
  return json({ status: 'ok', version: VERSIONE_SITO, time: new Date().toISOString() });
}
