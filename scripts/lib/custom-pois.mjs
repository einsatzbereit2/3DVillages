// Eigene Punkte einer Gemeinde: places/<id>/pois.json
//
// Format (Liste oder { "points": [...] }):
//   { "k": "defi", "lat": 48.31, "lon": 16.50, "n": "Gemeindeamt", "ne": "Town hall", "note": "Eingang Süd, 24 h", "c": "#2fa35a" }
//   k     Art, muss in KINDS (src/core/pois.js) vorkommen            (Pflicht)
//   lat/lon  WGS84, innerhalb der BBox des Ortes                     (Pflicht)
//   n/ne  Name deutsch / englisch                                    (optional)
//   note  kurze Bemerkung (wird im Infofenster gezeigt)              (optional)
//   c     eigene Farbe "#rrggbb" statt Kategorie-Farbe              (optional)
// Die Datei ist ÖFFENTLICH (sie landet in der Gemeinde-Variante). Interne Daten gehören nicht hierher.
// Fehler brechen den Bau ab, damit nichts stillschweigend fehlt.

const MAXLEN = { n: 120, ne: 120, note: 300 };

/** @returns {{ points: object[], problems: string[] }} */
export function parseCustomPois(json, { kinds, bbox, project }) {
  const problems = [];
  const list = Array.isArray(json) ? json : json && Array.isArray(json.points) ? json.points : null;
  if (!list) return { points: [], problems: ['pois.json: Liste oder { "points": [...] } erwartet'] };
  const points = [];
  list.forEach((e, i) => {
    const at = `pois.json Eintrag ${i + 1}`;
    const bad = (m) => problems.push(`${at}: ${m}`);
    if (!e || typeof e !== 'object') return bad('Objekt erwartet');
    if (!kinds.includes(e.k)) return bad(`Art "${e.k}" unbekannt (erlaubt: ${kinds.join(', ')})`);
    if (!Number.isFinite(e.lat) || !Number.isFinite(e.lon)) return bad('lat/lon müssen Zahlen sein');
    if (e.lat < bbox.south || e.lat > bbox.north || e.lon < bbox.west || e.lon > bbox.east) return bad('liegt außerhalb der BBox des Ortes');
    if (e.c !== undefined && !/^#[0-9a-fA-F]{6}$/.test(e.c)) return bad('Farbe muss "#rrggbb" sein');
    for (const f of ['n', 'ne', 'note']) if (e[f] !== undefined && (typeof e[f] !== 'string' || e[f].length > MAXLEN[f])) return bad(`${f}: Text bis ${MAXLEN[f]} Zeichen erwartet`);
    const [x, z] = project(e.lat, e.lon);
    points.push({ k: e.k, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, n: e.n || undefined, ne: e.ne || undefined, note: e.note || undefined, c: e.c || undefined, custom: true });
  });
  return { points, problems };
}
