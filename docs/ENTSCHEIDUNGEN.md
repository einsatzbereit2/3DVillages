# Entscheidungen & Merkzettel – Ortsmodell Leopoldsdorf (2333)

Stand: 10.12.2026

## Festgelegt

- **Architektur:** ein gemeinsamer Kern (three.js), daraus zwei getrennte Builds: *Gemeinde* (öffentlich) und *Feuerwehr* (intern). Interne Daten bleiben physisch aus dem öffentlichen Build heraus.
- **Daten:** OpenStreetMap. Ist Overpass überlastet, Import aus lokaler Datei (`osmium export` → `scripts/import-geojson.mjs`). BBox steht in `config/project.json` (West 16.373234, Süd 48.095452, Ost 16.417780, Nord 48.128690).
- **Themes (werden umgesetzt):** Spielzeug, Realistisch, Feuerwehr/Einsatz.
  - Standard (Vorschlag): Gemeinde = Spielzeug, Feuerwehr = Einsatz (ein Wert in der Config).
  - Umschaltbar zur Laufzeit, per URL wählbar (`?theme=…`), ohne Cookies und ohne Speicher im Browser.
  - Mögliche spätere Themes: Winter (automatisch nach Datum), Barrierefrei (hoher Kontrast).
- **Qualitätsregler:** Auto, Niedrig, Mittel, Hoch. „Auto“ misst die Bildrate und schaltet herunter, Handys starten niedriger. Per URL vorgebbar (`?q=niedrig`). Stellt Auflösung, Schatten, Unschärfe/Glättung, Baum- und später Auto-/Personenanzahl sowie Detailgrad der Fenster und Nachteffekte ein.
- **Name** wird in die Config gezogen, damit er später mit einer Änderung ersetzt werden kann.

- **Mehrere Orte:** Kern und Ort sind getrennt. Ortsangaben in `places/<ort>/place.json`, Daten in `data/<ort>/…`, Auswahl per `--place=` bzw. `PLACE`. Repo: `einsatzbereit2/3DVillages` (privat); jeder Ort ein Unterordner, bei fremden oder internen Daten später ggf. ein eigenes privates Repo.

## Erledigt: Etappe 1 (Version 0.2)

Themes (Spielzeug, Realistisch, Einsatz), Qualitätsregler (Auto/Niedrig/Mittel/Hoch, `?theme=`, `?q=`), Titel/Name und Standard-Stil in `place.json`, Ortsstruktur `places/`. Gebäude und Flächen tragen Klassen statt fester Farben, das Theme ordnet Farben, Licht, Nebel und Himmel zu.
Das Einsatz-Theme ist nur im Feuerwehr-Build enthalten.

## Erledigt: Etappe 2 (Version 0.3)

Dachformen aus dem Laserscan (Sattel, Walm, Pult), Bäume und Baumhöhen aus dem Laserscan, Seehöhe je Gebäude und Geländekennzahlen, Friedhof und Spielplatz als eigene Flächen, Haltestellen, Service-Punkte, Laternen (nachts leuchtend), benannte Orte in der Suche, Inventur-Skript.
Noch offen daraus: Relief-Darstellung (erst entscheiden, wenn die Geländespanne bekannt ist), Feintuning der Dacherkennung an echten Häusern.

## Höhendaten (BEV, geprüft 10.12.2026)

- Kacheln für Leopoldsdorf (EPSG:3035, 50-km-Raster): `N2750000E4750000` und `N2800000E4750000` (BBox liegt über der Grenze bei Nord 2 800 000).
- Beide Produkte nötig: **ALS DTM** (Gelände) und **ALS DSM** (Oberfläche); Gebäudehöhe = DSM − DTM im Grundriss. Neuester Stichtag in der Suche: 15.09.2025 (DTM-Serie). DSM-Stichtag und Download-Pfad noch prüfen. DTM-URLs sind in `place.json` eingetragen, die DSM-URLs fehlen noch. Skripte: `npm run heights` (gdalwarp-Ausschnitt), Höhenberechnung in `build-data.mjs` (getestet nur mit künstlichen Rasterdaten).
- Namensschema: `ALS_DTM_CRS3035RES50000mN<Nord>E<Ost>`, GeoTIFF/COG, 1 m, ±0,5 m, CC BY 4.0, Herausgeber BEV. Mit GDAL nur den BBox-Ausschnitt lesen (`/vsicurl/`).
- Datensatz „Flugdatum des Airborne Laserscans“ (data.noe.gv.at, Metadaten-Blattschnitt) liefert nur Befliegungsdaten, keine Höhen.

## Noch offen

- Einbindung in die Gemeindewebseite (iframe, Unterseite oder Link? Welches System? Impressum/Datenschutz von wem?)
- Zugang für die Feuerwehr (lokal/USB oder Server mit Zugriffskontrolle) und Hydrantenplan als Datei
- Endgültiger Name (eigener Name statt „Little Leopoldsdorf“, um Verwechslung mit Little Graz zu vermeiden)
- Reihenfolge der späteren Etappen (Vorschlag: Fenster + Nachtlicht, Satteldächer, Bedienung, Leben + Wahrzeichen)

## Geparkt für später

### Geländemodell Niederösterreich (10 m)
- Quelle: Land Niederösterreich, Abt. BD1 GIS Support, Seite: `https://noe.gv.at/noe/OGD_Detailseite.html?id=46a7a06a-f69b-405e-aac2-77f775449ad3`
- Download: `https://open-data.noe.gv.at/ogd-data/BD1/DTM_10x10.zip` (GeoTIFF, EPSG:31259, ganz NÖ, Größe nicht angegeben, jährlich aktualisiert)
- Lizenz: CC BY 4.0. Pflichtangabe im Quellen-Dialog: „Datenquelle: Land Niederösterreich – data.noe.gv.at“
- Nutzen für uns gering: nur Gelände, keine Gebäude. Leopoldsdorf liegt im flachen Wiener Becken. Denkbar: leichtes Relief, Meereshöhe in der Infokarte. Vor Verwendung auf Leopoldsdorf zuschneiden (z. B. GDAL).

### Gebäudehöhen und Dachformen
- OSM-Höhen sind meist geschätzt (in der Infokarte gekennzeichnet).
- Besser: 1-m-Höhenraster (Gelände DTM + Oberfläche DSM) vom BEV, laut Little Graz unter CC BY 4.0 auf `data.bev.gv.at`. Gebäudehöhe ≈ DSM − DTM innerhalb des Grundrisses. **Verfügbarkeit für Leopoldsdorf noch prüfen.**

### Inventur der OSM-Objekte
- Kleines Skript, das aus `leo.geojson` auflistet, welche Objekttypen es tatsächlich gibt (Anzahl je Tag), damit wir anhand echter Zahlen entscheiden.
- Kandidaten, Stufe 1 (günstig, wirksam): Straßenlaternen `highway=street_lamp`, Einzelbäume `natural=tree` (mit `leaf_type`), Baumreihen `natural=tree_row`, Haltestellen `highway=bus_stop`, Spiel-/Sportplätze `leisure=playground|pitch`, Orte mit Namen (Schule, Kindergarten, Gemeindeamt, Kirche, Geschäfte, Gastronomie), Defibrillatoren `emergency=defibrillator`; Feuerwehr: Hydranten `emergency=fire_hydrant`, Löschwasser `emergency=water_tank|fire_water_pond|suction_point`, Sammelplätze `emergency=assembly_point`.
- Stufe 2: Hecken/Zäune `barrier=*`, Strommasten, Parkplätze, Radwege, Recycling, WC, Trinkbrunnen, Ladestationen.
- Stufe 3 (eher nicht): Bänke, Mistkübel, Schilder.
- Feuerwehr, mit Vorsicht (oft lückenhaft in OSM): Zufahrten `barrier=gate`, `maxheight`, `maxweight`, `width`.

### Ideen aus der Analyse von Little Graz
- Fassaden mit Fensterraster per Shader, in der Nacht einzelne Fenster warm beleuchtet
- Echte Satteldächer/Walmdächer, Gauben, Kamine, Details auf Flachdächern
- Realistischere Böden (Rasen, begrünte Innenhöfe), Baumvielfalt (Laub/Nadel, im Winter kahl)
- Nacht: Straßenlaternen, Glühen, Autos mit Licht
- Bedienung: kurze Einführung (5 Schritte), Beispieladresse im Suchfeld, ausklappbares „Entdecken“, Tempo-Knöpfe (1×/10×/60×/600×) und „Heute“, Jahreszeiten, Schnee-Schalter, Kamera-Voreinstellungen (Augenhöhe/Von oben), Themen-Reiter (Gemeinde: Haltestellen, Defibrillatoren, Spielplätze; Feuerwehr: Hydranten, Löschwasser)
- Impressum und Datenschutz als Links in der Fußzeile (bei öffentlicher Gemeindeseite nötig)
- Idee für die Feuerwehr in Anlehnung an die „Technik-Tour“: Röntgenansicht für Löschwasser (Leitungen, Hydranten)
- Leben: Autos, Personen, Züge. Wahrzeichen von Hand: Kirche, Gemeindeamt, Feuerwehrhaus

Hinweis: Wir übernehmen Prinzipien und Technik, keine Modelle, Texturen oder Texte von Little Graz.

## Erledigt: Etappe 3 (Spiel & Sport)
- Spielplätze: Geräte (Schaukel, Rutsche, Karussell, Sandkasten, Wippe) werden deterministisch in die Fläche gesetzt (OSM liefert nur die Fläche). Leicht überhöht (1,5×), damit sie in der Miniatur lesbar sind.
- Sportfelder (Fußball, Tennis, Basketball, Beachvolleyball): Linien und Tore aus der Fläche und ihrer Ausrichtung; Tennis/Basketball als Hartplatz-Fläche. Ebene "Sport & Spiel".
- Parkplätze (amenity=parking, ohne Tiefgarage/Parkhaus) als graue Fläche.
- Baumreihen (natural=tree_row): Bäume alle ~7 m, Höhe aus dem Laserscan.
- Unbenannte Spielplätze/Sportfelder sind über die Suche auffindbar.
- Offen: Spielgeräte-Position ist erfunden (nicht aus OSM), Parkplatz-Markierungen fehlen.

