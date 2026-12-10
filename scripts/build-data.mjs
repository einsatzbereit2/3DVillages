// Wandelt data/<ort>/raw/osm.json in kompakte Szenendaten um und trennt dabei strikt:
//   data/<ort>/out/gemeinde/data/scene.json                 (öffentlich)
//   data/<ort>/out/feuerwehr/data/scene.json + feuerwehr.json (intern, enthält Hydranten etc.)
// Optional: data/<ort>/internal-src/hydranten.csv (Spalten: lat,lon,typ,durchfluss,bemerkung) wird in feuerwehr.json gemischt.
import fs from 'node:fs';
import path from 'node:path';
import { loadPlace } from './lib/place.mjs';
import { loadRaster } from './lib/raster.mjs';
import { lonLatToLaea } from './lib/laea.mjs';
import { makeProjection, area, centroid, pointInPoly, assembleRings, mulberry32, hash } from './lib/geo.mjs';

const place = loadPlace();
const cfg = place.cfg;
const rawPath = `${place.raw}/osm.json`;
if (!fs.existsSync(rawPath)) {
  console.error(`${rawPath} fehlt. Erst "npm run fetch" (echte Daten) oder "npm run demo" ausführen.`);
  process.exit(1);
}
const raw = JSON.parse(fs.readFileSync(rawPath, 'utf8'));
const P = makeProjection(cfg.bbox);

const r1 = (v) => Math.round(v * 10) / 10;
const flat = (pts) => { const o = []; for (const [x, z] of pts) o.push(r1(x), r1(z)); return o; };
const proj = (g) => g.map((n) => P.project(n.lat, n.lon));
const isClosed = (g) => g.length > 3 && g[0].lat === g[g.length - 1].lat && g[0].lon === g[g.length - 1].lon;

function ringsOf(el) {
  if (el.type === 'way' && el.geometry) return isClosed(el.geometry) ? [proj(el.geometry).slice(0, -1)] : [];
  if (el.type === 'relation' && el.members) {
    const outers = el.members.filter((m) => m.type === 'way' && m.geometry && (m.role === 'outer' || m.role === ''));
    return assembleRings(outers.map((m) => proj(m.geometry)));
  }
  return [];
}

// ---------- Gebäude ----------
const HEIGHT = { house: 7, detached: 7, semidetached_house: 8, terrace: 8, residential: 9, apartments: 13, church: 16, chapel: 7, industrial: 9, warehouse: 8, retail: 7, commercial: 10, school: 10, kindergarten: 5, hospital: 14, garage: 3, garages: 3, shed: 3, carport: 3, farm: 7, barn: 7, greenhouse: 4, service: 4, hut: 3, civic: 10, public: 10, roof: 4, yes: 7 };
const LABEL = { house: 'Wohnhaus', detached: 'Einfamilienhaus', semidetached_house: 'Doppelhaus', terrace: 'Reihenhaus', residential: 'Wohngebäude', apartments: 'Wohnhaus (Mehrparteien)', church: 'Kirche', chapel: 'Kapelle', industrial: 'Industriegebäude', warehouse: 'Lagerhalle', retail: 'Geschäft', commercial: 'Gewerbegebäude', school: 'Schule', kindergarten: 'Kindergarten', hospital: 'Krankenhaus', garage: 'Garage', garages: 'Garagen', shed: 'Schuppen', carport: 'Carport', farm: 'Bauernhof', barn: 'Scheune', greenhouse: 'Gewächshaus', civic: 'Öffentliches Gebäude', public: 'Öffentliches Gebäude', roof: 'Überdachung', yes: 'Gebäude' };
const GROUP = { house: 0, detached: 0, semidetached_house: 0, terrace: 0, residential: 0, apartments: 0, farm: 0, yes: 0, commercial: 1, industrial: 1, retail: 1, warehouse: 1, hospital: 1, church: 2, chapel: 2, school: 2, kindergarten: 2, civic: 2, public: 2, garage: 3, garages: 3, shed: 3, carport: 3, barn: 3, greenhouse: 3, hut: 3, roof: 3, service: 3 };

