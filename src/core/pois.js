// Punkte aus OpenStreetMap: Haltestellen, Service/Notfall (Defibrillator, Altstoffe, Trinkwasser, WC, Ladestation),
// Straßenlaternen (leuchten nachts) und benannte Orte (nur Suche).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createSymbolSet } from './symbols.js';

export const KINDS = {
  bus: { color: 0xf2c200, layer: 'stops' },
  rail: { color: 0xd43a2f, layer: 'stops' },
  defi: { color: 0x2fa35a, layer: 'emergency', pulse: true }, // Herzschlag-Animation
  fire: { color: 0xd32f2f, layer: 'emergency' },
  police: { color: 0x1e4fb8, layer: 'emergency' },
  ambulance: { color: 0xef6c00, layer: 'emergency' },
  siren: { color: 0x8e24aa, layer: 'emergency' },
  sos: { color: 0x546e7a, layer: 'emergency' },
  restaurant: { color: 0xff7043, layer: 'food' },
  cafe: { color: 0x8d6e63, layer: 'food' },
  pub: { color: 0xc0792b, layer: 'food' },
  museum: { color: 0x3949ab, layer: 'sights' },
  sight: { color: 0xd4a017, layer: 'sights' },
  memorial: { color: 0x78909c, layer: 'sights' },
  picnic: { color: 0x6d8f3a, layer: 'rest' },
  park: { color: 0x388e3c, layer: 'rest' },
  recycling: { color: 0x3a7bd5, layer: 'recycling' },
  doctor: { color: 0xd81b60, layer: 'emergency' },
  dentist: { color: 0xf06292, layer: 'emergency' },
  pharmacy: { color: 0x7cb342, layer: 'emergency' },
  water: { color: 0x3aa6c8, layer: 'emergency' }, // Trinkwasser
  wc: { color: 0x8a6fd0, layer: 'service' },
  charge: { color: 0x2fb5a0, layer: 'service' },
  school: { color: 0x0277bd, layer: 'institutions' },
  kindergarten: { color: 0xfb8c00, layer: 'institutions' },
  supermarket: { color: 0x00897b, layer: 'institutions' },
  townhall: { color: 0x5d4037, layer: 'institutions' },
  post: { color: 0xfdb913, layer: 'institutions' },
  bank: { color: 0x2e7d32, layer: 'institutions' },
};
const LAYERS = ['stops', 'emergency', 'service', 'institutions', 'food', 'sights', 'rest', 'recycling'];
// Ebenen-Zuordnung: group main/more und Themen (siehe layers.js)
const LAYER_META = { stops: { group: 'main', topics: ['transit'] }, emergency: { group: 'main', topics: ['safety'] }, service: { group: 'more', topics: ['infra', 'around'] }, institutions: { group: 'more', topics: ['infra', 'around'] }, food: { group: 'more', topics: ['around'] }, sights: { group: 'more', topics: ['around'] }, rest: { group: 'more', topics: ['around'] }, recycling: { group: 'more', topics: ['infra'] }, lamps: { group: 'more', topics: ['infra'] } };
const DEFAULT_OFF = new Set(['recycling', 'rest']); // viele Punkte, wenig Nutzen → nur auf Wunsch // Beschriftung: layer.<id> in src/locales

