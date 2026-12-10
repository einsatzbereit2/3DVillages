// Dachform-Erkennung aus Laserscan-Höhen (nDSM = DSM − DTM) innerhalb eines Gebäudegrundrisses.
// Modelle (alle linear in den zwei Parametern a = Traufhöhe, s = Neigung):
//   flach:  h = a
//   Sattel: h = a + s·(W − |u|)                  First entlang der Achse v
//   Walm:   h = a + s·min(W − |u|, L − |v|)
//   Pult:   h = a + s·(u + W)
// u = Koordinate quer zum First, v = entlang des Firsts; W, L = halbe Ausdehnung des Grundrisses in u bzw. v.
// Der Winkel θ ist die Richtung des Firsts in Szenenkoordinaten (x = Ost, z = Süd): v-Achse = (cosθ, sinθ), u-Achse = (−sinθ, cosθ).

const clampN = (v, a, b) => Math.min(Math.max(v, a), b);

export function frame(ring, theta) {
  const c = Math.cos(theta), s = Math.sin(theta);
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const [x, z] of ring) {
    const u = -x * s + z * c, v = x * c + z * s;
    u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
  }
  return { theta, cu: (u0 + u1) / 2, cv: (v0 + v1) / 2, W: (u1 - u0) / 2, L: (v1 - v0) / 2 };
}
export const toUV = (f, x, z) => {
  const c = Math.cos(f.theta), s = Math.sin(f.theta);
  return [-x * s + z * c - f.cu, x * c + z * s - f.cv];
};

// Winkel (mod π) mit kleinster umschließender Fläche, aus den Kantenrichtungen des Grundrisses
export function minAreaAngle(ring) {
  let best = { area: Infinity, theta: 0 };
  const seen = new Set();
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
    if (Math.hypot(bx - ax, bz - az) < 0.5) continue;
    let th = Math.atan2(bz - az, bx - ax) % Math.PI; if (th < 0) th += Math.PI;
    const key = Math.round(th * 200);
    if (seen.has(key)) continue; seen.add(key);
    const f = frame(ring, th);
    const area = f.W * f.L * 4;
    if (area < best.area - 1e-6) best = { area, theta: th };
  }
  return best.theta;
}

