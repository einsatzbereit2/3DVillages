# Changelog

Technische Liste der Änderungen, je Etappe ein Branch (`etappe-<n>`). Für Besucher erklärt die Seite **Neuigkeiten**
(Quelle: `news/*.md`) dieselben Änderungen in einfachen Worten. Hintergründe stehen in `docs/ENTSCHEIDUNGEN.md`.

Neue Etappe: hier einen Eintrag ergänzen und, wenn Besucher etwas davon merken, einen Artikel in `news/` schreiben.

| Etappe | Datum | Änderung | Neuigkeiten |
|---|---|---|---|
| 56 | 15.12.2026 | Schnee als Ebene mit eigenem Symbol (Thema „Wetter“, `?snow=1`): Schneedecke nach Klasse und Neigung (`snow.js`), Schneefall im Shader (`snowfall.js`); Zäune, Mauern, Hecken, Leitplanken, Bänke, Mistkübel, Poller aus OSM (`scripts/lib/details.mjs`, `src/core/details.js`, Ebene „Zäune, Bänke & Poller“); Schutzwege aus `highway=crossing` und Leitlinien auf Hauptstraßen; „Postkarte speichern“ (`postcard.js`); `fetch-osm` lädt die neuen Daten mit | Schnee, Zäune und Bänke, Zebrastreifen, Postkarte |
| 55 | 15.12.2026 | Straßen-Höhenprofil: `build-data` rechnet aus dem 1-m-DTM Höhen je Straße/Brücke/Tunnel (`h`, `profileStep`, `scripts/lib/road-profile.mjs`); Viewer zeichnet Fahrbahnen quer eben mit Schürzen und senkt das Gelände darunter ab (`src/core/profile.js`); kurze Tunnel = Unterführung gerade durch, ohne Portale; Brückendecks auf Profilhöhe | Ruhigere Straßen im Gelände |
| 54 | 14.12.2026 | Hinweisfenster schließt, sobald das Christkind losgeschickt wird oder man ihm folgt (`ui.hideNotice`); am Handy sitzt der Hinweis unter der Knopfreihe statt darüber, das × bleibt in der Zeile | – |
| 53 | 14.12.2026 | Impressum und Datenschutzerklärung verlinkt (`place.json` → `gemeinde.ui.legal`): Fußzeile des Modells und Seite „Quellen & Hinweise“ zeigen auf die Seiten der privaten Website www.phase-2.info | – |
| 52 | 14.12.2026 | Standortabfrage wieder eingebaut (nimmt den GPS-Teil von Etappe 50 zurück): Engel-Menü „Folgen“, „Geschenk zu meinem Standort“, „Geschenk zu meiner Adresse“; „Fehler melden“ und Flugprofil bleiben | Christkind zu sich schicken (wieder mit Standort) |
| 51 | 14.12.2026 | Christkind-Flugprofil (`events/flugprofil.js`): bis 500 m wie bisher (~24 m/s), längere Strecken sanft beschleunigen, schnell reisen, sanft abbremsen; Dauer wächst nur mit d^0,45 (1 km 29 s statt 42 s, 3 km 47 s statt 125 s) | – |
| 50 | 14.12.2026 | Standortabfrage (Geolocation) entfernt, damit keine Datenschutzerklärung dafür nötig ist: Engel-Menü „Geschenk zu meiner Adresse“ öffnet die Adresssuche (`ui.focusSearch`). „Fehler melden“ per `mailto:` in Fußzeile und Gebäude-Infokarte (Betreff mit Gebäude, Text mit OSM-Link), Adresse in `place.json` unter `ui.fehlerMelden` | Christkind zu sich schicken (angepasst) |
| 49 | 14.12.2026 | Knöpfe oben rechts: Christkind-Knopf verdeckte am Desktop die Windrose und am Handy den Platz der Windrose; am Handy (Höhe ≤ 640 px, also auch Hochformat mit Browserleisten) waren Nordpfeil und Auge ausgeblendet – jetzt alle in einer Reihe | Nordpfeil und „Ausblenden“ wieder am Handy |
| 48 | 14.12.2026 | Christkind: Infokarte schließt nach „hierher schicken“, Kamera folgt von hinten (190 m dahinter, 125 m darüber), Standort-Meldung nennt den Ort | – |
| 47 | 14.12.2026 | Engel-Knopf neben dem Nordpfeil (Folgen, Geschenk zu meinem Standort per Geolocation, nur im Ausschnitt), „Christkind hierher schicken“ in der Gebäude-Infokarte (`showInfo` mit `actions`), Geschenke landen auf dem First | Christkind zu sich schicken |
| 46 | 14.12.2026 | Feuerwerk 30.12.–2.1. an allen Abenden (nur bei Dunkelheit, Finale Silvester 0:00), Christkind bis 25.12. und 10 m groß, Hinweise beim Start eines Ereignisses mit „Folgen“ (Kamera fliegt mit) bzw. „Jetzt ansehen“ (`events/ui.js`), Dev-Server lädt `events.json`/`place.json` bei Änderung neu | Christkind folgen, Feuerwerk an mehreren Abenden |
| 45 | 14.12.2026 | Ereignis-Baustein `christkind`: leuchtende Engelsfigur fliegt zu zufällig gewählten Wohnhäusern und wirft Geschenke ab (Glitzerspur, Flügelschlag); Eintrag 14.–26.12. | Das Christkind fliegt über den Ort |
| 44 | 14.12.2026 | Name der Gemeinde-Version: „Unser Leopoldsdorf“ statt „Little Leopoldsdorf“ (`place.json`, README) | – |
| 43 | 14.12.2026 | Ereignisse mit Zeitraum: `places/<ort>/events.json` (geprüft beim Build, `npm run events`), Bausteine Weihnachtsbaum (Lauflichter, drehender Stern mit Funken, hell ab Dämmerung) und Silvesterfeuerwerk (GPU-Funken, Knopf „Jetzt ansehen“), nur bei Bedarf geladen; `?d=JJJJ-MM-TT` | Weihnachtsbaum und Silvesterfeuerwerk |
| 42 | 13.12.2026 | Start mit Überhöhung 1× (Natürlich); unplausible Laser-Gebäudehöhen werden durch OSM-Schätzung ersetzt | Gebäudehöhen stimmen besser |
| 41 | 13.12.2026 | Brücken sitzen bündig (Straßenkorridor bleibt von der Bachmulde unberührt, gleiche Höhe wie Straßenband), runde Kappen an Straßenenden | Saubere Straßen und Brücken |
| 40 | 12.12.2026 | Kreuzungen aus OSM-Tags: kurze Brücken über Bächen als Deck, Rohr-Eingänge (Stirnwand), `scene.crossings`/`culvertMouths` | Brücken und Rohre an Bächen |
| 39 | 12.12.2026 | Bericht `npm run crossings` (Bach × Straße laut OSM-Tags) und `docs/OSM-DARSTELLUNG.md` | – (intern) |
| 38 | 12.12.2026 | Bachbett korrigiert: Sohle fließt nie bergauf, Wasserband auf Sohlenhöhe, an Straßen „Durchlass“ statt Delle | Bäche fließen bergab |
| 37 | 12.12.2026 | Bachbett: Bäche fließen in einer Mulde im Gelände | Natürlichere Bäche |
| 36 | 12.12.2026 | Bäche als scharfes Band statt welliger Textur | Klare Bäche |
| 35 | 12.12.2026 | Keine Bäume mehr im Bach (Daten) | Sauberere Bachläufe |
| 34 | 12.12.2026 | Straßenbänder quer geteilt und höher gelegt: Gelände ragt nicht mehr durch (Messung 0,77 % → 0,00 %) | Saubere Straßen |
| 33 | 12.12.2026 | Straßenbänder folgen dem gezeichneten Geländenetz (keine durchragenden Flecken, Streifen, Zacken); Tiefenversatz | Saubere Straßen |
| 32 | 12.12.2026 | Straßen-Darstellung wählbar (`render.roads`: auto/major/all/baked, `?roads=`); Leopoldsdorf zeichnet alle Fahrstraßen als scharfe Geometrie | Schärfere Straßen |
| 31 | 12.12.2026 | Tunnelportale stehen nicht mehr frei: Stirnwand mit Flügelmauern und Erdhügel, Unterführungen in flachem Gelände ohne Portal; `?cam=x,z,Abstand,Peilung` | Schöneres Gelände an Tunneln |
| 30 | 12.12.2026 | Handy kompakter: einzeilige Zeitleiste, Themenleiste überdeckt nichts, Sirenen über dem Dach (Daten), Windrose zum Ansehen des Orts aus jeder Himmelsrichtung | Noch mehr Platz am Handy |
| 29 | 12.12.2026 | Neuigkeiten- und Quellenseite neu gestaltet: gemeinsamer Rahmen `scripts/lib/page-shell.mjs` (Ortssilhouette, Reiter, Sprachwechsel, Fußzeile), Neuigkeiten als Zeitleiste nach Tagen mit „Neu“-Abzeichen, Modell-Links als Knöpfe, Quellen als Karten mit Symbolen | Neuigkeiten und Quellen in neuem Kleid |
| 28 | 12.12.2026 | Oberfläche (Design-Audit): Handy-Hinweisbalken, Quellenzeile überdeckt nichts, Seitenzoom erlaubt, besserer Kontrast, Touch-Ziele ≥ 44 px, `<main>`/`<h1>`, kurzer Suchplatzhalter | Besser bedienbar am Handy |
| 27 | 12.12.2026 | Gemeinde startet im Stil Foto; Stil-Schnellwahl (Symbole) in der Kopfleiste ab 1000 px; automatischer Wechsel auf leichteren Stil (`fallback`) bei schwachem Gerät oder Ruckeln, mit Hinweis und „Trotzdem“; Start um 12:00 (`?t=HH:MM`); neueste 3 Neuigkeiten in der Seitenleiste (`news.<sprache>.json`); Symbole je Artikel (`symbol:`) | Das Modell startet im Stil „Foto“ – und zu Mittag |
| 26 | 12.12.2026 | Seite „Neuigkeiten“ (`neues.<sprache>.html`) aus `news/*.md`, Link in der Fußzeile, `CHANGELOG.md` | Neu: diese Seite |
| 25 | 12.12.2026 | Echtdaten-Fixes: Bäume nicht auf Fahrbahnen, Brücken als gerade Rampe, Tunnelportale nur an Enden, große Straßen als Geometrie (`drape.js`), `?cam=`; Kompass dreht exakt nach Norden | Brücken, Tunnel und schärfere Straßen |
| 24 | 12.12.2026 | Sonne und Mond: Mondstand und -phase, Mondlicht, Scheiben am Himmel, Auf-/Untergänge in der Zeitleiste; Brücken als 3D-Deck, Tunnelportale, Fahrbahnbreiten, Baumabstand | Sonne und Mond am Himmel; Brücken, Tunnel … |
| 23 | 12.12.2026 | Handy-Layout: Ebenen als einklappbarer Knopf, Legende klappt mit | Mehr Platz für den Ort am Handy |
| 22 | 11.12.2026 | Veröffentlichung: `pack:gemeinde`, `docs/DEPLOY.md` | – (intern) |
| 21 | 11.12.2026 | Einrichtungen: Schule, Kindergarten, Supermarkt, Gemeindeamt, Post, Bank | Wo ist Hilfe, wo kann man einkehren? |
| 20 | 11.12.2026 | Stil Foto: Himmel mit Wolken, Wasserglanz | Neuer Stil „Foto“ |
| 19 | 11.12.2026 | Stil Foto: Bodenrauschen, Ambient Occlusion, natürlichere Farben | Neuer Stil „Foto“ |
| 18 | 11.12.2026 | Golfplatz: Fairway, Abschlag, Grün, Fahnen | Der Boden bekommt Farbe … |
| 17 | 11.12.2026 | Ebene Nutzung standardmäßig an | Der Boden bekommt Farbe … |
| 16 | 11.12.2026 | Deponie und Kleingärten als eigene Flächen (Ebene Nutzung, Legende) | Der Boden bekommt Farbe … |
| 15 | 11.12.2026 | Golf-Bunker nicht mehr als Spielplatz, Wasserhindernisse, Bericht auf BBox zugeschnitten | Der Boden bekommt Farbe … |
| 14 | 11.12.2026 | Thema Unterwegs (Lokale, Sehenswürdigkeiten, Rast & Parks) | Wo ist Hilfe … |
| 13 | 11.12.2026 | Ärzte, Zahnärzte, Apotheken, Trinkwasser in „Notfall & Gesundheit“ | Wo ist Hilfe … |
| 12 | 11.12.2026 | Öffentliche Notfall-Ebene (Feuerwehr, Polizei, Rettung, Sirenen, Notrufsäulen) | Wo ist Hilfe … |
| 11 | 11.12.2026 | Notfall und Service getrennt, Straßen ohne Thema | Wo ist Hilfe … |
| 10 | 11.12.2026 | Layout: Ebenen links oben, Darstellung links unten, Seitenleiste schiebt herein, Auge | Neue Bedienung, Englisch und Themen |
| 9 | 11.12.2026 | Ebenen-Register, Themen-Leiste, Chips im Hauptpanel, „Weitere Ebenen“ | Neue Bedienung … |
| 8 | 11.12.2026 | Eigene Punkte der Gemeinde (`pois.json`) mit Validierung | Neue Bedienung … |
| 7 | 11.12.2026 | Symbol-Modus, Nordpfeil, Auge; Müll & Altstoffe als eigene Ebene | Neue Bedienung … |
| 6 | 11.12.2026 | Topbar, Seitenleiste, Hell/Dunkel, Quellenseite, Konfiguration (`ui.*`), Einbettungsmodus | Neue Bedienung … |
| 5 | 11.12.2026 | Mehrsprachigkeit DE/EN | Neue Bedienung … |
| 4 | 11.12.2026 | Gelände aus dem DTM, Stil Grau, Tests, CI | Spielplätze, Sportplätze und ein echtes Gelände |
| 3 | 11.12.2026 | Spiel & Sport: Spielgeräte, Sportfelder, Parkplätze, Baumreihen | Spielplätze, Sportplätze … |
| 2 | 10.12.2026 | Dachformen und Bäume aus dem Laserscan, Friedhof, Spielplatz, Haltestellen, Laternen, Suche, Inventur | Leopoldsdorf als Miniatur |
| 1 | 10.12.2026 | Stile (Spielzeug, Realistisch, Einsatz), Qualitätsregler, `place.json`, mehrere Orte | Leopoldsdorf als Miniatur |
