// Zwei getrennte Builds aus einem Code, für einen wählbaren Ort (PLACE=<id>, Standard: leopoldsdorf):
//   vite build --mode gemeinde   → dist/<ort>/gemeinde   (öffentlich, nur data/<ort>/out/gemeinde)
//   vite build --mode feuerwehr  → dist/<ort>/feuerwehr  (intern, mit Hydranten-Daten)
// publicDir ist je Modus ein eigener Ordner, daher gelangen interne Daten nie ins öffentliche Paket.
// Der Client bekommt nur die Ortsangaben seines eigenen Modus (__PLACE__), nie die des anderen.
import { defineConfig } from 'vite';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { parseEvents, forVariant } from './src/core/events.js';

const here = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const m = mode === 'feuerwehr' ? 'feuerwehr' : 'gemeinde';
  const id = process.env.PLACE || 'leopoldsdorf';
  const file = path.join(here, 'places', id, 'place.json');
  if (!fs.existsSync(file)) throw new Error(`Ort "${id}" nicht gefunden: ${file}`);
  const cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
  const own = cfg[m] || {};
  // Ereignisse mit Zeitraum (places/<ort>/events.json, optional). Fehler brechen den Build mit einer deutschen Meldung ab.
  const evFile = path.join(here, 'places', id, 'events.json');
  let events = [];
  if (fs.existsSync(evFile)) {
    const parsed = parseEvents(JSON.parse(fs.readFileSync(evFile, 'utf8')), cfg.bbox);
    if (parsed.errors.length) throw new Error('\n' + parsed.errors.join('\n'));
    events = forVariant(parsed.events, m);
  }
  const place = { events, id: cfg.id, name: cfg.name, plz: cfg.plz, title: own.title || cfg.name, subtitle: own.subtitle || '', theme: own.theme, ui: own.ui || {}, render: { ...(cfg.render || {}), ...(own.render || {}) } };
  return {
    root: path.join(here, 'src', m),
    base: './',
    publicDir: path.join(here, 'data', id, 'out', m),
    define: { __PLACE__: JSON.stringify(place) },
    plugins: [{
      // Entwicklungsserver: Neuigkeiten- und Quellenseiten gibt es sonst nur im Build; hier werden sie bei Bedarf frisch erzeugt.
      name: 'static-pages-dev',
      configureServer(server) {
        const cache = path.join(here, 'node_modules', '.cache', 'leo-pages', id, m);
        server.middlewares.use((req, res, next) => {
          const name = (req.url || '').split('?')[0].replace(/^\//, '');
          if (!/^(neues|quellen)\.[a-z]{2}\.html$|^news\.[a-z]{2}\.json$/.test(name)) return next();
          try {
            for (const s of ['build-sources', 'build-news']) execFileSync('node', [`scripts/${s}.mjs`, m], { cwd: here, env: { ...process.env, PLACE: id, OUT_DIR: cache }, stdio: 'pipe' });
            const f = path.join(cache, name);
            if (!fs.existsSync(f)) return next();
            res.setHeader('Content-Type', name.endsWith('.json') ? 'application/json' : 'text/html; charset=utf-8');
            res.end(fs.readFileSync(f));
          } catch (e) { next(e); }
        });
      },
    }, {
      // Entwicklungsserver: Änderungen an events.json oder place.json sofort übernehmen (Neustart), sonst erst nach Strg+C
      name: 'place-config-watch',
      configureServer(server) {
        const files = [evFile, path.join(here, 'places', id, 'place.json')];
        server.watcher.add(files);
        server.watcher.on('change', (f) => { if (files.includes(path.resolve(f))) server.restart(); });
      },
    }, {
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
