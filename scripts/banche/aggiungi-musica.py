#!/usr/bin/env python3
"""Aggiunge al media bank locale i brani del catalogo Musica.

Riusa la logica di `scripts/generate-questions/generate_media.py` (iTunes,
fallback sul catalogo dell'artista, Deezer, copertina) invece di duplicarla:
qui c'è solo la lista curata di titoli/artisti e il merge nell'indice.

Prima di scaricare, il catalogo viene validato con le regole di PP-05:
un solo tema di famiglia per brano, anno di uscita del brano valido, nessun
doppione, campagna completa per Pubblicità e coerenza dei campi opera/tipo per
Colonne sonore (le opere possono arrivare dal file prodotto o da
`work-colonne-sonore.mjs`). Il merge conserva tutte le voci già presenti in
`media-it.json`: una rigenerazione non perde brani né i campi
`work`/`workKind`/`campaign` del catalogo.

Uso:
    python scripts/banche/aggiungi-musica.py            # scarica i mancanti
    python scripts/banche/aggiungi-musica.py --dry-run  # dice cosa manca
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import os
import re
import sys
import time
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CATALOG = os.path.join(ROOT, "scripts", "banche", "musica-catalogo.json")
INDEX = os.path.join(ROOT, "apps", "backend", "src", "main", "resources", "questions", "media-it.json")
STATIC_DIR = os.path.join(ROOT, "apps", "backend", "src", "main", "resources", "static")
MEDIA_DIR = os.path.join(STATIC_DIR, "media", "music")
COVERS_DIR = os.path.join(STATIC_DIR, "media", "covers")

# Un brano ha un solo tema di famiglia primario. I temi d'epoca non sono temi
# di famiglia: l'era si deriva dall'anno con le stesse soglie di tagga-musica.
FAMILY_THEMES = {
    "Italiano",
    "Rock",
    "Dance & disco",
    "Pop",
    "Latino & tormentoni",
    "Rap & trap",
    "Colonne sonore",
    "Pubblicità",
}
DIFFICULTIES = {"hit", "medium", "hard"}
CAMPAIGN_YEARS = (2006, 2026)
WORK_KINDS = {"film", "serie", "cartone"}


def load_generator():
    path = os.path.join(ROOT, "scripts", "generate-questions", "generate_media.py")
    spec = importlib.util.spec_from_file_location("generate_media", path)
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(module)
    return module


def load_json(path: str) -> dict:
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def validate_catalog(catalog: dict) -> list[str]:
    """Controlla le regole di classificazione del catalogo (PP-05)."""
    problems: list[str] = []
    tracks = catalog.get("tracks")
    if not isinstance(tracks, list) or not tracks:
        return ["catalogo Musica vuoto"]
    seen: set[str] = set()
    for entry in tracks:
        label = f"{entry.get('artist', '?')} - {entry.get('title', '?')}"
        title = str(entry.get("title") or "").strip()
        artist = str(entry.get("artist") or "").strip()
        theme = str(entry.get("theme") or "").strip()
        year = entry.get("year")
        difficulty = str(entry.get("difficulty") or "").strip()
        if not title or not artist:
            problems.append(f"{label}: titolo o artista mancante")
        if theme not in FAMILY_THEMES:
            problems.append(f"{label}: tema non di famiglia o sconosciuto «{theme}»")
        if isinstance(year, bool) or not isinstance(year, int) or year < 1900 or year > 2100:
            problems.append(f"{label}: anno di uscita non valido «{year}»")
        if difficulty not in DIFFICULTIES:
            problems.append(f"{label}: difficoltà non valida «{difficulty}»")
        key = f"{title.lower()}|{artist.lower()}"
        if key in seen:
            problems.append(f"{label}: brano duplicato in catalogo")
        seen.add(key)
        if theme == "Pubblicità":
            campaign = str(entry.get("campaign") or "").strip()
            match = re.search(r"(\d{4})\s*\)\s*$", campaign)
            campaign_year = int(match.group(1)) if match else None
            if not campaign:
                problems.append(f"{label}: pubblicità senza campagna")
            elif campaign_year is None or not (CAMPAIGN_YEARS[0] <= campaign_year <= CAMPAIGN_YEARS[1]):
                problems.append(f"{label}: campagna senza anno {CAMPAIGN_YEARS[0]}-{CAMPAIGN_YEARS[1]}")
        if theme == "Colonne sonore":
            work = str(entry.get("work") or "").strip()
            work_kind = str(entry.get("workKind") or "").strip()
            if bool(work) != bool(work_kind):
                problems.append(f"{label}: opera e workKind vanno insieme")
            elif work and work_kind not in WORK_KINDS:
                problems.append(f"{label}: workKind non valido")
    return problems


def already_indexed(entry: dict, music: list[dict], norm) -> bool:
    """Il brano è già nell'indice? Titolo uguale e artista compatibile."""
    wanted_title = norm(entry["title"])
    wanted_artist = norm(entry["artist"])
    for item in music:
        title = norm(item.get("title", ""))
        artist = norm(item.get("artist", ""))
        if title != wanted_title:
            continue
        if not wanted_artist or not artist:
            return True
        if wanted_artist in artist or artist in wanted_artist:
            return True
    return False


