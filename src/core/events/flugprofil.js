// Flugprofil des Christkinds: wie lange ein Flug dauert und wie es dabei beschleunigt und abbremst.
// Kurze Sprünge (bis NEAR Meter) fliegen wie bisher mit etwa SPEED m/s. Längere Strecken (z. B. „Christkind hierher
// schicken“ quer durch den Ort) dauern nicht mehr linear länger: Die Dauer wächst nur mit d^GROW. Das Christkind fährt
// dabei sanft an, fliegt in der Mitte schnell und bremst vor dem Ziel wieder sanft ab.
// Reine Rechnung ohne three.js, damit sie testbar ist (tests/events.test.mjs).

export const SPEED = 24;  // m/s bei kurzen Sprüngen
const NEAR = 500;         // m: bis hierher wie bisher
const GROW = 0.45;        // darüber wächst die Dauer nur mit d^0,45 (3 km ≈ 47 s statt 125 s)
const MIN_DUR = 3;        // s

/**
 * Dauer (s) und Anteil der Beschleunigungs-/Bremsphase r (0,5 = nur anfahren und abbremsen, kleiner = Reiseflug dazwischen)
 * @param {number} d Strecke in Metern
 */
export function flightPlan(d) {
  if (!(d > NEAR)) return { dur: Math.max(MIN_DUR, (d || 0) / SPEED), r: 0.5 };
  const dur = (NEAR / SPEED) * (d / NEAR) ** GROW;
  const r = Math.max(0.3, 0.5 - (d - NEAR) / 10000); // je länger, desto länger der schnelle Mittelteil (ab 2,5 km: 30 % / 40 % / 30 %)
  return { dur, r };
}

/**
 * Zurückgelegter Anteil der Strecke (0…1) zum Zeitanteil k (0…1).
 * Geschwindigkeit steigt in der ersten Phase (Anteil r) weich an (Smoothstep), bleibt dann gleich und fällt am Ende
 * spiegelbildlich ab – kein Ruck beim Anfahren, beim Übergang in den Reiseflug oder beim Ankommen.
 */
export function travel(k, r = 0.5) {
  k = Math.min(Math.max(k, 0), 1);
  r = Math.min(Math.max(r, 0.01), 0.5);
  const vmax = 1 / (1 - r); // Fläche unter der Geschwindigkeitskurve = 1
  const ramp = (x) => { const u = x / r; return vmax * r * (u * u * u - (u * u * u * u) / 2); }; // ∫ Smoothstep
  if (k <= r) return ramp(k);
  if (k >= 1 - r) return 1 - ramp(1 - k);
  return vmax * (r / 2 + (k - r));
}
