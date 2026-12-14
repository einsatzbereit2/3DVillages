# Neuigkeiten schreiben

Aus den Dateien in diesem Ordner entsteht beim Bauen die Seite **Neuigkeiten** (`neues.de.html`, `neues.en.html`).
Sie ist im Modell unten in der Fußzeile verlinkt. Gedacht ist sie für Besucherinnen und Besucher: Sie erklärt in einfachen
Worten, was am Modell besser geworden ist. Technische Einzelheiten stehen weiter in `CHANGELOG.md` und `docs/ENTSCHEIDUNGEN.md`.

## Neuer Artikel

1. Datei anlegen: `news/JJJJ-MM-TT-kurzname.de.md` (Kleinbuchstaben, Ziffern, Bindestriche).
2. Optional die englische Fassung: gleicher Name mit `.en.md`. Fehlt sie, zeigt die englische Seite den deutschen Text mit Hinweis.
3. `npm run build` – die Seite wird mitgebaut. Fehler im Kopf brechen den Build mit einer Meldung ab.

```markdown
---
titel: Sonne und Mond am Himmel
datum: 2026-12-12
etappen: 24
varianten: gemeinde, feuerwehr
orte: leopoldsdorf
symbol: himmel
---
Erster Absatz: worum es geht, in ein, zwei Sätzen.

Danach Absätze, Listen und Zwischentitel:

### Was ist neu?
- **Fett** für das Wichtigste
- Links nach außen: [OpenStreetMap](https://www.openstreetmap.org)
- Links ins Modell: [Ausprobieren](./?theme=foto)
```

| Feld | Pflicht | Bedeutung |
|---|---|---|
| `titel` | ja | Überschrift |
| `datum` | ja | `JJJJ-MM-TT`, muss zum Dateinamen passen |
| `etappen` | nein | Etappen aus dem Changelog, z. B. `19, 20` (bestimmt am selben Tag die Reihenfolge) |
| `varianten` | nein | `gemeinde`, `feuerwehr` oder beide (Standard: beide) |
| `orte` | nein | nur für diese Orte (Standard: alle) |
| `symbol` | nein | Symbol neben dem Titel (Standard: `neu`), siehe unten |

## Symbole

`neu` (Stern), `ort` (Landschaft), `spiel` (Spielplatz), `bedienung` (Regler), `notfall` (Schild mit Kreuz), `flaechen` (Blatt), `foto` (Kamera), `handy`, `himmel` (Sonne und Mond), `bruecke`, `stil` (Farbpalette), `fest` (Weihnachtsbaum, für Ereignisse), `einsatz` (Flamme, nur Feuerwehr).
Neues Symbol: in `scripts/lib/news.mjs` unter `NEWS_ICONS` ergänzen (selbst gezeichnet, 24er-Raster, nur Linien). Ein unbekanntes Symbol bricht den Build ab.

## Regeln

- **Interne Inhalte nur mit `varianten: feuerwehr`.** Die Prüfung `verify-public` läuft nach dem Bau der Neuigkeiten und bricht ab, wenn etwa
  Hydranten in der öffentlichen Seite stehen. Sind Fassungen in mehreren Sprachen da, muss jede die Variante freigeben.
- Für Besucher schreiben: was man sieht und wie man es ausprobiert, nicht wie es programmiert ist.
- Ehrlich bleiben: Geschätztes und Berechnetes als solches benennen (z. B. Gebäudehöhen, Sonne und Mond).
- Kein HTML im Text. Erlaubt sind nur Absätze, Listen (`- `), Zwischentitel (`### `), `**fett**` und Links (http(s) oder relativ wie `./?theme=foto`).
