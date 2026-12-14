// Glitzerspur hinter dem Christkind: alle ~0,04 s entsteht ein Funke an der Figur, sinkt langsam und verglimmt (1,6 s).
// Ringspeicher; pro neuem Funken wird nur sein eigener Platz hochgeladen.
import * as THREE from 'three';

const COUNT = { niedrig: 40, mittel: 80, hoch: 120 };
const LIFE = 1.6, EVERY = 0.04;
const COLORS = [[1, 0.9, 0.55], [1, 1, 0.9], [1, 0.78, 0.4]];

function geometry(n) {
  const g = new THREE.BufferGeometry();
  const meta = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) meta[i * 2] = -99; // noch nicht gestartet
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set(COLORS[i % 3], i * 3);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('meta', new THREE.BufferAttribute(meta, 2).setUsage(THREE.DynamicDrawUsage)); // Startzeit, Zufall
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

export function createTrail(size, quality) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 800 }, uOn: { value: 0 }, uSize: { value: size * 0.12 } },
    vertexShader: /* glsl */`
      attribute vec2 meta; attribute vec3 color;
      uniform float uTime, uScale, uOn, uSize;
      varying vec3 vColor; varying float vA;
      void main() {
        float age = uTime - meta.x;
        if (age < 0.0 || age > ${LIFE.toFixed(1)}) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
        vec3 p = position + vec3(sin(meta.y * 40.0) * age * 0.8, -1.2 * age - 0.4 * age * age, cos(meta.y * 40.0) * age * 0.8);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float f = age / ${LIFE.toFixed(1)};
        vA = (1.0 - f) * (0.5 + 0.5 * uOn) * (0.7 + 0.3 * sin(uTime * 19.0 + meta.y * 60.0));
        vColor = color;
        gl_PointSize = max(uSize * uScale / -mv.z, 1.4) * (1.0 - 0.6 * f);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vColor; varying float vA;
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d); gl_FragColor = vec4(vColor * vA * a * a * 2.0, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  let n = COUNT[quality] || COUNT.mittel;
  const points = new THREE.Points(geometry(n), mat);
  points.frustumCulled = false;
  points.raycast = () => {};
  let head = 0, last = -1;

  return {
    points,
    setNight(v) { mat.uniforms.uOn.value = v; },
    setQuality(level) { n = COUNT[level] || COUNT.mittel; head = 0; points.geometry.dispose(); points.geometry = geometry(n); },
    update(sec, scale) { mat.uniforms.uTime.value = sec; mat.uniforms.uScale.value = scale; },
    /** neuen Funken an Position p setzen (höchstens alle EVERY Sekunden) */
    emit(p, sec) {
      if (sec - last < EVERY) return;
      last = sec;
      const a = points.geometry.attributes, i = head; head = (head + 1) % n;
      a.position.array.set([p.x, p.y + size * 0.3, p.z], i * 3);
      a.meta.array.set([sec, Math.random()], i * 2);
      a.position.clearUpdateRanges(); a.position.addUpdateRange(i * 3, 3); a.position.needsUpdate = true;
      a.meta.clearUpdateRanges(); a.meta.addUpdateRange(i * 2, 2); a.meta.needsUpdate = true;
    },
    dispose() { points.geometry.dispose(); mat.dispose(); },
  };
}
