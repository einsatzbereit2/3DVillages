// Oberfläche: Topbar (Titel, Suche, Sprache, Hell/Dunkel, Quellen), Sidebar (Ebenen, Darstellung),
// Zeitleiste, Infokarte, Fußzeile mit Quellenangabe. Alle Texte kommen über t() aus src/locales.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICON = {
  menu: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/></svg>',
  light: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  dark: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" fill="currentColor"/></svg>',
  auto: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg>',
};
const MODES = ['auto', 'light', 'dark'];

/**
 * @param opts.sidebar  'open' | 'closed' – Anfangszustand der Seitenleiste
 * @param opts.embed    true: reduzierte Kopfleiste (Einbettung in andere Seiten)
 * @param opts.uiMode   'auto' | 'light' | 'dark'
 */
export function buildUI(root, { mode, title, subtitle, themes = [], theme, quality = 'auto', levels = [], reliefs = [], relief, t, languages = [], lang, uiMode = 'auto', sidebar = 'open', embed = false }) {
  const intern = mode === 'feuerwehr';
  document.body.classList.toggle('intern', intern);
  document.body.classList.toggle('embed', embed);
  const sel = (cls, label, options, current) => `<label>${esc(label)} <select class="${cls}" aria-label="${esc(label)}">${options.map((o) => `<option value="${esc(o.id)}"${o.id === current ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>`;
  const el = document.createElement('div');
  el.className = 'ui' + (sidebar === 'open' ? '' : ' sb-closed');
  el.innerHTML = `
    ${intern ? '<div class="banner"></div>' : ''}
    <header class="topbar">
      <button class="iconbtn menu" aria-label="${esc(t('ui.menu'))}" aria-expanded="${sidebar === 'open'}" aria-controls="sidebar">${ICON.menu}</button>
      <div class="brand"><b>${esc(title)}</b><span class="sub">${esc(subtitle)}</span>${intern ? `<span class="tag">${esc(t('ui.internal'))}</span>` : ''}</div>
      <div class="search">
        <input type="search" placeholder="${esc(t('ui.search'))}" aria-label="${esc(t('ui.searchAria'))}" autocomplete="off">
        <ul class="results card" role="listbox"></ul>
      </div>
      <div class="tools">
        ${languages.length > 1 ? `<div class="seg" role="group" aria-label="${esc(t('ui.language'))}">${languages.map((l) => `<button type="button" data-lang="${esc(l.id)}" aria-pressed="${l.id === lang}" title="${esc(l.label)}">${esc(l.id.toUpperCase())}</button>`).join('')}</div>` : ''}
        <button class="iconbtn uimode" type="button"></button>
      </div>
    </header>
    <aside id="sidebar" class="sidebar card">
      <h4>${esc(t('ui.layers'))}</h4><div class="layer-list"></div>
      <h4 class="look-h">${esc(t('ui.display'))}</h4>
      <div class="look">
        ${themes.length > 1 ? sel('sel-theme', t('ui.style'), themes, theme) : ''}
        ${sel('sel-q', t('ui.quality'), [{ id: 'auto', label: t('ui.auto') }, ...levels], quality)}
        ${reliefs.length ? sel('sel-relief', t('ui.relief'), reliefs, relief) : ''}
        <small class="qinfo"></small>
      </div>
    </aside>
    <section class="info card" hidden>
      <button class="close" aria-label="${esc(t('ui.close'))}">×</button>
      <h3></h3><div class="sub"></div><dl></dl><div class="links"></div>
    </section>
    <div class="timebar card">
      <button class="play" aria-label="${esc(t('ui.play'))}">▶</button>
      <input class="slider" type="range" min="0" max="1439" step="1" aria-label="${esc(t('ui.time'))}">
      <span class="clock">12:00</span>
      <input class="date" type="date" aria-label="${esc(t('ui.date'))}">
    </div>
    <footer class="attrib"></footer>
    <div class="loading"><b>${esc(title)}</b><span class="msg">${esc(t('ui.loading'))}</span></div>`;
  root.appendChild(el);
  const q = (s) => el.querySelector(s);

  // ---- Suche ----
  const input = q('.search input'), results = q('.results'), info = q('.info');
  let searchCb = () => [], pickCb = () => {};
  const clearResults = () => { results.innerHTML = ''; results._items = []; };
  input.addEventListener('input', () => {
    const items = input.value.trim().length >= 2 ? searchCb(input.value.trim()) : [];
    results.innerHTML = items.map((it, i) => `<li role="option" data-i="${i}">${esc(it.label)}<small>${esc(it.sub || '')}</small></li>`).join('');
    results._items = items;
  });
  results.addEventListener('click', (e) => {
    const li = e.target.closest('li'); if (!li) return;
    pickCb(results._items[+li.dataset.i]);
    clearResults(); input.value = ''; input.blur();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && results._items?.length) { pickCb(results._items[0]); clearResults(); input.value = ''; input.blur(); }
    if (e.key === 'Escape') { clearResults(); input.blur(); }
  });
  q('.info .close').onclick = () => (info.hidden = true);

  // ---- Seitenleiste ----
  const menuBtn = q('.menu');
  function setSidebar(open) { el.classList.toggle('sb-closed', !open); menuBtn.setAttribute('aria-expanded', String(open)); }
  menuBtn.addEventListener('click', () => setSidebar(el.classList.contains('sb-closed')));

  // ---- Hell/Dunkel ----
  const modeBtn = q('.uimode');
  let curMode = MODES.includes(uiMode) ? uiMode : 'auto', modeCb = () => {};
  function showMode() {
    modeBtn.innerHTML = ICON[curMode];
    const label = `${t('ui.mode')}: ${t(`ui.mode.${curMode}`)}`;
    modeBtn.setAttribute('aria-label', label); modeBtn.title = label;
  }
  modeBtn.addEventListener('click', () => { curMode = MODES[(MODES.indexOf(curMode) + 1) % MODES.length]; showMode(); modeCb(curMode); });
  showMode();

  const selLang = el.querySelectorAll('.seg button'), selTheme = q('.sel-theme'), selQ = q('.sel-q'), selRelief = q('.sel-relief'), qinfo = q('.qinfo');

  return {
    el,
    look: {
      onTheme(fn) { selTheme?.addEventListener('change', () => fn(selTheme.value)); },
      onQuality(fn) { selQ.addEventListener('change', () => fn(selQ.value)); },
      onRelief(fn) { selRelief?.addEventListener('change', () => fn(selRelief.value)); },
      showRelief(on) { const l = selRelief?.closest('label'); if (l) l.hidden = !on; },
      onLanguage(fn) { selLang.forEach((b) => b.addEventListener('click', () => { if (b.getAttribute('aria-pressed') !== 'true') fn(b.dataset.lang); })); },
      setQualityInfo(txt) { qinfo.textContent = txt; qinfo.hidden = !txt; },
    },
    uiMode: { onChange(fn) { modeCb = fn; } },
    sidebar: { set: setSidebar },
    /** Fußzeile: credits/links = [{ text, href }] (nur http/https-Links) */
    setFooter({ credits = [], links = [] }) {
      const a = (x) => `<a href="${esc(x.href)}" target="_blank" rel="noopener">${esc(x.text)}</a>`;
      q('.attrib').innerHTML = [...credits.map(a), ...links.map(a)].join(' · ');
    },
    onSearch(fn) { searchCb = fn; },
    onPick(fn) { pickCb = fn; },
    addLayer(id, label, checked, cb) {
      const l = document.createElement('label');
      l.innerHTML = `<input type="checkbox" ${checked ? 'checked' : ''}> ${esc(label)}`;
      l.querySelector('input').addEventListener('change', (e) => cb(e.target.checked));
      q('.layer-list').appendChild(l);
    },
    showInfo({ title, sub, rows = [], links = [] }) {
      q('.info h3').textContent = title;
      q('.info .sub').textContent = sub || '';
      q('.info dl').innerHTML = rows.filter((r) => r[1] !== undefined && r[1] !== '').map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
      q('.info .links').innerHTML = links.map((l) => `<a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.text)}</a>`).join(' · ');
      info.hidden = false;
    },
    hideInfo() { info.hidden = true; },
    time: { slider: q('.slider'), clock: q('.clock'), date: q('.date'), play: q('.play') },
    setLoading(msg) { q('.loading .msg').textContent = msg; },
    hideLoading() { const l = q('.loading'); l.classList.add('done'); setTimeout(() => l.remove(), 800); },
  };
}
