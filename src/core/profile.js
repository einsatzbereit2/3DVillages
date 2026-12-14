// Straßen-Höhenprofil (Etappe 55): Straßen, Brücken und Unterführungen haben eine eigene Höhe entlang der Mittellinie,
// berechnet beim Datenaufbau aus dem 1-m-Laserscan (scripts/lib/road-profile.mjs). Der Viewer liest nur noch.
// Die Fahrbahn ist quer eben; seitliche „Schürzen“ reichen bis zum Gelände, wenn es tiefer liegt. Liegt das Gelände höher,
// wird es unter der Straße abgesenkt (carveRoads). So folgt das Gelände der Straße statt umgekehrt.
//
// Datenformat (scene.json): road.h = Höhen in cm (relativ zu terrainGrid.base) bei s = 0, step, 2·step, …, L
// (s = Weg entlang der Linie, letzter Wert immer genau am Ende). scene.profileStep = step (m).
// Reine Rechnung ohne three.js: wird vom Datenaufbau, vom Viewer und von den Tests benutzt.

export const PROFILE_STEP = 4;

/** Länge einer Linie [x,z,x,z,…] in m. */
export function polyLength(p) {
  let l = 0;
  for (let i = 0; i + 3 < p.length; i += 2) l += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]);
  return l;
}

/** Anzahl der Profilwerte für eine Linie der Länge L. */
export const profileCount = (L, step = PROFILE_STEP) => Math.floor(L / step + 1e-6) + 1 + (L - Math.floor(L / step + 1e-6) * step > 0.01 ? 1 : 0);

/** Weg s (m) der Profilstelle i. */
export const profileS = (i, n, L, step = PROFILE_STEP) => (i === n - 1 ? L : Math.min(i * step, L));

/** Höhe (m) am Weg s, linear zwischen den Profilwerten. */
export function profileAt(h, L, step = PROFILE_STEP) {
  const n = h.length;
  return (s) => {
    if (n === 1) return h[0] / 100;
    const i = Math.min(Math.max(Math.floor(s / step), 0), n - 2), a = profileS(i, n, L, step), b = profileS(i + 1, n, L, step);
    const t = b > a ? Math.min(Math.max((s - a) / (b - a), 0), 1) : 0;
    return (h[i] * (1 - t) + h[i + 1] * t) / 100;
  };
}

/** Linie in Punkte alle ≤ `step` m teilen, mit Weg s: [{x, z, s}]. Originalpunkte bleiben erhalten. */
export function walk(p, step) {
  const out = [{ x: p[0], z: p[1], s: 0 }];
  let s = 0;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3], l = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.ceil(l / step));
    for (let j = 1; j <= m; j++) out.push({ x: ax + ((bx - ax) * j) / m, z: az + ((bz - az) * j) / m, s: s + (l * j) / m });
    s += l;
  }
  return out;
}

/**
 * Fahrbahn mit ebenem Querschnitt und Schürzen. Reine Geometrie: je Vertex y0 (Versatz) und ref (Höhe in m),
 * gezeichnet wird y = y0 + ref · Überhöhung (wie Brücken und Portale, world.js `withOff`).
 * @param p       Mittellinie [x,z,…]
 * @param w       Breite (m)
 * @param at      (s, x, z) → Fahrbahnhöhe (m)
 * @param ground  (x, z) → Geländehöhe (m), für den Fuß der Schürze
 * @param y       Versatz der Fahrbahn über ihrer Höhe (m)
 * @returns { top: {pos, ref}, skirt: {pos, ref} }
 */
