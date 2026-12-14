// Tunnelportale: reine Geometrie (ohne three.js), je Vertex `y0` (Versatz in m) und `ref` (Bezugshöhe des Geländes in m).
// Gezeichnet wird y = y0 + ref * Überhöhung (siehe world.js `withOff`) – so passt alles bei jeder Überhöhung zum Gelände.
//
// Ein Portal besteht aus: Stirnwand mit Flügelmauern (Beton), dunkler Öffnung samt Laibung und einem Erdhügel,
// der von der Oberkante der Wand sanft in das Gelände ausläuft. Dadurch steht kein Portal mehr frei im Gelände.
// Tunnel, die in flachem Gelände liegen oder kurz sind und ein Höhenprofil haben (Unterführungen), bekommen kein Portal
// und werden als Straße gezeichnet (siehe tunnelPlan).
import { C } from './classes.js';

export const WING = 6;      // Flügelmauer je Seite (m)
export const DEPTH = 18;    // Länge des Erdhügels hinter der Wand (m)
const STEP = 1.5, ROWS = 9, FLAT_LIMIT = 2.0;

const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const ease = (s) => s * s * (3 - 2 * s);

/** Fasst Tunnelstücke zu Ketten zusammen (gemeinsame Endpunkte, Toleranz `tol` m). Rückgabe: Listen von Indizes in `tunnels`. */
export function tunnelChains(tunnels, tol = 2) {
  const parent = tunnels.map((_, i) => i), find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const ends = tunnels.map((t) => [[t.p[0], t.p[1]], [t.p[t.p.length - 2], t.p[t.p.length - 1]]]);
  for (let i = 0; i < tunnels.length; i++) for (let j = i + 1; j < tunnels.length; j++) {
    if (ends[i].some((a) => ends[j].some((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= tol))) parent[find(j)] = find(i);
  }
  const by = new Map();
  tunnels.forEach((_, i) => { const r = find(i); if (!by.has(r)) by.set(r, []); by.get(r).push(i); });
  return [...by.values()];
}

/** Flach = das Gelände über der ganzen Kette schwankt um weniger als `limit` m (Unterführung statt Berg). */
export function chainIsFlat(tunnels, chain, heightAt, limit = FLAT_LIMIT) {
  let lo = Infinity, hi = -Infinity;
  for (const i of chain) {
    const p = tunnels[i].p;
    for (let k = 0; k + 3 < p.length; k += 2) {
      const l = Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]), n = Math.max(1, Math.ceil(l / 6));
      for (let s = 0; s <= n; s++) { const h = heightAt(p[k] + (p[k + 2] - p[k]) * s / n, p[k + 1] + (p[k + 3] - p[k + 1]) * s / n); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    }
  }
  return hi - lo < limit;
}

/** Ketten bis zu dieser Länge (m) mit Höhenprofil sind Unterführungen: Straße gerade durch, Gelände wird eingeschnitten. */
export const UNDERPASS_MAX = 200;

/**
 * Welche Tunnelstücke werden als Straße gezeichnet und welche Portale behalten wir.
 * - under: Unterführungen mit Höhenprofil (Etappe 55): Fahrbahn auf dem Profil (gerade zwischen den Zufahrten), kein Portal
 * - road:  flache Tunnel ohne Profil (ältere scene.json): Straße auf dem Gelände, kein Portal
 * - sonst: Bergtunnel, nur Portale
 */
export function tunnelPlan(tunnels, portals, heightAt) {
  const road = [], under = [], flatEnds = [];
  for (const ch of tunnelChains(tunnels)) {
    const flat = chainIsFlat(tunnels, ch, heightAt);
    const len = ch.reduce((a, i) => a + tunnels[i].p.reduce((l, _, k, p) => (k % 2 || k + 3 >= p.length ? l : l + Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1])), 0), 0);
    const profiled = ch.every((i) => Array.isArray(tunnels[i].h));
    const list = profiled && (len <= UNDERPASS_MAX || flat) ? under : flat ? road : null;
    if (!list) continue;
    for (const i of ch) { list.push(tunnels[i]); const p = tunnels[i].p; flatEnds.push([p[0], p[1]], [p[p.length - 2], p[p.length - 1]]); }
  }
  const keep = portals.filter((pt) => !flatEnds.some((e) => Math.hypot(e[0] - pt.x, e[1] - pt.z) <= 3));
  return { road, under, portals: keep };
}

/**
 * Teile eines Portals: [[{pos, ref}, Klasse], …] – Wand (Beton), Öffnung (dunkel), Erdhügel (grün).
 * (dx, dz) zeigt aus dem Tunnel heraus, w = Fahrbahnbreite.
 */
