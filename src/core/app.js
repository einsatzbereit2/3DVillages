// Gemeinsamer Kern: Renderer, Kamera, Licht (Sonnenstand), Tilt-Shift, Suche, Auswahl.
// Wird von src/gemeinde/main.js und src/feuerwehr/main.js genutzt.
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import './style.css';
import { buildWorld } from './world.js';
import { sunPosition, sunVector } from './sun.js';
import { TiltShiftShader } from './tiltshift.js';
import { buildUI } from './ui.js';
import { buildPois } from './pois.js';
import { LEVELS, ORDER, autoStart, createFpsWatch } from './quality.js';

const r1 = (v) => Math.round(v * 10) / 10;
const RELIEFS = [{ id: '0', label: 'Flach' }, { id: '1', label: 'Natürlich (1×)' }, { id: '2', label: 'Überhöht (2×)' }, { id: '3', label: 'Stark (3×)' }];
const DEFAULT_RELIEF = '2';
const ROOF_LABEL = { 1: 'Satteldach', 2: 'Walmdach', 3: 'Pultdach' };
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

const SOURCES_PUBLIC = `
  <p><b>Kartendaten:</b> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap-Mitwirkende</a>, Lizenz ODbL 1.0.
  Gebäude, Straßen, Gleise, Gewässer, Grünflächen und Bäume stammen aus OpenStreetMap.</p>
  <p><b>Hinweis:</b> Dies ist eine künstlerische Darstellung, kein amtlicher Plan. Wo OpenStreetMap keine Gebäudehöhe kennt, ist sie geschätzt (in der Infokarte gekennzeichnet).
  Dächer und Farben sind vereinfacht. Das Gelände ist, soweit dargestellt, vereinfacht und überhöht.</p>
  <p><b>Datenschutz:</b> Die Seite läuft komplett im Browser, setzt keine Cookies, nutzt keine Tracker und lädt keine Inhalte von Drittanbietern.</p>
  <p><b>Fehler gefunden?</b> Fehlende oder falsche Gebäude lassen sich direkt in OpenStreetMap verbessern; sie erscheinen nach dem nächsten Datenstand hier.</p>`;

