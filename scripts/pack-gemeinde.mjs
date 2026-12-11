// Packt die öffentliche Gemeinde-Variante für den Webspace: dist/<ort>-gemeinde.zip (Inhalt direkt im Stammverzeichnis).
// Aufruf nach `npm run build:gemeinde`; npm run pack:gemeinde macht beides.
// Sicherheit: nur dist/<ort>/gemeinde wird gepackt, nie die Feuerwehr-Variante. Die Prüfung verify-public läuft vorher.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ort = process.argv[2] || 'leopoldsdorf';
const dir = path.resolve('dist', ort, 'gemeinde');
if (!fs.existsSync(path.join(dir, 'index.html'))) { console.error(`Nichts zu packen: ${dir}/index.html fehlt. Erst „npm run build:gemeinde“ ausführen.`); process.exit(1); }
const out = path.resolve('dist', `${ort}-gemeinde.zip`);
fs.rmSync(out, { force: true });
const r = spawnSync('zip', ['-r', '-q', '-X', out, '.'], { cwd: dir, stdio: 'inherit' });
if (r.error || r.status !== 0) { console.error('„zip“ fehlt oder ist fehlgeschlagen (Linux: sudo apt install zip). Alternativ den Ordner direkt hochladen.'); process.exit(1); }
const files = spawnSync('unzip', ['-Z1', out], { encoding: 'utf8' }).stdout?.trim().split('\n') || [];
if (files.some((f) => /feuerwehr|hydrant/i.test(f))) { fs.rmSync(out); console.error('Abbruch: Paket enthält interne Dateinamen.'); process.exit(1); }
console.log(`Paket: ${out} (${(fs.statSync(out).size / 1024).toFixed(0)} KB, ${files.length} Dateien)`);
