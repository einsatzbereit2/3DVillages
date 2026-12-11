// Schwebende, einfärbbare Symbole über Punkten (Haltestellen, Defibrillator, …).
//
// Wie es funktioniert:
//  - Jedes Symbol ist eine Silhouette in einem Atlas, den der Viewer selbst zeichnet (keine externen Bilddateien).
//    Kanal R = Scheibe, Kanal G = Glyphe. Die Farbe kommt erst im Shader aus dem Instanz-Attribut `iTint`
//    → jedes Symbol ist einzeln einfärbbar (Kategorie-Farbe oder Farbe je Objekt).
//  - Die Symbole sind Billboards (drehen sich zur Kamera), schweben `LIFT` m über dem Boden und halten über eine
//    Stange Verbindung zum Punkt. Größe in Weltmetern, begrenzt auf Mindest-/Höchstgröße in Pixeln.
//  - Animation (sanftes Schweben, Herzschlag beim Defibrillator) läuft komplett im Shader; mit
//    „Bewegung reduzieren“ im Betriebssystem bleibt alles ruhig.
//  - Auswahl per Klick: Abstand des Strahls zum Symbol (kein Raycast gegen die Billboard-Geometrie).
import * as THREE from 'three';

const S = 128; // Kantenlänge einer Atlas-Kachel (px)

/** Glyphen zeichnen in einem 24×24-Koordinatensystem, weiß gefüllt; 'cut' = Aussparungen (Scheibenfarbe scheint durch). */
const GLYPHS = {
  bus(c, cut) {
    c.beginPath(); c.roundRect(6.5, 5, 11, 12, 2); c.fill();
    c.beginPath(); c.arc(9.2, 18.2, 1.3, 0, 7); c.arc(14.8, 18.2, 1.3, 0, 7); c.fill();
    cut(() => { c.beginPath(); c.roundRect(8, 6.8, 8, 4.2, 1); c.fill(); c.beginPath(); c.arc(9.2, 14.2, 0.9, 0, 7); c.arc(14.8, 14.2, 0.9, 0, 7); c.fill(); });
  },
  rail(c, cut) {
    c.beginPath(); c.roundRect(7, 4.5, 10, 12.5, [4, 4, 1.5, 1.5]); c.fill();
    c.beginPath(); c.moveTo(8, 20); c.lineTo(10, 17); c.lineTo(14, 17); c.lineTo(16, 20); c.lineWidth = 1.6; c.stroke();
    cut(() => { c.beginPath(); c.roundRect(8.6, 6.4, 6.8, 4.4, 1.2); c.fill(); c.beginPath(); c.arc(9.6, 14.2, 0.9, 0, 7); c.arc(14.4, 14.2, 0.9, 0, 7); c.fill(); });
  },
  defi(c, cut) {
    c.fill(new Path2D('M12 19.6s-6.6-4.1-8.4-8.3C2.3 8.2 4.2 5 7.4 5c1.7 0 3.1.9 4.6 2.6C13.5 5.9 14.9 5 16.6 5c3.2 0 5.1 3.2 3.8 6.3-1.8 4.2-8.4 8.3-8.4 8.3z'));
    cut(() => { c.beginPath(); c.moveTo(12.9, 8.1); c.lineTo(9.4, 12.6); c.lineTo(11.6, 12.6); c.lineTo(10.9, 16.2); c.lineTo(14.6, 11.4); c.lineTo(12.3, 11.4); c.closePath(); c.fill(); });
  },
  recycling(c) {
    c.lineWidth = 2.1; c.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const a0 = (k * 120 + 20) * Math.PI / 180, a1 = (k * 120 + 100) * Math.PI / 180;
      c.beginPath(); c.arc(12, 12.4, 5.6, a0, a1); c.stroke();
      const x = 12 + 5.6 * Math.cos(a1), y = 12.4 + 5.6 * Math.sin(a1), tx = -Math.sin(a1), ty = Math.cos(a1);
      c.beginPath(); c.moveTo(x + tx * 3.4, y + ty * 3.4); c.lineTo(x - ty * 2.2, y + tx * 2.2); c.lineTo(x + ty * 2.2, y - tx * 2.2); c.closePath(); c.fill();
    }
  },
  water(c, cut) {
    c.fill(new Path2D('M12 4.6S6.8 10.4 6.8 14a5.2 5.2 0 0 0 10.4 0C17.2 10.4 12 4.6 12 4.6z'));
    cut(() => { c.beginPath(); c.arc(10.2, 14.6, 1.3, 0, 7); c.fill(); });
  },
  wc(c) {
    for (const [x, skirt] of [[8, false], [16, true]]) {
      c.beginPath(); c.arc(x, 6.6, 1.7, 0, 7); c.fill();
      c.beginPath();
      if (skirt) { c.moveTo(x - 1.4, 9); c.lineTo(x + 1.4, 9); c.lineTo(x + 3, 15); c.lineTo(x - 3, 15); } else { c.roundRect(x - 1.9, 9, 3.8, 6.4, 0.8); }
      c.fill();
      c.beginPath(); c.roundRect(x - 1.7, 15, 1.4, 4.6, 0.5); c.roundRect(x + 0.3, 15, 1.4, 4.6, 0.5); c.fill();
    }
  },
  charge(c, cut) {
    c.beginPath(); c.moveTo(13.4, 4.4); c.lineTo(7.2, 13.2); c.lineTo(11.2, 13.2); c.lineTo(10.2, 19.6); c.lineTo(16.8, 10.4); c.lineTo(12.6, 10.4); c.closePath(); c.fill();
  },
};
export const GLYPH_IDS = Object.keys(GLYPHS);

