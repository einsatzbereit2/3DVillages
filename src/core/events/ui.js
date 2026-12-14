// Bedienung rund um Ereignisse:
// - Hinweise beim Start eines Ereignisses („Folgen“, „Jetzt ansehen“), je Ereignis einmal pro Besuch
// - Christkind-Knopf neben dem Nordpfeil (nur solange es unterwegs ist) mit Menü: folgen / Geschenk zu meinem Standort / Geschenk zu meiner Adresse (→ Adresssuche)
// - „Christkind hierher schicken“ in der Infokarte eines Gebäudes (auch nach der Adresssuche)
// - Kamera-Verfolgung; Mausbewegung beendet sie
// Datenschutz: Der Standort wird nur nach Klick abgefragt (Browser fragt zusätzlich), nur im Browser verwendet, nicht gesendet und
// nicht gespeichert (Etappe 52; in der Datenschutzerklärung beschrieben). Braucht HTTPS.
import * as THREE from 'three';
import { wallMinutes } from '../events.js';

// Kamera beim Folgen: so weit hinter und über der Figur (Meter)
const FOLLOW_BACK = 190, FOLLOW_UP = 125;

const ANGEL = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><ellipse cx="12" cy="3.6" rx="3.200" ry="1.100" fill="none" stroke="currentColor" stroke-width="1.400"/><circle cx="12" cy="7.600" r="2.300" fill="currentColor"/><path d="M12 10.200 7.600 21h8.800z" fill="currentColor"/><path d="M10.300 11.200C7 9 3.600 9.400 2.400 11.600c2.300.4 4.500 1.700 6.400 3.700zM13.700 11.200C17 9 20.400 9.400 21.600 11.600c-2.300.4-4.500 1.700-6.400 3.700z" fill="currentColor" opacity=".75"/></svg>';

/**
 * @param o.ui          UI (el, notice)
 * @param o.i18n        Texte
 * @param o.controls    MapControls (Ziel), o.camera
 * @param o.setWallTime (Wanduhr-Minuten) → Zeitleiste dorthin stellen
 * @param o.flyTo       (x, z, Abstand) → Kamera dorthin fliegen
 * @param o.toXZ        Ort { lat, lon } → [x, z]
 * @param o.bounds      Ausschnitt in Metern { minX, maxX, minZ, maxZ } (für „liegt der Standort im Ort?“)
 * @param o.placeName   Name des Orts für Meldungen
 */
