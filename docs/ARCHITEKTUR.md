# Architektur

Ziel: ein Ortsmodell (3D, im Browser), das für beliebige Orte gebaut werden kann, in zwei strikt getrennten
Ausgaben: **Gemeinde** (öffentlich) und **Feuerwehr** (intern). Dieses Dokument erklärt, wie das System
aufgebaut ist, wo man was ändert und welche Regeln unbedingt gelten.

## 1. Überblick

```
places/<ort>/place.json         Konfiguration eines Ortes (BBox, Titel, Höhen-URLs)
data/<ort>/raw/                 Rohdaten (OSM, DTM/DSM)           – nicht im Repo
data/<ort>/internal-src/        interne Quellen (hydranten.csv)   – nicht im Repo
        │  npm run data   (scripts/build-data.mjs)
        ▼
data/<ort>/out/gemeinde/data/scene.json            öffentliche Szene
data/<ort>/out/feuerwehr/data/{scene,feuerwehr}.json
        │  npm run build:gemeinde | build:feuerwehr   (Vite)
        ▼
dist/<ort>/gemeinde     → darf ins Internet
dist/<ort>/feuerwehr    → NUR hinter Zugriffsschutz / lokal
```

`scene.json` ist der **Vertrag** zwischen Datenaufbereitung (Node) und Viewer (Browser). Seine Form wird mit
`scripts/lib/scene-schema.mjs` geprüft (beim Bauen und in den Tests).

## 2. Verzeichnisse

| Pfad | Inhalt |
|---|---|
| `scripts/` | Datenaufbereitung (Node): OSM holen/importieren, Höhenmodell, `build-data.mjs`, `inventory.mjs`, `verify-public.mjs` |
| `scripts/lib/` | Reine Hilfsfunktionen: Projektion (`geo`), LAEA (`laea`), Raster (`raster`), Dacherkennung (`roofs`), Baumerkennung (`trees`), Straßenprofile (`road-profile`), kleine Dinge aus OSM (`details`), Schema (`scene-schema`) |
| `src/core/` | Viewer-Kern, gemeinsam für beide Varianten |
| `src/gemeinde/`, `src/feuerwehr/` | Dünne Einstiegspunkte: Themes und Zusatzfunktionen der jeweiligen Variante |
| `tests/` | Unit-Tests (`npm test`, ohne Zusatzpakete) |
| `docs/` | Dokumentation und Entscheidungen |

### Viewer-Module (`src/core/`)

| Modul | Aufgabe |
|---|---|
| `app.js` | Renderer, Kamera, Licht/Sonne, Zeit, Qualität, Suche, Auswahl, Ebenenschalter – verdrahtet alle Module |
| `world.js` | Baut aus `scene.json` die Geometrie (Flächen, Straßen, Gebäude, Bäume) und färbt sie über ein Theme |
| `terrain.js` | Geländenetz aus `terrainGrid`, Höhenabfrage `heightAt`, „Backen“ der flachen Ebenen in eine Textur |
| `details.js` | Zäune, Mauern, Hecken, Bänke, Mistkübel, Poller, Schutzwege, Leitlinien als Geometrie (Etappe 56, ohne three.js) |
| `snow.js`, `snowfall.js` | Schneedecke (Farbe je Klasse und Neigung, in `world.setSnow`) und Schneefall (Shader-Punkte um die Kamera) |
| `postcard.js` | „Postkarte speichern“: aktueller Blick mit Titel und Quellenangabe als JPEG |
| `profile.js` | Straßen-Höhenprofile (Etappe 55): Profil lesen (`profileAt`), ebene Fahrbahn mit Schürzen (`profileRibbon`), Gelände unter Straßen absenken (`carveRoads`). Ohne three.js, auch vom Datenaufbau benutzt |
| `roofs.js` | Dachgeometrie (Sattel/Walm/Pult) aus Grundriss + Parametern |
| `sport.js` | Spielgeräte, Linien und Tore auf Sportfeldern |
| `pois.js` | Haltestellen/Service-Marker, Laternen, Suche über Orte |
| `themes.js` | Paletten, Himmel, Nebel, Licht je Stil |
| `quality.js` | Qualitätsstufen und Bildraten-Überwachung |
| `events.js`, `events/` | Ereignisse mit Zeitraum (`places/<ort>/events.json`): Prüfung und Zeitlogik ohne three.js; `events/index.js` schaltet Bausteine (`christbaum.js` + `stern.js`, `christkind.js` + Figur/Spur/`geschenke.js`/`flugprofil.js`, `feuerwerk.js`) nach der Zeitleiste und lädt sie erst bei Bedarf. Siehe `docs/EREIGNISSE.md` |
| `ui.js`, `style.css` | Oberfläche |