/** Zeichnet den Atlas und packt ihn als RG-Textur (R Scheibe, G Glyphe). Nur im Browser. */
function buildAtlas() {
  const cols = 4, rows = Math.ceil(GLYPH_IDS.length / cols), W = cols * S, H = rows * S;
  const make = () => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; return cv; };
  const discCv = make(), glyphCv = make();
  const d = discCv.getContext('2d', { willReadFrequently: true }), g = glyphCv.getContext('2d', { willReadFrequently: true });
  GLYPH_IDS.forEach((id, i) => {
    const ox = (i % cols) * S, oy = Math.floor(i / cols) * S;
    d.fillStyle = '#fff'; d.beginPath(); d.arc(ox + S / 2, oy + S / 2, S / 2 - 3, 0, 7); d.fill();
    g.save(); g.translate(ox, oy); g.scale(S / 24, S / 24);
    g.fillStyle = g.strokeStyle = '#fff';
    g.save(); g.beginPath(); g.arc(12, 12, 11.4, 0, 7); g.clip(); // Glyphe nie über die Scheibe hinaus
    GLYPHS[id](g, (fn) => { g.save(); g.globalCompositeOperation = 'destination-out'; fn(); g.restore(); });
    g.restore(); g.restore();
  });
  const a = d.getImageData(0, 0, W, H).data, b = g.getImageData(0, 0, W, H).data;
  const px = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { // Zeilen spiegeln: Textur-v=0 ist unten
    const s = (y * W + x) * 4, o = ((H - 1 - y) * W + x) * 4;
    px[o] = a[s + 3]; px[o + 1] = b[s + 3]; px[o + 3] = 255;
  }
  const tex = new THREE.DataTexture(px, W, H, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;
  return { tex, cols, rows };
}

const VERT = /* glsl */`
  attribute vec3 iPos; attribute vec3 iTint; attribute vec3 iInfo; // iInfo: Glyph-Index, Phase, Puls (0/1)
  uniform float uTime, uSizeM, uMinPx, uMaxPx, uViewH, uCols, uRows, uAnim, uLift;
  varying vec2 vUv; varying vec3 vTint;
  void main() {
    float bob = sin(uTime * 1.7 + iInfo.y) * 0.55 * uAnim;
    vec4 mv = modelViewMatrix * vec4(iPos + vec3(0.0, uLift + bob, 0.0), 1.0);
    float dist = max(-mv.z, 1.0);
    float pxPerM = projectionMatrix[1][1] * uViewH * 0.5 / dist;
    float size = clamp(uSizeM, uMinPx / pxPerM, uMaxPx / pxPerM);
    float beat = pow(max(sin(uTime * 4.2 + iInfo.y), 0.0), 8.0) + 0.6 * pow(max(sin(uTime * 4.2 + iInfo.y - 0.9), 0.0), 8.0);
    size *= 1.0 + iInfo.z * uAnim * 0.16 * beat;
    mv.xy += position.xy * size;
    gl_Position = projectionMatrix * mv;
    vec2 cell = vec2(mod(iInfo.x, uCols), uRows - 1.0 - floor(iInfo.x / uCols));
    vUv = (cell + position.xy + 0.5) / vec2(uCols, uRows);
    vTint = iTint;
  }`;
