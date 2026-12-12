// Gemeinsamer Rahmen der statischen Seiten „Neuigkeiten“ und „Quellen & Hinweise“:
// Kopfbereich mit kleiner Ortssilhouette, Reiter zwischen den Seiten, Sprachwechsel, Fußzeile mit Pflichtangabe.
// Reine Funktion, ohne JavaScript lesbar, keine Schriften oder Bilder von außen, Hell/Dunkel und Druck.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Liniensymbol im 24er-Raster (gleicher Strich wie im Modell). */
export const lineIcon = (paths, size = 22) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const PAGE_ICONS = {
  news: '<path d="M4 6h12v13H6a2 2 0 0 1-2-2z"/><path d="M16 9h4v8a2 2 0 0 1-2 2h-2"/><path d="M7 10h6M7 13h6M7 16h4"/>',
  sources: '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z"/><path d="M12 11v6"/><circle cx="12" cy="7.500" r=".6"/>',
  data: '<ellipse cx="12" cy="6" rx="7" ry="2.500"/><path d="M5 6v6c0 1.400 3.100 2.500 7 2.500s7-1.100 7-2.500V6"/><path d="M5 12v6c0 1.400 3.100 2.500 7 2.500s7-1.100 7-2.500v-6"/>',
  notes: '<path d="M12 3l9 16H3z"/><path d="M12 10v4"/><circle cx="12" cy="16.800" r=".6"/>',
  stand: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  software: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.500 6l-3 12"/>',
  legal: '<path d="M12 4v16M6 20h12M5 8h14"/><path d="M5 8l-2.500 6a2.500 2.500 0 0 0 5 0zM19 8l-2.500 6a2.500 2.500 0 0 0 5 0z"/>',
  intern: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
};

/** Kleine Ortssilhouette (Häuser, Bäume, Kirchturm), deterministisch erzeugt – jedes Mal gleich, nichts wird geladen. */
export function skyline(width = 1200, height = 90) {
  let seed = 2333;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const parts = [];
  const ground = height - 6;
  let x = -10, church = false;
  while (x < width + 10) {
    const r = rnd();
    if (!church && x > width * 0.6) { // Kirche (einmal)
      church = true;
      const w = 30, h = 26, tw = 14;
      parts.push(`<rect class="h" x="${x}" y="${ground - h}" width="${w}" height="${h}"/><path class="r" d="M${x - 3} ${ground - h}L${x + w / 2} ${ground - h - 14}L${x + w + 3} ${ground - h}z"/>`);
      parts.push(`<rect class="h" x="${x + w}" y="${ground - 58}" width="${tw}" height="58"/><path class="r" d="M${x + w - 1} ${ground - 58}L${x + w + tw / 2} ${ground - 84}L${x + w + tw + 1} ${ground - 58}z"/>`);
      x += w + tw + 14; continue;
    }
    if (r < 0.32) { // Baum
      const s = 7 + rnd() * 7;
      parts.push(`<rect class="s" x="${(x + s - 1).toFixed(1)}" y="${(ground - s * 0.9).toFixed(1)}" width="2" height="${(s * 0.9).toFixed(1)}"/><circle class="t" cx="${(x + s).toFixed(1)}" cy="${(ground - s * 1.4).toFixed(1)}" r="${s.toFixed(1)}"/>`);
      x += s * 2 + 4 + rnd() * 8; continue;
    }
    const w = 18 + rnd() * 22, h = 10 + rnd() * 16, rh = 7 + rnd() * 8; // Haus mit Satteldach
    parts.push(`<rect class="h" x="${x.toFixed(1)}" y="${(ground - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}"/><path class="r" d="M${(x - 2).toFixed(1)} ${(ground - h).toFixed(1)}L${(x + w / 2).toFixed(1)} ${(ground - h - rh).toFixed(1)}L${(x + w + 2).toFixed(1)} ${(ground - h).toFixed(1)}z"/>`);
    if (w > 26) parts.push(`<rect class="w" x="${(x + w * 0.3).toFixed(1)}" y="${(ground - h * 0.65).toFixed(1)}" width="4" height="5"/><rect class="w" x="${(x + w * 0.62).toFixed(1)}" y="${(ground - h * 0.65).toFixed(1)}" width="4" height="5"/>`);
    x += w + 3 + rnd() * 10;
  }
  return `<svg class="skyline" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">${parts.join('')}<rect class="g" x="0" y="${ground}" width="${width}" height="${height - ground}"/></svg>`;
}