## 3. Wichtige Konzepte

**Koordinaten:** x = Ost, z = Süd, y = oben, Meter, Ursprung in der Mitte der BBox (äquirektangulär).

**Themes statt fester Farben:** Jeder Vertex trägt eine Klasse (`cls`) und eine Variation (`var`). `world.setTheme()`
färbt in Millisekunden um. Neue Klasse = ID in `world.js` (`C`), Farbe in `paletteColor()` und in jeder Theme-Palette.

**Gelände:** Das Höhenraster (8 m, Int16 cm, base64, relativ zum 5. Perzentil) liegt in `scene.terrainGrid`.
`heightAt(x, z)` liefert Meter **ohne** Überhöhung; jedes Objekt multipliziert selbst mit `relief`.
Objekte mit Geländebezug haben ein Vertex-Attribut `off` (Gebäude, Sport) oder eine Instanz-Höhe (Bäume, Punkte).
Gebäude stehen auf dem tiefsten Punkt ihres Grundrisses. Der Rand läuft über 150 m auf 0 aus.
Flächen, Gewässer, Straßen werden von oben in eine Textur gerendert und auf das Netz gelegt
(Auflösung je Qualitätsstufe, `quality.js → terrainTex`). Ohne `terrainGrid` bleibt die Welt eben.

**Straßen-Höhenprofile (seit Etappe 55):** Fahrstraßen (Klasse 0–2), Brücken und Tunnel haben in `scene.json` ein Feld `h`:
Höhen in cm relativ zu `terrainGrid.base`, alle `scene.profileStep` m entlang der Linie (letzter Wert genau am Ende).
`build-data` rechnet sie aus dem **1-m-DTM** (`scripts/lib/road-profile.mjs`): Knotenhöhen zuerst (Kreuzungen gleich hoch),
dazwischen geglättet; Brücken und Unterführungen als gerade Linie zwischen den Zufahrten. Der Viewer zeichnet gedrapte
Straßen auf diesem Profil (quer eben, Schürzen bis zum Gelände) und senkt das Raster unter ihnen ab (`carveRoads`, nach
den Bachbetten, nur absenken). Weil das vor allen Höhenabfragen passiert, sehen Bäume, Laternen und Gebäude das
angepasste Gelände. Ohne `h` (ältere Daten, gebackene Straßen) gilt das bisherige Verhalten.

**Laserscan:** BEV-Höhenmodelle (CC BY 4.0). DTM = Gelände, DSM = Oberfläche; nDSM = DSM − DTM liefert Gebäude-,
Dach- und Baumhöhen. Siehe `ENTSCHEIDUNGEN.md`.

## 4. Sicherheit und Datenschutz (verbindliche Regeln)

1. **Trennung:** Interne Daten (Hydranten, Feuerwehr-Layer) gelangen nie in den Gemeinde-Build.
   `scripts/verify-public.mjs` läuft nach `build:gemeinde` und bricht ab, wenn „hydrant“, „feuerwehr.json“
   oder „INTERN – Feuerwehr“ im öffentlichen Build auftauchen. CI führt das bei jedem Push aus.
