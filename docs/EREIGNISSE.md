# Ereignisse mit Zeitraum (Weihnachtsbaum, Feuerwerk …)

Manche Dinge sollen nur eine Zeit lang im Modell stehen: ein Weihnachtsbaum im Advent, ein Feuerwerk zu Silvester,
später vielleicht ein Maibaum oder das Feuerwehrfest. Dafür gibt es pro Ort **eine Datei** mit allen Ereignissen:

```
places/<ort>/events.json
```

Code muss dafür niemand ändern. Datei bearbeiten, `npm run build`, hochladen (wie bei den Neuigkeiten).
Der Entwicklungsserver (`npm run dev:…`) startet bei Änderungen an `events.json` oder `place.json` von selbst neu.
Außerhalb ihres Zeitraums tun Einträge nichts. Alte Einträge dürfen als Archiv stehen bleiben.

## Aufbau eines Eintrags

```json
{
  "id": "christbaum-2026",
  "modul": "christbaum",
  "titel": { "de": "Weihnachtsbaum am Kirchenplatz", "en": "Christmas tree at the church square" },
  "zeitraum": { "von": "2026-11-29", "bis": "2027-01-06" },
  "ort": { "lat": 48.110852, "lon": 16.39194 },
  "varianten": ["gemeinde", "feuerwehr"]
}
```

| Feld | Pflicht | Bedeutung |
|---|---|---|
| `id` | ja | eindeutiger Name: Kleinbuchstaben, Ziffern, Bindestrich |
| `modul` | ja | welcher Baustein gezeigt wird: `christbaum`, `christkind`, `feuerwerk` |
| `titel` | nein | Text für die Infokarte, als Text oder `{ "de": …, "en": … }` |
| `zeitraum.von` / `zeitraum.bis` | ja | Beginn und Ende, **beide einschließlich** |
| `ort` | beim Christbaum | Standort (`lat`, `lon`), muss im Ortsausschnitt liegen. Beim Feuerwerk die Mitte des Abschussgebiets (ohne Angabe: Ortsmitte) |
| `varianten` | nein | `gemeinde` und/oder `feuerwehr`; ohne Angabe beide |
| `optionen` | nein | je Modul, siehe unten |

### Zeiten
- Nur Datum: `"2026-12-24"`. „von“ beginnt um 0:00, „bis“ endet um 23:59 dieses Tages.
- Mit Uhrzeit: `"2026-12-31T23:30"`.
- Alle Zeiten sind **österreichische Ortszeit**. Eine Zeitzone wird nie angegeben; Sommer- und Winterzeit sind egal.
- Maßgeblich ist die Uhrzeit der **Zeitleiste** im Modell. Wer auf den 24.12. abends schiebt, sieht den Baum leuchten.

### Optionen
| Modul | Option | Bedeutung |
|---|---|---|
| `christbaum` | `hoehe` | Höhe in Metern (6–80, Standard 16; Leopoldsdorf-Test: 64) |
| `christkind` | `groesse` | Höhe der Figur in Metern (2–20, Standard 10) |
| `feuerwerk` | `finale` | Zeitpunkt des Höhepunkts, muss im Zeitraum liegen (Standard: Mitte des Zeitraums) |
| `feuerwerk` | `radius` | Abschussgebiet um `ort` in Metern (30–1500, Standard 250) |

## Koordinaten finden
Auf openstreetmap.org mit der rechten Maustaste auf die Stelle klicken, „Adresse anzeigen“ wählen. Oben links stehen
Breite und Länge (z. B. `48.110852, 16.391940`), oder die Adresszeile enthält `#map=18/48.110852/16.391940`.

## Prüfen und ausprobieren
- **Der Build prüft die Datei** und bricht bei Fehlern mit einer deutschen Meldung ab, z. B.
  `events.json, Eintrag "christbaum-2026": "bis" (2026-11-06) liegt vor "von" (2026-11-29).`
  Geprüft werden auch doppelte `id`s, unbekannte Module, Orte außerhalb des Ausschnitts und das Finale.
- `npm run events` zeigt, was gerade läuft, was kommt und was vorbei ist. Mit `DATUM=2026-12-31T23:59 npm run events`
  für einen anderen Zeitpunkt.
- Im Modell: Zeitleiste auf den Tag stellen, oder per Adresse `?d=2027-01-01&t=00:01` (Datum `d`, Uhrzeit `t`).
  Mit `&cam=x,z,abstand` lässt sich die Ansicht dazu wählen.