const CSS = `
:root{--bg:#f6f2e6;--paper:#fffdf6;--ink:#2b2a26;--muted:#645d4f;--line:#ddd5bf;--accent:#b23a24;--accent-ink:#fff;--soft:#f3e3d6;--hero:#ece2c9;
--house:#fbf6ea;--roof:#c2553c;--tree:#8aa860;--stem:#7b6a52;--win:#e3c98a;color-scheme:light}
:root[data-ui="dark"]{--bg:#1b1a17;--paper:#24221e;--ink:#ece8dc;--muted:#a9a292;--line:#3a382f;--accent:#e2664d;--accent-ink:#1b1a17;--soft:#3a2a24;--hero:#2a2722;
--house:#3a372f;--roof:#a5432f;--tree:#4f6b3a;--stem:#4a4036;--win:#e8b765;color-scheme:dark}
@media (prefers-color-scheme:dark){:root[data-ui="auto"]{--bg:#1b1a17;--paper:#24221e;--ink:#ece8dc;--muted:#a9a292;--line:#3a382f;--accent:#e2664d;--accent-ink:#1b1a17;--soft:#3a2a24;--hero:#2a2722;
--house:#3a372f;--roof:#a5432f;--tree:#4f6b3a;--stem:#4a4036;--win:#e8b765;color-scheme:dark}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.65 ui-rounded,"SF Pro Rounded","Segoe UI",system-ui,sans-serif;-webkit-text-size-adjust:100%}
a{color:var(--accent);text-underline-offset:.18em}a:hover{text-decoration-thickness:2px}
:focus-visible{outline:2px solid var(--accent);outline-offset:3px;border-radius:6px}
.wrap{max-width:48rem;margin:0 auto;padding:0 1.25rem}
.skip{position:absolute;left:-999px}.skip:focus{left:1rem;top:1rem;z-index:9;background:var(--paper);padding:.4rem .8rem;border-radius:99px}
/* Kopf */
.hero{position:relative;background:linear-gradient(180deg,var(--hero),var(--bg));padding-top:1rem;overflow:hidden}
.top{display:flex;align-items:center;gap:.6rem;flex-wrap:wrap}.top .sp{flex:1}
.pill{display:inline-flex;align-items:center;gap:.4rem;padding:.42rem .95rem;border:1px solid var(--line);border-radius:99px;background:var(--paper);color:var(--ink);text-decoration:none;font-size:.9rem;font-weight:600;line-height:1.2}
.pill:hover{border-color:var(--accent);color:var(--accent)}
.brand{margin:1.6rem 0 .2rem;color:var(--muted);font-size:.85rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase}
h1{display:flex;align-items:center;gap:.7rem;font-size:clamp(1.7rem,4.5vw,2.3rem);line-height:1.15;margin:0 0 .4rem;letter-spacing:-.01em}
.hico{display:grid;place-items:center;flex:none;width:2.9rem;height:2.9rem;border-radius:14px;background:var(--accent);color:var(--accent-ink)}
.lead{margin:0 0 1.1rem;color:var(--muted);font-size:1.05rem;max-width:36rem}
.tabs{display:flex;gap:.3rem;margin-bottom:.2rem;position:relative;z-index:1}
.tabs a{padding:.45rem .9rem;border-radius:99px;color:var(--muted);text-decoration:none;font-weight:600;font-size:.92rem}
.tabs a:hover{color:var(--ink);background:color-mix(in srgb,var(--paper) 70%,transparent)}
.tabs a[aria-current="page"]{background:var(--ink);color:var(--bg)}
.skyline{display:block;width:100%;height:78px;margin-top:-.6rem}
.skyline .h{fill:var(--house);stroke:var(--line);stroke-width:1}.skyline .r{fill:var(--roof)}.skyline .t{fill:var(--tree)}.skyline .s{fill:var(--stem)}.skyline .w{fill:var(--win);opacity:.8}.skyline .g{fill:var(--line)}
main{padding-top:2.2rem;padding-bottom:3rem}
/* Karten und Abschnitte */
.card{background:var(--paper);border:1px solid var(--line);border-radius:16px;padding:1.1rem 1.3rem;box-shadow:0 1px 0 rgba(0,0,0,.03),0 6px 20px -14px rgba(60,40,20,.35)}
.card p{margin:.45rem 0}.card ul{margin:.45rem 0;padding-left:1.25rem}.card li{margin:.2rem 0}.card li::marker{color:var(--accent)}
.card h4{font-size:1rem;margin:1rem 0 .2rem}
.sec{display:grid;grid-template-columns:2.6rem 1fr;gap:.9rem;margin:0 0 1.1rem}
.sec h2{font-size:1.15rem;margin:0 0 .3rem}
.ico{display:grid;place-items:center;width:2.6rem;height:2.6rem;border-radius:50%;background:var(--soft);color:var(--accent)}
/* Zeitleiste der Neuigkeiten */
.day{position:relative;margin:0 0 1.6rem}
.daylabel{position:sticky;top:0;z-index:2;display:inline-block;margin:0 0 .8rem;padding:.25rem .8rem;border-radius:99px;background:var(--bg);border:1px solid var(--line);color:var(--muted);font-size:.82rem;font-weight:700;letter-spacing:.03em}
.entry{position:relative;display:grid;grid-template-columns:2.6rem 1fr;gap:.9rem;margin:0 0 1rem;scroll-margin-top:3rem}
.entry::before{content:"";position:absolute;left:1.3rem;top:2.8rem;bottom:-1.1rem;width:2px;background:var(--line);transform:translateX(-1px)}
.day .entry:last-child::before{display:none}
.entry .ico{position:relative;z-index:1;background:var(--accent);color:var(--accent-ink);box-shadow:0 0 0 4px var(--bg)}
.entry h3{font-size:1.2rem;line-height:1.3;margin:.05rem 0 .35rem}.entry h3 a{color:inherit;text-decoration:none}.entry h3 a:hover{color:var(--accent)}
.badge{display:inline-block;vertical-align:.15em;margin-left:.45rem;padding:.08rem .55rem;border-radius:99px;background:var(--accent);color:var(--accent-ink);font-size:.7rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase}
.entry:target .card{border-color:var(--accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 25%,transparent)}
.note{color:var(--muted);font-style:italic;font-size:.92rem}
a.try{display:inline-flex;align-items:center;gap:.35rem;margin:.15rem 0;padding:.3rem .85rem;border-radius:99px;background:var(--soft);color:var(--accent);font-weight:700;font-size:.9rem;text-decoration:none}
a.try::after{content:"→"}a.try:hover{background:var(--accent);color:var(--accent-ink)}
/* Fuß */
.foot{padding-top:1.2rem;padding-bottom:2.5rem;border-top:1px solid var(--line);color:var(--muted);font-size:.85rem}
.foot a{color:inherit}
@media (max-width:560px){.wrap{padding:0 1rem}.card{padding:.95rem 1rem}.sec,.entry{grid-template-columns:2.2rem 1fr;gap:.7rem}.ico{width:2.2rem;height:2.2rem}.entry::before{left:1.1rem}.hico{width:2.5rem;height:2.5rem}}
@media (pointer:coarse){.pill,.tabs a{min-height:44px}}
@media (prefers-reduced-motion:no-preference){.pill,.tabs a,a.try{transition:background .15s,color .15s,border-color .15s}}
@media print{:root,:root[data-ui]{--bg:#fff;--paper:#fff;--ink:#000;--muted:#333;--line:#999;--accent:#000;--accent-ink:#fff;--soft:#eee;--hero:#fff}
.top,.tabs,.skyline,.skip{display:none}.card{box-shadow:none;break-inside:avoid}.daylabel{position:static}.entry::before{display:none}}
`;

