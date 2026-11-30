/**
 * Diagnostica scaricabile dalla regia.
 *
 * Il file serve a ricostruire una serata difettosa (N-07b, N-42, N-43) senza
 * portarsi dietro le soluzioni delle domande o i token di sessione: degli
 * eventi restano solo sequenza, tipo e istante; dei dispositivi solo ruolo,
 * nome, stato e riconnessioni. Il resto è la fotografia già pubblica del
 * pannello.
 */

export interface DiagnosticsAudioLoop {
  channel?: string;
  label?: string;
  owner?: string;
}

export interface DiagnosticsPresence {
  deviceId?: string;
  role?: string;
  playerName?: string;
  connected?: boolean;
  reconnections?: number;
}

export interface DiagnosticsRecentEvent {
  seq?: number;
  type?: string;
  createdAt?: number;
  payload?: unknown;
}

export interface DiagnosticsSnapshot {
  serverTime?: number;
  status?: string;
  stateVersion?: number;
  events?: number;
  roundIndex?: number;
  roundType?: string | null;
  roundOpen?: boolean;
  paused?: boolean;
  inputReady?: boolean;
  inputBlockReason?: string | null;
  recentEvents?: DiagnosticsRecentEvent[];
  presence?: DiagnosticsPresence[];
  devices?: Record<string, unknown>;
}

export interface DiagnosticsExportInput {
  now: Date;
  gameId: number;
  round: number | string;
  phase: string;
  mode: string;
  audioLoops: readonly DiagnosticsAudioLoop[];
  diagnostics: DiagnosticsSnapshot | null;
}

/** Solo i campi utili a ricostruire la sequenza: mai il payload. */
function eventRow(event: DiagnosticsRecentEvent): Record<string, unknown> {
  return {
    seq: Number(event?.seq) || 0,
    type: String(event?.type ?? ''),
    at: Number(event?.createdAt) || null,
  };
}

/** Solo l'identità di gioco del dispositivo: niente token, niente sessione. */
function presenceRow(device: DiagnosticsPresence): Record<string, unknown> {
  return {
    deviceId: String(device?.deviceId ?? ''),
    role: String(device?.role ?? ''),
    playerName: String(device?.playerName ?? ''),
    connected: Boolean(device?.connected),
    reconnections: Number(device?.reconnections) || 0,
  };
}

export function buildDiagnosticsExport(input: DiagnosticsExportInput): Record<string, unknown> {
  const diagnostics = input.diagnostics;
  const events = (diagnostics?.recentEvents ?? []).slice(0, 20).map(eventRow);
  return {
    downloadedAt: input.now.toISOString(),
    gameId: input.gameId,
    round: input.round,
    phase: input.phase,
    mode: input.mode,
    inputReady: Boolean(diagnostics?.inputReady),
    inputBlockReason: diagnostics?.inputBlockReason ?? null,
    audioLoops: (input.audioLoops ?? []).map((loop) => ({
      channel: String(loop?.channel ?? ''),
      label: String(loop?.label ?? ''),
      owner: String(loop?.owner ?? ''),
    })),
    serverTime: Number(diagnostics?.serverTime) || null,
    status: diagnostics?.status ?? null,
    stateVersion: Number(diagnostics?.stateVersion) || 0,
    events: Number(diagnostics?.events) || 0,
    roundIndex: Number(diagnostics?.roundIndex) || 0,
    roundType: diagnostics?.roundType ?? null,
    roundOpen: Boolean(diagnostics?.roundOpen),
    paused: Boolean(diagnostics?.paused),
    devices: diagnostics?.devices ?? {},
    presence: (diagnostics?.presence ?? []).map(presenceRow),
    recentEvents: events,
  };
}
