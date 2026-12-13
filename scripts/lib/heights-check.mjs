// Plausibilitätsprüfung für Laser-Gebäudehöhen (DSM − DTM). Ist der Messwert offensichtlich unbrauchbar, gilt die OSM-Schätzung.
// Anlass: Bei Leopoldsdorf lagen 659 von 4891 Gebäuden genau auf der Untergrenze (2,5 m), darunter 124 Häuser über 80 m² und
// 102 Gebäude mit ≥ 2 Stockwerken, während einzelne Kleingebäude (< 60 m²) durch Bäume über 10 m hoch gemessen wurden.
// Reine Funktion, getestet in tests/heights-check.test.mjs.

const LOW_FLOOR = 2.6;                                        // an der Untergrenze der Laserauswertung (siehe build-data: min. 2,5 m)
const SMALL_LABELS = new Set(['garage', 'garages', 'carport', 'roof', 'shed', 'hut', 'cabin', 'greenhouse', 'kiosk']);

/**
 * @param b { laser, est, lv, area, label }  laser/est in m (Traufhöhe), lv = building:levels (oder undefined), area in m²
 * @returns null (Laserwert passt) oder { why } (Schätzung verwenden)
 */
export function checkHeight({ laser, est, lv, area, label }) {
  if (laser <= LOW_FLOOR && (lv >= 2 || (area >= 60 && !SMALL_LABELS.has(label)))) return { why: 'zu niedrig' };
  if (lv > 0 && laser < lv * 3 - 3) return { why: 'passt nicht zu den Stockwerken' };
  if (area < 60 && !(lv > 0) && laser > 7 && est < laser) return { why: 'Kleingebäude zu hoch (Baum?)' };
  return null;
}
