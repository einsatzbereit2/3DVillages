// Bachbetten: senkt das Geländenetz entlang von Bächen ab, damit das Wasser in einer Mulde fließt statt auf dem Boden zu liegen.
// Reine Rechnung auf dem Höhenraster (Meter, ohne Überhöhung), gut testbar.
//
// 1. Sohle: Entlang jedes Bachs wird ein Gefälle bestimmt, das nie ansteigt („Bach fließt nie bergauf“): laufendes Minimum des
//    Geländes in Fließrichtung (OSM-Linien sind flussabwärts gerichtet; bei Zweifel wird die Richtung mit weniger Aushub genommen).
// 2. Mulde: Rasterpunkte neben dem Bach werden auf Sohle − 1,2 m + Böschung abgesenkt. Das Raster ist grob (8 m), die Mulde deshalb
//    breiter als der Bach, und tief genug, dass die Sohle auch zwischen den Rasterpunkten unter dem Wasserband liegt.
// 3. Wo eine Straße oder Brücke den Bach quert, wird im Umkreis (6 m frei, bis 14 m Übergang) nicht abgesenkt (keine Dellen in
//    Fahrbahnen); die Straße selbst bleibt bis 22 m von der Querung samt Randstreifen unverändert, damit die Zufahrten nicht
//    in die Mulde sinken: das Wasserband liegt dort unter dem Gelände, der Bach „läuft durch einen Durchlass“. Straßen, die nur
//    parallel verlaufen, schränken nichts ein.
// Höhen dürfen dabei unter 0 sinken (die Grundfläche in world.js liegt dann tiefer).
import { makeHeightAt } from './terrain.js';

const smooth = (t) => { t = Math.min(Math.max(t, 0), 1); return t * t * (3 - 2 * t); };

function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  let t = l2 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return { d: Math.hypot(px - (ax + t * dx), pz - (az + t * dz)), t };
}

/** Zerlegt Linien ([{p:[x,z,…]}]) in Strecken [ax,az,bx,bz]. */
const segments = (lines) => { const out = []; for (const l of lines) for (let i = 0; i + 3 < l.p.length; i += 2) out.push([l.p[i], l.p[i + 1], l.p[i + 2], l.p[i + 3]]); return out; };

/** Kleinster Abstand zweier Strecken (0 bei Schnitt). */
function segDist(a, b) {
  const [ax, az, bx, bz] = a, [cx, cz, dx, dz] = b;
  const o = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
  if (o(ax, az, bx, bz, cx, cz) * o(ax, az, bx, bz, dx, dz) < 0 && o(cx, cz, dx, dz, ax, az) * o(cx, cz, dx, dz, bx, bz) < 0) return 0;
  return Math.min(distSeg(ax, az, cx, cz, dx, dz).d, distSeg(bx, bz, cx, cz, dx, dz).d, distSeg(cx, cz, ax, az, bx, bz).d, distSeg(dx, dz, ax, az, bx, bz).d);
}

/** Stellen, an denen ein Bach eine Straße/Brücke quert oder bis auf `tol` m berührt: [{x, z}] (Mitte der Bachstrecke). */
export function findCrossings(streams, avoid, tol = 4) {
  const out = [], av = segments(avoid);
  for (const s of segments(streams)) {
    const x0 = Math.min(s[0], s[2]) - tol, x1 = Math.max(s[0], s[2]) + tol, z0 = Math.min(s[1], s[3]) - tol, z1 = Math.max(s[1], s[3]) + tol;
    for (const r of av) {
      if (Math.max(r[0], r[2]) < x0 || Math.min(r[0], r[2]) > x1 || Math.max(r[1], r[3]) < z0 || Math.min(r[1], r[3]) > z1) continue;
      if (segDist(s, r) < tol) { out.push({ x: (s[0] + s[2]) / 2, z: (s[1] + s[3]) / 2 }); break; }
    }
  }
  return out;
}

/** Linie in Punkte alle ≤ `step` m teilen: [{x, z}]. */
function resample(p, step) {
  const out = [{ x: p[0], z: p[1] }];
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3], m = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
    for (let j = 1; j <= m; j++) out.push({ x: ax + ((bx - ax) * j) / m, z: az + ((bz - az) * j) / m });
  }
  return out;
}

/**
 * Sohle eines Bachs: nie ansteigend in Fließrichtung. `ground(x,z)` = Gelände (m).
 * @returns [{ x, z, bed }] in Fließrichtung (kann gegenüber der Eingabe umgekehrt sein)
 */
export function bedProfile(p, ground, { step = 4, slope = 0.002, maxCut = 1.2 } = {}) {
  const pts = resample(p, step), g = pts.map((q) => ground(q.x, q.z));
  const run = (order) => {
    const bed = new Array(pts.length); let prev = Infinity, dug = 0;
    order.forEach((i, k) => { const ds = k ? Math.hypot(pts[i].x - pts[order[k - 1]].x, pts[i].z - pts[order[k - 1]].z) : 0; prev = Math.max(Math.min(g[i], prev - slope * ds), g[i] - maxCut); bed[i] = prev; dug += g[i] - prev; }); // maxCut: tiefer als 2 m unter dem Gelände wird nicht gegraben (Sohle steigt dann mit)
    return { bed, dug };
  };
  const idx = pts.map((_, i) => i), fwd = run(idx), back = run([...idx].reverse());
  if (back.dug < fwd.dug) return [...pts].reverse().map((q, k) => ({ ...q, bed: back.bed[pts.length - 1 - k] })); // Linie lief bergauf: umgekehrt lesen
  return pts.map((q, i) => ({ ...q, bed: fwd.bed[i] }));
}

