// Mehrsprachigkeit. Wörterbücher liegen in src/locales/<sprache>.json (flache Schlüssel, Platzhalter {name}).
// Neue Sprache: Datei anlegen, unten in LANGS eintragen. Fehlende Schlüssel fallen auf Deutsch zurück.
//
// Sprachwahl (nichts wird gespeichert – keine Cookies/LocalStorage):
//   1. ?lang=xx in der URL   2. Browsersprache (navigator.languages)   3. Deutsch
import de from '../locales/de.json' with { type: 'json' };
import en from '../locales/en.json' with { type: 'json' };

export const FALLBACK = 'de';
export const LANGS = { de: { label: 'Deutsch', dict: de }, en: { label: 'English', dict: en } };

/** Wählt die Sprache nach der Rangfolge oben. `browserLangs` z. B. navigator.languages. */
export function detectLang(urlParam, browserLangs = []) {
  const p = String(urlParam || '').slice(0, 2).toLowerCase();
  if (LANGS[p]) return p;
  for (const l of browserLangs) {
    const b = String(l).slice(0, 2).toLowerCase();
    if (LANGS[b]) return b;
  }
  return FALLBACK;
}

/** `extra`: zusätzliche Texte einer Variante, { de: {...}, en: {...} } (z. B. Feuerwehr – gehört nicht in die öffentlichen Wörterbücher). */
export function createI18n(lang, extra = {}) {
  const dict = { ...(LANGS[lang] || LANGS[FALLBACK]).dict, ...extra[lang] }, base = { ...LANGS[FALLBACK].dict, ...extra[FALLBACK] };
  const fill = (s, vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : s);
  /** Übersetzt einen Schlüssel; unbekannt → Schlüssel selbst. */
  const t = (key, vars) => fill(dict[key] ?? base[key] ?? key, vars);
  /** Wie t, aber mit eigenem Rückfalltext (für Daten, die noch Klartext statt Schlüssel enthalten). */
  const tr = (key, fallback) => dict[key] ?? base[key] ?? fallback;
  /** Mehrsprachiger Wert aus der Konfiguration: Text oder { de, en }. */
  const pick = (v) => (v && typeof v === 'object' ? v[lang] ?? v[FALLBACK] ?? '' : v ?? '');
  /** Anzeigename eines Datenobjekts: bei Englisch bevorzugt name:en (Feld `ne`). */
  const nameOf = (o) => (lang !== FALLBACK && o.ne) || o.n;
  return { lang, t, tr, pick, nameOf };
}
