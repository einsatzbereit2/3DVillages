import test from 'node:test';
import assert from 'node:assert/strict';
import { culvertMouth } from '../src/core/culverts.js';

const m = { x: 10, z: 20, dx: 1, dz: 0, w: 2 }; // Öffnung zeigt nach Osten
const parts = culvertMouth(m, () => 5, () => 3.8);

test('Wand und dunkle Öffnung, Dreiecke vollständig', () => {
  assert.equal(parts.length, 2);
  for (const [acc] of parts) { assert.ok(acc.pos.length > 0); assert.equal(acc.pos.length / 3, acc.ref.length); assert.equal(acc.ref.length % 3, 0); }
});

test('Fuß an der Sohle, Oberkante am Gelände', () => {
  const refs = new Set(parts[0][0].ref);
  assert.deepEqual([...refs].sort(), [3.8, 5]);
  assert.deepEqual([...new Set(parts[1][0].ref)], [3.8]); // Öffnung ganz an der Sohle
});

test('Normalen der Stirnwand zeigen aus dem Rohr heraus', () => {
  const [wall] = parts[0];
  let ok = 0, n = 0;
  for (let i = 0; i < wall.pos.length; i += 9) {
    const a = wall.pos.slice(i, i + 3), b = wall.pos.slice(i + 3, i + 6), c = wall.pos.slice(i + 6, i + 9);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz;
    if (Math.abs(nx) > 1e-9) { n++; if (nx > 0) ok++; } else if (Math.abs(ny) > 1e-9) { /* Deckplatte */ assert.ok(ny > 0); }
  }
  assert.ok(n > 0); assert.equal(ok, n);
});

test('ohne Sohle: Wand und Öffnung am Gelände', () => {
  const p = culvertMouth(m, () => 5, null);
  assert.deepEqual([...new Set(p[1][0].ref)], [5]);
});
