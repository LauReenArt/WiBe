# CLAUDE.md – WiBe-App

Diese Datei liest Claude Code beim Sitzungsstart **vollständig**. Sie ersetzt das maschinen-lokale
Gedächtnis, das nicht über die Cloud-Synchronisation mitwandert. **Sprache mit dem Nutzer: Deutsch.**

> **Öffentliches Repository (GitHub).** Diese Datei und `Dokumentationen/` werden mit veröffentlicht.
> Hier steht nur Technisches: **keine Namen, Anschriften, E-Mail-Adressen, keine Angaben zum
> dienstlichen Einsatz oder zu Behörden des Nutzers.** Privates bleibt im lokalen Gedächtnis.
> Vor jedem Commit prüfen, dass auch Code, Kommentare und Testdaten nichts Privates enthalten.

> **Aufbau der Projektnotizen (verbindlich):**
> - **Hier** nur, was dauerhaft gilt: Grundsätze, Architektur, Muster, Fallen, Stand, offene Punkte (Ziel < 25 KB).
> - **`Dokumentationen/Versionsgeschichte.md`**: je Version ein Absatz (gebaut, Entscheidungen mit Datum, Befunde, Tests). Nicht beim Start lesen, gezielt per grep.
> - **`ENTWICKLUNGSLOG.md`**: Zeitstempel je abgeschlossener Änderung (schreibt `werkzeuge/log.py`).
> - Ergibt sich aus einer Version eine dauerhafte Regel, nur die Regel hierher.

Entstanden nach der Vorlage `Ollama/00-Vorlagen/Neue-App-Starter` (Stand VerfahrensHub 2.349),
**angepasst**: WiBe bleibt mehrteilig und nutzt Git (siehe Abweichungen).

## Was das ist
Browser-App für Wirtschaftlichkeitsbetrachtungen nach dem Konzept **WiBe 5.0** (Genereller
Kriterienkatalog 5.0) und eigenen Kriterienkatalogen. Ersatz für den veralteten WiBe-Kalkulator 1.5
(Eclipse RCP); Ergebnisse müssen den WiBe-Dokumenten entsprechen. Austausch mit dem Kalkulator über
dessen XML-Format. Einzelplatz, kein Mehrbenutzerbetrieb; Excel-Export als Ergebnisdokument.

- **Quellcode:** `wibe-app/` – `index.html`, `styles.css`, `app.js` (Hauptlogik, IIFE), `xlsx.js` (eigener XLSX-Schreiber), `katalog-wibe50.js` (erzeugt aus Katalog-XML), `version.js`, `impressum.js`. NUR hier ändern.
- **Start:** `wibe-app/index.html` per Doppelklick. Kein Server, keine Installation, kein Build nötig.
- **Einzeldatei:** `python3 einzeldatei.py` → `dist/WiBe_<version>.html` (alles inline, mit CSP). Erzeugnis, nie von Hand bearbeiten. `dist/` ist nicht im Repository.
- **Version:** `window.WIBE_VERSION` in `version.js`, Schema `Haupt.Funktion.Korrektur`; erhöht wird nur über `werkzeuge/log.py`.
- **Daten:** Projekt als `.wibe.json` (Feld `DATEI_VERSION`), optional automatisch in `localStorage` (`wibe-app-projekt-v1`, abschaltbar über `wibe-app-einstellungen`). Thema: `wibe-app-thema`.
- **Lizenz:** MIT (`LICENSE`).

## Abweichungen von der Vorlage (bewusst)
- **Mehrere Dateien statt Single-File** beim Entwickeln; die Single-File-Fassung erzeugt `einzeldatei.py`. Neue Dateien in `index.html` nur als `<link rel="stylesheet" href="…">` bzw. `<script src="…"></script>` einbinden – genau diese Muster bettet das Skript ein.
- **Git statt `archiv.sh`**. Commits und Pushes **nur auf Anfrage**. Nach Commit/Push Eintrag Art „Verwaltung“ im Log.
- **Bezeichner deutsch in camelCase** (`seiteProjekt`, `katalogAnwenden`) – bestehender Stil, nicht auf snake_case umstellen.
- **Escape-Funktion heißt `h()`** und maskiert auch `'` (anders als `esc()` im Hub).
- **Bedienung über `data-aktion`**: Klicks laufen über einen zentralen Listener mit `switch (aktion)`; keine `onclick`-Attribute.

