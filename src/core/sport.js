// Sport- und Spielobjekte: Spielgeräte in Spielplätzen sowie Linien und Tore auf Sportfeldern.
// Liefert rohe Geometrien samt Klasse/Variation; world.js färbt sie über das Theme ein.
import * as THREE from 'three';

const MARK = 17, DEVICE = 18; // Klassen-IDs, siehe world.js

const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpS = new THREE.Vector3(1, 1, 1), tmpP = new THREE.Vector3();

export function sportGeoms(data) {
  const out = []; // { g, cls, v }
  // Lokales Koordinatensystem: x entlang, z quer; world = pos + RotY(phi)
  const part = (frame, g, cls, v, x, y, z, rx = 0, ry = 0, rz = 0) => {
    tmpE.set(rx, ry, rz);
    tmpQ.setFromEuler(tmpE);
    tmpP.set(x, y, z);
    tmpM.compose(tmpP, tmpQ, tmpS);
    g.applyMatrix4(tmpM);
    g.applyMatrix4(frame);
    out.push({ g, cls, v });
  };
  const frameOf = (x, z, phi, k = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, phi, 0)), new THREE.Vector3(k, k, k));
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  const LW = 0.3, LY = 0.34;
  const seg = (f, x1, z1, x2, z2, w = LW) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 0.05) return;
    part(f, box(len, 0.05, w), MARK, 0, (x1 + x2) / 2, LY, (z1 + z2) / 2, 0, -Math.atan2(z2 - z1, x2 - x1), 0);
  };
  const rect = (f, x0, z0, x1, z1) => { seg(f, x0, z0, x1, z0); seg(f, x1, z0, x1, z1); seg(f, x1, z1, x0, z1); seg(f, x0, z1, x0, z0); };
  const ring = (f, cx, cz, r, n = 20) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2; seg(f, cx + Math.cos(a) * r, cz + Math.sin(a) * r, cx + Math.cos(b) * r, cz + Math.sin(b) * r); } };
  const post = (f, x, z, h, v = 0, t = 0.14) => part(f, box(t, h, t), MARK, 0, x, h / 2, z);

  for (const p of data.pitches || []) {
    const f = frameOf(p.x, p.z, -p.a);
    // längere Seite entlang x; bei Bedarf Achsen tauschen (die Felder liefern l ≥ w nicht immer)
    let l = p.l, w = p.w, ff = f;
    if (w > l) { l = p.w; w = p.l; ff = frameOf(p.x, p.z, -p.a + Math.PI / 2); }
    const hl = l / 2 - 0.5, hw = w / 2 - 0.5;
    if (p.s === 'soccer') {
      rect(ff, -hl, -hw, hl, hw); seg(ff, 0, -hw, 0, hw); ring(ff, 0, 0, Math.min(9.15, w * 0.15));
      const d = Math.min(16.5, l * 0.16), pw = Math.min(40, w * 0.55) / 2;
      for (const s of [-1, 1]) {
        rect(ff, s * hl, -pw, s * (hl - d), pw);
        const gw = Math.min(3.66, w * 0.09);
        for (const zz of [-gw, gw]) post(ff, s * (hl + 0.4), zz, 2.4);
        part(ff, box(0.12, 0.12, gw * 2 + 0.14), MARK, 0, s * (hl + 0.4), 2.4, 0);
      }
    } else if (p.s === 'tennis') {
      rect(ff, -hl, -hw, hl, hw); rect(ff, -hl, -hw * 0.78, hl, hw * 0.78);
      seg(ff, -hl * 0.55, -hw * 0.78, -hl * 0.55, hw * 0.78); seg(ff, hl * 0.55, -hw * 0.78, hl * 0.55, hw * 0.78); seg(ff, -hl * 0.55, 0, hl * 0.55, 0);
      part(ff, box(0.06, 1.0, w), MARK, 0, 0, 0.5, 0);
      post(ff, 0, -hw - 0.4, 1.1); post(ff, 0, hw + 0.4, 1.1);
    } else if (p.s === 'basketball') {
      rect(ff, -hl, -hw, hl, hw); seg(ff, 0, -hw, 0, hw); ring(ff, 0, 0, Math.min(1.8, w * 0.12), 14);
      const kd = Math.min(5.8, l * 0.2), kw = Math.min(4.9, w * 0.33) / 2;
      for (const s of [-1, 1]) {
        rect(ff, s * hl, -kw, s * (hl - kd), kw);
        post(ff, s * (hl + 0.1), 0, 3.0, 0, 0.2);
        part(ff, box(0.1, 1.0, 1.8), MARK, 0, s * (hl - 0.3), 3.2, 0);
      }
    } else if (p.s === 'volley') {
      part(ff, box(0.05, 0.9, w * 0.9), MARK, 0, 0, 2.0, 0);
      post(ff, 0, -w * 0.45, 2.4); post(ff, 0, w * 0.45, 2.4);
    }
  }

  // Spielgeräte: [x, z, Typ, Drehung°]
  const cyl = (rt, rb, h) => new THREE.CylinderGeometry(rt, rb, h, 12);
  (data.playDevices || []).forEach(([x, z, type, rot], i) => {
    const f = frameOf(x, z, -(rot * Math.PI) / 180, 1.5); // Geräte leicht überhöht, damit sie in der Miniatur lesbar bleiben
    const dev = (g, v, ...a) => { part(f, g, DEVICE, v, ...a); out[out.length - 1].at = [x, z]; };
    if (type === 0) { // Schaukel
      for (const ex of [-1.5, 1.5]) for (const ez of [-0.7, 0.7]) dev(box(0.2, 2.5, 0.2), 3, ex, 1.25, ez, ez > 0 ? -0.25 : 0.25, 0, 0);
      dev(box(3.3, 0.22, 0.22), 2, 0, 2.5, 0);
      for (const sx of [-0.6, 0.6]) { dev(box(0.5, 0.06, 0.25), 0, sx, 0.5, 0); dev(box(0.06, 2.0, 0.06), 4, sx - 0.2, 1.5, 0); dev(box(0.06, 2.0, 0.06), 4, sx + 0.2, 1.5, 0); }
    } else if (type === 1) { // Rutsche
      dev(box(1.1, 1.9, 1.1), 2, 0, 0.95, 0);
      dev(box(1.3, 0.12, 1.3), 0, 0, 2.0, 0);
      const ang = Math.atan2(1.8, 3.0);
      dev(box(3.4, 0.1, 0.65), 1, 2.1, 0.95, 0, 0, 0, -ang);
    } else if (type === 2) { // Karussell
      dev(cyl(0.1, 0.1, 1.0), 4, 0, 0.5, 0);
      dev(cyl(1.4, 1.4, 0.16), 3, 0, 0.5, 0);
    } else if (type === 3) { // Sandkasten
      dev(box(3.2, 0.3, 3.2), 4, 0, 0.15, 0);
    } else { // Wippe
      dev(box(0.2, 0.55, 0.35), 4, 0, 0.27, 0);
      dev(box(3.2, 0.1, 0.35), (i % 3), 0, 0.65, 0, 0, 0, 0.12);
    }
  });
  // Golf: Fahne (Stange + rotes Fähnchen) in der Mitte jedes Grüns, leicht überhöht wie die Spielgeräte
  (data.golfFlags || []).forEach(([x, z]) => {
    const f = frameOf(x, z, 0, 1.5);
    const fl = (g, cls, v, ...a) => { part(f, g, cls, v, ...a); out[out.length - 1].at = [x, z]; };
    fl(box(0.1, 3.2, 0.1), MARK, 0, 0, 1.6, 0);
    fl(box(1.0, 0.6, 0.05), DEVICE, 0, 0.5, 2.9, 0);
  });
  return out;
}
