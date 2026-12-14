// Gelände: Höhennetz aus dem Laserscan-Geländemodell (DTM), Geländeoberfläche und "Backen" der flachen Ebenen.
//
// Aufbau (siehe docs/ARCHITEKTUR.md):
//  - scene.json enthält `terrainGrid` (Int16 in cm, base64, Zellen à `step` m, Höhen relativ zu `base`).
//  - `heightAt(x, z)` liefert die Höhe in Metern über der Grundebene, OHNE Überhöhung. Alle Objekte
//    (Gebäude, Bäume, Punkte) fragen nur diese Funktion; sie multiplizieren selbst mit `relief`.
//  - Flache Ebenen (Flächen, Gewässer, Straßen) werden von oben in eine Textur gerendert ("gebacken")
//    und als Oberfläche auf das Geländenetz gelegt. So folgen sie jedem Hügel, ohne neu trianguliert zu werden.
//  - Ohne `terrainGrid` (altes scene.json) liefert createTerrain() null; die Welt bleibt dann eben.
import * as THREE from 'three';

const smooth01 = (t) => { t = Math.min(Math.max(t, 0), 1); return t * t * (3 - 2 * t); };
const FADE_M = 150; // zum Rand des Datengebiets läuft das Gelände auf 0 aus (Anschluss an die flache Umgebung)

/** Randauslauf (0…1) am Punkt – dieselbe Formel wie in decodeGrid, für Höhen, die nicht aus dem Raster kommen (Straßenprofile). */
export function makeFade(bounds) {
  return (x, z) => smooth01(Math.min(x - bounds.minX, bounds.maxX - x, z - bounds.minZ, bounds.maxZ - z) / FADE_M);
}

/** Dekodiert terrainGrid und liefert Höhen (m, >= 0, Randauslauf eingerechnet). */
export function decodeGrid(tg, bounds) {
  const bin = atob(tg.data);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const i16 = new Int16Array(u8.buffer, 0, bin.length >> 1); // little-endian (alle gängigen Browser)
  const { nx, nz, step, x0, z0 } = tg;
  if (i16.length < nx * nz) throw new Error('terrainGrid: zu wenige Daten');
  const h = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * step, z = z0 + j * step;
    const d = Math.min(x - bounds.minX, bounds.maxX - x, z - bounds.minZ, bounds.maxZ - z);
    h[j * nx + i] = Math.max(i16[j * nx + i] / 100, 0) * smooth01(d / FADE_M);
  }
  return h;
}

/** Bilineare Höhenabfrage auf dem Netz (außerhalb: Randwert). */
export function makeHeightAt(tg, h) {
  const { nx, nz, step, x0, z0 } = tg;
  return (x, z) => {
    const gx = Math.min(Math.max((x - x0) / step, 0), nx - 1.0001), gz = Math.min(Math.max((z - z0) / step, 0), nz - 1.0001);
    const i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j, k = j * nx + i;
    return (h[k] * (1 - fx) + h[k + 1] * fx) * (1 - fz) + (h[k + nx] * (1 - fx) + h[k + nx + 1] * fx) * fz;
  };
}

/**
 * Höhe exakt auf dem gezeichneten Geländenetz (Dreiecke, Diagonale von (i+1,j) nach (i,j+1)) statt bilinear.
 * Flächen, die knapp über dem Gelände liegen (Straßenbänder), müssen diese Höhe nehmen – sonst ragt das Netz durch.
 */
export function makeMeshHeightAt(tg, h) {
  const { nx, nz, step, x0, z0 } = tg;
  return (x, z) => {
    const gx = Math.min(Math.max((x - x0) / step, 0), nx - 1.0001), gz = Math.min(Math.max((z - z0) / step, 0), nz - 1.0001);
    const i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j, k = j * nx + i;
    const ha = h[k], hb = h[k + 1], hc = h[k + nx], hd = h[k + nx + 1];
    return fx + fz <= 1 ? ha + fx * (hb - ha) + fz * (hc - ha) : hd + (1 - fx) * (hc - hd) + (1 - fz) * (hb - hd);
  };
}