## Etappe 4: Gelände und Stil Grau
- Gelände aus dem **DTM** (nicht DSM: das DSM enthält Dächer und Kronen). Raster 8 m, relativ zum 5. Perzentil, Rand läuft auf 0 aus.
- Überhöhung wählbar (Flach / 1× / 2× / 3×), Standard ab Etappe 42: 1× (Natürlich); URL `?relief=`.
- Gebäude auf dem tiefsten Punkt ihres Grundrisses, Bäume/Punkte/Sportobjekte auf Geländehöhe.
- Flache Ebenen werden in eine Textur gebacken und auf das Netz gelegt. Grenze: Texturauflösung (siehe ARCHITEKTUR.md).
- Neuer Stil „Grau“ (Architekturmodell) in beiden Varianten.
- Dokumentation: `docs/ARCHITEKTUR.md`; Tests (`npm test`), Schema-Prüfung der `scene.json`, CI-Workflow.

## Entscheidungen: Sprache und Symbole (geplant, Etappe 5/6)
- **Sprachen:** Deutsch und Englisch, weitere Sprachen später als zusätzliche JSON-Datei.
- **Sprachwahl:** 1. `?lang=` in der URL, 2. Browsersprache (`navigator.languages`), 3. sonst Deutsch (Rückfall). Nichts wird gespeichert (keine Cookies/LocalStorage); der Umschalter ändert nur die URL.
- **Daten:** Texte in `scene.json` werden zu neutralen Schlüsseln, der Viewer übersetzt. `name:en` aus OSM wird bei englischer Anzeige bevorzugt.
- **Symbole (POIs):** immer farbig, unabhängig vom Stil (ein Defibrillator ist immer grün). Silhouetten im selbst erzeugten Atlas, Farbe zur Laufzeit je Kategorie/Objekt. Animation sparsam, nicht bei „Bewegung reduzieren“.
- **Eigene Orte:** `places/<id>/pois.json` (Position, Symbol, Farbe, Text, Link) für Ergänzungen durch die Gemeinde.
- **Reihenfolge:** Gelände testen → Etappe 5 Mehrsprachigkeit → Etappe 6 Symbol-Modus (Test: Defibrillator).

## Etappe 5: Mehrsprachigkeit (DE/EN)
- Umgesetzt wie unter „Entscheidungen: Sprache und Symbole“: URL → Browsersprache → Deutsch.
- Datenschlüssel statt deutscher Klartexte in `scene.json` (Gebäudearten, Orte); Namen mit `name:en`-Variante.
- Feuerwehr-Texte getrennt gebündelt (Lehre: `verify-public` hat anfangs angeschlagen, weil „hydrant“ in einem gemeinsamen Wörterbuch stand).
- Offen: Sprache wechseln lädt die Seite neu (Kameraposition geht verloren).

## Etappe 6: Oberfläche (Topbar, Seitenleiste, Hell/Dunkel, Quellenseite)
- Eigene Seite statt Einbettung; Einbettungsmodus `?embed=1` bleibt als Option.
- Seitenleiste auf dem Desktop offen, auf dem Handy zu; konfigurierbar (`ui.sidebar`, `?sidebar=`).
- Hell/Dunkel nur für Menüs/Bedienung, Standard „Auto“ (Betriebssystem).
- Impressum/Datenschutz: frei einstellbare Links in `place.json` (`ui.legal`), solange leer wird nichts angezeigt. **Vor Veröffentlichung eintragen und rechtlich prüfen lassen.**
- Quellenseite statisch und zweisprachig, dazu dauerhaft sichtbare Urheberzeile (OSM verlangt sichtbaren Hinweis).

## Etappe 7: Symbol-Modus, Nordpfeil, Auge
- POIs immer in Farbe (unabhängig vom Stil); Standard „Symbole“, die flachen Plaketten bleiben wählbar.
- Eigene Glyphen statt Icon-Bibliothek: keine Lizenzfragen, keine externen Ladevorgänge.
- Urheberzeile bleibt auch bei ausgeblendeten Menüs sichtbar (OSM-Pflicht).
- Offen: eigene Punkte der Gemeinde per `places/<id>/pois.json` (Struktur im Code vorbereitet: Farbe `c` je Punkt), Löschwasser/Saugstellen als Feuerwehr-Ebene.

## Etappe 8: Eigene Punkte
- Eine einfache JSON-Datei je Ort statt Editor oder Datenbank: versionierbar, prüfbar, ohne Server.
- Strikte Validierung mit Abbruch; Kategorie-Farbe kann je Punkt überschrieben werden.
- Bewusst öffentlich; interne Daten bleiben getrennt.

## Etappe 9: Ebenen-Register, Themen, zweites Panel
- Wichtigste Ebenen als Chips im Hauptpanel, Rest in „Weitere Ebenen“; Darstellung kompakt unten.
- Themen (ÖV, Infrastruktur, Sicherheit, Natur, Freizeit) schalten mehrere Ebenen gemeinsam. Eine Ebene kann zu mehreren Themen gehören (Straßen: ÖV und Infrastruktur).
- Zuordnung steht beim Anmelden der Ebene, nicht in der Oberfläche → neue Ebenen sortieren sich selbst ein.
- Noch offen: Gruppen/Themen je Gemeinde in `place.json` überschreibbar machen; Handy-Panel als Bottom Sheet statt Schublade.

## Etappe 10: Layout auf der Karte
- Die wichtigsten Ebenen bleiben immer sichtbar (links oben, untereinander), „Darstellung“ kompakt links unten, Auge/Nordpfeil/Themen rechts.
- Das Hamburger-Menü öffnet eine Seitenleiste mit allen weiteren Ebenen, die hereinschiebt statt Elemente ein- und auszublenden.

## Etappe 11: Ebenen verfeinert
- „Service & Notfall“ getrennt: **Notfall** (Defibrillatoren; Hauptpanel, Thema Sicherheit) und **Service** (Trinkwasser, WC, Ladestationen; „Weitere Ebenen“, Thema Infrastruktur).
- Straßen & Gleise gehören zu keinem Thema mehr: ein Themenklick darf die Straßen nicht ausblenden.
- Müll & Altstoffe bleibt standardmäßig aus.

## Etappe 12: Notfall-Ebene
- Feuerwehr, Polizei, Rettung, Sirenen und Notrufsäulen aus OSM als schwebende Symbole über den Gebäuden; öffentlich.
- Hydranten und Löschwasser bleiben intern.
- Offen: Einrichtungen (Apotheke, Arzt, Schule …), Sehenswürdigkeiten, Strom.

## Etappe 13: Gesundheit in der Notfall-Ebene
- Ärzte, Zahnärzte, Apotheken und Trinkwasser kommen in die Ebene „Notfall & Gesundheit“; Toiletten bleiben unter „Service“, weil sie kein Notfallthema sind.

## Etappe 14: Thema „Unterwegs“
- Orte für Spaziergänge und Ausflüge (Lokale, Sehenswürdigkeiten, Rast, Parks, WC) als eigenes Thema, getrennt von Sicherheit und Gesundheit.
- Rast & Parks standardmäßig aus, damit die Karte ruhig bleibt.

## Etappe 15: Nutzung und Golfplatz
- Bodenfärbung nach Nutzung als Ebene (Standard aus) mit Legende; Golfplatz immer sichtbar als eigene Grünfläche.
- Offen: Gebäude nach Nutzung einfärben (Wohnen / Gewerbe / Öffentlich / Nebengebäude), weil die Wohnflächen in OSM lückenhaft sind.

## Auswertung Flächennutzung (Leopoldsdorf, 11.12.2026)
- Zonierung in OSM ist brauchbar: 90 % der Gebäude liegen in einer Wohn-/Gewerbe-/Industriefläche. Ein eigener Farbmodus für Gebäude ist daher nicht nötig.
- Fehler gefunden und behoben: Golf-Bunker (`golf=bunker`) wurden als Spielplätze behandelt und bekamen Spielgeräte (15 → 59 Spielplätze). Bunker sind jetzt Land-Art `sand` (nur Farbe).
- `golf=water_hazard` wird als Wasser gezeichnet.
- Der Bericht `npm run landuse` schneidet Flächen auf die BBox zu.

## Etappe 16: Deponie und Kleingärten
- Beide werden mit der Ebene „Nutzung“ eingefärbt (Deponie graubraun, Kleingärten helles Gartengrün) und stehen in der Legende. Ohne die Ebene sehen sie aus wie bisher.
- Bewusst ohne Parzellenmuster und ohne Namen; Gebietsnamen (Firmen) folgen erst, wenn die Gemeinde zustimmt.
- „Nutzung“ ist jetzt standardmäßig an (Rückmeldung: wirkt deutlich besser). Kosten: nur Neufärben der Vertexfarben und ein Neubacken der Geländetextur beim Umschalten, keine Laufzeitkosten pro Bild.

## Etappe 18: Golfplatz
- Rough (Platzfläche), Fairway, Abschlag und Grün haben eigene Klassen (55–57) und Farben je Stil, in Stufen von dunkel nach hell. Auf jedem Grün steht eine Fahne (`golfFlags` in der Szene, Mittelpunkt des Grüns, wie Spielgeräte leicht überhöht).

## Etappe 19: Stil „Foto“
- Neuer Stil auf Basis „Realistisch“ mit natürlicheren Farben, mehr Variation bei Wänden und Dächern, ohne Miniatur-Unschärfe und mit eigenem Licht und Dunst.
- Kein Bildmaterial von außen (öffentliche Variante lädt nichts Fremdes): Realismus kommt aus berechnetem Bodenrauschen (Shader im Geländematerial, Oktaven blenden mit der Entfernung aus) und Ambient Occlusion (GTAO).
- AO nur im Stil „Foto“ und in der Qualitätsstufe „Hoch“ (rendert die Szene zusätzlich für Tiefe und Normalen). Die Auto-Qualität schaltet bei zu niedriger Bildrate herunter und damit AO ab.
- Bodenrauschen wirkt nur mit Geländenetz (echte Daten); ohne Geländenetz (Demo) bleibt der Boden glatt.
- Offen: AO im Browser mit echter GPU prüfen (im Test nur Software-Rendering); Wasseroberfläche und Himmel mit Wolken wären die nächsten Schritte.

