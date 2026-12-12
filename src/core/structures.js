// Ingenieurbauwerke: Brückendecks und Tunnelportale. Reine Geometrie, keine Szene – dadurch einzeln testbar.
// Höhen: Jeder Vertex trägt eine Bezugshöhe `ref` (Gelände in m); y = Versatz + ref * Überhöhung (siehe world.js `withOff`).
import * as THREE from 'three';
import { C } from './classes.js';

const PARAPET = 0.55, SLAB = 0.9, MIN_CLEAR = 0.6, STEP = 3;

/**
 * Brückendeck: gerade Rampe zwischen den Geländehöhen an beiden Enden (Brücken sind gerade, nicht gewölbt).
 * Liegt das Gelände dazwischen höher als das Deck, wird das ganze Deck gleichmäßig angehoben.
 * Rückgabe: [[{pos, ref}, cls], …] (Fahrbahn, Beton).
 */
export function bridgeDeck(br, heightAt) {
  const P = br.p, n = P.length / 2;
  if (n < 2) return [];
  const S = [];
  let len = 0;
  for (let i = 0; i < n - 1; i++) {
    const ax = P[i * 2], az = P[i * 2 + 1], bx = P[i * 2 + 2], bz = P[i * 2 + 3], l = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.ceil(l / STEP));
    for (let j = 0; j < m; j++) S.push({ x: ax + (bx - ax) * j / m, z: az + (bz - az) * j / m, d: len + l * j / m });
    len += l;
  }
  S.push({ x: P[(n - 1) * 2], z: P[(n - 1) * 2 + 1], d: len });
  if (len < 3) return [];
  const g0 = heightAt(S[0].x, S[0].z), g1 = heightAt(S[S.length - 1].x, S[S.length - 1].z), hw = br.w / 2 + 0.5;
  let lift = 0;
  S.forEach((s, i) => {
    const a = S[Math.max(i - 1, 0)], b = S[Math.min(i + 1, S.length - 1)];
    let tx = b.x - a.x, tz = b.z - a.z; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    s.nx = -tz; s.nz = tx;
    s.ref = g0 + (g1 - g0) * (s.d / len);
    lift = Math.max(lift, heightAt(s.x, s.z) + MIN_CLEAR - s.ref);
  });
  S.forEach((s) => { s.h = lift; });
  const mk = () => ({ pos: [], ref: [] });
  const top = mk(), conc = mk();
  const pt = (s, side, off, y) => [s.x + s.nx * side * off, y, s.z + s.nz * side * off];
  const tri = (acc, a, b, c, dir, sa, sb, sc) => { // Dreieck so orientieren, dass die Normale zu `dir` zeigt
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const flip = nx * dir[0] + ny * dir[1] + nz * dir[2] < 0;
    const v = flip ? [[a, sa], [c, sc], [b, sb]] : [[a, sa], [b, sb], [c, sc]];
    for (const [p, s] of v) { acc.pos.push(p[0], p[1], p[2]); acc.ref.push(s.ref); }
  };
  const quad = (acc, a, sa, b, sb, c, sc, d, sd, dir) => { tri(acc, a, b, c, dir, sa, sb, sc); tri(acc, c, b, d, dir, sc, sb, sd); };
  for (let i = 0; i < S.length - 1; i++) {
    const s = S[i], t = S[i + 1];
    for (const side of [1, -1]) {
      const out = [s.nx * side, 0, s.nz * side], inn = [-out[0], 0, -out[2]];
      quad(top, pt(s, side, 0, s.h), s, pt(t, side, 0, t.h), t, pt(s, side, hw - 0.35, s.h), s, pt(t, side, hw - 0.35, t.h), t, [0, 1, 0]); // Fahrbahn
      quad(conc, pt(s, side, hw - 0.35, s.h + PARAPET), s, pt(t, side, hw - 0.35, t.h + PARAPET), t, pt(s, side, hw, s.h + PARAPET), s, pt(t, side, hw, t.h + PARAPET), t, [0, 1, 0]); // Krone
      quad(conc, pt(s, side, hw, s.h - SLAB), s, pt(t, side, hw, t.h - SLAB), t, pt(s, side, hw, s.h + PARAPET), s, pt(t, side, hw, t.h + PARAPET), t, out); // Außenwand
      quad(conc, pt(s, side, hw - 0.35, s.h), s, pt(t, side, hw - 0.35, t.h), t, pt(s, side, hw - 0.35, s.h + PARAPET), s, pt(t, side, hw - 0.35, t.h + PARAPET), t, inn); // Innenwand
      quad(conc, pt(s, side, 0, s.h - SLAB), s, pt(t, side, 0, t.h - SLAB), t, pt(s, side, hw, s.h - SLAB), s, pt(t, side, hw, t.h - SLAB), t, [0, -1, 0]); // Unterseite
    }
  }
  return [[top, C.road + Math.min(br.k, 3)], [conc, C.urban]];
}

/**
 * Tunnelportal. (dx, dz) zeigt aus dem Tunnel heraus. Die Höhe richtet sich nach dem Gelände über dem Tunnel:
 * Steigt es dahinter nicht an, bleibt das Portal niedrig, statt als Block aus dem Boden zu ragen.
 * Der Rahmen ist 1 m in den Boden versenkt (Hanglage).
 */
export function portalHeight(x, z, dx, dz, heightAt) {
  const g = heightAt(x, z);
  const rise = Math.max(heightAt(x - dx * 8, z - dz * 8), heightAt(x - dx * 16, z - dz * 16)) - g;
  return Math.min(5.6, Math.max(3.4, rise + 0.7));
}
export function portalGeoms(x, z, dx, dz, w, heightAt) {
  const rot = Math.atan2(dx, dz), ref = heightAt(x, z), H = portalHeight(x, z, dx, dz, heightAt), out = [];
  const box = (bw, bh, bd, oy, oz, cls) => {
    const g = new THREE.BoxGeometry(bw, bh, bd);
    g.rotateY(rot); g.translate(x + dx * oz, oy + bh / 2, z + dz * oz);
    out.push([g, cls, ref]);
  };
  box(w + 3.2, H + 1, 1.2, -1, 0.6, C.urban);          // Rahmen (1 m versenkt)
  box(w + 0.4, H - 1, 1.0, 0, 0.9, C.dark);            // Öffnung
  return out;
}
