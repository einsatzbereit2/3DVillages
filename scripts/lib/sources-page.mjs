// Erzeugt die statische Seite "Quellen & Hinweise" (eine Datei je Sprache, ohne JavaScript lesbar).
// Reine Funktion: alle Eingaben kommen als Parameter, damit sie testbar ist.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Nur http(s)-Links aus der Konfiguration zulassen (kein javascript:, data: …). */
export function safeUrl(u) { return typeof u === 'string' && /^https?:\/\/[^\s"'<>]+$/i.test(u.trim()) ? u.trim() : ''; }
/** Wert aus der Konfiguration: Text oder { de, en } → Text der Sprache (Rückfall Deutsch). */
export const pickLang = (v, lang) => (v && typeof v === 'object' ? v[lang] ?? v.de ?? '' : v ?? '');

const fmtDate = (iso, lang) => {
  const d = new Date(iso);
  return Number.isNaN(+d) ? '' : d.toLocaleDateString(lang === 'en' ? 'en-GB' : 'de-AT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Vienna' });
};
/** Befliegungsdatum (JJJJMMTT) aus den Höhenmodell-URLs der Ortskonfiguration. */
export function alsDate(cfg) {
  const url = [...(cfg.heights?.dtm || []), ...(cfg.heights?.dsm || [])].find((u) => /\/\d{8}\//.test(u));
  const m = url && url.match(/\/(\d{4})(\d{2})(\d{2})\//);
  return m ? `${m[1]}-${m[2]}-${m[3]}T12:00:00Z` : '';
}

/**
 * @param o { lang, otherLang, mode, place (cfg), scene, dict (öffentlich), fwDict (nur Feuerwehr), ui (Konfiguration der Variante) }
 */
export function renderSourcesPage({ lang, otherLang, mode, place, scene, dict, fwDict = {}, ui = {} }) {
  const t = (k, v) => String(dict[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => (v && n in v ? v[n] : m));
  const title = pickLang((place[mode] || {}).title, lang) || place.name;
  const stand = [];
  const gen = fmtDate(scene?.generated, lang); if (gen) stand.push(t('page.stand', { date: gen }));
  const als = fmtDate(alsDate(place), lang); if (scene?.heights === 'als' && als) stand.push(t('page.standAls', { date: als }));
  const legal = ui.legal || {};
  const links = [['ui.impressum', safeUrl(pickLang(legal.impressum, lang))], ['ui.privacy', safeUrl(pickLang(legal.datenschutz, lang))]].filter(([, u]) => u);
  const body = [
    `<h2>${esc(t('page.hData'))}</h2>`, t('src.map'), scene?.heights === 'als' ? t('src.heights') : '', scene?.terrainGrid ? t('src.terrain') : '',
    `<h2>${esc(t('page.hNotes'))}</h2>`, t('src.note'), t('src.sky'), t('src.privacy'), t('src.fix'),
    stand.length ? `<h2>${esc(t('page.hStand'))}</h2><p>${stand.map(esc).join('<br>')}</p>` : '',
    `<h2>${esc(t('page.hSoftware'))}</h2>`, t('page.software'),
    `<h2>${esc(t('page.hLegal'))}</h2>`,
    links.length ? `<p>${esc(t('page.legal'))} ${links.map(([k, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t(k))}</a>`).join(' · ')}</p>` : `<p>${esc(t('page.legalNone'))}</p>`,
    mode === 'feuerwehr' && fwDict['fw.sources'] ? fwDict['fw.sources'] : '',
  ].join('\n');
  return `<!doctype html>
<html lang="${esc(lang)}" data-ui="auto">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="robots" content="${mode === 'feuerwehr' ? 'noindex, nofollow' : 'index, follow'}">
<title>${esc(t('page.title'))} – ${esc(title)}</title>
<style>
:root{--bg:#f6f2e6;--ink:#2b2a26;--muted:#6f6a5c;--line:#d9d2bd;--accent:#b23a24;color-scheme:light}
:root[data-ui="dark"]{--bg:#1b1a17;--ink:#ece8dc;--muted:#a29c8c;--line:#3a382f;--accent:#e2664d;color-scheme:dark}
@media (prefers-color-scheme:dark){:root[data-ui="auto"]{--bg:#1b1a17;--ink:#ece8dc;--muted:#a29c8c;--line:#3a382f;--accent:#e2664d;color-scheme:dark}}
@media print{:root,:root[data-ui]{--bg:#fff;--ink:#000;--muted:#333;--line:#999;--accent:#000}}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 ui-rounded,"Segoe UI",system-ui,sans-serif}
main{max-width:46rem;margin:0 auto;padding:1.5rem 1.25rem 4rem}
h1{font-size:1.6rem;margin:.3rem 0 1rem}h2{font-size:1.05rem;margin:1.8rem 0 .3rem;padding-top:.8rem;border-top:1px solid var(--line);letter-spacing:.02em}
a{color:var(--accent)}nav{display:flex;justify-content:space-between;gap:1rem;font-size:.95rem}p{margin:.4rem 0}
</style>
</head>
<body>
<main>
<nav><a href="./">${esc(t('page.back'))}</a><a href="quellen.${esc(otherLang)}.html" hreflang="${esc(otherLang)}" lang="${esc(otherLang)}">${esc(t('page.otherLang'))}</a></nav>
<h1>${esc(t('page.title'))}</h1>
<p style="color:var(--muted)">${esc(title)}</p>
${body}
</main>
<script>/* optional: ?ui=light|dark wie im Viewer */var u=new URLSearchParams(location.search).get('ui');if(u==='light'||u==='dark')document.documentElement.dataset.ui=u;</script>
</body>
</html>
`;
}