## Etappe 20: Wasser und Himmel im Stil „Foto“
- Himmelskuppel (`src/core/sky.js`): Verlauf Horizont → Zenit, Sonnenschein, ziehende Wolken (Rauschen im Shader). Farben folgen Tageszeit und Datum; die Kuppel folgt der Kamera. Wolken bewegen sich nicht bei `prefers-reduced-motion`.
- Wasserglanz im Geländeshader: Wasser wird in der gebackenen Textur an der Palettenfarbe erkannt (kein zusätzlicher Datensatz), dann Himmelsspiegelung nach Fresnel, kleine Wellen (nur nah) und Sonnenglanz. Wirkt nur mit Geländenetz.
- Schalter im Theme: `water`, `clouds`. Nur „Foto“ nutzt sie; die anderen Stile bleiben unverändert.
- Die AO-Passage blendet die Himmelskuppel aus, sonst würde sie als Fläche in Tiefe und Normalen landen.
- Offen: Sonnenglanz auf Wasser und Wolken wurden nur mit Software-Rendering geprüft; Wolkendichte nach Geschmack einstellbar machen (Wetter?).

## Etappe 21: Einrichtungen
- Neue Punktarten `school`, `kindergarten`, `supermarket`, `townhall`, `post`, `bank` in der Ebene „Einrichtungen“ (Seitenleiste, Standard an, Themen Infrastruktur und „In der Nähe“). Eigene Glyphen (Doktorhut, Bauklötze, Einkaufswagen, Amtshaus mit Fahne, Briefumschlag, Euro-Münze), alle selbst gezeichnet.
- Quelle: `amenity=school|kindergarten|townhall|post_office|bank`, `shop=supermarket`. Geldautomaten (`atm`) und Postverteilzentren (`post_depot`) zählen bewusst nicht. Mehrfach kartierte Einrichtungen (Gebäude plus Gelände) werden je Art zusammengefasst, Gebäude zuerst, damit das Symbol über dem Dach schwebt.
- Eigene Punkte der Gemeinde (`places/<id>/pois.json`) können diese Arten ebenfalls verwenden und haben Vorrang.

## Etappe 22: Veröffentlichung
- `npm run pack:gemeinde` baut die öffentliche Variante, lässt `verify-public` laufen und erzeugt `dist/<ort>-gemeinde.zip`. Das Skript packt nur `dist/<ort>/gemeinde` und bricht ab, wenn ein Dateiname nach Feuerwehr oder Hydrant aussieht. Anleitung in `docs/DEPLOY.md`.
- Kein automatischer Upload: Zugangsdaten bleiben außerhalb von Repo und Chat. Ein `deploy`-Skript (rsync/lftp mit Schlüssel) folgt erst, wenn häufig aktualisiert wird.

## Etappe 23: Handy-Layout
- Rückmeldung vom echten Handy: Ebenen-Karte, Legende, Darstellung und Zeitleiste verdeckten rund drei Viertel der Karte.
- Die Ebenen-Karte ist jetzt wie „Darstellung“ ein Knopf (breit ≥ 1000 px offen, sonst zu). Die Legende klappt mit ihr. Zeitleiste und Knöpfe sind kompakter.

## Etappe 24: Sonne und Mond
- Sonnen- und Mondstand, Mondphase sowie Auf- und Untergänge werden **nur berechnet** (Näherungsformeln, Sonne auf Minuten, Mond auf etwa 1°). Es gibt keine Mess- oder Wetterdaten dahinter; das steht auf der Seite „Quellen & Hinweise“ und in der Infokarte. Keine neue Datenquelle, nichts wird nachgeladen.
- Das Mondlicht kommt jetzt aus der echten Mondrichtung und hängt von Phase und Höhe ab. Steht der Mond unter dem Horizont oder ist Neumond, ist die Nacht dunkler als bisher (nur noch Himmelslicht, Fenster und Laternen). Das ist gewollt. Der Mond wirft keine eigenen Schatten (zweite Schattenkarte wäre zu teuer).
- Sonnen- und Mondscheibe sind größer als in echt und stehen für die Anzeige tiefer (0–7°), sonst wären sie im Miniatur-Blickwinkel fast nie zu sehen. Himmelsrichtung, Auf- und Untergang stimmen.
- Rechengrundlage ist die lokale Uhrzeit des Browsers (wie die bisherige Zeitleiste). Für Nutzer außerhalb Österreichs weicht die angezeigte Uhrzeit von der Ortszeit ab; offen, ob die Zeitleiste fest auf Europe/Vienna gestellt werden soll.
- Wetterdaten (GeoSphere Austria) warten, bis der Zugriff auf die Schnittstellen geklärt ist.

## Etappe 24 – Brücken, Tunnel, Fahrbahnbreite, Baumabstand
- **Fahrbahnbreite** (`roadWidth` in `build-data.mjs`): `width`-Tag (2–40 m) → sonst bei Autobahn/Schnellstraße `lanes*3.4+1.2` (4–24 m) → sonst Richtungsfahrbahn (oneway) 9 m, Auffahrt 5,5 m → sonst Klassen-Standard. Grund: Zweibahnige Straßen sind in OSM zwei Linien; zu breite Fahrbahnen überdeckten den Mittelstreifen, Laternen standen scheinbar auf der Fahrbahn.
- **Brücken** werden nicht mehr als Straßenband, sondern als 3D-Deck gebaut (`bridgeDeck`): Höhe aus Geländeprofil zwischen den Endpunkten, Mindestfreihöhe je Klasse, Brüstungen, Dicke 0,9 m.
- **Tunnel** (`tunnel` ≠ no/culvert) werden nicht gezeichnet; stattdessen Portale (`portalGeoms`, Betonrahmen + dunkle Öffnung, Farbe `palette.tunnel`). Bäume/Laternen werden über Tunneln hart blockiert.
- **Baumabstand** zu Straßen: Halbbreite + 2,2 m (vorher + 1,5 m).
- Szene enthält neu `bridges`, `tunnels` (optional im Schema) → `npm run data` muss neu laufen.
- Grenzen: nur mit Demodaten visuell geprüft; mit echten Daten prüft der Nutzer.

## Etappe 25 – Echtdaten-Fixes: Bäume, Brücken, Portale, scharfe Straßen
Anlass: Screenshots mit echten Daten (Leopoldsdorf). Die Fehler waren mit Demodaten nicht sichtbar.
- **Bäume auf Straßen:** Laserscan-Bäume und kartierte Bäume wurden nur gegen "harte" Hindernisse geprüft, Straßen waren weich → Bäume standen auf der Fahrbahn. Jetzt `blocked(x, z, 'core')`: Fahrbahn + 0,8 m (Wege + 0,3 m) sperrt auch sie. Zufallsbäume behalten 2,2 m.
- **Brücken:** Deck ist eine gerade Rampe zwischen den Geländehöhen an den Enden (vorher gewölbt). Brücken < 14 m (`MIN_BRIDGE_LEN`) bleiben flache Straße (Stege, Durchlässe).
- **Tunnelportale:** OSM teilt Tunnel in Stücke; `tunnelPortals()` (scripts/lib/roads.mjs) setzt Portale nur an Enden ohne Nachbarstück. Szene-Feld `portals`. Höhe richtet sich nach dem Gelände über dem Tunnel (`portalHeight`), Rahmen 1 m versenkt.
- **Scharfe Straßen:** Klasse 0/1 ab 6 m Breite werden als Geometrie über dem Gelände gezeichnet (`drape.js`, 5-m-Stützpunkte) statt in die Geländetextur gebacken (bei 1,8 m/Pixel unscharf). Kleinere Straßen bleiben gebacken (Speicher/Handy).
- **Modularisierung:** `classes.js` (Klassen-IDs), `structures.js` (Brücken/Portale), `drape.js`, `scripts/lib/roads.mjs`; `world.js` wird kleiner. Regel: Dateien ≈ 300 Zeilen, früher teilen.
- **Kamera per URL:** `?cam=x,z[,Abstand]` (nur Zahlen) – für Tests und teilbare Ansichten.
- Grenzen: Portale sind einfache Rahmen ohne Flügelmauern; Einschnitte des Geländes werden nicht nachmodelliert.

## Etappe 25 – Kompass: exakt nach Norden
Der Klick lief schon, drehte aber über eine lineare Vektor-Überblendung (bei großen Drehungen kollabiert der Abstand) und der Restschwung der Mausdämpfung verschob die Ansicht danach um einige Grad. Jetzt: Drehung des Azimuts auf kürzestem Weg (Abstand und Neigung bleiben), Dämpfung wird beim Klick geleert. Geprüft: Abweichung < 0,05° nach kleiner und großer Drehung.

## Etappe 26 – Neuigkeiten-Seite
- Besucher erfahren auf `neues.<sprache>.html` in einfachen Worten, was sich verbessert hat. Technisch bleibt `CHANGELOG.md` (je Etappe eine Zeile), die Artikel stehen getrennt in `news/*.md`, weil Besucher andere Worte brauchen als Entwickler und nicht jede Etappe eine Nachricht ist (z. B. Etappe 22).
- Statisch wie die Quellenseite: kein Server, kein CMS, kein JavaScript nötig. Ein Artikel ist eine Markdown-Datei mit kleinem Kopf (`titel`, `datum`, `etappen`, optional `varianten`, `orte`). Anleitung: `news/README.md`.
- Sicherheit: nur ein kleiner Markdown-Ausschnitt, alles wird maskiert, Links nur http(s) oder relativ ins Modell. Interne Artikel nur mit `varianten: feuerwehr`; jede Sprachfassung muss die Variante freigeben. `verify-public` läuft nach dem Bau der Neuigkeiten.
- Englisch ist optional; fehlt die Übersetzung, erscheint der deutsche Text mit Hinweis.
- Offen: RSS/Atom-Feed, „Neu“-Hinweis im Modell selbst.

