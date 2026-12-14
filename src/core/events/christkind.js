// Christkind: eine leuchtende kleine Engelsfigur fliegt von Haus zu Haus und lässt über jedem Dach ein Geschenk fallen.
// Das nächste Haus wählt der Zufallsgenerator unter den Wohnhäusern (Abstand 80–450 m, die letzten 12 nicht nochmal).
// Die Figur ist bewusst übergroß (Standard 10 m), damit man sie aus der Übersicht sieht – wie der Weihnachtsbaum.
// Bei „Bewegung reduzieren“: Das Christkind schwebt ruhig über einem Haus, fliegt nicht und wirft nichts ab.
import * as THREE from 'three';
import { formatRange } from './format.js';
import { buildFigure } from './christkind-figur.js';
import { createTrail } from './christkind-spur.js';
import { createGifts } from './geschenke.js';

const HOMES = new Set(['house', 'apartments', 'residential', 'detached', 'semidetached_house', 'terrace', 'bungalow', 'farm']);
const SPEED = 24, HOVER = 1.4, CRUISE = 18; // m/s, Sekunden über dem Dach, Flughöhe über den Dächern

/** Wohnhäuser mit Mittelpunkt und Dachhöhe (ohne Gelände) */
export function homesFrom(buildings = []) {
  const out = [];
  for (const b of buildings) {
    if (!HOMES.has(b.l) || !b.p || b.p.length < 6) continue;
    let sx = 0, sz = 0; const n = b.p.length / 2;
    for (let i = 0; i < b.p.length; i += 2) { sx += b.p[i]; sz += b.p[i + 1]; }
    out.push({ x: sx / n, z: sz / n, h: b.h || 6, p: b.p });
  }
  return out;
}

/** Nächstes Ziel: zufällig, nicht zu nah, nicht zu weit, nicht kürzlich besucht. rand: () => 0…1 */
export function pickNext(homes, from, recent, rand = Math.random) {
  const ok = (h) => { const d = Math.hypot(h.x - from.x, h.z - from.z); return d >= 80 && d <= 450 && !recent.includes(h); };
  for (let i = 0; i < 40; i++) { const h = homes[(rand() * homes.length) | 0]; if (ok(h)) return h; }
  const near = homes.filter(ok);
  return near.length ? near[(rand() * near.length) | 0] : homes[(rand() * homes.length) | 0];
}

export function create({ ev, groundY, buildings, i18n, reducedMotion, quality }) {
  const homes = homesFrom(buildings);
  const obj = new THREE.Group();
  obj.name = `ereignis:${ev.id}`;
  const size = Math.min(Math.max(+ev.optionen.groesse || 10, 2), 20);
  const fig = buildFigure(size);
  const trail = createTrail(size, quality);
  const gifts = createGifts(size);
  obj.add(fig.group, trail.points, gifts.group);
  let gy = groundY;
  // Dachoberkante eines Hauses: tiefster Geländepunkt unter dem Grundriss + Gebäudehöhe (wie world.js)
  const roofY = (h) => { let m = Infinity; for (let i = 0; i < h.p.length; i += 2) m = Math.min(m, gy(h.p[i], h.p[i + 1])); return (m === Infinity ? 0 : m) + h.h; };

  const recent = [];
  let cur = homes.length ? homes[(Math.random() * homes.length) | 0] : { x: 0, z: 0, h: 6, p: [0, 0] };
  let next = cur, from = null, to = null, t = 0, dur = 1, state = 'hover', hoverLeft = 0.5, dropped = true, sec = 0;
  const pos = new THREE.Vector3(cur.x, roofY(cur) + CRUISE * 0.6, cur.z);
  fig.group.position.copy(pos);

  function startFlight() {
    if (!homes.length) return;
    recent.push(cur); if (recent.length > 12) recent.shift();
    next = pickNext(homes, cur, recent);
    from = pos.clone();
    to = new THREE.Vector3(next.x, roofY(next) + CRUISE * 0.6, next.z);
    dur = Math.max(3, from.distanceTo(to) / SPEED); t = 0; state = 'fly';
  }

  const { t: tr, pick } = i18n;
  const info = { title: pick(ev.titel) || tr('event.christkind'), sub: tr('event.christkindSub'), rows: [[tr('event.period'), formatRange(ev, i18n.lang)]] };
  const hits = [];

  return {
    obj,
    /** Position für „Christkind folgen“ */
    target: fig.group.position,
    elevate(nextGroundY) { gy = nextGroundY; },
    setNight(n) { fig.setNight(n); trail.setNight(n); gifts.setNight(n); },
    setQuality(level) { trail.setQuality(level); },
    update(s, dt, camera, renderer) {
      sec = s; dt = Math.min(dt, 0.1);
      const scale = (renderer.domElement.height || 800) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
      fig.update(s, reducedMotion, scale); trail.update(s, scale); gifts.update(s, dt);
      if (reducedMotion || document.hidden) return;
      if (state === 'fly') {
        t += dt / dur;
        const k = Math.min(t, 1), e = k * k * (3 - 2 * k); // sanft anfahren und abbremsen
        pos.lerpVectors(from, to, e);
        pos.y += Math.sin(Math.PI * e) * (CRUISE + from.distanceTo(to) * 0.06); // Bogen über die Dächer
        const dx = to.x - from.x, dz = to.z - from.z;
        fig.group.rotation.y = Math.atan2(dx, dz);
        fig.group.rotation.x = 0.25 * Math.sin(Math.PI * e); // im Flug leicht nach vorn geneigt
        if (k >= 1) { cur = next; state = 'hover'; hoverLeft = HOVER; dropped = false; fig.group.rotation.x = 0; }
      } else {
        hoverLeft -= dt;
        if (!dropped && hoverLeft < HOVER * 0.6) { gifts.drop(pos.x, pos.y - size * 0.3, pos.z, roofY(cur), s); dropped = true; }
        if (hoverLeft <= 0) startFlight();
      }
      fig.group.position.set(pos.x, pos.y + Math.sin(s * 2.1) * size * 0.06, pos.z);
      trail.emit(fig.group.position, s);
    },
    pick(ray) {
      hits.length = 0;
      ray.intersectObject(fig.group, true, hits);
      return hits[0] ? { distance: hits[0].distance, info } : null;
    },
    dispose() { fig.dispose(); trail.dispose(); gifts.dispose(); },
  };
}