2. **Feuerwehr-Build** nicht ohne echten Zugriffsschutz veröffentlichen (lokal/USB, oder Server mit Basic Auth über
   HTTPS / VPN / IP-Beschränkung). Ein versteckter Link reicht nicht. GitHub Pages ist ungeeignet (öffentlich).
3. **Keine Fremdinhalte** in der öffentlichen Variante: keine Cookies, keine Tracker, keine externen Schriften/Skripte.
   Es wird nichts im Browser gespeichert (Einstellungen nur über die URL).
4. **Repo:** `data/*/raw|out|internal-src`, `*.pbf`, `*.osm`, `*.geojson` stehen in `.gitignore`. Keine Zugangsdaten
   ins Repo.
5. **Quellenangaben:** OSM (ODbL) und BEV (CC BY 4.0) werden im Viewer angezeigt. Der Hinweis „künstlerische
   Darstellung, kein amtlicher Plan“ bleibt erhalten.
6. **Eingaben:** Texte aus OSM werden im Viewer nur als Text (nie als HTML) eingefügt (`esc()` in `ui.js`).

## 5. Erweitern – Rezepte

- **Neuer Ort:** `places/<id>/place.json` anlegen, `npm run fetch -- --place=<id>`, `npm run heights -- --place=<id>`,
  `npm run data -- --place=<id>`, `PLACE=<id> npm run build`. Kein Code ändern.
- **Neuer Stil:** Palette in `themes.js` ergänzen (Vorlage: `grau`), in `src/*/main.js` in `themes: [...]` eintragen.
  Interne Stile nur in `src/feuerwehr/main.js` importieren.
- **Neue Punktart (POI):** in `scripts/build-data.mjs` (`POI_KIND`) und `src/core/pois.js` (`KINDS`) eintragen.
- **Neue Fläche (Landnutzung):** `landKind()` in `build-data.mjs`; Klasse/Farbe in `world.js` und `themes.js`.
- **Neue Ebene (Schalter):** Mesh in `world.js` erzeugen, in `layers` zurückgeben, Eintrag in `layerDefs` (`app.js`).
- **Neues Ereignis (Baum, Feuerwerk …):** Eintrag in `places/<id>/events.json`, kein Code. Neuer Baustein: siehe `docs/EREIGNISSE.md`.
- **Neues Datenfeld in `scene.json`:** Schreiben in `build-data.mjs`, Prüfung in `scene-schema.mjs`, Test in `tests/`.

## 6. Skalierung und Leistung

- Gleichartige Objekte werden zu wenigen Meshes verschmolzen oder instanziert (Bäume, Laternen, Marker).
- Qualitätsstufen steuern Pixeldichte, Schatten, Nachbearbeitung, Baumanteil und Geländetextur; „Auto“ schaltet nur
  herunter.
- Größenordnung heute (Leopoldsdorf, 3,3 × 3,7 km): ~5300 Gebäude, ~17 000 Bäume, `scene.json` ≈ 2 MB.
  Für größere Orte: Gebiet in Kacheln teilen (Daten je Kachel laden) – noch nicht umgesetzt.
- Bekannte Grenze: Die Geländetextur hat 1–1,5 m je Pixel; bei sehr naher Ansicht wirken Kanten weich.
  Abhilfe wäre gekachelte Texturen oder Texturen nur um den Kamerafokus.

## 7. Tests und CI

`npm test` prüft Dacherkennung, Projektion, Geländeformeln und das Szenen-Schema. `.github/workflows/ci.yml`
führt Tests, Demo-Daten, beide Builds und `verify-public` bei jedem Push aus (nur Demo-Daten).
Nicht automatisch testbar: echte BEV-/OSM-Daten und GPU-Darstellung – das bleibt eine Sichtprüfung (siehe Etappen).

## 8. Mehrsprachigkeit (i18n)

