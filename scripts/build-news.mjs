// Schreibt neues.<sprache>.html (Neuigkeiten) und news.<sprache>.json (neueste 3 für die Seitenleiste) in den Build-Ordner. Aufruf: node scripts/build-news.mjs gemeinde|feuerwehr [--place=…]
// Die Artikel stehen in news/*.md (Anleitung: news/README.md). Jede Variante bekommt nur die Artikel, die für sie freigegeben sind.
import fs from 'node:fs';
import { loadPlace } from './lib/place.mjs';
import { loadNews, selectNews, renderNewsPage, newsSummary } from './lib/news.mjs';
import { pickLang } from './lib/sources-page.mjs';

const mode = process.argv.find((a) => a === 'gemeinde' || a === 'feuerwehr');
if (!mode) { console.error('Aufruf: node scripts/build-news.mjs gemeinde|feuerwehr'); process.exit(1); }
const place = loadPlace();
const outDir = process.env.OUT_DIR || `${place.dist}/${mode}`; // OUT_DIR: Entwicklungsserver (vite.config.js)
if (process.env.OUT_DIR) fs.mkdirSync(outDir, { recursive: true });
if (!fs.existsSync(outDir)) { console.error(`${outDir} existiert nicht. Erst den Viewer bauen.`); process.exit(1); }

let items;
try { items = loadNews('news'); } catch (e) { console.error(`✖ Neuigkeiten: ${e.message}`); process.exit(1); }

const read = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {});
const langs = fs.readdirSync('src/locales').filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
let count = 0;
for (const lang of langs) {
  const other = langs.find((l) => l !== lang) || lang;
  const sel = selectNews(items, { mode, place: place.id, lang });
  count = sel.length;
  const html = renderNewsPage({
    lang, otherLang: other, mode, items: sel,
    title: pickLang((place.cfg[mode] || {}).title, lang) || place.cfg.name,
    dict: read(`src/locales/${lang}.json`),
  });
  fs.writeFileSync(`${outDir}/neues.${lang}.html`, html);
  fs.writeFileSync(`${outDir}/news.${lang}.json`, JSON.stringify(newsSummary(sel))); // Kurzliste für die Seitenleiste
}
console.log(`Neuigkeiten (${langs.join(', ')}, ${count} Artikel) → ${outDir}`);
