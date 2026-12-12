// Neuigkeiten: liest die Artikel aus news/*.md und erzeugt die statische Seite neues.<sprache>.html.
// Reine Funktionen (außer loadNews), damit alles ohne Dateisystem testbar ist.
//
// Aufbau einer Artikeldatei news/<JJJJ-MM-TT>-<kurzname>.<sprache>.md:
//   ---
//   titel: Sonne und Mond am Himmel
//   datum: 2026-12-12
//   etappen: 24
//   varianten: gemeinde, feuerwehr      (optional, Standard: beide)
//   orte: leopoldsdorf                  (optional, Standard: alle Orte)
//   ---
//   Erster Absatz = Kurzfassung. Danach Absätze, Listen (- …), Zwischentitel (### …),
//   **fett** und Links [Text](https://… oder ./?theme=foto).
import fs from 'node:fs';
import path from 'node:path';
import { safeUrl } from './sources-page.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const MODES = ['gemeinde', 'feuerwehr'];
const FILE_RE = /^(\d{4}-\d{2}-\d{2})-([a-z0-9-]+)\.([a-z]{2})\.md$/;

/** Link im Artikel: http(s) oder relativ zum Modell (./?theme=foto, quellen.de.html). Sonst leer. */
export function articleUrl(u) {
  const s = String(u ?? '').trim();
  if (safeUrl(s)) return s;
  return /^(\.\/)?[\w.-]*(\?[\w=&,.%-]*)?(#[\w-]*)?$/.test(s) && s !== '' && !s.includes('..') ? s : '';
}

/** Inline-Auszeichnung: erst escapen, dann **fett** und [Text](Link). */
export function inline(text) {
  return esc(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, href) => {
      const raw = href.replace(/&amp;/g, '&');
      const url = articleUrl(raw);
      if (!url) return label;
      const ext = /^https?:/i.test(url);
      return `<a href="${esc(url)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${label}</a>`;
    });
}