- Wörterbücher: `src/locales/<sprache>.json` (flache Schlüssel, Platzhalter `{name}`). Deutsch ist Rückfall und Referenz.
- Sprachwahl in `src/core/i18n.js`: `?lang=` → Browsersprache → Deutsch. Nichts wird gespeichert; der Umschalter lädt die Seite mit neuer URL.
- Daten sind sprachneutral: `scene.json` enthält Schlüssel (`l: "house"`, `k: "restaurant"`), der Viewer übersetzt
  (`btype.*`, `place.*`, `poi.*`). Namen aus OSM: `n`, englisch `ne` (aus `name:en`, wenn vorhanden).
  Alte Daten mit Klartext werden unverändert angezeigt (`tr()`-Rückfall).
- Konfiguration (`place.json`): Titel/Untertitel dürfen Text oder `{ "de": …, "en": … }` sein.
- **Neue Sprache:** `src/locales/xx.json` anlegen (alle Schlüssel aus `de.json`), in `LANGS` (`i18n.js`) eintragen,
  ggf. `src/feuerwehr/locales/xx.json`. `npm test` meldet fehlende Schlüssel oder abweichende Platzhalter.
- **Variantentexte:** Feuerwehr-Texte liegen in `src/feuerwehr/locales/` und werden nur im Feuerwehr-Build gebündelt
  (`createApp({ messages })`). In die öffentlichen Wörterbücher gehört nichts Internes – `verify-public` und ein Test prüfen das.
- Noch nicht übersetzt: `<title>`/Beschreibung in `index.html` (statisch, Deutsch) und die Dokumentation.

## 9. Oberfläche und Konfiguration

Aufbau: **Topbar** (Menü, Titel, Suche, Sprache DE|EN, Hell/Dunkel) · **Seitenleiste** (Ebenen, Stil, Qualität, Gelände) ·
**Zeitleiste** · **Infokarte** · **Fußzeile** mit Urheberangaben. Wichtiges (Suche, Sprache, Zeit, Infokarte, Quellen) liegt
nie in der einklappbaren Seitenleiste. Auf dem Handy wird die Seitenleiste zur Schublade (Standard: zu).

**Hell/Dunkel** gilt nur für Menüs und Bedienung (CSS-Variablen in `style.css`, `data-ui` am `<html>`); die 3D-Szene folgt
Stil und Tageszeit. Zustände: Auto (Betriebssystem) · Hell · Dunkel.

**Konfigurationsebenen** (spätere überschreiben frühere):
1. Standardwerte im Code
2. `places/<ort>/place.json` → `<variante>.ui`
3. URL-Parameter (zum Testen und für Einbettung)

```json
"gemeinde": {
  "ui": {
    "sidebar": "auto",            // auto (Desktop offen, Handy zu) | open | closed
    "mode": "auto",               // auto | light | dark
    "fehlerMelden": "name@example.at", // E-Mail für „Fehler melden“ (Fußzeile, Infokarte); leer = kein Link
    "legal": {                    // Text oder { "de": …, "en": … }; leer = Link wird nicht angezeigt
      "impressum": "https://…", "datenschutz": { "de": "https://…", "en": "https://…" }
    }
  }
}
```
URL: `?sidebar=open|closed`, `?ui=auto|light|dark`, `?embed=1` (schlanke Kopfleiste ohne Titel/Werkzeuge, Seitenleiste zu),
`?lang=de|en`, `?theme=…`, `?q=…`, `?relief=0..3`. Links aus der Konfiguration werden nur als http(s) übernommen.

**Quellenseite:** `scripts/build-sources.mjs` erzeugt nach dem Build `quellen.<sprache>.html` (ohne JavaScript lesbar, Hell/Dunkel,
druckfreundlich) aus den Wörterbüchern, der Ortskonfiguration und dem Datenstand der `scene.json`. Die Fußzeile im Viewer zeigt
immer „© OpenStreetMap-Mitwirkende“ (und „© BEV“, wenn Laserscan-Daten verwendet werden) und verlinkt die Seite.
Feuerwehr-Variante: gleiche Seite plus interner Hinweis, `noindex`.

