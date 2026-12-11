# WiBe-App – Versionsgeschichte und Entscheidungen

> Wird **nicht** beim Sitzungsstart geladen – gezielt per grep nachlesen, wenn es um die Herkunft
> einer Funktion oder eine frühere Entscheidung geht. Neueste Version **unten** anfügen.
> Dauerhafte Regeln zusätzlich kurz in der `CLAUDE.md` festhalten.
> **Öffentlich (GitHub):** nur Technisches, keine personenbezogenen oder dienstlichen Angaben.
> Zeitstempel je Änderung stehen in `../ENTWICKLUNGSLOG.md`.

## Muster für einen Eintrag

**0.14.0 Kurztitel** (Nutzerwunsch/Befund JJJJ-MM-TT): Was gebaut wurde, mit den wichtigsten Funktions-
und Feldnamen. **Entscheidung des Nutzers:** … (Datum). **Begründung:** … **Getestet:** womit, Ergebnis.
**Offen:** …

## Versionen

**Vorarbeit** (2026-12-09): Linux-Paket des alten WiBe-Kalkulators 1.5 analysiert (tar im tar, defektes
Installationsskript) und lokal lauffähig gemacht; dient als Referenz zum Gegenprüfen. Katalog-Konverter
`katalog_konvertieren.py` (XML → `katalog-wibe50.js`). **Entscheidungen des Nutzers** (2026-12-09):
Neubau als lokale Browser-App, Einzelplatz, vorerst nur WiBe 5.0, Excel-Export genügt; Hauptproblem des
Altprogramms sind Übersichtlichkeit und Bedienung. **Begründung Neubau:** kein Quellcode und unklare Lizenz
des Altprogramms; Grundlage sind das öffentliche WiBe-Konzept und die Katalog-XML.

**0.1.0 Erster Entwurf** (2026-12-09): Schrittleiste, Projekt, Alternativen, monetäre Erfassung je Jahr
(hw/nhw), Nutzwerte Q und E, Ergebnisseite, Speichern/Öffnen (`.wibe.json`), Excel-Export ohne Bibliothek
(`xlsx.js`) mit Formeln. **Getestet:** Rechenwerte gegen Handrechnung und LibreOffice.

**0.2.0 Formeln und Fortschreiben** (2026-12-09): Formeln in Betragszellen (`=12*850`, eigener Tokenizer,
kein `eval`), Fortschreiben (↦) mit Veränderung in % je Jahr, Buchstabensperre außerhalb von Formeln.

**0.3.0 Richtwerte** (2026-12-09): benannte Beträge je Jahr als Variablen in Formeln (gilt ab seinem Jahr),
Vorschlagsliste, Umbenennen passt Formeln an, Löschsperre bei Verwendung, Excel-Blatt „Richtwerte“.

**0.4.0 Versionsnummer** (2026-12-09): `version.js`, Anzeige im Kopf, in `.wibe.json` und Excel;
Entwicklungslog mit `werkzeuge/log.py`. **0.4.1:** K/N-Kennung vor dem Kriterium, Info-Knopf am
Zeilenende, mitlaufende Seitenleiste.

**0.5.0 Richtwerte hw/nhw** (2026-12-09): je Richtwert getrennte Sätze für haushaltswirksam und nicht
haushaltswirksam wie im Altprogramm; eine Formel nutzt den Satz ihres Anteils. Ältere Dateien: Wert gilt
für beide Anteile.

**0.6.0 Vorlage Bund PSK 2025** (2026-12-09): Dialog legt Personal- und Sachkostensätze der
Bundesverwaltung an (BMF-Rundschreiben vom 8.6.2026, Ist 2025), Kalkulationszinssatz 1,3 %. Die Jahreswerte
sind nach dem Kalkulationsschema des Schreibens berechnet, nicht aus der BMF-Excel übernommen.

**0.7.0 Notizen** (2026-12-09): je Projekt, Alternative und Kriterium; Übersicht auf der Ergebnisseite,
Excel-Blatt „Notizen“. **Entscheidung des Nutzers:** Status je Kriterium (Offen … Geprüft) des Altprogramms
nicht übernehmen (nie genutzt).

**0.8.0 Alternative sperren** (2026-12-09, Nutzerwunsch): schreibgeschützt, Werte eingefroren gegen
Richtwert-Änderungen, Rechenparameter des Projekts mitgesperrt, bearbeitbare Kopie, Löschschutz.
Danach Analyse des Originals (Anwendungsfälle, DTDs für Projekt-/Katalog-/Richtwert-Export).

**0.9.0 Versionen** (2026-12-10): **Entscheidung des Nutzers:** Version = vollständiger Stand
(Alternativen, Richtwerte, Zeitraum, Zinssatz), nicht nur Alternativen. Aktive Version in
`S.projekt`/`S.richtwerte`/`S.alternativen`, übrige in `S.versionen[].daten`; Versionsvergleich in App
und Excel; ältere Dateien werden „Version 1“.

