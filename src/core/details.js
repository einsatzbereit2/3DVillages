// Kleine Dinge im Modell (Etappe 56): Zäune, Mauern, Hecken, Leitplanken, Bänke, Mistkübel, Poller,
// Schutzwege (Zebrastreifen) und Leitlinien in der Fahrbahnmitte. Daten: scene.json → barriers, furniture, zebras
// (scripts/lib/details.mjs). Reine Geometrie ohne three.js: je Teil { cls, v, pos:[x,y0,z…], ref:[Höhe je Vertex] },
// gezeichnet wird y = y0 + ref · Überhöhung (wie Brücken und Straßenprofile, world.js).
import { C } from './classes.js';
import { walk } from './profile.js';

// Maße in m (leicht übertrieben, sonst sieht man sie aus der Vogelperspektive nicht)
const BAR = {
  fence: { cls: C.trunk, t: 0.08, bottom: 0 },
  wall: { cls: C.wall + 3, t: 0.3, bottom: -0.2 },
  hedge: { cls: C.crown, t: 0.9, bottom: -0.1 },
  rail: { cls: C.rail, t: 0.12, bottom: 0.4 },
};
const ZEBRA = { stripe: 0.5, gap: 0.5, len: 3 }; // Schutzweg: 50-cm-Streifen, 3 m lang (in Fahrtrichtung)
const DASH = { len: 3, gap: 6, w: 0.2, keepOff: 8 }; // Leitlinie; keepOff: Abstand zu Straßenenden (Kreuzungen)

const part = (cls, v = 0) => ({ cls, v, pos: [], ref: [] });
const vtx = (acc, x, y, z, r) => { acc.pos.push(x, y, z); acc.ref.push(r); };
/** Viereck a-b-c-d (gegen den Uhrzeigersinn von außen gesehen) als zwei Dreiecke */
function quad(acc, a, b, c, d) { for (const q of [a, b, c, a, c, d]) vtx(acc, q[0], q[1], q[2], q[3]); }

/**
 * Quader entlang A→B (Breite t, von y0 bis y1), ohne Boden. ga/gb: Geländehöhe an A/B (ref).
 * Seiten nach außen gedreht (Normalen über die Wicklung).
 */
export function wallBox(acc, ax, az, bx, bz, t, y0, y1, ga, gb) {
  const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
  if (!l) return;
  const nx = (-dz / l) * (t / 2), nz = (dx / l) * (t / 2);
  const A0 = [ax + nx, y0, az + nz, ga], A1 = [ax + nx, y1, az + nz, ga], B0 = [bx + nx, y0, bz + nz, gb], B1 = [bx + nx, y1, bz + nz, gb];
  const a0 = [ax - nx, y0, az - nz, ga], a1 = [ax - nx, y1, az - nz, ga], b0 = [bx - nx, y0, bz - nz, gb], b1 = [bx - nx, y1, bz - nz, gb];
  quad(acc, A0, B0, B1, A1); // Seite +n
  quad(acc, b0, a0, a1, b1); // Seite −n
  quad(acc, A1, B1, b1, a1); // oben
  quad(acc, a0, A0, A1, a1); // Ende A
  quad(acc, B0, b0, b1, B1); // Ende B
}

/** Zäune, Mauern, Hecken, Leitplanken. ground(x, z) → Geländehöhe (m) */
export function barrierParts(barriers, ground) {
  const parts = Object.fromEntries(Object.keys(BAR).map((k) => [k, part(BAR[k].cls, 2)]));
  for (const b of barriers) {
    const d = BAR[b.k];
    if (!d) continue;
    const acc = parts[b.k], p = b.p, top = Math.max(b.h, d.bottom + 0.1);
    for (let i = 0; i + 3 < p.length; i += 2) wallBox(acc, p[i], p[i + 1], p[i + 2], p[i + 3], d.t, d.bottom, top, ground(p[i], p[i + 1]), ground(p[i + 2], p[i + 3]));
  }
  return Object.values(parts);
}

