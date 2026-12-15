// Prüft die Form von scene.json (Vertrag zwischen Datenaufbereitung und Viewer).
// Wird von build-data.mjs nach dem Schreiben und von den Tests benutzt. Liefert eine Liste von Fehlertexten.
import { profileCount, polyLength } from '../../src/core/profile.js';
export function validateScene(s) {
  const err = [];
  const need = (cond, msg) => { if (!cond) err.push(msg); };
  const arr = (k) => { need(Array.isArray(s[k]), `${k}: Liste erwartet`); return Array.isArray(s[k]) ? s[k] : []; };

  need(s && s.v === 1, 'v muss 1 sein');
  const b = s.bounds || {};
  need([b.minX, b.maxX, b.minZ, b.maxZ].every(Number.isFinite) && b.minX < b.maxX && b.minZ < b.maxZ, 'bounds ungültig');
  for (const bd of arr('buildings')) {
    if (!Array.isArray(bd.p) || bd.p.length < 6 || bd.p.length % 2) { err.push(`Gebäude ${bd.i}: Grundriss ungültig`); break; }
    if (!(bd.h > 0)) { err.push(`Gebäude ${bd.i}: Höhe fehlt`); break; }
  }
  for (const k of ['bridges', 'tunnels', 'portals', 'culvertMouths', 'crossings']) if (s[k] !== undefined) arr(k);
  for (const k of ['roads', 'rails', 'waterways', 'trees', 'lamps', 'pois', 'places']) arr(k);
  need(s.land && typeof s.land === 'object', 'land fehlt');
  for (const p of s.pois || []) if (!(Number.isFinite(p.x) && Number.isFinite(p.z) && typeof p.k === 'string') || (p.c !== undefined && !/^#[0-9a-fA-F]{6}$/.test(p.c)) || (p.h !== undefined && !(p.h >= 0))) { err.push('pois: ungültiger Eintrag'); break; }
  for (const t of s.trees || []) if (!(t.length >= 2 && Number.isFinite(t[0]) && Number.isFinite(t[1]))) { err.push('trees: ungültiger Eintrag'); break; }
  // Höhenprofile (Etappe 55): road.h = Ganzzahlen (cm), Anzahl passend zur Länge und zu profileStep
  const withH = ['roads', 'bridges', 'tunnels'].flatMap((k) => (Array.isArray(s[k]) ? s[k] : [])).filter((r) => r.h !== undefined);
  if (withH.length) {
    need(s.profileStep > 0, 'profileStep fehlt');
    for (const r of withH) {
      if (!Array.isArray(r.h) || !r.h.every(Number.isInteger) || r.h.length !== profileCount(polyLength(r.p || []), s.profileStep)) { err.push('Höhenprofil (h) ungültig'); break; }
    }
  }
  // Kleine Dinge (Etappe 56), alle optional
  for (const k of ['barriers', 'furniture', 'zebras']) if (s[k] !== undefined) arr(k);
  for (const x of s.barriers || []) if (!['fence', 'wall', 'hedge', 'rail'].includes(x.k) || !Array.isArray(x.p) || x.p.length < 4 || x.p.length % 2 || !(x.h > 0)) { err.push('barriers: ungültiger Eintrag'); break; }
  for (const x of s.furniture || []) if (!(Array.isArray(x) && [0, 1, 2].includes(x[0]) && x.slice(1, 4).every(Number.isFinite))) { err.push('furniture: ungültiger Eintrag'); break; }
  for (const x of s.zebras || []) if (!(Number.isInteger(x.r) && x.r >= 0 && x.r < (s.roads || []).length && [x.s, x.x, x.z, x.a, x.w].every(Number.isFinite))) { err.push('zebras: ungültiger Eintrag'); break; }
  const tg = s.terrainGrid;
  if (tg) {
    need(Number.isInteger(tg.nx) && Number.isInteger(tg.nz) && tg.nx > 1 && tg.nz > 1 && tg.step > 0, 'terrainGrid: Maße ungültig');
    // base64-Länge → Bytes; erwartet nx*nz Int16
    const bytes = Math.floor((tg.data?.length || 0) * 3 / 4) - ((tg.data || '').match(/=*$/)[0].length);
    need(bytes >= tg.nx * tg.nz * 2, 'terrainGrid: zu wenige Daten');
  }
  // Datenschutz: nichts Internes in der öffentlichen Szene
  const text = JSON.stringify(s).toLowerCase();
  for (const w of ['hydrant', 'feuerwehr.json']) if (text.includes(w) && s.public) err.push(`öffentliche Szene enthält "${w}"`);
  return err;
}
