// ETRS89-LAEA (EPSG:3035), Vorwärtstransformation Länge/Breite → Meter. Reicht für das BEV-Höhenraster.
const a = 6378137.0, f = 1 / 298.257222101, e2 = f * (2 - f), e = Math.sqrt(e2);
const lat0 = (52 * Math.PI) / 180, lon0 = (10 * Math.PI) / 180, FE = 4321000, FN = 3210000;
const q = (p) => { const s = Math.sin(p); return (1 - e2) * (s / (1 - e2 * s * s) - (1 / (2 * e)) * Math.log((1 - e * s) / (1 + e * s))); };
const qp = q(Math.PI / 2), q0 = q(lat0);
const rq = a * Math.sqrt(qp / 2), b0 = Math.asin(q0 / qp);
const m0 = Math.cos(lat0) / Math.sqrt(1 - e2 * Math.sin(lat0) ** 2);
const D = (a * m0) / (rq * Math.cos(b0));

export function lonLatToLaea(lon, lat) {
  const l = (lon * Math.PI) / 180, p = (lat * Math.PI) / 180;
  const b = Math.asin(q(p) / qp);
  const B = rq * Math.sqrt(2 / (1 + Math.sin(b0) * Math.sin(b) + Math.cos(b0) * Math.cos(b) * Math.cos(l - lon0)));
  return [FE + B * D * Math.cos(b) * Math.sin(l - lon0), FN + (B / D) * (Math.cos(b0) * Math.sin(b) - Math.sin(b0) * Math.cos(b) * Math.cos(l - lon0))];
}
