// Geometrie-Helfer für die Datenpipeline.
// Szene-Koordinaten: x = Ost, z = Süd (Norden ist -z), Einheit Meter, Ursprung = Mitte der BBox.

export function makeProjection(bbox) {
  const lat0 = (bbox.south + bbox.north) / 2;
  const lon0 = (bbox.west + bbox.east) / 2;
  const kx = 111320 * Math.cos((lat0 * Math.PI) / 180);
  const kz = 110574;
  return {
    lat0,
    lon0,
    project: (lat, lon) => [(lon - lon0) * kx, -(lat - lat0) * kz],
    unproject: (x, z) => [lat0 - z / kz, lon0 + x / kx], // -> [lat, lon]
  };
}

export function area(p) {
  let a = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1];
  return a / 2;
}

export function centroid(p) {
  let x = 0, z = 0;
  for (const q of p) { x += q[0]; z += q[1]; }
  return [x / p.length, z / p.length];
}

export function pointInPoly(x, z, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, zi] = p[i], [xj, zj] = p[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

// Fügt Linienstücke (Multipolygon-Outer-Ways) zu geschlossenen Ringen zusammen.
export function assembleRings(segments) {
  const rings = [];
  const segs = segments.map((s) => s.slice()).filter((s) => s.length > 1);
  const eq = (a, b) => Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01;
  while (segs.length) {
    let cur = segs.pop();
    let guard = 0;
    while (!eq(cur[0], cur[cur.length - 1]) && segs.length && guard++ < 10000) {
      const end = cur[cur.length - 1];
      let idx = segs.findIndex((s) => eq(s[0], end));
      if (idx >= 0) { cur = cur.concat(segs.splice(idx, 1)[0].slice(1)); continue; }
      idx = segs.findIndex((s) => eq(s[s.length - 1], end));
      if (idx >= 0) { cur = cur.concat(segs.splice(idx, 1)[0].reverse().slice(1)); continue; }
      break;
    }
    if (cur.length >= 4 && eq(cur[0], cur[cur.length - 1])) rings.push(cur.slice(0, -1));
  }
  return rings;
}

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(id) {
  let n = Number(BigInt(id) % 2147483647n) | 0;
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return (n ^ (n >>> 16)) >>> 0;
}
