// Geschenke, die das Christkind abwirft: Paket mit Schleife, fällt auf das Dach, bleibt 25 s liegen und verschwindet dann
// mit einem kurzen Schrumpfen. Höchstens 10 gleichzeitig (Vorrat wird wiederverwendet).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PAPER = [0xc62828, 0x1e6fd9, 0x2e7d32, 0x8e24aa, 0xd4a017];
const RIBBON = [0xf3c742, 0xffffff, 0xf3c742, 0xf3c742, 0xc62828];
const MAX = 10, STAY = 25, G = 14;

function painted(g, hex) {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

function giftGeometry(k, b) {
  return mergeGeometries([
    painted(new THREE.BoxGeometry(b, b * 0.8, b), PAPER[k]),
    painted(new THREE.BoxGeometry(b * 1.02, b * 0.82, b * 0.16), RIBBON[k]),
    painted(new THREE.BoxGeometry(b * 0.16, b * 0.82, b * 1.02), RIBBON[k]),
    painted(new THREE.TorusGeometry(b * 0.18, b * 0.06, 5, 10).translate(-b * 0.16, b * 0.5, 0), RIBBON[k]),
    painted(new THREE.TorusGeometry(b * 0.18, b * 0.06, 5, 10).translate(b * 0.16, b * 0.5, 0), RIBBON[k]),
  ]);
}

export function createGifts(size) {
  const b = size * 0.32; // Kantenlänge
  const geoms = PAPER.map((_, k) => giftGeometry(k, b));
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.05 });
  const group = new THREE.Group();
  const pool = Array.from({ length: MAX }, () => {
    const m = new THREE.Mesh(geoms[0], mat);
    m.visible = false; m.castShadow = true; m.raycast = () => {};
    group.add(m);
    return { m, t0: 0, y: 0, vy: 0, floor: 0, landed: 0 };
  });
  let next = 0;

  return {
    group,
    setNight(n) { mat.emissiveIntensity = 0.05 + 0.25 * n; },
    /** Geschenk bei (x, y, z) loslassen; es landet auf Höhe `roof` */
    drop(x, y, z, roof, sec) {
      const g = pool[next]; next = (next + 1) % MAX;
      g.m.geometry = geoms[(Math.random() * geoms.length) | 0];
      g.m.position.set(x, y, z); g.m.rotation.set(0, Math.random() * Math.PI, 0); g.m.scale.setScalar(1);
      Object.assign(g, { t0: sec, y, vy: 0, floor: roof + b * 0.4, landed: 0 });
      g.m.visible = true;
    },
    update(sec, dt) {
      for (const g of pool) {
        if (!g.m.visible) continue;
        if (!g.landed) {
          g.vy -= G * dt; g.y += g.vy * dt;
          g.m.rotation.y += dt * 2;
          if (g.y <= g.floor) { g.y = g.floor; g.landed = sec; }
          g.m.position.y = g.y;
        } else {
          const age = sec - g.landed;
          if (age < 0.25) g.m.scale.set(1 + 0.25 * Math.sin(age * Math.PI * 4), 1 - 0.2 * Math.sin(age * Math.PI * 4), 1 + 0.25 * Math.sin(age * Math.PI * 4)); // kleiner Plumps
          else if (age > STAY) { const s = 1 - (age - STAY) / 0.5; if (s <= 0) g.m.visible = false; else g.m.scale.setScalar(s); }
          else g.m.scale.setScalar(1);
        }
      }
    },
    dispose() { geoms.forEach((g) => g.dispose()); mat.dispose(); },
  };
}
