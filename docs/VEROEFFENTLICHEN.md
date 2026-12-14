# Anleitung: neue Version der Gemeinde-Karte veröffentlichen

Gilt für: https://www.phase-2.info/ext_scripts/leo3D/ (Gemeinde-Variante, nur statische Dateien).
Ergänzt `docs/DEPLOY.md` um den vollständigen Ablauf mit Prüfungen und Rückweg.

**Grundregeln**
- Veröffentlicht wird **nur** die Gemeinde-Variante. `dist/<ort>/feuerwehr/`, `data/`, `.env` und Zugangsdaten gehören nie auf den Webspace.
- Zugangsdaten stehen nicht im Repo und nicht im Chat. Hochgeladen wird per **SFTP**, nicht per FTP.
- Dauer: etwa 15 Minuten, davon 3–5 Minuten Bauen.

---
## 0. Vorbereitung (einmalig)
- Node 22 und `npm` installiert (`node -v` zeigt 22.x).
- SFTP-Zugang zum Webspace (Server, Benutzer, Schlüssel/Passwort aus deinem Provider-Konto) in FileZilla oder einem anderen SFTP-Programm eingerichtet. Passwörter nur im Programm speichern.
- Rohdaten vorhanden: `data/leopoldsdorf/raw/` (OSM-Daten, Höhendaten). Fehlt etwas: `npm run fetch` und `npm run heights`.

## 1. Stand holen und prüfen
```bash
cd ~/workbench/dev/VR-Leo/leopoldsdorf-3d-quickprototype
git fetch
git switch main
git pull
git log --oneline -5      # oberste Zeile: aktuellster Stand
npm ci                    # installiert exakt die Versionen aus package-lock.json
npm test                  # muss mit „fail 0“ enden
```
Bricht ein Test ab, **nicht veröffentlichen**, sondern melden.

## 2. Daten neu bauen
```bash
npm run data
```
- Im Ausgabetext prüfen: keine Fehlermeldung (rot), bei Höhen die Zeile „Laserhöhe unplausibel, OSM-Schätzung verwendet: …“ ist normal.
- Optional vorher die Berichte ansehen: `npm run crossings`, `npm run landuse`, `npm run inventory`.