**0.10.0 Austausch mit dem WiBe-Kalkulator** (2026-12-10): Import/Export im XML-Format des Originals
(Katalog 5.0) inkl. Versionen, Sperren, Notizen, Rechenblättern, Risiko je Jahr (`e.rj`),
Punktbewertungen, Status (`alt.st`, unsichtbar mitgeführt) und Projektattributen. Neu: Rechenblatt
(Anzahl × Betrag). **Befunde aus Probeexport:** siehe „Fallen“ in der CLAUDE.md. **Getestet:** Rundreise
mit Probeexport – 940 Bewertungen und 20 Rechenblattzellen identisch; einzige Abweichung `Version@Nummer`.
**Offen:** Import unserer Datei im Original (nur durch den Nutzer prüfbar); Formelformat.

**0.11.0 hw/nhw untereinander** (2026-12-10, Nutzerwunsch): kein hw/nhw-Umschalter mehr; je Kriterium zwei
Zeilen mit eigenem Risiko, Fortschreibung, Summe und Barwert (Zellen mit `data-an`). Tabelle passt bei
1440 px ohne Querscrollen.

**0.12.0 Eigene Kriterienkataloge** (2026-12-10): Katalog gehört zum Projekt (`S.katalog`), Editor,
Katalog-XML laden/exportieren (DTD-gültig; Rundreise 4.1, 4.1+I, 5.0, Migration verlustfrei), beliebig
viele Nutzwertgruppen (Schritte `g1..gN`, `kennzahlen().nw[]`). Automatisches Speichern abschaltbar.
Impressum/Datenschutz aus `impressum.js` (vom Bereitsteller auszufüllen).

**0.13.0 Vorgaben der Ollama-Vorlage, Stufe 1** (2026-12-11): **Entscheidungen des Nutzers:**
(1) Regeln der Vorlage übernehmen **und** die Oberfläche schrittweise an den VerfahrensHub angleichen;
(2) eine Funktion, die alle Teildateien zu einer HTML-Datei zusammenfügt; (3) CLAUDE.md und
`Dokumentationen/` kommen ins öffentliche Repository, ohne Privates; (4) Lizenz MIT.
**Gebaut:** `einzeldatei.py` (bettet CSS/JS aus `index.html` ein, setzt die CSP der Vorlage, prüft mit
`node --check`, Ausgabe `dist/WiBe_<version>.html`). Farbsystem der Vorlage in `styles.css`: Tokens
`--bg … --red`, Kennfarben `--k-…`, dunkel Standard, hell über `html.light` (Knopf ◐, `themaUmschalten()`,
`localStorage` `wibe-app-thema`); WiBe-Namen (`--primaer`, `--kosten` …) nur noch Verweise; alle festen
Farben ersetzt. Kennfarben: Formel violett, Rechenblatt türkis, Notiz magenta (vorher gelb/grün),
Nutzwertbalken `NW_FARBEN` auf Kennfarben. Sperren in Strukturfarben statt Blau. `LICENSE` (MIT),
`.gitignore` um `Informationsmaterial/` und `dist/` ergänzt. **Abweichungen von der Vorlage** (mehrteilig,
Git, camelCase, `h()`, `data-aktion`) in der CLAUDE.md festgehalten. **Getestet:** Einzeldatei in Firefox
headless mit Fehler-/CSP-Fänger, Seiten Projekt, Betrieb, Qualitativ, Ergebnis in beiden Themen – keine
Fehler, keine CSP-Verstöße. **Offen:** Stufen 2–5 der Angleichung; K/N-Farben (rot/grün) entscheiden.

**0.13.1 „Über die App“ statt leerem Impressum** (2026-12-11): **Entscheidung des Nutzers:** Ein Impressum
gehört nur in eine bereitgestellte Fassung mit Angaben; im öffentlichen Repository bleibt `impressum.js`
leer. Ohne Anbieter heißen Link und Reiter „Über die App“ (Hinweise, Haftung, neu: MIT-Lizenz), mit Anbieter
„Impressum“ mit Angaben nach § 5 DDG. **Begründung:** Anbieter ist, wer die App anderen anbietet; fest
eingetragene Autorendaten stünden sonst in jeder fremden Kopie. **Getestet:** Firefox headless, Dialog mit
und ohne Anbieter.

**0.14.0 Angleichung Stufe 2: Seitenkopf und Bausteine** (2026-12-11, Nutzerauftrag „weiter mit Stufe 2“):
Neuer klebender Seitenkopf `.seitentitel` über `seitenTitel()` auf allen Seiten (Titel; auf Erfassungsseiten
die Alternativen-Auswahl, auf monetären Seiten zusätzlich die Barwert-Summenleiste – die frühere
`werkzeugleiste klebend` entfällt dort, nur der Katalog-Editor behält seine Leiste darunter). Beschreibungen
bleiben in `header.seitenkopf` und scrollen mit. Tabellenköpfe (`.erfassung`, `.ergebnis`, `.jahre`) kleben
unter dem Seitenkopf, sofern die Tabelle in die Breite passt (`layoutAnpassen()`/`layoutMessen()`,
`.scroll.passt`, `ResizeObserver`); sonst bleibt die Tabelle waagerecht scrollbar. Kopfleiste mit fester
Höhe `--kopf-h`; alle festen `top`-Werte durch Variablen ersetzt; `scroll-padding-top`, damit Fokus und
Sprünge nicht unter den Leisten landen. Mono-Schrift für Knöpfe, Reiter, Feldbeschriftungen und
Tabellenköpfe wie in der Vorlage. **Getestet:** Firefox headless, Projekt, Richtwerte, Betrieb, Qualitativ,
Ergebnis in beiden Themen; Messung nach 1400 px Scrollen auf „Betrieb“: Kopfleiste 0, Seitenkopf 56,
Tabellenkopf 112 px – klebt wie vorgesehen; beide Tabellen passen bei 1440 px. Keine Skript- oder CSP-Fehler.

