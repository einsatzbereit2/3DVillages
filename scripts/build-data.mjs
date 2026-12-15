// Wandelt data/<ort>/raw/osm.json in kompakte Szenendaten um und trennt dabei strikt:
//   data/<ort>/out/gemeinde/data/scene.json                 (öffentlich)
//   data/<ort>/out/feuerwehr/data/scene.json + feuerwehr.json (intern, enthält Hydranten etc.)
// Optional: data/<ort>/internal-src/hydranten.csv (Spalten: lat,lon,typ,durchfluss,bemerkung) wird in feuerwehr.json gemischt.
import fs from 'node:fs';
import path from 'node:path';
import { loadPlace } from './lib/place.mjs';
import { loadRaster } from './lib/raster.mjs';
import { fitRoof, minAreaAngle, frame } from './lib/roofs.mjs';
import { detectTrees, sameGrid, thin } from './lib/trees.mjs';
import { lonLatToLaea, laeaToLonLat } from './lib/laea.mjs';
import { validateScene } from './lib/scene-schema.mjs';
import { roadWidth, lineLength, MIN_BRIDGE_LEN, tunnelPortals } from './lib/roads.mjs';
import { computeProfiles } from './lib/road-profile.mjs';
import { PROFILE_STEP } from '../src/core/profile.js';
import { findCrossings } from './lib/crossings.mjs';
import { extractDetails } from './lib/details.mjs';
import { checkHeight } from './lib/heights-check.mjs';
import { parseCustomPois } from './lib/custom-pois.mjs';
import { KINDS } from '../src/core/pois.js';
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
// Gebäudeart: Schlüssel (Übersetzung im Viewer: btype.<schlüssel> in src/locales/*.json)
const LABEL_KEYS = new Set(['house', 'detached', 'semidetached_house', 'terrace', 'residential', 'apartments', 'church', 'chapel', 'industrial', 'warehouse', 'retail', 'commercial', 'school', 'kindergarten', 'hospital', 'garage', 'garages', 'shed', 'carport', 'farm', 'barn', 'greenhouse', 'civic', 'public', 'roof', 'yes']);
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
    let label = LABEL_KEYS.has(b) ? b : 'yes';
    let g = GROUP[b] ?? 0;
    if (t.amenity === 'fire_station') { label = 'fire_station'; g = 2; }
    else if (t.amenity === 'townhall') { label = 'townhall'; g = 2; }
    else if (t.amenity === 'school') { label = 'school'; g = 2; }
    const street = t['addr:street'], hn = t['addr:housenumber'];
    const addr = hn ? (street ? `${street} ${hn}` : hn) : undefined;
    buildings.push({
      i: el.type === 'relation' ? -Number(el.id) : Number(el.id), p: flat(ring), h: r1(h), m: minH ? r1(minH) : undefined,
      g, v: hv % 6, a: addr, n: t.name, ne: t['name:en'] && t['name:en'] !== t.name ? t['name:en'] : undefined, l: label, lv: lv > 0 ? lv : undefined, e: est,
    });
  }
}

