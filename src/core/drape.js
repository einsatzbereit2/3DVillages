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
// Straßen-Darstellung (place.json → "render": { "roads": … }, zum Testen auch ?roads=…):
//   baked  alles in die Geländetextur gebacken (am wenigsten Speicher, ~1,8 m/Pixel, Ränder leicht unscharf)
//   major  nur große Straßen (Klasse 0/1, ab 6 m) als scharfe Geometrie – bisheriges Verhalten
//   all    alle Fahrstraßen (Klasse 0–2) als Geometrie; Fußwege bleiben gebacken
//   auto   bis AUTO_ALL_KM Straßenlänge „all“, darüber „major“ (größere Orte)
export const ROAD_MODES = ['auto', 'major', 'all', 'baked'];
export const AUTO_ALL_KM = 250;

/** Gesamtlänge der Straßenlinien in km. */
export function roadLengthKm(roads = []) {
  let m = 0;
  for (const r of roads) for (let i = 0; i + 3 < r.p.length; i += 2) m += Math.hypot(r.p[i + 2] - r.p[i], r.p[i + 3] - r.p[i + 1]);
  return m / 1000;
}

/** Wählt den Modus („auto“ wird anhand der Straßenlänge aufgelöst; Unbekanntes → auto). */
export function resolveRoadMode(mode, roads) {
  const m = ROAD_MODES.includes(mode) ? mode : 'auto';
  return m === 'auto' ? (roadLengthKm(roads) <= AUTO_ALL_KM ? 'all' : 'major') : m;
}

/** Wird die Straße als Geometrie gezeichnet (statt in die Textur gebacken)? */
export function isDraped(r, mode = 'major') {
  if (mode === 'baked') return false;
  if (mode === 'all') return r.k <= 2;
  return r.k <= 1 && r.w >= 6;
}

/** Teilung quer zur Straße: höchstens ~3 m Abstand, damit das Band dem Geländenetz (8-m-Raster) folgt statt es zu überbrücken. */
export const acrossFor = (w) => Math.min(Math.max(Math.ceil(w / 3), 1), 6);
