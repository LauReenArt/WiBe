# WiBe-App (Entwurf)

Wirtschaftlichkeitsbetrachtung nach dem Konzept WiBe 5.0 (Genereller Kriterienkatalog 5.0) –
als schlanke Browser-Anwendung, ohne Installation und ohne Internetverbindung. Eigene
Kriterienkataloge für andere Anwendungsfälle lassen sich anlegen oder aus dem WiBe-Kalkulator laden.

## Starten

`index.html` mit einem aktuellen Browser öffnen (Firefox, Chrome, Edge). Unter Linux, Windows
und macOS gleich.

## Daten

- Eingaben werden automatisch im Browser gespeichert (pro Browser und Rechner). Das lässt sich
  abschalten: Klick auf den Speicherstatus unter dem Projektnamen im Kopf. Ist es aus, bleibt nichts
  im Browser zurück (der dort abgelegte Stand wird beim Ausschalten gelöscht); dann mit **Speichern**
  als Datei sichern – beim Schließen mit ungesicherten Änderungen fragt der Browser nach.
- **Speichern** legt eine `.wibe.json`-Datei ab: Damit sichern Sie das Projekt dauerhaft und
  können es weitergeben. **Öffnen …** lädt eine solche Datei.
- **Excel-Export** erzeugt eine Arbeitsmappe mit Übersicht, monetärer Bewertung je Alternative
  und Nutzwertbewertung. Summen, Abzinsungsfaktoren und Barwerte stehen als Formeln in der Datei.

## Eingabe von Beträgen

- Je Kriterium stehen zwei Zeilen untereinander: oben **hw** (haushaltswirksam), darunter
  **nhw** (nicht haushaltswirksam), jeweils mit eigenem Risiko, eigener Fortschreibung, Summe
  und Barwert. Die Kopfzeile jedes Abschnitts zeigt den Barwert für hw, nhw und gesamt.
  Mit Enter geht es in derselben Spalte eine Zeile weiter (hw → nhw → nächstes Kriterium).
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

## Rechenblatt

Über **▦** in einer Betragszeile wird ein Betrag aus Positionen berechnet: je Jahr Anzahl × Betrag,
getrennt nach haushaltswirksam und nicht haushaltswirksam (z. B. 2 Server zu je 4.500 €). Die Summen
sind dann die Jahresbeträge; die Zellen sind türkis gestrichelt und nur über das Rechenblatt änderbar.
„Rechenblatt aufheben“ lässt die Beträge als feste Werte stehen.

## Austausch mit dem WiBe-Kalkulator

- **Öffnen …** liest auch den XML-Export des WiBe-Kalkulators (dort: Projekt exportieren):
  Versionen, Alternativen, Beträge,
  Risiken, Rechenblätter, Punktbewertungen, Notizen, Sperren und Projektattribute.
- **Für WiBe-Kalkulator (XML)** auf der Ergebnisseite schreibt eine Datei im selben Format
  (dort: Projekt importieren). Formeln, Fortschreibungen und Richtwerte kennt der Kalkulator in
  dieser Form nicht; übertragen werden die berechneten Beträge. Zeitraum und Zinssatz gelten dort
  für das ganze Projekt – maßgeblich ist die geöffnete Version.
- Das Risiko gilt im WiBe-Kalkulator je Jahr. Unterschiedliche Jahreswerte werden übernommen; die
  Risiko-Spalte zeigt dann „je Jahr“. Eine Eingabe dort setzt einen Wert für alle Jahre.
- Punktbewertungen mit 0 Punkten erscheinen nach dem Import als „nicht bewertet“, weil der
  Kalkulator beides nicht unterscheidet; am Ergebnis ändert das nichts.

**Projektattribute** (Seite „Projekt“) sind freie Zusatzangaben wie im WiBe-Kalkulator, etwa
Haushaltsinformation oder Vorhabensnummer.

## Kriterienkatalog

Der Katalog gehört zum Projekt und wird in der `.wibe.json`-Datei mitgespeichert. Auf der Seite
„Projekt“ unter **Kriterienkatalog**:

