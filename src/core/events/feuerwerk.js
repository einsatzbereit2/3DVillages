// Silvesterfeuerwerk: Raketen steigen von zufälligen Stellen im Umkreis auf und zerplatzen in Kugel, Ring oder Weide.
// Alle Funken liegen in einem Punkte-Puffer (Ringspeicher); die Bahn rechnet die Grafikkarte aus Startzeit,
// Geschwindigkeit, Luftwiderstand und Schwerkraft. Neue Raketen schreiben nur ihren eigenen Abschnitt neu.
// Zeitplan (events.js, fireworkRate): an allen Abenden im Zeitraum vereinzelt, rund um das Finale dicht; nur bei Dunkelheit.
// Rücksicht: kein Ton, keine flächigen Blitze, höchstens zwei Blitze pro Sekunde; bei „Bewegung reduzieren“ aus.
import * as THREE from 'three';
import { fireworkRate, wallMinutes } from '../events.js';
import { formatRange } from './format.js';

const CAPACITY = { niedrig: 2500, mittel: 6000, hoch: 10000 };
const STARS = { niedrig: 60, mittel: 110, hoch: 160 };
const PALETTE = [[1, 0.25, 0.2], [1, 0.75, 0.2], [0.3, 1, 0.45], [0.35, 0.55, 1], [0.8, 0.4, 1], [1, 0.45, 0.75], [0.9, 0.9, 0.85]];
const GOLD = [1, 0.7, 0.3];
const KIND = { trail: 0, star: 1, willow: 2, flash: 3 };