// ---------- Gebäudehöhen aus Laserscan (optional) ----------
// Wenn data/<ort>/raw/dtm.tif und dsm.tif vorhanden sind (npm run heights), ersetzt DSM − DTM die geschätzten Höhen.
// OSM-Gebäude mit eigener height=-Angabe bleiben unverändert.
let heightsSource = null, dtmR = null, dsmR = null, terrain = null;
const toENscene = (x, z) => { const [lat, lon] = P.unproject(x, z); return lonLatToLaea(lon, lat); };
const dtmFile = `${place.raw}/dtm.tif`, dsmFile = `${place.raw}/dsm.tif`;
if (fs.existsSync(dtmFile) && fs.existsSync(dsmFile)) {
  let dtm, dsm;
  try { [dtm, dsm] = [await loadRaster(dtmFile), await loadRaster(dsmFile)]; }
  catch (e) { console.warn(`Höhenraster nicht lesbar (${e.message}) – bleibe bei geschätzten Höhen. Ist "npm install" gelaufen?`); }
  if (dtm && dsm) {
    dtmR = dtm; dsmR = dsm;
    // Geländekennzahlen (jede 37. Zelle genügt)
    const g = []; for (let i = 0; i < dtm.data.length; i += 37) { const v = dtm.data[i]; if (Number.isFinite(v) && v > -500 && v !== dtm.nodata) g.push(v); }
    if (g.length) {
      g.sort((p, q) => p - q);
      terrain = { min: r1(g[0]), max: r1(g[g.length - 1]), p5: r1(g[Math.floor(g.length * 0.05)]), p95: r1(g[Math.floor(g.length * 0.95)]) };
      console.log(`Gelände: ${terrain.min}–${terrain.max} m ü. A., 90 % der Fläche zwischen ${terrain.p5} und ${terrain.p95} m (Relief ${r1(terrain.p95 - terrain.p5)} m)`);
    }
    const toEN = toENscene;
    const pct = (arr, p) => arr[Math.min(arr.length - 1, Math.floor(arr.length * p))];
    let applied = 0, skipped = 0;
    const roofCount = [0, 0, 0, 0], fallback = new Map();
    const why = new Map(), dbg = [];
    const wantDebug = process.argv.includes('--debug-roofs');
    const diffs = [];
    for (const b of buildings) {
      if (!b.e) continue; // Höhe stammt aus OSM-Tag
      const ring = []; for (let i = 0; i < b.p.length; i += 2) ring.push([b.p[i], b.p[i + 1]]);
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const [x, z] of ring) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
      const step = Math.max(1, Math.sqrt(((maxX - minX) * (maxZ - minZ)) / 1500)); // höchstens ~1500 Stichproben je Gebäude
      const pts = [], ground = []; let inside = 0;
      for (let x = minX + step / 2; x < maxX; x += step) for (let z = minZ + step / 2; z < maxZ; z += step) {
        if (!pointInPoly(x, z, ring)) continue;
        inside++;
        const [E, N] = toEN(x, z);
        const hs = dsm.at(E, N), hg = dtm.at(E, N);
        if (Number.isFinite(hs) && Number.isFinite(hg)) { pts.push([x, z, hs - hg]); ground.push(hg); }
      }
      if (pts.length < 4 || pts.length < inside * 0.5) { skipped++; continue; }
      ground.sort((p, q) => p - q);
      b.el = r1(pct(ground, 0.5)); // Geländehöhe (m ü. A.)
      let h, roof = null;
      if (step <= 1.6 && pts.length >= 12) {
        roof = fitRoof(ring, pts);
        h = roof.h;
      } else { const v = pts.map((q) => q[2]).sort((p, q) => p - q); h = pct(v, 0.75); }
      h = Math.min(Math.max(h, 2.5), 60);
      const chk = checkHeight({ laser: h, est: b.h, lv: b.lv, area: Math.abs(area(ring)), label: b.l });
      if (chk) { fallback.set(chk.why, (fallback.get(chk.why) || 0) + 1); continue; } // Laserwert unbrauchbar: OSM-Schätzung bleibt (b.e = 1)
      diffs.push({ id: b.i, d: h + (roof?.rise || 0) - b.h });
      b.h = r1(h); b.e = 0; b.ha = 1;
      if (roof && roof.type) { b.r = roof.type; b.ra = roof.angle; b.rr = r1(roof.rise); roofCount[roof.type]++; }
      else if (roof) {
        roofCount[0]++;
        why.set(roof.why, (why.get(roof.why) || 0) + 1);
        if (wantDebug && area(ring) >= 50 && dbg.length < 400) dbg.push({ id: b.i, label: b.l, area: Math.round(area(ring)), ring: ring.map(([x, z]) => [r1(x), r1(z)]), why: roof.why, dev: +roof.rmseFlat.toFixed(2), cand: roof.cand, h: r1(h), pts: pts.filter((_, i) => i % Math.max(1, Math.ceil(pts.length / 150)) === 0).map(([x, z, v]) => [r1(x), r1(z), r1(v)]) });
      }
      applied++;
    }
    if (applied > 0) heightsSource = 'als';
    const mean = diffs.length ? diffs.reduce((s, x) => s + x.d, 0) / diffs.length : 0;
    if (fallback.size) console.log('Laserhöhe unplausibel, OSM-Schätzung verwendet: ' + [...fallback.entries()].map(([k, v]) => `${v}× ${k}`).join(', '));
    console.log(`Dachformen: ${roofCount[1]} Sattel, ${roofCount[2]} Walm, ${roofCount[3]} Pult, ${roofCount[0]} flach`);
    if (why.size) console.log('  Gründe für „flach“: ' + [...why.entries()].sort((p, q) => q[1] - p[1]).map(([k, v]) => `${k} ${v}`).join(', '));
    if (dbg.length) {
      // zufällige 60 Gebäude (die Liste ist nach OSM-Reihenfolge, daher mischen)
      const pick = dbg.map((d, i) => [((i * 2654435761) >>> 0) % 100003, d]).sort((p, q) => p[0] - q[0]).slice(0, 60).map((x) => x[1]);
      fs.mkdirSync(`data/${place.id}`, { recursive: true });
      fs.writeFileSync(`data/${place.id}/roofs-debug.json`, JSON.stringify(pick));
      console.log(`  Diagnose: ${pick.length} Flachdach-Gebäude → data/${place.id}/roofs-debug.json`);
    }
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
const roads = [], rails = [], waterways = [], bridges = [], tunnels = [], culverts = [];
// Kreuzungen Bach × Straße/Gleis laut OSM-Tags (siehe lib/crossings.mjs): Brücken über Bächen werden auch kurz als Deck gezeichnet
const crossings = findCrossings(raw.elements, (la, lo) => P.project(la, lo));
const bridgeOverWater = new Set(crossings.filter((c) => c.kind === 'bridge').map((c) => c.other.id));
const MIN_CROSSING_BRIDGE = 4;
for (const el of raw.elements) {
  const t = el.tags;
  if (el.type !== 'way' || !t || !el.geometry || el.geometry.length < 2) continue;
  if (t.highway && ROAD[t.highway] && t.area !== 'yes' && t.tunnel && t.tunnel !== 'no' && t.tunnel !== 'culvert') {
    tunnels.push({ w: roadWidth(t, ROAD[t.highway][1]), p: flat(proj(el.geometry)) }); // Straße im Tunnel: nur die Portale werden gezeichnet
  } else if (t.highway && ROAD[t.highway] && t.area !== 'yes') {
    const [k, w0] = ROAD[t.highway], w = roadWidth(t, w0);
    const p = flat(proj(el.geometry));
    // Längere Brücken werden als gerades Deck über dem Gelände gezeichnet; kurze Stege/Durchlässe bleiben flache Straße
    if (t.bridge && t.bridge !== 'no' && (lineLength(p) >= MIN_BRIDGE_LEN || (bridgeOverWater.has(el.id) && lineLength(p) >= MIN_CROSSING_BRIDGE))) bridges.push({ k, w, p });
    else roads.push({ k, w, p });
  } else if (['rail', 'light_rail', 'tram', 'narrow_gauge'].includes(t.railway) && !(t.tunnel && t.tunnel !== 'no')) {
    rails.push({ p: flat(proj(el.geometry)) });
  } else if (WATERWAY[t.waterway] && t.tunnel === 'culvert') {
    culverts.push({ w: WATERWAY[t.waterway], p: flat(proj(el.geometry)) }); // Rohr: nur die Mündungen werden gezeichnet
  } else if (WATERWAY[t.waterway] && !t.tunnel) {
    waterways.push({ w: WATERWAY[t.waterway], p: flat(proj(el.geometry)) });
  }
}

// ---------- Flächen ----------
function landKind(t) {
  if (t.natural === 'water' || t.landuse === 'reservoir' || t.water) return 'water';
  if (t.natural === 'wood' || t.landuse === 'forest') return 'wood';
  if (t.landuse === 'cemetery' || t.amenity === 'grave_yard') return 'cemetery';
  if (t.leisure === 'playground') return 'playground';
  if (t.amenity === 'parking' && !['multi-storey', 'underground', 'rooftop'].includes(t.parking)) return 'parking';
  if (t.golf === 'bunker') return 'sand'; // Sandfarbe, aber kein Spielplatz (sonst würden Bunker Spielgeräte bekommen)
  if (t.golf === 'water_hazard') return 'water';
  if (t.golf === 'fairway') return 'fairway';
  if (t.golf === 'tee') return 'tee';
  if (t.golf === 'green') return 'ggreen'; // Putting-Grün
  if (t.leisure === 'golf_course') return 'golf';
  if (t.golf === 'rough') return 'green';
  if (t.leisure === 'pitch' && t.sport === 'beachvolleyball') return 'playground'; // Sandfarbe
  if (t.leisure === 'pitch' && /tennis|basketball|skateboard|volleyball/.test(t.sport || '')) return 'court';
  if (['pitch', 'sports_centre'].includes(t.leisure)) return 'pitch';
  if (['park', 'garden', 'nature_reserve'].includes(t.leisure) || ['grass', 'meadow', 'recreation_ground', 'village_green', 'orchard'].includes(t.landuse) || ['scrub', 'grassland', 'heath'].includes(t.natural)) return 'green';
  if (t.landuse === 'allotments') return 'allot';
  if (t.landuse === 'landfill') return 'landfill';
  if (['farmland', 'vineyard', 'farmyard'].includes(t.landuse)) return 'field';
  if (t.landuse === 'residential') return 'resi';
  if (t.landuse === 'industrial') return 'indus';
  if (t.landuse === 'commercial' || t.landuse === 'retail') return 'comm';
  if (['railway', 'garages'].includes(t.landuse)) return 'urban';
  return null;
}
const land = { field: [], sand: [], urban: [], resi: [], comm: [], indus: [], landfill: [], allot: [], golf: [], fairway: [], tee: [], ggreen: [], green: [], wood: [], pitch: [], cemetery: [], playground: [], parking: [], court: [], water: [] };
const pitches = [], playAreas = [], golfFlags = [];
for (const el of raw.elements) { // Spielplatz als einzelner Punkt: kleine Fläche anlegen
  if (el.type === 'node' && el.tags?.leisure === 'playground') {
    const [x, z] = P.project(el.lat, el.lon), h = 8;
    const ring = [[x - h, z - h], [x + h, z - h], [x + h, z + h], [x - h, z + h]];
    land.playground.push(flat(ring)); playAreas.push(ring);
  }
}
const treeAreas = [];
for (const el of raw.elements) {
  const t = el.tags;
  if (!t || t.building) continue;
  const kind = landKind(t);
  if (!kind) continue;
  for (const ring of ringsOf(el)) {
    if (ring.length < 3 || Math.abs(area(ring)) < 8) continue;
    land[kind].push(flat(ring));
    if (t.leisure === 'pitch' && /soccer|football|tennis|basketball|beachvolleyball|volleyball/.test(t.sport || '')) {
      const th = minAreaAngle(ring), f = frame(ring, th), c = Math.cos(th), sn = Math.sin(th);
      const sp = /tennis/.test(t.sport) ? 'tennis' : /basketball/.test(t.sport) ? 'basketball' : /volleyball/.test(t.sport) ? 'volley' : 'soccer';
      // Mittelpunkt in Szenenkoordinaten; u = quer, v = längs (v-Achse = (cosθ, sinθ))
      const mx = f.cv * c - f.cu * sn, mz = f.cv * sn + f.cu * c;
      if (f.W * f.L > 20) pitches.push({ s: sp, x: r1(mx), z: r1(mz), a: +th.toFixed(3), w: r1(f.W * 2), l: r1(f.L * 2) });
    }
    if (kind === 'playground') playAreas.push(ring);
    if (kind === 'ggreen' && ring.length >= 3) golfFlags.push([r1(ring.reduce((s, q) => s + q[0], 0) / ring.length), r1(ring.reduce((s, q) => s + q[1], 0) / ring.length)]); // Fahne in der Mitte jedes Grüns
    if (kind === 'wood') treeAreas.push({ ring, spacing: 11 });
    else if (kind === 'cemetery') treeAreas.push({ ring, spacing: 26 });
    else if (kind === 'green' && (t.leisure === 'park' || t.leisure === 'garden' || t.landuse === 'orchard')) treeAreas.push({ ring, spacing: 20 });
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
function addLine(p, half, hard = false, core) {
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3];
    addToCells(Math.min(ax, bx) - half, Math.min(az, bz) - half, Math.max(ax, bx) + half, Math.max(az, bz) + half, { seg: [ax, az, bx, bz], half, hard, core });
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
for (const w of waterways) addLine(w.p, w.w / 2 + 2, false, w.w / 2 + 1.2); // core: auch Laser-/kartierte Bäume nicht im Bach (Stamm im Wasser)
for (const r of roads) addLine(r.p, r.w / 2 + 2.2, false, r.w / 2 + (r.k >= 3 ? 0.3 : 0.8)); // core: Mindestabstand auch für Laser-/kartierte Bäume
for (const tu of tunnels) addLine(tu.p, tu.w / 2 + 2, true); // über Tunneln weder Laternen noch Laserbäume
for (const r of rails) addLine(r.p, 3);
for (const br of bridges) addLine(br.p, br.w / 2 + 3, true); // Brückendecks erscheinen im Laserscan als "Bäume"
// mode: false = alles (Zufallsbäume), true = nur harte Hindernisse, 'core' = hart + Fahrbahn samt Mindestabstand (Laser-/kartierte Bäume)
function blocked(x, z, mode = false) {
  const list = grid.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL)));
  if (!list) return false;
  for (const o of list) {
    if (mode && !o.hard && !(mode === 'core' && o.core != null)) continue;
    if (o.poly) { if (pointInPoly(x, z, o.poly)) return true; }
    else if (distSeg(x, z, o.seg[0], o.seg[1], o.seg[2], o.seg[3]) < (mode === 'core' && !o.hard && o.core != null ? o.core : o.half)) return true;
  }
  return false;
}
// Kartierte Einzelbäume (natural=tree): nur verwerfen, wenn sie in Wasser oder in/zu dicht an einem Gebäude stehen
let droppedTrees = 0;
for (const el of raw.elements) {
  if (el.type !== 'node' || el.tags?.natural !== 'tree') continue;
  const [x, z] = P.project(el.lat, el.lon);
  if (blocked(x, z, 'core')) { droppedTrees++; continue; }
  trees.push([r1(x), r1(z)]);
}
// Baumreihen (natural=tree_row): Bäume im Abstand von ca. 7 m entlang der Linie
let rowTrees = 0;
for (const el of raw.elements) {
  if (el.tags?.natural !== 'tree_row' || !el.geometry) continue;
  const p = flat(proj(el.geometry));
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 7));
    for (let k = 0; k < n; k++) { const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n; if (!blocked(x, z, 'core')) { trees.push([r1(x), r1(z)]); rowTrees++; } }
  }
}
if (rowTrees) console.log(`  ${rowTrees} Bäume aus Baumreihen`);
if (droppedTrees) console.log(`  ${droppedTrees} kartierte Bäume in Gebäuden/Wasser/zu nah an Wänden ausgelassen`);
const TREE_CAP_ALS = 40000;
// Bäume aus dem Laserscan (nDSM): echte Positionen und Höhen statt Zufallsverteilung
let alsTrees = 0;
if (dtmR && dsmR) {
  if (!sameGrid(dtmR, dsmR)) console.warn('DTM und DSM haben unterschiedliche Raster – keine Baumerkennung. Bitte "npm run heights" erneut ausführen.');
  else {
    const t0 = Date.now();
    const found = [];
    for (const pk of detectTrees(dtmR, dsmR)) {
      const [lon, lat] = laeaToLonLat(pk.E, pk.N);
      const [x, z] = P.project(lat, lon);
      if (x < -1e5 || blocked(x, z, 'core')) continue;
      found.push({ x, z, h: pk.h });
    }
    // kartierte Einzelbäume bleiben maßgeblich, ihre Höhe kommt aus dem Laserscan
    const mapped = trees.map(([x, z]) => {
      const [E, N] = toENscene(x, z);
      const hs = dsmR.at(E, N), hg = dtmR.at(E, N);
      const h = Number.isFinite(hs) && Number.isFinite(hg) ? hs - hg : NaN;
      return [x, z, h >= 2 && h <= 40 ? r1(h) : undefined];
    });
    const rest = found.filter((f) => !mapped.some(([x, z]) => Math.hypot(x - f.x, z - f.z) < 2.5));
    const th = thin(rest, 3.5, TREE_CAP_ALS - mapped.length);
    trees.length = 0;
    for (const m of mapped) trees.push(m);
    for (const f of th.points) trees.push([r1(f.x), r1(f.z), r1(f.h)]);
    alsTrees = th.points.length;
    console.log(`Bäume aus Laserscan: ${found.length} Kronen erkannt, ${alsTrees} übernommen (Mindestabstand ${th.d} m) + ${mapped.length} kartierte, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
}
const rng = mulberry32(1337);
const TREE_CAP = 30000;
for (const { ring, spacing } of alsTrees > 50 ? [] : treeAreas) { // mit Laserscan-Bäumen keine Zufallsbäume
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, z] of ring) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
  for (let x = minX; x < maxX; x += spacing) for (let z = minZ; z < maxZ; z += spacing) {
    if (trees.length >= TREE_CAP) break;
    const px = x + (rng() - 0.5) * spacing * 0.9, pz = z + (rng() - 0.5) * spacing * 0.9;
    if (pointInPoly(px, pz, ring) && !blocked(px, pz)) trees.push([r1(px), r1(pz)]);
  }
}

// ---------- Spielgeräte in Spielplätzen ----------
// Typen: 0 Schaukel, 1 Rutsche, 2 Karussell, 3 Sandkasten, 4 Wippe
const playDevices = [];
{
  const r2 = mulberry32(4242);
  for (const ring of playAreas) {
    const a = Math.abs(area(ring));
    if (a < 60) continue;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of ring) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
    const want = Math.max(2, Math.min(6, Math.round(a / 120))), mine = [];
    for (let tries = 0; tries < 400 && mine.length < want; tries++) {
      const x = minX + r2() * (maxX - minX), z = minZ + r2() * (maxZ - minZ);
      if (!pointInPoly(x, z, ring) || blocked(x, z, true)) continue;
      // Gerät soll vom Rand etwas Abstand haben
      if ([[3, 0], [-3, 0], [0, 3], [0, -3]].some(([dx, dz]) => !pointInPoly(x + dx, z + dz, ring))) continue;
      if (mine.some((m) => Math.hypot(m[0] - x, m[1] - z) < 5)) continue;
      mine.push([r1(x), r1(z), mine.length % 5, Math.round(r2() * 3) * 90]);
    }
    playDevices.push(...mine);
  }
}
console.log(`Spiel & Sport: ${playAreas.length} Spielplätze (${playDevices.length} Geräte), ${pitches.length} Sportfelder mit Linien, ${land.parking.length} Parkplätze, ${land.court.length} Hartplätze`);

// ---------- Punkte: Haltestellen, Service, Laternen, benannte Orte ----------
const POI_KIND = [
  // [Art, Bezeichnung, Test]
  ['bus', 'Bushaltestelle', (t) => t.highway === 'bus_stop' || (t.public_transport === 'platform' && t.bus === 'yes')],
  ['rail', 'Bahnhaltestelle', (t) => ['station', 'halt', 'tram_stop'].includes(t.railway) && t.railway !== undefined],
  ['defi', 'Defibrillator', (t) => t.emergency === 'defibrillator'],
  ['recycling', 'Altstoffsammlung', (t) => t.amenity === 'recycling'],
  ['water', 'Trinkwasser', (t) => t.amenity === 'drinking_water'],
  ['doctor', 'Arzt', (t) => t.amenity === 'doctors' || t.healthcare === 'doctor' || t.office === 'physician'],
  ['dentist', 'Zahnarzt', (t) => t.amenity === 'dentist' || t.healthcare === 'dentist'],
  ['pharmacy', 'Apotheke', (t) => t.amenity === 'pharmacy' || t.healthcare === 'pharmacy'],
  ['restaurant', 'Restaurant', (t) => t.amenity === 'restaurant' || t.amenity === 'fast_food'],
  ['cafe', 'Café', (t) => t.amenity === 'cafe'],
  ['pub', 'Gasthaus/Bar', (t) => t.amenity === 'pub' || t.amenity === 'bar'],
  ['museum', 'Museum', (t) => t.tourism === 'museum'],
  ['sight', 'Sehenswürdigkeit', (t) => ['castle', 'monument', 'ruins', 'manor'].includes(t.historic) || ['attraction', 'viewpoint'].includes(t.tourism)],
  ['memorial', 'Denkmal/Wegkreuz', (t) => ['memorial', 'wayside_shrine', 'wayside_cross'].includes(t.historic)],
  ['picnic', 'Rastplatz', (t) => t.tourism === 'picnic_site'],
  ['park', 'Park', (t) => t.leisure === 'park' && !!t.name],
  ['fire', 'Feuerwehr', (t) => t.amenity === 'fire_station'],
  ['police', 'Polizei', (t) => t.amenity === 'police'],
  ['ambulance', 'Rettungsstation', (t) => t.emergency === 'ambulance_station'],
  ['siren', 'Sirene', (t) => t.emergency === 'siren'],
  ['sos', 'Notrufsäule', (t) => t.emergency === 'phone'],
  ['wc', 'WC', (t) => t.amenity === 'toilets'],
  ['charge', 'Ladestation', (t) => t.amenity === 'charging_station'],
  ['school', 'Schule', (t) => t.amenity === 'school'],
  ['kindergarten', 'Kindergarten', (t) => t.amenity === 'kindergarten'],
  ['supermarket', 'Supermarkt', (t) => t.shop === 'supermarket'],
  ['townhall', 'Gemeindeamt', (t) => t.amenity === 'townhall'],
  ['post', 'Post', (t) => t.amenity === 'post_office'],
  ['bank', 'Bank', (t) => t.amenity === 'bank'],
];
// Orte: Schlüssel (Übersetzung: place.<schlüssel>)
const PLACE_KEYS = new Set(['restaurant', 'cafe', 'fast_food', 'pub', 'bar', 'pharmacy', 'bank', 'post_office', 'doctors', 'dentist', 'clinic', 'kindergarten', 'school', 'library', 'community_centre', 'townhall', 'place_of_worship', 'fuel', 'police', 'fire_station', 'hotel', 'museum', 'supermarket', 'bakery', 'butcher', 'hairdresser', 'convenience']);
const pois = [], lamps = [], places = [];
// Höhe (m) des Gebäudes, in dem ein Punkt liegt: schwebende Symbole sitzen dann über dem Dach
function roofHeightAt(x, z) {
  let best = 0;
  for (const b of buildings) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < b.p.length; i += 2) { minX = Math.min(minX, b.p[i]); maxX = Math.max(maxX, b.p[i]); minZ = Math.min(minZ, b.p[i + 1]); maxZ = Math.max(maxZ, b.p[i + 1]); }
    if (x < minX || x > maxX || z < minZ || z > maxZ) continue;
    const ring = []; for (let i = 0; i < b.p.length; i += 2) ring.push([b.p[i], b.p[i + 1]]);
    if (pointInPoly(x, z, ring)) best = Math.max(best, b.h + (b.rr || 0));
  }
  return best;
}
const centerOf = (el) => {
  if (el.type === 'node') return P.project(el.lat, el.lon);
  if (el.geometry) return centroid(proj(el.geometry));
  if (el.members) { const r = ringsOf(el)[0]; return r ? centroid(r) : null; }
  return null;
};
for (const el of raw.elements) {
  const t = el.tags;
  if (!t) continue;
  if (el.type === 'node' && t.highway === 'street_lamp') {
    const [x, z] = P.project(el.lat, el.lon);
    if (lamps.length < 20000 && !blocked(x, z, true)) lamps.push([r1(x), r1(z)]);
    continue;
  }
  const poi = POI_KIND.find(([, , test]) => test(t));
  if (poi && el.type !== 'relation') {
    const c = centerOf(el); if (!c) continue;
    const roof = roofHeightAt(c[0], c[1]); // jeder Punkt in einem Gebäude (auch Sirene auf dem Dach) schwebt über dem Dach
    pois.push({ k: poi[0], x: r1(c[0]), z: r1(c[1]), h: roof > 0 ? r1(roof) : undefined, n: t.name || undefined, ne: t['name:en'] && t['name:en'] !== t.name ? t['name:en'] : undefined, note: t.description || t.operator || t.network || t.ref || undefined, lines: t.route_ref || undefined });
    continue;
  }
  const AREA_KEYS = new Set(['pitch', 'sports_centre', 'park', 'playground', 'garden']);
  const lab = [t.amenity, t.shop, t.tourism].find((v) => PLACE_KEYS.has(v)) || (AREA_KEYS.has(t.leisure) ? t.leisure : undefined) || (t.landuse === 'cemetery' || t.amenity === 'grave_yard' ? 'cemetery' : undefined);
  const named = t.name && (lab || t.shop || t.tourism);
  if (named && !t.building) {
    const c = centerOf(el); if (!c) continue;
    places.push({ n: t.name, ne: t['name:en'] && t['name:en'] !== t.name ? t['name:en'] : undefined, k: lab || (t.shop ? 'shop' : 'sight'), x: r1(c[0]), z: r1(c[1]) });
  }
}
// Eigene Punkte der Gemeinde (places/<id>/pois.json): kommen zuerst und haben Vorrang vor OSM-Punkten gleicher Art im Umkreis von 15 m
const customFile = `places/${place.id}/pois.json`;
if (fs.existsSync(customFile)) {
  const { points, problems } = parseCustomPois(JSON.parse(fs.readFileSync(customFile, 'utf8')), { kinds: Object.keys(KINDS), bbox: cfg.bbox, project: (la, lo) => P.project(la, lo) });
  if (problems.length) { console.error(`${customFile}:\n  ` + problems.join('\n  ')); process.exit(1); }
  pois.unshift(...points);
  console.log(`Eigene Punkte: ${points.length} aus ${customFile}`);
}
// Haltestellen, die in OSM doppelt (Punkt + Bahnsteig) vorkommen, zusammenfassen (15 m)
const poiDedup = [];
// Einrichtungen (Feuerwehr, Polizei, Rettung) stehen in OSM oft als Gebäude und als Gelände: größerer Umkreis, Gebäude (mit Höhe) zuerst
const DEDUP_R = { fire: 60, police: 60, ambulance: 60, doctor: 40, dentist: 40, pharmacy: 40, restaurant: 30, cafe: 30, pub: 30, museum: 40, sight: 40, park: 80, school: 50, kindergarten: 40, supermarket: 30, townhall: 40, post: 30, bank: 30 };
for (const p of [...pois].sort((a, b) => (b.h ? 1 : 0) - (a.h ? 1 : 0))) if (!poiDedup.some((q) => q.k === p.k && Math.hypot(q.x - p.x, q.z - p.z) < (DEDUP_R[p.k] || 15))) poiDedup.push(p);
// Verschiedene Arten am selben Ort (z. B. Apotheke und Arzt im selben Haus): Symbole nebeneinander setzen, damit keines das andere verdeckt
for (let i = 0; i < poiDedup.length; i++) {
  const p = poiDedup[i]; let n = 0;
  for (let j = 0; j < i; j++) if (Math.hypot(poiDedup[j].x - p.x, poiDedup[j].z - p.z) < 6) n++;
  if (n) { p.x = r1(p.x + Math.ceil(n / 2) * 8 * (n % 2 ? 1 : -1)); }
}
const placeDedup = [];
for (const p of places) if (!placeDedup.some((q) => q.n === p.n && Math.hypot(q.x - p.x, q.z - p.z) < 40)) placeDedup.push(p);
// Unbenannte Spielplätze und Sportfelder auffindbar machen (wenn kein benannter Ort in der Nähe ist)
{
  // ohne Namen: Anzeige über Schlüssel (k = Art, s = Untertyp)
  const extra = [...playAreas.map((r) => { const c = centroid(r); return { k: 'playground', x: r1(c[0]), z: r1(c[1]) }; }), ...pitches.map((p) => ({ k: 'pitch', s: p.s, x: p.x, z: p.z }))];
  for (const e of extra) if (!placeDedup.some((q) => Math.hypot(q.x - e.x, q.z - e.z) < 40 && (q.k === e.k || q.k === 'sports_centre'))) placeDedup.push(e);
}
console.log(`Punkte: ${poiDedup.length} (${[...new Set(poiDedup.map((p) => p.k))].map((k) => k + ' ' + poiDedup.filter((p) => p.k === k).length).join(', ')}), ${lamps.length} Laternen, ${placeDedup.length} benannte Orte`);

// ---------- Bounds ----------
const [bx0, bz1] = P.project(cfg.bbox.south, cfg.bbox.west);
const [bx1, bz0] = P.project(cfg.bbox.north, cfg.bbox.east);
const bounds = { minX: r1(bx0), maxX: r1(bx1), minZ: r1(bz0), maxZ: r1(bz1) };

// ---------- Geländenetz aus dem DTM (nackte Erde, ohne Gebäude/Bäume) ----------
let terrainGrid = null, profileBase = null;
if (dtmR) {
  const STEP = 8; // Meter je Zelle
  const nx = Math.ceil((bounds.maxX - bounds.minX) / STEP) + 1, nz = Math.ceil((bounds.maxZ - bounds.minZ) / STEP) + 1;
  const hv = new Float32Array(nx * nz).fill(NaN);
  const off = [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    let sum = 0, n = 0;
    for (const [dx, dz] of off) {
      const [E, N] = toENscene(bounds.minX + i * STEP + dx, bounds.minZ + j * STEP + dz);
      const v = dtmR.at(E, N);
      if (Number.isFinite(v)) { sum += v; n++; }
    }
    if (n) hv[j * nx + i] = sum / n;
  }
  const valid = [...hv].filter(Number.isFinite).sort((a, b) => a - b);
  if (valid.length > hv.length * 0.5) {
    const base = valid[Math.floor(valid.length * 0.05)]; // tiefste ~5 % werden auf 0 gekappt (Boden-Ebene)
    for (let k = 0; k < hv.length; k++) if (!Number.isFinite(hv[k])) { // Lücken: nächster gültiger Wert in der Zeile, sonst Basis
      let v = base;
      for (let d = 1; d < 40; d++) { const l = hv[k - d], r = hv[k + d]; if (k - d >= 0 && Number.isFinite(l)) { v = l; break; } if (k + d < hv.length && Number.isFinite(r)) { v = r; break; } }
      hv[k] = v;
    }
    const i16 = new Int16Array(hv.length);
    for (let k = 0; k < hv.length; k++) i16[k] = Math.round((hv[k] - base) * 100);
    terrainGrid = { x0: bounds.minX, z0: bounds.minZ, step: STEP, nx, nz, base: r1(base), data: Buffer.from(i16.buffer).toString('base64') };
    console.log(`Geländenetz: ${nx}×${nz} Zellen à ${STEP} m, Basis ${r1(base)} m ü. A., ${(terrainGrid.data.length / 1024).toFixed(0)} KB`);
    profileBase = base;
  }
}

// ---------- Kleine Dinge (Etappe 56, siehe lib/details.mjs): Zäune, Mauern, Hecken, Bänke, Poller, Schutzwege ----------
const { barriers, furniture, zebras } = extractDetails(raw.elements, (la, lo) => P.project(la, lo), roads);
console.log(`Details: ${barriers.length} Zäune/Mauern/Hecken, ${furniture.length} Bänke/Mistkübel/Poller, ${zebras.length} Schutzwege`);

// ---------- Straßen-Höhenprofile aus dem 1-m-DTM (Etappe 55, siehe lib/road-profile.mjs) ----------
// Fahrstraßen (Klasse 0–2), Brücken und Tunnel bekommen `h` (cm relativ zur Rasterbasis, alle PROFILE_STEP m).
// Fußwege bleiben ohne Profil (sie werden in die Geländetextur gebacken).
let profileStep;
if (profileBase !== null) {
  const ground = (x, z) => { const [E, N] = toENscene(x, z); return dtmR.at(E, N) - profileBase; };
  const lines = [
    ...roads.filter((r) => r.k <= 2).map((r) => ({ ref: r, p: r.p, w: r.w, kind: 'road' })),
    ...bridges.map((r) => ({ ref: r, p: r.p, w: r.w, kind: 'bridge' })),
    ...tunnels.map((r) => ({ ref: r, p: r.p, w: r.w, kind: 'tunnel' })),
  ];
  const t0 = Date.now(), prof = computeProfiles(lines, ground);
  let n = 0, vals = 0;
  prof.forEach((h, i) => { if (h) { lines[i].ref.h = h; n++; vals += h.length; } });
  if (n) profileStep = PROFILE_STEP;
  console.log(`Straßenprofile: ${n} von ${lines.length} Linien, ${vals} Werte, ${Date.now() - t0} ms`);
}

const scene = {
  v: 1,
  name: cfg.name,
  origin: { lat: P.lat0, lon: P.lon0 },
  bounds,
  generated: new Date().toISOString(),
  heights: heightsSource,
  buildings, roads, bridges, tunnels, portals: tunnelPortals(tunnels), rails, waterways, land,
  culvertMouths: tunnelPortals(culverts), // Mündungen verrohrter Bäche/Gräben
  crossings: crossings.map((c) => ({ k: c.kind, x: Math.round(c.x * 10) / 10, z: Math.round(c.z * 10) / 10 })),
  trees: trees.map((t) => t.slice(0, t[2] === undefined ? 2 : 3)),
  terrain, terrainGrid, profileStep, pitches, playDevices, golfFlags, barriers, furniture, zebras,
  pois: poiDedup, lamps, places: placeDedup,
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
{ const problems = validateScene(scene); if (problems.length) { console.error('scene.json ist ungültig:\n - ' + problems.join('\n - ')); process.exit(1); } }
console.log('Gemeinde  scene.json     ', write(`${place.out}/gemeinde/data/scene.json`, scene));
console.log('Feuerwehr scene.json     ', write(`${place.out}/feuerwehr/data/scene.json`, scene));
console.log('Feuerwehr feuerwehr.json ', write(`${place.out}/feuerwehr/data/feuerwehr.json`, internal));
console.log(`\nGebäude ${buildings.length} (davon mit Höhenangabe ${buildings.filter((b) => !b.e).length}), Straßen ${roads.length}, Gleise ${rails.length}, Gewässer ${waterways.length + land.water.length}, Bäume ${trees.length}, Hydranten ${hydrants.length}, Feuerwehrhäuser ${uniqueStations.length}`);
