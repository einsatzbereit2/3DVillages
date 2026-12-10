// Dachgeometrie: Dach = Minimum mehrerer Ebenen (Sattel: 2, Walm: 4, Pult: 1), exakt am Grundriss zugeschnitten.
// Die Wände reichen bis zur Dachfläche (Giebel entstehen von selbst).
// Eingabe kommt aus scripts/lib/roofs.mjs (r = Typ, ra = Firstrichtung in Grad, rr = Anstieg Traufe→First in m).
import * as THREE from 'three';

function frame(ring, theta) {
  const c = Math.cos(theta), s = Math.sin(theta);
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const [x, z] of ring) {
    const u = -x * s + z * c, v = x * c + z * s;
    u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
  }
  return { c, s, cu: (u0 + u1) / 2, cv: (v0 + v1) / 2, W: (u1 - u0) / 2, L: (v1 - v0) / 2 };
}

// Ebenen als h = a·x + b·z + c (Höhe über der Traufe in Szenenkoordinaten)
export function roofPlanes(ring, type, angleDeg, rise) {
  const f = frame(ring, (angleDeg * Math.PI) / 180);
  const { c, s, cu, cv, W, L } = f;
  // u = −x·s + z·c − cu ; v = x·c + z·s − cv
  const world = (A, B, C) => [A * -s + B * c, A * c + B * s, C - A * cu - B * cv];
  if (type === 3) { const k = rise / (2 * W); return [world(k, 0, k * W)]; }
  if (type === 2) { const m = Math.min(W, L), k = rise / m; return [world(-k, 0, k * W), world(k, 0, k * W), world(0, -k, k * L), world(0, k, k * L)]; }
  const k = rise / W;
  return [world(-k, 0, k * W), world(k, 0, k * W)];
}

const heightAt = (planes, x, z) => { let m = Infinity; for (const [a, b, c] of planes) m = Math.min(m, a * x + b * z + c); return Math.max(m, 0); };

// Sutherland–Hodgman gegen die Halbebene  a·x + b·z + c ≤ 0
function clip(poly, a, b, c) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const dp = a * p[0] + b * p[1] + c, dq = a * q[0] + b * q[1] + c;
    if (dp <= 0) out.push(p);
    if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) { const t = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  return out;
}

/**
 * Liefert Positionsarrays: roof (Dachflächen) und wall (Wände), jeweils flache Float-Listen von Dreiecken.
 * ring: [[x,z],…], baseY: Unterkante der Wand, eave: Traufhöhe (absolut), type/angle/rise: Dach.
 */
export function buildRoofGeometry(ring, baseY, eave, type, angleDeg, rise) {
  const planes = roofPlanes(ring, type, angleDeg, rise);
  const roof = [], wall = [];

  // ---- Dachflächen ----
  const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
  const tris = THREE.ShapeUtils.triangulateShape(contour, []);
  for (const [i0, i1, i2] of tris) {
    const tri = [ring[i0], ring[i1], ring[i2]];
    planes.forEach((pk, k) => {
      let poly = tri;
      for (let j = 0; j < planes.length && poly.length >= 3; j++) {
        if (j === k) continue;
        const pj = planes[j];
        const a = pk[0] - pj[0], b = pk[1] - pj[1], c = pk[2] - pj[2];
        if (Math.abs(a) + Math.abs(b) + Math.abs(c) < 1e-9) { if (j < k) poly = []; continue; }
        poly = clip(poly, a, b, c);
      }
      if (poly.length < 3) return;
      const V = poly.map(([x, z]) => [x, eave + Math.max(pk[0] * x + pk[1] * z + pk[2], 0), z]);
      for (let t = 1; t + 1 < V.length; t++) {
        const A = V[0], B = V[t], C = V[t + 1];
        const ny = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]); // y-Anteil von (B−A)×(C−A)
        if (Math.abs(ny) < 1e-6) continue;
        if (ny > 0) roof.push(...A, ...B, ...C); else roof.push(...A, ...C, ...B); // Dach zeigt nach oben
      }
    });
  }

  // ---- Wände ----
  let S = 0;
  for (let i = 0; i < ring.length; i++) { const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length]; S += ax * bz - bx * az; }
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
    const dx = bx - ax, dz = bz - az;
    if (Math.hypot(dx, dz) < 0.05) continue;
    // Knickstellen der Dachhöhe entlang der Kante
    const ts = [0, 1];
    for (let p = 0; p < planes.length; p++) for (let q = p + 1; q < planes.length; q++) {
      const a = planes[p][0] - planes[q][0], b = planes[p][1] - planes[q][1], c = planes[p][2] - planes[q][2];
      const den = a * dx + b * dz;
      if (Math.abs(den) < 1e-9) continue;
      const t = -(a * ax + b * az + c) / den;
      if (t > 1e-4 && t < 1 - 1e-4) ts.push(t);
    }
    ts.sort((p, q) => p - q);
    const ox = S > 0 ? dz : -dz, oz = S > 0 ? -dx : dx; // nach außen zeigende Normale (xz)
    for (let k = 0; k + 1 < ts.length; k++) {
      if (ts[k + 1] - ts[k] < 1e-4) continue;
      const x0 = ax + dx * ts[k], z0 = az + dz * ts[k], x1 = ax + dx * ts[k + 1], z1 = az + dz * ts[k + 1];
      const t0 = eave + heightAt(planes, x0, z0), t1 = eave + heightAt(planes, x1, z1);
      const quad = [[x0, baseY, z0], [x1, baseY, z1], [x1, t1, z1], [x0, t0, z0]];
      for (const tri of [[0, 1, 2], [0, 2, 3]]) {
        const [A, B, C] = tri.map((q) => quad[q]);
        // Normale prüfen: (B−A)×(C−A) · outward
        const nx = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]);
        const nz = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
        if (Math.abs(nx) + Math.abs(nz) < 1e-9) continue; // entartet (Spitze)
        if (nx * ox + nz * oz >= 0) wall.push(...A, ...B, ...C); else wall.push(...A, ...C, ...B);
      }
    }
  }
  return { roof, wall };
}