/**
 * @param tg      scene.terrainGrid
 * @param bounds  scene.bounds
 * @param opt     carve(h, tg): verändert das Höhenraster vor dem Aufbau
 * @returns null (kein Gelände) oder { mesh, heightAt, setRelief, flat }
 */
export function createTerrain(tg, bounds, { carve } = {}) {
  if (!tg || !tg.data) return null;
  const h = decodeGrid(tg, bounds);
  if (carve) carve(h, tg); // z. B. Bachbetten absenken (channels.js), vor allen Höhenabfragen
  const heightAt = makeHeightAt(tg, h), meshHeightAt = makeMeshHeightAt(tg, h);
  const { nx, nz, step, x0, z0 } = tg;
  const W = (nx - 1) * step, D = (nz - 1) * step;

  // ---- Geländenetz ----
  const pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    pos[k * 3] = x0 + i * step; pos[k * 3 + 2] = z0 + j * step;
    uv[k * 2] = i / (nx - 1); uv[k * 2 + 1] = 1 - j / (nz - 1); // Norden (kleines z) = oben im Bild
  }
  const idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
  let t = 0;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    idx[t++] = a; idx[t++] = c; idx[t++] = b; idx[t++] = b; idx[t++] = c; idx[t++] = d; // Normale zeigt nach oben
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
  // Feines Bodenrauschen (Stil „Foto“): Rasen- und Ackertönung ohne Bilddaten, rein berechnet.
  // Oktaven blenden mit der Pixelgröße aus, damit in der Ferne nichts flimmert.
  const detail = { value: 0 };
  const wu = { uWaterOn: { value: 0 }, uWater0: { value: new THREE.Color() }, uWater1: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uZen: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uDay: { value: 1 }, uTime: { value: 0 } };
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uDetail = detail; Object.assign(sh.uniforms, wu);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWp; uniform float uDetail, uWaterOn, uDay, uTime; uniform vec3 uWater0, uWater1, uSky, uZen, uSunDir; float gWater = 0.0;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
if (uWaterOn > 0.5) { // Wasser aus der gebackenen Textur an der Palettenfarbe erkennen
  float dw = min(distance(diffuseColor.rgb, uWater0), distance(diffuseColor.rgb, uWater1));
  gWater = 1.0 - smoothstep(0.03, 0.09, dw);
}
if (uDetail > 0.0 && gWater < 0.5) {
  float fw = length(fwidth(vWp.xz));
  float n = 0.0, a = 0.5, s = 0.02;
  for (int o = 0; o < 4; o++) { // Perioden ca. 50 m, 12 m, 3 m, 0.8 m
    float fade = clamp(1.0 - fw * s * 3.0, 0.0, 1.0);
    n += (vnoise(vWp.xz * s) - 0.5) * a * fade; s *= 4.0; a *= 0.8;
  }
  diffuseColor.rgb *= 1.0 + uDetail * n * 0.45;
}`)
      .replace('#include <opaque_fragment>', `
