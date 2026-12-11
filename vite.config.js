// Zwei getrennte Builds aus einem Code, für einen wählbaren Ort (PLACE=<id>, Standard: leopoldsdorf):
//   vite build --mode gemeinde   → dist/<ort>/gemeinde   (öffentlich, nur data/<ort>/out/gemeinde)
//   vite build --mode feuerwehr  → dist/<ort>/feuerwehr  (intern, mit Hydranten-Daten)
// publicDir ist je Modus ein eigener Ordner, daher gelangen interne Daten nie ins öffentliche Paket.
// Der Client bekommt nur die Ortsangaben seines eigenen Modus (__PLACE__), nie die des anderen.
import { defineConfig } from 'vite';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const m = mode === 'feuerwehr' ? 'feuerwehr' : 'gemeinde';
  const id = process.env.PLACE || 'leopoldsdorf';
  const file = path.join(here, 'places', id, 'place.json');
  if (!fs.existsSync(file)) throw new Error(`Ort "${id}" nicht gefunden: ${file}`);
  const cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
  const own = cfg[m] || {};
  const place = { id: cfg.id, name: cfg.name, plz: cfg.plz, title: own.title || cfg.name, subtitle: own.subtitle || '', theme: own.theme, ui: own.ui || {} };
  return {
    root: path.join(here, 'src', m),
    base: './',
    publicDir: path.join(here, 'data', id, 'out', m),
    define: { __PLACE__: JSON.stringify(place) },
    plugins: [{
      name: 'place-html',
      transformIndexHtml: (html) => html
        .replaceAll('%PLACE_TITLE%', typeof place.title === 'object' ? place.title.de : place.title).replaceAll('%PLACE_NAME%', place.name).replaceAll('%PLACE_PLZ%', cfg.plz || ''),
    }],
    build: {
      outDir: path.join(here, 'dist', id, m),
      emptyOutDir: true,
      target: 'es2022',
      chunkSizeWarningLimit: 1500,
    },
    server: { host: true, fs: { allow: [here] } },
  };
});
