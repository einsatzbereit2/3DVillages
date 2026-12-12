// Sonnen- und Mondstand (vereinfachte astronomische Formeln nach Meeus / Astronomy Answers).
// Genauigkeit: Sonne auf wenige Zehntelgrad, Mond auf etwa 1°, Auf-/Untergang auf wenige Minuten.
// Reicht für Licht, Schatten und die Anzeige im Modell, nicht für Navigation.
const RAD = Math.PI / 180;
const OBLIQ = 23.4397 * RAD; // Schiefe der Ekliptik

/** Tage seit J2000.0 */
const daysJ2000 = (date) => date.getTime() / 86400000 + 2440587.5 - 2451545.0;

/** Rektaszension und Deklination der Sonne (Bogenmaß) */
function sunEquatorial(d) {
  const g = (357.529 + 0.98560028 * d) * RAD;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - 0.00000036 * d) * RAD;
  return { ra: Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec: Math.asin(Math.sin(e) * Math.sin(L)) };
}

/** Äquatoriale Koordinaten → Höhe und Azimut (von Norden im Uhrzeigersinn) */
function horizontal(d, lat, lon, ra, dec) {
  const gmst = (((18.697374558 + 24.06570982441908 * d) % 24) + 24) % 24;
  const H = (gmst * 15 + lon) * RAD - ra;
  const phi = lat * RAD;
  const altitude = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  const azSouth = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi));
  return { altitude, azimuth: azSouth + Math.PI };
}

export function sunPosition(date, lat, lon) {
  const d = daysJ2000(date);
  const { ra, dec } = sunEquatorial(d);
  return horizontal(d, lat, lon, ra, dec);
}

/** Mond: Rektaszension, Deklination (Bogenmaß) und Entfernung (km) */
function moonEquatorial(d) {
  const L = (218.316 + 13.176396 * d) * RAD; // mittlere ekliptikale Länge
  const M = (134.963 + 13.064993 * d) * RAD; // mittlere Anomalie
  const F = (93.272 + 13.22935 * d) * RAD; // mittleres Argument der Breite
  const l = L + 6.289 * RAD * Math.sin(M);
  const b = 5.128 * RAD * Math.sin(F);
  const ra = Math.atan2(Math.sin(l) * Math.cos(OBLIQ) - Math.tan(b) * Math.sin(OBLIQ), Math.cos(l));
  const dec = Math.asin(Math.sin(b) * Math.cos(OBLIQ) + Math.cos(b) * Math.sin(OBLIQ) * Math.sin(l));
  return { ra, dec, dist: 385001 - 20905 * Math.cos(M) };
}

/** Mondstand am Ort. Höhe inkl. Parallaxe (der Mond steht für uns etwa 1° tiefer als für den Erdmittelpunkt). */
export function moonPosition(date, lat, lon) {
  const d = daysJ2000(date);
  const m = moonEquatorial(d);
  const p = horizontal(d, lat, lon, m.ra, m.dec);
  const parallax = Math.asin(6378.14 / m.dist);
  return { altitude: p.altitude - parallax * Math.cos(p.altitude), azimuth: p.azimuth, distance: m.dist };
}

/**
 * Mondphase.
 * fraction: beleuchteter Anteil 0 (Neumond) … 1 (Vollmond)
 * phase: 0 Neumond, 0.25 erstes Viertel, 0.5 Vollmond, 0.75 letztes Viertel
 * waxing: zunehmend?
 */
export function moonIllumination(date) {
  const d = daysJ2000(date);
  const s = sunEquatorial(d);
  const m = moonEquatorial(d);
  const sdist = 149598000;
  const phi = Math.acos(Math.min(1, Math.max(-1,
    Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra))));
  const inc = Math.atan2(sdist * Math.sin(phi), m.dist - sdist * Math.cos(phi));
  const angle = Math.atan2(Math.cos(s.dec) * Math.sin(s.ra - m.ra),
    Math.sin(s.dec) * Math.cos(m.dec) - Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(s.ra - m.ra));
  const phase = 0.5 + (0.5 * inc * (angle < 0 ? -1 : 1)) / Math.PI;
  return { fraction: (1 + Math.cos(inc)) / 2, phase, waxing: phase < 0.5 };
}

/**
 * Auf- und Untergänge an einem Kalendertag (lokale Zeit des Rechners), gesucht in 10-Minuten-Schritten,
 * dann per Bisektion verfeinert. h0: Höhe des Horizontereignisses in Grad
 * (Sonne −0,833° wegen Refraktion und Scheibenradius, Mond +0,133° nach Parallaxenkorrektur).
 * Rückgabe: { rise: Date|null, set: Date|null } – null, wenn das Ereignis an diesem Tag nicht eintritt.
 */
export function riseSet(posFn, day, lat, lon, h0) {
  const t0 = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
  const t1 = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).getTime(); // Sommerzeit-sicher
  const f = (t) => posFn(new Date(t), lat, lon).altitude - h0 * RAD;
  const out = { rise: null, set: null };
  const STEP = 600000;
  let ta = t0, fa = f(ta);
  while (ta < t1) {
    const tb = Math.min(ta + STEP, t1), fb = f(tb);
    if ((fa < 0) !== (fb < 0)) {
      let lo = ta, hi = tb; const flo = fa < 0;
      for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if ((f(mid) < 0) === flo) lo = mid; else hi = mid; }
      const key = fa < 0 ? 'rise' : 'set';
      if (!out[key]) out[key] = new Date((lo + hi) / 2);
    }
    ta = tb; fa = fb;
  }
  return out;
}

export const sunTimes = (day, lat, lon) => riseSet(sunPosition, day, lat, lon, -0.833);
export const moonTimes = (day, lat, lon) => riseSet(moonPosition, day, lat, lon, 0.133);

// Richtung zum Gestirn in Szenenkoordinaten (x = Ost, y = oben, z = Süd)
export function sunVector(altitude, azimuth) {
  const c = Math.cos(altitude);
  return [Math.sin(azimuth) * c, Math.sin(altitude), -Math.cos(azimuth) * c];
}