/** Kleiner Quader um (cx, cz) mit Längsachse `ang` (rad): Länge l, Tiefe d, von y0 bis y1, versetzt um (ox quer, oy längs) */
function box(acc, cx, cz, ang, l, d, y0, y1, g, ox = 0, ol = 0) {
  const ux = Math.cos(ang), uz = Math.sin(ang), qx = -uz, qz = ux;
  const mx = cx + ux * ol + qx * ox, mz = cz + uz * ol + qz * ox;
  wallBox(acc, mx - (ux * l) / 2, mz - (uz * l) / 2, mx + (ux * l) / 2, mz + (uz * l) / 2, d, y0, y1, g, g);
}

/** Bänke, Mistkübel, Poller. Einträge [art, x, z, winkel°] */
export function furnitureParts(items, ground) {
  const wood = part(C.trunk, 1), metal = part(C.rail, 0);
  for (const [k, x, z, deg] of items) {
    const g = ground(x, z), a = (deg * Math.PI) / 180;
    if (k === 0) { // Bank: Sitz, Lehne, zwei Füße
      box(wood, x, z, a, 1.8, 0.5, 0.42, 0.5, g);
      box(wood, x, z, a, 1.8, 0.08, 0.5, 0.95, g, 0.26);
      for (const s of [-0.75, 0.75]) box(metal, x, z, a, 0.08, 0.45, -0.1, 0.42, g, 0, s);
    } else if (k === 1) box(metal, x, z, a, 0.45, 0.45, -0.1, 0.85, g); // Mistkübel
    else box(metal, x, z, a, 0.18, 0.18, -0.1, 0.95, g); // Poller
  }
  return [wood, metal];
}

/** Streifen eines Schutzwegs (flach, Höhe = Fahrbahn). y: Versatz über der Fahrbahnhöhe h */
export function zebraStripes(acc, z, h, y) {
  const a = (z.a * Math.PI) / 180, ux = Math.cos(a), uz = Math.sin(a), qx = -uz, qz = ux; // u: Fahrtrichtung, q: quer
  const n = Math.max(2, Math.floor((z.w - 0.3) / (ZEBRA.stripe + ZEBRA.gap))), span = n * ZEBRA.stripe + (n - 1) * ZEBRA.gap;
  for (let i = 0; i < n; i++) {
    const o0 = -span / 2 + i * (ZEBRA.stripe + ZEBRA.gap), o1 = o0 + ZEBRA.stripe, L = ZEBRA.len / 2;
    const P = (o, l) => [z.x + qx * o + ux * l, y, z.z + qz * o + uz * l, h];
    quad(acc, P(o0, -L), P(o1, -L), P(o1, L), P(o0, L));
  }
}

/** Leitlinie (unterbrochen) in der Mitte einer Straße mit Profil at(s, x, z); nicht an den Enden und nicht über Schutzwegen */
export function centerDashes(acc, p, at, y, skip = []) {
  const pts = walk(p, 1), L = pts[pts.length - 1].s, period = DASH.len + DASH.gap;
  const point = (s) => { // Punkt am Weg s (linear zwischen den 1-m-Punkten)
    let lo = 0, hi = pts.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m].s <= s) lo = m; else hi = m; }
    const A = pts[lo], B = pts[hi], t = B.s > A.s ? (s - A.s) / (B.s - A.s) : 0;
    return [A.x + (B.x - A.x) * t, A.z + (B.z - A.z) * t];
  };
  for (let s0 = DASH.keepOff; s0 + DASH.len <= L - DASH.keepOff; s0 += period) {
    const s1 = s0 + DASH.len;
    if (skip.some((s) => s > s0 - 3 && s < s1 + 3)) continue;
    const [ax, az] = point(s0), [bx, bz] = point(s1), dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1;
    const nx = (-dz / l) * (DASH.w / 2), nz = (dx / l) * (DASH.w / 2), ha = at(s0, ax, az), hb = at(s1, bx, bz);
    quad(acc, [ax + nx, y, az + nz, ha], [bx + nx, y, bz + nz, hb], [bx - nx, y, bz - nz, hb], [ax - nx, y, az - nz, ha]);
  }
}

/** Hat die Straße eine Leitlinie? Hauptstraßen (Klasse 0–1) ab 6 m Breite (zwei Fahrstreifen) */
export const hasCenterLine = (r) => r.k <= 1 && r.w >= 6;
