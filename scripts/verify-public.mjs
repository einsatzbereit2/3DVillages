// Sicherheitsnetz: bricht den Build ab, falls interne Feuerwehr-Daten im öffentlichen Paket gelandet sind.
import fs from 'node:fs';
import path from 'node:path';
import { loadPlace } from './lib/place.mjs';

const dir = `${loadPlace().dist}/gemeinde`;
const FORBIDDEN_NAMES = ['feuerwehr.json'];
const FORBIDDEN_TEXT = [/hydrant/i, /feuerwehr\.json/i, /INTERN\s*[–-]\s*Feuerwehr/i];
const problems = [];

function walk(d) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) { walk(p); continue; }
    if (FORBIDDEN_NAMES.includes(f.name)) problems.push(`Verbotene Datei: ${p}`);
    if (/\.(js|json|html|css|csv|txt|map)$/.test(f.name)) {
      const text = fs.readFileSync(p, 'utf8');
      for (const re of FORBIDDEN_TEXT) if (re.test(text)) problems.push(`${p} enthält ${re}`);
    }
  }
}
if (!fs.existsSync(dir)) { console.error(`${dir} existiert nicht`); process.exit(1); }
walk(dir);
if (problems.length) {
  console.error('\n✖ Öffentlicher Build enthält interne Inhalte:\n  ' + problems.join('\n  '));
  process.exit(1);
}
console.log('✔ Öffentlicher Build ist frei von Feuerwehr-Daten.');
