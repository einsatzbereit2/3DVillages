// Oberfläche: Titel, Suche, Ebenen, Zeitleiste, Infokarte, Quellen-Dialog.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function buildUI(root, { mode, title, subtitle, sourcesHtml, themes = [], theme, quality = 'auto', levels = [], reliefs = [], relief, t, languages = [], lang }) {
  const intern = mode === 'feuerwehr';
  if (intern) document.body.classList.add('intern');
  const el = document.createElement('div');
  el.className = 'ui';
  el.innerHTML = `
    ${intern ? '<div class="banner"></div>' : ''}
    <header class="brand card"><b>${esc(title)}</b><span>${esc(subtitle)}</span>${intern ? `<br><span class="tag">${esc(t('ui.internal'))}</span>` : ''}</header>
    <div class="search">
      <input type="search" placeholder="${esc(t('ui.search'))}" aria-label="${esc(t('ui.searchAria'))}" autocomplete="off">
      <ul class="results card" role="listbox"></ul>
    </div>
    <aside class="layers card"><h4>${esc(t('ui.layers'))}</h4><div class="layer-list"></div>
      <h4 class="look-h">${esc(t('ui.display'))}</h4>
      <div class="look">
        ${themes.length > 1 ? `<label>${esc(t('ui.style'))} <select class="sel-theme" aria-label="${esc(t('ui.style'))}">${themes.map((t) => `<option value="${esc(t.id)}"${t.id === theme ? ' selected' : ''}>${esc(t.label)}</option>`).join('')}</select></label>` : ''}
        <label>${esc(t('ui.quality'))} <select class="sel-q" aria-label="${esc(t('ui.quality'))}"><option value="auto"${quality === 'auto' ? ' selected' : ''}>${esc(t('ui.auto'))}</option>${levels.map((l) => `<option value="${esc(l.id)}"${l.id === quality ? ' selected' : ''}>${esc(l.label)}</option>`).join('')}</select></label>
        ${reliefs.length ? `<label>${esc(t('ui.relief'))} <select class="sel-relief" aria-label="${esc(t('ui.relief'))}">${reliefs.map((r) => `<option value="${esc(r.id)}"${r.id === relief ? ' selected' : ''}>${esc(r.label)}</option>`).join('')}</select></label>` : ''}
        ${languages.length > 1 ? `<label>${esc(t('ui.language'))} <select class="sel-lang" aria-label="${esc(t('ui.language'))}">${languages.map((l) => `<option value="${esc(l.id)}"${l.id === lang ? ' selected' : ''}>${esc(l.label)}</option>`).join('')}</select></label>` : ''}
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
    <button class="sourcebtn">${esc(t('ui.sources'))}</button>
    <div class="modal" hidden><div class="card"><h2>${esc(t('ui.sources'))}</h2><div class="sources">${sourcesHtml}</div><button>${esc(t('ui.close'))}</button></div></div>
    <div class="loading"><b>${esc(title)}</b><span class="msg">${esc(t('ui.loading'))}</span></div>`;
  root.appendChild(el);
  const q = (s) => el.querySelector(s);

  const input = q('.search input'), results = q('.results');
  const info = q('.info'), modal = q('.modal');
  let searchCb = () => [], pickCb = () => {};

  input.addEventListener('input', () => {
    const items = input.value.trim().length >= 2 ? searchCb(input.value.trim()) : [];
    results.innerHTML = items.map((it, i) => `<li role="option" data-i="${i}">${esc(it.label)}<small>${esc(it.sub || '')}</small></li>`).join('');
    results._items = items;
  });
  results.addEventListener('click', (e) => {
    const li = e.target.closest('li'); if (!li) return;
    pickCb(results._items[+li.dataset.i]);
    results.innerHTML = ''; input.value = ''; input.blur();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && results._items?.length) { pickCb(results._items[0]); results.innerHTML = ''; input.value = ''; input.blur(); }
    if (e.key === 'Escape') { results.innerHTML = ''; input.blur(); }
  });

  q('.info .close').onclick = () => (info.hidden = true);
  q('.sourcebtn').onclick = () => (modal.hidden = false);
  modal.addEventListener('click', (e) => { if (e.target === modal || e.target.tagName === 'BUTTON') modal.hidden = true; });

  const selLang = q('.sel-lang'), selTheme = q('.sel-theme'), selQ = q('.sel-q'), selRelief = q('.sel-relief'), qinfo = q('.qinfo');

  return {
    el,
    look: {
      onTheme(fn) { selTheme?.addEventListener('change', () => fn(selTheme.value)); },
      onLanguage(fn) { selLang?.addEventListener('change', () => fn(selLang.value)); },
      showRelief(on) { const l = selRelief?.closest('label'); if (l) l.hidden = !on; },
      onRelief(fn) { selRelief?.addEventListener('change', () => fn(selRelief.value)); },
      onQuality(fn) { selQ.addEventListener('change', () => fn(selQ.value)); },
      setQualityInfo(t) { qinfo.textContent = t; qinfo.hidden = !t; },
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
    time: {
      slider: q('.slider'), clock: q('.clock'), date: q('.date'), play: q('.play'),
    },
    setSources(html) { q('.sources').innerHTML = html; },
    setLoading(msg) { q('.loading .msg').textContent = msg; },
    hideLoading() { const l = q('.loading'); l.classList.add('done'); setTimeout(() => l.remove(), 800); },
  };
}
