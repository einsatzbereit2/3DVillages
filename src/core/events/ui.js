// Bedienung rund um Ereignisse: Hinweise mit Knopf und „Christkind folgen“ (Kamera fliegt mit).
// Ein Hinweis erscheint, sobald ein Ereignis mit Hinweis startet – beim Laden oder wenn man die Zeitleiste hineinschiebt –,
// pro Ereignis höchstens einmal je Besuch. Mit der Maus ziehen beendet das Folgen.
import { wallMinutes } from '../events.js';

/**
 * @param o.ui          UI (notice)
 * @param o.i18n        Texte
 * @param o.controls    MapControls (Ziel), o.camera
 * @param o.setWallTime (Wanduhr-Minuten) → Zeitleiste dorthin stellen
 * @param o.flyTo       (x, z, Abstand) → Kamera dorthin fliegen
 * @param o.toXZ        Ort { lat, lon } → [x, z]
 */
export function createEventUI({ ui, i18n, controls, camera, setWallTime, flyTo, toXZ, reducedMotion }) {
  const { t, pick } = i18n;
  const shown = new Set();
  let follow = null; // laufender Baustein mit .target (Vector3)
  controls.addEventListener('start', () => { follow = null; });

  const later = (fn) => setTimeout(fn, 1200); // nach dem Ladebildschirm

  return {
    /** Wird vom Ereignis-Verwalter aufgerufen, sobald ein Baustein läuft */
    onStart(ev, inst) {
      if (reducedMotion || shown.has(ev.id)) return;
      const name = pick(ev.titel) || t(`event.${ev.modul}`);
      if (ev.modul === 'christkind' && inst.target) {
        shown.add(ev.id);
        later(() => ui.notice(t('event.christkindNotice', { name }), { label: t('event.follow'), run: () => { follow = inst; } }, 20000));
      }
      if (ev.modul === 'feuerwerk') {
        shown.add(ev.id);
        const fin = wallMinutes(ev.optionen?.finale);
        const at = Number.isNaN(fin) ? Math.round((ev.from + ev.to) / 2) : fin;
        later(() => ui.notice(t('event.fireworkNotice', { name }), {
          label: t('event.fireworkGo'),
          run: () => { setWallTime(at + 1); const [x, z] = toXZ(ev.ort); flyTo(x, z, 900); }, // eine Minute nach dem Höhepunkt
        }, 30000));
      }
    },
    /** Jedes Bild vor controls.update(): Kamera weich hinter dem verfolgten Baustein herziehen */
    frame() {
      if (!follow) return;
      if (!follow.obj.parent) { follow = null; return; } // Ereignis vorbei
      const p = follow.target, off = camera.position.clone().sub(controls.target);
      off.setLength(off.length() + (170 - off.length()) * 0.04); // langsam auf ~170 m heranzoomen
      controls.target.lerp(p, 0.08); // Fokus auf die Figur selbst (nicht den Boden darunter), damit sie in der Bildmitte bleibt
      camera.position.copy(controls.target).add(off);
    },
    get following() { return !!follow; },
  };
}
