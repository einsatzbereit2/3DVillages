// Bericht: Wie kreuzen Bäche die Straßen und Gleise laut OSM?
//   npm run crossings        → Bildschirm + data/<ort>/crossings.txt
// Zeigt je Kreuzung die Einordnung (Brücke, Rohr/Durchlass, Furt, widersprüchlich, ungeklärt) mit OSM-Links.
// „ungeklärt“ heißt: OSM sagt nichts dazu; das Modell lässt den Bach dort unter der Straße durchlaufen.
import fs from 'node:fs';
import { loadPlace } from './lib/place.mjs';
import { makeProjection } from './lib/geo.mjs';
import { findCrossings } from './lib/crossings.mjs';

const place = loadPlace();
const rawPath = `${place.raw}/osm.json`;
if (!fs.existsSync(rawPath)) { console.error(`Datei fehlt: ${rawPath}  (erst: npm run fetch)`); process.exit(1); }
const raw = JSON.parse(fs.readFileSync(rawPath, 'utf8'));
const P = makeProjection(place.cfg.bbox);
const list = findCrossings(raw.elements, (la, lo) => P.project(la, lo));

const NAMES = {
  bridge: 'Brücke (Straße/Gleis liegt oben)', culvert: 'Rohr/Durchlass (Bach liegt unten)', ford: 'Furt (Wasser über der Straße)',
  layers: 'unterschiedliche layer, aber kein Bauwerk getaggt', 'unclear-shared': 'ungeklärt, gemeinsamer Knoten (Furt oder Kartierlücke?)', unclear: 'ungeklärt, Linien kreuzen sich nur',
};
const out = [`Kreuzungen Bach × Straße/Gleis in ${place.id}: ${list.length}`, ''];
for (const k of Object.keys(NAMES)) {
  const items = list.filter((c) => c.kind === k);
  out.push(`${NAMES[k]}: ${items.length}`);
}
out.push('', 'Einzelne Kreuzungen (zuerst die ungeklärten):');
const order = Object.keys(NAMES).reverse();
for (const c of [...list].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))) {
  const t = (w) => `${w.tags.highway || w.tags.railway || w.tags.waterway}${w.tags.name ? ' „' + w.tags.name + '“' : ''}`;
  out.push(`- [${c.kind}] ${t(c.other)} × ${t(c.water)} bei (${c.x.toFixed(0)}, ${c.z.toFixed(0)})`,
    `    https://www.openstreetmap.org/way/${c.other.id}   https://www.openstreetmap.org/way/${c.water.id}`);
}
const text = out.join('\n') + '\n';
console.log(text);
fs.writeFileSync(`data/${place.id}/crossings.txt`, text);
