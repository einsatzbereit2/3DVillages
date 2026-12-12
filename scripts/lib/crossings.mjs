// Kreuzungen Gewässer × Straße/Gleis aus OSM-Ways, mit Einordnung nach den OSM-Tags.
// Reine Rechnung (ohne Dateizugriff), getestet in tests/crossings.test.mjs.
//
// Einordnung (nach OSM-Wiki: Key:bridge, Tag:tunnel=culvert, Key:ford, Key:layer):
//   bridge    Straße/Gleis mit bridge=* (nicht „no“): Bach läuft darunter
//   culvert   Bach mit tunnel=culvert/flooded, culvert=*, covered=yes oder layer<0 mit tunnel: Bach läuft in einem Rohr darunter
//   ford      ford=yes an Straße oder Bach: Wasser läuft über die Straße
//   layers    kein Bauwerk getaggt, aber unterschiedliche layer: Hinweis auf fehlende Tags
//   unclear   keine Angabe (mit gemeinsamem Knoten = vermutlich Furt/Kartierlücke, ohne = Linien kreuzen sich nur)

const num = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : 0; };
const yes = (v) => v && v !== 'no';

/** Schnittpunkt zweier Strecken (Meter-Koordinaten) oder null. */
export function segIntersect(a, b, c, d) {
  const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1];
  const den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + t * rx, a[1] + t * rz] : null;
}

/** Gibt die Einordnung (siehe oben) für ein Paar OSM-Tags zurück. */
export function classify(water, other, sharedNode) {
  const wt = water.tags || {}, ot = other.tags || {};
  if (yes(ot.bridge)) return 'bridge';
  if (yes(wt.bridge)) return 'bridge'; // Aquädukt: Bach läuft über die Straße
  if ((wt.tunnel && wt.tunnel !== 'no') || yes(wt.culvert) || wt.covered === 'yes') return 'culvert';
  if (yes(ot.tunnel)) return 'bridge'; // Straße im Tunnel: Bach oben, Straße unten – für den Bach kein Problem
  if (yes(wt.ford) || yes(ot.ford)) return 'ford';
  if (num(wt.layer) !== num(ot.layer)) return 'layers';
  return sharedNode ? 'unclear-shared' : 'unclear';
}

/**
 * @param ways    OSM-Ways mit geometry [{lat,lon}] (Overpass „out geom“)
 * @param project (lat, lon) → [x, z] in Metern
 * @returns [{ kind, x, z, water: way, other: way, shared }]
 */
export function findCrossings(ways, project) {
  const isWater = (w) => ['stream', 'river', 'canal', 'drain', 'ditch'].includes(w.tags?.waterway);
  const isOther = (w) => w.tags && ((w.tags.highway && w.tags.area !== 'yes') || ['rail', 'light_rail', 'tram', 'narrow_gauge'].includes(w.tags.railway));
  const prep = (w) => ({ w, p: w.geometry.map((n) => project(n.lat, n.lon)), ids: new Set(w.geometry.map((n) => `${n.lat},${n.lon}`)) });
  const waters = ways.filter((w) => w.type === 'way' && w.geometry?.length > 1 && isWater(w)).map(prep);
  const others = ways.filter((w) => w.type === 'way' && w.geometry?.length > 1 && isOther(w)).map(prep);
  const out = [];
  for (const a of waters) for (const b of others) {
    const shared = [...a.ids].some((id) => b.ids.has(id));
    let hit = null;
    for (let i = 0; i + 1 < a.p.length && !hit; i++) for (let j = 0; j + 1 < b.p.length && !hit; j++) hit = segIntersect(a.p[i], a.p[i + 1], b.p[j], b.p[j + 1]);
    if (!hit && shared) { const id = [...a.ids].find((i) => b.ids.has(i)).split(',').map(Number); hit = project(id[0], id[1]); } // Linien berühren sich nur im gemeinsamen Knoten
    if (hit) out.push({ kind: classify(a.w, b.w, shared), x: hit[0], z: hit[1], water: a.w, other: b.w, shared });
  }
  return out;
}
