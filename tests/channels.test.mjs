import test from 'node:test';
import assert from 'node:assert/strict';
import { carveChannels } from '../src/core/channels.js';

const tg = { nx: 21, nz: 21, step: 8, x0: 0, z0: 0 }; // 160 × 160 m
const flat = () => new Float32Array(21 * 21).fill(100);
const at = (h, x, z) => h[(z / 8) * 21 + x / 8];

test('Bach senkt das Gelände in der Mulde ab, weit weg bleibt es unverändert', () => {
  const h = flat();
  const n = carveChannels(h, tg, [{ p: [0, 80, 160, 80], w: 2 }], []);
  assert.ok(n > 0);
  assert.ok(at(h, 80, 80) < 99.5, 'auf der Linie abgesenkt');
  assert.ok(at(h, 80, 88) < 100 && at(h, 80, 88) >= at(h, 80, 80), 'zum Rand hin weniger');
  assert.equal(at(h, 80, 120), 100); assert.equal(at(h, 80, 8), 100);
});

test('Tiefe überschreitet depth (Standard 1,2 m) nicht; auch Gelände bei 0 wird abgesenkt', () => {
  const h = flat(); carveChannels(h, tg, [{ p: [0, 80, 160, 80], w: 2 }], [], { depth: 0.8 });
  assert.ok(Math.min(...h) >= 100 - 0.8 - 1e-4);
  const low = new Float32Array(21 * 21); carveChannels(low, tg, [{ p: [0, 80, 160, 80], w: 2 }], []);
  assert.ok(Math.min(...low) < -0.3 && Math.min(...low) >= -1.2 - 1e-4);
});

test('an Straßen wird nicht abgesenkt (Kreuzung ohne Delle)', () => {
  const a = flat(), b = flat(), stream = [{ p: [0, 80, 160, 80], w: 2 }];
  carveChannels(a, tg, stream, []);
  carveChannels(b, tg, stream, [{ p: [80, 0, 80, 160] }]); // Straße quer über den Bach
  assert.ok(at(a, 80, 80) < 99.5);
  assert.equal(at(b, 80, 80), 100, 'direkt an der Straße unverändert');
  assert.ok(at(b, 8, 80) < 99.5, 'weiter weg wieder abgesenkt');
});
