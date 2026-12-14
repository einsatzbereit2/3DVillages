// Interne Variante für die Feuerwehr: gleicher Kern + zusätzliche Ebenen (Hydranten, Feuerwehrhaus, Löschradius).
// Diese Datei und data/feuerwehr.json gehören NIE in den öffentlichen Build.
import * as THREE from 'three';
import { createApp } from '../core/app.js';
import { einsatz, spielzeug, realistisch, grau, foto } from '../core/themes.js';
import de from './locales/de.json' with { type: 'json' };
import en from './locales/en.json' with { type: 'json' };

const app = await createApp({
  container: document.getElementById('app'),
  dataUrl: './data/scene.json',
  mode: 'feuerwehr',
  title: __PLACE__.title,
  subtitle: __PLACE__.subtitle,
  themes: [einsatz, spielzeug, realistisch, foto, grau],
  defaultTheme: __PLACE__.theme,
  ui: __PLACE__.ui,
  render: __PLACE__.render,
  events: __PLACE__.events, // Ereignisse mit Zeitraum (places/<ort>/events.json)
  messages: { de, en }, // Feuerwehr-Texte: nur in dieser Variante gebündelt
});

let fw;
try {
  fw = await (await fetch('./data/feuerwehr.json')).json();
} catch (e) {
  app.ui.showInfo({ title: app.t('fw.missing'), sub: app.t('fw.missingHint') });
  throw e;
}

// ---------- Hydranten ----------
const { t } = app;
const hydrants = fw.hydrants;
if (hydrants.length) {
  const geo = new THREE.CylinderGeometry(1.8, 2.2, 9, 12).translate(0, 4.5, 0);
  const inst = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xd8321f, emissive: 0x3a0500 }), hydrants.length);
  const m = new THREE.Matrix4();
  hydrants.forEach((h, i) => { m.makeTranslation(h.x, 0.5, h.z); inst.setMatrixAt(i, m); });
  inst.castShadow = true;
  inst.frustumCulled = false;
  app.addLayer('hydranten', `${t('fw.hydrants')} (${hydrants.length})`, inst, true, { group: 'main', topics: ['safety'] });

  app.addPicker((ray) => {
    if (!inst.visible) return null;
    const hit = ray.intersectObject(inst, false)[0];
    if (!hit) return null;
    const h = hydrants[hit.instanceId];
    return {
      distance: hit.distance - 5, // Hydranten gewinnen gegen dahinterliegende Gebäude
      select: () => {
        app.ui.showInfo({
          title: t('fw.hydrant'),
          sub: t('fw.source', { src: h.src === 'OSM' ? 'OpenStreetMap' : h.src }),
          rows: [[t('fw.typ'), h.typ], [t('fw.dn'), h.dn && h.dn + ' mm'], [t('fw.flow'), h.flow], [t('fw.remark'), h.note], [t('fw.coords'), `${h.lat.toFixed(5)}, ${h.lon.toFixed(5)}`]],
          links: [{ href: `https://www.google.com/maps/search/?api=1&query=${h.lat},${h.lon}`, text: t('fw.navigate') }],
        });
      },
    };
  });

  // Löschradius 100 m: überlappende Scheiben addieren sich, dunkle Flecken = gut abgedeckt
  const disc = new THREE.CircleGeometry(100, 40).rotateX(-Math.PI / 2);
  const cover = new THREE.InstancedMesh(disc, new THREE.MeshBasicMaterial({ color: 0xd8321f, transparent: true, opacity: 0.09, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), hydrants.length);
  hydrants.forEach((h, i) => { m.makeTranslation(h.x, 0.9, h.z); cover.setMatrixAt(i, m); });
  cover.frustumCulled = false;
  cover.renderOrder = 2;
  app.addLayer('abdeckung', t('fw.coverage'), cover, false, { group: 'more', section: 'safety' });
}

// ---------- Feuerwehrhäuser ----------
if (fw.stations.length) {
  const group = new THREE.Group();
  const pinMat = new THREE.MeshLambertMaterial({ color: 0xb3261e, emissive: 0x400805 });
  for (const s of fw.stations) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(9, 26, 16).rotateX(Math.PI), pinMat);
    cone.position.set(s.x, 48, s.z);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(9, 16, 12), pinMat);
    ball.position.set(s.x, 68, s.z);
    group.add(cone, ball);
  }
  app.addLayer('wache', t('fw.station'), group, true, { group: 'more', topics: ['safety'] });

  app.addSearch((terms) => {
    const key = t('fw.stationSearch').toLowerCase();
    if (!terms.every((w) => key.includes(w))) return [];
    return fw.stations.map((s) => ({ label: s.name, sub: t('fw.station'), go: () => app.flyTo(s.x, s.z, 250) }));
  });
}
