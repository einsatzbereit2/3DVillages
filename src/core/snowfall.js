// Schneefall (Etappe 56): Flocken in einem Würfel um die Kamera, ganz im Shader bewegt (keine Rechenarbeit pro Bild
// auf der CPU außer drei Uniforms). Die Flocken liegen fest in der Welt (Modulo über Weltkoordinaten), wandern also
// beim Drehen nicht mit. Die Würfelgröße wächst in Zweierpotenzen mit dem Kameraabstand, damit man aus der Nähe
// und von weit oben Schnee sieht. Bei „Bewegung reduzieren“ wird kein Schneefall gezeigt (nur die Schneedecke).
import * as THREE from 'three';

const VERT = /* glsl */`
uniform float uTime, uR, uScale, uSpeed;
uniform vec3 uCam, uWind;
attribute vec4 seed; // xyz: Lage im Würfel 0…1, w: Tempo 0…1
varying float vA;
void main() {
  float box = 2.0 * uR;
  float sp = 0.6 + 0.8 * seed.w;
  vec3 drift = vec3(uWind.x, -uSpeed, uWind.z) * sp * uTime;
  drift.x += sin(uTime * (0.7 + seed.w) + seed.y * 40.0) * 0.8; // leichtes Taumeln
  vec3 w = seed.xyz * box + drift;              // Flocke in Weltkoordinaten (ohne Würfel)
  vec3 rel = mod(w - (uCam - uR), box);         // in den Würfel um die Kamera falten
  vec3 world = uCam - uR + rel;
  vec4 mv = modelViewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mv;
  float size = uR * 0.006 * (0.6 + 0.8 * seed.w);
  gl_PointSize = clamp(uScale * size / -mv.z, 1.0, 18.0);
  float edge = min(min(rel.x, box - rel.x), min(rel.z, box - rel.z)) / (0.15 * box); // Rand des Würfels ausblenden
  vA = clamp(edge, 0.0, 1.0);
}`;
const FRAG = /* glsl */`
uniform float uLight;
varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = dot(c, c);
  if (d > 0.25) discard;
  float a = smoothstep(0.25, 0.05, d) * vA * 0.9;
  gl_FragColor = vec4(vec3(uLight), a);
}`;

/** count: Anzahl Flocken (nach Qualitätsstufe) */
export function createSnowfall(count = 3000) {
  const g = new THREE.BufferGeometry();
  const seed = new Float32Array(count * 4);
  let s = 12345; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < seed.length; i++) seed[i] = rnd();
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3)); // wird im Shader ersetzt
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uR: { value: 100 }, uScale: { value: 800 }, uSpeed: { value: 1.2 }, uCam: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector3(0.4, 0, 0.2) }, uLight: { value: 1 } },
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false; pts.renderOrder = 4; pts.visible = false;
  const u = mat.uniforms;
  return {
    obj: pts,
    /** Jedes Bild: t in s, Kamera, Abstand zum Ziel, Bildhöhe in Pixeln, Helligkeit 0…1 (Nacht dunkler) */
    update(t, camera, dist, heightPx, light = 1) {
      if (!pts.visible) return;
      const R = 2 ** Math.round(Math.log2(Math.min(Math.max(dist * 0.6, 40), 640))); // 40 … 640 m, in Zweierschritten
      u.uR.value = R; u.uTime.value = t; u.uCam.value.copy(camera.position);
      u.uSpeed.value = R * 0.012; // im großen Würfel schneller, sonst „steht“ der Schnee von weit oben
      u.uWind.value.set(R * 0.004, 0, R * 0.002);
      u.uScale.value = heightPx / (2 * Math.tan((camera.fov * Math.PI) / 360));
      u.uLight.value = 0.55 + 0.45 * light;
    },
    /** Anzahl sichtbarer Flocken (Qualitätsstufe), höchstens die beim Anlegen */
    setCount(n) { g.setDrawRange(0, Math.min(n, count)); },
    set visible(v) { pts.visible = v; },
    get visible() { return pts.visible; },
    dispose() { g.dispose(); mat.dispose(); },
  };
}
