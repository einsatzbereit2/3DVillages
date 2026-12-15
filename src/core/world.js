// Baut aus scene.json die 3D-Welt: Boden, Flächen, Gewässer, Straßen, Gebäude, Bäume.
// Farben kommen nicht fest in die Geometrie, sondern aus einem Theme: Jeder Vertex trägt eine Klasse (cls)
// und eine Variation (var); world.setTheme(theme) färbt alles in Millisekunden um.
// Koordinaten: x = Ost, z = Süd, y = oben. Alles wird zu wenigen Meshes verschmolzen (schnell, auch am Handy).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildRoofGeometry } from './roofs.js';
import { sportGeoms } from './sport.js';
import { createTerrain, makeFade, makeHeightAt } from './terrain.js';
import { carveChannels } from './channels.js';
import { C } from './classes.js';
import { densify, isDraped, resolveRoadMode, acrossFor } from './drape.js';
import { bridgeDeck } from './structures.js';
import { culvertMouth } from './culverts.js';
import { portalParts, tunnelPlan } from './portals.js';
import { PROFILE_STEP, profileAt, profileRibbon, carveRoads, polyLength } from './profile.js';
import { barrierParts, furnitureParts, zebraStripes, centerDashes, hasCenterLine } from './details.js';
import { snowOfClass, snowOfSlope, SNOW_COLOR } from './snow.js';

const LAND = [['field', C.field], ['urban', C.urban], ['green', C.green], ['wood', C.wood], ['pitch', C.pitch], ['cemetery', C.cemetery], ['playground', C.playground], ['court', C.court], ['parking', C.parking], ['golf', C.golf], ['sand', C.playground], ['resi', C.resi], ['comm', C.comm], ['indus', C.indus], ['landfill', C.landfill], ['allot', C.allot], ['fairway', C.fairway], ['tee', C.tee], ['ggreen', C.ggreen]];

// Höhenstaffelung flacher Ebenen (Meter), damit nichts flackert
const Y = { field: 0, urban: 0.06, resi: 0.06, comm: 0.06, indus: 0.06, landfill: 0.07, allot: 0.08, golf: 0.15, fairway: 0.17, tee: 0.18, ggreen: 0.19, sand: 0.22, green: 0.12, wood: 0.18, cemetery: 0.2, playground: 0.22, pitch: 0.24, court: 0.25, parking: 0.26, water: 0.3, stream: 0.36, path: 0.42, service: 0.48, minor: 0.54, major: 0.6, rail: 0.66 };

function shapeFrom(p) {
  const s = new THREE.Shape();
  for (let i = 0; i < p.length; i += 2) {
    const x = p[i], y = -p[i + 1]; // Shape-y = Norden = -z
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  return s;
}

function finalize(g, cls, vr = 0, bid) {
  if (g.index) g = g.toNonIndexed();
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); // wird von setTheme gefüllt
  g.setAttribute('cls', new THREE.BufferAttribute(new Float32Array(n).fill(cls), 1));
  g.setAttribute('var', new THREE.BufferAttribute(new Float32Array(n).fill(vr), 1));
  if (bid !== undefined) g.setAttribute('bid', new THREE.BufferAttribute(new Float32Array(n).fill(bid), 1));
  return g;
}

function flatPoly(p, y, cls) {
  try {
    const g = new THREE.ShapeGeometry(shapeFrom(p));
    if (!g.attributes.position.count) return null;
    g.rotateX(-Math.PI / 2);
    g.translate(0, y, 0);
    return finalize(g, cls);
  } catch { return null; }
}