## Etappe 27 – Stil „Foto“ als Start, Schnellwahl, Anpassung an das Gerät
- Gemeinde startet mit „Foto“ (`place.json` → `gemeinde.theme`), Feuerwehr bleibt bei „Einsatz“.
- Schnellwahl: je Stil ein selbst gezeichnetes Symbol in der Kopfleiste, nur ab 1000 px Breite; schmal bleibt das Auswahlfeld unter „Darstellung“. Beide bleiben synchron.
- Ein Stil kann einen leichteren Ersatz nennen (`fallback` in `themes.js`, derzeit nur Foto → Realistisch).
  - **Beim Start:** Software-Grafik (SwiftShader, llvmpipe …), kein WebGL 2, Texturen < 4096 px oder `navigator.deviceMemory` < 4 GB → gleich der Ersatzstil.
  - **Im Betrieb:** Reihenfolge bei < 30 Bildern/s: Hoch → Mittel → Ersatzstil → Niedrig. Schatten sind für den Eindruck wichtiger als Wolken, darum kommt der Stilwechsel vor „Niedrig“.
  - Nur bei Qualität „Auto“, immer mit Hinweis und Knopf „Trotzdem …“. Wer selbst einen Stil wählt oder „Trotzdem“ drückt, bekommt keinen automatischen Wechsel mehr. Der automatische Wechsel steht nicht in der URL, nichts wird gespeichert.
- Logik in `src/core/quality.js` (`weakDevice`, `nextStep`), Tests in `tests/quality.test.mjs`. Im Test mit SwiftShader (Headless-Chrome) greift der Startwechsel wie erwartet.
- **Startzeit 12:00** statt aktueller Uhrzeit: Am Abend wirkte der erste Eindruck sonst dunkel. Datum bleibt heute; `?t=HH:MM` gibt eine andere Uhrzeit vor.
- **Neuigkeiten in der Seitenleiste:** `build-news` schreibt zusätzlich `news.<sprache>.json` (nur id, Titel, Datum der neuesten 3, je Variante gefiltert). Das Modell lädt die Datei vom eigenen Server; fehlt sie (Entwicklungsmodus), steht nur der Link „Alle Neuigkeiten“ da.

- **Symbole auf der Neuigkeiten-Seite:** je Artikel ein selbst gezeichnetes Symbol (Kopfzeile `symbol:`, Liste in `scripts/lib/news.mjs` → `NEWS_ICONS`). Unbekannte Symbole brechen den Build ab, damit Tippfehler auffallen.

## Etappe 28 – Oberfläche: Handy-Layout, Zoom, Kontrast, Touch-Ziele (Design-Audit)
Anlass: Audit der Oberfläche nach dem Muster des Skills „Impeccable“ (nur Anleitungen gelesen, kein Programm ausgeführt; Messung per Headless-Browser und Quelltext). Nur Oberfläche (`style.css`, `ui.js`, HTML, Sprachdateien), das 3D-Modell bleibt unberührt.
- **Hinweisbalken** (`.notice`) am Handy über die volle Breite statt schmaler Spalte.
- **Quellenzeile** (Pflichtangabe) wird am Handy nicht mehr von der Zeitleiste überdeckt: Zeitleiste, „Darstellung“ und Infokarte rücken nach oben.
- **Seitenzoom erlaubt:** `maximum-scale=1` entfernt (WCAG 1.4.4). Die Karte steuert ihre Gesten selbst (`touch-action: none` am Canvas), die Oberfläche hat `touch-action: manipulation` (kein Doppeltipp-Zoom).
- **Kontrast:** `--muted` hell von #7a7466 auf #645d4f (4,3:1 → 6,0:1 auf der Karte, 5,2:1 auf Papier).
- **Touch-Ziele** ≥ 44 px bei `pointer: coarse` (Knöpfe, Themen, Chips, Zeitregler 32 px hoch, Schließen, Suchfeld, Links der Quellenzeile über vergrößerte Trefferfläche). Am Desktop bleibt es kompakt.
- **Struktur:** `<main id="app">` und `<h1>` (vorher `<b>`) für Screenreader.
- **Suchfeld** am Handy mit kurzem Platzhalter (`ui.searchShort`).
- Offen (P3): `prefers-reduced-motion` für Zeitraffer, Wolken und Wasser; Legende nur über Farbe.
- Grenzen: Gemessen im Headless-Browser (Software-Grafik); echtes Handy prüft der Nutzer. Der Hinweisbalken überdeckt kurzzeitig Ebenen-Knopf und Kompass, bis er geschlossen wird.
- **Fehler „Neuigkeiten öffnet die Startseite“ (Entwicklungsserver):** `neues.*.html`, `quellen.*.html` und `news.*.json` entstehen nur beim Build; `npm run dev:*` fiel darum auf die Startseite zurück. Jetzt erzeugt `vite.config.js` (Plugin `static-pages-dev`) sie bei Bedarf frisch nach `node_modules/.cache/leo-pages/` (`OUT_DIR` in `build-news.mjs`/`build-sources.mjs`). Im Build und auf dem Webspace war nichts falsch.

## Etappe 29 – Neuigkeiten- und Quellenseite neu gestaltet
- Ein gemeinsamer Rahmen für beide statischen Seiten (`scripts/lib/page-shell.mjs`) statt zweimal eigenem CSS: Kopf mit Ortsname, Symbol, Kurztext, Reitern („Neuigkeiten“ / „Quellen & Hinweise“), Sprachwechsel und einer kleinen Ortssilhouette. Die Silhouette ist ein selbst erzeugtes SVG (fester Zufallswert, also immer gleich), keine Bilddatei, nichts wird geladen.
- Neuigkeiten: nach Tagen gruppiert, als Zeitleiste mit Symbol je Artikel; der neueste trägt „Neu“. Links ins Modell (`./?…`) erscheinen als Knopf. Überschriften: h1 Seite, h2 Tag, h3 Artikel, h4 Zwischentitel im Artikel.
- Quellen: je Abschnitt eine Karte mit Symbol; interner Feuerwehr-Hinweis als eigene Karte (nur Feuerwehr-Build).
- Farben wie im Modell (Papier, Ziegelrot), Hell/Dunkel nach System oder `?ui=`, Druckansicht ohne Navigation und Silhouette, „Zum Inhalt springen“-Link, Touch-Ziele ≥ 44 px.
- Grenzen: `?ui=light|dark` wird über die Reiter nicht weitergereicht.
- **Sirenen-Symbol steckte im Dach:** Nur ausgewählte Punktarten (`ROOF_KINDS`) wurden über die Dachhöhe gehoben, `siren` fehlte. Jetzt gilt es für jeden Punkt, der in einem Gebäudegrundriss liegt (`roofHeightAt` in `build-data.mjs`). Wirkt nach `npm run data`.

## Etappe 30 – Handy kompakter
Anlass: Screenshot der Live-Seite am Handy: Themenleiste überdeckte die Zeitleiste, Zeitleiste war zweizeilig.
- Zeitleiste einzeilig (Abspielen, Regler, Uhrzeit, Himmel, kleines Datumsfeld), Höhe ca. 58 statt ca. 150 px; Knöpfe 40 px (Touch-Ziel bleibt über 24 px).
- Themenleiste, Auge und Kompass rücken enger, die Themenleiste wird auf den freien Platz begrenzt und scrollt sonst. Bei Höhe ≤ 640 px entfallen Kompass und Auge.
- Quellenzeile 10 px, „Darstellung“ und Infokarte rücken näher an die Zeitleiste; der Hinweisbalken lässt die rechte Spalte frei.
- ≤ 380 px: schmalere DE/EN-Knöpfe, damit das Suchfeld nicht abgeschnitten wird. Geprüft bei 360×640, 390×844 (Headless, Software-Grafik).
- **Windrose (Etappe 30):** Knopf links neben dem Nordpfeil öffnet ein rundes Fenster mit 16 Himmelsrichtungen (Haupt-, Neben- und Zwischenrichtungen). Klick → Rose schließt sich (auch Escape, Klick daneben), die Kamera fliegt (2,2 s) an den Kartenrand in dieser Richtung (90 % des Wegs zum Rand) und blickt auf den Ortsmittelpunkt; „aus Norden“ = Kamera nördlich, Blick nach Süden. Höhe flach (150–450 m, nie im Gelände). Rechnung in `src/core/windrose.js` (rein, 6 Tests), Oberfläche in `src/core/windrose-ui.js`, Anbindung in `app.js` (`tween.pose`). Texte `rose.*`/`rosef.*` in de/en. Kein Speichern im Browser.

## Etappe 31 – Tunnelportale ohne freistehende Blöcke
Problem: Das Portal war ein Block, dessen Höhe für Überhöhung 1× berechnet wurde; bei 2× Überhöhung stand er klein vor einem doppelt so hohen Hang bzw. ragte frei aus flachem Gelände.
- Neues Modul `src/core/portals.js` (rein, 5 Tests): Stirnwand mit Flügelmauern (6 m je Seite, laufen zum Boden aus), Sturz, dunkle Öffnung mit Laibung und ein **Erdhügel** (18 m), der von der Wandoberkante sanft ins Gelände ausläuft. Jeder Vertex hat `y0` und `ref` (Gelände), daher passt es bei jeder Überhöhung.
- **Flache Tunnel** (Gelände über der ganzen Kette schwankt < 2 m, z. B. Unterführungen unter Bahn oder Straße) bekommen kein Portal und werden als normale Straße gezeichnet (`tunnelPlan`). Bei den echten Daten sind das etwa 12 der 22 Portale.
- Alte Funktionen `portalGeoms`/`portalHeight` entfernt. `?cam=x,z,Abstand,Peilung` für Ansichten aus einer Richtung.
- Grenzen: Der Erdhügel ist einfarbig (Klasse „Grün“) und passt nicht immer zur Geländefarbe; kein echter Geländeeinschnitt (das Geländemodell mit 8 m Raster kennt keinen); Straße im Tunnel bleibt unsichtbar.

