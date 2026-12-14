// Übersicht der Ereignisse eines Orts: npm run events  (PLACE=<ort>, Standard leopoldsdorf; DATUM=2026-12-31T23:59 zum Ausprobieren)
// Prüft places/<ort>/events.json wie der Build und zeigt, was gerade läuft, was kommt und was vorbei ist.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEvents, wallMinutes, formatWall } from '../src/core/events.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const id = process.env.PLACE || 'leopoldsdorf';
const place = JSON.parse(fs.readFileSync(path.join(root, 'places', id, 'place.json'), 'utf8'));
const file = path.join(root, 'places', id, 'events.json');
if (!fs.existsSync(file)) { console.log(`Keine Ereignisse für ${place.name} (${file} fehlt).`); process.exit(0); }
const { events, errors } = parseEvents(JSON.parse(fs.readFileSync(file, 'utf8')), place.bbox);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }

// „Jetzt“ als Wanduhr in Österreich (oder DATUM=…)
const vienna = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Vienna', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).replace(' ', 'T');
const nowStr = process.env.DATUM || vienna;
const now = wallMinutes(nowStr);
if (Number.isNaN(now)) { console.error(`DATUM=${nowStr} ist ungültig. Form: 2026-12-31T23:59`); process.exit(1); }

const row = (e) => `  ${e.id.padEnd(22)} ${e.modul.padEnd(11)} ${formatWall(e.from).replace('T', ' ')} – ${formatWall(e.to).replace('T', ' ')}  [${e.varianten.join(', ')}]`;
const groups = [
  ['Läuft jetzt', events.filter((e) => now >= e.from && now <= e.to)],
  ['Kommt noch', events.filter((e) => now < e.from).sort((a, b) => a.from - b.from)],
  ['Vorbei', events.filter((e) => now > e.to)],
];
console.log(`Ereignisse ${place.name} – Stand ${nowStr.replace('T', ' ')} (Wanduhr Österreich)\n`);
for (const [title, list] of groups) { console.log(`${title} (${list.length})`); list.forEach((e) => console.log(row(e))); console.log(''); }
