# Little Leopoldsdorf – 3D-Ortsmodell (2333)

Ein Ortsmodell im Stil von [Little Graz](https://littlegraz.at): eigene 3D-Engine auf Basis von three.js, gespeist aus OpenStreetMap-Daten, komplett statisch auslieferbar (kein Backend, keine Cookies, keine Tracker, keine Fremdserver).

Aus **einem** Code entstehen **zwei getrennte Auslieferungen**:

| | Gemeinde | Feuerwehr |
|---|---|---|
| Zweck | öffentlich auf der Gemeindewebseite | intern |
| Build | `npm run build:gemeinde` → `dist/<ort>/gemeinde` | `npm run build:feuerwehr` → `dist/<ort>/feuerwehr` |
| Daten | `data/<ort>/out/gemeinde/` | `data/<ort>/out/feuerwehr/` |
| Inhalt | Ort, Suche, Tag/Nacht | zusätzlich Hydranten, Löschradius, Feuerwehrhaus |

Die interne Variante hat eigene Daten, einen eigenen Einstiegspunkt (`src/feuerwehr/`) und einen eigenen `publicDir`.
Der öffentliche Build prüft sich nach dem Bauen selbst (`scripts/verify-public.mjs`) und bricht ab, falls Feuerwehr-Daten darin landen.

## Schnellstart

Voraussetzung: Node.js ≥ 18.

```bash
npm install

# 1) Ohne Internet ausprobieren (erfundenes Demo-Dorf)
npm run demo
npm run dev:gemeinde      # http://localhost:5173
npm run dev:feuerwehr     # http://localhost:5174

# 2) Mit echten Daten für Leopoldsdorf
#    - BBox prüfen/anpassen in places/leopoldsdorf/place.json
npm run fetch             # lädt data/leopoldsdorf/raw/osm.json von der Overpass API
npm run data              # erzeugt data/leopoldsdorf/out/…
npm run dev:gemeinde
```

**Wichtig:** Die BBox in `places/leopoldsdorf/place.json` ist die mit bboxfinder festgelegte Fläche rund um Leopoldsdorf (2333). Zum Anpassen auf [bboxfinder.com](http://bboxfinder.com) prüfen und anpassen (`south`, `west`, `north`, `east`). Die Szene wird auf die Mitte der BBox zentriert.

## Ohne Overpass (wenn die öffentlichen Server ausgelastet sind)

Statt `npm run fetch` kannst du die Daten aus einer lokalen OSM-Datei importieren. Voraussetzung ist [osmium-tool](https://osmcode.org/osmium-tool/) (`conda install -c conda-forge osmium-tool` oder `sudo apt install osmium-tool`).

```bash
# Österreich-Extrakt (ca. 800 MB) einmalig laden, oder einen kleinen Ausschnitt von extract.bbbike.org
wget https://download.geofabrik.de/europe/austria-latest.osm.pbf

# auf die BBox zuschneiden: west,süd,ost,nord (Reihenfolge wie in bboxfinder "Box")
osmium extract -b 16.373234,48.095452,16.417780,48.128690 austria-latest.osm.pbf -o data/leopoldsdorf/raw/leo.osm.pbf
osmium export data/leopoldsdorf/raw/leo.osm.pbf -u type_id -o data/leopoldsdorf/raw/leo.geojson

node scripts/import-geojson.mjs data/leopoldsdorf/raw/leo.geojson
npm run data
```

## Projektstruktur

```
places/<ort>/place.json    Ort: Name, BBox, Titel, Standard-Stil je Variante
scripts/fetch-osm.mjs      lädt OSM-Daten (Overpass)
scripts/import-geojson.mjs importiert OSM-Daten aus lokaler Datei (osmium), ohne Overpass
scripts/build-data.mjs     OSM → kompakte Szenendaten, trennt öffentlich/intern
scripts/make-demo.mjs      erfindet ein Demo-Dorf zum Testen
scripts/verify-public.mjs  Sicherheitscheck für den öffentlichen Build
src/core/                  gemeinsamer Kern (Welt, Licht, Sonne, Tilt-Shift, UI, Suche)
src/gemeinde/              öffentlicher Einstieg
src/feuerwehr/             interner Einstieg (Hydranten, Löschradius, Wache)
data/<ort>/raw/            Rohdaten (nicht eingecheckt)
data/<ort>/out/            erzeugte Daten (nicht eingecheckt)
data/<ort>/internal-src/   eigene interne Quelldaten (nicht eingecheckt)
```

## Hydrantenplan der Gemeinde einspielen (nur Feuerwehr)

OSM kennt oft nicht alle Hydranten. Lege eine CSV unter `data/leopoldsdorf/internal-src/hydranten.csv` ab und führe `npm run data` aus:

```csv
lat,lon,typ,durchfluss,bemerkung
48.12012,16.39245,Unterflur,800 l/min,Ecke Hauptstraße
```

Die Datei steht in `.gitignore` und landet nur im Feuerwehr-Build.

## Veröffentlichen

**Gemeinde:** den Ordner `dist/leopoldsdorf/gemeinde` auf einen beliebigen Webspace legen (die Pfade sind relativ, ein Unterordner genügt) oder als `<iframe>` einbinden.

**Feuerwehr:** `dist/leopoldsdorf/feuerwehr` nicht öffentlich ablegen. Empfohlen: lokal vom Rechner/USB-Stick öffnen (`npx vite preview --mode feuerwehr`) oder auf einem Server **mit echter Zugriffskontrolle** (Login, VPN oder IP-Beschränkung). Ein „versteckter“ Link reicht nicht.

## Neuigkeiten und Changelog

Was sich geändert hat, steht technisch in `CHANGELOG.md`. Für Besucher gibt es die Seite **Neuigkeiten** (Link in der Fußzeile), gebaut aus `news/*.md`. Einen neuen Artikel schreiben: siehe `news/README.md`.

## Datenlage & Grenzen (bitte ehrlich kommunizieren)

- Gebäudeumrisse, Straßen, Gleise, Gewässer, Bäume: OpenStreetMap, je nach Mapping-Stand vollständig oder lückenhaft.
- **Gebäudehöhen sind meist geschätzt** (Typ, Geschosszahl). Die Infokarte kennzeichnet das.
- Dächer sind flach/vereinfacht. Das Gelände ist flach (im Wiener Becken eine gute Näherung).
- Das Modell ist eine künstlerische Darstellung, **kein amtlicher Plan** und nicht für Einsatzentscheidungen gedacht.
- Fehler lassen sich in OpenStreetMap verbessern (Link in der Infokarte); beim nächsten `npm run fetch` sind sie drin.

## Lizenzen

Kartendaten © OpenStreetMap-Mitwirkende, ODbL 1.0 (Namensnennung steht im Dialog „Quellen & Hinweise“). Der Code kann frei verwendet werden. three.js (MIT) und Vite (MIT) werden über npm eingebunden. Es werden keine Schriften oder Skripte von Dritten nachgeladen.

## Nächste Ausbaustufen

1. Fenster-Leuchten und Straßenlaternen in der Nacht
2. Satteldächer aus OSM-Tags (`roof:shape`) und Kirchturmspitzen
3. Handmodellierte Wahrzeichen (Kirche, Feuerwehrhaus, Gemeindeamt)
4. Augenhöhen-Modus (WASD)
5. Höhen aus Laserscan-Daten (Land NÖ / BEV) statt Schätzung
6. Züge und Autos entlang der Gleise und Straßen


## Orte, Stile und Qualität (ab Version 0.2)

**Mehrere Orte.** Alles Ortsspezifische liegt in `places/<ort>/place.json` (Name, PLZ, BBox, Titel und Standard-Stil je Variante).
Daten liegen unter `data/<ort>/…`. Gewählt wird der Ort mit `--place=<ort>` bzw. der Umgebungsvariable `PLACE` (Standard: `leopoldsdorf`):

```bash
npm run data -- --place=anderer-ort
PLACE=anderer-ort npm run dev:gemeinde
PLACE=anderer-ort npm run build
```

Neuer Ort: Ordner `places/<ort>/` mit einer `place.json` anlegen (Vorlage: `places/leopoldsdorf/place.json`), dann `fetch` oder `import`, `data`, `build`.

**Einmaliger Umzug** bei Daten aus Version 0.1 (die Skripte weisen selbst darauf hin):

```bash
mkdir -p data/leopoldsdorf
mv data/raw data/leopoldsdorf/raw
mv data/internal-src data/leopoldsdorf/internal-src   # falls vorhanden
rm -rf data/out
npm run data
```

**Stile (Themes).** `Spielzeug`, `Realistisch` (beide Varianten) und `Einsatz (kontrastreich)` (nur Feuerwehr-Variante). Auswahl links unter „Darstellung“ oder per URL: `?theme=realistisch`.
Die Standard-Auswahl steht je Variante in `place.json` (`"theme"`). Neue Stile: ein weiterer Export in `src/core/themes.js` und Eintrag in `main.js` der Variante.

**Qualität.** `Auto`, `Niedrig`, `Mittel`, `Hoch` (Auflösung, Schatten, Kantenglättung/Unschärfe, Baumanzahl). Auto startet auf Handys mit „Mittel“, sonst mit „Hoch“ und schaltet nur herunter, wenn die Bildrate dauerhaft unter 30 fällt. Per URL: `?q=niedrig`.
Es wird nichts im Browser gespeichert (keine Cookies, kein LocalStorage); Stil und Qualität stehen nur in der URL.


## Gebäudehöhen aus Laserscan (optional, BEV-Höhenraster)

OSM kennt Höhen nur selten, sie sind sonst geschätzt. Das BEV bietet österreichweit 1-m-Höhenraster (CC BY 4.0): **DTM** (Gelände) und **DSM** (Oberfläche mit Gebäuden). Aus DSM − DTM innerhalb des Grundrisses berechnet `npm run data` die Höhe (75-%-Wert zwischen Traufe und First). Gebäude mit eigener `height=`-Angabe in OSM bleiben unverändert.

1. GDAL installieren: `sudo apt install gdal-bin`, dann `npm install` (lädt den GeoTIFF-Leser).
2. In `places/<ort>/place.json` unter `"heights"` die Kachel-Downloads eintragen (`dtm` und `dsm`, je Kachel eine URL; Kacheln des BEV im 50-km-Raster EPSG:3035, bei Leopoldsdorf `…mN2750000E4750000` und `…mN2800000E4750000`; Stichtag von DTM und DSM möglichst gleich).
3. `npm run heights` holt nur den Ausschnitt der BBox (wenige MB, die ganze Kachel wird nicht geladen) nach `data/<ort>/raw/dtm.tif` und `dsm.tif`.
4. `npm run data` rechnet die Höhen ein und meldet, wie viele Gebäude gemessen wurden und wo es große Abweichungen zur Schätzung gibt (zum Prüfen gegen OSM). In der Infokarte steht dann „(Laserscan)“, im Quellen-Dialog die BEV-Angabe.

Fehlen `dtm.tif`/`dsm.tif`, läuft alles wie bisher mit geschätzten Höhen.


## Dachformen, Bäume und Objekte (ab Version 0.3)

**Dachformen.** Mit den Laserscan-Rastern erkennt `npm run data` für jedes Gebäude, ob es ein Flach-, Sattel-, Walm- oder Pultdach hat (Regression von DSM − DTM gegen vier Modelle, Wahl nach Fehler und Plausibilität). Die Dachform wird nur übernommen, wenn sie die Messwerte klar besser erklärt als ein Flachdach. Unregelmäßige Grundrisse (L-Form) und sehr kleine oder sehr große Gebäude bleiben flach. Die Ausgabe nennt die Anzahl je Form. Die Infokarte zeigt Höhe (First), Traufe, Dachform und Seehöhe.

**Bäume.** Mit Laserscan werden Baumkronen als lokale Maxima der Höhe über Grund erkannt (ab 3 m, mit Mindestabstand 3,5 m, höchstens 40 000). Sie ersetzen die zufällig gestreuten Bäume und bekommen ihre echte Höhe. Kartierte Einzelbäume (OSM) bleiben bestehen, ihre Höhe kommt ebenfalls aus dem Scan. Bäume in Gebäuden, Wasser und auf Brücken (Brückendecks erscheinen sonst als „Bäume“) werden ausgelassen. Ohne Laserscan gilt weiter die Zufallsverteilung.

**Gelände.** `npm run data` meldet die Geländehöhen (Minimum, Maximum, 90-%-Spanne). Gezeigt wird das Gelände weiter eben; die Seehöhe steht in der Infokarte der Gebäude. Ob ein Relief lohnt, hängt von der Spanne ab.

**Neue Flächen und Punkte aus OSM.** Friedhof (eigene Farbe), Spielplatz, Bus- und Bahnhaltestellen, Defibrillatoren, Altstoffsammelstellen, Trinkwasser, WC, Ladestationen (als Ebenen „Haltestellen“ und „Service & Notfall“), Straßenlaternen (leuchten nachts, Ebene „Laternen“) und benannte Orte (Geschäfte, Gasthäuser, Apotheke … nur über die Suche). Alles steht in der öffentlichen `scene.json`; die Feuerwehr-Daten (Hydranten) bleiben getrennt.

**Inventur.** `npm run inventory` listet, welche OSM-Objekte es im Ort gibt, welche das Modell schon zeigt und welche noch ungenutzt sind (`data/<ort>/inventory.txt`). Damit lässt sich entscheiden, was als Nächstes dazukommt.
