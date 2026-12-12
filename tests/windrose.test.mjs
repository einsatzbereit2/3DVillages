import test from 'node:test';
import assert from 'node:assert/strict';
import { DIRS, bearingVector, edgeDistance, viewPose, poseAt } from '../src/core/windrose.js';

const b = { minX: -1000, maxX: 1000, minZ: -1500, maxZ: 1500 };
const near = (a, c, eps = 1e-6) => assert.ok(Math.abs(a - c) < eps, `${a} ≈ ${c}`);

test('16 Richtungen, Winkel in 22,5°-Schritten', () => {
  assert.equal(DIRS.length, 16);
  DIRS.forEach((d, i) => near(d.deg, i * 22.5));
  assert.deepEqual(DIRS.filter((d) => d.rank === 'main').map((d) => d.id), ['N', 'E', 'S', 'W']);
  assert.equal(DIRS.filter((d) => d.rank === 'inter').length, 4);
});

test('Peilung: Norden = -z, Osten = +x', () => {
  const n = bearingVector(0), e = bearingVector(90);
  near(n.x, 0); near(n.z, -1); near(e.x, 1); near(e.z, 0);
});

test('Abstand zum Rand: Norden 1500, Osten 1000, Nordost über die nähere Kante', () => {
  near(edgeDistance(0, 0, 0, b), 1500); near(edgeDistance(0, 0, 90, b), 1000); near(edgeDistance(0, 0, 180, b), 1500);
  near(edgeDistance(0, 0, 45, b), 1000 / Math.SQRT1_2); // x-Kante zuerst
});

test('Ansicht aus Norden: Kamera nördlich des Orts, Blick nach Süden, über dem Gelände', () => {
  const p = viewPose({ bounds: b, deg: 0, groundY: () => 170 });
  near(p.camera.x, 0); near(p.camera.z, -1350); near(p.target.z, 0);
  assert.ok(p.camera.y > 170 + 100);
});

test('Kamera liegt nie im Gelände (Berg am Rand)', () => {
  const p = viewPose({ bounds: b, deg: 90, groundY: (x) => (x > 500 ? 400 : 170) });
  assert.ok(p.camera.y >= 500);
});

test('Kamerafahrt: Start und Ende exakt, Drehung kürzester Weg', () => {
  const from = { target: { x: 0, y: 0, z: 0 }, camera: { x: 0, y: 100, z: 500 } }; // Kamera im Süden
  const to = viewPose({ bounds: b, deg: 270, groundY: () => 0 }); // Kamera im Westen
  const s = poseAt(from, to, 0), e = poseAt(from, to, 1);
  near(s.camera.z, 500); near(e.camera.x, to.camera.x); near(e.camera.z, to.camera.z, 1e-3);
  const mid = poseAt(from, to, 0.5); // Süd → West: über Südwest (x < 0, z > 0)
  assert.ok(mid.camera.x < 0 && mid.camera.z > 0);
});
