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
// Stil-Symbole für die Schnellwahl in der Kopfleiste (selbst gezeichnet, keine Icon-Bibliothek)
const THEME_ICON = {
  spielzeug: '<path d="M4 20V13h7v7zM13 20v-7h7v7z"/><path d="M5 11l3-5 3 5z"/><circle cx="16.5" cy="8" r="2.5"/>',
  realistisch: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
  foto: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  grau: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
  einsatz: '<path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.500 1.500-3.500 2-5 1 1.500 2 2 2 2 0-3 .5-5 1-7z"/>',
};
const themeSvg = (id) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${THEME_ICON[id] || '<circle cx="12" cy="12" r="7"/>'}</svg>`;
ICON.postcard = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 15l5-4 4 3 3-2 6 4"/><circle cx="16" cy="9" r="1.5"/></svg>';
ICON.layers = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M12 4 3 9l9 5 9-5z"/><path d="m3 14 9 5 9-5"/></svg>';
ICON.gear = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>';
ICON.eye = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>';
ICON.eyeOff = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5c2 0 3.700.5 5.200 1.300M22 12s-3.600 6.500-10 6.500c-2 0-3.700-.5-5.200-1.300" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M4 4l16 16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

/**
 * @param opts.sidebar  'open' | 'closed' – Anfangszustand der Seitenleiste (Standard: zu)
 * @param opts.embed    true: reduzierte Kopfleiste (Einbettung in andere Seiten)
 * @param opts.uiMode   'auto' | 'light' | 'dark'
 */
import { createWindrose } from './windrose-ui.js';
import { createLayerRegistry, TOPICS } from './layers.js';

const TOPIC_ICON = {
  transit: '<rect x="5" y="4" width="14" height="13" rx="2"/><path d="M5 11h14M8 20v-3M16 20v-3"/><circle cx="9" cy="14" r=".7"/><circle cx="15" cy="14" r=".7"/>',
  infra: '<path d="M9 3L5 21M15 3l4 18M12 4v3M12 10v4M12 17v3"/>',
  safety: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M12 8v6M9 11h6"/>',
  nature: '<path d="M5 19c0-9 5-14 14-14 0 9-5 14-14 14z"/><path d="M5 19l8-8"/>',
  around: '<path d="M12 21s6-5.500 6-10a6 6 0 0 0-12 0c0 4.500 6 10 6 10z"/><circle cx="12" cy="11" r="2.200"/>',
  leisure: '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c3 3 3 13 0 16M12 4c-3 3-3 13 0 16"/>',
  weather: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/><path d="M10 4.5l2 2 2-2M10 19.5l2-2 2 2M5.2 10.2l2.7-.7-.7-2.7M18.8 13.8l-2.7.7.7 2.7M5.2 13.8l2.7.7-.7 2.7M18.8 10.2l-2.7-.7.7-2.7"/>', // Schneeflocke
};
const topicSvg = (id, size = 22) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TOPIC_ICON[id]}</svg>`;