function colored(g, hex) {
  g = g.index ? g.toNonIndexed() : g;
  if (g.attributes.uv) g.deleteAttribute('uv');
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

export function buildPois(data, i18n) {
  const { t, tr, nameOf } = i18n;
  const pois = data.pois || [], lamps = data.lamps || [], places = data.places || [];
  const layers = [], meshes = [];
  const symbolSet = typeof document !== 'undefined' ? createSymbolSet() : null; // nur im Browser
  const symLayers = [];
  let mode = 'symbols';
  const m4 = new THREE.Matrix4();

  // ---- Marker: flache farbige Plakette am Boden (dezent, keine Stangen) ----
  const markerGeo = mergeGeometries([
    colored(new THREE.CylinderGeometry(2.6, 2.6, 0.5, 20).translate(0, 0.25, 0), 0x555555),
    colored(new THREE.CylinderGeometry(1.7, 1.7, 0.6, 20).translate(0, 0.35, 0), 0xffffff),
  ], false);
  for (const layerId of LAYERS) {
    const label = t(`layer.${layerId}`);
    const list = pois.filter((p) => KINDS[p.k]?.layer === layerId);
    if (!list.length) continue;
    const mesh = new THREE.InstancedMesh(markerGeo, new THREE.MeshLambertMaterial({ vertexColors: true }), list.length);
    const c = new THREE.Color();
    list.forEach((p, i) => { m4.makeTranslation(p.x, 0.3, p.z); mesh.setMatrixAt(i, m4); mesh.setColorAt(i, c.set(p.c || KINDS[p.k].color)); });
    mesh.castShadow = true; mesh.frustumCulled = false; mesh.userData.list = list;
    const group = new THREE.Group(); // eine Ebene = Plakette + Symbole; der Modus wählt, was sichtbar ist
    group.add(mesh);
    if (symbolSet) { const sl = symbolSet.addLayer(list, (k) => KINDS[k]); group.add(sl.group); symLayers.push(sl); }
    group.visible = !DEFAULT_OFF.has(layerId);
    layers.push({ id: layerId, label: `${label} (${list.length})`, obj: group, on: group.visible, ...LAYER_META[layerId] });
    meshes.push(mesh);
  }

  // ---- Laternen ----
  let lampPoles = null, lampHeads = null, headMat = null, lampOrder = null;
  if (lamps.length) {
    // stabile Mischung: ein Anfangsstück ist ein gleichmäßiger Ausschnitt (Qualitätsstufen)
    lampOrder = lamps.map((_, i) => i).sort((a, b) => ((a * 2654435761) >>> 0) % 100003 - ((b * 2654435761) >>> 0) % 100003);
    lampPoles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.22, 6, 5).translate(0, 3, 0), new THREE.MeshLambertMaterial({ color: 0x6d6d6d }), lamps.length);
    headMat = new THREE.MeshLambertMaterial({ color: 0xfff1cf, emissive: 0xffb74d, emissiveIntensity: 0 });
    lampHeads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.7, 8, 6).translate(0, 6.2, 0), headMat, lamps.length);
    lampOrder.forEach((src, i) => { const [x, z] = lamps[src]; m4.makeTranslation(x, 0.2, z); lampPoles.setMatrixAt(i, m4); lampHeads.setMatrixAt(i, m4); });
    lampPoles.frustumCulled = lampHeads.frustumCulled = false;
    const g = new THREE.Group(); g.add(lampPoles, lampHeads);
    layers.push({ id: 'lamps', label: `${t('layer.lamps')} (${lamps.length})`, obj: g, ...LAYER_META.lamps });
  }

  const labelOf = (p) => (KINDS[p.k] ? t(`poi.${p.k}`) : p.k);
  const placeLabel = (p) => tr(`place.${p.k}`, p.k);
  const placeName = (p) => nameOf(p) || tr(`place.${p.s || p.k}`, p.s || p.k); // unbenannte Orte: Art als Name
  return {
    layers,
    /** Setzt Marker und Laternen auf die Geländehöhe (heightAt in m, ohne Überhöhung) × relief. */
    elevate(heightAt, relief) {
      symbolSet?.elevate(heightAt, relief);
      for (const mesh of meshes) {
        const a = mesh.instanceMatrix.array, list = mesh.userData.list;
        list.forEach((p, i) => { a[i * 16 + 13] = 0.3 + heightAt(p.x, p.z) * relief; });
        mesh.instanceMatrix.needsUpdate = true;
      }
      if (lampPoles) {
        lampOrder.forEach((src, i) => {
          const [x, z] = lamps[src], y = 0.2 + heightAt(x, z) * relief;
          lampPoles.instanceMatrix.array[i * 16 + 13] = y; lampHeads.instanceMatrix.array[i * 16 + 13] = y;
        });
        lampPoles.instanceMatrix.needsUpdate = lampHeads.instanceMatrix.needsUpdate = true;
      }
    },
    /** 'symbols' (schwebende Symbole) oder 'plaques' (flache Plaketten am Boden). */
    setMode(m) {
      mode = m === 'plaques' ? 'plaques' : 'symbols';
      for (const mesh of meshes) mesh.visible = mode === 'plaques';
      for (const sl of symLayers) sl.group.visible = mode === 'symbols';
    },
    /** Pro Bild: Zeit (s), Kamera, Bildhöhe in Pixeln (für Animation und Symbolgröße). */
    update(seconds, camera, viewHeightPx) { symbolSet?.update(seconds, camera, viewHeightPx); },
    setNight(f) { if (headMat) headMat.emissiveIntensity = 2.2 * Math.min(Math.max(f, 0), 1); },
    setDensity(f) { if (lampPoles) lampPoles.count = lampHeads.count = Math.round(lamps.length * f); },
    pick(ray) {
      let best = null;
      for (const mesh of meshes) {
        if (!mesh.visible || !mesh.parent.visible) continue;
        const hit = ray.intersectObject(mesh, false)[0];
        if (hit && (!best || hit.distance < best.distance)) {
          const p = mesh.userData.list[hit.instanceId];
          best = {
            distance: hit.distance - 1, // Marker gewinnen knapp gegen Untergrund
            at: [p.x, p.z],
            info: { title: nameOf(p) || labelOf(p), sub: nameOf(p) ? labelOf(p) : '', rows: [[t('info.lines'), p.lines], [t('info.note'), p.note]] },
          };
        }
      }
      const sh = mode === 'symbols' && symbolSet?.pick(ray);
      if (sh && (!best || sh.distance < best.distance)) {
        const p = sh.point;
        best = { distance: sh.distance - 5, at: [p.x, p.z], info: { title: nameOf(p) || labelOf(p), sub: nameOf(p) ? labelOf(p) : '', rows: [[t('info.lines'), p.lines], [t('info.note'), p.note]] } };
      }
      return best;
    },
    search(terms) {
      const out = [];
      for (const p of pois) if (p.n && terms.every((w) => `${p.n} ${p.ne || ''} ${labelOf(p)}`.toLowerCase().includes(w))) out.push({ label: nameOf(p), sub: labelOf(p), at: [p.x, p.z] });
      for (const p of places) if (terms.every((w) => `${p.n || ''} ${p.ne || ''} ${placeName(p)} ${placeLabel(p)}`.toLowerCase().includes(w))) out.push({ label: placeName(p), sub: placeLabel(p), at: [p.x, p.z] });
      // gleiche Namen (z. B. zwei Haltestellen "Hauptstraße") nur einmal zeigen
      const seen = new Set();
      return out.filter((o) => { const k = o.label + o.sub; if (seen.has(k)) return false; seen.add(k); return true; });
    },
  };
}
