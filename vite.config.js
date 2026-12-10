// Zwei getrennte Builds aus einem Code:
//   vite build --mode gemeinde   → dist/gemeinde   (öffentlich, nur data/out/gemeinde)
//   vite build --mode feuerwehr  → dist/feuerwehr  (intern, mit Hydranten-Daten)
// publicDir ist je Modus ein eigener Ordner, daher gelangen interne Daten nie ins öffentliche Paket.
import { defineConfig } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const m = mode === 'feuerwehr' ? 'feuerwehr' : 'gemeinde';
  return {
    root: path.join(here, 'src', m),
    base: './',
    publicDir: path.join(here, 'data', 'out', m),
    build: {
      outDir: path.join(here, 'dist', m),
      emptyOutDir: true,
      target: 'es2022',
      chunkSizeWarningLimit: 1500,
    },
    server: { host: true, fs: { allow: [here] } },
  };
});