function distToEdges(ring, x, z) {
  let m = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    let t = l2 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0; t = clampN(t, 0, 1);
    m = Math.min(m, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return m;
}

// zwei-Parameter-Regression h = a + s·g mit Ausreißerkappung (Schornsteine, Gauben, Baumkronen)
function fit(g, h) {
  let idx = h.map((_, i) => i);
  let a = 0, s = 0, rmse = Infinity;
  for (let it = 0; it < 3; it++) {
    const n = idx.length;
    let sg = 0, sh = 0, sgg = 0, sgh = 0;
    for (const i of idx) { sg += g[i]; sh += h[i]; sgg += g[i] * g[i]; sgh += g[i] * h[i]; }
    const den = n * sgg - sg * sg;
    s = Math.abs(den) < 1e-9 ? 0 : (n * sgh - sg * sh) / den;
    a = (sh - s * sg) / n;
    const res = h.map((v, i) => Math.abs(v - a - s * g[i]));
    const sorted = idx.map((i) => res[i]).sort((p, q) => p - q);
    rmse = Math.sqrt(idx.reduce((t, i) => t + res[i] * res[i], 0) / n);
    if (it < 2) { const cut = sorted[Math.floor(sorted.length * 0.85)] + 1e-9; idx = h.map((_, i) => i).filter((i) => res[i] <= cut); }
  }
  // rmse über alle Stichproben (damit Modelle fair verglichen werden)
  const all = Math.sqrt(h.reduce((t, v, i) => t + (v - a - s * g[i]) ** 2, 0) / h.length);
  return { a, s, rmse: all };
}

const SHIFT = [-2, -1, 0, 1, 2];
const median = (arr) => { const s = arr.slice().sort((p, q) => p - q); return s[Math.floor(s.length / 2)]; };

/**
 * ring: [[x,z],…] Grundriss (Szenen-Meter), pts: [[x,z,h],…] nDSM-Werte im Grundriss.
 * Rückgabe: { type: 0 flach | 1 Sattel | 2 Walm | 3 Pult, h: Traufhöhe, rise, angle (Grad), rmse, rmseFlat }
 */
export function fitRoof(ring, pts) {
  let use = pts.filter(([x, z]) => distToEdges(ring, x, z) >= 0.7); // Dachüberstand/Wand am Rand ignorieren
  if (use.length < 12) use = pts;
  // Boden-/Wandpunkte (Grundriss ist oft gegen den Scan verschoben): deutlich tiefer als das Dach ausschließen
  { const sh = use.map((p) => p[2]).sort((p, q) => p - q), p90 = sh[Math.floor(sh.length * 0.9)];
    const roofy = use.filter((p) => p[2] >= Math.max(1.0, 0.5 * p90));
    if (roofy.length >= 12) use = roofy; }
  const H = use.map((p) => p[2]);
  const med = median(H);
  const flat = { type: 0, h: med, rise: 0, angle: 0 };
  const dev = Math.sqrt(H.reduce((t, v) => t + (v - med) ** 2, 0) / H.length);
  flat.rmse = dev; flat.rmseFlat = dev;
  if (use.length < 12) { flat.why = 'wenig Daten'; return flat; }

  const th0 = minAreaAngle(ring);
  const thetas = [th0];
  const f0 = frame(ring, th0);
  if (f0.L < f0.W * 1.4) thetas.push(th0 + Math.PI / 2); // fast quadratisch: First kann in beide Richtungen laufen
  let best = null, closest = null;
  for (const theta of thetas) {
    const f0t = frame(ring, theta);
    if (f0t.W < 1.5 || f0t.L < 1.5) continue;
   for (const du of SHIFT) for (const dv of SHIFT) {
    const f = { ...f0t, cu: f0t.cu + du, cv: f0t.cv + dv };
    const U = [], V = [];
    for (const [x, z] of use) { const [u, v] = toUV(f, x, z); U.push(u); V.push(v); }
    const models = [
      ['gable', 1, (i) => f.W - Math.abs(U[i]), 1.0],
      ['hip', 2, (i) => Math.min(f.W - Math.abs(U[i]), f.L - Math.abs(V[i])), 1.12],
      ['shed', 3, (i) => U[i] + f.W, 1.25],
    ];
    for (const [, type, gf, penalty] of models) {
      const g = H.map((_, i) => gf(i));
      let r = fit(g, H);
      let ang = theta;
      if (r.s < 0 && type === 3) { // Pult fällt zur anderen Seite: Achse drehen
        ang = theta + Math.PI;
        const g2 = H.map((_, i) => f.W - U[i]);
        r = fit(g2, H);
      }
      if (r.s <= 0) continue;
      const wref = type === 3 ? 2 * f.W : type === 2 ? Math.min(f.W, f.L) : f.W;
      const rise = r.s * wref;
      const slopeOk = type === 3 ? r.s > 0.08 && r.s < 0.7 : r.s > 0.2 && r.s < 1.3;
      const score = r.rmse * penalty;
      if (!closest || score < closest.score) closest = { type, s: r.s, rise, rmse: r.rmse, score, slopeOk };
      if (!slopeOk || rise < 0.9 || rise > 12) continue;
      if (!best || score < best.score) best = { type, h: r.a, rise, angle: ang, rmse: r.rmse, score };
    }
   }
  }
  // Dachform nur übernehmen, wenn sie die Daten klar besser erklärt als ein Flachdach
  if (best && best.rmse < 0.75 * dev && best.rmse < 0.95 && best.h > 1.5) {
    let deg = (best.angle * 180) / Math.PI % 360; if (deg < 0) deg += 360;
    return { type: best.type, h: best.h, rise: best.rise, angle: Math.round(deg), rmse: best.rmse, rmseFlat: dev };
  }
  if (!closest) flat.why = 'keine Steigung';
  else if (!best) flat.why = !closest.slopeOk ? 'Neigung unplausibel' : closest.rise < 0.9 ? 'Anstieg < 0,9 m' : 'Anstieg > 12 m';
  else flat.why = best.rmse >= 0.95 ? 'Fehler > 0,95 m' : 'kein klarer Gewinn ggü. flach';
  flat.cand = closest ? { type: closest.type, slope: +closest.s.toFixed(2), rise: +closest.rise.toFixed(2), rmse: +closest.rmse.toFixed(2) } : null;
  return flat;
}
