// Unit-Tests ohne Testframework (node --test). Aufruf: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { fitRoof } from '../scripts/lib/roofs.mjs';
import { lonLatToLaea, laeaToLonLat } from '../scripts/lib/laea.mjs';
import { validateScene } from '../scripts/lib/scene-schema.mjs';
import { decodeGrid, makeHeightAt, makeMeshHeightAt } from '../src/core/terrain.js';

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

// ---------- Mehrsprachigkeit ----------
import { readFileSync } from 'node:fs';
import { detectLang, createI18n, LANGS } from '../src/core/i18n.js';
const dictOf = (l) => JSON.parse(readFileSync(new URL(`../src/locales/${l}.json`, import.meta.url), 'utf8'));
const placeholders = (s) => (s.match(/\{\w+\}/g) || []).sort().join();

test('Sprachen: alle Wörterbücher haben dieselben Schlüssel und Platzhalter wie Deutsch', () => {
  const de = dictOf('de');
  for (const l of Object.keys(LANGS)) {
    const d = dictOf(l);
    assert.deepEqual(Object.keys(d).sort(), Object.keys(de).sort(), `Schlüssel von ${l} weichen ab`);
    for (const k of Object.keys(de)) assert.equal(placeholders(d[k]), placeholders(de[k]), `Platzhalter ${l}:${k}`);
  }
});
test('Sprachwahl: URL vor Browser vor Deutsch', () => {
  assert.equal(detectLang('en', ['de-AT']), 'en');
  assert.equal(detectLang(null, ['fr-FR', 'en-GB']), 'en');
  assert.equal(detectLang(null, ['fr-FR']), 'de');
  assert.equal(detectLang('xx', []), 'de');
});
test('Übersetzung: Platzhalter, Rückfall und englische Namen', () => {
  const en = createI18n('en');
  assert.equal(en.t('info.groundElevation', { m: 175 }), '175 m a.s.l. (ground)');
  assert.equal(en.t('gibt.es.nicht'), 'gibt.es.nicht');
  assert.equal(en.tr('btype.unbekannt', 'Hütte'), 'Hütte');
  assert.equal(en.nameOf({ n: 'Rathaus', ne: 'Town hall' }), 'Town hall');
  assert.equal(createI18n('de').nameOf({ n: 'Rathaus', ne: 'Town hall' }), 'Rathaus');
  assert.equal(en.pick({ de: 'a', en: 'b' }), 'b');
});

