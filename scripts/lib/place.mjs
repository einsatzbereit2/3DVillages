// Wählt den Ort: --place=<id> oder Umgebungsvariable PLACE, sonst "leopoldsdorf".
// Jeder Ort liegt unter places/<id>/place.json, seine Daten unter data/<id>/{raw,out,internal-src}.
import fs from 'node:fs';

export function placeId() {
  const a = process.argv.find((x) => x.startsWith('--place='));
  return a ? a.slice(8) : process.env.PLACE || 'leopoldsdorf';
}

export function loadPlace() {
  const id = placeId();
  const file = `places/${id}/place.json`;
  if (!fs.existsSync(file)) {
    const known = fs.existsSync('places') ? fs.readdirSync('places').join(', ') : '(keine)';
    console.error(`Ort "${id}" nicht gefunden (${file} fehlt). Vorhandene Orte: ${known}`);
    process.exit(1);
  }
  // Altes Layout (data/raw, data/internal-src) erkennen und Umzug erklären
  const legacy = ['raw', 'internal-src'].filter((d) => fs.existsSync(`data/${d}`));
  if (legacy.length && !fs.existsSync(`data/${id}`)) {
    console.error(
      `Die Daten liegen noch im alten Layout (data/${legacy.join(', data/')}).\n` +
      `Einmalig umziehen:\n  mkdir -p data/${id}\n` + legacy.map((d) => `  mv data/${d} data/${id}/${d}`).join('\n') + '\n  rm -rf data/out\n' +
      'Danach: npm run data'
    );
    process.exit(1);
  }
  const cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
  return {
    id, cfg,
    raw: `data/${id}/raw`,
    out: `data/${id}/out`,
    internal: `data/${id}/internal-src`,
    dist: `dist/${id}`,
  };
}

// erstes Argument, das kein Schalter ist (für import-geojson)
export const positional = () => process.argv.slice(2).find((a) => !a.startsWith('--'));
