#!/usr/bin/env python3
"""Aggiunge la copertina a ogni brano della banca Musica.

La banca versionata (`music-themes.json`) non ha le copertine: l'indice
`media-it.json` non è versionato e sui cloni puliti non c'è. Qui la copertina
si cerca su iTunes (la stessa fonte delle anteprime), poi su Deezer; se nessuna
delle due risponde si disegna un segnaposto carta/inchiostro, così la TV non
resta mai con il punto interrogativo. Un segnaposto (marca JPEG o copia identica
usata per artisti diversi) vale come copertina mancante: al giro dopo si cerca
di nuovo. Restano valide le copertine vere condivise da artisti diversi
elencate con un motivo in `scripts/kit/copertine-condivise.json`.

Le immagini finiscono in `static/media/covers/`, come i brani: la cartella
`static/media/` è ignorata da git (file grandi, si copiano a mano). Il percorso
`/media/covers/<brano>.jpg` viene scritto nel JSON versionato.

Uso:
    python scripts/banche/aggiungi-copertine-musica.py --limit 5
    python scripts/banche/aggiungi-copertine-musica.py
    python scripts/banche/aggiungi-copertine-musica.py --dry-run
"""

from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
import os
import re
import sys
import time

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
INDEX = os.path.join(ROOT, "apps", "backend", "src", "main", "resources", "questions", "music-themes.json")
STATIC_DIR = os.path.join(ROOT, "apps", "backend", "src", "main", "resources", "static")
COVERS_DIR = os.path.join(STATIC_DIR, "media", "covers")

PAPER = "#f2ecdd"
INK = "#17140f"
RED = "#b3261e"


def load_generator():
    path = os.path.join(ROOT, "scripts", "generate-questions", "generate_media.py")
    spec = importlib.util.spec_from_file_location("generate_media", path)
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(module)
    return module


def compatible(wanted: str, found: str) -> bool:
    return bool(wanted and found) and (wanted in found or found in wanted)


def pick_itunes(gm, title: str, artist: str) -> dict | None:
    """Miglior risultato iTunes: titolo e artista prima, versioni sporche dopo."""
    wanted_title = gm.norm(title)
    wanted_artist = gm.norm(artist)
    unwanted = ("live", "remix", "karaoke", "tribute", "cover", "instrumental", "acoustic", "version")
    best: tuple[int, dict] | None = None
    for term in (f"{artist} {title}", title):
        try:
            results = gm.find_itunes(term, limit=15)
        except Exception as error:
            print(f"  ricerca iTunes fallita ({error})")
            return None
        for item in results:
            track_title = gm.norm(item.get("trackName"))
            track_artist = gm.norm(item.get("artistName"))
            if not track_title or not track_artist:
                continue
            if track_title != wanted_title and wanted_title not in track_title:
                continue
            if not compatible(wanted_artist, track_artist):
                continue
            if not item.get("artworkUrl100"):
                continue
            noise = sum(1 for word in unwanted if word in track_title and word not in wanted_title)
            noise += 1 if "feat" in track_title and "feat" not in wanted_title else 0
            score = noise * 10 + (0 if track_title == wanted_title else 1) + (0 if track_artist == wanted_artist else 1)
            if best is None or score < best[0]:
                best = (score, item)
        if best is not None:
            return best[1]
    return None


def pick_deezer(gm, title: str, artist: str) -> dict | None:
    wanted_title = gm.norm(title)
    wanted_artist = gm.norm(artist)
    try:
        results = gm.find_deezer(f'artist:"{artist}" track:"{title}"', limit=10)
    except Exception as error:
        print(f"  ricerca Deezer fallita ({error})")
        return None
    for item in results:
        track_title = gm.norm(item.get("title"))
        track_artist = gm.norm(item.get("artist", {}).get("name"))
        cover = ((item.get("album") or {}).get("cover_xl")
                 or (item.get("album") or {}).get("cover_big")
                 or "")
        if track_title == wanted_title and compatible(wanted_artist, track_artist) and cover:
            return {"cover": cover}
    return None


MARCA_SEGNAPOSTO = b"quizzone-segnaposto"
CONDIVISE = os.path.join(ROOT, "scripts", "kit", "copertine-condivise.json")


def copertine_condivise() -> set[str]:
    """Hash allowlist delle copertine vere condivise da artisti diversi: vale
    solo la voce con hash sha256 valido e un motivo scritto (la stessa regola
    di `scripts/kit/verifica-contenuti.mjs`)."""
    try:
        with open(CONDIVISE, encoding="utf-8") as handle:
            dati = json.load(handle)
    except Exception:
        return set()
    ammesse: set[str] = set()
    for voce in dati.get("condivise") or []:
        hash_hex = str(voce.get("hash") or "").strip().lower()
        motivo = str(voce.get("motivo") or "").strip()
        if re.fullmatch(r"[0-9a-f]{64}", hash_hex) and motivo:
            ammesse.add(hash_hex)
    return ammesse


def copertine_segnaposto(voci: list[tuple[str, str]]) -> set[str]:
    """Percorsi JPEG segnaposto: marca del generatore o copie identiche usate
    per artisti diversi (la stessa regola di `scripts/kit/verifica-contenuti.mjs`),
    salvo le copertine condivise ammesse con motivo nell'allowlist."""
    ammesse = copertine_condivise()
    per_file: dict[str, tuple[str, bool]] = {}
    artisti_per_hash: dict[str, set[str]] = {}
    for percorso, artista in voci:
        if not percorso or not os.path.isfile(percorso):
            continue
        if percorso not in per_file:
            with open(percorso, "rb") as handle:
                dati = handle.read()
            per_file[percorso] = (hashlib.sha256(dati).hexdigest(), MARCA_SEGNAPOSTO in dati)
            artisti_per_hash.setdefault(per_file[percorso][0], set())
        if artista:
            artisti_per_hash[per_file[percorso][0]].add(artista.strip().lower())
    return {
        percorso
        for percorso, (hash_hex, marcato) in per_file.items()
        if marcato or (len(artisti_per_hash[hash_hex]) > 1 and hash_hex not in ammesse)
    }