const buildings = [];
for (const el of raw.elements) {
  const t = el.tags;
  if (!t?.building) continue;
  for (const ring of ringsOf(el)) {
    if (ring.length < 3 || Math.abs(area(ring)) < 4) continue;
    const b = t.building;
    const hv = hash(el.id);
    let h = parseFloat(t.height);
    let est = 0;
    const lv = parseFloat(t['building:levels']);
    if (!(h > 0)) {
      est = 1;
      if (lv > 0) h = lv * 3.0 + 1.5;
      else { h = HEIGHT[b] ?? 7; if (['house', 'detached', 'yes', 'residential', 'semidetached_house'].includes(b)) h += ((hv % 5) - 2) * 0.5; }
    }
    let minH = parseFloat(t.min_height);
    if (!(minH > 0)) minH = parseFloat(t['building:min_level']) > 0 ? parseFloat(t['building:min_level']) * 3 : 0;
    let label = LABEL[b] || 'Gebäude';
    let g = GROUP[b] ?? 0;
    if (t.amenity === 'fire_station') { label = 'Feuerwehrhaus'; g = 2; }
    else if (t.amenity === 'townhall') { label = 'Gemeindeamt'; g = 2; }
    else if (t.amenity === 'school') { label = 'Schule'; g = 2; }
    const street = t['addr:street'], hn = t['addr:housenumber'];
    const addr = hn ? (street ? `${street} ${hn}` : hn) : undefined;
    buildings.push({
      i: el.type === 'relation' ? -Number(el.id) : Number(el.id), p: flat(ring), h: r1(h), m: minH ? r1(minH) : undefined,
      g, v: hv % 6, a: addr, n: t.name, l: label, lv: lv > 0 ? lv : undefined, e: est,
    });
  }
}

// ---------- Gebäudehöhen aus Laserscan (optional) ----------
// Wenn data/<ort>/raw/dtm.tif und dsm.tif vorhanden sind (npm run heights), ersetzt DSM − DTM die geschätzten Höhen.
// OSM-Gebäude mit eigener height=-Angabe bleiben unverändert.
let heightsSource = null;
const dtmFile = `${place.raw}/dtm.tif`, dsmFile = `${place.raw}/dsm.tif`;
if (fs.existsSync(dtmFile) && fs.existsSync(dsmFile)) {
  let dtm, dsm;
  try { [dtm, dsm] = [await loadRaster(dtmFile), await loadRaster(dsmFile)]; }
  catch (e) { console.warn(`Höhenraster nicht lesbar (${e.message}) – bleibe bei geschätzten Höhen. Ist "npm install" gelaufen?`); }
  if (dtm && dsm) {
    const toEN = (x, z) => { const [lat, lon] = P.unproject(x, z); return lonLatToLaea(lon, lat); };
    const pct = (arr, p) => arr[Math.min(arr.length - 1, Math.floor(arr.length * p))];
    let applied = 0, skipped = 0;
    const diffs = [];
    for (const b of buildings) {
      if (!b.e) continue; // Höhe stammt aus OSM-Tag
      const ring = []; for (let i = 0; i < b.p.length; i += 2) ring.push([b.p[i], b.p[i + 1]]);
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const [x, z] of ring) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
      const step = Math.max(1, Math.sqrt(((maxX - minX) * (maxZ - minZ)) / 1500)); // höchstens ~1500 Stichproben je Gebäude
      const vals = []; let inside = 0;
      for (let x = minX + step / 2; x < maxX; x += step) for (let z = minZ + step / 2; z < maxZ; z += step) {
        if (!pointInPoly(x, z, ring)) continue;
        inside++;
        const [E, N] = toEN(x, z);
        const hs = dsm.at(E, N), hg = dtm.at(E, N);
        if (Number.isFinite(hs) && Number.isFinite(hg)) vals.push(hs - hg);
      }
      if (vals.length < 4 || vals.length < inside * 0.5) { skipped++; continue; }
      vals.sort((p, q) => p - q);
      const h = Math.min(Math.max(pct(vals, 0.75), 2.5), 60); // 75-%-Wert: zwischen Traufe und First
      diffs.push({ id: b.i, d: h - b.h });
      b.h = r1(h); b.e = 0; b.ha = 1;
      applied++;
    }
    if (applied > 0) heightsSource = 'als';
    const mean = diffs.length ? diffs.reduce((s, x) => s + x.d, 0) / diffs.length : 0;
    console.log(`Laserscan-Höhen: ${applied} Gebäude gemessen, ${skipped} ohne ausreichende Daten (Schätzung bleibt). Ø Abweichung zur Schätzung: ${mean.toFixed(1)} m`);
    const big = diffs.filter((x) => Math.abs(x.d) > 6).sort((p, q) => Math.abs(q.d) - Math.abs(p.d)).slice(0, 8);
    if (big.length) console.log('  größte Abweichungen (OSM-ID, Δ m):', big.map((x) => `${x.id}: ${x.d.toFixed(1)}`).join(', '));
  }
}

