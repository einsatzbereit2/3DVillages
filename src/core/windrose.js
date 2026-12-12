// Windrose: reine Rechnung (ohne three.js, ohne DOM) – gut testbar.
// Koordinaten wie im Modell: x = Osten, z = Süden, y = oben, Meter. Peilung 0° = Norden, im Uhrzeigersinn.

/** 16 Himmelsrichtungen im Uhrzeigersinn ab Norden. `main`: Haupt-, `inter`: Neben-, sonst Zwischenrichtung. */
export const DIRS = [
  { id: 'N', deg: 0, rank: 'main' }, { id: 'NNE', deg: 22.5, rank: 'between' }, { id: 'NE', deg: 45, rank: 'inter' }, { id: 'ENE', deg: 67.5, rank: 'between' },
  { id: 'E', deg: 90, rank: 'main' }, { id: 'ESE', deg: 112.5, rank: 'between' }, { id: 'SE', deg: 135, rank: 'inter' }, { id: 'SSE', deg: 157.5, rank: 'between' },
  { id: 'S', deg: 180, rank: 'main' }, { id: 'SSW', deg: 202.5, rank: 'between' }, { id: 'SW', deg: 225, rank: 'inter' }, { id: 'WSW', deg: 247.5, rank: 'between' },
  { id: 'W', deg: 270, rank: 'main' }, { id: 'WNW', deg: 292.5, rank: 'between' }, { id: 'NW', deg: 315, rank: 'inter' }, { id: 'NNW', deg: 337.5, rank: 'between' },
];

/** Einheitsvektor (x, z) in Richtung der Peilung. */
export function bearingVector(deg) {
  const r = (deg * Math.PI) / 180;
  return { x: Math.sin(r), z: -Math.cos(r) };
}

/** Abstand vom Mittelpunkt (cx, cz) bis zum Rand des Rechtecks `b` in Richtung der Peilung. */
export function edgeDistance(cx, cz, deg, b) {
  const d = bearingVector(deg);
  let t = Infinity;
  if (Math.abs(d.x) > 1e-9) t = Math.min(t, ((d.x > 0 ? b.maxX : b.minX) - cx) / d.x);
  if (Math.abs(d.z) > 1e-9) t = Math.min(t, ((d.z > 0 ? b.maxZ : b.minZ) - cz) / d.z);
  return Math.max(t, 0);
}

/**
 * Zielansicht „aus Richtung `deg` auf den Ort“: Kamera nahe am Kartenrand in dieser Richtung, Blick auf den Mittelpunkt.
 * @param {{minX,maxX,minZ,maxZ}} bounds  Kartenrand
 * @param {(x:number,z:number)=>number} groundY  Geländehöhe in Metern (inkl. Überhöhung)
 * @param {{inset?:number}} opt  inset = Anteil des Weges zum Rand (0.9 → 10 % vor dem Rand)
 */
export function viewPose({ bounds, center, deg, groundY = () => 0, inset = 0.9 }) {
  const cx = center?.x ?? (bounds.minX + bounds.maxX) / 2, cz = center?.z ?? (bounds.minZ + bounds.maxZ) / 2;
  const d = bearingVector(deg), dist = edgeDistance(cx, cz, deg, bounds) * inset;
  const target = { x: cx, y: groundY(cx, cz), z: cz };
  const x = cx + d.x * dist, z = cz + d.z * dist;
  const lift = Math.min(450, Math.max(150, dist * 0.28)); // flacher Blick: etwa 16° über dem Horizont
  const y = Math.max(groundY(x, z) + 100, target.y + lift); // nie im Gelände
  return { target, camera: { x, y, z } };
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Kamerafahrt als Zwischenschritt: Ziel linear, Drehwinkel auf kürzestem Weg, Abstand und Höhe linear. e = 0…1. */
export function poseAt(from, to, e) {
  const polar = (p) => { const ox = p.camera.x - p.target.x, oz = p.camera.z - p.target.z; return { a: Math.atan2(ox, oz), h: Math.hypot(ox, oz), y: p.camera.y - p.target.y }; };
  const f = polar(from), g = polar(to), a = f.a + wrap(g.a - f.a) * e, h = f.h + (g.h - f.h) * e, y = f.y + (g.y - f.y) * e;
  const L = (u, v) => u + (v - u) * e;
  const target = { x: L(from.target.x, to.target.x), y: L(from.target.y, to.target.y), z: L(from.target.z, to.target.z) };
  return { target, camera: { x: target.x + h * Math.sin(a), y: target.y + y, z: target.z + h * Math.cos(a) } };
}
