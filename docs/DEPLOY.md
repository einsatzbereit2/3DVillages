# Veröffentlichen der Gemeinde-Variante (Webspace)

Die Gemeinde-Variante besteht nur aus statischen Dateien. Auf dem Webspace läuft kein Programm.

## Bauen und packen
```
npm run data           # nur wenn sich Daten geändert haben
npm run pack:gemeinde  # baut, prüft (verify-public) und erzeugt dist/<ort>-gemeinde.zip
```

## Hochladen
1. Per SFTP (FileZilla o. ä.) oder im Dateimanager des Providers in den gewünschten Ordner (z. B. `3d/`).
2. Entweder den Inhalt von `dist/<ort>/gemeinde/` hochladen oder das Zip hochladen und dort entpacken.
3. Im Browser öffnen, über HTTPS.

Die Pfade sind relativ (`base: './'`): Die Seite läuft in jedem Unterordner und lässt sich später ohne neuen Build verschieben.

## Nie hochladen
- `dist/<ort>/feuerwehr/` (nur mit Zugangsschutz: Basic Auth über HTTPS, VPN oder IP-Sperre – lokal oder USB ist der Normalfall)
- `data/`, `.env`, Zugangsdaten. Zugangsdaten gehören nie ins Repo.

## Prüfen nach dem Upload
- Seite lädt, Konsole (F12) ohne Fehler, keine Anfragen an fremde Server (Netzwerk-Tab).
- Unten rechts sichtbar: OpenStreetMap-Hinweis und „Quellen & Hinweise“.
- Kein Cookie-Banner nötig: es werden keine Cookies und kein Browser-Speicher verwendet.
- Ladegröße: `data/scene.json` ca. 2 MB. Ist beim Provider gzip/Brotli für `.json` aus, dauert der erste Aufruf länger (im Netzwerk-Tab „Übertragen“ vs. „Größe“ ansehen).
- Impressum/Datenschutz: Links in `places/<ort>/place.json` unter `ui.legal`, Texte von der Gemeinde prüfen lassen.
