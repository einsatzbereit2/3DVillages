// Sonnenstand (vereinfachte astronomische Formeln, auf wenige Zehntelgrad genau)
const RAD = Math.PI / 180;

export function sunPosition(date, lat, lon) {
  const d = date.getTime() / 86400000 + 2440587.5 - 2451545.0; // Tage seit J2000
  const g = (357.529 + 0.98560028 * d) * RAD;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - 0.00000036 * d) * RAD;
  const RA = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (((18.697374558 + 24.06570982441908 * d) % 24) + 24) % 24;
  const H = (gmst * 15 + lon) * RAD - RA;
  const phi = lat * RAD;
  const altitude = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  const azSouth = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi));
  return { altitude, azimuth: azSouth + Math.PI }; // Azimut von Norden im Uhrzeigersinn
}

// Richtung zur Sonne in Szenenkoordinaten (x = Ost, y = oben, z = Süd)
export function sunVector(altitude, azimuth) {
  const c = Math.cos(altitude);
  return [Math.sin(azimuth) * c, Math.sin(altitude), -Math.cos(azimuth) * c];
}
