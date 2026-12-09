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

## Berechnung

- Barwert = Σ Betrag(Jahr) × 1 / (1 + Zinssatz)^(Jahr − Bezugsjahr); Kosten negativ, Nutzen positiv.
- WiBe KW = WiBe KW/h + WiBe KW/nh.
- Risikoangepasster Kapitalwert: Kosten-Barwerte × (1 + Risiko %), Nutzen-Barwerte × (1 − Risiko %).
- WiBe Q und WiBe E: Σ Gewicht × Punkte (0–10), höchstens 1000.

## Weitergeben

Den ganzen Ordner `wibe-app` kopieren (z. B. als ZIP). Erforderlich sind:
`index.html`, `app.js`, `xlsx.js`, `styles.css`, `katalog-wibe50.js`.

`katalog-wibe50.js` wird mit `../werkzeuge/katalog_konvertieren.py` aus der Katalog-XML des
WiBe-Kalkulators erzeugt.
