import test from 'node:test';
import assert from 'node:assert/strict';
import { extractDetails, isZebra, barrierHeight, nearestRoadAngle } from '../scripts/lib/details.mjs';
import { barrierParts, furnitureParts, zebraStripes, centerDashes, hasCenterLine, wallBox } from '../src/core/details.js';
import { snowOfClass, snowOfSlope, withSnow } from '../src/core/snow.js';
import { postcardName } from '../src/core/postcard.js';
import { C } from '../src/core/classes.js';
import { validateScene } from '../scripts/lib/scene-schema.mjs';

const proj = (la, lo) => [lo, la]; // Test: lon = x, lat = z
const n = (id, x, z, tags) => ({ type: 'node', id, lat: z, lon: x, tags });
const w = (id, pts, tags) => ({ type: 'way', id, tags, geometry: pts.map(([x, z]) => ({ lat: z, lon: x })) });

test('Schutzweg: markierte Übergänge ja, unmarkierte nein', () => {
  assert.ok(isZebra({ highway: 'crossing', crossing: 'uncontrolled', crossing_ref: 'zebra' }));
  assert.ok(isZebra({ highway: 'crossing', crossing: 'marked' }));
  assert.ok(isZebra({ highway: 'crossing', crossing: 'traffic_signals' }));
  assert.ok(!isZebra({ highway: 'crossing', crossing: 'unmarked' }));
  assert.ok(!isZebra({ highway: 'crossing', crossing: 'marked', 'crossing:markings': 'no' }));
  assert.ok(!isZebra({ highway: 'traffic_signals' }));
});

test('Höhe aus dem Tag, begrenzt; sonst Standard', () => {
  assert.equal(barrierHeight({ height: '2,1' }, 1.3), 2.1);
  assert.equal(barrierHeight({ height: '25' }, 1.3), 4);
  assert.equal(barrierHeight({}, 1.3), 1.3);
});

test('Extraktion: Zäune, Bänke an der Straße ausgerichtet, Pollerreihe, Schutzweg auf dem Straßenpunkt', () => {
  const roads = [{ k: 1, w: 7, p: [0, 0, 50, 0, 100, 0] }, { k: 3, w: 2, p: [0, 10, 0, 40] }];
  const els = [
    w(1, [[0, 5], [20, 5]], { barrier: 'fence' }),
    w(2, [[0, 0], [1, 0]], { barrier: 'fence' }), // zu kurz
    w(3, [[0, 8], [3, 8]], { barrier: 'bollard' }),
    w(4, [[0, 9], [10, 9]], { barrier: 'gate' }), // unbekannt
    n(5, 30, 6, { amenity: 'bench' }),
    n(6, 30, 6, { amenity: 'bench', direction: '45' }),
    n(7, 50, 0, { highway: 'crossing', crossing: 'marked' }),
    n(8, 0, 20, { highway: 'crossing', crossing: 'marked' }), // auf einem Fußweg: kein Schutzweg auf der Fahrbahn
    n(9, 70, 3, { highway: 'crossing', crossing: 'marked' }), // nicht auf einem Straßenpunkt
  ];
  const d = extractDetails(els, proj, roads);
  assert.deepEqual(d.barriers, [{ k: 'fence', p: [0, 5, 20, 5], h: 1.3 }]);
  assert.equal(d.furniture.filter((f) => f[0] === 2).length, 3); // 3 m Reihe → Poller bei 0, 1,5, 3 m
  const benches = d.furniture.filter((f) => f[0] === 0);
  assert.equal(benches[0][3], 0); // parallel zur Straße (Osten)
  assert.equal(benches[1][3], 45);
  assert.deepEqual(d.zebras, [{ r: 0, s: 50, x: 50, z: 0, a: 0, w: 7 }]);
  assert.equal(nearestRoadAngle(roads, 500, 500), null);
});

const normals = (acc) => { // Normalen der Dreiecke (bei Überhöhung 1)
  const out = [];
  for (let i = 0; i < acc.pos.length; i += 9) {
    const v = [0, 1, 2].map((k) => [acc.pos[i + k * 3], acc.pos[i + k * 3 + 1] + acc.ref[i / 3 + k], acc.pos[i + k * 3 + 2]]);
    const u = v[1].map((c, k) => c - v[0][k]), q = v[2].map((c, k) => c - v[0][k]);
    out.push([u[1] * q[2] - u[2] * q[1], u[2] * q[0] - u[0] * q[2], u[0] * q[1] - u[1] * q[0]]);
  }
  return out;
};

test('Quader: alle Seiten zeigen nach außen, Höhe folgt dem Gelände', () => {
  const acc = { pos: [], ref: [] };
  wallBox(acc, 0, 0, 10, 0, 0.2, 0, 1.5, 3, 5);
  assert.equal(acc.pos.length / 3, 30); // 5 Flächen × 6 Punkte
  const cx = 5, cz = 0;
  const ns = normals(acc);
  for (let i = 0; i < ns.length; i++) {
    const k = i * 9, mx = (acc.pos[k] + acc.pos[k + 3] + acc.pos[k + 6]) / 3, mz = (acc.pos[k + 2] + acc.pos[k + 5] + acc.pos[k + 8]) / 3;
    const out = ns[i][0] * (mx - cx) + ns[i][2] * (mz - cz) + ns[i][1]; // nach außen oder nach oben
    assert.ok(out > 0, `Fläche ${i} zeigt nach innen`);
  }
  assert.ok(acc.ref.includes(3) && acc.ref.includes(5));
});

