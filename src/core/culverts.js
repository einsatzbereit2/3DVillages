// Rohr-Eingänge (OSM tunnel=culvert): Stirnwand mit dunkler Öffnung am Ende eines verrohrten Bachs/Grabens.
// Reine Geometrie ohne three.js. Je Vertex `y0` (Versatz in m) und `ref` (Bezugshöhe in m, wird mit der Überhöhung multipliziert,
// siehe world.js `withOff`). Der Fuß der Wand hängt an der Bachsohle (`bedAt`), die Oberkante am Gelände (`heightAt`): so passt
// sie bei jeder Überhöhung in die Mulde.
import { C } from './classes.js';

const TOP = 0.5;   // Wand ragt so weit über das Gelände (m)
const FOOT = -0.4; // …und so weit unter die Sohle
const OPEN_H = 1.0;

/**
 * @param m        { x, z, dx, dz, w } – Ende des verrohrten Stücks; (dx, dz) zeigt aus dem Rohr heraus (zum offenen Bach)
 * @param heightAt (x, z) → Gelände in m
 * @param bedAt    (x, z) → Sohle in m oder null
 * @returns [[{pos, ref}, cls], …]  (Wand, dunkle Öffnung)
 */
export function culvertMouth(m, heightAt, bedAt) {
  const wall = { pos: [], ref: [] }, dark = { pos: [], ref: [] };
  const rx = -m.dz, rz = m.dx;
  const gC = heightAt(m.x, m.z), bC = bedAt ? (bedAt(m.x, m.z) ?? gC) : gC;
  const bed = Math.min(bC, gC);
  const hw = Math.max(m.w, 1.6) / 2 + 0.9, ho = Math.max(m.w, 1.6) / 2;
  const V = (u, s, y0, ref) => ({ p: [m.x + rx * u + m.dx * s, y0, m.z + rz * u + m.dz * s], ref });
  const tri = (acc, a, b, c) => { // Normale zeigt nach außen (m.dx, 0, m.dz) bzw. nach oben, je nach Lage
    const ux = b.p[0] - a.p[0], uy = b.p[1] - a.p[1], uz = b.p[2] - a.p[2], vx = c.p[0] - a.p[0], vy = c.p[1] - a.p[1], vz = c.p[2] - a.p[2];
    const nx = uy * vz - uz * vy, nz = ux * vy - uy * vx, ny = uz * vx - ux * vz;
    const flip = acc.up ? ny < 0 : nx * m.dx + nz * m.dz < 0;
    for (const v of flip ? [a, c, b] : [a, b, c]) { acc.pos.push(...v.p); acc.ref.push(v.ref); }
  };
  const quad = (acc, a, b, c, d) => { tri(acc, a, b, c); tri(acc, c, b, d); };
  // Stirnwand
  quad(wall, V(-hw, 0, FOOT, bed), V(hw, 0, FOOT, bed), V(-hw, 0, TOP, gC), V(hw, 0, TOP, gC));
  // Deckplatte (nach oben)
  const cap = { pos: [], ref: [], up: true };
  quad(cap, V(-hw, 0, TOP, gC), V(hw, 0, TOP, gC), V(-hw, -0.8, TOP, gC), V(hw, -0.8, TOP, gC));
  wall.pos.push(...cap.pos); wall.ref.push(...cap.ref);
  // Öffnung, knapp vor der Wand (gegen Tiefenfehler)
  quad(dark, V(-ho, 0.04, 0, bed), V(ho, 0.04, 0, bed), V(-ho, 0.04, OPEN_H, bed), V(ho, 0.04, OPEN_H, bed));
  return [[wall, C.urban], [dark, C.dark]];
}