/** Kleines, sicheres Markdown: Absätze, Listen, ### Zwischentitel. Kein HTML aus dem Text. */
export function markdown(src) {
  const out = [];
  let para = [];
  let list = null;
  const flush = () => {
    if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`);
    if (list) out.push(`<ul>${list.map((li) => `<li>${inline(li)}</li>`).join('')}</ul>`);
    para = []; list = null;
  };
  for (const raw of String(src).replace(/\r/g, '').split('\n')) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    const h = line.match(/^#{2,4}\s+(.*)$/);
    if (h) { flush(); out.push(`<h3>${inline(h[1])}</h3>`); continue; }
    const li = line.match(/^[-*]\s+(.*)$/);
    if (li) {
      if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; }
      (list ||= []).push(li[1]);
      continue;
    }
    if (list) { // Fortsetzungszeile eines Listenpunkts
      if (/^\s/.test(raw)) { list[list.length - 1] += ' ' + line; continue; }
      flush();
    }
    para.push(line);
  }
  flush();
  return out.join('\n');
}

/** Kopf (--- … ---) und Text trennen und prüfen. Wirft bei Fehlern mit verständlicher Meldung. */
export function parseArticle(text, file = 'Artikel') {
  const m = String(text).replace(/^﻿/, '').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) throw new Error(`${file}: Kopf mit --- fehlt`);
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const kv = line.match(/^([a-zäöü]+):\s*(.*)$/i);
    if (!kv) throw new Error(`${file}: Kopfzeile nicht lesbar: "${line}"`);
    meta[kv[1].toLowerCase()] = kv[2].trim();
  }
  const list = (v) => (v ? v.split(',').map((s) => s.trim()).filter(Boolean) : []);
  const titel = meta.titel;
  const datum = meta.datum;
  if (!titel) throw new Error(`${file}: "titel" fehlt`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum || '') || Number.isNaN(Date.parse(datum))) throw new Error(`${file}: "datum" muss JJJJ-MM-TT sein`);
  const varianten = meta.varianten ? list(meta.varianten) : [...MODES];
  const bad = varianten.filter((v) => !MODES.includes(v));
  if (bad.length || !varianten.length) throw new Error(`${file}: unbekannte Variante "${bad.join(', ')}" (erlaubt: ${MODES.join(', ')})`);
  const body = m[2].trim();
  if (!body) throw new Error(`${file}: Text fehlt`);
  return { titel, datum, etappen: list(meta.etappen), varianten, orte: list(meta.orte), body };
}

/** Alle Artikel aus einem Ordner laden: [{ id, lang, ...parseArticle }] */
export function loadNews(dir = 'news') {
  if (!fs.existsSync(dir)) return [];
  const items = [];
  for (const f of fs.readdirSync(dir).sort()) {
    if (!f.endsWith('.md') || f.toUpperCase() === 'README.MD') continue;
    const fm = f.match(FILE_RE);
    if (!fm) throw new Error(`news/${f}: Dateiname muss JJJJ-MM-TT-kurzname.<sprache>.md sein`);
    const a = parseArticle(fs.readFileSync(path.join(dir, f), 'utf8'), `news/${f}`);
    if (a.datum !== fm[1]) throw new Error(`news/${f}: Datum im Kopf (${a.datum}) passt nicht zum Dateinamen`);
    items.push({ id: `${fm[1]}-${fm[2]}`, lang: fm[3], ...a });
  }
  return items;
}

/**
 * Artikel für eine Variante, einen Ort und eine Sprache auswählen, neueste zuerst.
 * Fehlt die Übersetzung, kommt die deutsche Fassung (markiert mit fallback: true).
 * Die Variante wird an der Fassung der Sprache geprüft UND an der deutschen, damit eine
 * Übersetzung einen internen Artikel nie versehentlich öffentlich macht.
 */
export function selectNews(items, { mode, place, lang }) {
  const byId = new Map();
  for (const a of items) (byId.get(a.id) || byId.set(a.id, {}).get(a.id))[a.lang] = a;
  const res = [];
  for (const [id, v] of byId) {
    const a = v[lang] || v.de || Object.values(v)[0];
    const all = Object.values(v);
    if (!all.every((x) => x.varianten.includes(mode))) continue;
    if (!all.every((x) => !x.orte.length || x.orte.includes(place))) continue;
    res.push({ ...a, id, fallback: a.lang !== lang });
  }
  // Neueste zuerst; am selben Tag entscheidet die höchste Etappe, dann der Dateiname.
  const top = (a) => Math.max(0, ...a.etappen.map(Number).filter(Number.isFinite));
  return res.sort((a, b) => b.datum.localeCompare(a.datum) || top(b) - top(a) || b.id.localeCompare(a.id));
}

const fmtDate = (iso, lang) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang === 'en' ? 'en-GB' : 'de-AT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Vienna' });

/**
 * @param o { lang, otherLang, mode, title, items (aus selectNews), dict }
 */
export function renderNewsPage({ lang, otherLang, mode, title, items, dict }) {
  const t = (k, v) => String(dict[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => (v && n in v ? v[n] : m));
  const art = items.map((a) => `<article id="${esc(a.id)}"${a.fallback ? ` lang="${esc(a.lang)}"` : ''}>
<p class="meta"><time datetime="${esc(a.datum)}">${esc(fmtDate(a.datum, lang))}</time></p>
<h2><a href="#${esc(a.id)}">${esc(a.titel)}</a></h2>
${a.fallback ? `<p class="note" lang="${esc(lang)}">${esc(t('news.fallback'))}</p>\n` : ''}${markdown(a.body)}
</article>`).join('\n');
  return `<!doctype html>
<html lang="${esc(lang)}" data-ui="auto">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="robots" content="${mode === 'feuerwehr' ? 'noindex, nofollow' : 'index, follow'}">
<title>${esc(t('news.title'))} – ${esc(title)}</title>
<style>
:root{--bg:#f6f2e6;--ink:#2b2a26;--muted:#6f6a5c;--line:#d9d2bd;--accent:#b23a24;--card:#fffdf6;color-scheme:light}
:root[data-ui="dark"]{--bg:#1b1a17;--ink:#ece8dc;--muted:#a29c8c;--line:#3a382f;--accent:#e2664d;--card:#23221e;color-scheme:dark}
@media (prefers-color-scheme:dark){:root[data-ui="auto"]{--bg:#1b1a17;--ink:#ece8dc;--muted:#a29c8c;--line:#3a382f;--accent:#e2664d;--card:#23221e;color-scheme:dark}}
@media print{:root,:root[data-ui]{--bg:#fff;--ink:#000;--muted:#333;--line:#999;--accent:#000;--card:#fff}}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 ui-rounded,"Segoe UI",system-ui,sans-serif}
main{max-width:46rem;margin:0 auto;padding:1.5rem 1.25rem 4rem}
h1{font-size:1.6rem;margin:.3rem 0 .2rem}
article{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:1rem 1.25rem;margin:1.2rem 0}
article h2{font-size:1.2rem;margin:.1rem 0 .5rem;line-height:1.3}article h2 a{color:inherit;text-decoration:none}article h2 a:hover{text-decoration:underline}
article h3{font-size:1rem;margin:1rem 0 .2rem}
.meta{color:var(--muted);font-size:.85rem;margin:0}.note{color:var(--muted);font-style:italic}
a{color:var(--accent)}nav{display:flex;justify-content:space-between;gap:1rem;font-size:.95rem}p{margin:.45rem 0}ul{margin:.4rem 0;padding-left:1.3rem}li{margin:.15rem 0}
@media print{article{break-inside:avoid;border:0;padding:0}}
</style>
</head>
<body>
<main>
<nav><a href="./">${esc(t('page.back'))}</a><a href="neues.${esc(otherLang)}.html" hreflang="${esc(otherLang)}" lang="${esc(otherLang)}">${esc(t('page.otherLang'))}</a></nav>
<h1>${esc(t('news.title'))}</h1>
<p style="color:var(--muted)">${esc(title)} · ${esc(t('news.intro'))}</p>
${art || `<p>${esc(t('news.empty'))}</p>`}
</main>
<script>/* optional: ?ui=light|dark wie im Viewer */var u=new URLSearchParams(location.search).get('ui');if(u==='light'||u==='dark')document.documentElement.dataset.ui=u;</script>
</body>
</html>
`;
}

/** Kurzliste für die Seitenleiste im Modell (news.<sprache>.json): die neuesten n Artikel, nur Titel und Datum. */
export function newsSummary(items, n = 3) {
  return items.slice(0, n).map((a) => ({ id: a.id, titel: a.titel, datum: a.datum }));
}