// ---------- Straßen, Gleise, Gewässer ----------
const ROAD = {
  motorway: [0, 12], trunk: [0, 10], primary: [0, 9], secondary: [0, 8], tertiary: [1, 7],
  residential: [1, 6], unclassified: [1, 6], living_street: [1, 5], pedestrian: [1, 4],
  service: [2, 3.5], track: [3, 3], cycleway: [3, 2.2], footway: [3, 1.8], path: [3, 1.5], steps: [3, 1.5],
  motorway_link: [0, 7], trunk_link: [0, 6], primary_link: [0, 6], secondary_link: [1, 5], tertiary_link: [1, 5],
};
const WATERWAY = { river: 8, canal: 6, stream: 2.5, drain: 1.5, ditch: 1.5 };
const roads = [], rails = [], waterways = [];
for (const el of raw.elements) {
  const t = el.tags;
  if (el.type !== 'way' || !t || !el.geometry || el.geometry.length < 2) continue;
  if (t.highway && ROAD[t.highway] && t.area !== 'yes' && !(t.tunnel && t.tunnel !== 'no' && t.tunnel !== 'culvert')) {
    const [k, w] = ROAD[t.highway];
    roads.push({ k, w, p: flat(proj(el.geometry)) });
  } else if (['rail', 'light_rail', 'tram', 'narrow_gauge'].includes(t.railway) && !(t.tunnel && t.tunnel !== 'no')) {
    rails.push({ p: flat(proj(el.geometry)) });
  } else if (WATERWAY[t.waterway] && !t.tunnel) {
    waterways.push({ w: WATERWAY[t.waterway], p: flat(proj(el.geometry)) });
  }
}

// ---------- Flächen ----------
function landKind(t) {
  if (t.natural === 'water' || t.landuse === 'reservoir' || t.water) return 'water';
  if (t.natural === 'wood' || t.landuse === 'forest') return 'wood';
  if (['pitch', 'sports_centre', 'playground'].includes(t.leisure)) return 'pitch';
  if (['park', 'garden', 'nature_reserve'].includes(t.leisure) || ['grass', 'meadow', 'recreation_ground', 'village_green', 'cemetery', 'orchard'].includes(t.landuse) || ['scrub', 'grassland', 'heath'].includes(t.natural)) return 'green';
  if (['farmland', 'vineyard', 'allotments', 'farmyard'].includes(t.landuse)) return 'field';
  if (['residential', 'industrial', 'commercial', 'retail', 'railway', 'garages'].includes(t.landuse)) return 'urban';
  return null;
}
const land = { field: [], urban: [], green: [], wood: [], pitch: [], water: [] };
const treeAreas = [];
for (const el of raw.elements) {
  const t = el.tags;
  if (!t || t.building) continue;
  const kind = landKind(t);
  if (!kind) continue;
  for (const ring of ringsOf(el)) {
    if (ring.length < 3 || Math.abs(area(ring)) < 8) continue;
    land[kind].push(flat(ring));
    if (kind === 'wood') treeAreas.push({ ring, spacing: 11 });
    else if (kind === 'green' && (t.leisure === 'park' || t.leisure === 'garden' || t.landuse === 'cemetery' || t.landuse === 'orchard')) treeAreas.push({ ring, spacing: 20 });
  }
}