## Grundsätze (verbindlich)
- **Vollständig offline:** keine CDN, keine Web-Fonts, kein Nachladen. Nur Systemschriften (`--sans`, `--mono`).
- **Keine fremden Bibliotheken ohne Rückfrage.** Falls doch: nur MIT, BSD oder Apache-2.0, ohne `eval`, Lizenzhinweis ins Impressum und in die LIESMICH.
- **Content Security Policy** der Einzeldatei (in `einzeldatei.py`): `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; base-uri 'none'; form-action 'none'; object-src 'none'`. Neuer Code muss darunter laufen (kein `eval`/`new Function`, kein `fetch`, keine externen Bilder).
- **Ausgaben ins HTML immer über `h()`**. Werte aus geöffneten Dateien (`.wibe.json`, XML, Katalog) wie Nutzereingaben behandeln und prüfen (`pruefen()`, `katalogPruefen()`).
- **Formeln** werden mit eigenem Tokenizer ausgewertet (`formelTokens`/`formelAuswerten`), nie mit `eval`.
- `localStorage` immer in `try/catch`.
- **Keine Dateien löschen** und nicht vorschlagen, welche zu löschen.

## Architektur (app.js)
- Zustand `S` (Projekt), Oberflächenzustand `ui` (`schritt`, `alt`, `hilfe`, `notiz`). `render()` baut die Seite neu (`seiteProjekt`, `seiteRichtwerte`, `seiteAlternativen`, `seiteMonetaer`, `seiteQualitativ`, `seiteErgebnis`, `seiteKatalog`); `neuZeichnen()` erhält die Scrollposition; `aktualisiereBerechnungen()`/`aktualisiereZeile()` ändern nur Zahlen ohne Neuaufbau.
- **Katalog** gehört zum Projekt (`S.katalog`: Name = eingebauter 5.0, Objekt = eigener). `katalogAnwenden()` setzt `K`, `MONETAER_GRUPPEN`, `QUALITATIV`, `SCHRITTE`. Schritte heißen `g1..gN` nach Hauptgruppen; `kennzahlen(alt).nw[]` je Nutzwertgruppe.
- **Versionen** als vollständiger Stand: aktive Version liegt in `S.projekt`/`S.richtwerte`/`S.alternativen`, die übrigen in `S.versionen[].daten`. Wechsel über `versionWechseln()`; `mitStand()` rechnet in einem anderen Stand.
- **Beträge** je Kriterium und Anteil `hw`/`nh` (haushaltswirksam / nicht): `alt.m[nr][anteil][jahr]`, Eintrag über `eintrag(alt, nr)`; Formeltexte `e.formel[an][jahr]`, Fortschreibung `e.fort[an] = {ab, p, bis}`, Risiko `e.rhw`/`e.rnh` (je Jahr `e.rj[an][jahr]`), Rechenblatt `e.rb`. Notizen `alt.n`, Status je Kriterium `alt.st` (unsichtbar mitgeführt für den Kalkulator).
- **Sperren:** Alternative oder Version gesperrt → schreibgeschützt und eingefroren; `istGesperrt()`, `sperreAktiv()`.
- **Seitenaufbau:** jede Seite beginnt mit `seitenTitel(titelHtml, mitte, rechts)` (klebender Kopf `.seitentitel`, Bereich C1), danach `<header class="seitenkopf">` mit Beschreibung (scrollt mit; `render()` fügt Banner hinter dieses `header` ein). `layoutAnpassen()` nach jedem `render()`: setzt `--titel-h` und markiert `.scroll` mit `passt`, wenn die Tabelle in die Breite passt (nur dann kann der Tabellenkopf kleben); `ResizeObserver` hält das aktuell.
- **Seitenbereich (D)** `#seite` (außerhalb von `#inhalt`, übersteht `render()`): `seiteOeffnen({art, schluessel, titel, inhalt, breit, zurueckSel, beimSchliessen})` liefert den neu erzeugten `.mbody` – Listener dort anhängen, nie am `#seite` selbst. `seiteSchliessen()` (Esc, ✕, `data-seitezu`) führt `beimSchliessen` aus und setzt den Fokus zurück (`zurueckSel`, falls der Auslöser durch Neuzeichnen ersetzt wurde). `render()` schließt den Bereich bei anderem Schritt, Alternative oder Projekt (`seite.kontext`, `seite.projekt`). Arten: `hilfe` (`hilfeOeffnen`, nur monetäre Seiten – qualitative zeigen die Erläuterung in ihrer Seitenleiste), `notiz` (`notizOeffnen`), `fort`, `rb` (breit). Nach dem Übernehmen erst `neuZeichnen()`, dann `seiteSchliessen()`.
- **Löschen:** häufige Objekte ohne Rückfrage, danach `rueckgaengigAnbieten(text, fn, gueltig)` (8 s, `#undo-toast`, Klick über `data-rueck`). `gueltig()` muss prüfen, ob der Bezug noch derselbe ist (Array-Identität `S.alternativen`/`S.richtwerte`/`S.projekt.attribute`, `ui.kat`, Seitenbereich noch offen) – sonst lehnt `rueckgaengigAusfuehren()` ab. `confirm()` nur noch für Seltenes mit großer Wirkung: Version löschen, Entsperren, Neues Projekt, Katalogänderungen verwerfen/übernehmen mit Datenverlust, Bundeswerte überschreiben. Lösch-Knöpfe: `🗑` (`btn klein gefahr`) mit `title` und `aria-label`; `✕` nur zum Schließen.
- Meldungen: `hinweis(text)` (Toast). Echte Fenster (`<dialog>` mit `.dialog`) nur noch für Vorlage Bund (`rwdialog`), Berichte/Rückfragen, Neues Projekt, Speicheroptionen, Impressum (`berichtdialog`).

