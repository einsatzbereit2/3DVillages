import test from 'node:test';
import assert from 'node:assert/strict';
import { acrossFor, ROAD_MODES, AUTO_ALL_KM, roadLengthKm, resolveRoadMode, isDraped, densify } from '../src/core/drape.js';

const road = (k, w, km = 0) => ({ k, w, p: [0, 0, km * 1000, 0] });

test('Länge in km', () => assert.equal(roadLengthKm([road(0, 8, 3), road(1, 6, 2)]), 5));

test('auto: kleiner Ort → all, großer Ort → major', () => {
  assert.equal(resolveRoadMode('auto', [road(1, 6, AUTO_ALL_KM - 1)]), 'all');
  assert.equal(resolveRoadMode(undefined, [road(1, 6, AUTO_ALL_KM + 1)]), 'major');
  assert.equal(resolveRoadMode('quatsch', [road(1, 6, 1)]), 'all'); // Unbekanntes → auto
  for (const m of ['major', 'all', 'baked']) assert.equal(resolveRoadMode(m, []), m);
  assert.deepEqual(ROAD_MODES, ['auto', 'major', 'all', 'baked']);
});

test('welche Straßen als Geometrie gezeichnet werden', () => {
  const big = { k: 0, w: 12 }, mid = { k: 1, w: 6 }, narrow = { k: 1, w: 4 }, service = { k: 2, w: 3 }, path = { k: 3, w: 1.5 };
  assert.deepEqual([big, mid, narrow, service, path].map((r) => isDraped(r, 'major')), [true, true, false, false, false]);
  assert.deepEqual([big, mid, narrow, service, path].map((r) => isDraped(r, 'all')), [true, true, true, true, false]);
  assert.ok([big, mid, narrow, service, path].every((r) => !isDraped(r, 'baked')));
  assert.equal(isDraped(big), true); // Standard = major
});

test('densify teilt in Stücke ≤ step', () => {
  const p = densify([0, 0, 23, 0], 5);
  assert.equal(p.length / 2, 6);
  for (let i = 0; i + 3 < p.length; i += 2) assert.ok(Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]) <= 5 + 1e-9);
});

test('Teilung quer: ≤ 3 m, mindestens 1, höchstens 6', () => {
  assert.deepEqual([1.5, 3, 5, 8, 11.4, 40].map(acrossFor), [1, 1, 2, 3, 4, 6]);
});