// ---------- Bäume ----------
const trees = [];
// Hindernisse für gestreute Bäume: Wasser, Gebäude, Bäche, Straßen, Gleise (Raster für schnelle Suche)
const CELL = 30;
const grid = new Map();
const cellKey = (i, j) => i * 100003 + j;
function addToCells(minX, minZ, maxX, maxZ, obj) {
  for (let i = Math.floor(minX / CELL); i <= Math.floor(maxX / CELL); i++)
    for (let j = Math.floor(minZ / CELL); j <= Math.floor(maxZ / CELL); j++) {
      const k = cellKey(i, j);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(obj);
    }
}
function polyPts(p) { const o = []; for (let i = 0; i < p.length; i += 2) o.push([p[i], p[i + 1]]); return o; }
function addPoly(p, hard = false) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); }
  addToCells(a, b, c, d, { poly: polyPts(p), hard });
}
function addLine(p, half, hard = false) {
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3];
    addToCells(Math.min(ax, bx) - half, Math.min(az, bz) - half, Math.max(ax, bx) + half, Math.max(az, bz) + half, { seg: [ax, az, bx, bz], half, hard });
  }
}
function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  let t = l2 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}
// "hart" = auch von kartierten Einzelbäumen zu meiden (Wasser, Gebäude samt Kronenabstand)
const TREE_MARGIN = 3; // ungefährer Kronenradius in m
for (const p of land.water) addPoly(p, true);
for (const b of buildings) {
  addPoly(b.p, true);
  addLine([...b.p, b.p[0], b.p[1]], TREE_MARGIN, true); // Rand + Abstand (Ring schließen)
}
for (const w of waterways) addLine(w.p, w.w / 2 + 2);
for (const r of roads) addLine(r.p, r.w / 2 + 1.5);
for (const r of rails) addLine(r.p, 3);
function blocked(x, z, hardOnly = false) {
  const list = grid.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL)));
  if (!list) return false;
  for (const o of list) {
    if (hardOnly && !o.hard) continue;
    if (o.poly) { if (pointInPoly(x, z, o.poly)) return true; }
    else if (distSeg(x, z, o.seg[0], o.seg[1], o.seg[2], o.seg[3]) < o.half) return true;
  }
  return false;
}
// Kartierte Einzelbäume (natural=tree): nur verwerfen, wenn sie in Wasser oder in/zu dicht an einem Gebäude stehen
let droppedTrees = 0;
for (const el of raw.elements) {
  if (el.type !== 'node' || el.tags?.natural !== 'tree') continue;
  const [x, z] = P.project(el.lat, el.lon);
  if (blocked(x, z, true)) { droppedTrees++; continue; }
  trees.push([r1(x), r1(z)]);
}
if (droppedTrees) console.log(`  ${droppedTrees} kartierte Bäume in Gebäuden/Wasser/zu nah an Wänden ausgelassen`);
const rng = mulberry32(1337);
const TREE_CAP = 30000;
for (const { ring, spacing } of treeAreas) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, z] of ring) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
  for (let x = minX; x < maxX; x += spacing) for (let z = minZ; z < maxZ; z += spacing) {
    if (trees.length >= TREE_CAP) break;
    const px = x + (rng() - 0.5) * spacing * 0.9, pz = z + (rng() - 0.5) * spacing * 0.9;
    if (pointInPoly(px, pz, ring) && !blocked(px, pz)) trees.push([r1(px), r1(pz)]);
  }
}

// ---------- Bounds ----------
const [bx0, bz1] = P.project(cfg.bbox.south, cfg.bbox.west);
const [bx1, bz0] = P.project(cfg.bbox.north, cfg.bbox.east);
const bounds = { minX: r1(bx0), maxX: r1(bx1), minZ: r1(bz0), maxZ: r1(bz1) };

