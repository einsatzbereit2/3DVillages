// Auswertung der Flächennutzung in data/<ort>/raw/osm.json:
//   npm run landuse            → Bericht auf dem Bildschirm und in data/<ort>/landuse.txt
// Zeigt: Fläche je OSM-Schlüssel (ha, Anteil an der BBox), wie viel der BBox keiner Fläche zugeordnet ist,
// und wie viele Gebäude außerhalb jeder Wohn-/Gewerbe-/Industriefläche liegen (Hinweis auf Lücken in OSM).
// Flächen die sich überlappen werden doppelt gezählt (Summe kann über 100 % liegen).
import fs from 'node:fs';
import { loadPlace } from './lib/place.mjs';
import { makeProjection, area, centroid, pointInPoly, assembleRings } from './lib/geo.mjs';

const place = loadPlace();
const cfg = place.cfg;
const rawPath = `${place.raw}/osm.json`;
if (!fs.existsSync(rawPath)) { console.error(`Datei fehlt: ${rawPath}`); process.exit(1); }
const raw = JSON.parse(fs.readFileSync(rawPath, 'utf8'));
const P = makeProjection(cfg.bbox);
const proj = (g) => g.map((n) => P.project(n.lat, n.lon));
const isClosed = (g) => g.length > 3 && g[0].lat === g.at(-1).lat && g[0].lon === g.at(-1).lon;
function ringsOf(el) {
  if (el.type === 'way' && el.geometry) return isClosed(el.geometry) ? [proj(el.geometry).slice(0, -1)] : [];
  if (el.type === 'relation' && el.members) {
    const outers = el.members.filter((m) => m.type === 'way' && m.geometry && (m.role === 'outer' || m.role === ''));
    return assembleRings(outers.map((m) => proj(m.geometry)));
  }
  return [];
}

// BBox in m² (Projektion ist metrisch, Ursprung in der Mitte); Flächen werden auf die BBox zugeschnitten
const [xa, za] = P.project(cfg.bbox.south, cfg.bbox.west), [xb, zb] = P.project(cfg.bbox.north, cfg.bbox.east);
const X0 = Math.min(xa, xb), X1 = Math.max(xa, xb), Z0 = Math.min(za, zb), Z1 = Math.max(za, zb);
const bboxArea = (X1 - X0) * (Z1 - Z0);
function clipEdge(poly, inside, cut) { // Sutherland–Hodgman, eine Kante
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], ia = inside(a), ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) out.push(cut(a, b));
  }
  return out;
}
function clipToBox(poly) {
  const at = (v, k) => (a, b) => { const t = (v - a[k]) / (b[k] - a[k]); return k === 0 ? [v, a[1] + t * (b[1] - a[1])] : [a[0] + t * (b[0] - a[0]), v]; };
  let p = poly;
  for (const [ins, cut] of [[(q) => q[0] >= X0, at(X0, 0)], [(q) => q[0] <= X1, at(X1, 0)], [(q) => q[1] >= Z0, at(Z0, 1)], [(q) => q[1] <= Z1, at(Z1, 1)]]) { if (!p.length) break; p = clipEdge(p, ins, cut); }
  return p;
}

const KEYS = ['landuse', 'natural', 'leisure', 'amenity', 'golf'];
const AMENITY_AREAS = new Set(['parking', 'school', 'kindergarten', 'grave_yard', 'fire_station', 'police']);
const stats = new Map(); // "schlüssel=wert" → { n, m2, named: [] }
const zoneRings = []; // Wohn/Gewerbe/Industrie
for (const el of raw.elements) {
  const t = el.tags; if (!t || t.building) continue;
  const rings = ringsOf(el); if (!rings.length) continue;
  const m2 = rings.reduce((s, r) => s + Math.abs(area(clipToBox(r))), 0);
  for (const k of KEYS) {
    if (!t[k]) continue;
    if (k === 'amenity' && !AMENITY_AREAS.has(t[k])) continue;
    const id = `${k}=${t[k]}`;
    const s = stats.get(id) || { n: 0, m2: 0, named: [] };
    s.n++; s.m2 += m2; if (t.name && s.named.length < 6) s.named.push(t.name);
    stats.set(id, s);
  }
  if (['residential', 'commercial', 'industrial', 'retail'].includes(t.landuse)) for (const r of rings) zoneRings.push({ r, kind: t.landuse });
}

const ha = (m2) => (m2 / 10000).toFixed(1).replace('.', ',');
const pct = (m2) => ((100 * m2) / bboxArea).toFixed(1).replace('.', ',');
const out = [];
out.push(`Flächennutzung ${cfg.name} – BBox ${ha(bboxArea)} ha`);
out.push('Fläche je OSM-Schlüssel (auf die BBox zugeschnitten; überlappende Flächen zählen mehrfach):', '');
const sorted = [...stats.entries()].sort((a, b) => b[1].m2 - a[1].m2);
for (const [id, s] of sorted) out.push(`  ${id.padEnd(30)} ${String(s.n).padStart(4)} Flächen  ${ha(s.m2).padStart(8)} ha  ${pct(s.m2).padStart(5)} %${s.named.length ? '   z. B. ' + s.named.slice(0, 3).join(', ') : ''}`);

// Abdeckung durch Landnutzung (grob: Summe der landuse-Flächen)
const lu = sorted.filter(([id]) => id.startsWith('landuse=')).reduce((s, [, v]) => s + v.m2, 0);
out.push('', `Summe landuse=* : ${ha(lu)} ha = ${pct(lu)} % der BBox (Rest: Straßen, Gebäude, Gärten, Lücken)`);

// Gebäude außerhalb von Wohn-/Gewerbe-/Industrieflächen
let total = 0, inside = 0; const outside = new Map();
for (const el of raw.elements) {
  const t = el.tags; if (!t?.building) continue;
  const rings = ringsOf(el); if (!rings.length) continue;
  const [cx, cz] = centroid(rings[0]); total++;
  if (zoneRings.some((z) => pointInPoly(cx, cz, z.r))) inside++; else outside.set(t.building, (outside.get(t.building) || 0) + 1);
}
out.push('', `Gebäude: ${total}, davon in einer Wohn-/Gewerbe-/Industriefläche: ${inside} (${(100 * inside / Math.max(total, 1)).toFixed(0)} %)`);
out.push(`außerhalb jeder solchen Fläche: ${total - inside}, häufigste Typen: ${[...outside.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `${k} ${n}`).join(', ')}`);
out.push('→ Je höher der Anteil außerhalb, desto lückenhafter ist die Zonierung in OSM.');

const text = out.join('\n');
console.log(text);
fs.writeFileSync(`data/${place.id}/landuse.txt`, text + '\n');
console.log(`\n→ data/${place.id}/landuse.txt`);
