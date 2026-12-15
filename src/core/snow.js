// Schneedecke (Etappe 56): färbt nach oben zeigende Flächen weiß, je nach Klasse unterschiedlich stark
// (Wiesen fast ganz, Hauptstraßen kaum – die sind geräumt). Wird in world.setTheme() pro Vertex angewendet,
// kostet also nur beim Umschalten Zeit. Reine Rechnung ohne three.js.
import { C } from './classes.js';

export const SNOW_COLOR = [0.95, 0.965, 0.98]; // leicht bläuliches Weiß (linear genug für Lambert + Tonemapping)

const ROAD = [0.12, 0.25, 0.45, 0.8]; // Hauptstraße, Nebenstraße, Zufahrt, Weg

/** Wie viel Schnee (0…1) liegt auf einer Klasse – ohne Neigung */
export function snowOfClass(cls) {
  if (cls === C.water || cls === C.stream || cls === C.dark) return 0;
  if (cls >= C.road && cls < C.rail) return ROAD[cls - C.road] ?? 0.5;
  if (cls === C.rail) return 0.35;
  if (cls === C.parking) return 0.55;
  if (cls === C.mark) return 0.12;
  if (cls === C.court) return 0.8;
  if (cls === C.device) return 0.5;
  if (cls === C.wood) return 0.85;
  if (cls >= C.wall && cls < C.roof) return 0.9; // nur Oberkanten (Mauern), Wände zeigen zur Seite
  if (cls >= C.roof && cls < C.trunk) return 0.92;
  if (cls === C.trunk || cls === C.crown) return 0.6;
  return 0.95; // Wiesen, Felder, Flächen
}

/** Anteil nach Neigung: waagrecht 1, ab ca. 70° Neigung 0. ny = y der Normalen */
export function snowOfSlope(ny) {
  const t = Math.min(Math.max((ny - 0.35) / 0.45, 0), 1);
  return t * t * (3 - 2 * t);
}

/** Farbe [r,g,b] (0…1) mit Schnee mischen; amount = Stärke der Schneedecke 0…1 */
export function withSnow(rgb, cls, ny, amount) {
  const f = amount * snowOfClass(cls) * snowOfSlope(ny);
  return f > 0 ? rgb.map((c, i) => c + (SNOW_COLOR[i] - c) * f) : rgb;
}