## Etappe 32 – Straßen-Darstellung wählbar (gebacken oder Geometrie)
Wunsch: für größere Orte beide Varianten zur Verfügung haben.
- `place.json` → `"render": { "roads": "auto" }` (auch je Variante unter `gemeinde`/`feuerwehr`), zum Testen `?roads=…` in der Adresszeile:
  - `baked` alles in die Geländetextur gebacken (wenigster Speicher; ~1,8 m/Pixel, Ränder leicht unscharf),
  - `major` nur große Straßen (Klasse 0/1, ab 6 m) als Geometrie (Stand bis Etappe 31),
  - `all` alle Fahrstraßen (Klasse 0–2) als Geometrie, Fußwege bleiben gebacken,
  - `auto` bis 250 km Straßenlänge `all`, darüber `major`. Leopoldsdorf hat 139,5 km → `all`.
- Neues in `src/core/drape.js` (`resolveRoadMode`, `roadLengthKm`, `isDraped(r, mode)`, 4 Tests). Gezeichnete Bänder haben eine **eigene Mesh ohne Schattenwurf** (spart Schattenpass) und liegen nach Klasse gestaffelt (0,45 − 0,05·k m), damit sich Kreuzungen nicht überlagern. Ebene „Straßen & Gleise“ schaltet beide.
- Messung (Aufbau in Node, echte Daten, ohne Instanzen): baked 627 k, major 699 k, all 743 k Vertices; +18 % gegenüber baked, Aufbau 0,4–0,5 s. Bildrate auf echter Grafik nicht gemessen (Headless hat nur Software-Grafik).
- Offen: Mittellinien/Randstreifen und Gehsteige als zusätzliche Bänder (Qualitätsstufen); Qualitätsstufe „Niedrig“ könnte `major` erzwingen.

## Etappe 33 – Artefakte an gezeichneten Straßen
Anlass: Screenshots mit gezackten Rändern, dunklen Flecken und Querstreifen auf den neuen Straßenbändern.
Ursache: Das Band folgte der glatten (bilinearen) Höhenfläche, das gezeichnete Geländenetz besteht aber aus Dreiecken (8-m-Raster, Diagonale fest) und ragt bei Überhöhung 2× dazwischen durch das Band. Dazu können überlappende Straßen derselben Klasse exakt gleich hoch liegen (Z-Kampf).
- `makeMeshHeightAt` (`terrain.js`): Höhe exakt auf dem Dreiecksnetz; Straßenbänder und flache Tunnel nehmen diese Höhe (1 Test).
- Stücke 4 m statt 5 m; Material mit `polygonOffset` (-2/-2) gegen Tiefenfehler; je Straße ein Versatz von 0–4 cm gegen Z-Kampf.
- Nicht geändert: gezackte **Schattenränder** kommen von der Auflösung der Schattenkarte (Qualitätsstufe); das ist kein Straßenfehler.

## Etappe 34 – Straßenbänder: Gelände ragte noch durch
Anlass: Screenshot (`?roads=all`, Stil Foto) mit hellen Flecken in der Fahrbahn. Ursache: Das Band hatte nur links und rechts Stützpunkte; liegt dazwischen eine Geländekante, ragt das Netz mittig heraus.
- Band quer geteilt (`acrossFor`, ≤ 3 m), längs alle 3 m, Höhe über dem Gelände 0,70 m (vorher 0,45).
- **Messung statt Augenmaß** (Node, echte Daten, Überhöhung 2×): Anteil der Probepunkte, an denen das Gelände über dem Band liegt: Etappe 33 0,77 % (Fehler bis 1,52 m) → jetzt 0,00 % (11 von 1 Mio., bis 0,22 m).
- Kosten: gezeichnete Dreiecke gesamt 209 k (`baked`) → 353 k (`all`), also +69 %. Wer das nicht will: `"roads": "major"` in `place.json`.
- Verworfen: senkrechte Randschürze gegen den Spalt unter dem Band (+125 k Dreiecke); bei sehr flachem Blick kann man unter den Rand sehen.

## Etappe 35 – Bäume nicht im Bach
Anlass: Screenshot, Baumstämme stehen im Bach. Ursache: Bachlinien (`waterway`) waren nur „weich“ gesperrt (Zufallsbäume), Laserbäume und kartierte Bäume prüfen nur harte Hindernisse und Fahrbahnkerne – Bäche hatten keinen Kern. Jetzt `core = Breite/2 + 1,2 m` auch für Bäche (`build-data.mjs`). Wasserflächen waren schon hart gesperrt (in den echten Daten 0 Bäume darin). Wirkt nach `npm run data`; in der alten Szene stehen 185 von 16 281 Bäumen im Bachkern und fallen dann weg.

## Etappe 36 – Bäche als scharfes Band
Anlass: Screenshot, Bach „in Wellenform“. Ursache: Bäche sind 1,5–2,5 m breit, die Geländetextur hat ~1,8 m pro Pixel – die Breite schwankt je nach Lage zum Pixelraster, es entstehen wellige Schlieren (auch mit 4-fach Kantenglättung).
- Bei `render.roads` ≠ `baked` werden Bäche wie Straßen als Band auf dem Gelände gezeichnet (min. 2,4 m breit, 0,30 m über dem Gelände, unter den Straßenbändern, eigene Mesh `streamMesh`, folgt dem Geländenetz). Ebene „Gewässer“ schaltet Fläche und Bach gemeinsam. Mit `baked` bleibt alles wie bisher.
- Grenzen: Bach ist ein flaches blaues Band (kein Wasserglanz wie bei Wasserflächen) und hat Knicke an den Stützpunkten der OSM-Linie (keine Glättung).

## Etappe 37 – Bachbett: Bäche fließen in einer Mulde
Wunsch: Der Bach soll in seinem Bett durch das Gelände fließen.
- Neues Modul `src/core/channels.js` (`carveChannels`, 3 Tests): Beim Aufbau des Geländes (Hook `carve` in `createTerrain`) wird das Höhenraster entlang der Bachlinien abgesenkt – bis 1,2 m (bei Überhöhung 2× bis 2,4 m), Profil glatt über 9 m je Seite. Das Raster hat 8 m Auflösung, die Mulde ist deshalb breiter als der Bach (ca. 10–18 m). Gebäude, Bäume und Straßenbänder folgen dem veränderten Gelände automatisch, weil alle über `heightAt` gehen.
- Keine Mulde in der Nähe von Straßen (Klasse 0–2) und Brücken (3 m frei, bis 11 m Übergang), damit Fahrbahnen keine Dellen bekommen.
- Höhen dürfen jetzt unter 0 sinken (Bäche liegen oft an den tiefsten Stellen); die Grundfläche (`ground`) liegt dafür bei Bachbetten auf −3 m statt −0,3 m.
- Nur aktiv bei `render.roads` ≠ `baked` (dann sind Bäche Bänder).
- Grenzen: Das Bett ist flach und breit, nicht scharf eingeschnitten (grobes Raster). Ein steiles Ufer bräuchte ein feineres Netz entlang der Bäche. Wasserflächen (Teiche) werden nicht eingetieft.

## Etappe 38 – Bachbett: Bach fließt nie bergauf
Fehler aus Etappe 37 (Nutzer): An einer Straße sah der Bach aus, als flösse er erst bergauf und dann wieder bergab; zusätzlich Artefakte.
- Ursache: Das Wasserband folgte dem Geländenetz (+0,3 m). Am Straßendamm steigt das Netz, also stieg auch das Wasser.
- `channels.js` neu: `bedProfile` bestimmt eine **Sohle, die in Fließrichtung nie ansteigt** (laufendes Minimum, mindestens 0,2 ‰ Gefälle, höchstens 2 m unter dem Gelände; zeigt die OSM-Linie bergauf, wird sie umgekehrt gelesen). `carveChannels` senkt das Raster auf Sohle − 1,2 m ab (Böschung über 12 m); `bedAt(x,z)` liefert die Sohle, das Wasserband liegt 0,1 m darüber.
- An Querungen (Bach × Straße/Brücke, `findCrossings`) wird im Umkreis von 6 m nicht abgesenkt, Übergang bis 14 m. Das Wasser liegt dort unter dem Straßendamm („Durchlass“). Parallele Straßen schränken nichts mehr ein (vorher: jede Straße Klasse ≤ 2 in der Nähe).
- Prüfung mit den echten Daten (`scene.json` alt): 0 Anstiege der Sohle bei beiden langen Bächen; 65 Tests grün. Nur Headless-Screenshots, keine echte GPU. Raster 8 m: Mulde breit und weich, kein scharfes Bett.
- Nachtrag 38 (Nutzerhinweis: Bach lief über die Straße): Die Durchlass-Regel galt nur für Straßen der Klasse ≤ 2. Kleinere Straßen wurden an Querungen mit abgesenkt, das Wasser lag dann in der Fahrbahn. Jetzt zählen alle Straßen und Brücken (`world.js`); parallele Straßen beeinflussen die Mulde weiterhin nicht.

## Etappe 39 – Kreuzungsbericht und OSM-Darstellungsregeln
- `npm run crossings` (`scripts/crossings-report.mjs`, Logik in `scripts/lib/crossings.mjs`, 4 Tests): listet Kreuzungen Bach × Straße/Gleis mit Einordnung Brücke / Rohr / Furt / widersprüchliche layer / ungeklärt und OSM-Links.
- `docs/OSM-DARSTELLUNG.md`: wie OSM Kreuzungen beschreibt, wie OSM2World & Co. es lösen, Liste weiterer Darstellungsregeln, Aufbau der Ortsbibliothek. Noch keine Änderung am Modell selbst – erst die echten Zahlen des Nutzers abwarten.