**Gestaltung beider Seiten:** gemeinsamer Rahmen in `scripts/lib/page-shell.mjs` (Kopf, Reiter, Silhouette, CSS).

**Neuigkeiten:** `scripts/build-news.mjs` erzeugt `neues.<sprache>.html` aus `news/*.md` (Logik in `scripts/lib/news.mjs`, Anleitung
in `news/README.md`). Jede Variante bekommt nur ihre Artikel (`varianten:`), die Fußzeile verlinkt die Seite. Technische Änderungen: `CHANGELOG.md`.

## 10. Symbole, Nordpfeil, Menüs ausblenden

- **Symbole** (`src/core/symbols.js`): schwebende, einfärbbare Billboards über Punkten. Die Glyphen werden im Code gezeichnet (kein externer Icon-Satz, keine Fremdlizenzen) und in einen Atlas gepackt (R = Scheibe, G = Glyphe). Die Farbe kommt aus dem Instanz-Attribut `iTint`: Kategorie-Farbe aus `KINDS` in `pois.js` oder eine eigene Farbe `c` je Punkt. Animation (Schweben, Herzschlag beim Defibrillator) läuft im Shader und ist bei „Bewegung reduzieren“ aus.
- **Neue Art hinzufügen:** Glyph in `GLYPHS` (symbols.js) und Eintrag in `KINDS` (pois.js); ein Test prüft, dass beides zusammenpasst.
- **Modus** Symbole/Plaketten: Auswahl „Punkte“ in der Seitenleiste, URL `?poi=plaques`. Beide Darstellungen hängen an derselben Ebene (Checkbox).
- **Auswahl:** Symbole werden über den Strahlabstand gewählt, nicht über Raycast.
- **Nordpfeil:** Winkel = Azimut der Kamera; Klick richtet nach Norden aus (Tween, gleicher Abstand/Neigung).
- **Auge / Taste H:** blendet Topbar, Seitenleiste, Zeitleiste, Infokarte und Nordpfeil aus. Die Urheberzeile (OSM) bleibt sichtbar.

## 11. Eigene Punkte der Gemeinde (`places/<id>/pois.json`)

- Zweck: Punkte, die in OSM fehlen (z. B. Defibrillatoren), ohne Code zu ändern. Vorlage: `places/<id>/pois.example.json` (wird nicht geladen; zum Verwenden in `pois.json` umbenennen).
- Felder: `k` (Art aus `KINDS`), `lat`, `lon` (innerhalb der BBox), optional `n`, `ne`, `note`, `c` (`#rrggbb`).
- Prüfung in `scripts/lib/custom-pois.mjs`; ein Fehler bricht `npm run data` mit klarer Meldung ab.
- Eigene Punkte haben Vorrang vor OSM-Punkten gleicher Art im Umkreis von 15 m.
- **Die Datei ist öffentlich** (landet in der Gemeinde-Variante und im Repository). Interne Daten gehören in `data/<id>/internal-src/` (Feuerwehr), nicht hierher.
- Neue Art ergänzen: Glyph in `symbols.js`, Eintrag in `KINDS`, Übersetzung `poi.<art>` in beiden Sprachdateien.

## 12. Ebenen, Themen und Panels

- **Register** (`src/core/layers.js`): einzige Quelle für „welche Ebene gibt es, ist sie an, zu welchem Thema gehört sie“. Chips, Checkboxen und Themen-Leiste lesen nur von hier (alles bleibt synchron). Mit Tests.
- **Ebene anmelden:** `ui.addLayer(id, label, anAnfang, apply, { group, topics, section })` bzw. `app.addLayer(id, label, obj, an, opts)` für Zusatzebenen (Feuerwehr).
  - `group: 'main'` → Schnellauswahl (Chips) im Hauptpanel; `'more'` → Seitenleiste „Weitere Ebenen“.
  - `topics` → Themen `transit`, `infra`, `safety`, `nature`, `leisure` (Liste `TOPICS`). Beschriftung `topic.<id>` in beiden Wörterbüchern.
  - `section` → Überschrift in „Weitere Ebenen“ (Standard: erstes Thema, sonst „Effekte“).