- **Katalog bearbeiten** öffnet den Editor: Hauptgruppen (monetär oder Nutzwert mit eigenem
  Kennwert wie WiBe D, Q, E, I), Untergruppen und Kriterien anlegen, umbenennen, mit ↑ ↓ verschieben
  und löschen; bei monetären Kriterien Kosten oder Nutzen, bei Nutzwert-Kriterien Gewicht und die
  Beschreibung der Punktstufen 0–10; zu allem eine Erläuterung. Die Nummern vergibt die App, vorhandene
  Eingaben wandern beim Verschieben mit. Wirksam wird alles erst mit **Änderungen übernehmen**.
  Ein geänderter Katalog braucht einen eigenen Namen. Die Gewichte einer Nutzwertgruppe sollten 100
  ergeben (dann höchstens 1000 Punkte); andernfalls weist der Editor darauf hin.
- Gibt es gesperrte Versionen oder Alternativen, lassen sich Texte und neue Kriterien ändern, aber
  keine Gewichte, kein Kosten/Nutzen-Wechsel und kein Löschen von Kriterien mit gesperrten Eingaben.
- **Katalog laden …** übernimmt eine Katalog-XML des WiBe-Kalkulators (z. B. 4.1, 4.1 inkl. WiBe I,
  Migration) oder einen mit der App exportierten Katalog. Vorhandene Eingaben werden nach der
  Kriteriennummer übernommen – bitte inhaltlich prüfen, denn die Kataloge sind unterschiedlich
  gegliedert.
- **Als XML exportieren** schreibt den Katalog im Format des WiBe-Kalkulators (gültig nach dessen
  DTD); so lässt er sich weitergeben, in anderen Projekten laden und im Kalkulator importieren.
- **Neu** fragt bei einem eigenen Katalog, ob das neue Projekt ihn weiterverwenden soll.
- Beim Öffnen eines Kalkulator-Projekts mit einem hier unbekannten Katalog fragt die App nach der
  Katalogdatei.

## Notizen

Notizen halten Gedanken, Annahmen und die Herleitung von Zahlen fest. Es gibt sie für das
Projekt (Schritt 1), für jede Alternative (Schritt 3) und für jedes Kriterium je Alternative:
bei den Beträgen über das Stiftsymbol ✎ in der Zeile, bei den Bewertungen über „+ Notiz /
Begründung“. Vorhandene Notizen stehen als farbig markierte Zeile (✎) unter dem Kriterium. Gespeichert wird
bei jeder Eingabe; bearbeitet wird im Seitenbereich rechts, `Esc`, ✕ oder „Fertig“ schließen ihn. Die Ergebnisseite listet alle Notizen
mit Sprung zur Stelle, der Excel-Export hat dafür das Blatt „Notizen“.

## Versionen (Fortschreiben)

Eine Version ist ein vollständiger Stand der Betrachtung: Alternativen mit allen Eingaben und
Notizen, Richtwerte, Zeitraum, Bezugsjahr, Zinssatz und Abzinsung. Name, Behörde, Bearbeitung und
Projektnotiz gelten für alle Versionen. Verwaltet werden sie auf der Seite „Projekt“, gewechselt
wird oben im Kopf.

- **Neue Version daraus** legt eine Kopie an und sperrt auf Wunsch den Ausgangsstand.
- Eine **gesperrte Version** ist komplett schreibgeschützt.
- Ab zwei Versionen zeigt die Ergebnisseite einen **Versionsvergleich** mit der Veränderung der
  Kennwerte; der Excel-Export enthält die geöffnete Version und das Blatt „Versionsvergleich“.

Ältere Projektdateien werden beim Öffnen zu „Version 1“.

## Alternative sperren

Auf der Seite „Alternativen“ sperrt **🔒 Sperren** eine Alternative, zum Beispiel nach der Abgabe.
Gesperrt sind dann alle Eingaben dieser Alternative (Beträge, Risiko, Fortschreibung, Bewertungen,
Notizen, Name, Beschreibung); sie lässt sich nicht löschen. Ihre Werte sind eingefroren: Änderungen
an Richtwerten rechnen sie nicht neu. Damit sich ihre Ergebnisse nicht verschieben, sind außerdem
Zeitraum, Bezugsjahr, Zinssatz und Abzinsung im Projekt gesperrt, solange mindestens eine
Alternative gesperrt ist. **Als bearbeitbare Kopie** legt eine ungesperrte Arbeitskopie an;
**Entsperren** macht die Alternative wieder bearbeitbar und rechnet ihre Formeln mit den aktuellen
Richtwerten neu. Der Excel-Export nennt den Status in der Übersicht und gibt Richtwert-Formeln
gesperrter Alternativen als feste Werte aus.