## Etappe 40 – Kreuzungen aus OSM, kurze Brücken, Rohr-Eingänge
- Anlass: `npm run crossings` zeigte für Leopoldsdorf 13 Kreuzungen, alle eindeutig getaggt (10 Brücken, 3 Rohre). Das Modell soll das nutzen statt zu raten.
- `build-data`: `findCrossings` über die Roh-OSM-Daten; Straßen mit `bridge=*`, die einen Bach kreuzen, werden ab 4 m als Deck gezeichnet (vorher ab 14 m). Neu in der Szene: `crossings`, `culvertMouths`; Wasserwege mit `tunnel=culvert` werden nicht mehr als Bach gezeichnet, sondern liefern Mündungen.
- `culverts.js` (neu): Stirnwand + dunkle Öffnung, Fuß an der Sohle. `channels.js`: Optionen `cross` (Durchlass-Punkte aus OSM) und `mouths` (Gelände hinter der Mündung nicht absenken).
- Grenzen: Unter kurzen Brücken bleibt das Gelände (Bach dort verdeckt, Deck mit Brüstung darüber); Furten nur erkannt, nicht gezeichnet; nur Headless-Screenshot mit künstlich eingesetzter Mündung geprüft, weil die echte Szene erst mit `npm run data` beim Nutzer entsteht.

## Etappe 41 – Brücken sitzen bündig, Straßenenden geschlossen
Nutzerbericht (Screenshots mit Überhöhung 2× und 1×): Brücke „hängt schief“, an den Straßen fehlen Ecken.
- Überhöhung als Ursache geprüft und ausgeschlossen: an den Echtdaten liegt das Deck bei 1× und 2× gleich weit (≥ 0,5 m) über dem Gelände, Versatz zur Straße ≈ 0,1 m.
- Ursache 1: Die Bachmulde (12 m je Seite) senkte auch die Zufahrtsstraßen vor der Brücke ab, das Deck blieb oben. Jetzt bleibt der **Straßenkorridor** (halbe Breite + 2,5 m, 4 m Übergang) bis 22 m von jeder Querung unverändert (`channels.js`, Test).
- Ursache 2: Deck und Straßenband verwendeten verschiedene Höhen. Jetzt nutzt das Deck die Netzhöhe wie die Bänder, und es beginnt mit demselben Versatz (`0,7 − 0,05·Klasse`).
- Fehlende Ecken: Straßenbänder enden stumpf, an Kreuzungen und Knicken blieben Keile. Neu: **runde Kappen** (`disc`) an jedem Bandende (+17 k Dreiecke bei „alle Straßen“, ≈ +5 %). An Brücken 3 cm tiefer, damit das Deck oben liegt.
- Offen: Wo eine Brücke gegenüber der Straße abknickt, bleibt das Deck gerade; echte Prüfung nur mit den Daten des Nutzers.

## Etappe 42 – Start mit Natürlich (1×), Laserhöhen prüfen
- Standard-Überhöhung ist jetzt 1× („Natürlich“); 2× und 3× bleiben wählbar (`?relief=2`).
- Nutzerbericht: Gebäudehöhen stimmen teilweise nicht. Analyse an der Echtszene (4891 Gebäude mit Laserhöhe): **659 (13 %) liegen genau auf der Untergrenze 2,5 m**, darunter 124 Häuser > 80 m² und 102 Gebäude mit ≥ 2 Stockwerken (Median Haus 5 m, aber Apartmenthaus mit 3 Stockwerken 2,5 m). Umgekehrt messen 27 Kleingebäude (< 60 m²) über 7 m (Bäume über dem Dach).
- `scripts/lib/heights-check.mjs` (4 Tests): drei Regeln – Untergrenze bei großem Haus/Stockwerken, Widerspruch zu `building:levels` (> 3 m), Kleingebäude > 7 m. Trifft eine zu, gilt die **OSM-Schätzung** statt des Laserwerts (`e = 1`, Dach flach). Bei den Echtdaten betrifft das ≈ 477 Gebäude (10 %).
- Offen/Grenze: Die Ursache der Untergrenze ist nicht geklärt (DSM/DTM-Kachel veraltet? Neubauten?). Die Schätzung (Haus ≈ 7 m) ist ein Kompromiss. Der Datenbau meldet die Zahl der ersetzten Höhen; zur Ursachenforschung bräuchte ich Adressen betroffener Gebäude.

## Etappe 43 – Ereignisse mit Zeitraum (Weihnachtsbaum, Silvesterfeuerwerk)
Wunsch des Nutzers: zu Weihnachten ein beleuchteter Christbaum, zu Neujahr ein Feuerwerk – allgemein Objekte, die nur eine Zeit lang zu sehen sind.
- **Eine Datei je Ort** (`places/<ort>/events.json`) mit festen Zeiträumen samt Jahreszahl statt „jährlich wiederkehrend“: man sieht auf einen Blick, was wann läuft, alte Einträge stören nicht. Wiederkehrende Regeln können später dazukommen.
- **Wanduhr statt Zeitzonen:** Ereigniszeiten sind österreichische Ortszeit und werden mit der Anzeige der Zeitleiste verglichen (`modelMinutes`). Das ist unabhängig von der Zeitzone des Browsers und funktioniert auch beim Vor- und Zurückschieben. Der offene Punkt „Zeitleiste rechnet mit Browser-Uhr“ bleibt für Sonne/Mond bestehen.
- **Prüfung beim Build** (`vite.config.js` ruft `parseEvents`): ein Tippfehler bricht den Build mit deutscher Meldung ab, statt still nichts anzuzeigen. Der Client bekommt nur die Einträge seiner Variante (`__PLACE__.events`). Die Datei enthält nur öffentliche Angaben; `verify-public` bleibt unverändert.
- **Bausteine nur bei Bedarf** (dynamischer Import, eigene Pakete je ~4 kB): außerhalb der Saison wird kein Christbaum- oder Feuerwerkscode geladen.
- **Christbaum:** ein Netz (Kegelstufen, Stern, Kugeln, Vertexfarben, Lambert, wirft Schatten), Lichter als ein Punkte-Objekt (additiv, Funkeln 0,25–0,75 Hz), Bodenschein als additive Fläche statt PointLight – ein zusätzliches Licht würde alle Materialien neu übersetzen lassen. Die Farben des Schmucks stehen im Modul, nicht im Theme: Festschmuck soll in jedem Stil gleich aussehen.
- **Feuerwerk:** zustandslose Teilchen im Shader (Startzeit, Geschwindigkeit, Luftwiderstand, Schwerkraft), Ringspeicher mit Teil-Uploads (`addUpdateRange`). Zeitplan aus der Zeitleiste (`fireworkRate`), Animation in echter Zeit. Kein Ton, höchstens 2 Blitze/s (Lichtempfindlichkeit), bei „Bewegung reduzieren“ aus, Funkenzahl je Qualitätsstufe.
- **Knopf „Jetzt ansehen“** am Feuerwerkstag: Das Modell startet um 12:00; ohne Knopf müsste man die Zeitleiste selbst auf Mitternacht ziehen.
- **Nachtrag (Nutzerwunsch):** Baum 4× größer (64 m, `hoehe` bis 80 m erlaubt), bis 7.1.; Lauflichter (drei Lichtwellen, eine Runde ≈ 8 s, im Shader über `along`), tagsüber schwach sichtbar; fünfzackiger Stern dreht sich (≈ 7 s/Umdrehung) und sprüht Funken (`stern.js`, zustandslose Endlosschleife ohne Uploads). 64 m ist bewusst überhöht – Festschmuck soll aus der Übersicht erkennbar sein.
- **Test-Standort:** Der Baum steht vorerst auf dem Feld bei 48.110852, 16.391940 (Wunsch des Nutzers zum Testen). Den echten Standort trägt die Gemeinde in `events.json` ein.
- Grenzen: nur mit Software-Grafik (Headless) geprüft, nicht auf echter GPU oder am Handy; Größen (Baum 16 m, Feuerwerk 110–190 m Höhe) sind Schätzwerte für die Lesbarkeit im Miniaturmaßstab.

## Etappe 44 – Name „Unser Leopoldsdorf“
- Die Gemeinde-Version heißt „Unser Leopoldsdorf“ (Wunsch des Nutzers). „Little Leopoldsdorf“ lehnte sich zu stark an „Little Graz“ an; der neue Name ist eigenständig und stellt die Bürger in den Mittelpunkt. Er gilt in beiden Sprachen (Eigenname).
- Die Feuerwehr-Version heißt weiter „Ortsmodell Leopoldsdorf“, damit man die beiden nicht verwechselt.
- Geändert wird nur `gemeinde.title` in `places/leopoldsdorf/place.json`; Kopfleiste, Browser-Tab, Neuigkeiten- und Quellenseite übernehmen ihn von dort.

## Etappe 45 – Christkind
Wunsch des Nutzers: ein leuchtendes Christkind, das animiert von Haus zu Haus fliegt und Geschenke abwirft; Häuser per Zufall.
- **Neuer Baustein** `christkind` im bestehenden Ereignis-System (Etappe 43), konfiguriert in `events.json`, ohne `ort`. Aufgeteilt in Figur (`christkind-figur.js`), Glitzerspur (`christkind-spur.js`), Geschenke (`geschenke.js`) und Flugsteuerung (`christkind.js`).
- **Ziele:** nur Wohnhäuser aus `data.buildings` (Kategorie `l`), damit keine Geschenke auf Kirche, Feuerwehrhaus oder Garagen fallen. Zufällig, 80–450 m entfernt (sichtbare, nicht endlos lange Flüge), nicht eines der letzten 12. `Math.random`, nicht gespeichert – bei jedem Besuch eine andere Route. Ein Geschenk auf einem Dach sagt nichts über die Bewohner; die Infokarte nennt die Häuser „zufällig gewählt“.
- **Flug:** sanftes Anfahren/Abbremsen, Bogen über die Dächer (18 m + 6 % der Strecke), 24 m/s, 1,4 s Schweben, Geschenk fällt mit Schwerkraft auf die Dachoberkante (tiefster Geländepunkt + Gebäudehöhe, wie `world.js`), bleibt 25 s, höchstens 10 gleichzeitig. Die Flugbahn weicht dem Christbaum nicht aus.
- **Figur** 7 m hoch (bewusst übergroß wie der Baum), leuchtet selbst (emissive, nachts stärker) plus weicher Schein. Spur als Ringspeicher mit Teil-Uploads.
- **Bewegung reduzieren:** kein Flug, keine Geschenke, keine Spur, Flügel still.
- Grenzen: mit Demodaten und Software-Grafik geprüft. Bei großem Abstand ist die Figur klein; eine Funktion „Christkind folgen“ wäre ein möglicher nächster Schritt.

