// Tests für Ereignisse mit Zeitraum (src/core/events.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { wallMinutes, modelMinutes, isActive, parseEvents, forVariant, fireworkRate, formatWall } from '../src/core/events.js';
import { formatRange } from '../src/core/events/format.js';

const bbox = { south: 48.095452, west: 16.373234, north: 48.12869, east: 16.41778 };
const tree = { id: 'baum', modul: 'christbaum', zeitraum: { von: '2026-11-29', bis: '2027-01-06' }, ort: { lat: 48.110852, lon: 16.39194 } };
const fw = { id: 'silvester', modul: 'feuerwerk', zeitraum: { von: '2026-12-31T23:30', bis: '2027-01-01T00:45' }, optionen: { finale: '2027-01-01T00:00' }, varianten: ['gemeinde'] };

test('Wanduhrzeit: Datum, Uhrzeit, ungültige Angaben', () => {
  assert.equal(wallMinutes('2026-12-24T18:30') - wallMinutes('2026-12-24'), 18 * 60 + 30);
  assert.equal(wallMinutes('2026-12-24', { end: true }) - wallMinutes('2026-12-24'), 23 * 60 + 59);
  for (const bad of ['2026-02-30', '2026-13-01', '24.12.2026', '2026-12-24T24:00', '2026-12-24 18:00', '', undefined]) assert.ok(Number.isNaN(wallMinutes(bad)), String(bad));
  assert.equal(formatWall(wallMinutes('2026-12-31T23:30')), '2026-12-31T23:30');
});

test('Modellzeit wird wie die Wanduhr gezählt (unabhängig von der Zeitzone des Browsers)', () => {
  assert.equal(modelMinutes(new Date(2026, 11, 31), 23 * 60 + 59.7), wallMinutes('2026-12-31T23:59'));
  assert.equal(modelMinutes(new Date(2027, 2, 28), 2 * 60 + 30), wallMinutes('2027-03-28T02:30')); // Umstellung auf Sommerzeit egal
});

test('Zeitraum: beide Tage einschließlich, über den Jahreswechsel', () => {
  const { events, errors } = parseEvents([tree], bbox);
  assert.deepEqual(errors, []);
  const ev = events[0];
  assert.ok(!isActive(ev, wallMinutes('2026-11-28T23:59')));
  assert.ok(isActive(ev, wallMinutes('2026-11-29T00:00')));
  assert.ok(isActive(ev, wallMinutes('2027-01-01T12:00')));
  assert.ok(isActive(ev, wallMinutes('2027-01-06T23:59')));
  assert.ok(!isActive(ev, wallMinutes('2027-01-07T00:00')));
});

test('Prüfung meldet Fehler auf Deutsch', () => {
  const errs = (e) => parseEvents([e], bbox).errors.join('\n');
  assert.match(errs({ ...tree, zeitraum: { von: '2026-11-29', bis: '2026-11-06' } }), /"bis" \(2026-11-06\) liegt vor "von"/);
  assert.match(errs({ ...tree, modul: 'feuerwek' }), /Modul "feuerwek" gibt es nicht\. Vorhanden: christbaum, feuerwerk/);
  assert.match(errs({ ...tree, ort: undefined }), /braucht einen "ort"/);
  assert.match(errs({ ...tree, ort: { lat: 48.2, lon: 16.37 } }), /außerhalb des Ortsausschnitts/);
  assert.match(errs({ ...tree, id: 'Baum 1' }), /"id"/);
  assert.match(errs({ ...tree, varianten: ['alle'] }), /"varianten"/);
  assert.match(errs({ ...fw, optionen: { finale: '2027-01-01T03:00' } }), /nicht im Zeitraum/);
  assert.match(parseEvents([tree, tree], bbox).errors.join(), /mehrfach/);
  assert.match(parseEvents({}, bbox).errors.join(), /Liste/);
  assert.equal(parseEvents([tree, { ...tree, id: 'x', modul: 'nix' }], bbox).events.length, 0); // bei Fehlern nichts übernehmen
});

test('Varianten: ohne Angabe in beiden, sonst nur in der genannten', () => {
  const { events } = parseEvents([tree, fw], bbox);
  assert.deepEqual(forVariant(events, 'gemeinde').map((e) => e.id), ['baum', 'silvester']);
  assert.deepEqual(forVariant(events, 'feuerwehr').map((e) => e.id), ['baum']);
  assert.ok(!('varianten' in forVariant(events, 'gemeinde')[0]));
});