if (gWater > 0.0) { // Himmelsspiegelung (Fresnel), kleine Wellen, Sonnenglanz
  vec3 V = normalize(cameraPosition - vWp);
  float dist = distance(cameraPosition, vWp);
  float amp = 0.035 * (1.0 - smoothstep(400.0, 3000.0, dist));
  vec2 q = vWp.xz;
  vec2 g = vec2(sin(q.x * 0.9 + uTime * 1.3) + 0.7 * sin(q.x * 0.37 - q.y * 0.5 + uTime * 0.9) + 0.4 * sin(q.y * 1.7 + q.x * 0.6 - uTime * 1.7),
                cos(q.y * 0.8 - uTime * 1.1) + 0.7 * cos(q.y * 0.31 + q.x * 0.45 + uTime * 0.8) + 0.4 * cos(q.x * 1.9 - q.y * 0.7 + uTime * 1.5)) * amp;
  vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 R = reflect(-V, N);
  float fr = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 skyCol = mix(uSky, uZen, clamp(R.y, 0.0, 1.0));
  float spec = pow(max(dot(R, uSunDir), 0.0), 350.0) * 5.0 * uDay;
  vec3 wcol = mix(outgoingLight * 0.8, skyCol, clamp(fr + 0.1, 0.0, 1.0)) + spec * vec3(1.0, 0.93, 0.8);
  outgoingLight = mix(outgoingLight, wcol, gWater);
}
#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'terrain-detail';
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true; mesh.castShadow = false; mesh.frustumCulled = false;

  let relief = 0;
  function setRelief(k) {
    relief = k;
    for (let n = 0; n < nx * nz; n++) pos[n * 3 + 1] = h[n] * relief;
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  }
  setRelief(0);

  // ---- Backen der flachen Ebenen ----
  const bakeScene = new THREE.Scene();
  const bakeCam = new THREE.OrthographicCamera(-W / 2, W / 2, D / 2, -D / 2, 1, 5000);
  bakeCam.up.set(0, 0, -1); // Norden oben, Osten rechts
  bakeCam.position.set(x0 + W / 2, 2000, z0 + D / 2);
  bakeCam.lookAt(x0 + W / 2, 0, z0 + D / 2);
  const clear = new THREE.Color(0xcccccc);
  let rt = null, rtSize = 0, dirty = true;
  const proxies = {};

  /** Übernimmt die Meshes der flachen Ebenen; liefert Schalter-Objekte (`visible`) mit gleicher Schnittstelle wie Meshes. */
  function setFlatLayers(layers) {
    for (const [id, m] of Object.entries(layers)) {
      if (!m) continue;
      const b = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ vertexColors: true }));
      bakeScene.add(b);
      proxies[id] = { get visible() { return b.visible; }, set visible(v) { b.visible = v; dirty = true; } };
    }
    return proxies;
  }

  /** Muss nach Theme-Wechsel aufgerufen werden (Vertexfarben und Bodenfarbe haben sich geändert). */
  function invalidate(groundHex) { if (groundHex) clear.set(groundHex); dirty = true; }

  /** Rendert bei Bedarf die Textur neu. `size` = Pixel der längeren Seite. */
  function sync(renderer, size) {
    if (!dirty && rt && size === rtSize) return;
    if (!rt || size !== rtSize) {
      rt?.dispose();
      const wpx = W >= D ? size : Math.round((size * W) / D), hpx = W >= D ? Math.round((size * D) / W) : size;
      rt = new THREE.WebGLRenderTarget(wpx, hpx, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.SRGBColorSpace });
      rt.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      material.map = rt.texture; material.needsUpdate = true;
      rtSize = size;
    }
    const prevRT = renderer.getRenderTarget(), prevColor = renderer.getClearColor(new THREE.Color()), prevAlpha = renderer.getClearAlpha();
    renderer.setRenderTarget(rt);
    renderer.setClearColor(clear, 1);
    renderer.clear();
    renderer.render(bakeScene, bakeCam);
    renderer.setRenderTarget(prevRT);
    renderer.setClearColor(prevColor, prevAlpha);
    dirty = false;
  }

  return { mesh, heightAt, meshHeightAt, setRelief, setDetail(v) { detail.value = v; },
    /** Wasserglanz: Farben der Wasserflächen im Theme (oder null = aus) */
    setWater(colors) { wu.uWaterOn.value = colors ? 1 : 0; if (colors) { wu.uWater0.value.set(colors[0]); wu.uWater1.value.set(colors[1] || colors[0]); } },
    setSky(horizon, sunDir, day) { wu.uSky.value.copy(horizon); wu.uZen.value.copy(horizon).multiply(new THREE.Color(0.55, 0.72, 1.0)).lerp(horizon, 1 - day); wu.uSunDir.value.copy(sunDir); wu.uDay.value = day; },
    setTime(sec) { wu.uTime.value = sec; }, get relief() { return relief; }, setFlatLayers, invalidate, sync, grid: { nx, nz, step } };
}
