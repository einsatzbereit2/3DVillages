// Schreibt quellen.<sprache>.html in den Build-Ordner. Aufruf: node scripts/build-sources.mjs gemeinde|feuerwehr [--place=…]
import fs from 'node:fs';
import { loadPlace } from './lib/place.mjs';
import { renderSourcesPage } from './lib/sources-page.mjs';

const mode = process.argv.find((a) => a === 'gemeinde' || a === 'feuerwehr');
if (!mode) { console.error('Aufruf: node scripts/build-sources.mjs gemeinde|feuerwehr'); process.exit(1); }
const place = loadPlace();
const outDir = process.env.OUT_DIR || `${place.dist}/${mode}`; // OUT_DIR: Entwicklungsserver (vite.config.js)
if (process.env.OUT_DIR) fs.mkdirSync(outDir, { recursive: true });
const scene = JSON.parse(fs.readFileSync(`${place.out}/${mode}/data/scene.json`, 'utf8'));
const read = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {});
const langs = fs.readdirSync('src/locales').filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
for (const lang of langs) {
  const other = langs.find((l) => l !== lang) || lang;
  const html = renderSourcesPage({
    lang, otherLang: other, mode, place: place.cfg, scene,
    dict: read(`src/locales/${lang}.json`),
    fwDict: mode === 'feuerwehr' ? read(`src/feuerwehr/locales/${lang}.json`) : {},
    ui: (place.cfg[mode] || {}).ui || {},
  });
  fs.writeFileSync(`${outDir}/quellen.${lang}.html`, html);
}
console.log(`Quellenseiten (${langs.join(', ')}) → ${outDir}`);
