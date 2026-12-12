// Knopf in der Zeitleiste: zeigt die aktuelle Mondphase als kleines Bild und öffnet auf Klick
// die Infokarte mit Sonnenauf-/-untergang, Mondauf-/-untergang und Phase. Alles nur berechnet.
import { sunTimes, moonTimes } from './sun.js';

const pad = (n) => String(n).padStart(2, '0');
const hhmm = (d) => (d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : null);

/** Phase 0…1 → einer von 8 Namen (0 Neumond, 4 Vollmond) */
export const phaseIndex = (phase) => Math.round(phase * 8) % 8;

/**
 * SVG-Pfad der beleuchteten Fläche einer Mondscheibe (Radius r, Mitte 0/0), Blick von der Nordhalbkugel:
 * zunehmend rechts hell, abnehmend links hell.
 */
export function phasePath(fraction, waxing, r = 10) {
  if (fraction < 0.01) return '';
  const k = Math.abs(1 - 2 * fraction) * r; // Halbachse der Terminator-Ellipse
  const right = waxing ? 1 : 0; // Sweep der äußeren Halbkreiskante
  const inner = fraction > 0.5 ? right : 1 - right; // Terminator nach außen oder innen gewölbt
  return `M0 ${-r}A${r} ${r} 0 0 ${right} 0 ${r}A${k.toFixed(2)} ${r} 0 0 ${inner} 0 ${-r}Z`;
}

export function createSkyInfo(ui, t, origin) {
  const btn = ui.time.sky;
  let dayKey = '', cache = null, lastIllum = null, lastDay = null;
  const icon = (illum) =>
    `<svg viewBox="-12 -12 24 24" width="22" height="22" aria-hidden="true"><circle r="10" fill="#2b3245" stroke="currentColor" stroke-opacity=".35"/><path d="${phasePath(illum.fraction, illum.waxing)}" fill="#f4f1e4" stroke="#8a8676" stroke-width=".8"/></svg>`;
  let lastIcon = '';
  function rows() {
    const none = t('sky.none');
    const pct = Math.round(lastIllum.fraction * 100);
    return [
      [t('sky.sunrise'), hhmm(cache.sun.rise) ?? none],
      [t('sky.sunset'), hhmm(cache.sun.set) ?? none],
      [t('sky.moon'), `${t(`sky.phase.${phaseIndex(lastIllum.phase)}`)}, ${t('sky.lit', { p: pct })}`],
      [t('sky.moonrise'), hhmm(cache.moon.rise) ?? none],
      [t('sky.moonset'), hhmm(cache.moon.set) ?? none],
    ];
  }
  btn.addEventListener('click', () => {
    if (!cache) return;
    ui.showInfo({ title: t('sky.title'), sub: t('sky.note'), rows: rows() });
  });
  return {
    /** date: simulierter Zeitpunkt, illum: Ergebnis von moonIllumination */
    update(date, illum) {
      lastIllum = illum;
      const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      if (key !== dayKey) { // Auf-/Untergänge nur einmal pro Tag rechnen
        dayKey = key; lastDay = date;
        cache = { sun: sunTimes(lastDay, origin.lat, origin.lon), moon: moonTimes(lastDay, origin.lat, origin.lon) };
      }
      const pct = Math.round(illum.fraction * 100);
      const label = `${t('sky.title')}: ${t(`sky.phase.${phaseIndex(illum.phase)}`)}, ${t('sky.lit', { p: pct })}`;
      const svg = icon({ fraction: Math.round(illum.fraction * 50) / 50, waxing: illum.waxing });
      if (svg !== lastIcon) { btn.innerHTML = svg; lastIcon = svg; }
      if (btn.getAttribute('aria-label') !== label) { btn.setAttribute('aria-label', label); btn.title = label; }
    },
  };
}
