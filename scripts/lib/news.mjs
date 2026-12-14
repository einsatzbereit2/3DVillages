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
import { renderShell } from './page-shell.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const MODES = ['gemeinde', 'feuerwehr'];

/**
 * Symbole für Artikel (Kopfzeile `symbol: …`). Selbst gezeichnet, 24er-Raster, nur Linien – keine Icon-Bibliothek,
 * nichts wird nachgeladen. Neues Symbol: hier ergänzen und in news/README.md aufführen.
 */
export const NEWS_ICONS = {
  neu: '<path d="M12 3l2.2 5.3L20 9l-4.400 3.800L17 19l-5-3-5 3 1.400-6.200L4 9l5.800-.7z"/>',
  ort: '<path d="M3 20l5-9 4 5 3-4 6 8z"/><circle cx="16" cy="6" r="2"/>',
  spiel: '<path d="M4 20L7.500 4M20 20L16.500 4M7.500 4h9"/><path d="M10 4v10M14 4v10M9 14h6"/>',
  bedienung: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  notfall: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M12 8v6M9 11h6"/>',
  flaechen: '<path d="M5 19c0-9 5-14 14-14 0 9-5 14-14 14z"/><path d="M5 19l8-8"/>',
  foto: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>',
  handy: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
  himmel: '<circle cx="8" cy="8" r="2.800"/><path d="M8 2.500v1M8 12.500v1M2.500 8h1M12.500 8h1M4.100 4.100l.7.7M11.200 4.100l-.7.7M4.100 11.900l.7-.7"/><path d="M21 15.500a6 6 0 1 1-6.500-6.500 4.700 4.700 0 0 0 6.500 6.500z"/>',
  bruecke: '<path d="M2 8h20M2 8v9h3a7 7 0 0 1 14 0h3V8"/><path d="M3 21c1.500-1 3-1 4.500 0s3 1 4.500 0 3-1 4.500 0 3 1 4.500 0"/>',
  stil: '<path d="M12 3a9 9 0 1 0 0 18c1.500 0 2-1 2-2 0-1.500-1.500-1.500-1.500-3S14 14 16 14h2a3 3 0 0 0 3-3c0-4.500-4-8-9-8z"/><circle cx="7.500" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.500" r="1"/>',
  fest: '<path d="M12 2.500l1 2-1 .7-1-.7z"/><path d="M12 5L7 11h3l-4.500 5.500h4L5 21h14l-4.500-4.500h4L14 11h3z"/><path d="M12 21v1.500"/>',
  einsatz: '<path d="M12 3c1 4 5 5.500 5 10a5 5 0 0 1-10 0c0-2.500 1.500-3.500 2-5 1 1.500 2 2 2 2 0-3 .5-5 1-7z"/>',
};
export const newsIcon = (id, size = 22) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${NEWS_ICONS[id] || NEWS_ICONS.neu}</svg>`;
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
      const cls = url.startsWith('./') ? ' class="try"' : ''; // Link ins Modell (z. B. ./?theme=foto) als Knopf
      return `<a href="${esc(url)}"${cls}${ext ? ' target="_blank" rel="noopener"' : ''}>${label}</a>`;
    });
}

/** Kleines, sicheres Markdown: Absätze, Listen, ### Zwischentitel. Kein HTML aus dem Text. */
export function markdown(src, level = 3) {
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
    if (h) { flush(); out.push(`<h${level}>${inline(h[1])}</h${level}>`); continue; }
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
  const symbol = meta.symbol || 'neu';
  if (!NEWS_ICONS[symbol]) throw new Error(`${file}: unbekanntes Symbol "${symbol}" (erlaubt: ${Object.keys(NEWS_ICONS).join(', ')})`);
  return { titel, datum, etappen: list(meta.etappen), varianten, orte: list(meta.orte), symbol, body };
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
 * Seite „Neuigkeiten“: Artikel nach Tagen gruppiert, als Zeitleiste mit Symbol, der neueste mit Abzeichen.
 * @param o { lang, otherLang, mode, title (Ort), items (aus selectNews), dict }
 */
export function renderNewsPage({ lang, otherLang, mode, title, items, dict }) {
  const t = (k, v) => String(dict[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => (v && n in v ? v[n] : m));
  const days = [];
  for (const a of items) { const last = days[days.length - 1]; if (last && last.datum === a.datum) last.items.push(a); else days.push({ datum: a.datum, items: [a] }); }
  const entry = (a, first) => `<article class="entry" id="${esc(a.id)}"${a.fallback ? ` lang="${esc(a.lang)}"` : ''}>
<span class="ico">${newsIcon(a.symbol)}</span>
<div class="card">
<h3><a href="#${esc(a.id)}">${esc(a.titel)}</a>${first ? `<span class="badge">${esc(t('news.newest'))}</span>` : ''}</h3>
${a.fallback ? `<p class="note" lang="${esc(lang)}">${esc(t('news.fallback'))}</p>\n` : ''}${markdown(a.body, 4)}
</div>
</article>`;
  const body = days.length ? days.map((d, di) => `<section class="day" aria-label="${esc(fmtDate(d.datum, lang))}">
<h2 class="daylabel"><time datetime="${esc(d.datum)}">${esc(fmtDate(d.datum, lang))}</time></h2>
${d.items.map((a, ai) => entry(a, di === 0 && ai === 0)).join('\n')}
</section>`).join('\n') : `<p class="card">${esc(t('news.empty'))}</p>`;
  return renderShell({ lang, otherLang, mode, page: 'news', site: title, heading: t('news.title'), lead: t('news.intro'), body, t });
}

/** Kurzliste für die Seitenleiste im Modell (news.<sprache>.json): die neuesten n Artikel, nur Titel und Datum. */
export function newsSummary(items, n = 3) {
  return items.slice(0, n).map((a) => ({ id: a.id, titel: a.titel, datum: a.datum }));
}