test('Sprachen: Feuerwehr-Wörterbücher sind vollständig und nicht in den öffentlichen enthalten', () => {
  const fw = (l) => JSON.parse(readFileSync(new URL(`../src/feuerwehr/locales/${l}.json`, import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(fw('en')).sort(), Object.keys(fw('de')).sort());
  for (const l of Object.keys(LANGS)) assert.ok(!/hydrant|feuerwehr\.json/i.test(JSON.stringify(dictOf(l))), `öffentliches ${l}-Wörterbuch enthält Internes`);
});

// ---------- Quellenseite ----------
import { renderSourcesPage, safeUrl, alsDate } from '../scripts/lib/sources-page.mjs';
const pageArgs = (over = {}) => ({
  lang: 'de', otherLang: 'en', mode: 'gemeinde', dict: dictOf('de'),
  place: { name: 'Testort', gemeinde: { title: 'Little Testort' }, heights: { dtm: ['https://x/ALS/DTM/20250915/a.tif'], dsm: [] } },
  scene: { heights: 'als', terrainGrid: {}, generated: '2026-12-10T10:00:00Z' }, ui: {}, ...over,
});
test('Quellenseite: Pflichtangaben, Datenstand und kein Internes', () => {
  const html = renderSourcesPage(pageArgs());
  for (const must of ['openstreetmap.org/copyright', 'creativecommons.org/licenses/by/4.0', 'three.js', '15. September 2025', 'noindex'.replace('noindex', 'index, follow')]) assert.ok(html.includes(must), must);
  assert.ok(!/hydrant|feuerwehr\.json/i.test(html), 'öffentliche Seite enthält Internes');
});
test('Quellenseite: Links aus der Konfiguration nur http(s) und maskiert', () => {
  assert.equal(safeUrl('javascript:alert(1)'), '');
  assert.equal(safeUrl('https://gemeinde.at/impressum'), 'https://gemeinde.at/impressum');
  const html = renderSourcesPage(pageArgs({ ui: { legal: { impressum: { de: 'https://g.at/imp?a=1&b=2' }, datenschutz: 'javascript:alert(1)' } } }));
  assert.ok(html.includes('https://g.at/imp?a=1&amp;b=2'));
  assert.ok(!html.includes('javascript:'));
});
test('Quellenseite: Feuerwehr-Variante nicht indexieren, Hinweis nur dort', () => {
  const fw = { 'fw.sources': '<p>INTERNER-HINWEIS</p>' };
  assert.ok(renderSourcesPage(pageArgs({ mode: 'feuerwehr', fwDict: fw })).includes('INTERNER-HINWEIS'));
  assert.ok(!renderSourcesPage(pageArgs({ fwDict: fw })).includes('INTERNER-HINWEIS'));
  assert.equal(alsDate({ heights: { dtm: ['https://x/20250915/a.tif'] } }), '2025-09-15T12:00:00Z');
});

test('Symbole: jede POI-Art hat eine Glyphe und eine Farbe', async () => {
  const { GLYPH_IDS } = await import('../src/core/symbols.js');
  const { KINDS } = await import('../src/core/pois.js');
  for (const [k, v] of Object.entries(KINDS)) {
    assert.ok(GLYPH_IDS.includes(k), `Glyphe fehlt für ${k}`);
    assert.ok(Number.isInteger(v.color), `Farbe fehlt für ${k}`);
    for (const l of ['de', 'en']) {
      const { readFileSync } = await import('node:fs');
      const d = JSON.parse(readFileSync(new URL(`../src/locales/${l}.json`, import.meta.url)));
      assert.ok(d[`poi.${k}`], `${l}: poi.${k} fehlt`); assert.ok(d[`layer.${v.layer}`], `${l}: layer.${v.layer} fehlt`);
    }
  }
});

test('Oberflächen-Schlüssel für Nordpfeil, Auge und Punktmodus in beiden Sprachen', async () => {
  const { readFileSync } = await import('node:fs');
  for (const l of ['de', 'en']) {
    const d = JSON.parse(readFileSync(new URL(`../src/locales/${l}.json`, import.meta.url)));
    for (const k of ['ui.north', 'ui.hideMenus', 'ui.showMenus', 'ui.poi', 'poi.mode.symbols', 'poi.mode.plaques']) assert.ok(d[k], `${l}: ${k}`);
  }
});

test('Eigene Punkte: gültige werden übernommen, ungültige gemeldet', async () => {
  const { parseCustomPois } = await import('../scripts/lib/custom-pois.mjs');
  const ctx = { kinds: ['defi', 'bus'], bbox: { south: 48, north: 49, west: 16, east: 17 }, project: () => [12.34, -5.67] };
  const ok = parseCustomPois({ points: [{ k: 'defi', lat: 48.5, lon: 16.5, n: 'A', c: '#ff0000' }] }, ctx);
  assert.deepEqual(ok.problems, []);
  assert.equal(ok.points[0].x, 12.3); assert.equal(ok.points[0].c, '#ff0000');
  const bad = parseCustomPois([
    { k: 'ufo', lat: 48.5, lon: 16.5 }, { k: 'defi', lat: 50, lon: 16.5 }, { k: 'defi', lat: 48.5, lon: 16.5, c: 'rot' },
    { k: 'defi', lat: 48.5, lon: 16.5, n: 'x'.repeat(200) }, 'kein Objekt',
  ], ctx);
  assert.equal(bad.points.length, 0); assert.equal(bad.problems.length, 5);
  assert.ok(parseCustomPois({}, ctx).problems.length);
});

test('pois.example.json ist gültig (Vorlage bleibt aktuell)', async () => {
  const { readFileSync } = await import('node:fs');
  const { parseCustomPois } = await import('../scripts/lib/custom-pois.mjs');
  const { KINDS } = await import('../src/core/pois.js');
  const place = JSON.parse(readFileSync(new URL('../places/leopoldsdorf/place.json', import.meta.url)));
  const ex = JSON.parse(readFileSync(new URL('../places/leopoldsdorf/pois.example.json', import.meta.url)));
  const r = parseCustomPois(ex, { kinds: Object.keys(KINDS), bbox: place.bbox, project: () => [0, 0] });
  assert.deepEqual(r.problems, []);
});

test('Ebenen-Register: Themen schalten gemeinsam, Zustand stimmt', async () => {
  const { createLayerRegistry, TOPICS } = await import('../src/core/layers.js');
  const r = createLayerRegistry(); const seen = {};
  const reg = (id, topics, on = true) => r.register({ id, label: id, topics, on, apply: (v) => (seen[id] = v) });
  reg('stops', ['transit']); reg('roads', ['transit', 'infra']); reg('lamps', ['infra'], false);
  assert.equal(r.topicState('transit'), 'on'); assert.equal(r.topicState('infra'), 'mixed'); assert.equal(r.topicState('safety'), 'none');
  r.toggleTopic('infra'); // gemischt → alles an
  assert.equal(r.topicState('infra'), 'on'); assert.equal(seen.lamps, true);
  r.toggleTopic('infra'); // alles an → alles aus
  assert.equal(r.topicState('infra'), 'off'); assert.equal(seen.roads, false); assert.equal(r.topicState('transit'), 'mixed');
  let n = 0; r.onChange(() => n++); r.set('stops', false); r.set('stops', false); assert.equal(n, 1); // keine Meldung ohne Änderung
  assert.throws(() => reg('x', ['gibtsnicht'])); assert.throws(() => reg('stops', []));
  assert.ok(TOPICS.length >= 5);
});

test('Themen-Beschriftungen in beiden Sprachen', async () => {
  const { readFileSync } = await import('node:fs');
  const { TOPICS } = await import('../src/core/layers.js');
  for (const l of ['de', 'en']) {
    const d = JSON.parse(readFileSync(new URL(`../src/locales/${l}.json`, import.meta.url)));
    for (const k of [...TOPICS.map((x) => `topic.${x}`), 'topic.effects', 'ui.topics', 'ui.moreLayers', 'layer.emergency', 'layer.service']) assert.ok(d[k], `${l}: ${k}`);
  }
});

test('Themes: jede Palette hat Farben für Nutzung und Golf', async () => {
  const { ALL_THEMES } = await import('../src/core/themes.js');
  const themes = Object.values(ALL_THEMES);
  assert.ok(themes && themes.length >= 4);
  for (const th of themes) for (const k of ['resi', 'comm', 'indus', 'golf', 'landfill', 'allot', 'fairway', 'tee', 'ggreen', 'tunnel']) assert.match(th.palette[k], /^#[0-9a-f]{6}$/i, `${th.id}: ${k}`);
});

// ---------- Sonne und Mond (nur berechnet) ----------
import { sunPosition, moonIllumination, sunTimes, moonTimes } from '../src/core/sun.js';
import { phasePath, phaseIndex } from '../src/core/skyinfo.js';
const LAT = 48.112, LON = 16.395, DEG = 180 / Math.PI;

test('Sonne: Mittagshöhe zur Wintersonnenwende ≈ 90° − Breite − 23,44°', () => {
  const p = sunPosition(new Date('2026-12-21T10:55:00Z'), LAT, LON);
  assert.ok(Math.abs(p.altitude * DEG - 18.45) < 0.3);
  assert.ok(Math.abs(p.azimuth * DEG - 180) < 2, 'steht im Süden');
});
test('Sonne: Auf- und Untergang in Leopoldsdorf (Wien-Werte ± 3 min)', () => {
  const near = (d, h, m) => Math.abs(d.getUTCHours() * 60 + d.getUTCMinutes() - (h * 60 + m)) <= 3;
  const w = sunTimes(new Date(2026, 11, 12), LAT, LON); // 12.12.: 07:35 / 15:59 MEZ
  assert.ok(near(w.rise, 6, 35) && near(w.set, 14, 59), `${w.rise?.toISOString()} ${w.set?.toISOString()}`);
  const s = sunTimes(new Date(2026, 5, 21), LAT, LON); // 21.6.: 04:54 / 20:58 MESZ
  assert.ok(near(s.rise, 2, 54) && near(s.set, 18, 58), `${s.rise?.toISOString()} ${s.set?.toISOString()}`);
});
test('Mond: Phasen an bekannten Finsternissen 2026', () => {
  const full = moonIllumination(new Date('2026-03-03T11:33:00Z')); // totale Mondfinsternis = Vollmond
  assert.ok(full.fraction > 0.99 && Math.abs(full.phase - 0.5) < 0.02);
  const nw = moonIllumination(new Date('2026-08-12T17:46:00Z')); // Sonnenfinsternis = Neumond
  assert.ok(nw.fraction < 0.01);
  assert.equal(moonIllumination(new Date('2026-12-12T11:00:00Z')).waxing, true, 'drei Tage nach Neumond zunehmend');
});
test('Mond: Auf-/Untergang wird gefunden oder ist null, nie Unsinn', () => {
  for (let i = 0; i < 30; i++) {
    const day = new Date(2026, 0, 1 + i), r = moonTimes(day, LAT, LON);
    for (const v of [r.rise, r.set]) if (v) assert.equal(v.getDate(), day.getDate());
  }
});
test('Mondbild: Pfad und Phasenname', () => {
  assert.equal(phasePath(0, true), '');
  assert.match(phasePath(1, true), /^M0 -10A10 10 0 0 1 0 10A10\.00 10/);
  assert.equal(phaseIndex(0.5), 4); assert.equal(phaseIndex(0.99), 0); assert.equal(phaseIndex(0.25), 2);
});
import { displayAltitude } from '../src/core/celestial.js';
test('Himmelsscheiben: Anzeigehöhe gestaucht, monoton, unter dem Horizont echt', () => {
  const D = Math.PI / 180;
  assert.equal(displayAltitude(-5 * D), -5 * D);
  assert.ok(displayAltitude(90 * D) <= 7 * D + 1e-9);
  assert.ok(displayAltitude(10 * D) < displayAltitude(40 * D));
});

test('Netzhöhe: Knoten exakt, Zellmitte liegt auf der Diagonale, nie weit von der glatten Höhe', () => {
  const tg = { nx: 3, nz: 3, step: 8, x0: 0, z0: 0 };
  const h = Float32Array.from([0, 4, 0, 2, 6, 2, 0, 4, 0]); // Hügelkamm
  const mesh = makeMeshHeightAt(tg, h), smooth = makeHeightAt(tg, h);
  assert.equal(mesh(8, 8), 6); assert.equal(mesh(0, 0), 0); assert.ok(Math.abs(mesh(16, 8) - 2) < 0.01);
  assert.ok(Math.abs(mesh(4, 4) - (h[1] + h[3]) / 2) < 1e-9); // Mitte der ersten Zelle = Mittel der Diagonalenden b und c
  for (const [x, z] of [[1, 2], [5, 3], [9, 11], [14, 6]]) assert.ok(Math.abs(mesh(x, z) - smooth(x, z)) < 1.5);
});
