// Himmelskuppel mit Verlauf, Sonnenschein und ziehenden Wolken – rein berechnet, keine Bilddaten.
// Die Kuppel folgt der Kamera (kein Parallax), zeichnet vor allem anderen und schreibt keine Tiefe.
import * as THREE from 'three';

const VERT = `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `
varying vec3 vDir;
uniform vec3 uHor, uZen, uSunDir; uniform float uDay, uTime;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }
void main() {
  vec3 d = normalize(vDir);
  float h = max(d.y, 0.0);
  vec3 col = mix(uHor, uZen, pow(h, 0.45));
  float sd = max(dot(d, uSunDir), 0.0);
  col += vec3(1.0, 0.86, 0.62) * (pow(sd, 18.0) * 0.22 + pow(sd, 500.0) * 1.2) * uDay;
  if (d.y > 0.0) {
    vec2 uv = d.xz / (d.y + 0.2) * 2.6 + vec2(uTime * 0.006, uTime * 0.002);
    float n = fbm(uv * 1.2);
    float c = smoothstep(0.40, 0.68, n);
    float top = smoothstep(0.45, 0.85, fbm(uv * 1.2 + uSunDir.xz * 0.12)); // zur Sonne hin heller
    vec3 lit = mix(vec3(0.60, 0.64, 0.72), vec3(1.0, 0.99, 0.96), top);
    vec3 cloud = mix(uHor * 0.35, lit, uDay) * mix(1.0, 0.82, c);
    col = mix(col, cloud, c * smoothstep(0.0, 0.16, d.y) * 0.92);
  } else col = uHor;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createSkyDome() {
  const u = { uHor: { value: new THREE.Color() }, uZen: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uDay: { value: 1 }, uTime: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), mat);
  mesh.renderOrder = -1000; mesh.frustumCulled = false; mesh.visible = false;
  const zen = new THREE.Color(0.55, 0.72, 1.0);
  return {
    mesh,
    /** horizon = Himmelsfarbe der Szene (wie Nebel/Hintergrund), day = Tageslicht 0…1 */
    setSky(horizon, sunDir, day) { u.uHor.value.copy(horizon); u.uZen.value.copy(horizon).multiply(zen).lerp(horizon, 1 - day); u.uSunDir.value.copy(sunDir); u.uDay.value = day; },
    setTime(sec) { u.uTime.value = sec; },
    follow(camera) { mesh.position.copy(camera.position); mesh.scale.setScalar(camera.far * 0.9); },
  };
}