test('Feuerwerk: vereinzelt, dann Finale, dann abklingend, außerhalb nichts', () => {
  const ev = parseEvents([{ ...fw, zeitraum: { von: '2026-12-30', bis: '2027-01-02' } }], bbox).events[0], fin = wallMinutes('2027-01-01T00:00');
  const r = (s) => fireworkRate(wallMinutes(s), ev, fin);
  assert.equal(r('2026-12-29T23:59'), 0);
  assert.equal(r('2026-12-30T20:00'), 0.3); // vereinzelt an den Abenden davor
  assert.ok(r('2026-12-31T23:35') > 0.3 && r('2026-12-31T23:35') < 1);
  assert.ok(r('2026-12-31T23:55') > r('2026-12-31T23:45'));
  assert.ok(r('2027-01-01T00:01') >= 3);
  assert.ok(r('2027-01-01T00:40') < r('2027-01-01T00:10'));
  assert.equal(r('2027-01-01T02:00'), 0.3);
  assert.equal(r('2027-01-02T23:59'), 0.3);
  assert.equal(r('2027-01-03T00:00'), 0);
});

test('Infokarte: Zeitraum lesbar', () => {
  const [ev] = parseEvents([tree], bbox).events;
  assert.match(formatRange(ev, 'de'), /^29\. Nov\. 2026 – 6\. J(ä|a)n\. 2027$/); // de-AT: „Jän.“
  const [f] = parseEvents([fw], bbox).events;
  assert.match(formatRange(f, 'de'), /23:30.*00:45/);
});

test('places/*/events.json sind gültig', () => {
  for (const id of fs.readdirSync('places')) {
    const file = `places/${id}/events.json`;
    if (!fs.existsSync(file)) continue;
    const place = JSON.parse(fs.readFileSync(`places/${id}/place.json`, 'utf8'));
    assert.deepEqual(parseEvents(JSON.parse(fs.readFileSync(file, 'utf8')), place.bbox).errors, [], file);
  }
});

test('Christkind: nur Wohnhäuser, nächstes Ziel 80–450 m entfernt und nicht kürzlich besucht', async () => {
  const { homesFrom, pickNext } = await import('../src/core/events/christkind.js');
  const sq = (x, z, l) => ({ l, h: 7, p: [x, z, x + 10, z, x + 10, z + 10, x, z + 10] });
  const homes = homesFrom([sq(0, 0, 'house'), sq(200, 0, 'house'), sq(300, 0, 'apartments'), sq(30, 0, 'house'), sq(2000, 0, 'house'), sq(100, 0, 'church'), sq(150, 0, 'garage')]);
  assert.equal(homes.length, 5); // Kirche und Garage fallen weg
  assert.deepEqual([homes[0].x, homes[0].z], [5, 5]);
  let seed = 1; const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 50; i++) {
    const n = pickNext(homes, homes[0], [homes[1]], rand);
    assert.equal(n, homes[2]); // einziges Haus im Bereich, das nicht kürzlich besucht wurde
  }
  assert.ok(homes.includes(pickNext(homes, homes[0], homes.slice(1), rand))); // nichts passt: trotzdem irgendein Haus
});

test('Christkind-Flugprofil: kurze Sprünge wie bisher, lange Strecken schneller, weich am Anfang und Ende', async () => {
  const { flightPlan, travel, SPEED } = await import('../src/core/events/flugprofil.js');
  // kurze Sprünge: Dauer wie bisher (Strecke / Tempo, mindestens 3 s)
  assert.equal(flightPlan(240).dur, 240 / SPEED);
  assert.equal(flightPlan(20).dur, 3);
  // lange Strecken dauern deutlich kürzer als mit gleichbleibendem Tempo, aber länger als kurze
  const long = flightPlan(3000);
  assert.ok(long.dur < 3000 / SPEED / 2 && long.dur > flightPlan(500).dur, `Dauer ${long.dur}`);
  assert.ok(long.r < 0.5 && long.r >= 0.3);
  // stetig ansteigend und Dauer wächst mit der Strecke
  let prev = 0;
  for (let d = 100; d <= 6000; d += 100) { const { dur } = flightPlan(d); assert.ok(dur >= prev - 1e-9, `d=${d}`); prev = dur; }
  for (const r of [0.5, 0.4, 0.3]) {
    assert.ok(Math.abs(travel(0, r)) < 1e-9 && Math.abs(travel(1, r) - 1) < 1e-9);
    let last = 0;
    for (let i = 1; i <= 1000; i++) { const s = travel(i / 1000, r); assert.ok(s >= last - 1e-12); last = s; } // nie rückwärts
    const v = (k) => (travel(k + 1e-4, r) - travel(k - 1e-4, r)) / 2e-4; // Geschwindigkeit
    assert.ok(v(0.0001) < 0.01 && v(0.9999) < 0.01, 'Start und Ziel ohne Ruck');
    assert.ok(Math.abs(v(r - 1e-3) - v(r + 1e-3)) < 0.02, 'weicher Übergang in den Reiseflug');
    assert.ok(Math.abs(travel(0.5, r) - 0.5) < 1e-9, 'symmetrisch');
  }
});
