# Entwicklungslog WiBe-App

Jede Zeile ist eine abgeschlossene Änderung mit Zeitstempel (lokale Zeit, MEZ/MESZ).
Die Tabelle ist chronologisch aufsteigend und lässt sich direkt in eine Tabellenkalkulation
oder ein Skript einlesen (Trennzeichen `|`).

- **Erfasst** `live`: Zeitstempel wurde im Moment der Änderung gesetzt (über `werkzeuge/log.py`).
- **Erfasst** `rekonstruiert`: nachträglich aus Dateizeiten, Git-Commits und Bildschirmfotos abgeleitet, auf etwa 5–10 Minuten genau.
- Ein Zeitstempel markiert das **Ende** einer Änderung. Die Zeit zwischen zwei Einträgen ist nicht automatisch Arbeitszeit: Dazwischen liegen Testen, Rückmeldungen und Pausen. Für eine Aufwandsauswertung sind Pausen von mehreren Stunden (z. B. 14:35 → 18:42 am 09.12.2026) deshalb herauszurechnen.

Neuen Eintrag anlegen (Zeitstempel und Versionsnummer setzt das Skript):

```
python3 werkzeuge/log.py --bump minor --art Funktion "Kurzbeschreibung"
```

| Zeitstempel | Version | Art | Änderung | Erfasst |
|---|---|---|---|---|
| 2026-12-09 13:49 | – | Vorarbeit | Altes WiBe-Linux-Paket analysiert (tar im tar, defektes install.sh, JRE-Pfad); eigenes Installationsskript `install_wibe_linuxmint.sh` erstellt, Altprogramm lauffähig | rekonstruiert |
| 2026-12-09 14:19 | – | Vorarbeit | Katalog-Konverter `katalog_konvertieren.py` (XML → JS) erstellt, WiBe-5.0-Katalog umgewandelt | rekonstruiert |
| 2026-12-09 14:28 | 0.1.0 | Funktion | Erster Entwurf der neuen App: Schrittleiste, Projekt, Alternativen, monetäre Erfassung je Jahr (hw/nhw), Nutzwerte Q und E, Ergebnisseite, Speichern/Öffnen, Excel-Export mit Formeln; Rechenwerte gegen Handrechnung und LibreOffice geprüft | rekonstruiert |
| 2026-12-09 14:35 | 0.1.0 | Verwaltung | Git-Repository angelegt, erster Commit (`087cf5b`) | rekonstruiert |
| 2026-12-09 18:55 | 0.2.0 | Funktion | Formeln in Betragszellen (`=12*850`), periodisches Fortschreiben (↦) mit Veränderung in %, Buchstabensperre in Betragsfeldern; Alternativen-Karten verbreitert; Excel-Export mit Formeln | rekonstruiert |
| 2026-12-09 19:08 | 0.3.0 | Funktion | Richtwerte als neuer Schritt (benannte Beträge je Jahr, Vorlage, Vorschlagsliste in Formeln, Umbenennen, Löschsperre, Excel-Blatt „Richtwerte“); Fortschreiben-Dialog oben verankert; Fehler bei Fortschreiben mit Richtwerten behoben | rekonstruiert |
| 2026-12-09 19:10 | 0.3.0 | Verwaltung | Commit `b6c22e4` auf GitHub gepusht | rekonstruiert |
| 2026-12-09 19:15 | 0.4.0 | Funktion | Versionsnummer (version.js, im Kopf der App, in .wibe.json und im Excel-Export) und Entwicklungslog mit Zeitstempeln; Hilfsskript werkzeuge/log.py | live |
| 2026-12-09 19:51 | 0.4.1 | Oberfläche | Kosten/Nutzen als K (rot) und N (grün) vor dem Kriterium, Info-Knopf (i) ans Zeilenende; Seitenleiste mit Summen und Erläuterung bleibt beim Scrollen stehen und wird bei langem Text selbst scrollbar; mehr Platz am Seitenende | live |
| 2026-12-09 19:53 | 0.5.0 | Funktion | Richtwerte getrennt nach haushaltswirksam (hw) und nicht haushaltswirksam (nhw): zwei Zeilen je Richtwert, Formeln nutzen automatisch den Satz ihres Anteils, Knopf „= hw“ zum Kopieren, Excel-Blatt mit getrennten Zeilen; ältere Projektdateien werden übernommen (Werte gelten dann für beide Anteile) | live |
| 2026-12-09 19:57 | 0.5.0 | Verwaltung | Version 0.5.0 committet und auf GitHub gepusht | live |
| 2026-12-09 20:46 | 0.6.0 | Funktion | Vorlage Bund PSK 2025: Dialog legt Personaleinzelkosten je Laufbahn (Beamte, Arbeitnehmer), Sacheinzelkosten, Gemeinkostenzuschlag und Kalkulationszinssatz 1,3 % mit Quellenangabe an (BMF-Rundschreiben 8.6.2026); Quelle auch im Excel-Blatt Richtwerte | live |
| 2026-12-09 20:55 | 0.7.0 | Funktion | Notizen wie im Altprogramm: je Projekt, Alternative und Kriterium (Beträge und Bewertungen), Stiftsymbol/Vorschau in der Zeile, Übersicht mit Sprung auf der Ergebnisseite, Excel-Blatt Notizen; Altprogramm-Status (QS) und Sperren bewusst noch nicht übernommen | live |
| 2026-12-09 21:16 | 0.7.0 | Verwaltung | Version 0.7.0 (inkl. 0.6.0) committet und auf GitHub gepusht | live |
| 2026-12-09 21:22 | 0.8.0 | Funktion | Alternative sperren/entsperren: schreibgeschützte Eingaben, eingefrorene Werte (Richtwert-Änderungen wirken nicht), Rechenparameter im Projekt mitgesperrt, Hinweisleiste mit bearbeitbarer Kopie, Löschschutz, Status im Excel, Richtwert-Formeln als feste Werte | live |
| 2026-12-09 21:26 | 0.8.0 | Vorarbeit | Funktionsumfang des Originals analysiert (70 Anwendungsfälle, mitgelieferte DTDs für Projekt-/Katalog-/Richtwerttabellen-Export, Aufbau aller Kataloge); Planung: Versionen, eigene Kriterienkataloge, Export im Originalformat | live |
| 2026-12-10 08:41 | 0.9.0 | Funktion | Versionen als vollständiger Stand (Alternativen, Richtwerte, Zeitraum, Zinssatz): Auswahl im Kopf, Verwaltung auf der Projektseite, Notiz je Version, Sperren, Versionsvergleich mit Veränderungen in App und Excel; ältere Projekte werden zu Version 1. Probeexport des Originals analysiert | live |
| 2026-12-10 09:21 | 0.10.0 | Funktion | Austausch mit dem WiBe-Kalkulator: Import und Export im XML-Format des Originals (Katalog 5.0) inkl. Versionen, Sperren, Notizen, Rechenblättern, Risiko je Jahr, Punktbewertungen, Status und Projektattributen; Rundreise mit Probeexport identisch. Neu dazu: Rechenblatt (Anzahl × Betrag), Risiko je Jahr, Projektattribute, Excel-Blatt Rechenblätter | live |
| 2026-12-10 10:34 | 0.11.0 | Oberfläche | Monetäre Erfassung: hw und nhw je Kriterium untereinander in einer Tabelle, Umschalter entfällt; Risiko, Fortschreibung, Summe und Barwert je Zeile; Abschnittskopf mit Barwert hw/nhw/gesamt | live |
| 2026-12-10 12:12 | 0.12.0 | Funktion | Eigene Kriterienkataloge: Katalog gehört zum Projekt; Editor (Gruppen/Kriterien anlegen, verschieben, löschen, Gewichte, K/N, Stufentexte, Erläuterungen; Eingaben wandern beim Umnummerieren mit; Sperrschutz); Katalog-XML laden/exportieren (DTD-gültig, Rundreise 4.1/4.1+I/5.0/Migration verlustfrei); beliebig viele Nutzwertgruppen (WiBe D/Q/E/I); Projekt-XML mit fremdem Katalog fragt Katalogdatei nach. Automatisches Speichern abschaltbar (Speicheroptionen, Warnung beim Schließen). Impressum und Datenschutz (impressum.js) | live |
| 2026-12-11 11:21 | 0.12.0 | Verwaltung | Version 0.12.0 (inkl. 0.8.0–0.11.0) committet und auf GitHub gepusht | live |
| 2026-12-11 14:46 | 0.13.0 | Oberfläche | Vorgaben der Ollama-Vorlage übernommen, Stufe 1: Farb-Tokens wie VerfahrensHub (dunkel Standard, hell über ◐), keine festen Farben mehr im CSS, Kennfarben für Formel/Rechenblatt/Notiz/Nutzwertbalken; einzeldatei.py erzeugt eine eigenständige HTML-Datei mit CSP; CLAUDE.md, Dokumentationen/Versionsgeschichte.md, MIT-Lizenz | live |
| 2026-12-11 16:02 | 0.13.1 | Oberfläche | Ohne Anbieterangaben heißt der Link „Über die App“ statt „Impressum“ (Hinweise, Haftung, MIT-Lizenz); impressum.js im Repository wieder ohne persönliche Angaben | live |
| 2026-12-11 16:03 | 0.13.1 | Verwaltung | Version 0.13.1 (inkl. 0.13.0) committet (e202716) und auf GitHub gepusht | live |
| 2026-12-11 16:20 | 0.14.0 | Oberfläche | Angleichung Stufe 2: klebender Seitenkopf je Seite (Titel, Alternativen-Auswahl, Barwerte), Tabellenköpfe kleben darunter, wenn die Tabelle in die Breite passt; Knöpfe, Reiter, Feldbeschriftungen und Tabellenköpfe in Mono-Schrift wie in der Vorlage; Kopfleiste mit fester Höhe | live |
| 2026-12-11 16:25 | 0.14.0 | Verwaltung | Version 0.14.0 committet (123a771) und auf GitHub gepusht | live |
| 2026-12-11 16:29 | 0.15.0 | Oberfläche | Angleichung Stufe 3: Seitenbereich rechts für Erläuterung (monetäre Seiten), Notiz, Fortschreiben und Rechenblatt statt Dialogen bzw. eingeschobener Tabellenzeilen; Esc und ✕ schließen, Fokus kehrt zurück; schließt bei Schritt-, Alternativen- oder Projektwechsel | live |
| 2026-12-11 16:35 | 0.15.0 | Verwaltung | Version 0.15.0 committet (044fafa) und gepusht; 00-Archiv aus dem Repository genommen (.gitignore) | live |
| 2026-12-11 16:37 | 0.16.0 | Oberfläche | Angleichung Stufe 4: Löschen ohne Rückfrage mit 8 s „↶ Rückgängig“ (Attribut, Richtwert, Alternative, Katalogknoten, Rechenblatt-Position, Rechenblatt/Fortschreibung aufheben); Lösch-Knöpfe als 🗑 mit title/aria-label; Version löschen fragt weiter nach | live |
| 2026-12-11 16:41 | 0.16.0 | Verwaltung | Version 0.16.0 committet (bb01a5f) und auf GitHub gepusht | live |
| 2026-12-11 16:43 | 0.17.0 | Oberfläche | Angleichung Stufe 5: Navigation einklappbar (« / », nur Nummern mit Status und Tooltip, gemerkt je Browser); Reiter „Bedienung“ mit Landkarte der Bereiche A–E und Tastenkürzeln, erreichbar über ? im Kopf und unten in der Navigation; Thema-Knopf ☀/☾ statt ◐ (Zeichen fehlte in Mono-Schriften) | live |
