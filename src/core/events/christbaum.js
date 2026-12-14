// Weihnachtsbaum: Tanne mit Kugeln, Lichterkette und drehendem Stern mit Funken (stern.js).
// Die Lichter leuchten tagsüber schwach, ab der Dämmerung (Sonnenstand) hell. Animation: Lichtwellen laufen die
// Spirale hinunter, dazu leises Funkeln (unter 1 Hz). Bei „Bewegung reduzieren“ ruhig. Nachts warmer Schein am Boden.
// Kosten: ein Netz für Baum und Schmuck, ein Punkte-Objekt für alle Lichter, Stern + Funken, eine Fläche für den Schein.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { formatRange } from './format.js';
import { createStar } from './stern.js';

const GREEN = [0x2f5d34, 0x356b3a, 0x3c7741, 0x447f46];
const TRUNK = 0x6b4a2f;
const BAUBLES = [0xc62828, 0xd4a017, 0xb0bec5, 0x8e1b3a];
const LIGHT_COLORS = [[1, 0.78, 0.42], [1, 0.86, 0.55], [1, 0.7, 0.35]]; // warmweiß, leicht verschieden
const COUNT = { niedrig: 220, mittel: 380, hoch: 560 };
const TURNS = 9; // Windungen der Lichterkette

function painted(g, hex) {
  g = g.index ? g.toNonIndexed() : g;
  g.deleteAttribute('uv');
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

// Zufall mit festem Startwert: der Baum sieht bei jedem Besuch gleich aus
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** Kegel-Radius des Baums in Höhe y (0 … H), für Schmuck und Lichter auf der Oberfläche */
const TIERS = 5;
/** Kegelstufen der Tanne: [Fuß y0, Höhe h, Radius r] – gemeinsam für Netz, Schmuck und Lichter */
function tiers(H, R) {
  const trunkH = H * 0.12, out = [];
  for (let i = 0; i < TIERS; i++) out.push([trunkH * 0.7 + i * (H - trunkH) * 0.17, (H - trunkH) * (0.36 - i * 0.035), R * (1 - i * 0.18)]);
  return out;
}
/** Mitte des Sterns: knapp über der Spitze */
const starY = (H, R) => tipOf(H, R) + H * 0.075 * 0.75;
/** Höhe der Baumspitze */
const tipOf = (H, R) => { const [y0, h] = tiers(H, R)[TIERS - 1]; return y0 + h; };
/** Radius der Tanne in Höhe y (größte Stufe an dieser Stelle), damit Schmuck und Lichter auf der Oberfläche sitzen */
const radiusAt = (y, H, R) => Math.max(0, ...tiers(H, R).map(([y0, h, r]) => (y >= y0 && y <= y0 + h ? r * (1 - (y - y0) / h) : 0)));

function buildTree(H, R) {
  const parts = [];
  const trunkH = H * 0.12;
  parts.push(painted(new THREE.CylinderGeometry(R * 0.08, R * 0.11, trunkH, 8).translate(0, trunkH / 2, 0), TRUNK));
  tiers(H, R).forEach(([y0, h, r], i) => { // gestufte Kegel: typische Tannenform
    parts.push(painted(new THREE.ConeGeometry(r, h, 10).translate(0, y0 + h / 2, 0), GREEN[i % GREEN.length]));
  });
  const rand = rng(2026);
  for (let i = 0; i < 90; i++) {
    const y = trunkH + rand() * (tipOf(H, R) - trunkH) * 0.9, a = rand() * Math.PI * 2, r = radiusAt(y, H, R) * 0.92;
    parts.push(painted(new THREE.IcosahedronGeometry(H * 0.018, 0).translate(Math.cos(a) * r, y, Math.sin(a) * r), BAUBLES[i % BAUBLES.length]));
  }
  return mergeGeometries(parts);
}

function buildLights(n, H, R) {
  const pos = new Float32Array((n + 1) * 3), col = new Float32Array((n + 1) * 3), phase = new Float32Array(n + 1), size = new Float32Array(n + 1), along = new Float32Array(n + 1);
  const rand = rng(1224), base = H * 0.14, turns = TURNS, top = tipOf(H, R) * 0.97;
  for (let i = 0; i < n; i++) { // Lichterkette als Spirale von oben nach unten
    const f = i / n, y = top - f * (top - base), a = f * turns * Math.PI * 2 + rand() * 0.25, r = radiusAt(y, H, R) * 1.02 + 0.05;
    pos.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
    col.set(LIGHT_COLORS[i % LIGHT_COLORS.length], i * 3);
    phase[i] = rand() * Math.PI * 2;
    size[i] = H * 0.028;
    along[i] = f;
  }
  pos.set([0, starY(H, R), 0], n * 3); col.set([1, 0.85, 0.4], n * 3); phase[n] = 0; size[n] = H * 0.22; along[n] = -1; // Leuchten des Sterns
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('phase', new THREE.BufferAttribute(phase, 1));
  g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  g.setAttribute('along', new THREE.BufferAttribute(along, 1));
  return g;
}

function lightMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uOn: { value: 0 }, uTime: { value: 0 }, uTwinkle: { value: 1 }, uScale: { value: 800 } },
    vertexShader: /* glsl */`
      attribute vec3 color; attribute float phase; attribute float size; attribute float along;
      uniform float uTime, uTwinkle, uScale, uOn;
      varying vec3 vColor; varying float vI;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float f = 0.25 + fract(phase * 7.13) * 0.5;                 // 0.25 … 0.75 Hz, nie hektisch
        float tw = mix(1.0, 0.65 + 0.35 * sin(uTime * 6.2832 * f + phase), uTwinkle);
        // Lichtwellen: drei helle Bänder wandern langsam die Kette hinunter (eine Runde in ~8 s)
        float wave = along < 0.0 ? 1.0 : pow(0.5 + 0.5 * cos(6.2832 * (along * 3.0 - uTime * 0.12)), 3.0);
        float chase = mix(1.0, 0.4 + 0.9 * wave, uTwinkle);
        float on = 0.3 + 0.7 * uOn;                                   // tagsüber schwach sichtbar
        vI = on * tw * chase; vColor = mix(color, vec3(1.0, 0.95, 0.8), 0.35 * wave * uTwinkle);
        gl_PointSize = max(size * uScale / -mv.z, 1.6) * (0.55 + 0.45 * uOn) * (0.85 + 0.3 * wave * uTwinkle);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vColor; varying float vI;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.0, d); a *= a;
        gl_FragColor = vec4(vColor * vI * 1.6 * a, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}

function glowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uOn: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform float uOn; varying vec2 vUv; void main(){ float d = length(vUv - 0.5) * 2.0; float a = pow(max(1.0 - d, 0.0), 2.0) * 0.38 * uOn; gl_FragColor = vec4(vec3(1.0, 0.72, 0.38) * a, 1.0); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}

export function create({ ev, x, z, groundY, i18n, reducedMotion, quality }) {
  const H = Math.min(Math.max(+ev.optionen.hoehe || 16, 6), 80), R = H * 0.36;
  const obj = new THREE.Group();
  obj.name = `ereignis:${ev.id}`;
  const tree = new THREE.Mesh(buildTree(H, R), new THREE.MeshLambertMaterial({ vertexColors: true }));
  tree.castShadow = true; tree.receiveShadow = true;
  const lightsMat = lightMaterial();
  lightsMat.uniforms.uTwinkle.value = reducedMotion ? 0 : 1;
  let lights = new THREE.Points(buildLights(COUNT[quality] || COUNT.mittel, H, R), lightsMat);
  lights.frustumCulled = false;
  const starR = H * 0.075, star = createStar({ r: starR, y: starY(H, R), reducedMotion, quality });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(H * 1.8, H * 1.8).rotateX(-Math.PI / 2), glowMaterial());
  glow.position.y = 0.4; glow.renderOrder = 2;
  obj.add(tree, lights, glow, star.group);
  const elevate = (gy) => obj.position.set(x, gy(x, z), z);
  elevate(groundY);
  const { t, pick } = i18n;
  const info = { title: pick(ev.titel) || t('event.christbaum'), sub: t('event.decoration'), rows: [[t('event.period'), formatRange(ev, i18n.lang)]] };
  const hits = [];

  return {
    obj,
    elevate,
    setNight(n) { star.setNight(n); lightsMat.uniforms.uOn.value = n; glow.material.uniforms.uOn.value = n; glow.visible = n > 0.01; },
    setQuality(level) {
      const g = buildLights(COUNT[level] || COUNT.mittel, H, R);
      lights.geometry.dispose(); lights.geometry = g;
      star.setQuality(level);
    },
    update(sec, dt, camera, renderer) {
      const scale = (renderer.domElement.height || 800) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
      lightsMat.uniforms.uTime.value = sec;
      lightsMat.uniforms.uScale.value = scale;
      star.update(sec, scale);
    },
    pick(ray) {
      hits.length = 0;
      ray.intersectObjects([tree, star.mesh], false, hits);
      return hits[0] ? { distance: hits[0].distance, info } : null;
    },
    dispose() { tree.geometry.dispose(); tree.material.dispose(); lights.geometry.dispose(); lightsMat.dispose(); glow.geometry.dispose(); glow.material.dispose(); star.dispose(); },
  };
}
