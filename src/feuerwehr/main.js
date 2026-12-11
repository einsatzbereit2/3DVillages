// Interne Variante für die Feuerwehr: gleicher Kern + zusätzliche Ebenen (Hydranten, Feuerwehrhaus, Löschradius).
// Diese Datei und data/feuerwehr.json gehören NIE in den öffentlichen Build.
import * as THREE from 'three';
import { createApp } from '../core/app.js';
import { einsatz, spielzeug, realistisch, grau } from '../core/themes.js';

const app = await createApp({
  container: document.getElementById('app'),
  dataUrl: './data/scene.json',
  mode: 'feuerwehr',
  title: __PLACE__.title,
  subtitle: __PLACE__.subtitle,
  themes: [einsatz, spielzeug, realistisch, grau],
  defaultTheme: __PLACE__.theme,
  extraSourcesHtml: `<p><b>Interne Ebenen:</b> Hydranten und Löschwasserstellen stammen aus OpenStreetMap und, falls vorhanden,
  aus dem Hydrantenplan der Gemeinde/Feuerwehr (<code>data/&lt;ort&gt;/internal-src/hydranten.csv</code>). Die Daten können unvollständig oder veraltet sein;
  vor Ort gilt der amtliche Hydrantenplan. <b>Nicht veröffentlichen.</b></p>`,
});

let fw;
try {
  fw = await (await fetch('./data/feuerwehr.json')).json();
} catch (e) {
  app.ui.showInfo({ title: 'feuerwehr.json fehlt', sub: 'Bitte „npm run data“ ausführen.' });
  throw e;
}

// ---------- Hydranten ----------
const hydrants = fw.hydrants;
if (hydrants.length) {
  const geo = new THREE.CylinderGeometry(1.8, 2.2, 9, 12).translate(0, 4.5, 0);
  const inst = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xd8321f, emissive: 0x3a0500 }), hydrants.length);
  const m = new THREE.Matrix4();
  hydrants.forEach((h, i) => { m.makeTranslation(h.x, 0.5, h.z); inst.setMatrixAt(i, m); });
  inst.castShadow = true;
  inst.frustumCulled = false;
  app.addLayer('hydranten', `Hydranten (${hydrants.length})`, inst, true);

  app.addPicker((ray) => {
    if (!inst.visible) return null;
    const hit = ray.intersectObject(inst, false)[0];
    if (!hit) return null;
    const h = hydrants[hit.instanceId];
    return {
      distance: hit.distance - 5, // Hydranten gewinnen gegen dahinterliegende Gebäude
      select: () => {
        app.ui.showInfo({
          title: 'Hydrant',
          sub: h.src === 'OSM' ? 'Quelle: OpenStreetMap' : `Quelle: ${h.src}`,
          rows: [['Typ', h.typ], ['Nennweite', h.dn && h.dn + ' mm'], ['Durchfluss', h.flow], ['Bemerkung', h.note], ['Koordinaten', `${h.lat.toFixed(5)}, ${h.lon.toFixed(5)}`]],
          links: [{ href: `https://www.google.com/maps/search/?api=1&query=${h.lat},${h.lon}`, text: 'Navigation öffnen' }],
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
  app.addLayer('abdeckung', 'Löschradius 100 m', cover, false);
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
  app.addLayer('wache', 'Feuerwehrhaus', group, true);

  app.addSearch((terms) => {
    const key = 'feuerwehr';
    if (!terms.every((t) => key.includes(t) || 'wache'.includes(t))) return [];
    return fw.stations.map((s) => ({ label: s.name, sub: 'Feuerwehrhaus', go: () => app.flyTo(s.x, s.z, 250) }));
  });
}
