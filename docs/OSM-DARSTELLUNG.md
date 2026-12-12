# Korrekte Darstellung aus OSM-Daten – Regeln und Stand

Zweck: Eine Stelle, die festhält, **welche OSM-Angaben das Modell auswertet**, wie andere 3D-Projekte es machen und was noch fehlt.
Gilt für jeden Ort (`places/<ort>/`), nicht nur Leopoldsdorf – das ist die Grundlage für eine Bibliothek für weitere Dörfer.

## Wie OSM Kreuzungen beschreibt (Quellen: OSM-Wiki Key:bridge, Tag:tunnel=culvert, Key:ford, Key:layer)
| Situation | Tags | Modell |
|---|---|---|
| Straße über Bach | Straße `bridge=yes` (+ `layer=1`), Straße ist an der Brücke geteilt | Brücke (ab `MIN_BRIDGE_LEN`), Bach läuft darunter |
| Bach unter Straße | Bach `tunnel=culvert` (+ `layer=-1`), Bach ist geteilt | Bachstück entfällt, Straße bleibt ganz (heute) |
| Furt | `ford=yes` (an Straße oder gemeinsamem Knoten) | **noch nicht**: Wasser müsste über der Straße liegen |
| Nichts getaggt | Linien kreuzen sich oder teilen einen Knoten | OSM sagt nichts. Modell: Durchlass (Bach unten, Gelände im Umkreis 6 m unverändert) |
Das Wiki warnt ausdrücklich: ein Durchlass soll nur eingetragen werden, wenn er bekannt ist. „Ungeklärt“ ist also ein normaler Fall.
`npm run crossings` listet alle Kreuzungen eines Ortes mit Einordnung und OSM-Links (zum Nachtragen in OSM).

## Wie andere 3D-OSM-Projekte es machen
- **OSM2World** (Referenz, Java): Höhen werden beim Bau abgeleitet. Alle Elemente starten auf Geländehöhe, dann erzwingen Regeln gleiche Höhe an gemeinsamen Knoten und die natürliche Schichtung (bridge/tunnel/layer). Das Gelände wird aus OSM-Elementen nachgeformt; ein aktuelles Förderprojekt (OSM-3D-Terrain, 2026) nennt genau das als Hauptproblem: bloßes Platzieren von Modellen auf interpoliertem Gelände sieht „visibly implausible“ aus.
- **OSM-3D (Integrated DEM)**: Linien (Straßen, Bäche) werden als Puffer ins Höhenmodell eingebrannt, also Gelände = Daten.
- Gemeinsam: `layer` ist nur eine **relative** Reihenfolge an Kreuzungen, keine Höhe. Nie `layer` als absolute Höhe lesen.
Unser Ansatz liegt dazwischen: Gelände aus BEV-Laserscan, Linien als Bänder darüber, Mulden für Bäche, Brücken als Decks.

## Was sonst noch zu einer korrekten Darstellung gehört (Ideen, nach Nutzen)
1. **Furten** (`ford=yes`): kurzes Wasserband über der Straße statt Durchlass.
2. **Rohr-Eingänge**: dunkle Öffnung am Anfang/Ende eines `tunnel=culvert` (statt Lücke im Bach).
3. **Brücken**: Geländer, Pfeiler bei langen Brücken, `bridge:structure`, `man_made=bridge`-Flächen.
4. **Gewässerbreite**: `width=*` am Bach nutzen (heute fester Wert je Art); Seen/Teiche (`natural=water`) mit Uferböschung.
5. **Stationäres Wasser**: Wasserspiegel = tiefster Uferpunkt, nicht Geländehöhe (flache Seen).
6. **Straßen**: `surface=*` (Asphalt, Schotter, Wiese) → Farbe; `lanes`, `width`; `sidewalk`; Fahrbahnmarkierung.
7. **Böschungen** (`embankment=yes`, `cutting=yes`) an Dämmen und Einschnitten (Bahn, Schnellstraße).
8. **Fußwege über/unter** (`highway=steps`, `tunnel=yes` für Fußgängerunterführungen).
9. **Gebäude**: `building:part`, `roof:shape`, `min_height` (Simple 3D Buildings) – Teile und Dachformen.
10. **Baumreihen** (`natural=tree_row`), Hecken, Zäune (`barrier=*`).
11. **Qualitätsprüfung je Ort**: `npm run crossings`, `npm run landuse`, `npm run inventory` vor dem Bau; Ergebnis in `docs/` des Ortes.

## Bibliothek für andere Dörfer – Aufbau
- `src/core/` enthält nur ortsunabhängige Module (rein, getestet); alles Ortsspezifische steht in `places/<ort>/place.json` (+ POIs, Texte).
- Pipeline je Ort: `fetch` → `data` (Szene) → `build:<variante>`; Prüfberichte (`crossings`, `landuse`, `inventory`) laufen auf `data/<ort>/raw/osm.json`.
- Regel: Neue Darstellungsregel = (1) reine Funktion in `src/core/` oder `scripts/lib/` mit Test, (2) Eintrag in dieser Datei, (3) kein Ortsname im Code.
- Offen für echte Wiederverwendbarkeit: Kreuzungseinordnung bis in die Szene (`scene.crossings`) durchreichen, damit `world.js` nicht selbst rät (siehe Schritt 1–2 oben).