## Etappe 46 – Ereignisse leichter finden
Rückmeldung des Nutzers: Christkind nicht gefunden; Feuerwerk erschien nicht, als er den 31.12. wählte (die Zeitleiste stand auf 11 Uhr, das Feuerwerk lief nur 23:30–0:45).
- **Feuerwerk über mehrere Abende** (Wunsch: 30.12.–2.1.): `fireworkRate` liefert im ganzen Zeitraum eine Grundrate (0,3/s) und um das Finale die bekannte Kurve; der Baustein lässt nur bei Dunkelheit Raketen steigen (Nachtfaktor aus dem Sonnenstand). Bei Tag gäbe ein Feuerwerk im Miniaturmaßstab kein Bild.
- **Hinweis beim Start** jedes Ereignisses mit Hinweis (Christkind, Feuerwerk) statt nur am echten Kalendertag: Er erscheint auch, wenn man die Zeitleiste in den Zeitraum schiebt, je Ereignis einmal pro Besuch. Logik in `events/ui.js`, damit `app.js` nicht weiter wächst.
- **„Christkind folgen“:** Die Kamera zieht weich hinter der Figur her und zoomt auf ~170 m; jede Mausbewegung (`controls` „start“) beendet das Folgen. Figur 10 m statt 7 m, Schein größer.
- **Dev-Server** startet bei Änderungen an `events.json`/`place.json` neu – vorher wurden sie nur beim Start gelesen, was beim Ausprobieren verwirrt.
- Christkind jetzt 14.–25.12. (Wunsch des Nutzers).

## Etappe 47 – Christkind zu sich schicken
Wunsch des Nutzers: Icon zum Verfolgen; das Christkind soll per Klick zur GPS-Position fliegen (wenn in Leopoldsdorf), ein Geschenk abwerfen und dann wieder zufällig fliegen. Frage: GPS oder Adresssuche? → **Beides**:
- **Standort (Geolocation):** schnell für Einheimische am Handy. Abfrage nur nach Klick, Ergebnis nur im Browser verwendet, nicht gesendet, nicht gespeichert (Regel 4 bleibt eingehalten). Nur innerhalb des Ausschnitts (`world.bounds`), sonst Hinweis auf die Adresssuche. Braucht HTTPS (localhost geht).
- **Infokarte/Adresssuche:** funktioniert für alle (auch ohne Standortfreigabe, am PC, für Verwandte anderswo): Adresse suchen → „Christkind hierher schicken“. Dafür kann `ui.showInfo` jetzt Knöpfe (`actions`) anzeigen; Beschriftung als `textContent`.
- **Ziel:** beim Standort das nächste Wohnhaus im Umkreis von 30 m (Geschenk aufs Dach), sonst der Boden; bei der Infokarte genau dieses Gebäude (jede Art). Danach geht der Zufallsflug weiter.
- Geschenke landen jetzt auf dem First (`h + rr`), vorher auf der Traufe (sanken bei Satteldächern ein).
- Hinweis für die Veröffentlichung: Die Datenschutzerklärung der Gemeinde sollte erwähnen, dass die Standortabfrage freiwillig ist und nur im Browser bleibt. (Überholt, siehe Etappe 50.)

## Etappe 48 – Christkind: Feinschliff nach erstem Test auf dem Handy
Rückmeldung des Nutzers nach der Veröffentlichung (0.10.0, Handy):
- Nach „Christkind hierher schicken“ schließt die Infokarte (und die Gebäudemarkierung), sonst verdeckt sie am Handy den Flug.
- **Folgen von hinten** und mit mehr Abstand: Die Kamera gleitet an einen Punkt 190 m hinter (entgegen der Flugrichtung, `heading`) und 125 m über der Figur; Ziel und Kamera werden getrennt weich nachgezogen, so schwenkt die Ansicht bei jedem neuen Ziel sanft herum. Vorher: fester Blickwinkel, 170 m.
- Meldung bei Standort außerhalb: „Ihr Standort liegt nicht innerhalb von {Ort}“ (Ortsname aus `scene.json`).

## Etappe 49 – Runde Knöpfe oben rechts
Rückmeldung des Nutzers: am Handy fehlen Nordpfeil und Auge, am Desktop die Windrose.
- **Desktop:** Der Christkind-Knopf (Etappe 47) lag auf `right: 72px` – genau über der Windrose (Etappe 30). Jetzt links daneben (14 + 2 × 56 px).
- **Handy:** Seit Etappe 30 wurden Nordpfeil und Auge bei einer Höhe ≤ 640 px ausgeblendet (gedacht für Querformat). Handys im Hochformat erreichen mit Adress- und Navigationsleiste aber oft genau diese Höhe, daher fehlten sie. Statt auszublenden stehen in niedrigen Ansichten jetzt alle runden Knöpfe in einer Reihe (Nordpfeil, Windrose, Auge, Christkind), die Themenleiste rückt darunter. In höheren Ansichten: Reihe Nordpfeil, Windrose, Christkind; Auge darunter.
- Geprüft per Playwright bei 1280×760, 412×640, 412×800 und 800×400: keine Überlappungen.

## Etappe 50 – Ohne Standortabfrage, „Fehler melden“ per E-Mail
- **Geolocation entfernt.** Entscheidung des Nutzers (14.12.2026): Wenn die Standortabfrage eine Datenschutzerklärung braucht, kommt sie raus. Das Modell wird vorerst auf der privaten Website des Nutzers veröffentlicht (22.12.2026), dort soll keine eigene Erklärung dafür nötig sein. Viel geht dabei nicht verloren: Über die Adresssuche und „Christkind hierher schicken“ kommt das Geschenk genauso ans eigene Haus, und das klappt auch am PC und ohne HTTPS. Der Menüpunkt heißt jetzt „Geschenk zu meiner Adresse“ und öffnet die Suche.
- **„Fehler melden“** wie am 12.12. entschieden nur per `mailto:` (kein Formular, keine Cookies). Adresse in `place.json` unter `<variante>.ui.fehlerMelden` (derzeit nur Gemeinde: merlin@phase-2.info); leer oder ungültig = kein Link. Fußzeile: allgemeiner Betreff. Infokarte: Betreff mit Name/Adresse des Gebäudes, Text mit OSM-Link, damit die Meldung eindeutig ist. `mailto:`-Links öffnen ohne neuen Tab.

## Etappe 51 – Christkind: lange Strecken schneller
Wunsch des Nutzers: Bei „Christkind hierher schicken“ über eine weite Strecke dauerte der Flug sehr lange (gleichbleibend ~24 m/s, quer durch den Ort über 2 Minuten). Es soll langsam beschleunigen und vor dem Ziel wieder langsamer werden.
- **Dauer:** bis 500 m unverändert (Strecke / 24 m/s, mind. 3 s), damit die gewohnten Zufallsflüge (80–450 m) gleich bleiben. Darüber wächst die Dauer nur mit d^0,45: 1 km ≈ 29 s, 2 km ≈ 39 s, 3 km ≈ 47 s.
- **Tempoverlauf:** Geschwindigkeit steigt weich an (Smoothstep), bleibt im Reiseflug gleich und fällt am Ende spiegelbildlich ab. Bei kurzen Flügen nur Anfahren/Abbremsen (wie vorher), bei langen bis zu 40 % Reiseflug in der Mitte. Spitze bei 3 km etwa 90 m/s – in der Miniatur wirkt das wie ein zügiger, aber verfolgbarer Flug.
- Reine Rechnung in `events/flugprofil.js` (ohne three.js), getestet: nie rückwärts, Start/Ziel ohne Ruck, weicher Übergang, Dauer steigt mit der Strecke. Feinjustieren über `NEAR` und `GROW`.

## Etappe 52 – Standortabfrage wieder da
- Etappe 50 hatte die Geolocation entfernt, weil sie eine Datenschutzerklärung verlangt hätte. Inzwischen hat die Website (privat, Hoststar) ohnehin eine Datenschutzerklärung (Impressum und Erklärung am 14.12.2026 erstellt, AV-Vertrag mit Hoststar abgeschlossen). Für die Standortabfrage reicht dort ein Absatz: nur nach Klick und Browser-Freigabe, nur im Browser verwendet, nicht gesendet, nicht gespeichert; Hinweis, dass Gerät/Browser die Position ggf. über Ortungsdienste von Google oder Apple bestimmen. Entscheidung des Nutzers: wieder einbauen.
- Das Engel-Menü hat jetzt drei Punkte: „Folgen“, „Geschenk zu meinem Standort“ (Verhalten wie Etappe 47/48, Meldung nennt den Ort), „Geschenk zu meiner Adresse“ (Suchfeld, Etappe 50). Beide Wege bleiben, weil die Adresse auch am PC und für Verwandte anderswo funktioniert.
- Kein Cookie-Banner nötig: Der Zugriff auf den Gerätestandort erfolgt nur, weil die Person die Funktion ausdrücklich anfordert; der Browser fragt zusätzlich. Braucht HTTPS.