/** Sohlenhöhe am Punkt (nächster Profilpunkt, Suchraster 12 m); null, wenn kein Bach in der Nähe (maxDist). */
export function makeBedLookup(profiles, maxDist = 12) {
  const CELL = 12, cells = new Map();
  for (const prof of profiles) for (const q of prof) { const k = `${Math.floor(q.x / CELL)},${Math.floor(q.z / CELL)}`; (cells.get(k) || cells.set(k, []).get(k)).push(q); }
  return (x, z) => {
    let best = null, bd = maxDist;
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of cells.get(`${cx + i},${cz + j}`) || []) { const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; best = q.bed; } }
    return best;
  };
}

/**
 * Senkt `h` (Float32Array, nx*nz) entlang der Bäche ab.
 * @param tg       { nx, nz, step, x0, z0 }
 * @param streams  [{ p:[x,z,…], w }]
 * @param avoid    Linien, in deren Nähe nicht abgesenkt wird (Straßen, Brücken): [{ p }]
 * @param opt      cross = Kreuzungspunkte [{x,z}] (sonst aus der Geometrie), mouths = Rohr-Mündungen [{x,z,dx,dz}], drop = Absenkung der Muldenmitte unter die Sohle, reach = Breite der Mulde je Seite, keep/fade = Abstand zu Querungen
 * @returns { n: Anzahl abgesenkter Rasterpunkte, bedAt(x,z): Sohle oder null, profiles }
 */
export function carveChannels(h, tg, streams, avoid = [], { drop = 1.2, reach = 12, keep = 6, fade = 8, cross = null, mouths = [] } = {}) {
  const { nx, nz, step, x0, z0 } = tg, ground = makeHeightAt(tg, h.slice());
  const profiles = streams.map((s) => bedProfile(s.p, ground));
  const target = new Float32Array(nx * nz).fill(Infinity);
  for (const prof of profiles) for (let a = 0; a + 1 < prof.length; a++) {
    const A = prof[a], B = prof[a + 1];
    const i0 = Math.max(0, Math.floor((Math.min(A.x, B.x) - reach - x0) / step)), i1 = Math.min(nx - 1, Math.ceil((Math.max(A.x, B.x) + reach - x0) / step));
    const j0 = Math.max(0, Math.floor((Math.min(A.z, B.z) - reach - z0) / step)), j1 = Math.min(nz - 1, Math.ceil((Math.max(A.z, B.z) + reach - z0) / step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const { d, t } = distSeg(x0 + i * step, z0 + j * step, A.x, A.z, B.x, B.z);
      if (d >= reach) continue;
      const tgt = A.bed + (B.bed - A.bed) * t - drop + 2 * drop * smooth(d / reach) / 1; // Mitte: Sohle − drop, Rand: Sohle + drop
      if (tgt < target[j * nx + i]) target[j * nx + i] = tgt;
    }
  }
  const X = cross ?? findCrossings(streams, avoid), lim = keep + fade;
  // Straßenkorridor an Querungen: Die Zufahrten zu Brücke/Durchlass dürfen nicht in die Mulde sinken (sonst hängt das Deck schief über der Straße)
  const CORR = 22, roadSegs = [];
  for (const r of avoid) for (let i = 0; i + 3 < r.p.length; i += 2) roadSegs.push([r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3], (r.w || 4) / 2 + 2.5]); // X: Kreuzungspunkte (aus OSM-Daten oder, ohne diese, aus der Geometrie)
  let n = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    if (target[k] === Infinity || target[k] >= h[k]) continue;
    const x = x0 + i * step, z = z0 + j * step;
    let dm = Infinity;
    for (const c of X) { const d = Math.hypot(x - c.x, z - c.z); if (d < dm) dm = d; }
    let f = dm >= lim ? 1 : smooth((dm - keep) / fade);
    if (dm < CORR) for (const sg of roadSegs) { // nahe einer Querung: Straße samt Randstreifen unverändert, 4 m Übergang
      if (x < Math.min(sg[0], sg[2]) - sg[4] - 4 || x > Math.max(sg[0], sg[2]) + sg[4] + 4 || z < Math.min(sg[1], sg[3]) - sg[4] - 4 || z > Math.max(sg[1], sg[3]) + sg[4] + 4) continue;
      f = Math.min(f, smooth((distSeg(x, z, sg[0], sg[1], sg[2], sg[3]).d - sg[4]) / 4));
      if (f <= 0) break;
    }
    for (const m of mouths) { // Rohr: hinter der Mündung (unter der Straße) nicht absenken, davor (offener Bach) schon
      const t = (x - m.x) * m.dx + (z - m.z) * m.dz;
      const d = Math.hypot(x - m.x, z - m.z);
      if (t < 1.5 && d < lim) f = Math.min(f, smooth((d - keep) / fade));
    }
    if (f > 0) { h[k] -= (h[k] - target[k]) * f; n++; }
  }
  return { n, bedAt: makeBedLookup(profiles), profiles };
}