export function portalParts(pt, heightAt) {
  const { x, z, dx, dz, w } = pt, lx = dz, lz = -dx; // lx/lz: Querrichtung
  const P = (u, o) => [x + lx * u + dx * o, z + lz * u + dz * o];
  const g = (u, o) => { const q = P(u, o); return heightAt(q[0], q[1]); };
  const ho = w / 2 + 0.4, hOpen = w < 4 ? 2.6 : 4.6, hTop = hOpen + 0.7, gC = g(0, 0.6);
  const wall = { pos: [], ref: [] }, dark = { pos: [], ref: [] }, mound = { pos: [], ref: [] };
  const V = (u, o, y0, ref) => { const q = P(u, o); return [q[0], y0, q[1], ref]; };
  const tri = (acc, a, b, c) => { for (const v of [a, b, c]) { acc.pos.push(v[0], v[1], v[2]); acc.ref.push(v[3]); } };
  // A,B in einer Reihe, C,D in der nächsten; Reihenfolge so, dass die Normale zu +dir zeigt (flip = umgekehrt)
  const quad = (acc, A, B, C, D, flip = false) => { if (flip) { tri(acc, A, C, B); tri(acc, B, C, D); } else { tri(acc, A, B, C); tri(acc, B, D, C); } };

  // Stützstellen quer zur Fahrtrichtung: links Flügel, Öffnung, rechts Flügel
  const us = [];
  for (let u = -ho - WING; u < -ho - 0.01; u += STEP) us.push(u);
  us.push(-ho, ho);
  for (let u = ho + STEP; u < ho + WING - 0.01; u += STEP) us.push(u);
  us.push(ho + WING); us.sort((a, b) => a - b);
  const top = (u) => { const t = clamp((Math.abs(u) - ho) / WING, 0, 1); return { ref: g(u, 0.6), y0: hTop * (1 - t) + 0.35 * t }; };

  // Stirnwand: Flügel (voll) und Sturz über der Öffnung
  for (let i = 0; i < us.length - 1; i++) {
    const u0 = us[i], u1 = us[i + 1], t0 = top(u0), t1 = top(u1);
    if (u0 >= -ho - 1e-6 && u1 <= ho + 1e-6) {
      quad(wall, V(u0, 0.6, hOpen, gC), V(u1, 0.6, hOpen, gC), V(u0, 0.6, t0.y0, gC), V(u1, 0.6, t1.y0, gC)); // Sturz
    } else {
      quad(wall, V(u0, 0.6, -1, g(u0, 0.6)), V(u1, 0.6, -1, g(u1, 0.6)), V(u0, 0.6, t0.y0, t0.ref), V(u1, 0.6, t1.y0, t1.ref));
    }
  }
  // Erdhügel: von der Wandoberkante sanft hinab auf das Gelände
  for (let r = 0; r < ROWS; r++) {
    const o0 = 0.6 - (0.6 + DEPTH) * r / ROWS, o1 = 0.6 - (0.6 + DEPTH) * (r + 1) / ROWS, s0 = ease(r / ROWS), s1 = ease((r + 1) / ROWS);
    const at = (u, o, s) => { const t = top(u); return V(u, o, t.y0 * (1 - s) + 0.08 * s, t.ref * (1 - s) + g(u, o) * s); };
    for (let i = 0; i < us.length - 1; i++) quad(mound, at(us[i], o0, s0), at(us[i + 1], o0, s0), at(us[i], o1, s1), at(us[i + 1], o1, s1));
  }
  // Öffnung und Laibung (dunkel)
  const b = -0.3;
  quad(dark, V(-ho + 0.2, 0.64, b, gC), V(ho - 0.2, 0.64, b, gC), V(-ho + 0.2, 0.64, hOpen, gC), V(ho - 0.2, 0.64, hOpen, gC));
  quad(dark, V(-ho + 0.2, 0.64, hOpen, gC), V(ho - 0.2, 0.64, hOpen, gC), V(-ho + 0.2, -3, hOpen, gC), V(ho - 0.2, -3, hOpen, gC), true); // Decke (Normale nach unten)
  quad(dark, V(ho - 0.2, 0.64, b, gC), V(ho - 0.2, -3, b, gC), V(ho - 0.2, 0.64, hOpen, gC), V(ho - 0.2, -3, hOpen, gC), true);      // rechte Laibung
  quad(dark, V(-ho + 0.2, 0.64, b, gC), V(-ho + 0.2, -3, b, gC), V(-ho + 0.2, 0.64, hOpen, gC), V(-ho + 0.2, -3, hOpen, gC));       // linke Laibung
  return [[wall, C.urban], [dark, C.dark], [mound, C.green]];
}
