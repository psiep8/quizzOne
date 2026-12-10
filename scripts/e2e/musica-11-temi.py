#!/usr/bin/env python3
"""Gira il test Musica su ognuno degli undici temi e aggiorna il report.

Per ogni tema:
  * avvia TV, regia e telefono su porte dedicate (4296/8096);
  * gioca due manche vere con il tema fissato dal pin dei test;
  * legge il risultato JSON stampato dal test;
  * riscrive `docs/test-autonomi/MUSICA-11-TEMI.md`;
  * committa e pusha il report, così è leggibile da remoto subito.

Uso:
    python scripts/e2e/musica-11-temi.py
    python scripts/e2e/musica-11-temi.py --only Pop
    python scripts/e2e/musica-11-temi.py --no-push
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
MD = ROOT / "docs" / "test-autonomi" / "MUSICA-11-TEMI.md"
RESULTS = ROOT / "docs" / "test-autonomi" / "results"
THEMES = [
    "Anni '70-'80",
    "Anni '90-2000",
    "Anni 2010-oggi",
    "Italiano",
    "Rock",
    "Dance & disco",
    "Pop",
    "Latino & tormentoni",
    "Rap & trap",
    "Colonne sonore",
    "Pubblicità",
]
CATEGORIES = ["Grafici", "Funzionali", "Audio", "Copertina", "Soluzione"]


def slug(value: str) -> str:
    import unicodedata

    flat = unicodedata.normalize("NFD", value.lower())
    flat = "".join(ch for ch in flat if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^a-z0-9]+", "-", flat).strip("-")


def category(nome: str) -> str:
    low = nome.lower()
    if "copertina" in low:
        return "Copertina"
    if "audio" in low or "brano" in low or "suona" in low:
        return "Audio"
    if "tasto" in low or "prenota" in low:
        return "Funzionale"
    if "regia" in low or "reveal" in low or "soluzione" in low:
        return "Soluzione"
    if "manche" in low or "tema" in low or "flusso" in low:
        return "Funzionale"
    return "Grafici"


def load_results() -> dict[str, dict]:
    out: dict[str, dict] = {}
    if not RESULTS.exists():
        return out
    for path in sorted(RESULTS.glob("*.json")):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            if data.get("tema"):
                out[data["tema"]] = data
        except Exception:
            continue
    return out


def manche_table(result: dict) -> str:
    rows = [
        "| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |",
        "| --- | --- | --- | --- | --- | --- | --- |",
    ]
    for row in result.get("manches") or []:
        cover = row.get("copertinaStato") or {}
        audio = row.get("audio") or {}
        rows.append(
            "| {manche} | {brano} | {artista} | {reveal} | {regia} | {cover} | {audio} |".format(
                manche=row.get("manche", ""),
                brano=row.get("brano") or "—",
                artista=row.get("artista") or "—",
                reveal=row.get("reveal") or "—",
                regia=row.get("regia") or "—",
                cover=("sì" if cover.get("natural") else "NO") + (f" · blur {cover.get('blur')}" if cover else ""),
                audio=(f"{audio.get('time', 0):.1f} s" if audio else "NO"),
            )
        )
    return "\n".join(rows)


def theme_section(theme: str, result: dict | None) -> str:
    marker = f"<!-- tema:{slug(theme)} -->"
    if not result:
        return f"{marker}\n### {theme}\n\n_Non ancora eseguito._\n"
    failed = [check for check in result.get("checks") or [] if not check.get("ok")]
    stato = "✅ verde" if result.get("ok") and not failed else "❌ rosso"
    lines = [marker, f"### {theme}", "", f"**Esito:** {stato} · manche giocate: {len(result.get('manches') or [])}", ""]
    if result.get("manches"):
        lines += [manche_table(result), ""]
    if failed:
        lines.append("**Bug e controlli rossi:**")
        for check in failed:
            lines.append(f"- **{category(check['nome'])}** · {check['nome']}: {check.get('dettaglio') or 'senza dettaglio'}")
        lines.append("")
    else:
        lines.append("Nessun bug rilevato nei controlli automatici di questa prova.")
        lines.append("")
    errors = result.get("pageErrors") or []
    if errors:
        lines.append("**Errori nel browser:**")
        for error in errors[:8]:
            lines.append(f"- `{error}`")
        lines.append("")
    checks = result.get("checks") or []
    if checks:
        lines.append("<details><summary>Controlli eseguiti</summary>")
        lines.append("")
        for check in checks:
            lines.append(f"- {'✅' if check.get('ok') else '❌'} {check['nome']} — {check.get('dettaglio') or ''}")
        lines.append("")
        lines.append("</details>")
        lines.append("")
    return "\n".join(lines)


def build_md(results: dict[str, dict]) -> str:
    commit = subprocess.run(
        ["git", "rev-parse", "--short", "HEAD"], cwd=ROOT, capture_output=True, text=True
    ).stdout.strip()
    now = datetime.now().strftime("%d/%m/%Y %H:%M")
    done = [theme for theme in THEMES if theme in results]
    bugs = []
    for theme in THEMES:
        result = results.get(theme)
        if not result:
            continue
        for check in result.get("checks") or []:
            if not check.get("ok"):
                bugs.append((theme, category(check["nome"]), check["nome"], check.get("dettaglio") or ""))

    lines = [
        "# Musica — test autonomi sugli 11 temi",
        "",
        f"Aggiornato: **{now}** · commit `{commit}` · temi eseguiti: **{len(done)}/11**.",
        "",
        "Ogni tema è un round vero: TV, regia e un telefono su porte dedicate, due manche complete.",
        "Il tema è fissato dal pin dei test (`QUIZZONE_MUSIC_THEME`, vietato in produzione).",
        "La prova controlla: brano riprodotto e file HTTP, copertina caricata (sfocata all'inizio,",
        "limpida al reveal), tasto di prenotazione, soluzione in regia e soluzione nel reveal della TV.",
        "",
        "> Limite: due manche su cinque per tema. Non sostituisce le prove complete del round.",
        "",
        "## Sintesi",
        "",
        "| Tema | Esito | Manche | Bug |",
        "| --- | --- | --- | --- |",
    ]
    for theme in THEMES:
        result = results.get(theme)
        if not result:
            lines.append(f"| {theme} | ⏳ da fare | — | — |")
            continue
        failed = [check for check in result.get("checks") or [] if not check.get("ok")]
        lines.append(
            f"| {theme} | {'✅ verde' if not failed else '❌ rosso'} | {len(result.get('manches') or [])} | {len(failed)} |"
        )
    with_errors = [theme for theme in done if (results[theme].get("pageErrors") or [])]
    lines += ["", "## Bug trovati", ""]
    if not bugs:
        lines.append("Nessun controllo automatico rosso. Le note dalla revisione visiva sono sotto.")
    else:
        for cat in CATEGORIES:
            found = [bug for bug in bugs if bug[1] == cat]
            lines.append(f"### {cat}")
            if not found:
                lines.append("")
                lines.append("Nessun bug rilevato.")
                lines.append("")
                continue
            for theme, _, nome, dettaglio in found:
                lines.append(f"- **{theme}** · {nome}: {dettaglio[:400]}")
            lines.append("")
    lines += ["", "## Note dalla revisione visiva", ""]
    lines.append("Queste note non sono controlli automatici: vengono dalle schermate e dai log dei giri.")
    lines.append("")
    lines.append(
        "- **TV, reveal Musica (corretto):** il popup «RISPOSTA CORRETTA!» copriva la scheda del "
        "reveal per tutti i 3 s. Ora è una striscia in fondo, carta e inchiostro, e sparisce dopo "
        "1,6 s: marca, titolo e copertina restano visibili. Un controllo misura che non si sovrapponga "
        "alla scheda."
    )
    lines.append(
        "- **409 in console (causa):** `POST /games/{id}/tv-state` con errore `stale-checkpoint`. "
        "La TV manda un checkpoint con una revisione vecchia dopo che ne è già arrivato uno nuovo; "
        "il server lo rifiuta per non riportare indietro lo stato. Non si perde nulla: è una corsa "
        "fra due salvataggi. Visto in " + (", ".join(with_errors) if with_errors else "nessun tema in quest'ultimo giro") + "."
    )
    lines.append(
        "- **Copertine:** 386 brani su 386 hanno il file copertina (circa 600 px). Le immagini "
        "stanno in `apps/backend/src/main/resources/static/media/covers/` e, come i file audio, "
        "non sono versionate: vanno copiate a mano su un ambiente remoto."
    )
    lines += ["", "## Round completo (5 manche)", ""]
    lines.append(
        "Il test `e2e/musica-5-manche.spec.ts` con pin «Pubblicità» è passato: cinque manche, "
        "prenotazione a ogni manche, cinque brani distinti, reveal e chiusura del round. Tempo 2,6 minuti. "
        "Su questa macchina il primo controllo «1/5» ha bisogno di più di 20 s: la prova è stata lanciata "
        "con 60 s e il test è stato riportato com'era."
    )
    lines += ["", "## Dettaglio per tema", ""]
    for theme in THEMES:
        lines.append(theme_section(theme, results.get(theme)))
        lines.append("")
    return "\n".join(lines)


def run_theme(theme: str) -> dict:
    env = dict(os.environ)
    env["QUIZZONE_MUSIC_THEME"] = theme
    env["E2E_FRONTEND_PORT"] = "4296"
    env["E2E_BACKEND_PORT"] = "8096"
    env["E2E_DB_NAME"] = "quizzone-e2e-temi"
    env.pop("E2E_STATIC", None)
    jar = ROOT / "apps" / "backend" / "target"
    jars = [path for path in jar.glob("*.jar") if not path.name.endswith(("-sources.jar", "-javadoc.jar", ".original"))]
    if jars:
        env["E2E_BACKEND_JAR"] = str(max(jars, key=lambda path: path.stat().st_mtime))
    command = [
        os.environ.get("COMSPEC", "cmd.exe"), "/c", "npx", "playwright", "test",
        "e2e/musica-11-temi.spec.ts", "--workers=1", "--reporter=line",
    ]
    print(f"\n=== {theme} ===", flush=True)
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
    joined = "".join(output)
    match = re.search(r"RISULTATO_11 (\{.*\})", joined)
    if match:
        result = json.loads(match.group(1))
    else:
        result = {
            "tema": theme,
            "ok": False,
            "checks": [{"nome": "esecuzione del test", "ok": False, "dettaglio": f"uscita {code}: {joined[-1200:]}"}],
            "manches": [],
            "pageErrors": [],
        }
    result["uscita"] = code
    RESULTS.mkdir(parents=True, exist_ok=True)
    (RESULTS / f"{slug(theme)}.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    return result


def save_and_push(md: str, theme: str) -> None:
    MD.parent.mkdir(parents=True, exist_ok=True)
    MD.write_text(md, encoding="utf-8")
    subprocess.run(["git", "add", str(MD.relative_to(ROOT)), "docs/test-autonomi/results"], cwd=ROOT, check=True)
    diff = subprocess.run(["git", "diff", "--cached", "--quiet"], cwd=ROOT)
    if diff.returncode == 0:
        print("Report senza modifiche: nessun commit.", flush=True)
        return
    subprocess.run(
        ["git", "commit", "-m", f"Test Musica: report del tema {theme}\n\n🤖 Generated with Codebuff\nCo-Authored-By: Codebuff <noreply@codebuff.com>"],
        cwd=ROOT, check=True,
    )
    subprocess.run(["git", "push", "origin", "HEAD"], cwd=ROOT, check=True)


def main() -> int:
    parser = argparse.ArgumentParser(description="Report Musica per gli 11 temi.")
    parser.add_argument("--only", action="append", default=[], help="tema da eseguire (ripetibile)")
    parser.add_argument("--no-push", action="store_true")
    args = parser.parse_args()

    results = load_results()
    selected = args.only or THEMES
    for theme in selected:
        if theme not in THEMES:
            print(f"Tema sconosciuto: {theme}", file=sys.stderr)
            return 2
        result = run_theme(theme)
        results[theme] = result
        md = build_md(results)
        MD.parent.mkdir(parents=True, exist_ok=True)
        MD.write_text(md, encoding="utf-8")
        if not args.no_push:
            save_and_push(md, theme)
        else:
            print(f"Report aggiornato: {MD}", flush=True)
    print("\nFatto.", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
