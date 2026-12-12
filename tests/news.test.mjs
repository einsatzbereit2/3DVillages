// Tests für die Neuigkeiten-Seite (scripts/lib/news.mjs). Aufruf: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseArticle, markdown, inline, articleUrl, selectNews, renderNewsPage, loadNews, newsSummary } from '../scripts/lib/news.mjs';

const art = (head, body = 'Text.') => `---\n${head}\n---\n${body}\n`;

test('Neuigkeiten: Kopf wird gelesen, Standard sind beide Varianten und alle Orte', () => {
  const a = parseArticle(art('titel: Hallo\ndatum: 2026-12-12\netappen: 24, 25'));
  assert.equal(a.titel, 'Hallo');
  assert.deepEqual(a.etappen, ['24', '25']);
  assert.deepEqual(a.varianten, ['gemeinde', 'feuerwehr']);
  assert.deepEqual(a.orte, []);
});
test('Neuigkeiten: fehlerhafter Kopf bricht mit Meldung ab', () => {
  assert.throws(() => parseArticle('ohne Kopf'), /Kopf/);
  assert.throws(() => parseArticle(art('datum: 2026-12-12')), /titel/);
  assert.throws(() => parseArticle(art('titel: X\ndatum: 12.12.2026')), /datum/);
  assert.throws(() => parseArticle(art('titel: X\ndatum: 2026-12-12\nvarianten: oeffentlich')), /Variante/);
  assert.throws(() => parseArticle(art('titel: X\ndatum: 2026-12-12', '')), /Text/);
  assert.throws(() => parseArticle(art('titel: X\ndatum: 2026-12-12\nsymbol: einhorn')), /Symbol/);
  assert.equal(parseArticle(art('titel: X\ndatum: 2026-12-12')).symbol, 'neu');
});
test('Neuigkeiten: Markdown ist sicher (kein HTML, keine javascript:-Links)', () => {
  const h = markdown('<script>alert(1)</script> **fett** [a](javascript:alert(1)) [b](https://osm.org) [c](./?theme=foto&q=hoch) [d](../geheim)');
  assert.ok(!h.includes('<script>'));
  assert.ok(h.includes('&lt;script&gt;'));
  assert.ok(h.includes('<strong>fett</strong>'));
  assert.ok(!/href="javascript/i.test(h));
  assert.ok(h.includes('href="https://osm.org" target="_blank"'));
  assert.ok(h.includes('href="./?theme=foto&amp;q=hoch"'));
  assert.ok(!h.includes('../geheim"'));
  assert.equal(articleUrl('quellen.de.html'), 'quellen.de.html');
  assert.equal(articleUrl('data:text/html,x'), '');
  assert.equal(inline('"x"'), '&quot;x&quot;');
});
test('Neuigkeiten: Absätze, Listen und Zwischentitel', () => {
  const h = markdown('Eins\nzwei\n\n### Titel\n- a\n- b\nDanach');
  assert.equal(h, '<p>Eins zwei</p>\n<h3>Titel</h3>\n<ul><li>a</li><li>b</li></ul>\n<p>Danach</p>');
});

const items = [
  { id: '2026-12-10-a', lang: 'de', titel: 'A', datum: '2026-12-10', etappen: ['1'], varianten: ['gemeinde', 'feuerwehr'], orte: [], body: 'a' },
  { id: '2026-12-10-a', lang: 'en', titel: 'A en', datum: '2026-12-10', etappen: ['1'], varianten: ['gemeinde', 'feuerwehr'], orte: [], body: 'a' },
  { id: '2026-12-12-b', lang: 'de', titel: 'B', datum: '2026-12-12', etappen: ['3'], varianten: ['gemeinde', 'feuerwehr'], orte: [], body: 'b' },
  { id: '2026-12-12-a', lang: 'de', titel: 'B2', datum: '2026-12-12', etappen: ['24'], varianten: ['gemeinde', 'feuerwehr'], orte: [], body: 'b' },
  { id: '2026-12-11-intern', lang: 'de', titel: 'Intern', datum: '2026-12-11', etappen: [], varianten: ['feuerwehr'], orte: [], body: 'i' },
  // Übersetzung gibt fälschlich "gemeinde" frei: darf trotzdem nicht öffentlich werden
  { id: '2026-12-11-intern', lang: 'en', titel: 'Internal', datum: '2026-12-11', etappen: [], varianten: ['gemeinde', 'feuerwehr'], orte: [], body: 'i' },
  { id: '2026-12-11-anderer-ort', lang: 'de', titel: 'Ort', datum: '2026-12-11', etappen: [], varianten: ['gemeinde'], orte: ['woanders'], body: 'o' },
];
test('Neuigkeiten: interne Artikel und fremde Orte fehlen in der Gemeinde-Seite', () => {
  const g = selectNews(items, { mode: 'gemeinde', place: 'leopoldsdorf', lang: 'en' }).map((a) => a.titel);
  assert.deepEqual(g, ['B2', 'B', 'A en']); // neueste zuerst, am selben Tag höhere Etappe zuerst
  const f = selectNews(items, { mode: 'feuerwehr', place: 'leopoldsdorf', lang: 'de' }).map((a) => a.titel);
  assert.ok(f.includes('Intern'));
});
test('Neuigkeiten: fehlende Übersetzung zeigt Deutsch mit Hinweis', () => {
  const sel = selectNews(items, { mode: 'gemeinde', place: 'leopoldsdorf', lang: 'en' });
  const html = renderNewsPage({ lang: 'en', otherLang: 'de', mode: 'gemeinde', title: 'T', items: sel, dict: { 'news.fallback': 'Only German' } });
  assert.ok(html.includes('Only German'));
  assert.ok(html.includes('<article class="entry" id="2026-12-12-b" lang="de">'));
  assert.ok(html.includes('content="index, follow"'));
});
test('Neuigkeiten: alle Artikel im Ordner news/ sind gültig und öffentlich frei von Internem', () => {
  const all = loadNews('news');
  assert.ok(all.length > 0);
  for (const lang of ['de', 'en']) {
    const html = renderNewsPage({ lang, otherLang: 'de', mode: 'gemeinde', title: 'T', items: selectNews(all, { mode: 'gemeinde', place: 'leopoldsdorf', lang }), dict: {} });
    assert.ok(!/hydrant/i.test(html), `Gemeinde-Seite (${lang}) erwähnt Hydranten`);
  }
});
test('Neuigkeiten: Kurzliste für die Seitenleiste enthält nur die neuesten drei, ohne Text', () => {
  const sel = selectNews(items, { mode: 'gemeinde', place: 'leopoldsdorf', lang: 'de' });
  const s = newsSummary(sel);
  assert.equal(s.length, 3);
  assert.deepEqual(Object.keys(s[0]).sort(), ['datum', 'id', 'titel']);
  assert.ok(!JSON.stringify(newsSummary(selectNews(items, { mode: 'gemeinde', place: 'leopoldsdorf', lang: 'en' }), 9)).includes('Intern'));
});
