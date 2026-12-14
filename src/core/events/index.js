// Ereignisse im Modell: schaltet Bausteine (Weihnachtsbaum, Feuerwerk …) nach der Uhrzeit der Zeitleiste ein und aus.
// Die Bausteine werden erst geladen, wenn sie gebraucht werden (eigene Dateien, Vite teilt sie in eigene Pakete).
// Konfiguration: places/<ort>/events.json (siehe docs/EREIGNISSE.md), Logik ohne three.js: ../events.js
import { isActive, wallMinutes } from '../events.js';

const LOADERS = {
  christbaum: () => import('./christbaum.js'),
  feuerwerk: () => import('./feuerwerk.js'),
  christkind: () => import('./christkind.js'),
};

/**
 * @param o.scene      three.js-Szene
 * @param o.events     Einträge aus __PLACE__.events (bereits geprüft und auf die Variante gefiltert)
 * @param o.origin     data.origin ({ lat, lon }) – Mitte des Ausschnitts
 * @param o.world      für heightAt, relief und center
 * @param o.buildings  data.buildings (für das Christkind: Wohnhäuser als Ziele)
 * @param o.i18n       Texte
 * @param o.reducedMotion  „Bewegung reduzieren“ im Betriebssystem
 */
export function createEvents({ scene, events = [], origin, world, buildings = [], i18n, reducedMotion = false }) {
  const kx = 111320 * Math.cos((origin.lat * Math.PI) / 180), kz = 110574; // wie scripts/lib/geo.mjs
  const toXZ = (o) => (o ? [(o.lon - origin.lon) * kx, -(o.lat - origin.lat) * kz] : [world.center.x, world.center.z]);
  const groundY = (x, z) => world.heightAt(x, z) * world.relief;
  const running = new Map(); // id → { inst } oder { loading: true }
  let nowMin = -Infinity, night = 0, quality = 'mittel';

  function sync() {
    for (const ev of events) {
      const want = isActive(ev, nowMin), have = running.get(ev.id);
      if (want && !have) start(ev);
      if (!want && have) stop(ev.id);
    }
  }
  async function start(ev) {
    const entry = { loading: true };
    running.set(ev.id, entry);
    try {
      const mod = await LOADERS[ev.modul]();
      if (running.get(ev.id) !== entry) return; // inzwischen wieder ausgeschaltet
      const [x, z] = toXZ(ev.ort);
      entry.inst = mod.create({ ev, x, z, groundY, toXZ, buildings, i18n, reducedMotion, quality });
      entry.inst.setNight?.(night);
      entry.inst.setTime?.(nowMin);
      scene.add(entry.inst.obj);
      entry.loading = false;
    } catch (e) {
      console.warn(`Ereignis ${ev.id}: Baustein ${ev.modul} konnte nicht geladen werden`, e);
    }
  }
  function stop(id) {
    const entry = running.get(id);
    running.delete(id);
    if (entry?.inst) { scene.remove(entry.inst.obj); entry.inst.dispose(); }
  }
  const each = (fn) => { for (const e of running.values()) if (e.inst) fn(e.inst); };

  return {
    /** Wanduhr-Minuten der Zeitleiste und Dunkelheit (0 = Tag, 1 = Nacht, aus dem Sonnenstand) */
    setTime(min, nightFactor) {
      nowMin = min; night = nightFactor;
      sync();
      each((i) => { i.setNight?.(night); i.setTime?.(nowMin); });
    },
    /** Jedes Bild: echte Sekunden (für Animationen), Kamera und Zeichenfläche (für Punktgrößen) */
    update(sec, dt, camera, renderer) { each((i) => i.update?.(sec, dt, camera, renderer)); },
    setQuality(level) { quality = level; each((i) => i.setQuality?.(level)); },
    /** Nach Änderung der Reliefstärke: Höhe neu setzen */
    elevate() { each((i) => i.elevate?.(groundY)); },
    /** Für die Infokarte: { distance, info } oder null */
    pick(ray) {
      let best = null;
      each((i) => { const h = i.pick?.(ray); if (h && (!best || h.distance < best.distance)) best = h; });
      return best;
    },
    /** Ereignisse, die zur echten Zeit `realMin` heute oder morgen stattfinden und einen Höhepunkt haben (Feuerwerk) */
    highlights(realMin) {
      return events.filter((ev) => ev.modul === 'feuerwerk' && realMin >= ev.from - 18 * 60 && realMin <= ev.to + 12 * 60)
        .map((ev) => ({ ev, at: Number.isNaN(wallMinutes(ev.optionen?.finale)) ? Math.round((ev.from + ev.to) / 2) : wallMinutes(ev.optionen.finale), xz: toXZ(ev.ort) }));
    },
  };
}
