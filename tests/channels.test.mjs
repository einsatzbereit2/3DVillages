import test from 'node:test';
import assert from 'node:assert/strict';
import { carveChannels, bedProfile, makeBedLookup } from '../src/core/channels.js';

const tg = { nx: 21, nz: 21, step: 8, x0: 0, z0: 0 }; // 160 × 160 m
const grid = (f) => { const h = new Float32Array(21 * 21); for (let j = 0; j < 21; j++) for (let i = 0; i < 21; i++) h[j * 21 + i] = f(i * 8, j * 8); return h; };
const at = (h, x, z) => h[(z / 8) * 21 + x / 8];
const stream = [{ p: [0, 80, 160, 80], w: 2 }];

test('Sohle steigt in Fließrichtung nie an, auch wenn das Gelände einen Buckel hat', () => {
  const g = (x) => 100 - x * 0.02 + (x > 60 && x < 100 ? 1.0 : 0); // Buckel (z. B. Straßendamm)
  const prof = bedProfile([0, 0, 160, 0], g);
  for (let i = 1; i < prof.length; i++) assert.ok(prof[i].bed <= prof[i - 1].bed + 1e-9, 'kein Anstieg');
  assert.ok(prof.every((q) => q.bed <= g(q.x) + 1e-9), 'nie über dem Gelände');
});

test('Richtung: Linie gegen das Gefälle wird umgekehrt gelesen', () => {
  const g = (x) => 100 - x * 0.05; // fällt nach Osten
  const prof = bedProfile([160, 0, 0, 0], g); // Linie läuft nach Westen = bergauf
  assert.ok(prof[0].x < prof[prof.length - 1].x, 'umgedreht gelesen: beginnt oben im Westen, fließt nach Osten');
  for (let i = 1; i < prof.length; i++) assert.ok(prof[i].bed <= prof[i - 1].bed + 1e-9);
});

test('Mulde: auf der Linie tiefer als am Rand, weit weg unverändert, Sohle liegt über dem Netz an der Linie', () => {
  const h = grid(() => 100);
  const r = carveChannels(h, tg, stream, []);
  assert.ok(r.n > 0);
  assert.ok(at(h, 80, 80) < at(h, 80, 96), 'Mitte tiefer als Böschung');
  assert.equal(at(h, 80, 136), 100); assert.equal(at(h, 80, 8), 100);
  const bed = r.bedAt(80, 80);
  assert.ok(bed != null && bed <= 100);
  assert.ok(at(h, 80, 80) < bed, 'Netz an der Linie unter der Sohle (Wasserband bleibt sichtbar)');
});

test('auch Gelände bei 0 wird abgesenkt', () => {
  const h = grid(() => 0); carveChannels(h, tg, stream, []);
  assert.ok(Math.min(...h) < -0.5);
});

test('an Straßen wird nicht abgesenkt (Durchlass)', () => {
  const a = grid(() => 100), b = grid(() => 100);
  carveChannels(a, tg, stream, []);
  carveChannels(b, tg, stream, [{ p: [80, 0, 80, 160] }]);
  assert.ok(at(a, 80, 80) < 99);
  assert.equal(at(b, 80, 80), 100);
  assert.ok(at(b, 8, 80) < 99, 'weiter weg wieder abgesenkt');
});

test('Sohlen-Suche: nahe Punkte ja, ferne nein', () => {
  const look = makeBedLookup([[{ x: 0, z: 0, bed: 5 }, { x: 4, z: 0, bed: 4.9 }]]);
  assert.equal(look(1, 1), 5); assert.equal(look(500, 500), null);
});

test('Straßenkorridor: Zufahrt zu einer Querung bleibt unverändert, daneben wird abgesenkt', () => {
  const h = grid(() => 100);
  carveChannels(h, tg, stream, [{ p: [80, 0, 80, 160], w: 6 }]);
  assert.equal(at(h, 80, 88), 100, 'auf der Straße 8 m vom Bach');
  assert.equal(at(h, 80, 72), 100);
  assert.ok(at(h, 24, 80) < 100, 'weit entfernt von der Straße wird abgesenkt');
});