def placeholder(title: str, artist: str, theme: str, target: str) -> None:
    """Segnaposto carta/inchiostro: nessun brano resta senza copertina.

    Il commento JPEG `quizzone-segnaposto` fa bloccare il pacchetto da
    `npm run kit:contenuti` finché la copertina non viene sostituita.
    """
    size = 600
    image = Image.new("RGB", (size, size), PAPER)
    draw = ImageDraw.Draw(image)
    draw.rectangle((18, 18, size - 18, size - 18), outline=INK, width=6)
    draw.rectangle((34, 34, size - 34, size - 34), outline=INK, width=2)
    bold = "C:/Windows/Fonts/arialbd.ttf"
    regular = "C:/Windows/Fonts/arial.ttf"
    try:
        font_kicker = ImageFont.truetype(bold, 26)
        font_title = ImageFont.truetype(bold, 58)
        font_artist = ImageFont.truetype(regular, 30)
    except Exception:
        font_kicker = font_title = font_artist = ImageFont.load_default()

    draw.text((58, 62), theme.upper(), font=font_kicker, fill=RED)
    draw.ellipse((388, 330, 548, 490), outline=INK, width=6)
    draw.ellipse((440, 382, 496, 438), outline=INK, width=4)

    words = title.split()
    lines: list[str] = []
    line = ""
    for word in words:
        attempt = f"{line} {word}".strip()
        if draw.textlength(attempt, font=font_title) > size - 120 and line:
            lines.append(line)
            line = word
        else:
            line = attempt
    if line:
        lines.append(line)
    y = 150
    for line in lines[:5]:
        draw.text((58, y), line, font=font_title, fill=INK)
        y += 66
    draw.text((58, y + 24), artist, font=font_artist, fill=INK)
    image.save(target, "JPEG", quality=88, comment=MARCA_SEGNAPOSTO)


def save_index(index: dict) -> None:
    with open(INDEX, "w", encoding="utf-8") as handle:
        json.dump(index, handle, ensure_ascii=False, indent=2)
        handle.write("\n")


def main() -> int:
    parser = argparse.ArgumentParser(description="Copertine per i brani della banca Musica.")
    parser.add_argument("--limit", type=int, default=0, help="ferma dopo N brani senza copertina")
    parser.add_argument("--delay", type=float, default=3.05, help="secondi tra due ricerche iTunes")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    gm = load_generator()
    index = json.load(open(INDEX, encoding="utf-8"))
    tracks = index.get("tracks") or []
    os.makedirs(COVERS_DIR, exist_ok=True)

    copertine = []
    for track in tracks:
        cover = str(track.get("albumCover") or "")
        path = os.path.join(STATIC_DIR, cover.lstrip("/")) if cover else ""
        name = os.path.splitext(os.path.basename(track["file"]))[0]
        local = os.path.join(COVERS_DIR, name + ".jpg")
        esistente = local if os.path.exists(local) else (path if cover and os.path.exists(path) else "")
        copertine.append((esistente, str(track.get("artist") or "")))
    segnaposto = copertine_segnaposto(copertine)

    pending = []
    for track, (esistente, _) in zip(tracks, copertine):
        cover = str(track.get("albumCover") or "")
        name = os.path.splitext(os.path.basename(track["file"]))[0]
        if esistente and esistente not in segnaposto:
            track["albumCover"] = f"/media/covers/{name}.jpg"
            continue
        pending.append(track)

    print(f"brani: {len(tracks)} · con copertina: {len(tracks) - len(pending)} · mancanti: {len(pending)}")
    if args.dry_run:
        for track in pending[:20]:
            print(f"  - {track['artist']} - {track['title']}")
        return 0

    done = 0
    failed = 0
    for position, track in enumerate(pending, start=1):
        if args.limit and done >= args.limit:
            break
        name = os.path.splitext(os.path.basename(track["file"]))[0]
        target = os.path.join(COVERS_DIR, name + ".jpg")
        title, artist, theme = track["title"], track["artist"], track.get("theme", "")
        print(f"[{position}/{len(pending)}] {artist} - {title}")
        cover_url = ""
        item = pick_itunes(gm, title, artist)
        if item:
            cover_url = (item.get("artworkUrl100") or "").replace("100x100", "600x600")
        else:
            fallback = pick_deezer(gm, title, artist)
            if fallback:
                cover_url = fallback["cover"]
        saved = False
        if cover_url:
            try:
                gm.download(cover_url, target)
                saved = os.path.exists(target) and os.path.getsize(target) > 3000
            except Exception as error:
                print(f"  copertina non scaricata ({error})")
        if not saved:
            placeholder(title, artist, theme, target)
            failed += 1
            print("  segnaposto")
        else:
            done += 1
        track["albumCover"] = f"/media/covers/{name}.jpg"
        if position % 10 == 0 or position == len(pending):
            save_index(index)
        time.sleep(max(0.0, args.delay))

    save_index(index)
    print(f"fatto: {done} copertine vere, {failed} segnaposto, {len(tracks) - len(pending)} già presenti")
    return 0


if __name__ == "__main__":
    sys.exit(main())