// Band entlang einer Linie (Straße, Gleis, Bach) mit Gehrung an den Knicken
/** Band entlang einer Linie. `across` = Teilung quer (≥ 1): Bänder auf dem Gelände brauchen Stützpunkte auch in der Mitte, sonst ragt das Netz durch. */
function ribbon(p, width, y, cls, across = 1) {
  const n = p.length / 2;
  if (n < 2) return null;
  const pos = [], nor = [], idx = [];
  const hw = width / 2;
  for (let i = 0; i < n; i++) {
    const x = p[i * 2], z = p[i * 2 + 1];
    const i0 = Math.max(i - 1, 0), i1 = Math.min(i + 1, n - 1);
    let d1x = x - p[i0 * 2], d1z = z - p[i0 * 2 + 1];
    let d2x = p[i1 * 2] - x, d2z = p[i1 * 2 + 1] - z;
    let l = Math.hypot(d1x, d1z) || 1; d1x /= l; d1z /= l;
    l = Math.hypot(d2x, d2z) || 1; d2x /= l; d2z /= l;
    if (i === 0) { d1x = d2x; d1z = d2z; }
    if (i === n - 1) { d2x = d1x; d2z = d1z; }
    let ax = d1x + d2x, az = d1z + d2z;
    l = Math.hypot(ax, az) || 1; ax /= l; az /= l;
    const nx = -az, nz = ax;
    const cosHalf = Math.max(nx * -d1z + nz * d1x, 0.5);
    const off = hw / cosHalf;
    for (let k = 0; k <= across; k++) { const t = off * (1 - (2 * k) / across); pos.push(x + nx * t, y, z + nz * t); nor.push(0, 1, 0); }
  }
  for (let i = 0; i < n - 1; i++) {
    const row = across + 1;
    for (let k = 0; k < across; k++) { const a = i * row + k, b = a + 1, c = a + row, d = c + 1; idx.push(a, c, b, b, c, d); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return finalize(g, cls);
}

/** Runde Kappe (Scheibe) für das Ende eines Straßenbandes: schließt fehlende Ecken an Kreuzungen und Wegenden. */
function disc(x, z, r, y, cls, seg = 10) {
  const pos = [x, y, z], idx = [];
  for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; pos.push(x + Math.cos(a) * r, y, z + Math.sin(a) * r); }
  for (let i = 0; i < seg; i++) idx.push(0, 1 + ((i + 1) % seg), 1 + i); // Normale nach oben
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill(0).flatMap(() => [0, 1, 0]), 3));
  g.setIndex(idx);
  return finalize(g, cls);
}

