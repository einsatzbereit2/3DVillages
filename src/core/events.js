// Ereignisse mit Zeitraum (Weihnachtsbaum, Silvesterfeuerwerk …): reine Logik ohne three.js.
// Wird im Browser (src/core/events/index.js), beim Build (vite.config.js) und von `npm run events` genutzt.
//
// Konfiguration: places/<ort>/events.json – Anleitung in docs/EREIGNISSE.md.
// Zeiten sind Wanduhrzeiten in Österreich (Europe/Vienna). Verglichen wird mit der Uhrzeit, die die Zeitleiste
// des Modells anzeigt (Datum + Uhrzeit, ebenfalls Wanduhr). So braucht es keine Zeitzonen-Umrechnung, und
// Sommer-/Winterzeit spielen keine Rolle.

/** Bausteine, die es gibt. Neues Modul: hier eintragen und unter src/core/events/<name>.js anlegen. */
export const MODULES = {
  christbaum: { needsOrt: true },
  feuerwerk: { needsOrt: false },
  christkind: { needsOrt: false },
};
export const VARIANTS = ['gemeinde', 'feuerwehr'];

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAYTIME = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d)$/;
const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

/**
 * Wanduhrzeit → Minuten seit 1970 (ohne Zeitzone, nur zum Vergleichen).
 * `end`: bei reinem Datum das Ende des Tages (23:59) statt 0:00, damit „bis“ den ganzen Tag einschließt.
 * @returns Zahl oder NaN bei ungültiger Angabe (auch 2026-02-30).
 */
export function wallMinutes(s, { end = false } = {}) {
  if (typeof s !== 'string') return NaN;
  let m = s.match(DAYTIME), h = 0, mi = 0;
  if (m) { h = +m[4]; mi = +m[5]; } else if ((m = s.match(DAY))) { if (end) { h = 23; mi = 59; } } else return NaN;
  const y = +m[1], mo = +m[2], d = +m[3];
  const ms = Date.UTC(y, mo - 1, d, h, mi);
  const back = new Date(ms);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return NaN;
  return ms / 60000;
}

/** Wanduhrzeit des Modells (Datum der Zeitleiste + Minuten seit Mitternacht) → Minuten wie wallMinutes. */
export function modelMinutes(date, minutes) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 60000 + Math.floor(minutes);
}

/** Minuten → 'JJJJ-MM-TTTHH:MM' (für Meldungen und den Bericht). */
export function formatWall(min) {
  return new Date(min * 60000).toISOString().slice(0, 16);
}

/** Läuft das Ereignis zur Wanduhrzeit `nowMin`? (von und bis jeweils einschließlich) */
export function isActive(ev, nowMin) {
  return nowMin >= ev.from && nowMin <= ev.to;
}

/**
 * Prüft events.json und bereitet die Einträge auf.
 * @param list Inhalt von events.json (Array)
 * @param bbox Ausschnitt des Orts aus place.json ({ south, west, north, east })
 * @returns { events: [{ id, modul, titel, from, to, ort, optionen, varianten }], errors: [Text] }
 */