## Berechnung

- Barwert = Σ Betrag(Jahr) × 1 / (1 + Zinssatz)^(Jahr − Bezugsjahr); Kosten negativ, Nutzen positiv.
- WiBe KW = WiBe KW/h + WiBe KW/nh.
- Risikoangepasster Kapitalwert: Kosten-Barwerte × (1 + Risiko %), Nutzen-Barwerte × (1 − Risiko %).
- Nutzwerte (WiBe Q, WiBe E bzw. je Nutzwertgruppe des Katalogs): Σ Gewicht × Punkte (0–10),
  höchstens 10 × Summe der Gewichte (bei 100 also 1000).

## Bedienung

Der Knopf **?** im Kopf (oder „Bedienung“ unten in der Navigation) zeigt eine Übersicht der Bereiche der
Oberfläche und die Tastenkürzel. Die Navigation links lässt sich mit **«** auf die Schrittnummern
einklappen und mit **»** wieder ausklappen; Name und Stand eines Schritts zeigt dann der Tooltip.

## Löschen und Rückgängig

Alternativen, Richtwerte, Projektattribute, Positionen im Rechenblatt und Kriterien im Katalog-Editor
werden mit 🗑 ohne Rückfrage gelöscht. Danach erscheint unten 8 Sekunden lang **↶ Rückgängig**, das den
alten Stand an derselben Stelle wiederherstellt. Dasselbe gilt für „Rechenblatt aufheben“ und
„Fortschreibung aufheben“. Nur das Löschen einer ganzen Version fragt vorher nach.

## Hell und dunkel

Standard ist das dunkle Thema. Der Knopf **☀** im Kopf schaltet auf hell um (dann zeigt er ☾ für zurück); die Wahl merkt sich
der Browser.

## Weitergeben

Am einfachsten als **Einzeldatei**: Im Projektordner `python3 einzeldatei.py` ausführen. Das Skript
fügt alle Teildateien zu `dist/WiBe_<version>.html` zusammen – eine einzige Datei, die per
Doppelklick läuft und sich per E-Mail oder Netzlaufwerk weitergeben lässt. Sie enthält eine
Content Security Policy, die jedes Nachladen und jede Verbindung nach außen unterbindet.

Alternativ den ganzen Ordner `wibe-app` kopieren (z. B. als ZIP). Erforderlich sind:
`index.html`, `app.js`, `xlsx.js`, `styles.css`, `katalog-wibe50.js`, `version.js`, `impressum.js`.

## Über die App, Impressum und Datenschutz

Links unten in der Seitenleiste. Für die eigene, lokale Nutzung ist kein Impressum nötig; der Link
heißt dann **Über die App** (Hinweise, Haftung, Lizenz). Wer die App anderen bereitstellt (Internet,
Intranet), trägt die Anbieterangaben in seine Kopie von `impressum.js` ein – dann heißt der Link
**Impressum** und zeigt sie an; leere Felder werden nicht angezeigt. Der Datenschutzhinweis
beschreibt, dass alle Daten im Browser bleiben, und zeigt, ob automatisches Speichern an ist.

`katalog-wibe50.js` wird mit `../werkzeuge/katalog_konvertieren.py` aus der Katalog-XML des
WiBe-Kalkulators erzeugt.

## Version und Entwicklungslog

Die Versionsnummer steht in `version.js`, wird im Kopf der App angezeigt und landet in
`.wibe.json` und im Excel-Export. Änderungen mit Zeitstempel stehen in `../ENTWICKLUNGSLOG.md`;
neue Einträge legt `../werkzeuge/log.py` an (Aufruf siehe dort).

## Lizenz

MIT – siehe `../LICENSE`. Die App enthält keine fremden Bibliotheken. Der Generelle Kriterienkatalog
5.0 stammt aus dem WiBe-Konzept des Bundes (Expertenteam i. A. des IT-Rates).
