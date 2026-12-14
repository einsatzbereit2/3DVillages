// Stern auf der Baumspitze: fünfzackig, dreht sich langsam und sprüht Lichtfunken.
// Die Funken sind zustandslos (Bahn im Shader aus Startversatz und Richtung, Endlosschleife) – keine Uploads pro Bild.
// Bei „Bewegung reduzieren“: Stern steht still, keine Funken.
import * as THREE from 'three';

const GOLD = 0xf3c742;
const SPARKS = { niedrig: 40, mittel: 80, hoch: 130 };
const SPARK_COLORS = [[1, 0.85, 0.4], [1, 0.95, 0.75], [1, 0.7, 0.3]];

function starGeometry(r) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r;
    i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: r * 0.22, bevelEnabled: true, bevelThickness: r * 0.08, bevelSize: r * 0.06, bevelSegments: 1 });
  return g.translate(0, 0, -r * 0.11);
}

function sparkGeometry(n, r) {
  const dir = new Float32Array(n * 3), col = new Float32Array(n * 3), seed = new Float32Array(n * 2);
  let s = 77;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < n; i++) {
    const u = rand() * 1.6 - 0.6, w = rand() * Math.PI * 2, c = Math.sqrt(1 - u * u); // eher seitlich und nach oben
    dir.set([c * Math.cos(w), u, c * Math.sin(w)], i * 3);
    col.set(SPARK_COLORS[i % SPARK_COLORS.length], i * 3);
    seed.set([rand(), 0.8 + rand() * 0.6], i * 2); // Startversatz (0…1), Geschwindigkeitsfaktor
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); // alle starten im Stern
  g.setAttribute('dir', new THREE.BufferAttribute(dir, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 2));
  return g;
}

function sparkMaterial(r) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 800 }, uOn: { value: 0 }, uR: { value: r } },
    vertexShader: /* glsl */`
      attribute vec3 dir; attribute vec3 color; attribute vec2 seed;
      uniform float uTime, uScale, uOn, uR;
      varying vec3 vColor; varying float vA;
      void main() {
        float life = 1.8;
        float t = fract(uTime / life + seed.x) * life;               // jede Funke in Endlosschleife, versetzt
        vec3 p = position + dir * (uR * 0.6 + uR * 1.3 * seed.y * t) - vec3(0.0, 0.25 * uR * t * t, 0.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float f = t / life;
        vA = (1.0 - f) * (0.55 + 0.45 * uOn) * (0.75 + 0.25 * sin(uTime * 17.0 + seed.x * 40.0));
        vColor = color;
        gl_PointSize = max(uR * 0.16 * uScale / -mv.z, 1.4) * (1.0 - 0.5 * f);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vColor; varying float vA;
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d); gl_FragColor = vec4(vColor * vA * a * a * 2.0, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}

/** r: Radius des Sterns (Spitze), y: Höhe der Sternmitte über dem Baumfuß */
export function createStar({ r, y, reducedMotion, quality }) {
  const group = new THREE.Group();
  group.position.y = y;
  const mat = new THREE.MeshLambertMaterial({ color: GOLD, emissive: GOLD, emissiveIntensity: 0.35 });
  const star = new THREE.Mesh(starGeometry(r), mat);
  star.castShadow = true;
  const sparkMat = sparkMaterial(r);
  const sparks = new THREE.Points(sparkGeometry(SPARKS[quality] || SPARKS.mittel, r), sparkMat);
  sparks.frustumCulled = false;
  sparks.visible = !reducedMotion;
  group.add(star, sparks);
  return {
    group, mesh: star,
    setNight(n) { mat.emissiveIntensity = 0.35 + 0.65 * n; sparkMat.uniforms.uOn.value = n; },
    setQuality(level) { const g = sparkGeometry(SPARKS[level] || SPARKS.mittel, r); sparks.geometry.dispose(); sparks.geometry = g; },
    update(sec, scale) {
      sparkMat.uniforms.uScale.value = scale;
      if (reducedMotion) return;
      sparkMat.uniforms.uTime.value = sec;
      star.rotation.y = sec * 0.9; // etwa eine Umdrehung in 7 s
    },
    dispose() { star.geometry.dispose(); mat.dispose(); sparks.geometry.dispose(); sparkMat.dispose(); },
  };
}