## Fallen
- **XML des WiBe-Kalkulators:** UTF-8, CRLF; `Kriterium@Stufe` = Kriteriennummer; alle Kriterien je Alternative; Zahlen deutsch mit Tausenderpunkt („-11.111,00“), Zinssatz „2,000“; **Kosten negativ gespeichert**; Risiko je Jahr in %; Datum `JJJJ-MM-TT`; Attribut `Status` (nicht in der DTD). Formeln werden nicht exportiert (Format des Originals unbelegt). `Version@Nummer`: Original schreibt überall 1, wir fortlaufend.
- Die DTDs des Originals liegen nur in dessen Installation, nicht im Repository.
- `katalog-wibe50.js` ist erzeugt (`werkzeuge/katalog_konvertieren.py`, lokal); nicht von Hand ändern.
- `einzeldatei.py` ersetzt `</script` in JS durch `<\/script`; CSS darf kein `</style` enthalten.
- Im Seitenbereich klebt ein Tabellenkopf an dessen Oberkante (`#seite .erfassung thead th { top: 0 }`), nicht unter Kopfleiste/Seitenkopf.
- Klebende Ebenen: Kopfleiste (`--kopf-h`, fest 56 px) → Seitenkopf (`--titel-h`, gemessen) → Tabellenköpfe/Leisten (`top: calc(var(--kopf-h) + var(--titel-h))`). Keine festen Pixelwerte für `top` verwenden. Ein Tabellenkopf klebt nicht in einem waagerecht scrollenden Rahmen (`overflow-x: auto`) – daher `.scroll.passt`.
- Tabellen haben `border-collapse: collapse`; Linien an klebenden `th` deshalb als `box-shadow`, nicht als `border`.
- Firefox-Bildschirmfotos nach `scrollTo` zeigen klebende Elemente falsch – Positionen stattdessen per `getBoundingClientRect` messen und einblenden. Kurz nach einem Themenwechsel sind Knöpfe noch im Farbübergang (`transition`).

## Oberfläche: Angleichung an die Vorlage (Entscheidung 2026-12-11)
Ziel ist Aussehen und Bedienung des VerfahrensHub, schrittweise über mehrere Versionen.

**Bausteine (ab 0.14.0):** Knöpfe, Reiter, Umschalter, Feldbeschriftungen (`.feld > span`, wie `.flbl`) und Tabellenköpfe in `--mono`, Beschriftungen und Köpfe in Großbuchstaben; Fließtext und Überschriften in `--sans`.

**Farbkonzept (gilt ab 0.13.0):** Farbe trägt Bedeutung, nie Struktur; **Farbe nie allein** (immer Zeichen oder Text dazu).

| Token | Bedeutung in WiBe |
|---|---|
| `--acc` Blau | Auswahl, Aktion, aktiver Schritt, `.btn.primaer` |
| `--grn` Grün | erfüllt (✓ Schritt), Nutzen (N), positiver Wert |
| `--amb` Orange | Lücke/Handlungsbedarf (Zinssatz fehlt, „Noch offen“) |
| `--red` Rot | Löschen, Kosten (K), negativer Wert, Fehler |
| `--bg/--sf/--sf2/--bd/--tx/--tx2` | Struktur, Sperren (🔒), „noch offen“ |
| Kennfarben `--k-…` | `--formel` (violett), `--rbf` Rechenblatt (türkis), `--notiz` (magenta), Nutzwertbalken (`--q`, `--e`, weitere) |