## Verhalten im Modell
- **Christbaum:** Tanne mit Kugeln und Lichterkette, oben ein fünfzackiger Stern, der sich langsam dreht (eine Umdrehung
  in etwa 7 s) und Lichtfunken sprüht. Die Lichter leuchten tagsüber schwach und werden in der Dämmerung hell (Sonne unter
  etwa −3° bis +2°, weich überblendet). Helle Lichtwellen laufen langsam die Kette hinunter, dazu leises Funkeln
  (unter 1 Hz). Nachts liegt ein warmer Schein am Boden.
  Klick auf den Baum: Infokarte mit Titel und Zeitraum.
- **Christkind:** eine leuchtende Engelsfigur mit Heiligenschein und schlagenden Flügeln fliegt in einem Bogen über die
  Dächer von Haus zu Haus, zieht eine Glitzerspur hinter sich her und lässt über jedem Dach ein Geschenk fallen. Das
  Geschenk bleibt 25 s auf dem Dach liegen. Das nächste Haus wählt der Zufallsgenerator unter den Wohnhäusern
  (OSM `house`, `apartments`, `residential`, `detached` …), 80–450 m entfernt, nicht eines der letzten 12. Kein `ort` nötig.
  Tempo: kurze Sprünge etwa 24 m/s; weite Strecken (z. B. „hierher schicken“ quer durch den Ort) beschleunigt es sanft,
  fliegt schnell und bremst vor dem Ziel wieder ab (`events/flugprofil.js`).
  Klick auf die Figur: Infokarte. Beim Start erscheint ein Hinweis mit Knopf **„Folgen“**: Die Kamera zoomt heran und
  fliegt mit, bis man die Karte mit der Maus bewegt.
  Solange das Christkind unterwegs ist, gibt es links neben dem Nordpfeil einen **Engel-Knopf** mit Menü:
  - **Folgen** (wie oben; die Kamera bleibt hinter und über der Figur und schwenkt bei jedem neuen Ziel mit),
  - **Geschenk zu meinem Standort:** fragt nach Klick den Standort des Geräts ab (GPS/Browser). Liegt er im Ausschnitt,
    fliegt das Christkind hin (auf das nächste Wohnhaus im Umkreis von 30 m, sonst auf den Boden), wirft ein Geschenk ab
    und fliegt danach wieder zufällig weiter. Außerhalb des Ausschnitts kommt ein Hinweis auf die Adresssuche.
    Der Standort bleibt im Browser: nicht gesendet, nicht gespeichert. Auf der Website braucht das HTTPS.
    In der Datenschutzerklärung der Website ist das beschrieben (Etappe 52).
  - **Geschenk zu meiner Adresse:** setzt den Cursor ins Suchfeld und erklärt kurz, wie es weitergeht (Adresse suchen,
    dann „Christkind hierher schicken“).
  In der Infokarte jedes Gebäudes (auch nach der Adresssuche) gibt es **„Christkind hierher schicken“**; danach schließt
  die Infokarte und die Kamera folgt.
- **Feuerwerk:** lautlos und **nur bei Dunkelheit** (Sonnenstand). Im ganzen Zeitraum abends und nachts vereinzelte
  Raketen; ab 30 Minuten vor dem Finale mehr, in den 4 Minuten ab dem Finale am dichtesten, danach 45 Minuten abklingend.
  Tagsüber steigt nichts auf – die Zeitleiste auf den Abend ziehen. Höchstens 2 Lichtblitze pro Sekunde, keine flächigen Blitze.
  Sobald das Feuerwerk im Zeitraum liegt (beim Laden oder durch Schieben der Zeitleiste), bietet das Modell einen Knopf
  „Jetzt ansehen“ an: Er springt eine Minute hinter das Finale und fliegt zum Abschussgebiet.
- **„Bewegung reduzieren“** (Betriebssystem): kein Feuerwerk, die Lichter am Baum leuchten ruhig, der Stern steht still und sprüht keine Funken, das Christkind schwebt ruhig über einem Haus.
- **Qualitätsstufe:** weniger Lichter und Funken auf „Niedrig“.

## Neues Modul anlegen (für Entwickler)
1. `src/core/events.js`: in `MODULES` eintragen (`needsOrt`).
2. `src/core/events/<modul>.js` mit `create({ ev, x, z, groundY, i18n, reducedMotion, quality })`, Rückgabe
   `{ obj, dispose(), … }`; optional `setNight`, `setTime`, `update`, `setQuality`, `elevate`, `pick`
   (Vorlage: `christbaum.js`).
3. In `src/core/events/index.js` unter `LOADERS` eintragen (eigene Datei, wird nur bei Bedarf geladen).
4. Texte in `src/locales/de.json` und `en.json` (`event.<modul>`), Test in `tests/events.test.mjs`, diese Anleitung ergänzen.
