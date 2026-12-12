import test from 'node:test';
import assert from 'node:assert/strict';
import { roadWidth, lineLength, tunnelPortals } from '../scripts/lib/roads.mjs';

test('roadWidth: width-Tag, lanes, Richtungsfahrbahn, Standard', () => {
  assert.equal(roadWidth({ highway: 'primary', width: '7.5' }, 9), 7.5);
  assert.ok(Math.abs(roadWidth({ highway: 'trunk', lanes: '2' }, 10) - 8) < 1e-9);
  assert.equal(roadWidth({ highway: 'motorway', oneway: 'yes' }, 12), 9);
  assert.equal(roadWidth({ highway: 'motorway_link', oneway: 'yes' }, 7), 5.5);
  assert.equal(roadWidth({ highway: 'residential' }, 6), 6);
  assert.equal(roadWidth({ highway: 'path', width: '99' }, 1.5), 1.5); // unplausibel -> Standard
});

test('lineLength', () => { assert.equal(lineLength([0, 0, 3, 4, 3, 10]), 11); });

test('tunnelPortals: verkettete Teilstücke haben nur an den Enden Portale', () => {
  const t = [
    { w: 8, p: [0, 0, 50, 0] }, { w: 8, p: [50, 0, 100, 0] }, { w: 10, p: [100, 0, 160, 0] },
    { w: 8, p: [160, 10, 0, 10] }, // Gegenrichtung (eigener Tunnel)
  ];
  const p = tunnelPortals(t);
  assert.equal(p.length, 4);
  const at = (x, z) => p.find((q) => Math.abs(q.x - x) < 0.01 && Math.abs(q.z - z) < 0.01);
  assert.ok(at(0, 0) && at(160, 0) && at(160, 10) && at(0, 10));
  assert.equal(at(0, 0).dx, -1); // zeigt aus dem Tunnel heraus
  assert.equal(at(160, 0).dx, 1);
  assert.equal(at(160, 0).w, 10);
  assert.ok(!at(50, 0) && !at(100, 0));
});
