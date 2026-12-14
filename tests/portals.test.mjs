import test from 'node:test';
import assert from 'node:assert/strict';
import { tunnelChains, chainIsFlat, tunnelPlan, portalParts } from '../src/core/portals.js';
import { C } from '../src/core/classes.js';

// Hügel: ab x < 0 steigt das Gelände (Portal bei x = 0, Tunnel nach Westen, Austritt nach Osten: dx = 1)
const hill = (x) => (x < 0 ? Math.min(-x * 0.3, 12) : 0);
const flat = () => 5;

test('Ketten: Stücke mit gemeinsamem Endpunkt gehören zusammen', () => {
  const t = [{ p: [0, 0, 10, 0] }, { p: [10, 0.5, 20, 0] }, { p: [100, 100, 110, 100] }];
  assert.deepEqual(tunnelChains(t).map((c) => c.length).sort(), [1, 2]);
});

test('flach oder Berg', () => {
  const t = [{ w: 8, p: [-60, 0, 0, 0] }];
  assert.equal(chainIsFlat(t, [0], flat), true);
  assert.equal(chainIsFlat(t, [0], (x) => hill(x)), false);
});

test('Plan: flache Kette wird Straße ohne Portale, Berg behält Portale', () => {
  const t = [{ w: 8, p: [-60, 0, 0, 0] }], pts = [{ x: 0, z: 0, dx: 1, dz: 0, w: 8 }];
  const a = tunnelPlan(t, pts, flat), b = tunnelPlan(t, pts, hill);
  assert.equal(a.road.length, 1); assert.equal(a.portals.length, 0);
  assert.equal(b.road.length, 0); assert.equal(b.portals.length, 1);
});

for (const relief of [1, 2]) {
  test(`Portal bei Überhöhung ${relief}: Wand zeigt nach außen, Hügel nach oben, nichts ragt über das Gelände dahinter hinaus`, () => {
    const parts = portalParts({ x: 0, z: 0, dx: 1, dz: 0, w: 8 }, hill);
    assert.equal(parts.length, 3);
    const Y = (acc, i) => acc.pos[i * 3 + 1] + acc.ref[i] * relief;
    const [wall, , mound] = parts.map((p) => p[0]);
    const normal = (acc, k) => {
      const v = [0, 1, 2].map((j) => [acc.pos[(k * 3 + j) * 3], Y(acc, k * 3 + j), acc.pos[(k * 3 + j) * 3 + 2]]);
      const u = v[1].map((c, i) => c - v[0][i]), w = v[2].map((c, i) => c - v[0][i]);
      return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    };
    for (let k = 0; k < wall.pos.length / 9; k++) { const n = normal(wall, k); assert.ok(n[0] >= -1e-6, 'Wand: Normale nach +x (außen)'); }
    let up = 0, n = 0;
    for (let k = 0; k < mound.pos.length / 9; k++) { const nn = normal(mound, k); if (Math.hypot(...nn) > 1e-6) { n++; if (nn[1] > 0) up++; } }
    assert.equal(up, n, 'Hügel: alle Dreiecke zeigen nach oben');
    // Hügelende liegt auf dem Gelände (y ≈ hill * relief + 0.08)
    let ok = 0, tot = 0;
    for (let i = 0; i < mound.ref.length; i++) { const x = mound.pos[i * 3]; if (x < -17) { tot++; if (Math.abs(Y(mound, i) - (hill(x) * relief + 0.08)) < 0.5) ok++; } }
    assert.ok(tot > 0 && ok === tot);
    assert.ok(parts[1][1] === C.dark);
  });
}

test('Plan: kurze Kette mit Höhenprofil = Unterführung (gerade durch), auch unter einem Damm', () => {
  const t = [{ w: 7, p: [-60, 0, 0, 0], h: Array(16).fill(300) }], pts = [{ x: 0, z: 0, dx: 1, dz: 0, w: 7 }, { x: -60, z: 0, dx: -1, dz: 0, w: 7 }];
  const a = tunnelPlan(t, pts, hill);
  assert.equal(a.under.length, 1); assert.equal(a.road.length, 0); assert.equal(a.portals.length, 0);
  const long = [{ w: 7, p: [-600, 0, 0, 0], h: Array(151).fill(300) }];
  assert.equal(tunnelPlan(long, [], hill).under.length, 0); // langer Bergtunnel bleibt Bergtunnel
});