/**
 * @param o { lang, otherLang, mode, page: 'news'|'sources', site (Ortstitel), heading, lead, body (HTML), t (Übersetzer) }
 */
export function renderShell({ lang, otherLang, mode, page, site, heading, lead, body, t }) {
  const file = page === 'news' ? 'neues' : 'quellen';
  const tab = (p, f, label) => `<a href="${f}.${esc(lang)}.html"${p === page ? ' aria-current="page"' : ''}>${esc(label)}</a>`;
  return `<!doctype html>
<html lang="${esc(lang)}" data-ui="auto">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="robots" content="${mode === 'feuerwehr' ? 'noindex, nofollow' : 'index, follow'}">
<title>${esc(heading)} – ${esc(site)}</title>
<style>${CSS}</style>
</head>
<body>
<a class="skip" href="#inhalt">${esc(t('page.skip'))}</a>
<header class="hero">
<div class="wrap">
<nav class="top" aria-label="${esc(t('page.nav'))}"><a class="pill" href="./">${esc(t('page.back'))}</a><span class="sp"></span><a class="pill" href="${file}.${esc(otherLang)}.html" hreflang="${esc(otherLang)}" lang="${esc(otherLang)}">${esc(t('page.otherLang'))}</a></nav>
<p class="brand">${esc(site)}</p>
<h1><span class="hico">${lineIcon(PAGE_ICONS[page], 24)}</span>${esc(heading)}</h1>
${lead ? `<p class="lead">${esc(lead)}</p>` : ''}
<nav class="tabs" aria-label="${esc(t('page.pages'))}">${tab('news', 'neues', t('news.title'))}${tab('sources', 'quellen', t('page.title'))}</nav>
</div>
${skyline()}
</header>
<main id="inhalt" class="wrap">
${body}
</main>
<footer class="wrap foot"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">${esc(t('ui.credit.osm'))}</a> · <a href="./">${esc(site)}</a></footer>
<script>/* optional: ?ui=light|dark wie im Viewer */var u=new URLSearchParams(location.search).get('ui');if(u==='light'||u==='dark')document.documentElement.dataset.ui=u;</script>
</body>
</html>
`;
}
