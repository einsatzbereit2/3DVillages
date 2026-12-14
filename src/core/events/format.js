// Zeitraum eines Ereignisses für die Infokarte, z. B. „14. Dez. 2026 – 6. Jän. 2027“ oder „31. Dez. 2026, 23:30 – 1. Jän. 2027, 00:45“.
// Die Minuten sind Wanduhrzeiten ohne Zeitzone (siehe ../events.js), daher wird in UTC formatiert.
export function formatRange(ev, lang = 'de') {
  const loc = lang === 'en' ? 'en-GB' : 'de-AT';
  const withTime = ev.from % 1440 !== 0 || ev.to % 1440 !== 1439;
  const opts = { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}) };
  const f = (min) => new Date(min * 60000).toLocaleString(loc, opts);
  return `${f(ev.from)} – ${f(ev.to)}`;
}