export function buildUI(root, { mode, title, subtitle, themes = [], theme, quality = 'auto', levels = [], reliefs = [], relief, poiModes = [], poiMode, t, languages = [], lang, uiMode = 'auto', sidebar = 'closed', embed = false }) {
  const drawerOpen = sidebar === 'open';
  const displayOpen = !embed && matchMedia('(min-width: 1000px)').matches; // Darstellung: breit offen, schmal als Knopf
  const intern = mode === 'feuerwehr';
  document.body.classList.toggle('intern', intern);
  document.body.classList.toggle('embed', embed);
  const sel = (cls, label, options, current) => `<label>${esc(label)} <select class="${cls}" aria-label="${esc(label)}">${options.map((o) => `<option value="${esc(o.id)}"${o.id === current ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>`;
  const el = document.createElement('div');
  el.className = 'ui' + (drawerOpen ? ' drawer-open' : '');
  el.innerHTML = `
    ${intern ? '<div class="banner"></div>' : ''}
    <header class="topbar">
      <button class="iconbtn menu" aria-label="${esc(t('ui.menu'))}" aria-expanded="${drawerOpen}" aria-controls="drawer">${ICON.menu}</button>
      <div class="brand"><h1>${esc(title)}</h1><span class="sub">${esc(subtitle)}</span>${intern ? `<span class="tag">${esc(t('ui.internal'))}</span>` : ''}</div>
      <div class="search">
        <input type="search" placeholder="${esc(t('ui.search'))}" aria-label="${esc(t('ui.searchAria'))}" autocomplete="off">
        <ul class="results card" role="listbox"></ul>
      </div>
      <div class="tools">
        ${themes.length > 1 ? `<div class="seg themebar" role="group" aria-label="${esc(t('ui.style'))}">${themes.map((th) => `<button type="button" data-theme="${esc(th.id)}" aria-pressed="${th.id === theme}" aria-label="${esc(th.label)}" title="${esc(th.label)}">${themeSvg(th.id)}</button>`).join('')}</div>` : ''}
        ${languages.length > 1 ? `<div class="seg" role="group" aria-label="${esc(t('ui.language'))}">${languages.map((l) => `<button type="button" data-lang="${esc(l.id)}" aria-pressed="${l.id === lang}" title="${esc(l.label)}">${esc(l.id.toUpperCase())}</button>`).join('')}</div>` : ''}
        <button class="iconbtn uimode" type="button"></button>
      </div>
    </header>
    <nav class="topics card" aria-label="${esc(t('ui.topics'))}"></nav>
    <div class="leftcol${displayOpen ? '' : ' lc-closed'}">
      <section class="layers card${displayOpen ? ' open' : ''}" aria-label="${esc(t('ui.layers'))}">
        <button class="layers-toggle" type="button" aria-expanded="${displayOpen}" aria-controls="chips">${ICON.layers}<span>${esc(t('ui.layers'))}</span></button>
        <div class="chips" id="chips" role="group" aria-label="${esc(t('ui.layers'))}"></div>
      </section>
      <section class="legend card" hidden></section>
    </div>
    <section class="display card${displayOpen ? ' open' : ''}">
      <button class="display-toggle" type="button" aria-expanded="${displayOpen}" aria-controls="look">${ICON.gear}<span>${esc(t('ui.display'))}</span></button>
      <div class="look" id="look">
        ${themes.length > 1 ? sel('sel-theme', t('ui.style'), themes, theme) : ''}
        ${sel('sel-q', t('ui.quality'), [{ id: 'auto', label: t('ui.auto') }, ...levels], quality)}
        ${reliefs.length ? sel('sel-relief', t('ui.relief'), reliefs, relief) : ''}
        ${poiModes.length ? sel('sel-poi', t('ui.poi'), poiModes, poiMode) : ''}
        <small class="qinfo"></small>
        <button class="postcard" type="button">${ICON.postcard}<span>${esc(t('postcard.save'))}</span></button>
      </div>
    </section>
    <div class="scrim"></div>
    <aside id="drawer" class="drawer card" aria-label="${esc(t('ui.menu'))}" aria-hidden="${!drawerOpen}">
      <div class="drawer-head"><h4>${esc(t('ui.moreLayers'))}</h4><button class="close" type="button" aria-label="${esc(t('ui.close'))}">×</button></div>
      <div class="drawer-topics"></div>
      <div class="drawer-body"></div>
      <section class="drawer-news" aria-label="${esc(t('news.title'))}"><h5>${esc(t('news.title'))}</h5><ul></ul><a class="all" target="_blank" rel="noopener">${esc(t('news.all'))}</a></section>
    </aside>
    <section class="info card" hidden>
      <button class="close" aria-label="${esc(t('ui.close'))}">×</button>
      <h3></h3><div class="sub"></div><dl></dl><div class="actions"></div><div class="links"></div>
    </section>
    <div class="timebar card">
      <button class="play" aria-label="${esc(t('ui.play'))}">▶</button>
      <input class="slider" type="range" min="0" max="1439" step="1" aria-label="${esc(t('ui.time'))}">
      <span class="clock">12:00</span>
      <button class="sky" type="button" aria-label="${esc(t('sky.title'))}"></button>
      <input class="date" type="date" aria-label="${esc(t('ui.date'))}">
    </div>
    <button class="compass card" type="button" aria-label="${esc(t('ui.north'))}" title="${esc(t('ui.north'))}"><svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true"><g class="needle"><path d="M20 5l6 15H14z" fill="var(--accent)"/><path d="M20 35l-6-15h12z" fill="var(--muted)"/></g></svg><span class="n">N</span></button>
    <button class="eye card iconbtn" type="button" aria-pressed="false"></button>
    <footer class="attrib"></footer>
    <div class="notice card" role="status" hidden><span class="msg"></span><button type="button" class="act" hidden></button><button type="button" class="close" aria-label="${esc(t('ui.close'))}">×</button></div>
    <div class="loading"><b>${esc(title)}</b><span class="msg">${esc(t('ui.loading'))}</span></div>`;
  root.appendChild(el);
  const q = (s) => el.querySelector(s);

  // ---- Suche ----
  const input = q('.search input'), results = q('.results'), info = q('.info');
  const narrow = window.matchMedia('(max-width: 720px)'); // kurzer Platzhalter, damit er auf dem Handy nicht abgeschnitten wird
  const setPlaceholder = () => { input.placeholder = t(narrow.matches ? 'ui.searchShort' : 'ui.search'); };
  setPlaceholder(); narrow.addEventListener?.('change', setPlaceholder);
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
  // Seitenleiste: schiebt von links über die ganze Höhe herein (nichts wird ein-/ausgeblendet, nur verschoben)
  const drawer = q('#drawer');
  function setDrawer(open) {
    el.classList.toggle('drawer-open', open); menuBtn.setAttribute('aria-expanded', String(open)); drawer.setAttribute('aria-hidden', String(!open));
    drawer.inert = !open; // unsichtbar → nicht per Tab erreichbar
    if (open) q('.drawer .close').focus({ preventScroll: true }); else if (el.contains(document.activeElement) && drawer.contains(document.activeElement)) menuBtn.focus({ preventScroll: true });
  }
  menuBtn.addEventListener('click', () => setDrawer(!el.classList.contains('drawer-open')));
  q('.scrim').addEventListener('click', () => setDrawer(false));
  q('.drawer .close').addEventListener('click', () => setDrawer(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && el.classList.contains('drawer-open')) setDrawer(false); });
  drawer.inert = !drawerOpen;
  // Ebenen (oben links): breit offen, schmal als Knopf – die Legende gehört dazu und klappt mit
  const layersBtn = q('.layers-toggle');
  layersBtn.addEventListener('click', () => { const o = !q('.layers').classList.contains('open'); q('.layers').classList.toggle('open', o); q('.leftcol').classList.toggle('lc-closed', !o); layersBtn.setAttribute('aria-expanded', String(o)); });
  // Darstellung (unten links)
  const dispBtn = q('.display-toggle');
  dispBtn.addEventListener('click', () => { const o = !q('.display').classList.contains('open'); q('.display').classList.toggle('open', o); dispBtn.setAttribute('aria-expanded', String(o)); });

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

  // ---- Kompass (Nordpfeil) ----
  const compass = q('.compass'), needle = q('.needle');
  let lastDeg = 999, northCb = () => {};
  compass.addEventListener('click', () => northCb());

  // ---- Windrose: Ansicht aus einer Himmelsrichtung ----
  let roseCb = () => {};
  const rose = createWindrose({ host: el, t, onPick: (deg) => roseCb(deg) });

  // ---- Auge: alle Menüs aus-/einblenden (Urheberzeile bleibt sichtbar) ----
  const eye = q('.eye');
  function setMenusHidden(h) {
    el.classList.toggle('ui-hidden', h);
    eye.innerHTML = h ? ICON.eyeOff : ICON.eye;
    eye.setAttribute('aria-pressed', String(h));
    const label = t(h ? 'ui.showMenus' : 'ui.hideMenus'); eye.setAttribute('aria-label', label); eye.title = label;
  }
  setMenusHidden(false);
  eye.addEventListener('click', () => setMenusHidden(!el.classList.contains('ui-hidden')));
  document.addEventListener('keydown', (e) => { // Taste H
    if ((e.key === 'h' || e.key === 'H') && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(input|select|textarea)$/i.test(e.target.tagName)) setMenusHidden(!el.classList.contains('ui-hidden'));
  });

  // ---- Ebenen und Themen (Zustand im Register, hier nur Darstellung) ----
  const registry = createLayerRegistry();
  const chipsEl = q('.chips'), moreBody = q('.drawer-body'), moreTopics = q('.drawer-topics'), topicsBar = q('.topics');
  function topicButton(tp, withLabel) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = withLabel ? 'topic wide' : 'topic'; b.dataset.topic = tp;
    const name = t(`topic.${tp}`);
    b.innerHTML = topicSvg(tp) + (withLabel ? `<span>${esc(name)}</span>` : '');
    b.title = name; b.setAttribute('aria-label', name);
    b.addEventListener('click', () => registry.toggleTopic(tp));
    return b;
  }
  function renderStructure() { // wird bei neuen Ebenen aufgerufen (selten: nur beim Aufbau)
    const all = registry.all();
    chipsEl.innerHTML = ''; moreBody.innerHTML = ''; topicsBar.innerHTML = ''; moreTopics.innerHTML = '';
    for (const tp of TOPICS) if (registry.ofTopic(tp).length) { topicsBar.appendChild(topicButton(tp, false)); moreTopics.appendChild(topicButton(tp, true)); }
    topicsBar.hidden = !topicsBar.children.length;
    for (const l of all.filter((x) => x.group === 'main')) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.dataset.layer = l.id; b.textContent = l.label;
      b.addEventListener('click', () => registry.toggle(l.id));
      chipsEl.appendChild(b);
    }
    const order = [...TOPICS, 'effects'];
    const sections = [...new Set(all.filter((x) => x.group === 'more').map((x) => x.section))].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    for (const s of sections) {
      const h = document.createElement('h5'); h.textContent = t(`topic.${s}`); moreBody.appendChild(h);
      for (const l of all.filter((x) => x.group === 'more' && x.section === s)) {
        const lab = document.createElement('label');
        lab.innerHTML = `<input type="checkbox" data-layer="${esc(l.id)}"> ${esc(l.label)}`;
        lab.querySelector('input').addEventListener('change', (e) => registry.set(l.id, e.target.checked));
        moreBody.appendChild(lab);
      }
    }
    syncState();
  }
  function syncState() {
    for (const b of chipsEl.children) b.setAttribute('aria-pressed', String(registry.get(b.dataset.layer).on));
    for (const i of moreBody.querySelectorAll('input')) i.checked = registry.get(i.dataset.layer).on;
    for (const b of el.querySelectorAll('.topic')) { const st = registry.topicState(b.dataset.topic); b.dataset.state = st; b.setAttribute('aria-pressed', st === 'on' ? 'true' : st === 'mixed' ? 'mixed' : 'false'); }
  }
  let pending = false; // mehrere Anmeldungen hintereinander → einmal neu zeichnen
  let structureDirty = true;
  registry.onChange(() => { if (pending) return; pending = true; queueMicrotask(() => { pending = false; if (structureDirty) { structureDirty = false; renderStructure(); } else syncState(); }); });

  const themeBtns = el.querySelectorAll('.themebar button');
  const selLang = el.querySelectorAll('.seg button[data-lang]'), selTheme = q('.sel-theme'), selQ = q('.sel-q'), selRelief = q('.sel-relief'), selPoi = q('.sel-poi'), qinfo = q('.qinfo');

  return {
    el,
    look: {
      /** Stilwahl aus dem Auswahlfeld oder der Schnellwahl in der Kopfleiste */
      onTheme(fn) {
        selTheme?.addEventListener('change', () => fn(selTheme.value));
        themeBtns.forEach((b) => b.addEventListener('click', () => { if (b.getAttribute('aria-pressed') !== 'true') fn(b.dataset.theme); }));
      },
      /** Anzeige nachziehen (z. B. nach automatischem Wechsel), ohne onTheme auszulösen */
      setTheme(id) {
        if (selTheme) selTheme.value = id;
        themeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.theme === id)));
      },
      onQuality(fn) { selQ.addEventListener('change', () => fn(selQ.value)); },
      onRelief(fn) { selRelief?.addEventListener('change', () => fn(selRelief.value)); },
      onPoi(fn) { selPoi?.addEventListener('change', () => fn(selPoi.value)); },
      showRelief(on) { const l = selRelief?.closest('label'); if (l) l.hidden = !on; },
      onLanguage(fn) { selLang.forEach((b) => b.addEventListener('click', () => { if (b.getAttribute('aria-pressed') !== 'true') fn(b.dataset.lang); })); },
      setQualityInfo(txt) { qinfo.textContent = txt; qinfo.hidden = !txt; },
      /** „Postkarte speichern“ */
      onPostcard(fn) { q('.postcard').addEventListener('click', fn); },
    },
    uiMode: { onChange(fn) { modeCb = fn; } },
    compass: {
      /** Winkel in Grad, im Uhrzeigersinn, 0 = Norden oben */
      set(deg) { if (Math.abs(deg - lastDeg) > 0.25) { lastDeg = deg; needle.style.transform = `rotate(${deg}deg)`; needle.style.transformOrigin = '20px 20px'; } },
      onClick(fn) { northCb = fn; },
    },
    rose: { onPick(fn) { roseCb = fn; } },
    menus: { setHidden: setMenusHidden },
    sidebar: { set: setDrawer },
    /** Fußzeile: credits/links = [{ text, href }] (http/https-Links in neuem Tab, mailto-Links ohne) */
    setFooter({ credits = [], links = [] }) {
      const a = (x) => `<a href="${esc(x.href)}"${x.href.startsWith('mailto:') ? '' : ' target="_blank" rel="noopener"'}>${esc(x.text)}</a>`;
      q('.attrib').innerHTML = [...credits.map(a), ...links.map(a)].join(' · ');
    },
    onSearch(fn) { searchCb = fn; },
    onPick(fn) { pickCb = fn; },
    /** Ebene anmelden. opts: { group: 'main'|'more', topics: [...], section } (siehe layers.js) */
    addLayer(id, label, checked, cb, opts = {}) {
      structureDirty = true;
      registry.register({ id, label, on: checked, apply: cb, ...opts });
    },
    layers: registry,
    legend: {
      /** items: [{ color, label }] oder null zum Ausblenden */
      show(items, title) {
        const el2 = q('.legend');
        el2.hidden = !items;
        if (!items) return;
        el2.innerHTML = `<h4>${esc(title || '')}</h4>` + items.map((i) => `<div class="lg"><i style="background:${esc(i.color)}"></i>${esc(i.label)}</div>`).join('');
      },
    },

    showInfo({ title, sub, rows = [], links = [], actions = [] }) {
      q('.info h3').textContent = title;
      q('.info .sub').textContent = sub || '';
      q('.info dl').innerHTML = rows.filter((r) => r[1] !== undefined && r[1] !== '').map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
      const acts = q('.info .actions'); // Knöpfe, z. B. „Christkind hierher schicken“ (Text als textContent, nie als HTML)
      acts.replaceChildren(...actions.map((a) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = a.label; b.onclick = a.run; return b; }));
      acts.hidden = !actions.length;
      q('.info .links').innerHTML = links.map((l) => `<a href="${esc(l.href)}"${l.href.startsWith('mailto:') ? '' : ' target="_blank" rel="noopener"'}>${esc(l.text)}</a>`).join(' · ');
      info.hidden = false;
    },
    hideInfo() { info.hidden = true; },
    /** Suchfeld fokussieren (z. B. „Geschenk zu meiner Adresse“) */
    focusSearch() { input.focus(); },
    /** Neuigkeiten in der Seitenleiste: items = [{ id, titel, datum }], href = Seite mit allen Artikeln */
    setNews(items, href, lang) {
      const box = q('.drawer-news');
      box.querySelector('.all').href = href;
      const fmt = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString(lang === 'en' ? 'en-GB' : 'de-AT', { day: 'numeric', month: 'short', timeZone: 'Europe/Vienna' });
      box.querySelector('ul').innerHTML = (items || []).filter((a) => a && /^[\w-]+$/.test(a.id) && /^\d{4}-\d{2}-\d{2}$/.test(a.datum))
        .map((a) => `<li><a href="${esc(href)}#${esc(a.id)}" target="_blank" rel="noopener"><time>${esc(fmt(a.datum))}</time>${esc(a.titel)}</a></li>`).join('');
    },
    /** Kurzer Hinweis oben in der Mitte, optional mit einer Aktion. Verschwindet nach timeoutMs von selbst. */
    notice(text, action, timeoutMs = 15000) {
      const n = q('.notice'), act = n.querySelector('.act');
      n.querySelector('.msg').textContent = text;
      act.hidden = !action;
      if (action) { act.textContent = action.label; act.onclick = () => { n.hidden = true; action.run(); }; }
      n.querySelector('.close').onclick = () => (n.hidden = true);
      n.hidden = false;
      clearTimeout(n._timer);
      if (timeoutMs) n._timer = setTimeout(() => (n.hidden = true), timeoutMs);
    },
    /** Hinweis sofort schließen (z. B. wenn die beschriebene Aktion ausgeführt wurde) */
    hideNotice() { const n = q('.notice'); clearTimeout(n._timer); n.hidden = true; },
    time: { slider: q('.slider'), clock: q('.clock'), date: q('.date'), play: q('.play'), sky: q('.timebar .sky') },
    setLoading(msg) { q('.loading .msg').textContent = msg; },
    hideLoading() { const l = q('.loading'); l.classList.add('done'); setTimeout(() => l.remove(), 800); },
  };
}
