import test from 'node:test';
import assert from 'node:assert/strict';
import { PROFILE_STEP, profileCount, profileS, profileAt, walk, profileRibbon, carveRoads } from '../src/core/profile.js';
import { validateScene } from '../scripts/lib/scene-schema.mjs';

test('Profilstellen: alle 4 m, letzte genau am Ende', () => {
  assert.equal(PROFILE_STEP, 4);
  assert.equal(profileCount(8), 3); assert.equal(profileCount(9), 4); assert.equal(profileCount(0.5), 2);
  assert.deepEqual([0, 1, 2, 3].map((i) => profileS(i, 4, 9)), [0, 4, 8, 9]);
  const f = profileAt([0, 400, 800, 900], 9);
  assert.equal(f(2), 2); assert.equal(f(8.5), 8.5); assert.equal(f(20), 9);
});

test('walk: Abstand ≤ step, Weg s stimmt', () => {
  const q = walk([0, 0, 10, 0, 10, 7], 3);
  assert.equal(q[q.length - 1].s, 17);
  for (let i = 1; i < q.length; i++) assert.ok(q[i].s - q[i - 1].s <= 3 + 1e-9);
});

test('Fahrbahn: quer eben, Normale oben; Schürze nur wo das Gelände tiefer liegt', () => {
  const at = () => 5, low = (x) => (x > 20 ? 2 : 5); // ab x = 20 liegt das Gelände 3 m tiefer (Damm)
  const { top, skirt } = profileRibbon([0, 0, 40, 0], 6, at, low, { y: 0.6 });
  assert.ok(top.ref.every((r) => r === 5));
  for (let i = 0; i < top.pos.length; i += 9) { // Dreiecke: Normale bei Überhöhung 1 nach oben
    const v = [0, 1, 2].map((k) => [top.pos[i + k * 3], top.pos[i + k * 3 + 1] + top.ref[i / 3 + k], top.pos[i + k * 3 + 2]]);
    const u = v[1].map((c, k) => c - v[0][k]), w = v[2].map((c, k) => c - v[0][k]);
    assert.ok(u[2] * w[0] - u[0] * w[2] > 0);
  }
  assert.ok(skirt.pos.length > 0);
  for (let i = 0; i < skirt.pos.length; i += 3) assert.ok(skirt.pos[i] >= 17); // nur im Dammbereich (mit einem Stück Übergang)
  assert.ok(Math.min(...skirt.ref) <= 2); // Fuß am Gelände
  assert.equal(profileRibbon([0, 0, 40, 0], 6, at, () => 5).skirt.pos.length, 0); // Gelände auf Fahrbahnhöhe: keine Schürze
});

test('Absenken: Gelände über der Fahrbahn wird abgetragen, nie angehoben, Böschung außen', () => {
  const tg = { nx: 11, nz: 11, step: 8, x0: -40, z0: -40 }, h = new Float32Array(121).fill(10);
  h[0] = 1; // tiefer Punkt bleibt tief
  const n = carveRoads(h, tg, [{ p: [-40, 0, 40, 0], w: 6, at: () => 2 }]);
  assert.ok(n > 0);
  const H = (i, j) => h[j * 11 + i];
  assert.ok(Math.abs(H(5, 5) - 2.1) < 1e-6); // Straßenmitte: Fahrbahn + 0,1 m
  assert.ok(Math.abs(H(5, 6) - 2.1) < 1e-6); // eine Rasterweite daneben: noch Plateau
  assert.ok(Math.abs(H(5, 7) - 7.1) < 1e-6); // Böschung 1:1 ab 11 m von der Mitte
  assert.equal(H(5, 10), 10); // weit weg unverändert
  assert.equal(h[0], 1);
});

test('Schema: Höhenprofil muss zur Länge passen', () => {
  const base = { v: 1, bounds: { minX: 0, maxX: 10, minZ: 0, maxZ: 10 }, buildings: [], rails: [], waterways: [], trees: [], lamps: [], pois: [], places: [], land: {} };
  assert.deepEqual(validateScene({ ...base, profileStep: 4, roads: [{ k: 1, w: 6, p: [0, 0, 9, 0], h: [0, 1, 2, 3] }] }), []);
  assert.ok(validateScene({ ...base, profileStep: 4, roads: [{ k: 1, w: 6, p: [0, 0, 9, 0], h: [0, 1] }] }).length);
  assert.ok(validateScene({ ...base, roads: [{ k: 1, w: 6, p: [0, 0, 9, 0], h: [0, 1, 2, 3] }] }).length); // profileStep fehlt
});
