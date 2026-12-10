// Holt für die BBox des Orts nur den benötigten Ausschnitt aus den BEV-Höhenrastern (Cloud-Optimized GeoTIFF)
// und schreibt  data/<ort>/raw/dtm.tif  (Gelände)  und  data/<ort>/raw/dsm.tif  (Oberfläche, mit Gebäuden/Bäumen).
// Benötigt GDAL (gdalwarp):  sudo apt install gdal-bin
// Die Kachel-URLs stehen in places/<ort>/place.json unter "heights": { "dtm": [...], "dsm": [...] }.
//   npm run heights            (oder: npm run heights -- --place=<ort>)
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { loadPlace } from './lib/place.mjs';

const place = loadPlace();
const H = place.cfg.heights;
if (!H?.dtm?.length || !H?.dsm?.length) {
  console.error(`In places/${place.id}/place.json fehlt "heights": { "dtm": [URLs], "dsm": [URLs] }.`);
  process.exit(1);
}
if (spawnSync('gdalwarp', ['--version'], { encoding: 'utf8' }).status !== 0) {
  console.error('gdalwarp nicht gefunden. Installation:  sudo apt install gdal-bin');
  process.exit(1);
}
// ein wenig Rand um die BBox, damit auch Randgebäude Werte haben
const m = 0.0006;
const { south, west, north, east } = place.cfg.bbox;
fs.mkdirSync(place.raw, { recursive: true });

for (const [kind, urls] of [['dtm', H.dtm], ['dsm', H.dsm]]) {
  const out = `${place.raw}/${kind}.tif`;
  console.log(`\n${kind.toUpperCase()}: ${urls.length} Kachel(n) → ${out}`);
  const args = [
    '-overwrite', '-te_srs', 'EPSG:4326', '-te', String(west - m), String(south - m), String(east + m), String(north + m),
    '-t_srs', 'EPSG:3035', '-tr', '1', '1', '-r', 'near', '-ot', 'Float32', '-dstnodata', '-9999',
    '-co', 'COMPRESS=DEFLATE', '-co', 'TILED=YES',
    ...urls.map((u) => `/vsicurl/${u}`), out,
  ];
  const r = spawnSync('gdalwarp', args, {
    stdio: 'inherit',
    env: { ...process.env, GDAL_DISABLE_READDIR_ON_OPEN: 'EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS: '.tif', GDAL_HTTP_MAX_RETRY: '3', GDAL_HTTP_RETRY_DELAY: '3' },
  });
  if (r.status !== 0) { console.error(`\ngdalwarp für ${kind} fehlgeschlagen. Sind die URLs erreichbar? (curl -I <url>)`); process.exit(1); }
}
console.log('\nFertig. Nächster Schritt: npm run data   (berechnet Gebäudehöhen aus DSM − DTM)');