function material() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 800 } },
    vertexShader: /* glsl */`
      attribute vec3 vel; attribute vec3 color; attribute vec4 meta; // meta: Start (s), Dauer (s), Größe (m), Art
      uniform float uTime, uScale;
      varying vec3 vColor; varying float vA;
      void main() {
        float t = uTime - meta.x, life = meta.y, kind = meta.w;
        if (t < 0.0 || t > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
        float k = kind < 0.5 ? 0.0 : (kind < 1.5 ? 1.3 : 0.55);      // Luftwiderstand je Art
        float g = kind < 0.5 ? 0.0 : (kind < 1.5 ? 6.0 : 4.0);       // Schwerkraft (m/s²), Funken sinken langsamer als Steine
        vec3 drift = k > 0.0 ? vel * (1.0 - exp(-k * t)) / k : vel * t;
        vec3 p = position + drift - vec3(0.0, 0.5 * g * t * t, 0.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float f = t / life;
        float a = kind > 2.5 ? (1.0 - f) * (1.0 - f) * 0.45 : pow(1.0 - f, 1.4);
        if (kind > 0.5 && kind < 2.5) a *= 0.8 + 0.2 * sin(t * 23.0 + meta.x * 91.0); // leichtes Glitzern
        vA = a; vColor = color;
        gl_PointSize = max(meta.z * uScale / -mv.z, 1.5);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vColor; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.0, d);
        gl_FragColor = vec4(vColor * vA * a * a * 2.4, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}

function buffers(n) {
  const g = new THREE.BufferGeometry();
  const attr = (size) => new THREE.BufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', attr(3)); g.setAttribute('vel', attr(3)); g.setAttribute('color', attr(3)); g.setAttribute('meta', attr(4));
  return g;
}

export function create({ ev, x, z, groundY, i18n, reducedMotion, quality }) {
  const obj = new THREE.Group();
  obj.name = `ereignis:${ev.id}`;
  const mat = material();
  let level = quality, cap = CAPACITY[level] || CAPACITY.mittel;
  const points = new THREE.Points(buffers(cap), mat);
  points.frustumCulled = false;
  obj.add(points);
  const radius = Math.min(Math.max(+ev.optionen.radius || 250, 30), 1500);
  const finale = Number.isNaN(wallMinutes(ev.optionen.finale)) ? (ev.from + ev.to) / 2 : wallMinutes(ev.optionen.finale);
  let gy = groundY, night = 1, nowMin = ev.from, sec = 0, acc = 0, head = 0, lo = Infinity, hi = -1, lastFlash = -9;
  const A = () => points.geometry.attributes;

  function put(p, v, c, start, life, size, kind) {
    const i = head; head = (head + 1) % cap;
    const a = A();
    a.position.array.set(p, i * 3); a.vel.array.set(v, i * 3); a.color.array.set(c, i * 3);
    a.meta.array.set([start, life, size, kind], i * 4);
    lo = Math.min(lo, i); hi = Math.max(hi, i);
  }

  function rocket() {
    const r = radius * Math.sqrt(Math.random()), a = Math.random() * Math.PI * 2;
    const lx = x + Math.cos(a) * r, lz = z + Math.sin(a) * r, ly = gy(lx, lz);
    const rise = 1.5 + Math.random() * 0.8, h = 110 + Math.random() * 80;
    const bx = lx + (Math.random() - 0.5) * 18, bz = lz + (Math.random() - 0.5) * 18, by = ly + h;
    const v = [(bx - lx) / rise, h / rise, (bz - lz) / rise];
    for (let i = 0; i < 7; i++) put([lx, ly, lz], v, GOLD, sec + i * 0.045, rise - i * 0.045, i ? 1.4 : 2.4, KIND.trail); // Leuchtspur
    const t0 = sec + rise, roll = Math.random();
    const color = PALETTE[(Math.random() * PALETTE.length) | 0], color2 = PALETTE[(Math.random() * PALETTE.length) | 0];
    const n = STARS[level] || STARS.mittel, speed = 55 + Math.random() * 25;
    // Ring: Richtungen in einer gekippten Ebene; Weide: gold, langsam fallend; sonst Kugel (zweifarbig möglich)
    const tilt = Math.random() * 1.2, ux = [1, 0, 0], uy = [0, Math.cos(tilt), Math.sin(tilt)];
    for (let i = 0; i < n; i++) {
      let d;
      if (roll < 0.2) { const w = (i / n) * Math.PI * 2; d = [ux[0] * Math.cos(w) + uy[0] * Math.sin(w), ux[1] * Math.cos(w) + uy[1] * Math.sin(w), ux[2] * Math.cos(w) + uy[2] * Math.sin(w)]; }
      else { const u = Math.random() * 2 - 1, w = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u); d = [s * Math.cos(w), u, s * Math.sin(w)]; }
      const willow = roll > 0.8, sp = speed * (willow ? 0.7 : 0.92 + Math.random() * 0.16);
      put([bx, by, bz], [d[0] * sp, d[1] * sp, d[2] * sp], willow ? GOLD : (i % 3 === 0 ? color2 : color), t0, willow ? 3.6 + Math.random() : 1.7 + Math.random() * 0.7, willow ? 2.4 : 3.4, willow ? KIND.willow : KIND.star);
    }
    if (t0 - lastFlash >= 0.5) { put([bx, by, bz], [0, 0, 0], color, t0, 0.3, 45, KIND.flash); lastFlash = t0; } // kurzes Aufleuchten, höchstens 2 pro Sekunde
  }

  function flush() {
    if (hi < 0) return;
    const a = A();
    for (const [name, size] of [['position', 3], ['vel', 3], ['color', 3], ['meta', 4]]) {
      a[name].clearUpdateRanges(); a[name].addUpdateRange(lo * size, (hi - lo + 1) * size); a[name].needsUpdate = true;
    }
    lo = Infinity; hi = -1;
  }

  const { t, pick } = i18n;
  const info = { title: pick(ev.titel) || t('event.feuerwerk'), sub: t('event.decoration'), rows: [[t('event.period'), formatRange(ev, i18n.lang)]] };

  return {
    obj,
    info,
    elevate(next) { gy = next; },
    setTime(min) { nowMin = min; },
    setNight(n) { night = n; }, // Raketen nur, wenn es dunkel ist
    setQuality(next) {
      if (next === level) return;
      level = next; cap = CAPACITY[level] || CAPACITY.mittel; head = 0; lo = Infinity; hi = -1;
      points.geometry.dispose(); points.geometry = buffers(cap);
    },
    update(s, dt, camera, renderer) {
      sec = s;
      mat.uniforms.uTime.value = s;
      mat.uniforms.uScale.value = (renderer.domElement.height || 800) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
      if (reducedMotion || document.hidden) return;
      acc += fireworkRate(nowMin, ev, finale) * Math.max(0, (night - 0.3) / 0.7) * Math.min(dt, 0.1) * (0.6 + Math.random() * 0.8);
      while (acc >= 1) { rocket(); acc -= 1; }
      flush();
    },
    dispose() { points.geometry.dispose(); mat.dispose(); },
  };
}