export async function createApp(opts) {
  const { container, dataUrl, mode = 'gemeinde', title, subtitle, extraSourcesHtml = '', themes, defaultTheme } = opts;
  if (!themes?.length) throw new Error('createApp: themes fehlen');
  const themeById = Object.fromEntries(themes.map((t) => [t.id, t]));
  // Auswahl per URL (?theme=…&q=…). Es wird bewusst nichts im Browser gespeichert (keine Cookies/LocalStorage).
  const params = new URLSearchParams(location.search);
  let theme = themeById[params.get('theme')] || themeById[defaultTheme] || themes[0];
  const qParam = params.get('q');
  let qualityChoice = qParam === 'auto' || LEVELS[qParam] ? qParam : 'auto';
  const rParam = params.get('relief');
  let reliefChoice = RELIEFS.some((r) => r.id === rParam) ? rParam : DEFAULT_RELIEF;
  const ui = buildUI(container, {
    mode, title, subtitle, sourcesHtml: SOURCES_PUBLIC + extraSourcesHtml,
    themes: themes.map((t) => ({ id: t.id, label: t.label })), theme: theme.id, quality: qualityChoice,
    levels: ORDER.map((k) => ({ id: k, label: LEVELS[k].label })),
    reliefs: RELIEFS, relief: reliefChoice,
  });
  function updateUrl() {
    const u = new URL(location.href);
    u.searchParams.set('theme', theme.id);
    if (qualityChoice === 'auto') u.searchParams.delete('q'); else u.searchParams.set('q', qualityChoice);
    if (reliefChoice === DEFAULT_RELIEF) u.searchParams.delete('relief'); else u.searchParams.set('relief', reliefChoice);
    history.replaceState(null, '', u);
  }

  let data;
  try {
    const res = await fetch(dataUrl);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    data = await res.json();
  } catch (e) {
    ui.setLoading('Daten konnten nicht geladen werden (' + e.message + '). Wurde "npm run data" ausgeführt und der Entwicklungsserver danach neu gestartet?');
    throw e;
  }

  const heightsHtml = data.heights === 'als'
    ? `<p><b>Gebäudehöhen:</b> aus dem Laserscan-Höhenmodell (Oberflächen- minus Geländemodell) © Bundesamt für Eich- und Vermessungswesen (BEV), Lizenz <a href="https://creativecommons.org/licenses/by/4.0/deed.de" target="_blank" rel="noopener">CC BY 4.0</a>, bearbeitet. Dächer sind vereinfacht dargestellt.${data.terrainGrid ? ' Das Gelände stammt aus dem Geländemodell desselben Datensatzes und ist in der Darstellung überhöht.' : ''}</p>` : '';
  if (heightsHtml) ui.setSources(SOURCES_PUBLIC + heightsHtml + extraSourcesHtml);

  // ---------- Renderer & Szene ----------
  const coarse = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping; // erhält Farben, fängt helle Sommersonne ab
  renderer.toneMappingExposure = theme.light.exposure;
  container.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xdfeaf0, theme.fog[0], theme.fog[1]);
  scene.background = new THREE.Color(0xdfeaf0);

  const camera = new THREE.PerspectiveCamera(30, 1, 5, 30000); // kleines FOV = Miniatureffekt
  const world = buildWorld(data, theme);
  scene.add(world.group);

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
  const moon = new THREE.DirectionalLight(0x8fa6d8, 0.0);
  moon.position.set(-400, 700, 300);
  scene.add(hemi, sun, sun.target, moon);

  const SKY_DAY = new THREE.Color(), SKY_NIGHT = new THREE.Color(), SKY_DUSK = new THREE.Color();
  const SUN_WARM = new THREE.Color(), SUN_DAY = new THREE.Color();

  // ---------- Zeit ----------
  const now = new Date();
  const time = {
    minutes: now.getHours() * 60 + now.getMinutes(),
    date: new Date(now.getFullYear(), now.getMonth(), now.getDate()),
    playing: false,
    speed: 18, // simulierte Minuten pro echte Sekunde
  };
  const pad = (n) => String(n).padStart(2, '0');
  const toDateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  ui.time.date.value = toDateStr(time.date);

  let pois = null;
  const sunDirTmp = new THREE.Vector3();
  function applyTime() {
    const d = new Date(time.date.getFullYear(), time.date.getMonth(), time.date.getDate(), 0, Math.floor(time.minutes));
    const pos = sunPosition(d, data.origin.lat, data.origin.lon);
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
    moon.intensity = (1 - day) * L.moon;
    const sky = SKY_NIGHT.clone().lerp(SKY_DAY, day).lerp(SKY_DUSK, dusk * 0.45);
    scene.background.copy(sky);
    scene.fog.color.copy(sky);
    pois?.setNight(1 - day);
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

  // ---------- Theme ----------
  function applyTheme(next) {
    if (next) theme = next;
    world.setTheme(theme);
    renderer.toneMappingExposure = theme.light.exposure;
    scene.fog.near = theme.fog[0]; scene.fog.far = theme.fog[1];
    SKY_DAY.set(theme.sky.day); SKY_NIGHT.set(theme.sky.night); SKY_DUSK.set(theme.sky.dusk);
    SUN_DAY.set(theme.light.sunDay); SUN_WARM.set(theme.light.sunWarm);
    hemi.color.set(theme.light.hemiSky); hemi.groundColor.set(theme.light.hemiGround);
    moon.color.set(theme.light.moon_color);
    applyTilt();
    applyTime();
  }

  // ---------- Nachbearbeitung ----------
  let composer = null, tiltH = null, tiltV = null;
  const size = new THREE.Vector2();
  function setupComposer(samples) {
    composer?.dispose();
    renderer.getDrawingBufferSize(size);
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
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
    if (q.post && appliedSamples !== q.msaa) { setupComposer(q.msaa); appliedSamples = q.msaa; }
    if (!q.post) appliedSamples = -1;
    world.setTreeDensity(q.trees);
    pois?.setDensity(q.trees);
    resize();
    ui.look.setQualityInfo(qualityChoice === 'auto' ? `Auto: ${q.label}` : '');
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
    const title = b.n || b.a || b.l;
    const sub = b.n && b.a ? b.a : b.n || b.a ? b.l : '';
    ui.showInfo({
      title, sub,
      rows: [
        ['Art', b.n || b.a ? b.l : undefined],
        ['Höhe', `${r1(b.h + (b.rr || 0))} m${b.e ? ' (geschätzt)' : b.ha ? ' (Laserscan)' : ''}`],
        ['Traufe', b.rr ? `${b.h} m` : undefined],
        ['Dach', ROOF_LABEL[b.r]],
        ['Seehöhe', b.el !== undefined ? `${b.el} m ü. A. (Gelände)` : undefined],
        ['Geschosse', b.lv],
      ],
      links: [{ href: `https://www.openstreetmap.org/${b.i > 0 ? 'way' : 'relation'}/${Math.abs(b.i)}`, text: 'In OpenStreetMap ansehen / korrigieren' }],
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
    if (b.a || b.n) index.push({ i, key: `${b.n || ''} ${b.a || ''} ${b.l}`.toLowerCase(), label: b.n || b.a, sub: b.n && b.a ? b.a : b.l });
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
    controls.target.lerpVectors(tween.from.t, tween.to.t, e);
    const off = tween.from.off.clone().lerp(tween.to.off, e);
    camera.position.copy(controls.target).add(off);
    if (k >= 1) tween = null;
  }

  // ---------- Ebenen-Schalter ----------
  const layerDefs = [['buildings', 'Gebäude'], ['roads', 'Straßen & Gleise'], ['land', 'Flächen & Felder'], ['water', 'Gewässer'], ['trees', 'Bäume'], ['sport', 'Sport & Spiel']];
  for (const [id, label] of layerDefs) if (world.layers[id]) ui.addLayer(id, label, true, (on) => (world.layers[id].visible = on));
  ui.addLayer('tilt', 'Miniatur-Unschärfe', true, (on) => { tilt.on = on; applyTilt(); });

  // ---------- Punkte (Haltestellen, Service, Laternen, benannte Orte) ----------
  pois = buildPois(data);
  function applyRelief() {
    world.setRelief(+reliefChoice);
    pois.elevate(world.heightAt, world.relief);
  }
  applyRelief();
  ui.look.showRelief(!!world.terrain);
  for (const l of pois.layers) { scene.add(l.obj); ui.addLayer(l.id, l.label, true, (on) => (l.obj.visible = on)); }
  pickers.push((ray) => {
    const h = pois.pick(ray);
    return h && { distance: h.distance, select: () => { clearSelection(); ui.showInfo(h.info); } };
  });
  extraSearch.push((terms) => pois.search(terms).map((r) => ({ ...r, go: () => flyTo(r.at[0], r.at[1], 200) })));

  // ---------- Schleife ----------
  const clamp = world.bounds;
  let last = performance.now();
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    if (time.playing) {
      time.minutes += dt * time.speed;
      if (time.minutes >= 1440) { time.minutes -= 1440; time.date = new Date(time.date.getTime() + 86400000); ui.time.date.value = toDateStr(time.date); }
      applyTime();
    }
    stepTween(now);
    if (world.terrain) { // Kamerafokus folgt dem Gelände (weich)
      const dy = (world.heightAt(controls.target.x, controls.target.z) * world.relief - controls.target.y) * 0.12;
      controls.target.y += dy; camera.position.y += dy;
    }
    controls.target.x = Math.min(Math.max(controls.target.x, clamp.minX), clamp.maxX);
    controls.target.z = Math.min(Math.max(controls.target.z, clamp.minZ), clamp.maxZ);
    controls.update();
    const dist = camera.position.distanceTo(controls.target);
    camera.near = Math.min(Math.max(dist * 0.03, 1), 200);
    camera.far = dist * 14 + 6000;
    camera.updateProjectionMatrix();
    // Sonne + Schattenfenster folgen dem Kamerafokus
    sunDirTmp.copy(sun.position).sub(sun.target.position).normalize();
    sun.target.position.copy(controls.target);
    sun.position.copy(controls.target).addScaledVector(sunDirTmp, 1800);
    const half = Math.min(Math.max(dist * 0.9, 120), 900);
    if (Math.abs(sc.right - half) > 20) { sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.updateProjectionMatrix(); }
    world.terrain?.sync(renderer, LEVELS[level].terrainTex); // flache Ebenen neu backen, falls nötig
    if (LEVELS[level].post && composer) composer.render(); else renderer.render(scene, camera);
    if (qualityChoice === 'auto' && watch.tick(now)) {
      const i = ORDER.indexOf(level);
      if (i > 0) { level = ORDER[i - 1]; applyQuality(); }
    }
    requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => watch.reset());
  applyTheme();
  applyQuality();
  ui.look.onTheme((id) => { applyTheme(themeById[id]); updateUrl(); });
  ui.look.onRelief((id) => { reliefChoice = id; clearSelection(); applyRelief(); updateUrl(); });
  ui.look.onQuality((id) => {
    qualityChoice = id;
    level = id === 'auto' ? autoStart(coarse) : id;
    applyQuality(); updateUrl();
  });
  requestAnimationFrame(frame);
  ui.hideLoading();

  return {
    THREE, scene, camera, controls, renderer, world, data, ui,
    addPicker: (fn) => pickers.push(fn),
    addSearch: (fn) => extraSearch.push(fn),
    flyTo, clearSelection,
    addLayer(id, label, obj, checked = true) { scene.add(obj); obj.visible = checked; ui.addLayer(id, label, checked, (on) => (obj.visible = on)); },
  };
}
