# CLAUDE.md – Regeln für dieses Projekt (3D-Ortsmodell, Leopoldsdorf)

Kurz: ein 3D-Miniaturmodell eines Ortes im Browser (three.js + Vite). Zwei getrennte Versionen: **Gemeinde** (öffentlich) und **Feuerwehr** (intern). Sprache der Oberfläche, Doku und Commits: **Deutsch**. Mehr: `docs/ARCHITEKTUR.md`, `docs/ENTSCHEIDUNGEN.md`, `docs/DEPLOY.md`.

## Harte Regeln (nie brechen)
1. **Trennung:** Feuerwehr-/interne Daten (Hydranten, `internal-src/`, `feuerwehr.json`) kommen nie in den öffentlichen Build. `scripts/verify-public.mjs` läuft nach `build:gemeinde` und darf nie abgeschwächt werden.
2. **Feuerwehr-Build nie veröffentlichen** ohne echte Zugangskontrolle (lokal/USB, Basic Auth über HTTPS, VPN oder IP-Beschränkung). Nie hochladen: `dist/<ort>/feuerwehr/`, `data/`, `.env`, Zugangsdaten.
3. **Keine Zugangsdaten** im Repo, in Commits oder im Chat. SFTP statt FTP.
4. **Öffentliche Version: kein Tracking.** Keine Cookies, keine Analytics, keine Drittanbieter-Ladevorgänge (Schriften, CDNs, Karten), nichts im Browser gespeichert (Zustand nur in URL-Parametern).
5. **Quellenangaben immer sichtbar:** OpenStreetMap (ODbL), bei Laserdaten BEV (CC BY 4.0). Hinweis „künstlerische Darstellung, kein amtlicher Plan; nicht für Einsatzentscheidungen“.
6. **Keine Fremdinhalte kopieren** (Little-Graz-Modelle, -Texturen, -Texte). Keine erfundenen realen Orte (z. B. Defibrillatoren).
7. **Eingaben absichern:** OSM-Text nur über `esc()`, Links aus Konfiguration nur über `safeUrl` (nur http/https). `places/<id>/pois.json` ist öffentlich.
8. Feuerwehr-only-Texte nur in `src/feuerwehr/locales/`, Feuerwehr-Ebenen nur im Feuerwehr-Build.
9. **Skills/Plugins:** nur vom Original-Autor, Version festhalten, auf Projektebene, Skripte vor Nutzung prüfen (keine Netzwerk-/Telemetrie-Aufrufe).

## Qualität
Gut dokumentiert, leicht wartbar, sicher, skalierbar, erweiterbar.
- **Modular:** Dateien ca. 300 Zeilen, früher teilen. Reine Logik in eigene Module (`scripts/lib/`, `src/core/`), Tests daneben (`tests/*.test.mjs`).
- **Vor jedem Commit:** `npm test` und `npm run build` (beide Varianten, `verify-public` muss durchlaufen).
- Jede Etappe: Eintrag in `docs/ENTSCHEIDUNGEN.md` (Warum, Grenzen) und bei Änderungen an Aufbau `docs/ARCHITEKTUR.md`. Sichtbares für Besucher: auch `news/` und `CHANGELOG.md`, falls vorhanden.
- Neue Daten-Felder: im Szenen-Schema (`scripts/lib/scene-schema.mjs`) ergänzen und testen.

## Technik in Kürze
- Koordinaten in Metern: x = Ost, z = Süd, y = oben. Farben kommen aus dem Theme (`src/core/themes.js`) über Vertex-Klassen (`src/core/classes.js`), nicht fest in der Geometrie.
- Daten: `npm run fetch` (OSM), `npm run heights` (BEV-Laserscan), `npm run data`, `npm run demo` (Demodaten). `data/` ist generiert und wird **nie** eingecheckt.
- Entwickeln: `npm run dev:gemeinde` (5173), `npm run dev:feuerwehr` (5174). Veröffentlichen: `npm run pack:gemeinde` (nur Gemeinde-Zip).
- Handy zählt: Speicher und Rechenzeit sparen; Qualitätsstufen in `src/core/quality.js`.

## Für Design-/UI-Arbeit (z. B. mit Design-Skills)
- Es geht um die **Oberfläche um das Modell** (Kopfleiste, Ebenen, Darstellung, Zeitleiste, Infokarte, Handy-Layout). Das 3D-Modell selbst (`world.js`, `terrain.js`, Datenskripte) nur auf ausdrückliche Anfrage ändern.
- Erst berichten (Audit), dann gezielt ändern; Änderungen einzeln und per `git diff` prüfbar.
- Texte nur über die Sprachdateien (de + en), nie fest im Code. Barrierefreiheit (Kontrast, Tastatur, `prefers-reduced-motion`) beachten.
- Keine externen Schriften oder Bibliotheken von Drittservern laden.

## Git
Etappen als aufeinander aufbauende Branches (`etappe-N`), `main` zieht der Nutzer per `git merge --ff-only` nach. Kein Force-Push, nichts auf `main` pushen ohne Freigabe.