export function parseEvents(list, bbox) {
  const errors = [], events = [], seen = new Set();
  if (!Array.isArray(list)) return { events, errors: ['events.json muss eine Liste sein: [ { … }, { … } ]'] };
  list.forEach((e, i) => {
    const name = e && typeof e.id === 'string' ? `"${e.id}"` : `Nr. ${i + 1}`;
    const err = (msg) => errors.push(`events.json, Eintrag ${name}: ${msg}`);
    if (!e || typeof e !== 'object' || Array.isArray(e)) return err('muss ein Objekt { … } sein.');
    if (!ID.test(e.id || '')) err('"id" fehlt oder enthält andere Zeichen als Kleinbuchstaben, Ziffern und Bindestrich.');
    else if (seen.has(e.id)) err('"id" kommt mehrfach vor.');
    else seen.add(e.id);
    if (!MODULES[e.modul]) err(`Modul "${e.modul ?? ''}" gibt es nicht. Vorhanden: ${Object.keys(MODULES).join(', ')}.`);
    const z = e.zeitraum || {};
    const from = wallMinutes(z.von), to = wallMinutes(z.bis, { end: true });
    if (Number.isNaN(from)) err(`"zeitraum.von" (${z.von ?? 'fehlt'}) ist kein gültiges Datum. Form: 2026-12-24 oder 2026-12-31T23:30.`);
    if (Number.isNaN(to)) err(`"zeitraum.bis" (${z.bis ?? 'fehlt'}) ist kein gültiges Datum. Form: 2027-01-06 oder 2027-01-01T00:45.`);
    if (from > to) err(`"bis" (${z.bis}) liegt vor "von" (${z.von}).`);
    let ort = null;
    if (e.ort !== undefined) {
      const { lat, lon } = e.ort || {};
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) err('"ort" braucht Zahlen: { "lat": 48.11, "lon": 16.39 }.');
      else if (bbox && (lat < bbox.south || lat > bbox.north || lon < bbox.west || lon > bbox.east)) err(`"ort" (${lat}, ${lon}) liegt außerhalb des Ortsausschnitts.`);
      else ort = { lat, lon };
    } else if (MODULES[e.modul]?.needsOrt) err(`Modul "${e.modul}" braucht einen "ort".`);
    const varianten = e.varianten ?? VARIANTS;
    if (!Array.isArray(varianten) || !varianten.length || varianten.some((v) => !VARIANTS.includes(v))) err(`"varianten" darf nur ${VARIANTS.join(' und ')} enthalten.`);
    const titel = e.titel ?? '';
    if (!(typeof titel === 'string' || (titel && typeof titel === 'object' && Object.values(titel).every((v) => typeof v === 'string')))) err('"titel" muss Text oder { "de": …, "en": … } sein.');
    const optionen = e.optionen ?? {};
    if (typeof optionen !== 'object' || Array.isArray(optionen)) err('"optionen" muss ein Objekt { … } sein.');
    if (e.modul === 'feuerwerk' && optionen.finale !== undefined) {
      const f = wallMinutes(optionen.finale);
      if (Number.isNaN(f)) err(`"optionen.finale" (${optionen.finale}) ist keine gültige Zeit.`);
      else if (f < from || f > to) err(`"optionen.finale" (${optionen.finale}) liegt nicht im Zeitraum.`);
    }
    events.push({ id: e.id, modul: e.modul, titel, from, to, ort, optionen, varianten });
  });
  return { events: errors.length ? [] : events, errors };
}

/** Nur die Ereignisse einer Variante (gemeinde/feuerwehr), ohne die Liste der Varianten selbst. */
export function forVariant(events, variant) {
  return events.filter((e) => e.varianten.includes(variant)).map(({ varianten, ...rest }) => rest);
}

/**
 * Feuerwerk: wie viele Raketen pro (echter) Sekunde gerade aufsteigen.
 * Im ganzen Zeitraum vereinzelt (wie in den Nächten um Silvester üblich); ab 30 Minuten vor dem Finale mehr,
 * in den 4 Minuten ab dem Finale am dichtesten, danach 45 Minuten abklingend. Ob es dunkel genug ist, prüft der Baustein.
 * @param nowMin Wanduhr-Minuten, ev mit from/to, finaleMin (Standard: Mitte des Zeitraums)
 */
export function fireworkRate(nowMin, ev, finaleMin = (ev.from + ev.to) / 2) {
  if (!isActive(ev, nowMin)) return 0;
  const d = nowMin - finaleMin; // Minuten seit dem Finale (negativ: davor)
  if (d < -30 || d >= 45) return 0.3;
  if (d < -10) return 0.35;
  if (d < 0) return 0.35 + (1 + d / 10) * 1.4; // langsam steigern
  if (d < 4) return 3.2; // Finale
  return Math.max(0.3, 1.6 * (1 - (d - 4) / 41));
}