export function profileRibbon(p, w, at, ground, { y = 0.6, step = 3, skirtMin = 0.1, foot = -0.2 } = {}) {
  const top = { pos: [], ref: [] }, skirt = { pos: [], ref: [] };
  const pts = walk(p, step), n = pts.length;
  if (n < 2) return { top, skirt };
  const hw = w / 2, E = [];
  for (let i = 0; i < n; i++) {
    const q = pts[i], a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, n - 1)];
    let d1x = q.x - a.x, d1z = q.z - a.z, d2x = b.x - q.x, d2z = b.z - q.z;
    let l = Math.hypot(d1x, d1z) || 1; d1x /= l; d1z /= l;
    l = Math.hypot(d2x, d2z) || 1; d2x /= l; d2z /= l;
    if (i === 0) { d1x = d2x; d1z = d2z; }
    if (i === n - 1) { d2x = d1x; d2z = d1z; }
    let ax = d1x + d2x, az = d1z + d2z; l = Math.hypot(ax, az) || 1; ax /= l; az /= l;
    const nx = -az, nz = ax, off = hw / Math.max(nx * -d1z + nz * d1x, 0.5); // Gehrung an Knicken
    const h = at(q.s, q.x, q.z);
    const L = [q.x + nx * off, q.z + nz * off], R = [q.x - nx * off, q.z - nz * off];
    E.push({ h, L, R, gL: ground(L[0], L[1]), gR: ground(R[0], R[1]) });
  }
  const put = (acc, v) => { for (const [x, y0, z, ref] of v) { acc.pos.push(x, y0, z); acc.ref.push(ref); } };
  // Dreieck so drehen, dass die Normale (bei Überhöhung 1) in Richtung `dir` zeigt
  const tri = (acc, A, B, C, dir) => {
    const Y = (v) => v[1] + v[3];
    const ux = B[0] - A[0], uy = Y(B) - Y(A), uz = B[2] - A[2], vx = C[0] - A[0], vy = Y(C) - Y(A), vz = C[2] - A[2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    put(acc, cx * dir[0] + cy * dir[1] + cz * dir[2] < 0 ? [A, C, B] : [A, B, C]);
  };
  for (let i = 0; i < n - 1; i++) {
    const a = E[i], b = E[i + 1];
    const aL = [a.L[0], y, a.L[1], a.h], aR = [a.R[0], y, a.R[1], a.h], bL = [b.L[0], y, b.L[1], b.h], bR = [b.R[0], y, b.R[1], b.h];
    tri(top, aL, aR, bL, [0, 1, 0]); tri(top, bL, aR, bR, [0, 1, 0]);
    for (const side of ['L', 'R']) {
      const ga = side === 'L' ? a.gL : a.gR, gb = side === 'L' ? b.gL : b.gR;
      if (!(a.h - ga > skirtMin || b.h - gb > skirtMin)) continue; // Gelände liegt (fast) auf Fahrbahnhöhe: keine Schürze
      const A = a[side], B = b[side], mid = [(a.L[0] + a.R[0]) / 2, (a.L[1] + a.R[1]) / 2];
      const out = [A[0] - mid[0], 0, A[1] - mid[1]];
      const At = [A[0], y, A[1], a.h], Bt = [B[0], y, B[1], b.h], Af = [A[0], foot, A[1], Math.min(a.h, ga)], Bf = [B[0], foot, B[1], Math.min(b.h, gb)];
      tri(skirt, At, Af, Bt, out); tri(skirt, Bt, Af, Bf, out);
    }
  }
  return { top, skirt };
}

function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  let t = l2 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return { d: Math.hypot(px - (ax + t * dx), pz - (az + t * dz)), t };
}

/**
 * Senkt das Höhenraster `h` (m, nx·nz) unter Straßen ab, wo das Gelände höher als die Fahrbahn liegt (nie anheben).
 * Bis `hw + plateau` m von der Mitte: höchstens Fahrbahnhöhe + `lift`; danach Böschung mit Neigung `slope` (Höhe/Breite).
 * Das Raster ist grob (8 m): das Plateau ist eine Rasterweite breiter als die Fahrbahn, damit kein Dreieck durch sie ragt.
 * @param items [{ p, w, at(s, x, z) }]
 * @returns Anzahl abgesenkter Rasterpunkte
 */
export function carveRoads(h, tg, items, { lift = 0.1, plateau = tg.step, slope = 1, maxCut = 12 } = {}) {
  const { nx, nz, step, x0, z0 } = tg, target = new Float32Array(nx * nz).fill(Infinity);
  for (const it of items) {
    const pts = walk(it.p, step / 2), hw = it.w / 2, flatR = hw + plateau, reach = flatR + maxCut / slope;
    const hs = pts.map((q) => it.at(q.s, q.x, q.z));
    for (let a = 0; a + 1 < pts.length; a++) {
      const A = pts[a], B = pts[a + 1];
      const i0 = Math.max(0, Math.floor((Math.min(A.x, B.x) - reach - x0) / step)), i1 = Math.min(nx - 1, Math.ceil((Math.max(A.x, B.x) + reach - x0) / step));
      const j0 = Math.max(0, Math.floor((Math.min(A.z, B.z) - reach - z0) / step)), j1 = Math.min(nz - 1, Math.ceil((Math.max(A.z, B.z) + reach - z0) / step));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = j * nx + i;
        const { d, t } = distSeg(x0 + i * step, z0 + j * step, A.x, A.z, B.x, B.z);
        if (d >= reach) continue;
        const tgt = hs[a] + (hs[a + 1] - hs[a]) * t + lift + Math.max(d - flatR, 0) * slope;
        if (tgt < target[k]) target[k] = tgt;
      }
    }
  }
  let n = 0;
  for (let k = 0; k < h.length; k++) if (target[k] < h[k]) { h[k] = target[k]; n++; }
  return n;
}
