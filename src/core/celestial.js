// Sonnen- und Mondscheibe am Himmel – rein berechnet, keine Bilddaten.
// Beide Scheiben sind Quads, die zur Kamera zeigen und weit hinten in Richtung des Gestirns stehen.
// Die Mondphase entsteht im Shader aus der echten Richtung zur Sonne: Die beleuchtete Seite zeigt
// dadurch automatisch richtig (Sichel, Halbmond, Vollmond, auch die Neigung der Sichel).
// Die Scheiben sind bewusst größer als in echt (≈ 0,5°), damit sie im Miniatur-Blickwinkel sichtbar sind.
// Außerdem wird die Höhe für die Anzeige gestaucht: Die Kamera kann kaum nach oben schauen
// (oberer Bildrand höchstens ≈ 10° über dem Horizont), darum stehen die Scheiben zwischen 0° und
// DISPLAY_MAX_DEG. Richtung (Azimut), Auf- und Untergang bleiben echt, ebenso Licht und Schatten.
import * as THREE from 'three';

const DISPLAY_MAX_DEG = 7;
/** echte Höhe (Bogenmaß) → Anzeigehöhe: unter dem Horizont unverändert, darüber gestaucht */
export function displayAltitude(alt) {
  if (alt <= 0) return alt;
  return THREE.MathUtils.degToRad(DISPLAY_MAX_DEG) * Math.sqrt(Math.min(alt / (Math.PI / 2), 1));
}
const squash = (out, v) => {
  const alt = Math.asin(THREE.MathUtils.clamp(v.y, -1, 1)), h = Math.hypot(v.x, v.z) || 1e-6, a = displayAltitude(alt);
  return out.set((v.x / h) * Math.cos(a), Math.sin(a), (v.z / h) * Math.cos(a));
};

const VERT = `varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const MOON_FRAG = `
varying vec2 vUv;
uniform vec3 uSunDir, uRight, uUp, uToCam, uTint; uniform float uAlpha;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float r2 = dot(vUv, vUv);
  if (r2 > 1.0) discard;
  vec3 n = normalize(uRight * vUv.x + uUp * vUv.y + uToCam * sqrt(1.0 - r2));
  float lit = smoothstep(-0.04, 0.06, dot(n, uSunDir));
  float maria = vn(vUv * 2.3 + 3.0) * 0.6 + vn(vUv * 5.0) * 0.4;           // dunklere „Meere“
  vec3 surf = mix(vec3(0.80, 0.80, 0.76), vec3(0.98, 0.97, 0.92), smoothstep(0.35, 0.7, maria));
  vec3 col = mix(uTint * 0.10, surf, lit);                                    // Erdschein auf der Nachtseite
  float edge = 1.0 - smoothstep(0.92, 1.0, r2);
  gl_FragColor = vec4(col, uAlpha * edge * mix(0.12, 1.0, lit));
  #include <colorspace_fragment>
}`;

const SUN_FRAG = `
varying vec2 vUv;
uniform vec3 uColor; uniform float uAlpha;
void main() {
  float r = length(vUv);
  if (r > 1.0) discard;
  float core = 1.0 - smoothstep(0.30, 0.36, r);
  float glow = pow(1.0 - r, 2.2) * 0.55;
  gl_FragColor = vec4(mix(uColor, vec3(1.0, 0.99, 0.95), core), uAlpha * max(core, glow));
  #include <colorspace_fragment>
}`;

function disc(frag, uniforms, order) {
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: frag, transparent: true, depthWrite: false, fog: false, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.renderOrder = order; mesh.frustumCulled = false; mesh.visible = false;
  return mesh;
}

export function createCelestial() {
  const mu = {
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uRight: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3() },
    uToCam: { value: new THREE.Vector3() }, uTint: { value: new THREE.Color(0x8fa6d8) }, uAlpha: { value: 1 },
  };
  const su = { uColor: { value: new THREE.Color(1.0, 0.85, 0.55) }, uAlpha: { value: 1 } };
  const moon = disc(MOON_FRAG, mu, -998);
  const sun = disc(SUN_FRAG, su, -999);
  const group = new THREE.Group();
  group.add(sun, moon);
  const sunDir = new THREE.Vector3(0, 1, 0), moonDir = new THREE.Vector3(0, 1, 0);
  const st = { sunAlpha: 0, moonAlpha: 0 };
  const q = new THREE.Quaternion();
  const place = (mesh, dir, camera, dist, size) => {
    mesh.position.copy(camera.position).addScaledVector(dir, dist);
    mesh.quaternion.copy(camera.quaternion); // zeigt zur Kamera (Billboard)
    mesh.scale.setScalar(size * dist);
  };
  return {
    group,
    /**
     * sunVec/moonVec: Einheitsvektoren zum Gestirn (Szenenkoordinaten, ungeklemmt)
     * day: Tageslicht 0…1, sunWarm: Farbe der Abendsonne (THREE.Color), dusk 0…1
     */
    set(sunVec, moonVec, day, dusk, sunWarm) {
      squash(sunDir, sunVec); squash(moonDir, moonVec);
      mu.uSunDir.value.copy(sunVec);
      const sunUp = THREE.MathUtils.smoothstep(sunVec.y, -0.02, 0.03);
      st.sunAlpha = sunUp * 0.9;
      su.uColor.value.setRGB(1.0, 0.9, 0.7).lerp(sunWarm, dusk * 0.8);
      const moonUp = THREE.MathUtils.smoothstep(moonVec.y, -0.02, 0.03);
      st.moonAlpha = moonUp * (1 - day * 0.7); // tagsüber blass, nachts kräftig
    },
    setTint(c) { mu.uTint.value.set(c); },
    /** jedes Bild: an die Kamera hängen */
    follow(camera) {
      const dist = camera.far * 0.8;
      place(sun, sunDir, camera, dist, 0.028);
      place(moon, moonDir, camera, dist, 0.022);
      sun.visible = st.sunAlpha > 0.01; su.uAlpha.value = st.sunAlpha;
      moon.visible = st.moonAlpha > 0.01; mu.uAlpha.value = st.moonAlpha;
      // Bildschirmachsen in Weltkoordinaten (für die Kugelnormale im Mond-Shader)
      q.copy(camera.quaternion);
      mu.uRight.value.set(1, 0, 0).applyQuaternion(q);
      mu.uUp.value.set(0, 1, 0).applyQuaternion(q);
      mu.uToCam.value.set(0, 0, 1).applyQuaternion(q);
    },
  };
}
