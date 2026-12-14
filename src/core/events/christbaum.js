// Weihnachtsbaum: Tanne mit Stern, Kugeln und Lichterkette. Die Lichter gehen in der Dämmerung an (Sonnenstand)
// und funkeln langsam (unter 1 Hz, bei „Bewegung reduzieren“ ruhig). Am Boden liegt nachts ein warmer Lichtschein.
// Kosten: ein Netz für Baum und Schmuck, ein Punkte-Objekt für alle Lichter, eine Fläche für den Schein.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { formatRange } from './format.js';

const GREEN = [0x2f5d34, 0x356b3a, 0x3c7741, 0x447f46];
const TRUNK = 0x6b4a2f, STAR = 0xf3c742;
const BAUBLES = [0xc62828, 0xd4a017, 0xb0bec5, 0x8e1b3a];
const LIGHT_COLORS = [[1, 0.78, 0.42], [1, 0.86, 0.55], [1, 0.7, 0.35]]; // warmweiß, leicht verschieden
const COUNT = { niedrig: 90, mittel: 160, hoch: 240 };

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
const radiusAt = (y, H, R) => R * Math.max(0, 1 - y / (H * 0.97)) * (0.88 + 0.12 * Math.cos((y / H) * Math.PI * 8));

function buildTree(H, R) {
  const parts = [];
  const trunkH = H * 0.12;
  parts.push(painted(new THREE.CylinderGeometry(R * 0.08, R * 0.11, trunkH, 8).translate(0, trunkH / 2, 0), TRUNK));
  const tiers = 5;
  for (let i = 0; i < tiers; i++) { // gestufte Kegel: typische Tannenform
    const y0 = trunkH * 0.7 + i * (H - trunkH) * 0.17, h = (H - trunkH) * (0.36 - i * 0.035), r = R * (1 - i * 0.18);
    parts.push(painted(new THREE.ConeGeometry(r, h, 10).translate(0, y0 + h / 2, 0), GREEN[i % GREEN.length]));
  }
  const starR = H * 0.045;
  parts.push(painted(new THREE.OctahedronGeometry(starR).scale(1, 1.25, 0.45).translate(0, H + starR * 0.6, 0), STAR));
  const rand = rng(2026);
  for (let i = 0; i < 34; i++) {
    const y = trunkH + rand() * (H - trunkH) * 0.85, a = rand() * Math.PI * 2, r = radiusAt(y, H, R) * 0.92;
    parts.push(painted(new THREE.IcosahedronGeometry(H * 0.018, 0).translate(Math.cos(a) * r, y, Math.sin(a) * r), BAUBLES[i % BAUBLES.length]));
  }
  return mergeGeometries(parts);
}

function buildLights(n, H, R) {
  const pos = new Float32Array((n + 1) * 3), col = new Float32Array((n + 1) * 3), phase = new Float32Array(n + 1), size = new Float32Array(n + 1);
  const rand = rng(1224), base = H * 0.14, turns = 7;
  for (let i = 0; i < n; i++) { // Lichterkette als Spirale von oben nach unten
    const f = i / n, y = H * 0.97 - f * (H * 0.97 - base), a = f * turns * Math.PI * 2 + rand() * 0.25, r = radiusAt(y, H, R) * 1.02 + 0.05;
    pos.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
    col.set(LIGHT_COLORS[i % LIGHT_COLORS.length], i * 3);
    phase[i] = rand() * Math.PI * 2;
    size[i] = H * 0.04;
  }
  pos.set([0, H + H * 0.03, 0], n * 3); col.set([1, 0.85, 0.4], n * 3); phase[n] = 0; size[n] = H * 0.16; // Leuchten des Sterns
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('phase', new THREE.BufferAttribute(phase, 1));
  g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  return g;
}

function lightMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uOn: { value: 0 }, uTime: { value: 0 }, uTwinkle: { value: 1 }, uScale: { value: 800 } },
    vertexShader: /* glsl */`
      attribute vec3 color; attribute float phase; attribute float size;
      uniform float uTime, uTwinkle, uScale, uOn;
      varying vec3 vColor; varying float vI;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float f = 0.25 + fract(phase * 7.13) * 0.5;                 // 0.25 … 0.75 Hz, nie hektisch
        float tw = mix(1.0, 0.65 + 0.35 * sin(uTime * 6.2832 * f + phase), uTwinkle);
        vI = uOn * tw; vColor = color;
        gl_PointSize = max(size * uScale / -mv.z, 1.6) * (0.35 + 0.65 * uOn);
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
  const H = Math.min(Math.max(+ev.optionen.hoehe || 16, 6), 40), R = H * 0.36;
  const obj = new THREE.Group();
  obj.name = `ereignis:${ev.id}`;
  const tree = new THREE.Mesh(buildTree(H, R), new THREE.MeshLambertMaterial({ vertexColors: true }));
  tree.castShadow = true; tree.receiveShadow = true;
  const lightsMat = lightMaterial();
  lightsMat.uniforms.uTwinkle.value = reducedMotion ? 0 : 1;
  let lights = new THREE.Points(buildLights(COUNT[quality] || COUNT.mittel, H, R), lightsMat);
  lights.frustumCulled = false;
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(H * 2.2, H * 2.2).rotateX(-Math.PI / 2), glowMaterial());
  glow.position.y = 0.4; glow.renderOrder = 2;
  obj.add(tree, lights, glow);
  const elevate = (gy) => obj.position.set(x, gy(x, z), z);
  elevate(groundY);
  const { t, pick } = i18n;
  const info = { title: pick(ev.titel) || t('event.christbaum'), sub: t('event.decoration'), rows: [[t('event.period'), formatRange(ev, i18n.lang)]] };
  const hits = [];

  return {
    obj,
    elevate,
    setNight(n) { lightsMat.uniforms.uOn.value = n; glow.material.uniforms.uOn.value = n; glow.visible = n > 0.01; },
    setQuality(level) {
      const g = buildLights(COUNT[level] || COUNT.mittel, H, R);
      lights.geometry.dispose(); lights.geometry = g;
    },
    update(sec, dt, camera, renderer) {
      lightsMat.uniforms.uTime.value = sec;
      lightsMat.uniforms.uScale.value = (renderer.domElement.height || 800) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    },
    pick(ray) {
      hits.length = 0;
      ray.intersectObject(tree, false, hits);
      return hits[0] ? { distance: hits[0].distance, info } : null;
    },
    dispose() { tree.geometry.dispose(); tree.material.dispose(); lights.geometry.dispose(); lightsMat.dispose(); glow.geometry.dispose(); glow.material.dispose(); },
  };
}
