// Offline-Import: wandelt eine GeoJSON-Datei aus `osmium export` in data/<ort>/raw/osm.json um,
// damit die Pipeline ganz ohne Overpass-Server funktioniert.
//
//   osmium extract -b W,S,E,N austria-latest.osm.pbf -o data/<ort>/raw/leo.osm.pbf
//   osmium export data/<ort>/raw/leo.osm.pbf -u type_id -o data/<ort>/raw/leo.geojson
//   node scripts/import-geojson.mjs data/<ort>/raw/leo.geojson
//   npm run data
import fs from 'node:fs';

import { loadPlace, positional } from './lib/place.mjs';
const place = loadPlace();
const cfg = place.cfg;
const { south, west, north, east } = cfg.bbox;
const file = positional() || `${place.raw}/leo.geojson`;

if (!fs.existsSync(file)) {
  console.error(`Datei nicht gefunden: ${file}\nAufruf: node scripts/import-geojson.mjs <datei.geojson>`);
  process.exit(1);
}
const mb = fs.statSync(file).size / 1048576;
if (mb > 400) {
  console.error(`Die Datei ist ${mb.toFixed(0)} MB groß. Bitte zuerst mit "osmium extract -b …" auf Leopoldsdorf zuschneiden.`);
  process.exit(1);
}

let gj;
try { gj = JSON.parse(fs.readFileSync(file, 'utf8')); }
catch (e) { console.error('Keine gültige GeoJSON-Datei: ' + e.message); process.exit(1); }
if (gj.type !== 'FeatureCollection' || !Array.isArray(gj.features)) {
  console.error('Erwartet wird eine GeoJSON-FeatureCollection (osmium export …).');
  process.exit(1);
}

const TYPES = { n: 'node', w: 'way', r: 'relation', node: 'node', way: 'way', relation: 'relation' };
let counter = 0;
function parseId(f) {
  const raw = f.id ?? f.properties?.['@id'];
  if (typeof raw === 'string') {
    const m = raw.match(/^([nwr])(\d+)$/) || raw.match(/^(node|way|relation)\/(\d+)$/);
    if (m) return { type: TYPES[m[1]], id: Number(m[2]) };
  }
  const t = f.properties?.['@type'];
  if (typeof raw === 'number' && TYPES[t]) return { type: TYPES[t], id: raw };
  return { type: null, id: 9e9 + counter++ }; // ohne OSM-ID (Link in der Infokarte passt dann nicht)
}

function intersects(g) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  (function walk(c) {
    if (typeof c[0] === 'number') { minX = Math.min(minX, c[0]); maxX = Math.max(maxX, c[0]); minY = Math.min(minY, c[1]); maxY = Math.max(maxY, c[1]); }
    else for (const x of c) walk(x);
  })(g.coordinates);
  return !(maxX < west || minX > east || maxY < south || minY > north);
}

const ll = (c) => ({ lat: c[1], lon: c[0] });
const elements = [];
let skippedNoId = 0, skippedOutside = 0;

for (const f of gj.features) {
  const g = f.geometry;
  if (!g || !g.coordinates) continue;
  if (!intersects(g)) { skippedOutside++; continue; }
  const { type, id } = parseId(f);
  if (!type) skippedNoId++;
  const tags = {};
  for (const [k, v] of Object.entries(f.properties || {})) if (!k.startsWith('@') && v != null) tags[k] = String(v);

  if (g.type === 'Point') {
    elements.push({ type: 'node', id, lat: g.coordinates[1], lon: g.coordinates[0], tags });
  } else if (g.type === 'LineString') {
    elements.push({ type: 'way', id, tags, geometry: g.coordinates.map(ll) });
  } else if (g.type === 'MultiLineString') {
    for (const c of g.coordinates) elements.push({ type: 'way', id, tags, geometry: c.map(ll) });
  } else if (g.type === 'Polygon') {
    if (type === 'relation') elements.push({ type: 'relation', id, tags, members: [{ type: 'way', role: 'outer', geometry: g.coordinates[0].map(ll) }] });
    else elements.push({ type: 'way', id, tags, geometry: g.coordinates[0].map(ll) });
  } else if (g.type === 'MultiPolygon') {
    elements.push({ type: 'relation', id, tags, members: g.coordinates.map((poly) => ({ type: 'way', role: 'outer', geometry: poly[0].map(ll) })) });
  }
}

const count = (fn) => elements.filter(fn).length;
const nb = count((e) => e.tags?.building);
if (nb === 0) {
  console.error('Keine Gebäude gefunden. Passt der Ausschnitt zur BBox in places/<ort>/place.json?');
  process.exit(1);
}
fs.mkdirSync(place.raw, { recursive: true });
fs.writeFileSync(`${place.raw}/osm.json`, JSON.stringify({ version: 0.6, generator: 'import-geojson', elements }));
console.log(`Import fertig: ${nb} Gebäude, ${count((e) => e.tags?.highway)} Straßen/Wege, ${count((e) => e.tags?.emergency === 'fire_hydrant')} Hydranten, ${count((e) => e.tags?.natural === 'tree')} Einzelbäume`);
if (skippedOutside) console.log(`  (${skippedOutside} Objekte außerhalb der BBox übersprungen)`);
if (skippedNoId) console.log(`  Hinweis: ${skippedNoId} Objekte ohne OSM-ID. Beim Export "-u type_id" verwenden, damit die Links zu OpenStreetMap stimmen.`);
console.log(`→ ${place.raw}/osm.json\nNächster Schritt: npm run data`);
