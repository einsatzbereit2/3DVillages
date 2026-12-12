// Straßen-Hilfen für den Datenbau: Breiten, Tunnelportale, Brücken-Auswahl. Reine Funktionen (ohne Dateizugriff) – siehe tests/roads.test.mjs.

/** Breite (m): `width`, sonst aus `lanes`, sonst Richtungsfahrbahn, sonst Standardbreite der Klasse. */
export function roadWidth(t, base) {
  const wTag = parseFloat(t.width);
  if (wTag >= 2 && wTag <= 40) return wTag;
  const lanes = parseInt(t.lanes, 10);
  const big = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'motorway_link', 'trunk_link', 'primary_link'].includes(t.highway);
  if (lanes > 0 && big) return Math.min(Math.max(lanes * 3.4 + 1.2, 4), 24);
  const oneway = t.oneway === 'yes' || ((t.highway === 'motorway' || t.highway === 'motorway_link') && t.oneway !== 'no');
  if (oneway && (t.highway === 'motorway' || t.highway === 'trunk')) return 9;
  if (oneway && t.highway === 'motorway_link') return 5.5;
  return base;
}

/** Länge einer Linie (flaches Array [x,z,x,z,…]) in m. */
export function lineLength(p) {
  let l = 0;
  for (let i = 0; i + 3 < p.length; i += 2) l += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]);
  return l;
}

/** Brücken unter dieser Länge (m) sind Durchlässe/Stege: sie bleiben flache Straße (sonst entstehen Lücken oder Zwerg-Decks). */
export const MIN_BRIDGE_LEN = 14;

/**
 * Tunnelportale: OSM zerlegt einen Tunnel in viele Wege. Portale gehören nur an die Enden, die zu keinem anderen
 * Tunnelweg gehören (Abstand > tol). Richtung (dx, dz) zeigt aus dem Tunnel heraus.
 * @param {{w:number,p:number[]}[]} tunnels
 * @returns {{x:number,z:number,dx:number,dz:number,w:number}[]}
 */
export function tunnelPortals(tunnels, tol = 2) {
  const ends = [];
  tunnels.forEach((tu, ti) => {
    const P = tu.p, n = P.length / 2;
    if (n < 2) return;
    for (const first of [true, false]) {
      const i = first ? 0 : n - 1, x = P[i * 2], z = P[i * 2 + 1];
      let j = first ? 1 : n - 2, ox = P[j * 2], oz = P[j * 2 + 1];
      while (Math.hypot(ox - x, oz - z) < 1 && j > 0 && j < n - 1) { j += first ? 1 : -1; ox = P[j * 2]; oz = P[j * 2 + 1]; }
      const l = Math.hypot(x - ox, z - oz);
      if (l < 1e-6) continue;
      ends.push({ ti, x, z, dx: (x - ox) / l, dz: (z - oz) / l, w: tu.w });
    }
  });
  return ends
    .filter((e) => !ends.some((o) => o.ti !== e.ti && Math.hypot(o.x - e.x, o.z - e.z) <= tol))
    .map(({ x, z, dx, dz, w }) => ({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, dx: Math.round(dx * 1000) / 1000, dz: Math.round(dz * 1000) / 1000, w }));
}
