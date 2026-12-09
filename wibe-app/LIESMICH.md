# WiBe-App (Entwurf)

Wirtschaftlichkeitsbetrachtung nach dem Konzept WiBe 5.0 (Genereller Kriterienkatalog 5.0) –
als schlanke Browser-Anwendung, ohne Installation und ohne Internetverbindung.

## Starten

`index.html` mit einem aktuellen Browser öffnen (Firefox, Chrome, Edge). Unter Linux, Windows
und macOS gleich.

## Daten

- Eingaben werden automatisch im Browser gespeichert (pro Browser und Rechner).
- **Speichern** legt eine `.wibe.json`-Datei ab: Damit sichern Sie das Projekt dauerhaft und
  können es weitergeben. **Öffnen …** lädt eine solche Datei.
- **Excel-Export** erzeugt eine Arbeitsmappe mit Übersicht, monetärer Bewertung je Alternative
  und Nutzwertbewertung. Summen, Abzinsungsfaktoren und Barwerte stehen als Formeln in der Datei.

## Eingabe von Beträgen

- **Formeln** beginnen mit `=`, z. B. `=12*850` oder `=40000*(1+3%)`. Erlaubt sind Zahlen,
  `+ - * / ^`, Klammern und `%`. Die Zelle zeigt das Ergebnis, beim Anklicken die Formel.
- **Fortschreiben (↦)**: Ein Betrag wird ab einem Ausgangsjahr in die Folgejahre übernommen,
  optional mit jährlicher Veränderung in %. Die fortgeschriebenen Zellen ziehen automatisch mit,
  wenn der Betrag im Ausgangsjahr geändert wird.
- **Richtwerte** (Schritt 2) sind benannte Beträge, z. B. Personalkostensätze des BMF, mit
  getrennten Werten je Jahr für haushaltswirksam (hw) und nicht haushaltswirksam (nhw). Ein Wert gilt ab seinem
  Jahr, bis ein späteres Jahr einen neuen hat. In einer Formel gilt der Satz des Anteils, in dessen Zelle sie steht.
  In Formeln: `=PK_gD*0,5`. Beim Tippen erscheinen Vorschläge (alle: Strg+Leertaste).
  Ändert sich ein Richtwert, rechnen alle Formeln neu; beim Umbenennen werden die Formeln
  angepasst; ein verwendeter Richtwert lässt sich nicht löschen.
  Wird eine Formel mit Richtwerten fortgeschrieben, gilt in jedem Jahr der Richtwert dieses Jahres.
  Die **Vorlage Bund PSK 2025** legt die Personal- und Sachkostensätze der Bundesverwaltung an
  (BMF-Rundschreiben vom 8.6.2026, Ist 2025): Personaleinzelkosten je Laufbahn (`PK_eD`, `PK_mD`,
  `PK_gD`, `PK_hD`, `PK_E2_4` …), Sacheinzelkosten `SK_AP`, Gemeinkostenzuschlag `GK` in % und
  auf Wunsch den Kalkulationszinssatz 1,3 %. Jahreswert einer Stelle: `=(PK_gD+SK_AP)*(1+GK%)`.
  Es sind Bundesdurchschnitte; die Werte sind nach dem Schema des Schreibens berechnet und
  sollten mit der BMF-Excel-Tabelle abgeglichen werden. Landes- und Kommunalverwaltungen
  nutzen sie nur als Orientierung.
- Buchstaben werden in Betragsfeldern nur innerhalb von Formeln (nach `=`) angenommen.
- Im Excel-Export stehen Formeln und Fortschreibungen als Excel-Formeln; Richtwerte stehen
  auf einem eigenen Blatt, auf das die Formeln jahresgenau verweisen.

## Notizen

Notizen halten Gedanken, Annahmen und die Herleitung von Zahlen fest. Es gibt sie für das
Projekt (Schritt 1), für jede Alternative (Schritt 3) und für jedes Kriterium je Alternative:
bei den Beträgen über das Stiftsymbol ✎ in der Zeile, bei den Bewertungen über „+ Notiz /
Begründung“. Vorhandene Notizen stehen als gelbe Zeile unter dem Kriterium. Gespeichert wird
automatisch, mit `Esc` oder „Fertig“ schließt der Editor. Die Ergebnisseite listet alle Notizen
mit Sprung zur Stelle, der Excel-Export hat dafür das Blatt „Notizen“.

## Berechnung

- Barwert = Σ Betrag(Jahr) × 1 / (1 + Zinssatz)^(Jahr − Bezugsjahr); Kosten negativ, Nutzen positiv.
- WiBe KW = WiBe KW/h + WiBe KW/nh.
- Risikoangepasster Kapitalwert: Kosten-Barwerte × (1 + Risiko %), Nutzen-Barwerte × (1 − Risiko %).
- WiBe Q und WiBe E: Σ Gewicht × Punkte (0–10), höchstens 1000.

## Weitergeben

Den ganzen Ordner `wibe-app` kopieren (z. B. als ZIP). Erforderlich sind:
`index.html`, `app.js`, `xlsx.js`, `styles.css`, `katalog-wibe50.js`, `version.js`.

`katalog-wibe50.js` wird mit `../werkzeuge/katalog_konvertieren.py` aus der Katalog-XML des
WiBe-Kalkulators erzeugt.

## Version und Entwicklungslog

Die Versionsnummer steht in `version.js`, wird im Kopf der App angezeigt und landet in
`.wibe.json` und im Excel-Export. Änderungen mit Zeitstempel stehen in `../ENTWICKLUNGSLOG.md`;
neue Einträge legt `../werkzeuge/log.py` an (Aufruf siehe dort).