def main() -> int:
    parser = argparse.ArgumentParser(description="Scarica i brani mancanti del catalogo Musica.")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    gm = load_generator()
    catalog = load_json(CATALOG)
    problems = validate_catalog(catalog)
    if problems:
        for problem in problems:
            print(f"ERRORE catalogo: {problem}", file=sys.stderr)
        return 2
    index = load_json(INDEX)
    music: list[dict] = list(index.get("music") or [])

    seen: set[tuple[str, str]] = {
        ((item.get("artist") or "").lower(), (item.get("title") or "").lower())
        for item in music
    }
    # Le voci già presenti restano intatte (compresi campi extra); si aggiungono
    # solo i brani mancanti, senza duplicare quelli già indicizzati.
    missing = [entry for entry in catalog["tracks"] if not already_indexed(entry, music, gm.norm)]
    print(f"catalogo: {len(catalog['tracks'])} brani · indice: {len(music)} · mancanti: {len(missing)}")
    if args.dry_run:
        for entry in missing:
            print(f"  - {entry['artist']} - {entry['title']}")
        return 0

    os.makedirs(MEDIA_DIR, exist_ok=True)
    os.makedirs(COVERS_DIR, exist_ok=True)

    added: list[dict] = []
    skipped: list[dict] = []
    for position, entry in enumerate(missing, start=1):
        print(f"[{position}/{len(missing)}] {entry['artist']} - {entry['title']}")
        try:
            track = gm.grab_song(entry["title"], entry["artist"], MEDIA_DIR, COVERS_DIR, seen)
        except Exception as error:  # rete instabile: si riporta e si prosegue
            print(f"  ERRORE: {error}")
            track = None
        if not track:
            skipped.append(entry)
            print("  SCARTATO: nessuna anteprima disponibile")
            continue
        file_path = os.path.join(STATIC_DIR, track["file"].lstrip("/"))
        if not os.path.exists(file_path) or os.path.getsize(file_path) <= 3000:
            skipped.append(entry)
            print("  SCARTATO: file assente o troppo piccolo")
            continue
        added.append(track)
        time.sleep(0.4)

    if not added:
        print("Nessun brano nuovo scaricato.", file=sys.stderr)
        return 1

    merged = music + added
    index.update(
        {
            "version": 2,
            "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "source": index.get("source", "itunes + tmdb/wikipedia"),
            "music": merged,
        }
    )
    with open(INDEX, "w", encoding="utf-8") as handle:
        json.dump(index, handle, ensure_ascii=False, indent=2)

    print("\n=== RIEPILOGO ===")
    print(f"aggiunti: {len(added)} · scartati: {len(skipped)} · totale indice: {len(merged)}")
    for entry in skipped:
        print(f"  scartato: {entry['artist']} - {entry['title']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
