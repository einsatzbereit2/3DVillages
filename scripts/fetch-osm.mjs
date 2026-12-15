// Lädt OSM-Daten für die BBox aus places/<ort>/place.json von der Overpass API.
// Ausführen auf deinem Rechner:  npm run fetch      (danach: npm run data)
//
// Robust gegen Auslastung: mehrere kleine Abfragen nacheinander, Wartezeit bei 429/503/504,
// Fehlermeldungen von Overpass ("remark") werden im Klartext angezeigt.
// Optional eigener Server:  OVERPASS_URL=https://…/api/interpreter npm run fetch
import fs from 'node:fs';

import { loadPlace } from './lib/place.mjs';
const place = loadPlace();
const cfg = place.cfg;
const { south, west, north, east } = cfg.bbox;
const bb = `${south},${west},${north},${east}`;
const HEAD = '[out:json][timeout:90];';
const UA = 'leopoldsdorf-3d/0.1 (Gemeinde-Ortsmodell; Entwicklung)';

const PARTS = [
  ['Gebäude', `(way["building"](${bb});relation["building"](${bb}););out geom;`],
  ['Straßen, Gleise, Bäche', `(way["highway"](${bb});way["railway"~"^(rail|light_rail|tram|narrow_gauge)$"](${bb});way["waterway"~"^(river|stream|canal|drain|ditch)$"](${bb}););out geom;`],
  ['Flächen (Wald, Felder, Wasser, Parks)', `(way["natural"~"^(water|wood|scrub|grassland|heath)$"](${bb});relation["natural"="water"](${bb});way["landuse"](${bb});way["leisure"~"^(park|garden|pitch|playground|sports_centre|nature_reserve|golf_course)$"](${bb});way["golf"](${bb}););out geom;`],
  ['Zäune, Bänke, Poller, Schutzwege, Laternen', `(way["barrier"~"^(fence|wall|retaining_wall|city_wall|hedge|guard_rail|bollard)$"](${bb});node["amenity"~"^(bench|waste_basket)$"](${bb});node["leisure"="picnic_table"](${bb});node["barrier"="bollard"](${bb});node["highway"~"^(crossing|street_lamp)$"](${bb}););out geom;`],
  ['Bäume, Hydranten, Feuerwehr', `(node["natural"="tree"](${bb});node["emergency"="fire_hydrant"](${bb});node["amenity"="fire_station"](${bb});way["amenity"="fire_station"](${bb}););out geom;`],
];

const ENDPOINTS = [
  ...(process.env.OVERPASS_URL ? [process.env.OVERPASS_URL] : []),
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const host = (u) => new URL(u).host;
const warn = (m) => console.warn('   ! ' + m);

async function runQuery(label, body) {
  const query = HEAD + body;
  let lastErr = '';
  for (let round = 1; round <= 3; round++) {
    for (const url of ENDPOINTS) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA, Accept: 'application/json' },
          body: 'data=' + encodeURIComponent(query),
          signal: AbortSignal.timeout(150000),
        });
        const text = await res.text();
        if ([429, 503, 504].includes(res.status)) {
          const wait = (Number(res.headers.get('retry-after')) || 20) * 1000;
          lastErr = `${host(url)}: HTTP ${res.status} (Server ausgelastet oder zu viele Anfragen)`;
          warn(`${lastErr} – warte ${Math.round(wait / 1000)} s`);
          await sleep(wait);
          continue;
        }
        if (!res.ok) { lastErr = `${host(url)}: HTTP ${res.status}: ${text.slice(0, 150).replace(/\s+/g, ' ')}`; warn(lastErr); continue; }
        let json;
        try { json = JSON.parse(text); }
        catch { lastErr = `${host(url)}: keine gültige JSON-Antwort: ${text.slice(0, 150).replace(/\s+/g, ' ')}`; warn(lastErr); continue; }
        if (!Array.isArray(json.elements)) {
          lastErr = `${host(url)}: Antwort ohne Daten${json.remark ? ' – ' + json.remark : ''}`;
          warn(lastErr); await sleep(10000); continue;
        }
        if (json.remark && /runtime error|timed out|out of memory/i.test(json.remark)) {
          lastErr = `${host(url)}: ${json.remark}`;
          warn(lastErr + ' (Daten unvollständig, versuche erneut)'); await sleep(10000); continue;
        }
        return json.elements;
      } catch (e) {
        lastErr = `${host(url)}: ${e.message}`;
        warn(lastErr);
      }
    }
    if (round < 3) { warn(`Runde ${round} ohne Erfolg, warte ${15 * round} s …`); await sleep(15000 * round); }
  }
  throw new Error(`${label}: ${lastErr}`);
}

async function main() {
  console.log(`Lade OSM-Daten für ${cfg.name} (BBox ${bb}) …`);
  const all = new Map();
  for (let i = 0; i < PARTS.length; i++) {
    const [label, body] = PARTS[i];
    process.stdout.write(`[${i + 1}/${PARTS.length}] ${label} … `);
    const els = await runQuery(label, body);
    for (const el of els) all.set(`${el.type}/${el.id}`, el);
    console.log(`${els.length} Elemente`);
    if (i < PARTS.length - 1) await sleep(3000);
  }
  const elements = [...all.values()];
  const count = (f) => elements.filter(f).length;
  const nb = count((e) => e.tags?.building);
  if (nb === 0) throw new Error('Keine Gebäude gefunden. Stimmt die BBox in places/<ort>/place.json?');
  fs.mkdirSync(place.raw, { recursive: true });
  fs.writeFileSync(`${place.raw}/osm.json`, JSON.stringify({ version: 0.6, generator: 'fetch-osm', elements }));
  console.log(`\nFertig: ${nb} Gebäude, ${count((e) => e.tags?.highway)} Straßen/Wege, ${count((e) => e.tags?.emergency === 'fire_hydrant')} Hydranten, ${count((e) => e.tags?.natural === 'tree')} Einzelbäume`);
  console.log(`→ ${place.raw}/osm.json\nNächster Schritt: npm run data`);
}

main().catch((e) => { console.error('\nFehler: ' + e.message); process.exit(1); });
