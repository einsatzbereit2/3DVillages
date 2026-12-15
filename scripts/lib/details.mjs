// Kleine Dinge aus OSM (Etappe 56): Zäune, Mauern, Hecken, Leitplanken, Bänke, Mistkübel, Poller, Schutzwege.
// Reine Rechnung, Projektion kommt als Funktion herein – siehe tests/details.test.mjs.
//
// Ausgabe (scene.json):
//   barriers:  [{ k: 'fence' | 'wall' | 'hedge' | 'rail', p: [x,z,…], h }]   h = Höhe in m
//   furniture: [[art, x, z, winkel°]]   art: 0 Bank, 1 Mistkübel, 2 Poller; winkel = Längsachse, 0° = Osten (+x), z nach Süden
//   zebras:    [{ r, s, x, z, a, w }]   r = Index in roads, s = Weg entlang der Straße (m), a = Fahrtrichtung (°), w = Breite

export const FURNITURE = ['bench', 'waste_basket', 'bollard'];

const BARRIER = {
  fence: ['fence', 1.3], wall: ['wall', 1.8], retaining_wall: ['wall', 1.0], city_wall: ['wall', 3], hedge: ['hedge', 1.6], guard_rail: ['rail', 0.75],
};
const MAX_BARRIERS = 30000, MAX_FURNITURE = 20000;
const r1 = (v) => Math.round(v * 10) / 10;
const key = (x, z) => `${Math.round(x * 10)},${Math.round(z * 10)}`;

/** Höhe aus dem Tag `height` (m), sonst Standard; vernünftig begrenzt. */
export function barrierHeight(t, def) {
  const v = parseFloat(String(t.height ?? '').replace(',', '.'));
  return Number.isFinite(v) && v > 0 ? Math.min(Math.max(v, 0.3), 4) : def;
}

/** Ist der Übergang ein Schutzweg (Zebrastreifen)? In Österreich sind markierte Übergänge Schutzwege. */
export function isZebra(t) {
  if (t.highway !== 'crossing') return false;
  if (t['crossing:markings'] === 'no' || t.crossing === 'unmarked' || t.crossing === 'no') return false;
  return t.crossing_ref === 'zebra' || t.crossing === 'zebra' || t['crossing:markings'] === 'zebra' || t['crossing:markings'] === 'yes'
    || ['marked', 'uncontrolled', 'traffic_signals'].includes(t.crossing);
}

const lineLen = (p) => { let l = 0; for (let i = 0; i + 3 < p.length; i += 2) l += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); return l; };

/** Richtung (°, 0 = +x) der nächsten Straße im Umkreis `maxD`, sonst null. */
export function nearestRoadAngle(roads, x, z, maxD = 12) {
  let best = maxD, ang = null;
  for (const r of roads) {
    const p = r.p;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, l2 = dx * dx + dz * dz;
      if (!l2) continue;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
      const d = Math.hypot(x - ax - t * dx, z - az - t * dz);
      if (d < best) { best = d; ang = (Math.atan2(dz, dx) * 180) / Math.PI; }
    }
  }
  return ang;
}

/**
 * @param elements  OSM-Elemente (Overpass-JSON mit geometry)
 * @param project   (lat, lon) → [x, z]
 * @param roads     fertige Straßenliste der Szene [{ k, w, p }] (für Schutzwege und die Ausrichtung der Bänke)
 */
export function extractDetails(elements, project, roads) {
  const barriers = [], furniture = [], zebras = [];
  // Straßenpunkte (Fahrstraßen) → Straße, Weg s, Richtung: Schutzwege liegen in OSM auf einem Punkt der Straße
  const at = new Map();
  roads.forEach((r, ri) => {
    if (r.k > 2) return;
    let s = 0;
    const n = r.p.length / 2;
    for (let i = 0; i < n; i++) {
      if (i) s += Math.hypot(r.p[i * 2] - r.p[i * 2 - 2], r.p[i * 2 + 1] - r.p[i * 2 - 1]);
      const a = Math.max(i - 1, 0), b = Math.min(i + 1, n - 1);
      const ang = (Math.atan2(r.p[b * 2 + 1] - r.p[a * 2 + 1], r.p[b * 2] - r.p[a * 2]) * 180) / Math.PI;
      const k = key(r.p[i * 2], r.p[i * 2 + 1]);
      if (!at.has(k) || r.k < roads[at.get(k).r].k) at.set(k, { r: ri, s: r1(s), a: r1(ang), w: r.w });
    }
  });
  const pushBollardLine = (pts) => { // Pollerreihe als Linie: alle 1,5 m einer
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.round(l / 1.5));
      for (let j = i ? 1 : 0; j <= m; j++) furniture.push([2, r1(ax + ((bx - ax) * j) / m), r1(az + ((bz - az) * j) / m), 0]);
    }
  };
  for (const el of elements) {
    const t = el.tags;
    if (!t) continue;
    if (el.type === 'way' && el.geometry?.length >= 2 && t.barrier) {
      const pts = el.geometry.map((g) => project(g.lat, g.lon));
      if (t.barrier === 'bollard') { if (furniture.length < MAX_FURNITURE) pushBollardLine(pts); continue; }
      const def = BARRIER[t.barrier];
      if (!def || barriers.length >= MAX_BARRIERS) continue;
      const p = []; for (const [x, z] of pts) p.push(r1(x), r1(z));
      if (lineLen(p) < 2) continue;
      barriers.push({ k: def[0], p, h: barrierHeight(t, def[1]) });
      continue;
    }
    if (el.type !== 'node') continue;
    if (t.highway === 'crossing' && isZebra(t)) {
      const [x, z] = project(el.lat, el.lon), hit = at.get(key(r1(x), r1(z)));
      if (hit) zebras.push({ r: hit.r, s: hit.s, x: r1(x), z: r1(z), a: hit.a, w: hit.w });
      continue;
    }
    const kind = t.amenity === 'bench' || t.leisure === 'picnic_table' ? 0 : t.amenity === 'waste_basket' ? 1 : t.barrier === 'bollard' ? 2 : -1;
    if (kind < 0 || furniture.length >= MAX_FURNITURE) continue;
    const [x, z] = project(el.lat, el.lon);
    const dir = parseFloat(t.direction);
    // Winkel = Längsachse (0° = Osten). direction (Blickrichtung, Kompass) dreht die Längsachse auf genau diesen Wert; sonst parallel zur nächsten Straße
    let a = Number.isFinite(dir) ? dir : kind === 0 ? nearestRoadAngle(roads, x, z) : 0;
    if (a === null) a = (el.id * 37) % 180;
    furniture.push([kind, r1(x), r1(z), Math.round(a)]);
  }
  return { barriers, furniture, zebras };
}
