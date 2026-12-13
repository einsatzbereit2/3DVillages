import test from 'node:test';
import assert from 'node:assert/strict';
import { checkHeight } from '../scripts/lib/heights-check.mjs';

const base = { laser: 6, est: 7, lv: undefined, area: 120, label: 'house' };

test('plausible Messwerte bleiben', () => {
  assert.equal(checkHeight(base), null);
  assert.equal(checkHeight({ ...base, laser: 2.5, area: 20, label: 'garage' }), null, 'Garage darf niedrig sein');
  assert.equal(checkHeight({ ...base, lv: 2, laser: 6.5 }), null);
});

test('Untergrenze bei großem Haus oder mehreren Stockwerken: Schätzung', () => {
  assert.equal(checkHeight({ ...base, laser: 2.5 })?.why, 'zu niedrig');
  assert.equal(checkHeight({ ...base, laser: 2.5, area: 30, lv: 3 })?.why, 'zu niedrig');
});

test('Stockwerke widersprechen deutlich', () => {
  assert.equal(checkHeight({ ...base, lv: 4, laser: 6 })?.why, 'passt nicht zu den Stockwerken');
  assert.equal(checkHeight({ ...base, lv: 2, laser: 3.5 }), null, 'noch innerhalb der Toleranz');
});

test('kleines Gebäude, das über 7 m gemessen wird (Baum)', () => {
  assert.equal(checkHeight({ ...base, area: 44, laser: 12, est: 4.5, label: 'yes' })?.why, 'Kleingebäude zu hoch (Baum?)');
  assert.equal(checkHeight({ ...base, area: 44, laser: 12, est: 4.5, lv: 3, label: 'yes' }), null, 'mit Stockwerken nicht');
});
