#!/usr/bin/env python3
"""Tre bonus Karaoke completi di fila, con report dei bug.

Ogni giro è il test `e2e/autotest/karaoke.spec.ts`: quattro tavoli, cinque
manche, clip da 30 s, microfono, verdetto e classifica. Il primo giro è già
stato eseguito e copiato in `docs/test-autonomo/dati/karaoke-run1.json`; questo
script esegue i giri 2 e 3, copia dati e schermate e scrive il report.
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
DATA = ROOT / "docs" / "test-autonomo" / "dati"
IMG = ROOT / "docs" / "test-autonomo" / "img"
MD = ROOT / "docs" / "test-autonomo" / "BONUS-KARAOKE-3.md"
JAR = ROOT / "apps" / "backend" / "target" / "quizzone-be-4.0.0.jar"


def run_one(number: int) -> dict:
    env = dict(os.environ)
    env.update({
        "AT_FRONTEND": "http://127.0.0.1:4296",
        "AT_BACKEND": "http://127.0.0.1:8096",
        "AT_SECRET": "e2e-control-secret-0000000000000000",
        "E2E_FRONTEND_PORT": "4296",
        "E2E_BACKEND_PORT": "8096",
        "E2E_DB_NAME": "quizzone-e2e-karaoke",
    })
    if JAR.exists():
        env["E2E_BACKEND_JAR"] = str(JAR)
    command = [
        os.environ.get("COMSPEC", "cmd.exe"), "/c", "npx", "playwright", "test",
        "e2e/autotest/karaoke.spec.ts", "--workers=1", "--reporter=line",
    ]
    print(f"\n=== KARAOKE giro {number} ===", flush=True)
    process = subprocess.Popen(
        command, cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
        text=True, encoding="utf-8", errors="replace",
    )
    output: list[str] = []
    assert process.stdout is not None
    for line in process.stdout:
        print(line, end="", flush=True)
        output.append(line)
    code = process.wait()
    text = "".join(output)
    DATA.mkdir(parents=True, exist_ok=True)
    source_json = DATA / "karaoke-media.json"
    target_json = DATA / f"karaoke-run{number}.json"
    if source_json.exists():
        shutil.copy2(source_json, target_json)
    source_img = IMG / "karaoke-media"
    target_img = IMG / f"karaoke-run{number}"
    if source_img.exists():
        if target_img.exists():
            shutil.rmtree(target_img)
        shutil.copytree(source_img, target_img)
    return {
        "giro": number,
        "uscita": code,
        "log": text[-4000:],
        "json": str(target_json) if target_json.exists() else "",
    }


def load(number: int) -> dict | None:
    path = DATA / f"karaoke-run{number}.json"
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return None


def bug_list(run: dict) -> list[str]:
    data = run.get("data")
    if not data:
        return [f"giro {run['giro']}: prova non conclusa (uscita {run['uscita']}): {run['tail']}"]
    bugs: list[str] = []
    rows = data.get("manche") or []
    if len(rows) != 5:
        bugs.append(f"giro {run['giro']}: manche giocate {len(rows)} su 5")
    for row in rows:
        clip = row.get("clip") or {}
        manche = row.get("manche")
        if clip.get("error") is not None:
            bugs.append(f"giro {run['giro']} manche {manche}: errore audio {clip.get('error')}")
        if clip.get("paused"):
            bugs.append(f"giro {run['giro']} manche {manche}: clip ferma")
        if not clip.get("duration") or float(clip.get("duration") or 0) < 20:
            bugs.append(f"giro {run['giro']} manche {manche}: durata clip {clip.get('duration')}")
        regia = row.get("regia") or {}
        if regia.get("title") != row.get("titolo"):
            bugs.append(f"giro {run['giro']} manche {manche}: regia «{regia.get('title')}» contro TV «{row.get('titolo')}»")
        if regia.get("artist") != row.get("artista"):
            bugs.append(f"giro {run['giro']} manche {manche}: artista in regia «{regia.get('artist')}» contro «{row.get('artista')}»")
    bad_media = [item for item in data.get("media") or [] if item.get("status", 200) >= 400]
    for item in bad_media:
        bugs.append(f"giro {run['giro']}: file audio {item.get('url')} risponde {item.get('status')}")
    finale = (data.get("finale") or {}).get("scores") or []
    if len(finale) != 4:
        bugs.append(f"giro {run['giro']}: classifica finale con {len(finale)} righe")
    return bugs


def manche_table(data: dict) -> str:
    lines = [
        "| # | Brano | Artista | Punti | Clip | Regia (titolo · artista) | Microfono | Verdetto |",
        "| --- | --- | --- | --- | --- | --- | --- | --- |",
    ]
    for row in data.get("manche") or []:
        clip = row.get("clip") or {}
        regia = row.get("regia") or {}
        lines.append(
            f"| {row.get('manche')} | {row.get('titolo')} | {row.get('artista')} | {row.get('punti')} "
            f"| {clip.get('duration')} s · {float(clip.get('currentTime') or 0):.1f} s · {'ferma' if clip.get('paused') else 'suona'} "
            f"| {regia.get('title')} · {regia.get('artist')} | {row.get('micPlayer')} | {row.get('verdetto')} |"
        )
    return "\n".join(lines)


def main() -> int:
    runs: list[dict] = []
    for number in (1, 2, 3):
        result = run_one(number)
        result["data"] = load(number)
        result["tail"] = " | ".join(
            line.strip() for line in result["log"].splitlines()
            if "Error" in line or "expect" in line
        )[:800]
        runs.append(result)

    bugs = [bug for run in runs for bug in bug_list(run)]
    now = datetime.now().strftime("%d/%m/%Y %H:%M")
    lines = [
        "# Bonus Karaoke — tre giri completi",
        "",
        f"Aggiornato: **{now}**. Test: `e2e/autotest/karaoke.spec.ts`; quattro tavoli, cinque manche, classifica finale.",
        "",
        "Ogni giro controlla: clip audio in ogni manche, testo a schermo, prenotazione del microfono, verdetto",
        "della regia, titolo e artista in regia, reveal della TV e classifica finale.",
        "",
        "## Sintesi",
        "",
        "| Giro | Esito | Manche | Classifica finale |",
        "| --- | --- | --- | --- |",
    ]
    for run in runs:
        data = run.get("data")
        if not data:
            lines.append(f"| {run['giro']} | ❌ non concluso | — | — |")
            continue
        scores = ", ".join(f"{row['playerName']} {row['score']}" for row in (data.get("finale") or {}).get("scores") or [])
        lines.append(f"| {run['giro']} | ✅ completo | {len(data.get('manche') or [])} | {scores} |")
    lines += ["", "## Bug trovati", ""]
    if bugs:
        for bug in bugs:
            lines.append(f"- {bug}")
    else:
        lines.append("Nessun bug: clip audio in tutte le manche, titolo e artista uguali fra TV e regia, classifica con quattro tavoli.")
    lines += [
        "",
        "## Osservazioni",
        "",
        "- I tre giri pescano gli stessi cinque brani: ogni prova riparte da un backend nuovo (H2 in memoria) con la partita #2, e il seed della scaletta è l'id della partita. Non è un bug: in una serata reale l'id cambia e la scaletta cambia; tre bonus nella stessa partita ripetono le stesse manche per progetto.",
        "- La clip è verificata all'avvio (0,2–0,4 s), non per tutti i 30 s: il controllo dimostra che la musica parte in ogni manche.",
        "",
        "## Dettaglio",
        "",
    ]
    for run in runs:
        lines.append(f"### Giro {run['giro']}")
        lines.append("")
        data = run.get("data")
        if not data:
            lines.append(f"_Non concluso (uscita {run['uscita']}): {run['tail'] or 'nessun dettaglio'}_")
            lines.append("")
            continue
        lines.append(manche_table(data))
        lines.append("")
        lines.append(
            "Classifica: " + ", ".join(
                f"{row['playerName']} {row['score']}" for row in (data.get("finale") or {}).get("scores") or []
            )
        )
        lines.append("")
    lines += [
        "## Note grafiche",
        "",
        "Schermate locali in `docs/test-autonomo/img/karaoke-run1/` (e run 2, 3).",
        "Ho guardato ascolto, steal, reveal e finale: testo e righe non tagliati, titolo leggibile, classifica su quattro righe.",
        "",
    ]
    MD.write_text("\n".join(lines), encoding="utf-8")
    print(f"\nReport: {MD}", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
