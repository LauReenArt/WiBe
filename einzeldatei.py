#!/usr/bin/env python3
"""Fügt die WiBe-App zu einer einzigen HTML-Datei zusammen.

Aufruf im Projektordner:
    python3 einzeldatei.py              → dist/WiBe_<version>.html
    python3 einzeldatei.py -o datei.html

Grundlage ist wibe-app/index.html: Jedes <link rel="stylesheet" href="…"> wird durch den Inhalt der
CSS-Datei ersetzt, jedes <script src="…"></script> durch den Inhalt der JS-Datei. Dazu kommt die
Content Security Policy der Einzeldatei (nichts nachladen, keine Verbindungen nach außen).
Die Einzeldatei braucht keine weiteren Dateien und läuft per Doppelklick, auch aus einer E-Mail
oder einem Netzlaufwerk. Bearbeitet wird weiterhin nur in wibe-app/ – die Einzeldatei ist ein Erzeugnis.
"""
import argparse
import re
import subprocess
import sys
import tempfile
from datetime import datetime
from pathlib import Path

ORDNER = Path(__file__).resolve().parent
APP = ORDNER / "wibe-app"
CSP = ("default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; "
       "img-src data: blob:; base-uri 'none'; form-action 'none'; object-src 'none'")

LINK = re.compile(r'<link\s+rel="stylesheet"\s+href="([^"]+)"\s*/?>')
SCRIPT = re.compile(r'<script\s+src="([^"]+)"\s*>\s*</script>')


def lesen(name):
    pfad = (APP / name).resolve()
    if APP not in pfad.parents or not pfad.is_file():
        sys.exit(f"Fehler: {name} nicht gefunden (in index.html eingebunden).")
    return pfad.read_text(encoding="utf-8")


def version():
    m = re.search(r'WIBE_VERSION\s*=\s*"([^"]+)"', lesen("version.js"))
    return m.group(1) if m else "unbekannt"


def bauen():
    html = lesen("index.html")
    eingebunden = []

    def css(m):
        eingebunden.append(m.group(1))
        inhalt = lesen(m.group(1))
        if re.search(r"</style", inhalt, re.I):
            sys.exit(f"Fehler: {m.group(1)} enthält </style – kann nicht eingebettet werden.")
        return f"<style>/* {m.group(1)} */\n{inhalt}\n</style>"

    def js(m):
        eingebunden.append(m.group(1))
        # "</script" würde den Block vorzeitig beenden; "<\/script" bedeutet in JS-Zeichenketten dasselbe.
        inhalt = re.sub(r"</(script)", r"<\\/\1", lesen(m.group(1)), flags=re.I)
        return f"<script>/* {m.group(1)} */\n{inhalt}\n</script>"

    html = LINK.sub(lambda m: css(m), html)
    html = SCRIPT.sub(lambda m: js(m), html)
    if re.search(r'<(script|link)[^>]+(src|href)=', html, re.I):
        sys.exit("Fehler: Es sind noch externe <script>/<link>-Verweise übrig – Muster in einzeldatei.py prüfen.")

    kopf = (f'<meta charset="utf-8">\n'
            f'<meta http-equiv="Content-Security-Policy" content="{CSP}">\n'
            f'<!-- WiBe {version()} als Einzeldatei, erzeugt {datetime.now():%Y-%m-%d %H:%M} mit einzeldatei.py '
            f'aus: {", ".join(eingebunden)}. Nicht hier bearbeiten, sondern in wibe-app/. -->')
    html, n = re.subn(r'<meta charset="utf-8">', kopf, html, count=1, flags=re.I)
    if not n:
        sys.exit('Fehler: <meta charset="utf-8"> fehlt in index.html.')
    return html


def syntax_pruefen(html):
    """Alle Inline-Skripte mit node --check prüfen (falls node vorhanden)."""
    skripte = re.findall(r"(?s)<script(?![^>]*\bsrc)[^>]*>(.*?)</script>", html)
    with tempfile.NamedTemporaryFile("w", suffix=".js", encoding="utf-8", delete=False) as f:
        f.write("\n;\n".join(skripte))
    try:
        r = subprocess.run(["node", "--check", f.name], capture_output=True, text=True)
    except FileNotFoundError:
        print("  Hinweis: node nicht gefunden – Syntaxprüfung übersprungen.")
        return
    finally:
        Path(f.name).unlink(missing_ok=True)
    if r.returncode:
        sys.exit("Fehler bei der Syntaxprüfung:\n" + r.stderr)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("-o", "--ausgabe", help="Zieldatei (Standard: dist/WiBe_<version>.html)")
    a = ap.parse_args()
    html = bauen()
    syntax_pruefen(html)
    ziel = Path(a.ausgabe) if a.ausgabe else ORDNER / "dist" / f"WiBe_{version()}.html"
    ziel.parent.mkdir(parents=True, exist_ok=True)
    ziel.write_text(html, encoding="utf-8")
    print(f"  Einzeldatei: {ziel}  ({ziel.stat().st_size // 1024} KB, Version {version()})")


if __name__ == "__main__":
    main()