export function createEventUI({ ui, i18n, controls, camera, setWallTime, flyTo, toXZ, bounds, placeName = '', reducedMotion }) {
  const { t, pick } = i18n;
  const shown = new Set();
  let follow = null;   // verfolgter Baustein (hat .target)
  let angel = null;    // laufendes Christkind (für Knopf, Menü und Infokarte)
  const want = new THREE.Vector3();

  // ---- Christkind-Knopf mit Menü ----
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'eventbtn card'; btn.hidden = true; btn.innerHTML = ANGEL;
  btn.setAttribute('aria-haspopup', 'menu'); btn.setAttribute('aria-expanded', 'false');
  btn.title = t('event.christkind'); btn.setAttribute('aria-label', t('event.christkind'));
  const menu = document.createElement('div');
  menu.className = 'eventmenu card'; menu.hidden = true; menu.setAttribute('role', 'menu');
  const item = (label, run) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.textContent = label; b.onclick = () => { closeMenu(); run(); }; return b; };
  menu.append(
    item(t('event.follow'), () => startFollow()),
    item(t('event.giftHere'), () => giftToMe()),
    item(t('event.giftAddress'), () => giftByAddress()),
  );
  ui.el.append(btn, menu);
  const closeMenu = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', () => { const open = menu.hidden; menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); if (open) menu.querySelector('button').focus(); });
  menu.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeMenu(); btn.focus(); } });
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target) && !btn.contains(e.target)) closeMenu(); });

  const setFollow = (inst) => { follow = inst; btn.classList.toggle('on', !!inst); };
  controls.addEventListener('start', () => setFollow(null));
  const startFollow = () => { if (angel) { ui.hideNotice(); setFollow(angel); } };
  const later = (fn) => setTimeout(fn, 1200); // nach dem Ladebildschirm

  /** Christkind zu (x, z) schicken, mitfliegen, nach dem Abwurf kurz Bescheid geben */
  function send(x, z, building) {
    if (!angel) return;
    setFollow(angel);
    angel.sendTo(x, z, building, () => ui.notice(t('event.giftDone'), null, 6000));
  }

  /** Geschenk zum Gerätestandort: nur nach Klick, nur im Ausschnitt; nächstes Wohnhaus ≤ 30 m (sendTo), sonst Boden */
  function giftToMe() {
    if (!angel) return;
    if (!navigator.geolocation) { ui.notice(t('event.gpsNone'), null, 10000); return; }
    ui.notice(t('event.gpsAsk'), null, 8000);
    navigator.geolocation.getCurrentPosition((p) => {
      const [x, z] = toXZ({ lat: p.coords.latitude, lon: p.coords.longitude });
      const inside = x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;
      if (!inside) { ui.notice(t('event.gpsOutside', { name: placeName }), null, 14000); return; }
      ui.notice(t('event.gpsOnTheWay'), null, 6000);
      send(x, z, null);
    }, () => ui.notice(t('event.gpsDenied'), null, 12000), { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  }

  /** Geschenk zur eigenen Adresse: Suchfeld öffnen, den Rest erledigt „Christkind hierher schicken“ in der Infokarte */
  function giftByAddress() {
    if (!angel) return;
    ui.focusSearch();
    ui.notice(t('event.giftHow'), null, 15000);
  }

  return {
    /** Wird vom Ereignis-Verwalter aufgerufen, sobald ein Baustein läuft */
    onStart(ev, inst) {
      const name = pick(ev.titel) || t(`event.${ev.modul}`);
      if (ev.modul === 'christkind' && inst.sendTo) { angel = inst; btn.hidden = false; }
      if (reducedMotion || shown.has(ev.id)) return;
      if (ev.modul === 'christkind' && inst.target) {
        shown.add(ev.id);
        later(() => ui.notice(t('event.christkindNotice', { name }), { label: t('event.follow'), run: startFollow }, 20000));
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
    /** Knöpfe für die Infokarte eines Gebäudes (Mittelpunkt x, z; Gebäudedaten mit p und h) */
    buildingActions(x, z, b) {
      return angel ? [{ label: t('event.sendHere'), run: () => { ui.hideNotice(); send(x, z, b); } }] : []; // Hinweis (z. B. „Adresse eingeben …“) ist erledigt
    },
    /** Jedes Bild vor controls.update(): Kamera weich hinter dem verfolgten Baustein herziehen */
    frame() {
      if (angel && !angel.obj.parent) { angel = null; btn.hidden = true; closeMenu(); } // Christkind-Zeit vorbei
      if (!follow) return;
      if (!follow.obj.parent) { setFollow(null); return; }
      // Von hinten: Kamera gleitet an einen Punkt hinter und über der Figur (entgegen der Flugrichtung).
      // Ziel und Kamera werden getrennt weich nachgezogen, so dreht die Ansicht beim Richtungswechsel sanft mit.
      const p = follow.target, yaw = follow.heading ?? 0;
      want.set(p.x - Math.sin(yaw) * FOLLOW_BACK, p.y + FOLLOW_UP, p.z - Math.cos(yaw) * FOLLOW_BACK);
      const moved = p.clone().sub(controls.target).multiplyScalar(0.12);
      controls.target.add(moved); camera.position.add(moved); // mit der Figur mitbewegen …
      camera.position.lerp(want, 0.03); // … und langsam hinter sie schwenken
    },
    get following() { return !!follow; },
  };
}
