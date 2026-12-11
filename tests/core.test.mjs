// Unit-Tests ohne Testframework (node --test). Aufruf: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { fitRoof } from '../scripts/lib/roofs.mjs';
import { lonLatToLaea, laeaToLonLat } from '../scripts/lib/laea.mjs';
import { validateScene } from '../scripts/lib/scene-schema.mjs';
import { decodeGrid, makeHeightAt } from '../src/core/terrain.js';

const ring = [[0, 0], [10, 0], [10, 8], [0, 8]];
const grid = (f) => { const p = []; for (let x = 0.5; x < 10; x++) for (let z = 0.5; z < 8; z++) p.push([x, z, f(x, z)]); return p; };

test('Dach: Satteldach wird erkannt, Traufe und Anstieg stimmen', () => {
  const r = fitRoof(ring, grid((x, z) => 5 + 3 * (1 - Math.abs(z - 4) / 4)));
  assert.equal(r.type, 1);
  assert.ok(Math.abs(r.h - 5) < 0.6 && Math.abs(r.rise - 3) < 0.6);
});
test('Dach: Flachdach bleibt flach und nennt keinen Grund "Fehler"', () => {
  const r = fitRoof(ring, grid(() => 6));
  assert.equal(r.type, 0);
});
test('Dach: Boden-Randpunkte (versetzter Grundriss) stören die Erkennung nicht', () => {
  const r = fitRoof(ring, grid((x, z) => (x < 1.5 ? 0.3 : 5 + 3 * (1 - Math.abs(z - 4) / 4))));
  assert.notEqual(r.type, 0);
});
test('LAEA: Hin- und Rücktransformation', () => {
  const [E, N] = lonLatToLaea(16.4, 48.11);
  const [lon, lat] = laeaToLonLat(E, N);
  assert.ok(Math.abs(lon - 16.4) < 1e-7 && Math.abs(lat - 48.11) < 1e-7);
});
test('Gelände: Dekodierung, Randauslauf und bilineare Höhe', () => {
  const nx = 40, nz = 40, step = 8, vals = new Int16Array(nx * nz).fill(1000); // überall 10 m
  const tg = { nx, nz, step, x0: 0, z0: 0, data: Buffer.from(vals.buffer).toString('base64') };
  const bounds = { minX: 0, maxX: (nx - 1) * step, minZ: 0, maxZ: (nz - 1) * step };
  const h = makeHeightAt(tg, decodeGrid(tg, bounds));
  assert.ok(h(0, 0) < 0.01, 'am Rand 0');
  assert.ok(Math.abs(h(156, 156) - 10) < 0.01, 'in der Mitte 10 m');
  assert.ok(h(1e6, 1e6) < 0.01, 'weit außerhalb: Randwert');
});
test('scene.json: gültige und ungültige Formen', () => {
  const ok = { v: 1, bounds: { minX: 0, maxX: 1, minZ: 0, maxZ: 1 }, buildings: [], roads: [], rails: [], waterways: [], trees: [], lamps: [], pois: [], places: [], land: {} };
  assert.deepEqual(validateScene(ok), []);
  assert.ok(validateScene({ ...ok, bounds: {} }).length > 0);
  assert.ok(validateScene({ ...ok, terrainGrid: { nx: 10, nz: 10, step: 8, data: 'AAAA' } }).length > 0);
});