- **Keine Hex-Werte unterhalb des Token-Blocks** in `styles.css`; neue Farben über Tokens oder `color-mix`. Ausnahme: Excel-Export (feste Farben).
- WiBe-eigene Namen (`--primaer`, `--kosten`, `--nutzen`, `--warn`, `--linie`, `--leise` …) sind nur Verweise auf die Tokens.
- **Dunkel ist Standard**, hell über `html.light` (Knopf ☀/☾ in der Textschrift – ◐ fehlt in Mono-Schriften; `themaUmschalten()`). Beide Themen prüfen.

**Bedienmuster der Vorlage (umgesetzt mit 0.13–0.17, bei neuen Funktionen einhalten):** Details/Editoren im Seitenbereich rechts statt in Dialogen; Eingaben werden sofort übernommen (kein Speichern-Knopf in Editoren); Löschen ohne Rückfrage mit „↶ Rückgängig“; Zeilenaktionen als Symbole mit `title` und `aria-label`; Tabellenkopf klebt; Navigation einklappbar (`navUmschalten()`, `body.nav-zu`, `localStorage` `wibe-app-nav-zu`); positiv formulieren.
- **Landkarte der Oberfläche** (Bereiche A Kopfleiste, B Navigation, C1 Seitenkopf, C2 Inhalt, D Seitenbereich, E Meldungen) steht im Reiter „Bedienung“ (`impressumDialog("bedienung")`, Knopf ? im Kopf). Bei Änderungen am Gerüst, an Knöpfen oder Tastenkürzeln dort mitpflegen.

## Testen
- **Syntax:** `node --check wibe-app/app.js` (und andere geänderte JS-Dateien). `einzeldatei.py` prüft die zusammengefügte Datei selbst mit node.
- **Laufzeit:** Einzeldatei erzeugen (`-o` ins Scratchpad), Testkopie mit eingeschleustem Fehlerfänger (`error` und `securitypolicyviolation` → rote Leiste) und einem Skript vor `</body>`, das Schritte anklickt/Thema setzt; dann `firefox --headless --screenshot … --window-size=1440,900`. Vivaldi headless liefert hier kein `--dump-dom`.
- Monetäre Tabelle muss bei 1440 px Fensterbreite ohne Querscrollen passen.
- Rechenergebnisse bei Änderungen an der Berechnung gegen das Altprogramm bzw. Handrechnung prüfen; XML-Rundreise (Import → Export) muss identisch bleiben.

## Versionierung
- Nach jeder abgeschlossenen Änderung: `python3 werkzeuge/log.py --bump minor|patch --art <Art> "Kurztext"` (minor = Funktion, patch = Korrektur, major = Umbau/inkompatibles Format). Arten: Funktion, Fehlerbehebung, Oberfläche, Dokumentation, Verwaltung, Vorarbeit.
- Zu jeder Version einen Absatz in `Dokumentationen/Versionsgeschichte.md`; Nutzerdoku in `wibe-app/LIESMICH.md` nachziehen.
- Für eine Weitergabe: `python3 einzeldatei.py`.

## Repository
- Nicht im Repository (`.gitignore`): `werkzeuge/`, `Kriterienkataloge/`, `Datenbankskripte/`, `Informationsmaterial/`, Installationsskript und Paket des Altprogramms, `dist/`, `00-Archiv/` (lokale Sicherungen des Nutzers). Vor `git add -A` mit `git status` prüfen, ob neue Ordner dazugekommen sind.
- `wibe-app/impressum.js` bleibt **im Repository leer** (Vorlage für den Bereitsteller; Anbieter ist, wer die App anderen anbietet, nicht der Autor). Ohne `anbieter` heißt der Link „Über die App“ (`hatAnbieter()`, `impressumTitel()`), mit Angaben „Impressum“. Eigene Angaben nur in die selbst bereitgestellte Kopie, nie committen.

## Aktueller Stand
App-Version **0.17.0** (2026-12-11), Angleichung der Oberfläche an die Vorlage abgeschlossen (Stufen 1–5). Dateiformat `DATEI_VERSION = 1`. Einzeldatei mit CSP läuft fehlerfrei (Firefox).

## Offene Punkte
- Zu entscheiden: K/N weiter rot/grün (Bewertungsfarbe) oder Kennfarben.
- Nutzer testet, ob der WiBe-Kalkulator unsere XML-Exporte (Projekt, Katalog) importiert.
- Rechenergebnisse mit dem Altprogramm vergleichen, besonders Risikowert (WiBe KW/R): dort Risiko je Jahr, hier je Kriterium (je Jahr optional).
- Formelformat des Originals für den XML-Export klären (Probeexport mit Formel).
