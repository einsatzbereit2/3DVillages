# Little Leopoldsdorf – 3D-Ortsmodell (2333)

Ein Ortsmodell im Stil von [Little Graz](https://littlegraz.at): eigene 3D-Engine auf Basis von three.js, gespeist aus OpenStreetMap-Daten, komplett statisch auslieferbar (kein Backend, keine Cookies, keine Tracker, keine Fremdserver).

Aus **einem** Code entstehen **zwei getrennte Auslieferungen**:

| | Gemeinde | Feuerwehr |
|---|---|---|
| Zweck | öffentlich auf der Gemeindewebseite | intern |
| Build | `npm run build:gemeinde` → `dist/gemeinde` | `npm run build:feuerwehr` → `dist/feuerwehr` |
| Daten | `data/out/gemeinde/` | `data/out/feuerwehr/` |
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
#    - BBox prüfen/anpassen in config/project.json
npm run fetch             # lädt data/raw/osm.json von der Overpass API
npm run data              # erzeugt data/out/…
npm run dev:gemeinde
```

**Wichtig:** Die BBox in `config/project.json` ist eine grobe Schätzung rund um Leopoldsdorf (2333). Bitte auf [bboxfinder.com](http://bboxfinder.com) prüfen und anpassen (`south`, `west`, `north`, `east`). Die Szene wird auf die Mitte der BBox zentriert.

## Ohne Overpass (wenn die öffentlichen Server ausgelastet sind)

Statt `npm run fetch` kannst du die Daten aus einer lokalen OSM-Datei importieren. Voraussetzung ist [osmium-tool](https://osmcode.org/osmium-tool/) (`conda install -c conda-forge osmium-tool` oder `sudo apt install osmium-tool`).

```bash
# Österreich-Extrakt (ca. 800 MB) einmalig laden, oder einen kleinen Ausschnitt von extract.bbbike.org
wget https://download.geofabrik.de/europe/austria-latest.osm.pbf

# auf die BBox zuschneiden: west,süd,ost,nord (Reihenfolge wie in bboxfinder "Box")
osmium extract -b 16.373234,48.095452,16.417780,48.128690 austria-latest.osm.pbf -o data/raw/leo.osm.pbf
osmium export data/raw/leo.osm.pbf -u type_id -o data/raw/leo.geojson

node scripts/import-geojson.mjs data/raw/leo.geojson
npm run data
```

## Projektstruktur

```
config/project.json        BBox und Name
scripts/fetch-osm.mjs      lädt OSM-Daten (Overpass)
scripts/import-geojson.mjs importiert OSM-Daten aus lokaler Datei (osmium), ohne Overpass
scripts/build-data.mjs     OSM → kompakte Szenendaten, trennt öffentlich/intern
scripts/make-demo.mjs      erfindet ein Demo-Dorf zum Testen
scripts/verify-public.mjs  Sicherheitscheck für den öffentlichen Build
src/core/                  gemeinsamer Kern (Welt, Licht, Sonne, Tilt-Shift, UI, Suche)
src/gemeinde/              öffentlicher Einstieg
src/feuerwehr/             interner Einstieg (Hydranten, Löschradius, Wache)
data/raw/                  Rohdaten (nicht eingecheckt)
data/out/                  erzeugte Daten (nicht eingecheckt)
data/internal-src/         eigene interne Quelldaten (nicht eingecheckt)
```

## Hydrantenplan der Gemeinde einspielen (nur Feuerwehr)

OSM kennt oft nicht alle Hydranten. Lege eine CSV unter `data/internal-src/hydranten.csv` ab und führe `npm run data` aus:

```csv
lat,lon,typ,durchfluss,bemerkung
48.12012,16.39245,Unterflur,800 l/min,Ecke Hauptstraße
```

Die Datei steht in `.gitignore` und landet nur im Feuerwehr-Build.

## Veröffentlichen

**Gemeinde:** den Ordner `dist/gemeinde` auf einen beliebigen Webspace legen (die Pfade sind relativ, ein Unterordner genügt) oder als `<iframe>` einbinden.

**Feuerwehr:** `dist/feuerwehr` nicht öffentlich ablegen. Empfohlen: lokal vom Rechner/USB-Stick öffnen (`npx vite preview --mode feuerwehr`) oder auf einem Server **mit echter Zugriffskontrolle** (Login, VPN oder IP-Beschränkung). Ein „versteckter“ Link reicht nicht.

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
