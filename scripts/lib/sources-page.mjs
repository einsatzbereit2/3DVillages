// Erzeugt die statische Seite "Quellen & Hinweise" (eine Datei je Sprache, ohne JavaScript lesbar).
// Reine Funktion: alle Eingaben kommen als Parameter, damit sie testbar ist. Rahmen und Gestaltung: page-shell.mjs.
import { renderShell, lineIcon, PAGE_ICONS } from './page-shell.mjs';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Nur http(s)-Links aus der Konfiguration zulassen (kein javascript:, data: …). */
export function safeUrl(u) { return typeof u === 'string' && /^https?:\/\/[^\s"'<>]+$/i.test(u.trim()) ? u.trim() : ''; }
/** Wert aus der Konfiguration: Text oder { de, en } → Text der Sprache (Rückfall Deutsch). */
export const pickLang = (v, lang) => (v && typeof v === 'object' ? v[lang] ?? v.de ?? '' : v ?? '');

const fmtDate = (iso, lang) => {
  const d = new Date(iso);
  return Number.isNaN(+d) ? '' : d.toLocaleDateString(lang === 'en' ? 'en-GB' : 'de-AT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Vienna' });
};
/** Befliegungsdatum (JJJJMMTT) aus den Höhenmodell-URLs der Ortskonfiguration. */
export function alsDate(cfg) {
  const url = [...(cfg.heights?.dtm || []), ...(cfg.heights?.dsm || [])].find((u) => /\/\d{8}\//.test(u));
  const m = url && url.match(/\/(\d{4})(\d{2})(\d{2})\//);
  return m ? `${m[1]}-${m[2]}-${m[3]}T12:00:00Z` : '';
}

/**
 * @param o { lang, otherLang, mode, place (cfg), scene, dict (öffentlich), fwDict (nur Feuerwehr), ui (Konfiguration der Variante) }
 */
export function renderSourcesPage({ lang, otherLang, mode, place, scene, dict, fwDict = {}, ui = {} }) {
  const t = (k, v) => String(dict[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => (v && n in v ? v[n] : m));
  const title = pickLang((place[mode] || {}).title, lang) || place.name;
  const stand = [];
  const gen = fmtDate(scene?.generated, lang); if (gen) stand.push(t('page.stand', { date: gen }));
  const als = fmtDate(alsDate(place), lang); if (scene?.heights === 'als' && als) stand.push(t('page.standAls', { date: als }));
  const legal = ui.legal || {};
  const links = [['ui.impressum', safeUrl(pickLang(legal.impressum, lang))], ['ui.privacy', safeUrl(pickLang(legal.datenschutz, lang))]].filter(([, u]) => u);
  const sec = (icon, h, html) => (html ? `<section class="sec"><span class="ico">${lineIcon(PAGE_ICONS[icon])}</span><div class="card"><h2>${esc(h)}</h2>\n${html}\n</div></section>` : '');
  const body = [
    sec('data', t('page.hData'), [t('src.map'), scene?.heights === 'als' ? t('src.heights') : '', scene?.terrainGrid ? t('src.terrain') : ''].filter(Boolean).join('\n')),
    sec('notes', t('page.hNotes'), [t('src.note'), t('src.sky'), t('src.privacy'), t('src.fix')].join('\n')),
    stand.length ? sec('stand', t('page.hStand'), `<p>${stand.map(esc).join('<br>')}</p>`) : '',
    sec('software', t('page.hSoftware'), t('page.software')),
    sec('legal', t('page.hLegal'), links.length ? `<p>${esc(t('page.legal'))} ${links.map(([k, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t(k))}</a>`).join(' · ')}</p>` : `<p>${esc(t('page.legalNone'))}</p>`),
    mode === 'feuerwehr' && fwDict['fw.sources'] ? sec('intern', t('ui.internal'), fwDict['fw.sources']) : '',
  ].join('\n');
  return renderShell({ lang, otherLang, mode, page: 'sources', site: title, heading: t('page.title'), lead: t('page.lead'), body, t });
}