## 3. Lokal ansehen (Probelauf)
```bash
npm run dev:gemeinde
```
Im Browser `http://localhost:5173/` öffnen und prüfen:
- Startansicht lädt, Standard-Überhöhung „Natürlich (1×)“.
- Ein Bach mit Brücke (z. B. Petersbach) und die Seite **Neuigkeiten** (Menü unten rechts „What's new“).
- Konsole (F12) ohne rote Fehler. Mit Strg+C den Server beenden.

## 4. Gemeinde-Paket bauen
```bash
npm run pack:gemeinde
```
Das Skript baut die Gemeinde-Variante, führt `verify-public` aus (bricht ab, wenn Feuerwehr-Inhalte im Paket stecken) und erzeugt:
- den Ordner `dist/leopoldsdorf/gemeinde/` (hochzuladen),
- ein Zip `dist/leopoldsdorf-gemeinde.zip` (Alternative zum Ordner).

Zusätzlich selbst prüfen, dass nichts Internes enthalten ist (darf **keine Treffer** liefern):
```bash
grep -rIil -e hydrant -e "feuerwehr.json" -e "INTERN" dist/leopoldsdorf/gemeinde || echo "sauber"
ls dist/leopoldsdorf/gemeinde     # index.html, assets/, places/ … aber kein „feuerwehr“, keine .env
```
Bricht `verify-public` ab oder gibt `grep` einen Treffer aus: **nicht hochladen**.

## 5. Sicherung der laufenden Version (Rückweg)
Im SFTP-Programm den Ordner `ext_scripts/leo3D/` auf den eigenen Rechner **herunterladen** (z. B. nach `~/backup/leo3D-2026-12-13/`) oder auf dem Server in `leo3D_alt` umbenennen. Damit kann jederzeit zurückgegangen werden.

## 6. Hochladen (SFTP)
1. Mit dem SFTP-Programm verbinden, in `ext_scripts/leo3D/` wechseln.
2. **Variante A (empfohlen):** den **Inhalt** von `dist/leopoldsdorf/gemeinde/` hochladen (nicht den Ordner `gemeinde` selbst) und vorhandene Dateien überschreiben. Danach alte, nicht mehr gebrauchte Dateien in `assets/` löschen (die Dateinamen enthalten Prüfsummen, alte Versionen bleiben sonst liegen).
3. **Variante B:** Zip hochladen, direkt in `leo3D/` entpacken (Dateimanager des Providers). Der Zip-Inhalt liegt bereits im Stammverzeichnis, es entsteht kein Unterordner.
4. Reihenfolge: zuerst `assets/` und `places/`, **zuletzt `index.html`**, damit Besucher nie eine neue Startseite mit alten Dateien sehen.

Kontrolle: In `leo3D/` liegen `index.html`, `assets/`, `places/` (Szene und Texte), `neues.de.html`, `neues.en.html`, `quellen.*.html`. Kein `feuerwehr`, kein `data`, kein `.env`.

## 7. Nach dem Upload prüfen
Im Browser **mit Strg+Shift+R** (Cache umgehen) öffnen: `https://www.phase-2.info/ext_scripts/leo3D/`
- [ ] Seite lädt über **HTTPS**, Modell erscheint, kein Dauer-Ladebalken.
- [ ] F12 → Konsole: keine roten Fehler. F12 → Netzwerk: nur Anfragen an `phase-2.info`, **keine fremden Server**, keine Cookies (Anwendung → Cookies leer).
- [ ] Unten rechts: © OpenStreetMap-Mitwirkende, © BEV (Laserscan), „Quellen & Hinweise“, „What's new“.
- [ ] „What's new“ zeigt die neuesten Artikel (ab 0.10.0: „Das Christkind fliegt über den Ort“, „Weihnachtsbaum und Silvesterfeuerwerk“).
- [ ] Ereignisse (ab 0.10.0, nur in ihrem Zeitraum): Weihnachtsbaum steht und leuchtet abends; Hinweis „Christkind ist unterwegs“ → „Folgen“; Engel-Knopf neben dem Nordpfeil → „Geschenk zu meinem Standort“ fragt nach dem Standort (nur über HTTPS); Infokarte eines Hauses → „Christkind hierher schicken“. Feuerwerk testen mit `?d=2027-01-01&t=00%3A01`. Übersicht: `npm run events`.
- [ ] Startansicht „Natürlich (1×)“, Umschalten auf 2× funktioniert.
- [ ] Bach unter einer Brücke, Rohr-Eingang bei den Autobahn-Auffahrten, Straßen ohne fehlende Ecken.
- [ ] Handy (oder Browser auf 390 px Breite): Bedienelemente erreichbar.
- [ ] Im Netzwerk-Tab „Übertragen“ viel kleiner als „Größe“ bei `scene.json`: sonst ist Komprimierung (gzip/Brotli) beim Provider aus, die Seite lädt dann langsamer.
- [ ] Seite **nicht** unter `/feuerwehr/` oder mit „Hydrant“ im Quelltext (Strg+U, Suche „hydrant“: keine Treffer).

## 8. Rückgängig machen
- Alten Stand zurückspielen: gesicherten Ordner (Schritt 5) wieder in `ext_scripts/leo3D/` hochladen, danach Strg+Shift+R.
- In Git bleibt jede Etappe erhalten: `git switch main && git revert <Commit>` oder älteren Stand neu bauen, z. B. `git switch -d etappe-41`.

## 9. Abschluss
```bash
git tag -a v0.10.0 -m "Veröffentlicht JJJJ-MM-TT"   # Version aus package.json
git push origin v0.10.0
```
Im `CHANGELOG.md` die Veröffentlichung vermerken (Datum, Version).

---
## Häufige Probleme
| Problem | Ursache / Lösung |
|---|---|
| Weiße Seite, Konsole: 404 für `assets/…js` | Ordner falsch hochgeladen (`gemeinde/` statt Inhalt). Die Dateien müssen direkt in `leo3D/` liegen. |
| Alte Version bleibt sichtbar | Browser-Cache: Strg+Shift+R; sonst Provider-Cache/CDN leeren. |
| `scene.json` lädt nicht, „Unexpected token“ | Falscher MIME-Typ oder Datei unvollständig hochgeladen: Dateigröße mit lokaler vergleichen, erneut hochladen. |
| Modell lädt sehr langsam | Komprimierung für `.json` beim Provider aktivieren (gzip/Brotli) oder `.htaccess` mit `AddOutputFilterByType DEFLATE application/json`. |
| `verify-public` bricht ab | Feuerwehr-Inhalt im Paket. Nicht hochladen; `git status` und `places/` prüfen und melden. |
| `npm ci` Fehler | Node-Version prüfen (`node -v`, 22.x), `rm -rf node_modules` und erneut `npm ci`. |

## Rechtliches (vor einer größeren Verbreitung)
- Impressum und Datenschutz: Links in `places/leopoldsdorf/place.json` unter `ui.legal`; Texte von der Gemeinde prüfen lassen (Claude ist keine Rechtsberatung).
- Ab 0.10.0 gibt es eine freiwillige Standortabfrage (Christkind „Geschenk zu meinem Standort“). Sie bleibt im Browser; die Datenschutzerklärung sollte sie trotzdem erwähnen.
- OSM-Hinweis (ODbL) und BEV-Quellenangabe (CC BY 4.0) müssen sichtbar bleiben.
- Hinweis „künstlerische Darstellung, kein amtlicher Plan; nicht für Einsatzentscheidungen“ nicht entfernen.
