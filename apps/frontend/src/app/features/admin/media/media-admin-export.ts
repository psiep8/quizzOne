import type { MediaCategoryAnomaly, MediaCheckResult, MediaItem } from '../../../core/services/media-admin.service';

export const REASON_LABELS: Record<string, string> = {
  assente: 'File assente',
  vuoto: 'File vuoto',
  illeggibile: 'Illeggibile',
  durata_anomala: 'Durata anomala',
  formato_errato: 'Formato errato',
  non_raggiungibile: 'Non raggiungibile via HTTP',
  silenzio: 'Audio muto (silenzio)',
};

export function reasonLabel(reason: string | null | undefined): string {
  if (!reason) return '—';
  return REASON_LABELS[reason] ?? reason;
}

export function formatCheckedAt(checkedAt: number): string {
  if (!Number.isFinite(checkedAt) || checkedAt <= 0) return '—';
  return new Date(checkedAt).toLocaleString('it-IT', { hour12: false });
}

function csvCell(value: unknown): string {
  const text = String(value ?? '');
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** CSV con la stessa elenco filtrato che la regia vede a schermo. */
export function missingToCsv(items: MediaItem[]): string {
  const header = ['id', 'categoria', 'gioco', 'titolo', 'file', 'motivo'];
  const rows = items.map((item) =>
    [item.id, item.category, item.game, item.title, item.file, reasonLabel(item.reason)].map(csvCell).join(';'),
  );
  return [header.join(';'), ...rows].join('\r\n') + '\r\n';
}

/** CSV delle anomalie di categoria (coerenza PP-05, tipologia, soluzioni). */
export function anomaliesToCsv(anomalies: MediaCategoryAnomaly[]): string {
  const header = ['id', 'categoria', 'gioco', 'titolo', 'file', 'dettaglio'];
  const rows = anomalies.map((anomaly) =>
    [anomaly.id, anomaly.category, anomaly.game, anomaly.title, anomaly.file, anomaly.detail]
      .map(csvCell).join(';'),
  );
  return [header.join(';'), ...rows].join('\r\n') + '\r\n';
}

/** Elenco pronto da incollare: comandi npm run esatti e file da inserire. */
export function buildCommandsText(result: MediaCheckResult): string {
  const lines: string[] = [];
  if (result.commands.length) {
    lines.push('# Comandi da lanciare dalla cartella del progetto');
    for (const command of result.commands) lines.push(command.command);
  } else {
    lines.push('# Nessun comando automatico per questi file');
  }
  if (result.missing.length) {
    lines.push('');
    lines.push('# File da inserire');
    for (const item of result.missing) lines.push(item.file);
  }
  if (result.orphans.length) {
    lines.push('');
    lines.push('# File orfani (senza voce)');
    for (const orphan of result.orphans) lines.push(orphan);
  }
  return lines.join('\n') + '\n';
}

export function downloadText(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
