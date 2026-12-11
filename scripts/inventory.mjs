// Inventur: Welche OSM-Objekte gibt es im Ort, und welche davon zeigt das Modell schon?
//   npm run inventory            (oder: npm run inventory -- --place=<ort>)
// Liest data/<ort>/raw/osm.json, schreibt die Liste auch nach data/<ort>/inventory.txt.
import fs from 'node:fs';
import { loadPlace } from './lib/place.mjs';

const place = loadPlace();
const file = `${place.raw}/osm.json`;
if (!fs.existsSync(file)) { console.error(`${file} fehlt. Erst "npm run fetch" oder den Import ausführen.`); process.exit(1); }
const raw = JSON.parse(fs.readFileSync(file, 'utf8'));

// Schlüssel, die für ein Ortsmodell interessant sind
const KEYS = ['building', 'highway', 'railway', 'waterway', 'natural', 'landuse', 'leisure', 'amenity', 'shop', 'tourism', 'emergency', 'public_transport', 'barrier', 'power', 'man_made', 'historic', 'craft', 'office', 'sport'];
// Was das Modell bereits verwendet (Schlüssel=Wert oder Schlüssel=*)
const USED = new Set([
  'building=*', 'highway=*', 'railway=rail', 'railway=tram', 'railway=light_rail', 'railway=narrow_gauge', 'railway=halt', 'railway=station', 'railway=tram_stop',
  'waterway=river', 'waterway=stream', 'waterway=canal', 'waterway=drain', 'waterway=ditch',
  'natural=water', 'natural=wood', 'natural=tree', 'natural=scrub', 'natural=grassland', 'natural=heath',
  'landuse=forest', 'landuse=farmland', 'landuse=vineyard', 'landuse=allotments', 'amenity=school', 'amenity=kindergarten', 'amenity=townhall', 'amenity=post_office', 'amenity=bank', 'shop=supermarket', 'landuse=landfill', 'landuse=farmyard', 'landuse=residential', 'landuse=industrial', 'landuse=commercial', 'landuse=retail', 'landuse=railway', 'landuse=garages',
  'landuse=grass', 'landuse=meadow', 'landuse=recreation_ground', 'landuse=village_green', 'landuse=orchard', 'landuse=cemetery', 'landuse=reservoir',
  'leisure=park', 'leisure=garden', 'leisure=nature_reserve', 'leisure=pitch', 'leisure=sports_centre', 'leisure=playground',
  'amenity=recycling', 'amenity=drinking_water', 'amenity=toilets', 'amenity=charging_station', 'amenity=grave_yard',
  'emergency=defibrillator', 'emergency=fire_hydrant', 'amenity=fire_station', 'highway=street_lamp', 'highway=bus_stop',
  'amenity=police', 'emergency=ambulance_station', 'emergency=siren', 'emergency=phone', 'natural=tree_row', 'amenity=parking',
]);
const SEARCH_ONLY = new Set(['restaurant', 'cafe', 'fast_food', 'pub', 'bar', 'pharmacy', 'bank', 'post_office', 'doctors', 'dentist', 'clinic', 'kindergarten', 'school', 'library', 'community_centre', 'townhall', 'place_of_worship', 'fuel', 'police', 'hotel', 'museum']);

const counts = new Map(); // "key=value" -> {node, way, relation}
for (const el of raw.elements) {
  for (const k of KEYS) {
    const v = el.tags?.[k];
    if (v === undefined) continue;
    const key = `${k}=${v}`;
    if (!counts.has(key)) counts.set(key, { node: 0, way: 0, relation: 0 });
    counts.get(key)[el.type]++;
  }
}
const rows = [...counts.entries()].map(([key, c]) => {
  const [k, v] = key.split('=');
  const total = c.node + c.way + c.relation;
  const used = USED.has(key) || USED.has(`${k}=*`) ? 'ja' : SEARCH_ONLY.has(v) && (k === 'amenity' || k === 'tourism') ? 'Suche' : '';
  return { key, k, total, ...c, used };
});
const byKey = new Map();
for (const r of rows) { if (!byKey.has(r.k)) byKey.set(r.k, []); byKey.get(r.k).push(r); }

let out = `Inventur ${place.cfg.name} – ${raw.elements.length} OSM-Elemente\n"verwendet": ja = wird dargestellt, Suche = nur auffindbar, leer = noch nicht genutzt\n`;
for (const k of KEYS) {
  const list = (byKey.get(k) || []).sort((a, b) => b.total - a.total);
  if (!list.length) continue;
  out += `\n[${k}]\n`;
  for (const r of list.slice(0, 40)) out += `  ${r.key.padEnd(38)} ${String(r.total).padStart(6)}   (Punkte ${r.node}, Linien/Flächen ${r.way + r.relation})  ${r.used}\n`;
  if (list.length > 40) out += `  … ${list.length - 40} weitere\n`;
}
// Vorschläge: häufige, noch nicht genutzte Dinge
const todo = rows.filter((r) => !r.used && r.total >= 3 && !['building', 'highway'].includes(r.k) && !/^(sport|craft|office|power|barrier|man_made)=/.test(r.key)).sort((a, b) => b.total - a.total).slice(0, 15);
if (todo.length) out += `\nNoch nicht genutzt, aber häufig:\n` + todo.map((r) => `  ${r.key.padEnd(38)} ${r.total}`).join('\n') + '\n';
const todo2 = rows.filter((r) => !r.used && (/^(barrier|power|man_made|historic)=/.test(r.key)) && r.total >= 5).sort((a, b) => b.total - a.total).slice(0, 12);
if (todo2.length) out += `\nMögliche Details (Zäune, Masten, Denkmäler …):\n` + todo2.map((r) => `  ${r.key.padEnd(38)} ${r.total}`).join('\n') + '\n';

console.log(out);
fs.writeFileSync(`data/${place.id}/inventory.txt`, out);
console.log(`→ data/${place.id}/inventory.txt`);