const FRAG = /* glsl */`
  uniform sampler2D uAtlas;
  varying vec2 vUv; varying vec3 vTint;
  void main() {
    vec4 m = texture2D(uAtlas, vUv);
    float disc = smoothstep(0.3, 0.7, m.r), glyph = smoothstep(0.3, 0.7, m.g);
    if (disc < 0.03) discard;
    vec3 col = mix(vTint, vec3(1.0), glyph);
    float rim = smoothstep(0.55, 1.0, m.r) ; // weicher heller Rand
    col = mix(col * 0.82, col, rim);
    gl_FragColor = vec4(col, disc);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/**
 * Symbolsatz: gemeinsamer Atlas und Material für alle Ebenen.
 * @param opts { sizeM, minPx, maxPx, lift }
 */
export function createSymbolSet({ sizeM = 9, minPx = 24, maxPx = 56, lift = 14 } = {}) {
  const { tex, cols, rows } = buildAtlas();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const uniforms = {
    uAtlas: { value: tex }, uTime: { value: 0 }, uSizeM: { value: sizeM }, uMinPx: { value: minPx }, uMaxPx: { value: maxPx },
    uViewH: { value: 800 }, uCols: { value: cols }, uRows: { value: rows }, uAnim: { value: reduce ? 0 : 1 }, uLift: { value: lift },
  };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false });
  const quad = new THREE.PlaneGeometry(1, 1);
  const stemMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const layers = [];

  /**
   * @param list   Punkte { x, z, k, c? }  (c = eigene Farbe als Hex-String, sonst Kategorie-Farbe)
   * @param styleOf (kind) → { color: 0xRRGGBB, pulse?: bool }
   */
  function addLayer(list, styleOf) {
    const n = list.length, pos = new Float32Array(n * 3), tint = new Float32Array(n * 3), info = new Float32Array(n * 3);
    const col = new THREE.Color();
    list.forEach((p, i) => {
      const st = styleOf(p.k);
      col.set(p.c || st.color);
      tint.set([col.r, col.g, col.b], i * 3);
      pos.set([p.x, 0.3, p.z], i * 3);
      info.set([Math.max(GLYPH_IDS.indexOf(p.k), 0), (i * 2.399) % 6.283, st.pulse ? 1 : 0], i * 3);
    });
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index; geo.setAttribute('position', quad.attributes.position);
    geo.instanceCount = n;
    const iPos = new THREE.InstancedBufferAttribute(pos, 3);
    geo.setAttribute('iPos', iPos); geo.setAttribute('iTint', new THREE.InstancedBufferAttribute(tint, 3)); geo.setAttribute('iInfo', new THREE.InstancedBufferAttribute(info, 3));
    const mesh = new THREE.Mesh(geo, material);
    mesh.frustumCulled = false; mesh.renderOrder = 10;
    // Stangen vom Boden zum Symbol
    const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 5).translate(0, 0.5, 0), stemMat, n);
    stems.frustumCulled = false;
    list.forEach((p, i) => { col.fromArray(tint, i * 3).multiplyScalar(0.8); stems.setColorAt(i, col); });
    const group = new THREE.Group(); group.add(stems, mesh);
    const layer = { group, list, iPos, stems };
    layers.push(layer);
    return layer;
  }

  const m4 = new THREE.Matrix4(), sc = new THREE.Vector3(), q0 = new THREE.Quaternion(), tv = new THREE.Vector3();
  /** Setzt alle Symbole auf Geländehöhe (heightAt in m, ohne Überhöhung) × relief. */
  function elevate(heightAt, relief) {
    for (const l of layers) {
      l.list.forEach((p, i) => {
        const y = 0.3 + heightAt(p.x, p.z) * relief;
        l.iPos.setY(i, y);
        m4.compose(tv.set(p.x, y, p.z), q0, sc.set(1, uniforms.uLift.value, 1)); l.stems.setMatrixAt(i, m4);
      });
      l.iPos.needsUpdate = true; l.stems.instanceMatrix.needsUpdate = true;
    }
  }

  let lastCam = null;
  const effSize = (dist) => { const pxPerM = (lastCam.projectionMatrix.elements[5] * uniforms.uViewH.value * 0.5) / Math.max(dist, 1); return Math.min(Math.max(uniforms.uSizeM.value, uniforms.uMinPx.value / pxPerM), uniforms.uMaxPx.value / pxPerM); };
  const v = new THREE.Vector3(), cross = new THREE.Vector3();
  return {
    addLayer, elevate,
    /** Pro Bild aufrufen: Zeit, Kamera und Bildhöhe in Pixeln. */
    update(seconds, camera, viewHeightPx) { uniforms.uTime.value = seconds; uniforms.uViewH.value = viewHeightPx; lastCam = camera; },
    /** Nächstes Symbol zum Strahl (nur sichtbare Ebenen). → { layer, index, distance } oder null */
    pick(ray) {
      if (!lastCam) return null;
      let best = null;
      for (const l of layers) {
        if (!l.group.visible || !l.group.parent?.visible) continue;
        l.list.forEach((p, i) => {
          v.set(p.x, l.iPos.getY(i) + uniforms.uLift.value, p.z).sub(ray.ray.origin);
          const along = v.dot(ray.ray.direction); if (along <= 0) return;
          const r = effSize(along) * 0.55;
          if (cross.copy(v).cross(ray.ray.direction).length() < r && (!best || along < best.distance)) best = { layer: l, index: i, distance: along, point: p };
        });
      }
      return best;
    },
    setAnimated(on) { uniforms.uAnim.value = on ? 1 : 0; },
  };
}