**0.15.0 Angleichung Stufe 3: Seitenbereich** (2026-12-11, Nutzerauftrag): Bereich D der Vorlage als `#seite`
(rechts unter der Kopfleiste, 480 px, legt sich über den Inhalt; ab 1800 px Fensterbreite rückt der Inhalt zur
Seite; Rechenblatt breit bis 1120 px). Darin jetzt: Erläuterung eines Kriteriums auf monetären Seiten (statt
eingeschobener Tabellenzeile `tr.info`), Notiz zu einem Kriterium (statt Editor in der Zeile; die Zeile zeigt
nur noch die Vorschau), Fortschreiben (statt `fortdialog`) und Rechenblatt (statt `rbdialog`). Esc/✕ schließen,
Fokus kehrt zum Auslöser zurück; nochmaliger Klick auf denselben Auslöser schließt; Wechsel von Schritt,
Alternative oder Projekt schließt. Auf qualitativen Seiten bleibt die Erläuterung in der vorhandenen
Seitenleiste. **Begründung Overlay statt Spalte:** die monetäre Tabelle braucht bei 1440 px die volle Breite.
**Getestet:** Firefox headless, Ablauf: Fortschreiben übernehmen (Werte 1.000 → 1.100 … bei 10 %), Notiz
tippen (in `alt.n` gespeichert), Esc schließt, Vorschau in der Zeile, Erläuterung öffnen/zweiter Klick
schließt, Rechenblatt öffnen, Schrittwechsel schließt – alles bestanden; Bildschirmfotos aller vier Bereiche
in beiden Themen; keine Skript- oder CSP-Fehler.

**0.16.0 Angleichung Stufe 4: Löschen mit Rückgängig** (2026-12-11, Nutzerauftrag): `rueckgaengigAnbieten()`
nach dem Muster der Vorlage (Meldung unten mittig, 8 s, „↶ Rückgängig“, ✕). Ohne Rückfrage, mit Rückgängig:
Projektattribut, Richtwert (verwendete bleiben gesperrt), Alternative, Katalogknoten im Editor, Position im
Rechenblatt, „Rechenblatt aufheben“, „Fortschreibung aufheben“. Rückfrage bleibt für seltene, folgenreiche
Schritte (Version löschen, Entsperren, Neues Projekt, Katalog verwerfen, Bundeswerte überschreiben, Übernehmen
eines Katalogs mit Datenverlust). Lösch-Knöpfe zeigen 🗑 statt ✕, mit `title` und `aria-label`. Vorher:
`00-Archiv/` aus dem Repository genommen (`.gitignore`), war mit 0.14.0 versehentlich committet worden.
**Getestet:** Firefox headless, je Löschstelle löschen → prüfen → Rückgängig → prüfen (14 Prüfungen bestanden,
u. a. Reihenfolge bleibt erhalten, Fortschreibung samt Ausgangsjahr zurück, Rückgängig nach Verwerfen des
Editors wird abgelehnt); keine Skript- oder CSP-Fehler.

**0.17.0 Angleichung Stufe 5: Navigation und Landkarte** (2026-12-11, Nutzerauftrag): Navigation (B) über
« unten einklappbar auf 64 px (nur Schrittnummern mit Status; Name und Stand als `title`/`aria-label` je
Schritt), » klappt aus; Zustand in `localStorage` `wibe-app-nav-zu`; unter 800 px ohne Wirkung. Neuer Reiter
„Bedienung“ im Fenster „Über die App“: Landkarte der Bereiche A–E als kleines Schema mit Erklärung und
Tastenkürzel; erreichbar über ? in der Kopfleiste und den Link „Bedienung“ unten in der Navigation.
Thema-Knopf zeigt jetzt ☀ (dunkel → hell) bzw. ☾ (hell → dunkel) in der Textschrift; ◐ wurde auf Linux in
der Mono-Schrift winzig aus einer Ersatzschrift gezeichnet und war nicht erkennbar. Damit ist die
Angleichung an die Vorlage (Stufen 1–5) abgeschlossen. **Getestet:** Firefox headless – Einklappen setzt
Klasse, `aria-expanded=false`, speichert, Spaltenbreite 64 px, Tabelle passt weiter; Bedienung-Reiter in
beiden Themen; Kopfleiste mit ☀; keine Skript- oder CSP-Fehler.