function lambertMesh(geoms, { cast = false, receive = true, front = false } = {}) {
  const list = geoms.filter(Boolean);
  if (!list.length) return null;
  const merged = mergeGeometries(list, false);
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  if (front) { material.polygonOffset = true; material.polygonOffsetFactor = -2; material.polygonOffsetUnits = -2; } // knapp über dem Gelände: Tiefenfehler abfangen
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

// Farbe einer Klasse im Theme
function paletteColor(pal, cls, v, zoning) {
  if (cls <= 4) return pal[LAND[cls][0]];
  if (cls === C.dark) return pal.tunnel;
  if (cls === C.golf) return pal.golf;
  if (cls === C.fairway) return pal.fairway;
  if (cls === C.tee) return pal.tee;
  if (cls === C.ggreen) return pal.ggreen;
  if (cls >= C.resi && cls <= C.indus) { const k = cls === C.resi ? 'resi' : cls === C.comm ? 'comm' : 'indus'; return zoning ? pal[k] : pal.urban; } // Nutzung nur auf Wunsch einfärben
  if (cls === C.landfill) return zoning ? pal.landfill : pal.ground; // wie die anderen Nutzungsfarben nur auf Wunsch
  if (cls === C.allot) return zoning ? pal.allot : pal.field;
  if (cls === C.cemetery) return pal.cemetery;
  if (cls === C.playground) return pal.playground;
  if (cls === C.parking) return pal.parking;
  if (cls === C.court) return pal.court;
  if (cls === C.mark) return pal.mark;
  if (cls === C.device) return pal.devices[v % pal.devices.length];
  if (cls === C.water) return pal.water;
  if (cls === C.stream) return pal.stream;
  if (cls >= C.road && cls < C.rail) return pal.roads[cls - C.road];
  if (cls === C.rail) return pal.rail;
  if (cls >= C.wall && cls < C.roof) { const w = pal.walls[cls - C.wall]; return w[v % w.length]; }
  if (cls >= C.roof && cls < C.trunk) {
    const g = cls - C.roof;
    return g === 0 || g === 2 ? pal.roofs[(v + (g === 2 ? 3 : 0)) % pal.roofs.length] : pal.roofsGray[v % pal.roofsGray.length];
  }
  if (cls === C.trunk) return pal.treeTrunk;
  return pal.treeCrown;
}


/** opts.roads: Straßen-Darstellung, siehe drape.js (auto | major | all | baked). */
export function buildWorld(data, theme, opts = {}) {
  const group = new THREE.Group();
  const b = data.bounds;
  const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;

  // Gelände (optional): ohne terrainGrid bleibt alles eben wie bisher
  const roadMode = resolveRoadMode(opts.roads, data.roads);
  // Bachbett: Mulde im Gelände, nur wenn Bäche als Band gezeichnet werden; an Straßen und Brücken nicht
  let bedAt = null; // Sohlenhöhe der Bäche (aus carveChannels)
  const crossPts = (data.crossings || []).filter((c) => c.k !== 'ford'); // aus OSM: Brücke/Rohr/ungeklärt = Bach unten durch; Furt = Wasser über der Straße (noch nicht dargestellt)
  // Straßen-Höhenprofile (Etappe 55, profile.js): Fahrbahnhöhe aus scene.json statt aus dem Geländenetz; Randauslauf wie das Raster
  const fade = makeFade(b), pStep = data.profileStep || PROFILE_STEP;
  const profOf = (r) => { if (!Array.isArray(r.h)) return null; const f = profileAt(r.h, polyLength(r.p), pStep); return (s, x, z) => Math.max(f(s), 0) * fade(x, z); };
  const profiledRoads = data.terrainGrid ? (data.roads || []).filter((r) => r.h && isDraped(r, roadMode)) : [];
  const wantChannels = roadMode !== 'baked' && data.waterways?.length, wantRoads = profiledRoads.length || (data.tunnels || []).some((t) => t.h);
  let tplan = null; // Tunnel: Unterführung, flache Straße oder Bergtunnel (portals.js) – mit dem Gelände vor dem Absenken bestimmt
  const carve = wantChannels || wantRoads ? (h, tg) => {
    tplan = tunnelPlan(data.tunnels || [], data.portals || [], makeHeightAt(tg, h.slice()));
    if (wantChannels) bedAt = carveChannels(h, tg, data.waterways, [...(data.roads || []), ...(data.bridges || [])], { cross: data.crossings ? crossPts : null, mouths: data.culvertMouths || [] }).bedAt;
    // danach: Gelände unter Straßen und Unterführungen höchstens auf Fahrbahnhöhe (nur absenken, nie anheben)
    carveRoads(h, tg, [...profiledRoads, ...tplan.under].map((r) => ({ p: r.p, w: r.w, at: profOf(r) })));
  } : null;
  const terrain = createTerrain(data.terrainGrid, b, { carve });
  const heightAt = terrain ? terrain.heightAt : () => 0;
  let relief = 0;
  // Objekte, deren Höhe vom Gelände abhängt: Geometrie mit Attribut `off` (Meter Geländehöhe je Vertex).
  const elevated = [];
  function trackElevated(mesh) {
    const g = mesh.geometry, p = g.attributes.position, y0 = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) y0[i] = p.getY(i);
    mesh.userData.y0 = y0; mesh.frustumCulled = false; elevated.push(mesh);
  }
  function applyElevation(mesh) {
    const g = mesh.geometry, p = g.attributes.position, off = g.attributes.off, y0 = mesh.userData.y0;
    for (let i = 0; i < p.count; i++) p.setY(i, y0[i] + off.getX(i) * relief);
    p.needsUpdate = true; g.computeBoundingSphere();
  }
  const withOff = (g, fn) => { // fn(x, z) -> Höhe
    const p = g.attributes.position, a = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) a[i] = fn(p.getX(i), p.getZ(i), i);
    g.setAttribute('off', new THREE.BufferAttribute(a, 1));
    return g;
  };

  // Boden (weit über den Rand hinaus, der Nebel blendet ihn aus)
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(14000, 14000).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: 0xffffff })
  );
  ground.position.set(cx, terrain ? (carve ? -3 : -0.3) : -0.05, cz); // mit Bachbetten/Einschnitten liegt der Boden tiefer, sonst deckt er die Mulde zu
  ground.receiveShadow = true;
  group.add(ground);

  // Flächen
  const landGeoms = [];
  for (const [kind, ci] of LAND) for (const p of data.land[kind] || []) landGeoms.push(flatPoly(p, Y[kind], ci));
  const land = lambertMesh(landGeoms);

  // Gewässer
  const drapeStreams = !!terrain && roadMode !== 'baked'; // schmale Bäche (1,5–2,5 m) sind in der Geländetextur (~1,8 m/Pixel) nur wellige Schlieren
  const waterGeoms = [];
  for (const p of data.land.water || []) waterGeoms.push(flatPoly(p, Y.water, C.water));
  for (const w of data.waterways || []) if (!drapeStreams) waterGeoms.push(ribbon(w.p, w.w, Y.stream, C.stream));
  const water = lambertMesh(waterGeoms);

  // Straßen & Gleise
  const roadGeoms = [];
  const roadKeys = ['major', 'minor', 'service', 'path'];
  const drapedRoads = terrain ? (data.roads || []).filter((r) => isDraped(r, roadMode)) : [];
  for (const r of data.roads || []) if (!drapedRoads.includes(r)) roadGeoms.push(ribbon(r.p, r.w, Y[roadKeys[r.k]], C.road + r.k));
  for (const r of data.rails || []) roadGeoms.push(ribbon(r.p, 2.4, Y.rail, C.rail));
  // Schutzwege auf nicht gedrapten Straßen: flach mitbacken (gedrapte bekommen sie weiter unten auf ihrem Profil)
  const flatZebra = { pos: [], ref: [] };
  for (const zb of data.zebras || []) if (!drapedRoads.includes(data.roads[zb.r])) zebraStripes(flatZebra, zb, 0, Y.rail + 0.02);
  if (flatZebra.pos.length) roadGeoms.push(finalize(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(flatZebra.pos, 3)), C.mark));
  let roads = lambertMesh(roadGeoms);
  let flatLayers = { land, water, roads };
  if (terrain) flatLayers = terrain.setFlatLayers({ land, water, roads }); // gebacken statt gezeichnet


  // Gebäude
  const bGeoms = [];
  const bcx = [], bcz = [];
  data.buildings.forEach((bd, idx) => {
    const minH = bd.m || 0;
    const depth = Math.max(bd.h - minH, 1);
    let g;
    if (bd.r && bd.ra !== undefined && bd.rr > 0) { // Sattel-/Walm-/Pultdach aus Laserscan
      try {
        const ring = []; for (let i = 0; i < bd.p.length; i += 2) ring.push([bd.p[i], bd.p[i + 1]]);
        const { roof, wall } = buildRoofGeometry(ring, minH, bd.h, bd.r, bd.ra, bd.rr);
        const grp = bd.g ?? 0, v = bd.v ?? 0;
        const mk = (arr, cls) => finalize(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)), cls, v, idx);
        if (roof.length && wall.length) {
          bGeoms.push(mk(wall, C.wall + grp), mk(roof, C.roof + grp));
          let sx = 0, sz = 0; const n = bd.p.length / 2;
          for (let i = 0; i < bd.p.length; i += 2) { sx += bd.p[i]; sz += bd.p[i + 1]; }
          bcx.push(sx / n); bcz.push(sz / n);
          return;
        }
      } catch { /* weiter mit Flachdach */ }
    }
    try { g = new THREE.ExtrudeGeometry(shapeFrom(bd.p), { depth, bevelEnabled: false, curveSegments: 1 }); }
    catch { bGeoms.push(null); bcx.push(0); bcz.push(0); return; }
    g.rotateX(-Math.PI / 2);
    g.translate(0, minH, 0);
    const grp = bd.g ?? 0, v = bd.v ?? 0;
    g = finalize(g, C.wall + grp, v, idx);
    const nr = g.attributes.normal, cl = g.attributes.cls;
    for (let i = 0; i < nr.count; i++) if (nr.getY(i) > 0.5) cl.setX(i, C.roof + grp);
    bGeoms.push(g);
    let sx = 0, sz = 0;
    const n = bd.p.length / 2;
    for (let i = 0; i < bd.p.length; i += 2) { sx += bd.p[i]; sz += bd.p[i + 1]; }
    bcx.push(sx / n); bcz.push(sz / n);
  });
  // Gebäude stehen auf dem tiefsten Punkt ihres Grundrisses (kein Schweben am Hang)
  const bOff = data.buildings.map((bd) => {
    if (!terrain) return 0;
    let m = Infinity;
    for (let i = 0; i < bd.p.length; i += 2) m = Math.min(m, heightAt(bd.p[i], bd.p[i + 1]));
    return m === Infinity ? 0 : m;
  });
  if (terrain) for (const g of bGeoms) if (g) {
    const n = g.attributes.position.count;
    g.setAttribute('off', new THREE.BufferAttribute(new Float32Array(n).fill(bOff[g.attributes.bid.getX(0)]), 1));
  }
  const buildingMesh = lambertMesh(bGeoms, { cast: true, receive: true });
  if (terrain && buildingMesh) trackElevated(buildingMesh);

  // Brücken und Tunnelportale (immer 3D, auch mit Gelände)
  const structList = [];
  for (const br of data.bridges || []) {
    const bp = terrain && profOf(br), bl = polyLength(br.p), bn = br.p.length;
    const ends = bp ? [bp(0, br.p[0], br.p[1]), bp(bl, br.p[bn - 2], br.p[bn - 1])] : null; // Enden = Profil der Zufahrten (gleiche Knotenhöhe)
    for (const [acc, cls] of bridgeDeck(br, terrain ? terrain.meshHeightAt : heightAt, ends)) { // Netzhöhe wie die Straßenbänder: Deck und Zufahrt schließen bündig an
      if (!acc.pos.length) continue;
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(acc.pos, 3));
      const f = finalize(g, cls);
      if (terrain) withOff(f, (x, z, i) => acc.ref[i]);
      structList.push(f);
    }
  }
  const meshAt = terrain ? terrain.meshHeightAt : heightAt; // Straßenbänder folgen dem gezeichneten Netz, nicht der glatten Höhenfläche
  const bridgeEnds = (data.bridges || []).flatMap((br) => [[br.p[0], br.p[1]], [br.p[br.p.length - 2], br.p[br.p.length - 1]]]);
  const drapedList = []; // Straßenbänder auf dem Gelände (Höhe je Vertex aus dem Geländemodell); größere Klassen liegen höher (keine Überlagerung an Kreuzungen)
  // Straße auf ihrem Höhenprofil: ebene Fahrbahn, Schürzen bis zum Gelände, runde Kappen auf Knotenhöhe
  const accGeom = (acc, cls) => { const g = finalize(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(acc.pos, 3)), cls); return withOff(g, (x, z, i) => acc.ref[i]); };
  function profiledRoad(r, at, y, cls, atBridgeEnd = () => false) {
    const { top, skirt } = profileRibbon(r.p, r.w, at, meshAt, { y });
    if (top.pos.length) drapedList.push(accGeom(top, cls));
    if (skirt.pos.length) drapedList.push(accGeom(skirt, C.urban));
    if (r.w < 2.5) return;
    const L = polyLength(r.p);
    for (const [e, s] of [[0, 0], [r.p.length - 2, L]]) {
      const x = r.p[e], z = r.p[e + 1], hE = at(s, x, z);
      const c = disc(x, z, r.w / 2, y - (atBridgeEnd(x, z) ? 0.03 : 0), cls);
      withOff(c, () => hE); drapedList.push(c);
    }
  }
  const nearBridge = (x, z) => bridgeEnds.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.5);
  // Markierungen (Etappe 56) auf gedrapten Straßen mit Profil: Schutzwege und Leitlinien, knapp über der höchsten Fahrbahn
  const MARK_Y = 0.8, marks = { pos: [], ref: [] }, zebrasOf = new Map();
  for (const zb of data.zebras || []) { const r = data.roads[zb.r]; if (drapedRoads.includes(r)) (zebrasOf.get(r) || zebrasOf.set(r, []).get(r)).push(zb); }
  drapedRoads.forEach((r, n) => { // je Straße ein winziger Höhenversatz: überlappende Straßen derselben Klasse flackern sonst (Z-Kampf)
    const at = profOf(r);
    if (at) {
      profiledRoad(r, at, 0.7 - 0.05 * r.k + 0.004 * (n % 11), C.road + r.k, nearBridge);
      const zs = zebrasOf.get(r) || [];
      for (const zb of zs) zebraStripes(marks, zb, at(zb.s, zb.x, zb.z), MARK_Y);
      if (hasCenterLine(r)) centerDashes(marks, r.p, at, MARK_Y, zs.map((zb) => zb.s));
      return;
    }
    const g = ribbon(densify(r.p, 3), r.w, 0.7 - 0.05 * r.k + 0.004 * (n % 11), C.road + r.k, acrossFor(r.w));
    if (g) { withOff(g, (x, z) => meshAt(x, z)); drapedList.push(g); }
    for (const e of [0, r.p.length - 2]) { // runde Kappen an den Enden; an Brücken 3 cm tiefer, damit das Deck darüber liegt
      const x = r.p[e], z = r.p[e + 1];
      if (r.w < 2.5) continue;
      const atBridge = bridgeEnds.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.5);
      const c = disc(x, z, r.w / 2, 0.7 - 0.05 * r.k + 0.004 * (n % 11) - (atBridge ? 0.03 : 0), C.road + r.k);
      withOff(c, (px, pz) => meshAt(px, pz)); drapedList.push(c);
    }
  });
  if (!tplan) tplan = tunnelPlan(data.tunnels || [], data.portals || [], heightAt); // ohne Absenken: hier bestimmen
  for (const tu of tplan.under) profiledRoad(tu, profOf(tu), 0.6, C.road + 2, nearBridge); // Unterführung: gerade durch, Gelände ist eingeschnitten
  for (const tu of tplan.road) {
    const g = ribbon(densify(tu.p, 3), tu.w, 0.7, C.road + 2, acrossFor(tu.w));
    if (g) { withOff(g, (x, z) => meshAt(x, z)); drapedList.push(g); }
  }
  for (const pt of tplan.portals) {
    for (const [acc, cls] of portalParts(pt, heightAt)) {
      if (!acc.pos.length) continue;
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(acc.pos, 3));
      const f = finalize(g, cls);
      if (terrain) withOff(f, (x, z, i) => acc.ref[i]);
      structList.push(f);
    }
  }
  for (const m of data.culvertMouths || []) { // Rohr-Mündungen (nur mit Gelände: Wandfuß hängt an der Bachsohle)
    if (!terrain) break;
    for (const [acc, cls] of culvertMouth(m, heightAt, bedAt)) {
      if (!acc.pos.length) continue;
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(acc.pos, 3));
      const f = finalize(g, cls);
      withOff(f, (x, z, i) => acc.ref[i]);
      structList.push(f);
    }
  }
  const structures = lambertMesh(structList, { cast: true, receive: true });
  if (terrain && structures) trackElevated(structures);
  if (marks.pos.length) drapedList.push(accGeom(marks, C.mark));
  const drapedMesh = lambertMesh(drapedList, { cast: false, receive: true, front: true }); // flache Bänder werfen keinen Schatten (spart Zeit)
  if (terrain && drapedMesh) trackElevated(drapedMesh);
  const streamList = []; // Bäche als scharfes Band auf dem Gelände (unter den Straßenbändern)
  if (drapeStreams) for (const w of data.waterways || []) {
    const g = ribbon(densify(w.p, 3), Math.max(w.w, 2.4), bedAt ? 0.1 : 0.3, C.stream, acrossFor(Math.max(w.w, 2.4)));
    if (g) { withOff(g, (x, z) => (bedAt ? bedAt(x, z) ?? meshAt(x, z) : meshAt(x, z))); streamList.push(g); } // Wasserspiegel = Sohle des Bachbetts: fließt nie bergauf
  }
  const streamMesh = lambertMesh(streamList, { cast: false, receive: true, front: true });
  if (terrain && streamMesh) trackElevated(streamMesh);

  // Bäume (Instanced)
  let trees = null;
  if (data.trees?.length) {
    const trunk = new THREE.CylinderGeometry(0.28, 0.38, 2.2, 6).translate(0, 1.1, 0);
    const crown = new THREE.IcosahedronGeometry(2.2, 0).scale(1, 1.25, 1).translate(0, 4.2, 0);
    const tg = mergeGeometries([finalize(trunk, C.trunk), finalize(crown, C.crown)], false);
    trees = new THREE.InstancedMesh(tg, new THREE.MeshLambertMaterial({ vertexColors: true }), data.trees.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), pos = new THREE.Vector3(), c = new THREE.Color();
    // Stabile Mischung: ein Anfangsstück der Liste ist ein gleichmäßiger Zufalls-Ausschnitt (für die Qualitätsstufen)
    const treeOff = new Float32Array(data.trees.length);
    const order = data.trees.map((_, i) => i).sort((a, b) => ((a * 2654435761) >>> 0) % 100003 - ((b * 2654435761) >>> 0) % 100003);
    order.forEach((src, i) => {
      const [x, z, th] = data.trees[src];
      // mit Laserscan-Höhe th (m): Größe passt zum echten Baum (Modell ist ~7 m hoch), sonst Zufallsgröße
      const jit = 0.9 + ((i * 2654435761) % 1000) / 1000 * 0.2;
      const k = th ? Math.min(Math.max(th / 7, 0.4), 5) * jit : 0.7 + ((i * 2654435761) % 1000) / 1000 * 0.8;
      e.set(0, ((i * 97) % 360) * (Math.PI / 180), 0); q.setFromEuler(e);
      s.set(k, k * (th ? 1 : 0.9 + ((i * 31) % 10) / 40), k); pos.set(x, 0.1, z);
      treeOff[i] = heightAt(x, z);
      m.compose(pos, q, s); trees.setMatrixAt(i, m);
      const l = 0.82 + ((i * 53) % 100) / 100 * 0.22; c.setRGB(l, l, l); trees.setColorAt(i, c);
    });
    trees.castShadow = true; trees.receiveShadow = false;
    trees.frustumCulled = false;
    trees.userData.off = treeOff;
  }

  // Sport & Spiel: Linien, Tore, Spielgeräte
  const sportList = sportGeoms(data).map(({ g, cls, v, at }) => {
    const f = finalize(g, cls, v);
    if (terrain) withOff(f, (x, z) => (at ? heightAt(at[0], at[1]) : heightAt(x, z))); // Geräte starr auf Mittelpunkt, Linien folgen dem Boden
    return f;
  });
  const sport = lambertMesh(sportList, { cast: true, receive: true });
  if (terrain && sport) trackElevated(sport);

  // Zäune, Mauern, Hecken, Bänke, Mistkübel, Poller (Etappe 56): ein Mesh, folgt dem Gelände
  const detailList = [...barrierParts(data.barriers || [], meshAt), ...furnitureParts(data.furniture || [], meshAt)]
    .filter((a) => a.pos.length)
    .map((a) => { const g = finalize(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(a.pos, 3)), a.cls, a.v); if (terrain) withOff(g, (x, z, i) => a.ref[i]); return g; });
  const details = lambertMesh(detailList, { cast: true, receive: true });
  if (terrain && details) trackElevated(details);

  if (terrain) group.add(terrain.mesh); // statt land/water/roads (die werden gebacken)
  for (const o of terrain ? [buildingMesh, trees, sport, structures, drapedMesh, streamMesh, details] : [land, water, roads, buildingMesh, trees, sport, structures, drapedMesh, streamMesh, details]) if (o) group.add(o);

  // ---------- Theme anwenden ----------
  const colorCache = new Map();
  let curTheme = null, zoning = false, snow = 0;
  const [sr, sg, sb] = SNOW_COLOR;
  function setTheme(th) {
    curTheme = th;
    const pal = th.palette;
    colorCache.clear();
    const get = (cls, v) => {
      const key = cls * 1000 + v;
      let c = colorCache.get(key);
      if (!c) { c = new THREE.Color(paletteColor(pal, cls, v, zoning)); colorCache.set(key, c); }
      return c;
    };
    for (const m of [land, water, roads, buildingMesh, trees, sport, structures, drapedMesh, streamMesh, details]) {
      if (!m) continue;
      const a = m.geometry.attributes, cl = a.cls, vr = a.var, co = a.color, nr = a.normal;
      for (let i = 0; i < co.count; i++) {
        const cls = cl.getX(i), c = get(cls, vr.getX(i));
        const f = snow && nr ? snow * snowOfClass(cls) * snowOfSlope(nr.getY(i)) : 0; // Schneedecke: nach oben zeigende Flächen
        co.setXYZ(i, c.r + (sr - c.r) * f, c.g + (sg - c.g) * f, c.b + (sb - c.b) * f);
      }
      co.needsUpdate = true;
    }
    const gc = new THREE.Color(pal.ground).lerp(new THREE.Color(sr, sg, sb), snow * 0.95);
    ground.material.color.copy(gc);
    terrain?.invalidate(gc);
  }
  if (theme) setTheme(theme);
  /** Wohn-/Gewerbe-/Industriegebiet farbig (an) oder einheitlich (aus) */
  function setZoning(on) { if (zoning === !!on) return; zoning = !!on; if (curTheme) setTheme(curTheme); }
  /** Schneedecke 0…1 (0 = keine). Färbt nur um, wie setTheme. */
  function setSnow(k) { k = Math.min(Math.max(+k || 0, 0), 1); if (k === snow) return; snow = k; if (curTheme) setTheme(curTheme); }

  // Anteil der sichtbaren Bäume (0…1)
  function setTreeDensity(f) { if (trees) trees.count = Math.max(0, Math.round(trees.instanceMatrix.count * f)); }

  function makeHighlight(idx) {
    const bd = data.buildings[idx];
    const minH = bd.m || 0;
    const g = new THREE.ExtrudeGeometry(shapeFrom(bd.p), { depth: Math.max(bd.h + (bd.rr || 0) - minH, 1) + 0.15, bevelEnabled: false, curveSegments: 1 });
    g.rotateX(-Math.PI / 2); g.translate(0, minH, 0);
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xff6a2b, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    mesh.renderOrder = 5;
    mesh.position.y = bOff[idx] * relief;
    mesh.userData.idx = idx;
    return mesh;
  }

  /** Überhöhungsfaktor des Geländes (0 = flach). Setzt Gelände, Gebäude, Bäume und Sportobjekte neu; Punkte macht pois.elevate(). */
  function setRelief(k) {
    relief = terrain ? k : 0;
    terrain?.setRelief(relief);
    for (const m of elevated) applyElevation(m);
    if (trees) {
      const off = trees.userData.off, a = trees.instanceMatrix.array;
      for (let i = 0; i < off.length; i++) a[i * 16 + 13] = 0.1 + off[i] * relief;
      trees.instanceMatrix.needsUpdate = true;
    }
  }

  return {
    group, roadMode,
    layers: { buildings: buildingMesh, roads: structures || drapedMesh ? { get visible() { return (structures || drapedMesh).visible; }, set visible(v) { if (structures) structures.visible = v; if (drapedMesh) drapedMesh.visible = v; if (flatLayers.roads) flatLayers.roads.visible = v; } } : flatLayers.roads, land: flatLayers.land, details, water: streamMesh ? { get visible() { return streamMesh.visible; }, set visible(v) { streamMesh.visible = v; if (flatLayers.water) flatLayers.water.visible = v; } } : flatLayers.water, trees, sport },
    terrain, heightAt, setRelief, get relief() { return relief; },
    buildingMesh, bounds: b, center: { x: cx, z: cz }, bcx, bcz, makeHighlight, setTheme, setZoning, setSnow, setTreeDensity, get snow() { return snow; },
  };
}
