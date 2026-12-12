import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, findCrossings, segIntersect } from '../scripts/lib/crossings.mjs';

const proj = (la, lo) => [lo * 1000, la * 1000];
const way = (id, tags, pts) => ({ type: 'way', id, tags, geometry: pts.map(([lat, lon]) => ({ lat, lon })) });
const road = (tags = {}) => way(1, { highway: 'residential', ...tags }, [[0, -1], [0, 1]]);
const stream = (tags = {}) => way(2, { waterway: 'stream', ...tags }, [[-1, 0], [1, 0]]);

test('Strecken schneiden sich / nicht', () => {
  assert.deepEqual(segIntersect([0, 0], [2, 0], [1, -1], [1, 1]), [1, 0]);
  assert.equal(segIntersect([0, 0], [1, 0], [2, -1], [2, 1]), null);
});

test('Einordnung nach Tags', () => {
  const w = (t) => ({ tags: { waterway: 'stream', ...t } }), r = (t) => ({ tags: { highway: 'service', ...t } });
  assert.equal(classify(w({}), r({ bridge: 'yes', layer: '1' })), 'bridge');
  assert.equal(classify(w({ tunnel: 'culvert', layer: '-1' }), r({})), 'culvert');
  assert.equal(classify(w({ culvert: 'yes' }), r({})), 'culvert');
  assert.equal(classify(w({ ford: 'yes' }), r({})), 'ford');
  assert.equal(classify(w({ layer: '-1' }), r({})), 'layers');
  assert.equal(classify(w({}), r({}), true), 'unclear-shared');
  assert.equal(classify(w({}), r({}), false), 'unclear');
});

test('findCrossings findet die Kreuzung und ordnet sie ein', () => {
  const c = findCrossings([road({ bridge: 'yes' }), stream()], proj);
  assert.equal(c.length, 1); assert.equal(c[0].kind, 'bridge');
  assert.deepEqual([c[0].x, c[0].z], [0, 0]);
  assert.equal(findCrossings([road(), way(3, { waterway: 'stream' }, [[5, 5], [6, 6]])], proj).length, 0);
});

test('Flächen („area=yes“) und Fremdtypen zählen nicht', () => {
  assert.equal(findCrossings([road({ area: 'yes' }), stream()], proj).length, 0);
  assert.equal(findCrossings([way(4, { waterway: 'dam' }, [[-1, 0], [1, 0]]), road()], proj).length, 0);
});