## Etappe 53 – Impressum und Datenschutz verlinkt
- Das Modell wird auf der privaten Website des Nutzers veröffentlicht (geplant unter `unserleopoldsdorf.phase-2.info`). Impressum (Offenlegung nach § 25 MedienG) und Datenschutzerklärung müssen von dort ständig leicht erreichbar sein. Sie liegen als WordPress-Seiten auf `www.phase-2.info` und beschreiben Blog und Modell gemeinsam (eine Quelle statt zweier Fassungen).
- Links in `place.json` unter `gemeinde.ui.legal`: `https://www.phase-2.info/impressum/` und `https://www.phase-2.info/datenschutzerklaerung/`. Die Impressum-Seite hieß in WordPress noch `beispiel-seite`; der Nutzer stellt den Permalink auf `impressum` um.
- Feuerwehr-Version bleibt ohne diese Links (intern).

## Etappe 54 – Hinweis schließt beim Losschicken
Rückmeldung des Nutzers (Handy, live): Nach „Christkind hierher schicken“ blieb oben der Hinweis „Adresse eingeben …“ stehen und verdeckte Nordpfeil-Reihe und Bild.
- `ui.hideNotice()` schließt den Hinweis sofort; aufgerufen bei „Christkind hierher schicken“ und bei „Folgen“. Die Meldung „Geschenk gebracht“ nach dem Abwurf erscheint weiter.
- Handy: Der Hinweis sitzt jetzt unter der Reihe der runden Knöpfe (statt über ihr) und links der Themenleiste; der Text nimmt die Breite (`.msg` flex), das × bleibt in derselben Zeile.

## Etappe 55 – Straßen-Höhenprofil: ruhige Fahrbahnen, Unterführungen gerade durch
Rückmeldung des Nutzers: Sobald das Gelände nicht flach ist (`relief > 0`), wirken Straßen wellig, besonders bei größeren Höhenunterschieden; betroffen auch Unter- und Überführungen. Plan im Claude-Projekt „Straßen-Höhenprofil“ (14.12.2026).
- **Ursache:** Gedrapte Straßen nahmen für jeden Vertex (auch quer) die Höhe des 8-m-Geländenetzes (`meshHeightAt`). Die Knicke des groben Rasters wurden mit der Überhöhung als Buckel sichtbar. Kurze Unterführungen unter Dämmen galten als „nicht flach“ und bekamen nur Portale, ohne Straße dazwischen.
- **Grundidee:** Die Straße bekommt eine eigene Höhe, das Gelände passt sich an (wie bei den Bachbetten). Gerechnet wird beim Datenaufbau aus dem **1-m-DTM**, das bisher nur über das 8-m-Raster ankam.
- **Profil (`scripts/lib/road-profile.mjs`):** Knoten = Linienenden und gemeinsame Punkte. Knoten an normalen Straßen: Median des Geländes im Umkreis der halben Fahrbahnbreite. Knoten nur zwischen Brücken- oder Tunnelstücken: zwischen den zwei nächsten festen Knoten eingerechnet (sonst läge ein geteilter Tunnel auf der Dammkrone). Straße zwischen zwei Knoten: Gelände alle 2 m (Median über die Breite), Gauß-Glättung σ = 6 m, Anpassung an die Knotenhöhen läuft über 3σ aus, Steigung höchstens 12 %. Brücken und Tunnel: gerade Linie. Ausgabe alle 4 m in cm.
- **Viewer (`src/core/profile.js`):** Fahrbahn quer eben (2 statt bis zu 7 Punkte je Querschnitt), Schürzen (Klasse `urban`) nur, wo das Gelände mehr als 10 cm tiefer liegt. `carveRoads` senkt das Raster bis eine Rasterweite neben der Fahrbahn auf Fahrbahnhöhe + 0,1 m ab, danach Böschung 1:1, höchstens 12 m tief; nie anheben. Brückendecks beginnen auf der Profilhöhe der Zufahrten.
- **Unterführungen:** Tunnelketten mit Profil bis 200 m (`UNDERPASS_MAX`) oder in flachem Gelände werden als Straße gerade durch gezeichnet, das Gelände darüber wird eingeschnitten, Portale entfallen. Längere Ketten in welligem Gelände bleiben Bergtunnel mit Portalen. Entscheidung offen gelassen: Ob eine Straße ohne `tunnel`-Tag unter einem Damm durchführt, wird nicht geraten (geplant: Bericht `npm run road-report`, Korrektur in OSM).
- **Performance:** Datenaufbau einige Millisekunden; `scene.json` wächst um einen Wert je 4 m Straße (Demo: 4070 Werte, Leopoldsdorf geschätzt 20–30 Tsd., rund 100 KB vor gzip). Im Browser weniger Vertices als vorher (quer eben), kein `meshHeightAt` je Vertex mehr; `carveRoads` läuft einmal beim Laden.
- **Grenzen:** Gebackene Straßen (Fußwege, `roads=baked`, im Modus `major` die kleinen Straßen) folgen weiter dem Netz, nur ohne Absenkung. Kreuzen sich Straßen ohne gemeinsamen OSM-Punkt, haben sie getrennte Profile. Gleise, stehende Gewässer, Sportplätze und Gebäudesockel bekommen dasselbe Prinzip in späteren Etappen.
- **Geprüft:** Tests für Profil, Knoten, Brücke/Unterführung, Schürzen, Absenken und Schema; Sichtprüfung im Browser mit einem erfundenen Testgelände (Hügel, kurze Wellen, Bahndamm, Einschnitt, Damm über der Unterführung) bei Überhöhung 1 und 3, alt gegen neu. Echte Leopoldsdorf-Daten konnten aus der Claude-Umgebung nicht geladen werden.

## Etappe 56 – Schnee, Zäune und Bänke, Schutzwege und Leitlinien, Postkarte
Aus der Recherche ähnlicher Projekte (F4map, Streets GL, OSM2World, World Explorer, Isometric NYC), Wunsch des Nutzers vom 15.12.2026 vor dem Start am 22.12.
- **Schnee als eigene Ebene statt als Ereignis:** Der Nutzer wollte vorerst ein eigenes Symbol zum Ein- und Ausschalten. Neues Thema „Wetter“ (Schneeflocke in der Themenleiste) mit der Ebene `snow`, Zustand in `?snow=1`. Keine Wetter-Schnittstelle. Die geplante Wetter-Ebene (GeoSphere) kann später `world.setSnow(0…1)` und den Schneefall selbst setzen; eine eigene „Wetter-Engine“ lohnt erst mit echten Daten.
- **Schneedecke (`src/core/snow.js`):** färbt in `setTheme` jeden Vertex nach Klasse und Neigung der Normalen (Wiesen fast weiß, Hauptstraßen kaum, Dächer und Mauerkronen weiß, Wände und Wasser nicht). Kostet nur beim Umschalten Zeit, die Geländetextur wird einmal neu gebacken.
- **Schneefall (`src/core/snowfall.js`):** 1200/2500/4000 Flocken je Qualitätsstufe als `THREE.Points`, Bewegung ganz im Vertex-Shader, Flocken liegen fest in der Welt (Modulo über Weltkoordinaten) in einem Würfel um die Kamera, dessen Größe in Zweierschritten mit dem Abstand wächst. Nachts dunkler. Bei „Bewegung reduzieren“ nur die Schneedecke.
- **Kleine Dinge (`scripts/lib/details.mjs`, `src/core/details.js`):** `barrier=fence|wall|retaining_wall|city_wall|hedge|guard_rail` als dünne Quader (Höhe aus `height`, sonst Standard), `amenity=bench`, `leisure=picnic_table`, `amenity=waste_basket`, `barrier=bollard` (auch als Reihe). Bänke liegen parallel zur nächsten Straße, `direction` hat Vorrang. Alles in **einem** Mesh mit Höhe je Vertex (folgt dem Gelände, Überhöhung wie Brücken) statt Instancing: gleich wenige Draw Calls, und Zäune folgen dem Hang. Neue Ebene „Zäune, Bänke & Poller“ (Thema Infrastruktur). Farben aus vorhandenen Klassen (Holz = Stamm, Metall = Gleis, Hecke = Baumkrone, Mauer = Nebengebäude), keine neuen Palettenfarben.
- **Schutzwege und Leitlinien:** `highway=crossing` auf einem Punkt einer Fahrstraße wird Schutzweg, wenn markiert (`crossing=marked|uncontrolled|traffic_signals|zebra`, `crossing_ref=zebra`, `crossing:markings`; nicht bei `unmarked` oder `markings=no`). Streifen 50 cm, 3 m lang. Auf gedrapten Straßen liegen sie auf dem Höhenprofil (Etappe 55), sonst werden sie in die Geländetextur gebacken. Leitlinie (3 m Strich, 6 m Lücke) nur auf gedrapten Hauptstraßen ab 6 m Breite, nicht an den Enden (Kreuzungen) und nicht über Schutzwegen.
- **Postkarte (`src/core/postcard.js`):** Knopf „Postkarte speichern“ unter „Darstellung“. Rendert einmal und liest die Leinwand sofort (kein `preserveDrawingBuffer`), zeichnet Ortsname, Datum/Uhrzeit der Zeitleiste und die Quellenangabe (OSM, BEV, „Künstlerische Darstellung“) darauf und lädt ein JPEG herunter. Nichts wird gespeichert oder gesendet.
- **Daten holen:** `fetch-osm` lädt einen neuen Teil (Zäune, Bänke, Poller, Schutzwege, Laternen). Mit dem `osmium`-Import ist ohnehin alles dabei.
- **Grenzen:** Gebackene Schutzwege sind bei 1–1,5 m/Pixel nur grob zu sehen. Zäune sind geschlossene Flächen, keine Latten. Keine Leitlinien auf Brücken und gebackenen Straßen. Schnee liegt überall gleich (keine Verwehungen, kein Schnee in Baumkronen-Innerem).
- **Geprüft:** 10 neue Tests (Extraktion, Schutzweg-Erkennung, Normalen der Quader und Streifen, Leitlinie, Schnee, Dateiname, Schema); Sichtprüfung mit Demodaten am Desktop und Handy, Download der Postkarte.