- **Thema anklicken** (Symbolleiste oben rechts oder in „Weitere Ebenen“): sind alle seine Ebenen an → alle aus, sonst alle an. Zustand `on`/`mixed`/`off` zeigt der Knopf.
- **Anordnung auf der Karte:** links oben die wichtigsten Ebenen untereinander (`.layers`), links unten „Darstellung“ (Stil, Qualität, Gelände, Punkte; ab 1000 px Breite offen, sonst hinter einem Knopf), rechts Nordpfeil, Auge (blendet alle Menüs aus) und die Themen-Leiste.
- **Hamburger-Menü:** schiebt eine Seitenleiste von links über die volle Höhe herein (`.drawer`, nur Verschieben, kein Ein-/Ausblenden des Layouts). Inhalt: Themen und „Weitere Ebenen“ nach Abschnitten. Schließen: ×, Klick daneben (Abdunklung) oder Esc. Geschlossen ist sie `inert` (nicht per Tab erreichbar). `place.json` → `ui.sidebar` (`open`/`closed`, Standard geschlossen) und `?sidebar=` steuern den Anfangszustand.
- **Feuerwehr-Ebenen** melden sich nur in der internen Variante an; der öffentliche Build enthält ihre Namen nicht (`verify-public`).

## 13. Notfall-Ebene (öffentlich)
- Arten (`KINDS` in `pois.js`, Glyphen in `symbols.js`): `fire` (Feuerwehr), `police`, `ambulance` (Rettungsstation), `siren`, `sos` (Notrufsäule), dazu `defi`. Alle in der Ebene „Notfall“ (Thema Sicherheit, Hauptpanel).
- Quelle in OSM: `amenity=fire_station|police`, `emergency=ambulance_station|siren|phone|defibrillator` (`POI_KIND` in `build-data.mjs`).
- Einrichtungen sind in OSM oft Gebäude: `build-data` ermittelt die Dachhöhe (`h`) des Gebäudes, in dem der Punkt liegt, und das Symbol schwebt darüber. Gebäude und Gelände derselben Einrichtung werden auf 60 m zusammengefasst.
- Nur öffentlich Bekanntes gehört hierher. Löschwasser (Hydranten, Behälter, Saugstellen) bleibt in der Feuerwehr-Variante.

Ergänzung Notfall-Ebene („Notfall & Gesundheit“): Ärzte (`amenity=doctors`, `healthcare=doctor`, `office=physician`), Zahnärzte, Apotheken und Trinkwasser (`amenity=drinking_water`) gehören dazu. Toiletten und Ladestationen bleiben in „Service“. Liegen verschiedene Arten im selben Haus (Apotheke und Arztpraxis), setzt `build-data` die Symbole nebeneinander (je 8 m), damit keines das andere verdeckt.

## 14. Thema „Unterwegs“
- Neues Thema `around` (Ortsnadel in der Themenleiste) mit den Ebenen **Lokale** (Restaurant, Café, Gasthaus/Bar), **Sehenswürdigkeiten** (Museum, Burg/Denkmal/Aussicht, Wegkreuz/Gedenkstein), **Rast & Parks** (Rastplatz, benannte Parks) und **Service** (WC, Ladestationen; zusätzlich unter Infrastruktur).
- OSM-Quellen: `amenity=restaurant|fast_food|cafe|pub|bar`, `tourism=museum|attraction|viewpoint|picnic_site`, `historic=castle|monument|ruins|manor|memorial|wayside_shrine|wayside_cross`, `leisure=park` mit Namen.
- Standardmäßig an: Lokale und Sehenswürdigkeiten; aus: Rast & Parks, Müll & Altstoffe (`DEFAULT_OFF` in `pois.js`).
- Neue Art ergänzen: Eintrag in `POI_KIND` (build-data), `KINDS` (pois.js), Glyphe (symbols.js), Übersetzungen `poi.<art>` und `layer.<ebene>`; der Test `Symbole: jede POI-Art …` prüft das.

