// Gemeinsamer Kern: Renderer, Kamera, Licht (Sonnenstand), Tilt-Shift, Suche, Auswahl.
// Wird von src/gemeinde/main.js und src/feuerwehr/main.js genutzt.
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { createSkyDome } from './sky.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import './style.css';
import { buildWorld } from './world.js';
import { sunPosition, sunVector, moonPosition, moonIllumination } from './sun.js';
import { createCelestial } from './celestial.js';
import { createSkyInfo } from './skyinfo.js';
import { TiltShiftShader } from './tiltshift.js';
import { buildUI } from './ui.js';
import { buildPois } from './pois.js';
import { LEVELS, ORDER, autoStart, createFpsWatch, weakDevice, gpuInfo, nextStep } from './quality.js';
import { LANGS, detectLang, createI18n } from './i18n.js';
import { createEvents } from './events/index.js';
import { createEventUI } from './events/ui.js';
import { createSnowfall } from './snowfall.js';
import { drawPostcard, downloadCanvas, postcardName } from './postcard.js';
import { modelMinutes } from './events.js';
import { viewPose, poseAt } from './windrose.js';

const r1 = (v) => Math.round(v * 10) / 10;
/** Nur http(s)-Links aus der Konfiguration übernehmen (kein javascript:, data: …). Gegenstück: scripts/lib/sources-page.mjs */
const safeUrl = (u) => (typeof u === 'string' && /^https?:\/\/[^\s"'<>]+$/i.test(u.trim()) ? u.trim() : '');
/** E-Mail-Adresse für „Fehler melden“ (place.json → <variante>.ui.fehlerMelden); ungültig → '' (Link entfällt) */
const safeMail = (m) => (typeof m === 'string' && /^[^\s@"'<>?&,;:]+@[^\s@"'<>?&,;:]+\.[a-z]{2,}$/i.test(m.trim()) ? m.trim() : '');
/** mailto-Link mit Betreff und Text (beides kodiert, damit Sonderzeichen in Adressen nichts kaputt machen) */
const mailto = (to, subject, body) => `mailto:${to}?subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ''}`;
const RELIEF_IDS = ['0', '1', '2', '3'];
const DEFAULT_RELIEF = '1'; // Natürlich (1×); Überhöhung ist wählbar
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };


export async function createApp(opts) {
  const { container, dataUrl, mode = 'gemeinde', themes, defaultTheme, messages } = opts;
  const cfgUi = opts.ui || {}; // place.json → <variante>.ui: { sidebar, mode, fehlerMelden, legal }
  const reportTo = safeMail(cfgUi.fehlerMelden); // „Fehler melden“ nur per E-Mail (keine Formulare, keine Cookies)
  const params = new URLSearchParams(location.search);
  const i18n = createI18n(detectLang(params.get('lang'), navigator.languages || [navigator.language]), messages);
  const { t, tr, pick, nameOf, lang } = i18n;
  document.documentElement.lang = lang;
  const title = pick(opts.title), subtitle = pick(opts.subtitle);
  if (!themes?.length) throw new Error('createApp: themes fehlen');
  const themeById = Object.fromEntries(themes.map((th) => [th.id, th]));
  // Auswahl per URL (?theme=…&q=…&relief=…&lang=…). Es wird bewusst nichts im Browser gespeichert (keine Cookies/LocalStorage).
  let theme = themeById[params.get('theme')] || themeById[defaultTheme] || themes[0];
  let urlTheme = theme.id; // Wahl der Person (für die URL); ein automatischer Wechsel ändert sie nicht
  let autoTheme = true;     // false, sobald jemand den Stil selbst wählt oder „trotzdem“ sagt
  const qParam = params.get('q');
  let qualityChoice = qParam === 'auto' || LEVELS[qParam] ? qParam : 'auto';
  const POI_MODES = ['symbols', 'plaques'];
  let poiMode = POI_MODES.includes(params.get('poi')) ? params.get('poi') : 'symbols';
  let snowOn = params.get('snow') === '1'; // Schnee (Etappe 56)
  let dayLight = 1; // Tageslicht 0…1 aus applyTime (für die Helligkeit der Schneeflocken)
  const rParam = params.get('relief');
  let reliefChoice = RELIEF_IDS.includes(rParam) ? rParam : DEFAULT_RELIEF;
  // Oberfläche: Standardwerte < place.json < URL (?ui=light|dark|auto, ?sidebar=open|closed, ?embed=1)
  const embed = params.get('embed') === '1';
  const pick3 = (v, ok, dflt) => (ok.includes(v) ? v : dflt);
  let uiMode = pick3(params.get('ui'), ['auto', 'light', 'dark'], pick3(cfgUi.mode, ['auto', 'light', 'dark'], 'auto'));
  const sbCfg = pick3(params.get('sidebar'), ['open', 'closed'], embed ? 'closed' : pick3(cfgUi.sidebar, ['open', 'closed'], 'auto'));
  const sidebar = sbCfg === 'auto' ? 'closed' : sbCfg; // Seitenleiste schiebt bei Bedarf herein
  function applyUiMode() {
    document.documentElement.dataset.ui = uiMode;
    const dark = uiMode === 'dark' || (uiMode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    if (mode !== 'feuerwehr') document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#1c1b18' : '#ece8dc');
  }
  applyUiMode();
  const ui = buildUI(container, {
    mode, title, subtitle, t, uiMode, sidebar, embed,
    languages: Object.entries(LANGS).map(([id, l]) => ({ id, label: l.label })), lang,
    themes: themes.map((th) => ({ id: th.id, label: t(`theme.${th.id}`) })), theme: theme.id, quality: qualityChoice,
    levels: ORDER.map((k) => ({ id: k, label: t(`quality.${k}`) })),
    reliefs: RELIEF_IDS.map((id) => ({ id, label: t(`relief.${id}`) })), relief: reliefChoice,
    poiModes: POI_MODES.map((id) => ({ id, label: t(`poi.mode.${id}`) })), poiMode,
  });
  function updateUrl() {
    const u = new URL(location.href);
    u.searchParams.set('theme', urlTheme);
    if (qualityChoice === 'auto') u.searchParams.delete('q'); else u.searchParams.set('q', qualityChoice);
    if (reliefChoice === DEFAULT_RELIEF) u.searchParams.delete('relief'); else u.searchParams.set('relief', reliefChoice);
    if (poiMode === 'symbols') u.searchParams.delete('poi'); else u.searchParams.set('poi', poiMode);
    if (uiMode === 'auto') u.searchParams.delete('ui'); else u.searchParams.set('ui', uiMode);
    if (snowOn) u.searchParams.set('snow', '1'); else u.searchParams.delete('snow');
    history.replaceState(null, '', u);
  }

  let data;
  try {
    const res = await fetch(dataUrl);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    data = await res.json();
  } catch (e) {
    ui.setLoading(t('err.data', { msg: e.message }));
    throw e;
  }

  // Fußzeile: Urheberangaben bleiben immer sichtbar; Einzelheiten stehen auf der Seite quellen.<sprache>.html,
  // Neuigkeiten auf neues.<sprache>.html (aus news/*.md, siehe scripts/build-news.mjs)
  const legal = cfgUi.legal || {};
  ui.setFooter({
    credits: [
      { text: t('ui.credit.osm'), href: 'https://www.openstreetmap.org/copyright' },
      ...(data.heights === 'als' ? [{ text: t('ui.credit.bev'), href: 'https://www.bev.gv.at/' }] : []),
    ],
    links: [
      { text: t('ui.credit.sources'), href: `quellen.${lang}.html${uiMode === 'auto' ? '' : `?ui=${uiMode}`}` },
      { text: t('ui.credit.news'), href: `neues.${lang}.html${uiMode === 'auto' ? '' : `?ui=${uiMode}`}` },
      ...(reportTo ? [{ text: t('ui.report'), href: mailto(reportTo, t('ui.reportSubject', { title })) }] : []),
      ...[['ui.impressum', legal.impressum], ['ui.privacy', legal.datenschutz]].map(([k, v]) => ({ text: t(k), href: safeUrl(pick(v)) })).filter((l) => l.href),
    ],
  });

  // Neuigkeiten in der Seitenleiste: Kurzliste aus dem Build (news.<sprache>.json). Fehlt sie (z. B. im Entwicklungsmodus), bleibt nur der Link.
  const newsHref = `neues.${lang}.html${uiMode === 'auto' ? '' : `?ui=${uiMode}`}`;
  ui.setNews([], newsHref, lang);
  fetch(`news.${lang}.json`).then((r) => (r.ok ? r.json() : [])).then((items) => ui.setNews(Array.isArray(items) ? items : [], newsHref, lang)).catch(() => {});

  // ---------- Renderer & Szene ----------
  const coarse = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping; // erhält Farben, fängt helle Sommersonne ab
  // Schwaches Gerät (Software-Grafik, kein WebGL 2, wenig Speicher)? Dann gleich mit dem leichteren Stil starten.
  const startWeak = qualityChoice === 'auto' ? weakDevice(gpuInfo(renderer.getContext())) : '';
  let pendingNotice = null;
  if (startWeak && theme.fallback && themeById[theme.fallback]) {
    pendingNotice = { from: theme, to: themeById[theme.fallback] };
    theme = themeById[theme.fallback];
  }
  renderer.toneMappingExposure = theme.light.exposure;
  container.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xdfeaf0, theme.fog[0], theme.fog[1]);
  scene.background = new THREE.Color(0xdfeaf0);

  const camera = new THREE.PerspectiveCamera(30, 1, 5, 30000); // kleines FOV = Miniatureffekt
  const world = buildWorld(data, theme, { roads: params.get('roads') || opts.render?.roads }); // Straßen-Darstellung: ?roads=auto|major|all|baked oder place.json → render.roads
  scene.add(world.group);
  const skyDome = createSkyDome();
  scene.add(skyDome.mesh);
  const celestial = createCelestial(); // Sonnen- und Mondscheibe (alle Stile)
  scene.add(celestial.group);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const snowfall = createSnowfall(4000); // Anzahl je Qualitätsstufe: applyQuality → setCount

  // Startpunkt: Mitte der Bebauung
  let sx = 0, sz = 0;
  const nb = data.buildings.length || 1;
  data.buildings.forEach((_, i) => { sx += world.bcx[i]; sz += world.bcz[i]; });
  const home = data.buildings.length ? { x: sx / nb, z: sz / nb } : world.center;

  const controls = new MapControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.screenSpacePanning = false;
  controls.zoomToCursor = true;
  controls.minDistance = 25;
  controls.maxDistance = 3200;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.target.set(home.x, 0, home.z);
  camera.position.set(home.x - 380, 560, home.z + 640);
  const camParam = (params.get('cam') || '').split(',').map(Number); // ?cam=x,z[,Abstand[,Peilung]]: Ansicht auf eine Stelle, optional aus Richtung Peilung in ° (0 = Norden); teilbar, nur Zahlen
  if (camParam.length >= 2 && camParam.slice(0, 2).every(Number.isFinite)) {
    const [cx, cz, cd = 220, brg] = camParam, d = Math.min(Math.max(cd || 220, 40), 3000);
    controls.target.set(cx, world.heightAt(cx, cz) * world.relief, cz);
    if (Number.isFinite(brg)) { const a = (brg * Math.PI) / 180; camera.position.set(cx + Math.sin(a) * d * 0.9, controls.target.y + d * 0.45, cz - Math.cos(a) * d * 0.9); }
    else camera.position.set(cx - d * 0.45, controls.target.y + d * 0.65, cz + d * 0.8);
  }
  controls.update();

  // ---------- Licht ----------
  // Hinweis: three.js teilt Lambert-Licht intern durch π, daher die höheren Werte
  const hemi = new THREE.HemisphereLight(0xfff4e0, 0xcfc4a8, 2.0);
  const sun = new THREE.DirectionalLight(0xfff1d6, 4.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); // wird von der Qualitätsstufe gesetzt
  const sc = sun.shadow.camera;
  sc.left = -520; sc.right = 520; sc.top = 520; sc.bottom = -520; sc.near = 10; sc.far = 4000;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
  // Mondlicht: Richtung aus dem berechneten Mondstand, Stärke aus Phase und Höhe (ohne eigene Schatten)
  const moon = new THREE.DirectionalLight(0x8fa6d8, 0.0);
  moon.position.set(-400, 700, 300);
  scene.add(hemi, sun, sun.target, moon);

  const SKY_DAY = new THREE.Color(), SKY_NIGHT = new THREE.Color(), SKY_DUSK = new THREE.Color();
  const SUN_WARM = new THREE.Color(), SUN_DAY = new THREE.Color();

  // ---------- Zeit ----------
  // Start um 12:00 (heller erster Eindruck, Sonne hoch). ?t=HH:MM gibt eine andere Uhrzeit vor (z. B. für geteilte Ansichten).
  const now = new Date();
  const tParam = (params.get('t') || '').match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  const dParam = (params.get('d') || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); // ?d=JJJJ-MM-TT: anderes Datum (z. B. zum Testen von Ereignissen)
  const time = {
    minutes: tParam ? +tParam[1] * 60 + +tParam[2] : 12 * 60,
    date: dParam ? new Date(+dParam[1], +dParam[2] - 1, +dParam[3]) : new Date(now.getFullYear(), now.getMonth(), now.getDate()),
    playing: false,
    speed: 18, // simulierte Minuten pro echte Sekunde
  };
  const pad = (n) => String(n).padStart(2, '0');
  const toDateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  ui.time.date.value = toDateStr(time.date);

  let pois = null, events = null;
  const sunDirTmp = new THREE.Vector3(), sunTrue = new THREE.Vector3(), moonTrue = new THREE.Vector3();
  const skyInfo = createSkyInfo(ui, t, data.origin);
  function applyTime() {
    const d = new Date(time.date.getFullYear(), time.date.getMonth(), time.date.getDate(), 0, Math.floor(time.minutes));
    const pos = sunPosition(d, data.origin.lat, data.origin.lon);
    const mpos = moonPosition(d, data.origin.lat, data.origin.lon);
    const illum = moonIllumination(d);
    const sinAlt = Math.sin(pos.altitude);
    const day = smooth(-0.1, 0.2, sinAlt);
    const dusk = 1 - Math.min(Math.abs(sinAlt) / 0.22, 1);
    const [vx, vy, vz] = sunVector(pos.altitude, pos.azimuth);
    sunDirTmp.set(vx, Math.max(vy, 0.05), vz).normalize();
    sun.position.copy(controls.target).addScaledVector(sunDirTmp, 1800);
    sun.target.position.copy(controls.target);
    const L = theme.light;
    sun.intensity = L.sun * smooth(-0.04, 0.12, sinAlt);
    sun.visible = sun.intensity > 0.01;
    sun.color.copy(SUN_DAY).lerp(SUN_WARM, dusk * 0.85);
    hemi.intensity = lerp(L.hemiNight, L.hemiDay, day);
    dayLight = day;
    sunTrue.set(vx, vy, vz);
    moonTrue.set(...sunVector(mpos.altitude, mpos.azimuth));
    // Mond: über dem Horizont, nach Phase gewichtet (Neumond dunkel, Vollmond voll); flach stehend weicher
    const moonUp = smooth(-0.02, 0.15, moonTrue.y);
    moon.intensity = (1 - day) * L.moon * moonUp * (0.15 + 0.85 * illum.fraction);
    moon.visible = moon.intensity > 0.01;
    moon.position.copy(moonTrue).setY(Math.max(moonTrue.y, 0.08)).normalize().multiplyScalar(1800);
    celestial.set(sunTrue, moonTrue, day, dusk, SUN_WARM);
    skyInfo.update(d, illum);
    const sky = SKY_NIGHT.clone().lerp(SKY_DAY, day).lerp(SKY_DUSK, dusk * 0.45);
    scene.background.copy(sky);
    scene.fog.color.copy(sky);
    skyDome.setSky(sky, sunDirTmp, day);
    world.terrain?.setSky(sky, sunDirTmp, day);
    pois?.setNight(1 - day);
    events?.setTime(modelMinutes(time.date, time.minutes), 1 - smooth(-0.05, 0.03, sinAlt)); // Lichter ab der Dämmerung
    const m = Math.floor(time.minutes);
    ui.time.slider.value = m;
    ui.time.clock.textContent = `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  }
  ui.time.slider.addEventListener('input', () => { time.minutes = +ui.time.slider.value; applyTime(); });
  ui.time.date.addEventListener('change', () => {
    const [y, mo, d] = ui.time.date.value.split('-').map(Number);
    if (y) { time.date = new Date(y, mo - 1, d); applyTime(); }
  });
  ui.time.play.addEventListener('click', () => {
    time.playing = !time.playing;
    ui.time.play.textContent = time.playing ? '❚❚' : '▶';
  });

  // Legende der Nutzungsebene (Farben kommen aus dem aktuellen Stil)
  function showLegend() {
    const on = ui.layers.get('zoning')?.on;
    const pal = theme.palette;
    ui.legend.show(on ? [['resi', pal.resi], ['comm', pal.comm], ['indus', pal.indus], ['landfill', pal.landfill], ['allot', pal.allot]].filter(([k]) => !['landfill', 'allot'].includes(k) || data.land?.[k]?.length).map(([k, c]) => ({ color: c, label: t(`legend.${k}`) })) : null, t('ui.legend'));
  }

  // ---------- Theme ----------
  function applyTheme(next) {
    if (next) theme = next;
    world.setTheme(theme);
    world.terrain?.setDetail(theme.detail || 0);
    world.terrain?.setWater(theme.water ? [theme.palette.water, theme.palette.stream] : null);
    skyDome.mesh.visible = !!theme.clouds;
    showLegend();
    renderer.toneMappingExposure = theme.light.exposure;
    scene.fog.near = theme.fog[0]; scene.fog.far = theme.fog[1];
    SKY_DAY.set(theme.sky.day); SKY_NIGHT.set(theme.sky.night); SKY_DUSK.set(theme.sky.dusk);
    SUN_DAY.set(theme.light.sunDay); SUN_WARM.set(theme.light.sunWarm);
    hemi.color.set(theme.light.hemiSky); hemi.groundColor.set(theme.light.hemiGround);
    moon.color.set(theme.light.moon_color);
    celestial.setTint(theme.light.moon_color);
    applyTilt();
    applyTime();
    if (composer && wantAO() !== appliedAO) setupComposer(appliedSamples); // AO nur im Stil „Foto“ und in der Stufe „Hoch“
  }

  // ---------- Nachbearbeitung ----------
  let composer = null, tiltH = null, tiltV = null, appliedAO = false;
  const wantAO = () => !!(theme.ao && LEVELS[level]?.ao);
  const size = new THREE.Vector2();
  function setupComposer(samples) {
    composer?.dispose();
    renderer.getDrawingBufferSize(size);
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    appliedAO = wantAO();
    if (appliedAO) {
      const ao = new GTAOPass(scene, camera, size.x, size.y);
      ao.output = GTAOPass.OUTPUT.Default;
      const aoRender = ao.render.bind(ao); // Himmelskuppel nicht in die Tiefen-/Normalenpassage geben
      ao.render = (...args) => { const v = skyDome.mesh.visible, c = celestial.group.visible; skyDome.mesh.visible = false; celestial.group.visible = false; aoRender(...args); skyDome.mesh.visible = v; celestial.group.visible = c; };
      ao.updateGtaoMaterial({ radius: 4, distanceExponent: 1.5, thickness: 6, scale: 1.2, samples: 12 });
      ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, rings: 2, samples: 12 });
      composer.addPass(ao);
    }
    tiltH = new ShaderPass(TiltShiftShader); tiltV = new ShaderPass(TiltShiftShader);
    tiltH.uniforms.dir.value = new THREE.Vector2(1, 0); tiltV.uniforms.dir.value = new THREE.Vector2(0, 1);
    tiltH.uniforms.resolution.value = new THREE.Vector2(size.x, size.y);
    tiltV.uniforms.resolution.value = new THREE.Vector2(size.x, size.y);
    composer.addPass(tiltH); composer.addPass(tiltV);
    composer.addPass(new OutputPass());
    applyTilt();
  }

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (composer) {
      composer.setSize(w, h);
      renderer.getDrawingBufferSize(size);
      for (const p of [tiltH, tiltV]) p.uniforms.resolution.value.set(size.x, size.y);
    }
  }
  new ResizeObserver(resize).observe(container);

  // ---------- Qualität ----------
  const watch = createFpsWatch();
  let level = qualityChoice === 'auto' ? autoStart(coarse) : qualityChoice;
  let appliedSamples = -1;
  function applyQuality() {
    const q = LEVELS[level];
    snowfall.setCount(q.snow);
    renderer.setPixelRatio(Math.min(devicePixelRatio, q.pixelRatio, coarse ? 1.5 : 9));
    // Schatten
    const wasOn = renderer.shadowMap.enabled;
    renderer.shadowMap.enabled = q.shadows > 0;
    sun.castShadow = q.shadows > 0;
    if (q.shadows > 0 && sun.shadow.mapSize.x !== q.shadows) {
      sun.shadow.mapSize.set(q.shadows, q.shadows);
      sun.shadow.map?.dispose(); sun.shadow.map = null;
    }
    if (wasOn !== renderer.shadowMap.enabled) scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true)); });
    // Nachbearbeitung (Miniatur-Unschärfe, geglättete Kanten)
    if (q.post && (appliedSamples !== q.msaa || appliedAO !== wantAO())) { setupComposer(q.msaa); appliedSamples = q.msaa; }
    if (!q.post) appliedSamples = -1;
    world.setTreeDensity(q.trees);
    pois?.setDensity(q.trees);
    events?.setQuality(level);
    resize();
    ui.look.setQualityInfo(qualityChoice === 'auto' ? t('ui.autoInfo', { level: t(`quality.${level}`) }) : '');
    watch.reset();
  }
  const tilt = { on: true };
  function applyTilt() {
    if (!tiltH) return;
    const a = tilt.on ? theme.tilt : 0;
    tiltH.uniforms.amount.value = tiltV.uniforms.amount.value = a;
  }

  // ---------- Auswahl, Picker ----------
  const pickers = [];
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let highlight = null;

  function selectBuilding(idx, { fly = false } = {}) {
    if (highlight) { scene.remove(highlight); highlight.geometry.dispose(); highlight = null; }
    const b = data.buildings[idx];
    highlight = world.makeHighlight(idx);
    scene.add(highlight);
    const kind = tr(`btype.${b.l}`, b.l); // alte Daten enthalten noch Klartext statt Schlüssel
    const bname = nameOf(b);
    const title = bname || b.a || kind;
    const sub = bname && b.a ? b.a : bname || b.a ? kind : '';
    const osmUrl = `https://www.openstreetmap.org/${b.i > 0 ? 'way' : 'relation'}/${Math.abs(b.i)}`;
    ui.showInfo({
      title, sub,
      rows: [
        [t('info.type'), b.n || b.a ? kind : undefined],
        [t('info.height'), `${r1(b.h + (b.rr || 0))} m${b.e ? ` (${t('info.estimated')})` : b.ha ? ` (${t('info.laser')})` : ''}`],
        [t('info.eave'), b.rr ? `${b.h} m` : undefined],
        [t('info.roof'), b.r ? t(`roof.${b.r}`) : undefined],
        [t('info.elevation'), b.el !== undefined ? t('info.groundElevation', { m: b.el }) : undefined],
        [t('info.levels'), b.lv],
      ],
      links: [
        { href: osmUrl, text: t('info.osm') },
        ...(reportTo ? [{ href: mailto(reportTo, t('info.reportSubject', { what: [title, sub].filter(Boolean).join(', ') }), t('info.reportBody', { osm: osmUrl })), text: t('info.report') }] : []),
      ],
      // z. B. „Christkind hierher schicken“; nach dem Klick schließt die Infokarte, damit man den Flug sieht
      actions: (eventUI?.buildingActions(world.bcx[idx], world.bcz[idx], b) || []).map((a) => ({ ...a, run: () => { clearSelection(); a.run(); } })),
    });
    if (fly) flyTo(world.bcx[idx], world.bcz[idx], 160);
  }
  pickers.push((ray) => {
    if (!world.buildingMesh) return null;
    const hit = ray.intersectObject(world.buildingMesh, false)[0];
    if (!hit) return null;
    const idx = world.buildingMesh.geometry.attributes.bid.getX(hit.face.a);
    return { distance: hit.distance, select: () => selectBuilding(idx) };
  });

  function clearSelection() {
    if (highlight) { scene.remove(highlight); highlight.geometry.dispose(); highlight = null; }
    ui.hideInfo();
  }

  let down = null;
  const el = renderer.domElement;
  el.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  el.addEventListener('pointerup', (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const dt = performance.now() - down.t;
    down = null;
    if (moved > 6 || dt > 450) return;
    const r = el.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    let best = null;
    for (const p of pickers) { const h = p(raycaster); if (h && (!best || h.distance < best.distance)) best = h; }
    if (best) best.select(); else clearSelection();
  });

  // ---------- Suche ----------
  const index = [];
  data.buildings.forEach((b, i) => {
    if (b.a || b.n) { const kind = tr(`btype.${b.l}`, b.l); index.push({ i, key: `${b.n || ''} ${b.ne || ''} ${b.a || ''} ${kind}`.toLowerCase(), label: nameOf(b) || b.a, sub: nameOf(b) && b.a ? b.a : kind }); }
  });
  const extraSearch = [];
  ui.onSearch((qs) => {
    const terms = qs.toLowerCase().split(/\s+/).filter(Boolean);
    const own = index.filter((e) => terms.every((t) => e.key.includes(t))).slice(0, 8).map((e) => ({ ...e, kind: 'building' }));
    const extra = extraSearch.flatMap((fn) => fn(terms));
    return [...extra, ...own].slice(0, 8);
  });
  ui.onPick((item) => {
    if (item.kind === 'building') selectBuilding(item.i, { fly: true });
    else if (item.go) item.go();
  });

  // ---------- Kamerafahrt ----------
  let tween = null;
  function flyTo(x, z, dist = 200) {
    const from = { t: controls.target.clone(), off: camera.position.clone().sub(controls.target) };
    const dir = from.off.clone().normalize();
    const to = { t: new THREE.Vector3(x, world.heightAt(x, z) * world.relief, z), off: dir.multiplyScalar(Math.min(dist, Math.max(from.off.length(), 60))) };
    tween = { from, to, start: performance.now(), dur: 1100 };
  }
  function stepTween(now) {
    if (!tween) return;
    const k = Math.min((now - tween.start) / tween.dur, 1);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    if (tween.az) { // Drehung um den Zielpunkt auf kürzestem Weg (Abstand und Neigung bleiben)
      const { a0, da, h, y } = tween.az, a = a0 + da * e;
      camera.position.set(controls.target.x + h * Math.sin(a), controls.target.y + y, controls.target.z + h * Math.cos(a));
      if (k >= 1) tween = null;
      return;
    }
    if (tween.pose) { // Windrose: Flug zum Kartenrand
      const p = poseAt(tween.pose.from, tween.pose.to, e);
      controls.target.set(p.target.x, p.target.y, p.target.z); camera.position.set(p.camera.x, p.camera.y, p.camera.z);
      if (k >= 1) tween = null;
      return;
    }
    controls.target.lerpVectors(tween.from.t, tween.to.t, e);
    const off = tween.from.off.clone().lerp(tween.to.off, e);
    camera.position.copy(controls.target).add(off);
    if (k >= 1) tween = null;
  }

  // ---------- Ebenen-Schalter ----------
  // group: main = Schnellauswahl im Hauptpanel, more = „Weitere Ebenen“; topics: siehe layers.js
  const layerDefs = [
    ['buildings', 'main', []], ['roads', 'main', []], ['trees', 'main', ['nature']], ['water', 'main', ['nature']],
    ['land', 'more', ['nature']], ['sport', 'more', ['leisure']], ['details', 'more', ['infra']],
  ];
  for (const [id, group, topics] of layerDefs) if (world.layers[id]) ui.addLayer(id, t(`layer.${id}`), true, (on) => (world.layers[id].visible = on), { group, topics });
  // Standard an: färbt nur Vertexfarben um und backt die Geländetextur einmal neu, danach keine Laufzeitkosten
  world.setZoning(true);
  ui.addLayer('zoning', t('layer.zoning'), true, (on) => { world.setZoning(on); showLegend(); }, { group: 'more', topics: ['nature'] });
  showLegend();
  ui.addLayer('tilt', t('layer.tilt'), true, (on) => { tilt.on = on; applyTilt(); }, { group: 'more', section: 'effects' });
  // Schnee (Etappe 56): Schneedecke (färbt um) und Schneefall (Shader, nicht bei „Bewegung reduzieren“); Zustand in ?snow=1.
  // Eigenes Symbol in der Themenleiste (Thema „Wetter“); die geplante Wetter-Ebene kann später setSnow() selbst steuern.
  scene.add(snowfall.obj);
  ui.addLayer('snow', t('layer.snow'), snowOn, (on) => { snowOn = on; world.setSnow(on ? 1 : 0); snowfall.visible = on && !reducedMotion; updateUrl(); }, { group: 'more', topics: ['weather'] });

  // ---------- Punkte (Haltestellen, Service, Laternen, benannte Orte) ----------
  pois = buildPois(data, i18n);
  pois.setMode(poiMode);
  function applyRelief() {
    world.setRelief(+reliefChoice);
    pois.elevate(world.heightAt, world.relief);
    events?.elevate();
  }
  applyRelief();
  ui.look.showRelief(!!world.terrain);
  for (const l of pois.layers) { scene.add(l.obj); ui.addLayer(l.id, l.label, l.on ?? true, (on) => (l.obj.visible = on), { group: l.group, topics: l.topics }); }
  pickers.push((ray) => {
    const h = pois.pick(ray);
    return h && { distance: h.distance, select: () => { clearSelection(); ui.showInfo(h.info); } };
  });
  extraSearch.push((terms) => pois.search(terms).map((r) => ({ ...r, go: () => flyTo(r.at[0], r.at[1], 200) })));

  // Windrose: zum Kartenrand in der gewählten Richtung fliegen und den Ort von dort betrachten
  ui.rose.onPick((deg) => {
    const damp = controls.enableDamping; controls.enableDamping = false; controls.update(); controls.enableDamping = damp;
    const from = { target: controls.target.clone(), camera: camera.position.clone() };
    const to = viewPose({ bounds: world.bounds, center: world.center, deg, groundY: (x, z) => world.heightAt(x, z) * world.relief });
    tween = { pose: { from, to }, start: performance.now(), dur: 2200 };
  });

  // ---------- Ereignisse (Weihnachtsbaum, Feuerwerk …) aus places/<ort>/events.json ----------
  // Hinweise („Jetzt ansehen“, „Folgen“) und Kamera-Verfolgung: events/ui.js
  const setWallTime = (min) => { // Wanduhr-Minuten → Zeitleiste (UTC-Felder, siehe events.js)
    const d = new Date(min * 60000);
    time.date = new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); time.minutes = d.getUTCHours() * 60 + d.getUTCMinutes();
    ui.time.date.value = toDateStr(time.date); time.playing = false; ui.time.play.textContent = '▶';
    applyTime();
  };
  let eventUI = null;
  events = createEvents({ scene, events: opts.events || [], origin: data.origin, world, buildings: data.buildings, i18n, reducedMotion, onStart: (ev, inst) => eventUI.onStart(ev, inst) });
  eventUI = createEventUI({ ui, i18n, controls, camera, setWallTime, flyTo, toXZ: events.toXZ, bounds: world.bounds, placeName: data.name, reducedMotion });
  pickers.push((ray) => { const h = events.pick(ray); return h && { distance: h.distance, select: () => { clearSelection(); ui.showInfo(h.info); } }; });
  applyTime();

  // ---------- Schleife ----------
  const clamp = world.bounds;
  // Nordpfeil: Klick richtet die Ansicht nach Norden aus (gleicher Abstand und gleiche Neigung)
  ui.compass.onClick(() => {
    const damp = controls.enableDamping; controls.enableDamping = false; controls.update(); controls.enableDamping = damp; // Restschwung der Maus verwerfen
    const off = camera.position.clone().sub(controls.target), a0 = Math.atan2(off.x, off.z); // 0 = Kamera im Süden, Blick nach Norden
    const da = -Math.atan2(Math.sin(a0), Math.cos(a0)); // kürzester Weg nach 0
    tween = { az: { a0, da, h: Math.hypot(off.x, off.z) || 1, y: off.y }, start: performance.now(), dur: 600 };
  });


  let last = performance.now();
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    if (time.playing) {
      time.minutes += dt * time.speed;
      if (time.minutes >= 1440) { time.minutes -= 1440; time.date = new Date(time.date.getTime() + 86400000); ui.time.date.value = toDateStr(time.date); }
      applyTime();
    }
    stepTween(now);
    if (world.terrain && !eventUI?.following) { // Kamerafokus folgt dem Gelände (weich); beim „Folgen“ nicht
      const dy = (world.heightAt(controls.target.x, controls.target.z) * world.relief - controls.target.y) * 0.12;
      controls.target.y += dy; camera.position.y += dy;
    }
    eventUI?.frame(); // „Christkind folgen“
    controls.target.x = Math.min(Math.max(controls.target.x, clamp.minX), clamp.maxX);
    controls.target.z = Math.min(Math.max(controls.target.z, clamp.minZ), clamp.maxZ);
    controls.update();
    ui.compass.set(THREE.MathUtils.radToDeg(controls.getAzimuthalAngle()));
    pois?.update(now / 1000, camera, renderer.domElement.clientHeight * renderer.getPixelRatio());
    events?.update(now / 1000, dt, camera, renderer);
    const dist = camera.position.distanceTo(controls.target);
    snowfall.update(now / 1000, camera, dist, renderer.domElement.clientHeight * renderer.getPixelRatio(), dayLight);
    camera.near = Math.min(Math.max(dist * 0.03, 1), 200);
    camera.far = dist * 14 + 6000;
    camera.updateProjectionMatrix();
    const clockSec = reducedMotion ? 0 : now / 1000;
    skyDome.setTime(clockSec); skyDome.follow(camera); celestial.follow(camera); world.terrain?.setTime(clockSec);
    // Sonne + Schattenfenster folgen dem Kamerafokus
    sunDirTmp.copy(sun.position).sub(sun.target.position).normalize();
    sun.target.position.copy(controls.target);
    sun.position.copy(controls.target).addScaledVector(sunDirTmp, 1800);
    const half = Math.min(Math.max(dist * 0.9, 120), 900);
    if (Math.abs(sc.right - half) > 20) { sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.updateProjectionMatrix(); }
    world.terrain?.sync(renderer, LEVELS[level].terrainTex); // flache Ebenen neu backen, falls nötig
    if (LEVELS[level].post && composer) composer.render(); else renderer.render(scene, camera);
    if (qualityChoice === 'auto' && watch.tick(now)) {
      // Hoch → Mittel → leichterer Stil (mit Hinweis) → Niedrig
      const step = nextStep({ level, theme, themeIds: Object.keys(themeById), allowTheme: autoTheme });
      if (step?.level) { level = step.level; applyQuality(); }
      if (step?.theme) { const from = theme; autoSwitchTheme(from, themeById[step.theme]); }
    }
    requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => watch.reset());
  // Automatischer Stilwechsel: nur anzeigen, nicht in die URL schreiben; „trotzdem“ schaltet zurück und die Automatik ab.
  function autoSwitchTheme(from, to) {
    applyTheme(to); ui.look.setTheme(to.id); watch.reset();
    notifySwitch(from, to);
  }
  function notifySwitch(from, to) {
    const name = (th) => t(`theme.${th.id}`);
    ui.notice(t('ui.styleFallback', { from: name(from), to: name(to) }), {
      label: t('ui.styleKeep', { from: name(from) }),
      run: () => { autoTheme = false; applyTheme(from); ui.look.setTheme(from.id); watch.reset(); },
    });
  }
  applyTheme();
  applyQuality();
  if (pendingNotice) { ui.look.setTheme(theme.id); notifySwitch(pendingNotice.from, pendingNotice.to); }
  ui.look.onTheme((id) => { autoTheme = false; urlTheme = id; applyTheme(themeById[id]); ui.look.setTheme(id); updateUrl(); });
  ui.uiMode.onChange((m) => { uiMode = m; applyUiMode(); updateUrl(); });
  ui.look.onLanguage((id) => { const u = new URL(location.href); u.searchParams.set('lang', id); location.assign(u); }); // Neuladen: einfach und robust
  ui.look.onPoi?.((id) => { poiMode = id; pois.setMode(id); updateUrl(); });
  ui.look.onRelief((id) => { reliefChoice = id; clearSelection(); applyRelief(); updateUrl(); });
  // Postkarte (Etappe 56): einmal rendern und sofort lesen (der Zeichenpuffer wird nicht aufbewahrt), Titel + Quellen darauf
  ui.look.onPostcard(async () => {
    if (LEVELS[level].post && composer) composer.render(); else renderer.render(scene, camera);
    const mins = Math.floor(time.minutes), when = new Date(time.date.getFullYear(), time.date.getMonth(), time.date.getDate(), 0, mins);
    const line = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(when);
    const credits = [t('ui.credit.osm'), ...(data.heights === 'als' ? [t('ui.credit.bev')] : []), t('postcard.note')].join(' · ');
    const cv = drawPostcard(renderer.domElement, { title, line, credits, font: getComputedStyle(document.body).fontFamily });
    const ok = await downloadCanvas(cv, postcardName(title, when));
    ui.notice(t(ok ? 'postcard.done' : 'postcard.fail'), null, 6000);
  });
  ui.look.onQuality((id) => {
    qualityChoice = id;
    level = id === 'auto' ? autoStart(coarse) : id;
    applyQuality(); updateUrl();
  });
  requestAnimationFrame(frame);
  ui.hideLoading();

  return {
    THREE, scene, camera, controls, renderer, world, data, ui, t, i18n,
    addPicker: (fn) => pickers.push(fn),
    addSearch: (fn) => extraSearch.push(fn),
    flyTo, clearSelection,
    /** Zusatzebene (z. B. Feuerwehr). opts: { group, topics, section } */
    addLayer(id, label, obj, checked = true, opts = { group: 'more' }) { scene.add(obj); ui.addLayer(id, label, checked, (on) => (obj.visible = on), opts); },
  };
}
