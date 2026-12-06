#!/usr/bin/env bash
#
# Backup coerente della serata in produzione.
#
# Ferma il container, copia /app/data fuori dal container (il database H2 vive
# nel volume), riavvia e conserva gli ultimi 14 giorni. Non tocca il database
# della serata in corso più di qualche secondo.
#
#   ./scripts/backup-produzione.sh
#   BACKUP_DIR=/mnt/backup ./scripts/backup-produzione.sh
#
# Va lanciato da qualsiasi cartella: si sposta nella radice del repository.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

COMPOSE=(docker compose -f deploy/docker-compose.service.yml --env-file deploy/.env)
BACKUP_DIR="${BACKUP_DIR:-/var/backups/quizzone}"
STAMP="$(date +%F-%H%M)"
TMP="$(mktemp -d)"
OUT="$BACKUP_DIR/quizzone-data-$STAMP.tar.gz"

mkdir -p "$BACKUP_DIR"

# Il trap riavvia l'app anche se la copia fallisce: una serata ferma per un
# backup sbagliato sarebbe peggio del backup mancante.
restart() {
  "${COMPOSE[@]}" start app >/dev/null 2>&1 || "${COMPOSE[@]}" up -d app >/dev/null 2>&1 || true
  rm -rf "$TMP"
}
trap restart EXIT

CID="$("${COMPOSE[@]}" ps -q app)"
if [ -z "$CID" ]; then
  echo "backup: container app non trovato; controllo che il servizio sia avviato." >&2
  exit 1
fi

"${COMPOSE[@]}" stop app >/dev/null
docker cp "$CID:/app/data" "$TMP/data"
tar czf "$OUT" -C "$TMP" data

# Copia fuori dal disco del VPS: un backup sullo stesso disco non è un backup.
if [ -n "${BACKUP_REMOTE:-}" ]; then
  rsync -a "$OUT" "$BACKUP_REMOTE/"
fi

find "$BACKUP_DIR" -name 'quizzone-data-*.tar.gz' -mtime +14 -delete
echo "backup: $OUT"
