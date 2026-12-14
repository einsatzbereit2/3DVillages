import test from 'node:test';
import assert from 'node:assert/strict';
import { computeProfiles, smoothProfile, limitGrade, fillGaps } from '../scripts/lib/road-profile.mjs';
import { PROFILE_STEP, profileCount, profileAt, polyLength } from '../src/core/profile.js';

// Gelände mit 8-m-Wellen (wie die Knicke im groben Raster) auf einer sanften Steigung
const wavy = (x) => 2 + x * 0.02 + 0.8 * Math.sin((x / 8) * Math.PI);
const ground = (x) => wavy(x);
const at = (h, p) => profileAt(h, polyLength(p));

test('Lücken werden linear gefüllt, ganz leer → null', () => {
  assert.deepEqual(fillGaps([NaN, 1, NaN, 3, NaN]), [1, 1, 2, 3, 3]);
  assert.equal(fillGaps([NaN, NaN]), null);
});

test('Glättung nimmt Wellen weg, Steigung wird begrenzt', () => {
  const s = Array.from({ length: 101 }, (_, i) => i * 2), v = s.map(wavy);
  const sm = smoothProfile(s, v, 6);
  const wig = (a) => Math.max(...a.slice(10, 90).map((x, i) => Math.abs(x - (2 + s[i + 10] * 0.02))));
  assert.ok(wig(v) > 0.7 && wig(sm) < 0.15, `Welle vorher ${wig(v)}, nachher ${wig(sm)}`);
  const steep = limitGrade([0, 10, 20, 30], [0, 5, 5, 0], 0.1);
  for (let i = 1; i < 3; i++) assert.ok(Math.abs(steep[i] - steep[i - 1]) <= 1 + 1e-9);
  assert.equal(steep[0], 0); assert.equal(steep[3], 0);
});

test('Profil: Anzahl passt, Werte in cm, Fahrbahn glatt statt wellig', () => {
  const p = [0, 0, 203, 0];
  const [h] = computeProfiles([{ p, w: 6, kind: 'road' }], ground);
  assert.equal(h.length, profileCount(203, PROFILE_STEP));
  assert.ok(h.every(Number.isInteger));
  const f = at(h, p);
  for (let s = 30; s < 170; s += 1) assert.ok(Math.abs(f(s) - (2 + s * 0.02)) < 0.2, `s=${s}: ${f(s)}`);
});

test('Kreuzung: alle Straßen haben am gemeinsamen Punkt dieselbe Höhe', () => {
  const g = (x, z) => wavy(x) + 0.03 * z;
  const lines = [{ p: [0, 0, 100, 0], w: 7, kind: 'road' }, { p: [100, 0, 200, 0], w: 7, kind: 'road' }, { p: [100, 0, 100, 80], w: 5, kind: 'road' }];
  const prof = computeProfiles(lines, g);
  const ends = [prof[0][prof[0].length - 1], prof[1][0], prof[2][0]];
  assert.ok(Math.max(...ends) - Math.min(...ends) <= 1, `Höhen an der Kreuzung ${ends}`);
});

test('Brücke über eine Senke und Unterführung unter einem Damm: gerade Linie zwischen den Zufahrten', () => {
  const dip = (x) => (x > 100 && x < 140 ? -4 : 0) + 3; // Bach-Senke
  const bump = (x) => (x > 100 && x < 140 ? 6 : 0) + 3; // Bahndamm
  for (const [g, kind] of [[dip, 'bridge'], [bump, 'tunnel']]) {
    const lines = [{ p: [0, 0, 100, 0], w: 7, kind: 'road' }, { p: [100, 0, 120, 0], w: 7, kind }, { p: [120, 0, 140, 0], w: 7, kind }, { p: [140, 0, 240, 0], w: 7, kind: 'road' }];
    const prof = computeProfiles(lines, (x) => g(x));
    for (const k of [1, 2]) for (const v of prof[k]) assert.ok(Math.abs(v - 300) <= 2, `${kind}: ${v} cm statt 300`); // innerer Knoten (x = 120) nicht auf Damm/Senke
    assert.ok(Math.abs(prof[0][prof[0].length - 1] - prof[1][0]) <= 1);
  }
});

test('ohne Geländedaten: null', () => {
  assert.deepEqual(computeProfiles([{ p: [0, 0, 50, 0], w: 6, kind: 'road' }], () => NaN), [null]);
});