test('Zäune/Mauern/Hecken je Art, Bänke aus Holz und Metall', () => {
  const parts = barrierParts([{ k: 'fence', p: [0, 0, 10, 0], h: 1.3 }, { k: 'hedge', p: [0, 5, 10, 5], h: 1.6 }], () => 2);
  assert.equal(parts.find((p) => p.cls === C.trunk).pos.length / 3, 30);
  assert.equal(parts.find((p) => p.cls === C.crown).pos.length / 3, 30);
  const [wood, metal] = furnitureParts([[0, 0, 0, 0], [1, 5, 5, 0], [2, 9, 9, 0]], () => 1);
  assert.equal(wood.pos.length / 3, 60); // Sitz + Lehne
  assert.equal(metal.pos.length / 3, 120); // 2 Füße + Mistkübel + Poller
});

test('Schutzweg: Streifen quer über die Fahrbahn, nach oben, auf Fahrbahnhöhe', () => {
  const acc = { pos: [], ref: [] };
  zebraStripes(acc, { x: 0, z: 0, a: 0, w: 7 }, 4.2, 0.8);
  assert.equal(acc.pos.length / 18, 6); // 7 m Breite → 6 Streifen
  for (const nrm of normals(acc)) assert.ok(nrm[1] > 0);
  assert.ok(acc.ref.every((r) => r === 4.2));
  const zs = []; for (let i = 2; i < acc.pos.length; i += 3) zs.push(acc.pos[i]);
  assert.ok(Math.max(...zs) <= 3.5 && Math.min(...zs) >= -3.5);
});

test('Leitlinie: unterbrochen, nicht an den Enden, nicht über dem Schutzweg', () => {
  const acc = { pos: [], ref: [] };
  centerDashes(acc, [0, 0, 100, 0], (s) => s / 100, 0.8, [50]);
  const xs = []; for (let i = 0; i < acc.pos.length; i += 3) xs.push(acc.pos[i]);
  assert.ok(Math.min(...xs) >= 8 && Math.max(...xs) <= 92);
  assert.ok(!xs.some((x) => x > 47 && x < 53));
  for (const nrm of normals(acc)) assert.ok(nrm[1] > 0);
  assert.ok(hasCenterLine({ k: 1, w: 7 }) && !hasCenterLine({ k: 2, w: 7 }) && !hasCenterLine({ k: 0, w: 5 }));
});

test('Schnee: Wiese weiß, Hauptstraße kaum, Wände und Wasser nicht', () => {
  assert.ok(snowOfClass(C.field) > 0.9 && snowOfClass(C.road) < 0.2 && snowOfClass(C.water) === 0);
  assert.equal(snowOfSlope(0), 0); assert.equal(snowOfSlope(1), 1);
  assert.deepEqual(withSnow([0.2, 0.4, 0.1], C.field, 1, 0), [0.2, 0.4, 0.1]);
  const s = withSnow([0.2, 0.4, 0.1], C.field, 1, 1);
  assert.ok(s.every((c) => c > 0.85));
  assert.deepEqual(withSnow([0.5, 0.5, 0.5], C.wall, 0, 1), [0.5, 0.5, 0.5]); // senkrechte Wand
});

test('Postkarte: Dateiname ohne Umlaute und Sonderzeichen', () => {
  assert.equal(postcardName('Unser Leopoldsdorf', new Date(2026, 11, 22)), 'unser-leopoldsdorf-2026-12-22.jpg');
  assert.equal(postcardName('Straße & Ölmühle', new Date(2027, 0, 5)), 'strasse-olmuhle-2027-01-05.jpg');
});

test('Schema: Details', () => {
  const base = { v: 1, bounds: { minX: 0, maxX: 10, minZ: 0, maxZ: 10 }, buildings: [], rails: [], waterways: [], trees: [], lamps: [], pois: [], places: [], land: {}, roads: [{ k: 1, w: 6, p: [0, 0, 9, 0] }] };
  assert.deepEqual(validateScene({ ...base, barriers: [{ k: 'fence', p: [0, 0, 1, 1], h: 1 }], furniture: [[0, 1, 2, 90]], zebras: [{ r: 0, s: 1, x: 1, z: 0, a: 0, w: 6 }] }), []);
  assert.ok(validateScene({ ...base, barriers: [{ k: 'tor', p: [0, 0, 1, 1], h: 1 }] }).length);
  assert.ok(validateScene({ ...base, furniture: [[7, 1, 2, 0]] }).length);
  assert.ok(validateScene({ ...base, zebras: [{ r: 3, s: 1, x: 1, z: 0, a: 0, w: 6 }] }).length);
});