const scene = {
  v: 1,
  name: cfg.name,
  origin: { lat: P.lat0, lon: P.lon0 },
  bounds,
  generated: new Date().toISOString(),
  heights: heightsSource,
  buildings, roads, rails, waterways, land,
  trees: trees.map(([x, z]) => [x, z]),
};

// ---------- Intern: Feuerwehr ----------
const hydrants = [];
const stations = [];
for (const el of raw.elements) {
  const t = el.tags;
  if (el.type === 'node' && t?.emergency === 'fire_hydrant') {
    const [x, z] = P.project(el.lat, el.lon);
    hydrants.push({ id: `osm-${el.id}`, x: r1(x), z: r1(z), lat: el.lat, lon: el.lon, typ: t['fire_hydrant:type'] || '', dn: t['fire_hydrant:diameter'] || '', flow: t.flow_rate || '', note: t.note || '', src: 'OSM' });
  }
  if (t?.amenity === 'fire_station') {
    let x, z, lat, lon;
    if (el.type === 'node') { [x, z] = P.project(el.lat, el.lon); lat = el.lat; lon = el.lon; }
    else if (el.geometry) { [x, z] = centroid(proj(el.geometry)); [lat, lon] = P.unproject(x, z); }
    else continue;
    stations.push({ x: r1(x), z: r1(z), lat, lon, name: t.name || 'Feuerwehr' });
  }
}
const csvPath = `${place.internal}/hydranten.csv`;
if (fs.existsSync(csvPath)) {
  const lines = fs.readFileSync(csvPath, 'utf8').split(/\r?\n/).filter((l) => l.trim());
  const head = lines.shift().split(/[;,]/).map((s) => s.trim().toLowerCase());
  const col = (name) => head.indexOf(name);
  lines.forEach((ln, i) => {
    const c = ln.split(/[;,]/).map((s) => s.trim());
    const lat = parseFloat(c[col('lat')]), lon = parseFloat(c[col('lon')]);
    if (!isFinite(lat) || !isFinite(lon)) return;
    const [x, z] = P.project(lat, lon);
    hydrants.push({ id: `csv-${i + 1}`, x: r1(x), z: r1(z), lat, lon, typ: c[col('typ')] || '', dn: '', flow: c[col('durchfluss')] || '', note: c[col('bemerkung')] || '', src: 'Gemeinde/FF' });
  });
  console.log(`  + ${lines.length} Zeilen aus ${csvPath}`);
}
// Doppelte Feuerwehrhäuser (Gebäude + Punkt in OSM) auf eines je 40 m zusammenfassen
const uniqueStations = [];
for (const s of stations) if (!uniqueStations.some((u) => Math.hypot(u.x - s.x, u.z - s.z) < 40)) uniqueStations.push(s);
const internal = { v: 1, hydrants, stations: uniqueStations };

// ---------- Schreiben ----------
fs.rmSync(place.out, { recursive: true, force: true });
const write = (rel, obj) => {
  fs.mkdirSync(path.dirname(rel), { recursive: true });
  fs.writeFileSync(rel, JSON.stringify(obj));
  return (fs.statSync(rel).size / 1024).toFixed(0) + ' KB';
};
console.log('Gemeinde  scene.json     ', write(`${place.out}/gemeinde/data/scene.json`, scene));
console.log('Feuerwehr scene.json     ', write(`${place.out}/feuerwehr/data/scene.json`, scene));
console.log('Feuerwehr feuerwehr.json ', write(`${place.out}/feuerwehr/data/feuerwehr.json`, internal));
console.log(`\nGebäude ${buildings.length} (davon mit Höhenangabe ${buildings.filter((b) => !b.e).length}), Straßen ${roads.length}, Gleise ${rails.length}, Gewässer ${waterways.length + land.water.length}, Bäume ${trees.length}, Hydranten ${hydrants.length}, Feuerwehrhäuser ${uniqueStations.length}`);
