// Bachbetten: senkt das Geländenetz entlang von Bächen ab, damit das Wasser in einer Mulde fließt statt auf dem Boden zu liegen.
// Reine Rechnung auf dem Höhenraster (Meter, ohne Überhöhung), gut testbar.
//
// Das Raster ist grob (8 m); die Mulde wird deshalb breiter als der Bach (`reach`), so dass jeder Punkt am Bach
// von mindestens einem abgesenkten Rasterpunkt umgeben ist. In der Nähe von Straßen und Brücken wird nicht abgesenkt,
// damit Fahrbahnen keine Dellen bekommen. Höhen dürfen dabei unter 0 sinken (die Grundfläche in world.js liegt dann tiefer).

const smooth = (t) => { t = Math.min(Math.max(t, 0), 1); return t * t * (3 - 2 * t); };

function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  let t = l2 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

/** Zerlegt Linien ([{p:[x,z,…]}]) in Strecken [ax,az,bx,bz]. */
const segments = (lines) => { const out = []; for (const l of lines) for (let i = 0; i + 3 < l.p.length; i += 2) out.push([l.p[i], l.p[i + 1], l.p[i + 2], l.p[i + 3]]); return out; };

/**
 * Senkt `h` (Float32Array, nx*nz) entlang der Bäche ab.
 * @param tg       { nx, nz, step, x0, z0 }
 * @param streams  [{ p:[x,z,…], w }]
 * @param avoid    Linien, in deren Nähe nicht abgesenkt wird (Straßen, Brücken): [{ p }]
 * @param opt      depth = größte Absenkung in m, reach = Breite der Mulde je Seite, keep/fade = Abstand zu Straßen
 * @returns Anzahl abgesenkter Rasterpunkte
 */
export function carveChannels(h, tg, streams, avoid = [], { depth = 1.2, reach = 9, keep = 3, fade = 8 } = {}) {
  const { nx, nz, step, x0, z0 } = tg, weight = new Float32Array(nx * nz);
  for (const [ax, az, bx, bz] of segments(streams)) {
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - reach - x0) / step)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx) + reach - x0) / step));
    const j0 = Math.max(0, Math.floor((Math.min(az, bz) - reach - z0) / step)), j1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz) + reach - z0) / step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = distSeg(x0 + i * step, z0 + j * step, ax, az, bx, bz);
      if (d < reach) weight[j * nx + i] = Math.max(weight[j * nx + i], 1 - smooth(d / reach));
    }
  }
  const av = segments(avoid), lim = keep + fade;
  let n = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    if (weight[k] <= 0) continue;
    const x = x0 + i * step, z = z0 + j * step;
    let dm = Infinity;
    for (const s of av) {
      if (x < Math.min(s[0], s[2]) - lim || x > Math.max(s[0], s[2]) + lim || z < Math.min(s[1], s[3]) - lim || z > Math.max(s[1], s[3]) + lim) continue;
      dm = Math.min(dm, distSeg(x, z, s[0], s[1], s[2], s[3]));
      if (dm < keep) break;
    }
    const f = dm === Infinity ? 1 : smooth((dm - keep) / fade);
    const cut = depth * weight[k] * f;
    if (cut > 0.01) { h[k] -= cut; n++; } // auch unter 0 (tiefste Stellen des Geländes liegen bei 0, dort fließen Bäche)
  }
  return n;
}