## 15. Nutzung (Wohn-/Gewerbe-/Industriegebiet) und Golfplatz
- Land-Arten `resi`, `comm`, `indus` (aus `landuse=residential|commercial,retail|industrial`) haben eigene Klassen (50–52) und Palettenfarben je Stil. Die Ebene „Nutzung“ (Seitenleiste, seit Etappe 17 Standard an) färbt sie ein; ausgeschaltet sehen sie wie bisher einheitlich städtisch aus (`pal.urban`). `world.setZoning(on)` färbt um und lässt die Geländetextur neu backen.
- Die Legende (`ui.legend.show`) erscheint unter den Ebenen, solange „Nutzung“ an ist; Farben kommen aus dem aktuellen Stil.
- **Golfplatz:** `leisure=golf_course` und `golf=fairway|green|tee` → Art `golf` (frisches Grün), `golf=bunker` → Sandfarbe, `golf=rough` → Wiese. `fetch-osm` lädt `golf_course` und `golf=*` mit.
- Hinweis zur Datenlage: OSM-Wohnflächen sind oft lückenhaft; ein Färbemodus für Gebäude nach Nutzung wäre die vollständigere Ergänzung (offen).

Auswertung der Flächennutzung: `npm run landuse` (Skript `scripts/landuse-report.mjs`) schreibt `data/<ort>/landuse.txt` mit Fläche je OSM-Schlüssel (ha, Anteil an der BBox) und dem Anteil der Gebäude, die in einer Wohn-/Gewerbe-/Industriefläche liegen (Maß für Lücken in OSM).
- Etappe 16: `landuse=landfill` (Deponie) und `landuse=allotments` (Kleingärten) sind eigene Land-Arten `landfill`/`allot` (Klassen 53/54, Paletten je Stil). Sie folgen dem Schalter „Nutzung“: aus = Boden- bzw. Feldfarbe wie bisher, an = eigene Farbe. Die Legende zeigt sie nur, wenn der Ort solche Flächen hat.
- Etappe 19: Theme `foto` (`detail`: Bodenrauschen im Terrain-Shader via `terrain.setDetail`, `ao`: GTAOPass im Composer, nur wenn `LEVELS[level].ao`). `app.js` baut den Composer neu, wenn sich der AO-Bedarf durch Stil- oder Qualitätswechsel ändert.
- Etappe 20: `sky.js` (Himmelskuppel, Uniforms vom Zeitschritt in `applyTime`), Terrain-Shader erweitert um Wasserglanz (`terrain.setWater/setSky/setTime`). Theme-Flags `water`, `clouds`.
- Etappe 21: Ebene `institutions` in `pois.js` (`KINDS`, `LAYERS`, `LAYER_META`), Glyphen in `symbols.js`, Erkennung in `POI_KIND` (`build-data.mjs`), Dachhöhen- und Dedup-Regeln wie bei den anderen Einrichtungen.
- Etappe 24: `sun.js` rechnet zusätzlich Mondstand (`moonPosition`, mit Parallaxe), Mondphase (`moonIllumination`) und Auf-/Untergänge (`sunTimes`, `moonTimes`; 10-Minuten-Raster plus Bisektion, lokale Zeit des Browsers). `celestial.js` zeichnet Sonnen- und Mondscheibe als Billboards in allen Stilen; die Mondphase entsteht im Shader aus der echten Sonnenrichtung. Die Anzeigehöhe der Scheiben ist gestaucht (`displayAltitude`, 0–7°), weil die Kamera kaum nach oben schaut; Licht und Schatten nutzen die echte Richtung. `skyinfo.js` ist der Mond-Knopf in der Zeitleiste und füllt die Infokarte. Die AO-Passage blendet die Scheiben wie die Himmelskuppel aus.
