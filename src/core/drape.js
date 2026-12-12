// Straßen, die dem Gelände folgen: Linie in kurze Stücke teilen, damit das Band jede Geländewelle mitmacht.
/** Teilt eine Linie ([x,z,x,z,…]) so, dass kein Stück länger als `step` m ist. */
export function densify(p, step = 5) {
  const out = [p[0], p[1]];
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3], m = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
    for (let j = 1; j <= m; j++) out.push(ax + ((bx - ax) * j) / m, az + ((bz - az) * j) / m);
  }
  return out;
}
/** Große Straßen (Klasse 0/1, ab 6 m) werden scharf als Geometrie gezeichnet statt in die (gröbere) Geländetextur gebacken. */
export const isDraped = (r) => r.k <= 1 && r.w >= 6;
