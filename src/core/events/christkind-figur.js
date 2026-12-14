// Figur des Christkinds: helles Gewand, goldenes Haar, Heiligenschein, zwei Flügel, die langsam schlagen.
// Alles leuchtet leicht von selbst (emissive), nachts stärker; dazu ein weicher Lichtschein als Punkt.
import * as THREE from 'three';

const ROBE = 0xfdf6e3, SKIN = 0xf3d2b8, HAIR = 0xe8c15a, GOLD = 0xf3c742, WING = 0xffffff;

function wingGeometry(s) {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.bezierCurveTo(0.5 * s, 0.15 * s, 0.95 * s, 0.55 * s, 0.85 * s, 0.95 * s);
  sh.bezierCurveTo(0.6 * s, 0.75 * s, 0.45 * s, 0.85 * s, 0.3 * s, 0.6 * s);
  sh.bezierCurveTo(0.2 * s, 0.45 * s, 0.05 * s, 0.3 * s, 0, 0);
  return new THREE.ShapeGeometry(sh, 6);
}

function glowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uOn: { value: 0 }, uScale: { value: 800 }, uSize: { value: 10 } },
    vertexShader: 'uniform float uScale, uSize; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = max(uSize * uScale / -mv.z, 2.0); }',
    fragmentShader: 'uniform float uOn; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(1.0 - d, 0.0), 2.2) * (0.25 + 0.55 * uOn); gl_FragColor = vec4(vec3(1.0, 0.9, 0.6) * a, 1.0); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}

/** size: Höhe der Figur in Metern */
export function buildFigure(size) {
  const s = size / 7; // entworfen für 7 m
  const group = new THREE.Group();
  const mats = [];
  const mat = (color, glow) => { const m = new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: glow, side: THREE.DoubleSide }); m.userData.base = glow; mats.push(m); return m; };
  const robe = new THREE.Mesh(new THREE.ConeGeometry(1.5 * s, 4.6 * s, 12).translate(0, 2.3 * s, 0), mat(ROBE, 0.35));
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.75 * s, 12, 10).translate(0, 5.1 * s, 0), mat(SKIN, 0.2));
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.82 * s, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55).translate(0, 5.18 * s, -0.08 * s), mat(HAIR, 0.35));
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.7 * s, 0.1 * s, 6, 24).rotateX(Math.PI / 2).translate(0, 6.15 * s, 0), mat(GOLD, 0.8));
  const wingMat = mat(WING, 0.45);
  const wings = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(0.15 * side * s, 3.6 * s, -0.55 * s);
    const w = new THREE.Mesh(wingGeometry(4 * s), wingMat);
    w.scale.x = side; w.rotation.x = -0.2;
    pivot.add(w);
    return pivot;
  });
  const glowMat = glowMaterial();
  glowMat.uniforms.uSize.value = size * 2.6;
  const glow = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 3.4 * s, 0], 3)), glowMat);
  glow.frustumCulled = false; glow.raycast = () => {}; // Schein ist nicht anklickbar
  for (const m of [robe, head, hair, halo]) m.castShadow = true;
  group.add(robe, head, hair, halo, ...wings, glow);
  group.rotation.order = 'YXZ';

  return {
    group,
    setNight(n) { for (const m of mats) m.emissiveIntensity = m.userData.base + 0.5 * n; glowMat.uniforms.uOn.value = n; },
    update(sec, still, scale) {
      if (scale) glowMat.uniforms.uScale.value = scale;
      const flap = still ? 0.55 : 0.55 + 0.4 * Math.sin(sec * 5.5); // etwa 0,9 Flügelschläge pro Sekunde
      wings.forEach((p, i) => { p.rotation.y = (i ? -1 : 1) * flap; });
    },
    setScale(scale) { glowMat.uniforms.uScale.value = scale; },
    dispose() {
      group.traverse((o) => o.geometry?.dispose());
      for (const m of mats) m.dispose();
      glowMat.dispose();
    },
  };
}
