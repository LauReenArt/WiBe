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
