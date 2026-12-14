// Straßen-Höhenprofile für den Datenaufbau (Etappe 55). Reine Rechnung, Gelände kommt als Funktion herein – siehe tests/road-profile.test.mjs.
//
// 1. Knoten: Enden jeder Linie und Punkte, die mehrere Linien teilen (Kreuzungen, Einmündungen, Übergang Straße → Brücke).
//    Ein Knoten an einer normalen Straße bekommt die Geländehöhe (Median im Umkreis der halben Fahrbahnbreite).
//    Knoten, an denen nur Brücken- oder Tunnelstücke hängen (OSM teilt Bauwerke in mehrere Wege), liegen dazwischen:
//    Ihre Höhe wird entlang des Bauwerks zwischen den beiden nächsten festen Knoten linear eingerechnet.
// 2. Zwischen zwei Knoten:
//    - Straße: Gelände alle 2 m (Median aus Mitte und beiden Fahrbahnhälften), geglättet (Gauß, σ = 6 m), dann zu den
//      Enden hin (über 3σ auslaufend) so verschoben, dass sie genau auf den Knotenhöhen liegen (alle Straßen an einer
//      Kreuzung gleich hoch), zuletzt die Steigung begrenzt.
//    - Brücke, Unterführung: gerade Linie zwischen den Knoten (geht nicht über den Damm und nicht in die Senke).
// 3. Ausgabe je Linie: Höhen in cm (relativ zur Basis des Geländerasters) alle PROFILE_STEP m, siehe src/core/profile.js.
import { PROFILE_STEP, profileCount, profileS, polyLength } from '../../src/core/profile.js';

const SAMPLE = 2;

const key = (x, z) => `${Math.round(x * 10)},${Math.round(z * 10)}`;
const median = (a) => { const v = a.filter(Number.isFinite).sort((x, y) => x - y); return v.length ? v[v.length >> 1] : NaN; };

/** Lücken (NaN) linear füllen; null, wenn alles fehlt. */
export function fillGaps(v) {
  const idx = v.map((x, i) => (Number.isFinite(x) ? i : -1)).filter((i) => i >= 0);
  if (!idx.length) return null;
  return v.map((x, i) => {
    if (Number.isFinite(x)) return x;
    let a = -1, b = -1;
    for (const k of idx) { if (k < i) a = k; else { b = k; break; } }
    if (a < 0) return v[b];
    if (b < 0) return v[a];
    return v[a] + ((v[b] - v[a]) * (i - a)) / (b - a);
  });
}

/** Gauß-Glättung über Abstände s (m); an den Rändern wird nur über vorhandene Werte gemittelt. */
export function smoothProfile(s, v, sigma) {
  if (sigma <= 0) return v.slice();
  const r = sigma * 2.5;
  return v.map((_, i) => {
    let sw = 0, sv = 0;
    for (let j = i; j >= 0 && s[i] - s[j] <= r; j--) { const w = Math.exp(-(((s[i] - s[j]) / sigma) ** 2) / 2); sw += w; sv += w * v[j]; }
    for (let j = i + 1; j < v.length && s[j] - s[i] <= r; j++) { const w = Math.exp(-(((s[j] - s[i]) / sigma) ** 2) / 2); sw += w; sv += w * v[j]; }
    return sv / sw;
  });
}

/** Steigung auf `grade` begrenzen (vorwärts und rückwärts); erster und letzter Wert bleiben fest. */
export function limitGrade(s, v, grade) {
  const o = v.slice(), n = o.length;
  if (n < 3 || !(grade > 0)) return o;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < n - 1; i++) { const m = grade * (s[i] - s[i - 1]); o[i] = Math.min(Math.max(o[i], o[i - 1] - m), o[i - 1] + m); }
    for (let i = n - 2; i > 0; i--) { const m = grade * (s[i + 1] - s[i]); o[i] = Math.min(Math.max(o[i], o[i + 1] - m), o[i + 1] + m); }
  }
  return o;
}

/**
 * @param lines   [{ p:[x,z,…], w, kind: 'road' | 'bridge' | 'tunnel' }]
 * @param ground  (x, z) → Geländehöhe in m (NaN = keine Daten)
 * @returns Liste (gleiche Reihenfolge wie `lines`) mit Höhen in cm (Int) oder null (keine Geländedaten)
 */
export function computeProfiles(lines, ground, { step = PROFILE_STEP, sigma = 6, grade = 0.12 } = {}) {
  // ---- Knoten ----
  const verts = new Map(); // key → { x, z, lines:Set, ends:number, road:boolean, w }
  lines.forEach((ln, li) => {
    const n = ln.p.length / 2;
    for (let i = 0; i < n; i++) {
      const x = ln.p[i * 2], z = ln.p[i * 2 + 1], k = key(x, z);
      let v = verts.get(k);
      if (!v) verts.set(k, (v = { x, z, lines: new Set(), ends: 0, road: false, w: 0 }));
      v.lines.add(li); v.w = Math.max(v.w, ln.w || 4);
      if (i === 0 || i === n - 1) v.ends++;
      if (ln.kind === 'road') v.road = true;
    }
  });
  const isNode = (v) => v.ends > 0 || v.lines.size > 1;
  const groundAt = (x, z, r) => {
    const s = [ground(x, z)];
    for (let a = 0; a < 8; a++) s.push(ground(x + Math.cos((a * Math.PI) / 4) * r, z + Math.sin((a * Math.PI) / 4) * r));
    return median(s);
  };
  const nodeH = new Map(); // key → m
  for (const [k, v] of verts) if (isNode(v) && (v.road || v.lines.size === 1)) nodeH.set(k, groundAt(v.x, v.z, Math.min(Math.max(v.w / 2, 2), 8)));

  // Stücke zwischen Knoten: { li, a: Index erster Punkt, b: Index letzter Punkt, ka, kb, len }
  const pieces = [];
  lines.forEach((ln, li) => {
    const n = ln.p.length / 2;
    let a = 0, len = 0;
    for (let i = 1; i < n; i++) {
      len += Math.hypot(ln.p[i * 2] - ln.p[i * 2 - 2], ln.p[i * 2 + 1] - ln.p[i * 2 - 1]);
      if (i === n - 1 || isNode(verts.get(key(ln.p[i * 2], ln.p[i * 2 + 1])))) {
        pieces.push({ li, a, b: i, ka: key(ln.p[a * 2], ln.p[a * 2 + 1]), kb: key(ln.p[i * 2], ln.p[i * 2 + 1]), len });
        a = i; len = 0;
      }
    }
  });

  // Knoten nur an Bauwerken: zwischen den zwei nächsten festen Knoten einrechnen (kürzeste Wege über Bauwerksstücke)
  const adj = new Map();
  for (const pc of pieces) if (lines[pc.li].kind !== 'road') {
    for (const [u, v] of [[pc.ka, pc.kb], [pc.kb, pc.ka]]) (adj.get(u) || adj.set(u, []).get(u)).push([v, pc.len]);
  }
  for (const [k, v] of verts) {
    if (!isNode(v) || nodeH.has(k)) continue;
    const dist = new Map([[k, 0]]), todo = [k], found = [];
    while (todo.length && found.length < 2) {
      todo.sort((a, b) => dist.get(b) - dist.get(a));
      const u = todo.pop(), du = dist.get(u);
      if (u !== k && Number.isFinite(nodeH.get(u))) { found.push([nodeH.get(u), du]); continue; }
      for (const [w, l] of adj.get(u) || []) if (!dist.has(w) || dist.get(w) > du + l) { if (!dist.has(w)) todo.push(w); dist.set(w, du + l); }
    }
    nodeH.set(k, found.length === 2 ? found[0][0] + ((found[1][0] - found[0][0]) * found[0][1]) / (found[0][1] + found[1][1]) : found.length ? found[0][0] : groundAt(v.x, v.z, 3));
  }

  // ---- Profil je Linie ----
  return lines.map((ln, li) => {
    const P = ln.p, L = polyLength(P);
    const S = [], H = []; // dichtes Profil der ganzen Linie
    for (const pc of pieces) {
      if (pc.li !== li) continue;
      const pts = [];
      let s0 = S.length ? S[S.length - 1] : 0;
      for (let i = pc.a; i < pc.b; i++) {
        const ax = P[i * 2], az = P[i * 2 + 1], bx = P[i * 2 + 2], bz = P[i * 2 + 3], l = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.ceil(l / SAMPLE));
        for (let j = i === pc.a ? 0 : 1; j <= m; j++) pts.push({ x: ax + ((bx - ax) * j) / m, z: az + ((bz - az) * j) / m, s: s0 + (l * j) / m });
        s0 += l;
      }
      const s = pts.map((q) => q.s), ha = nodeH.get(pc.ka), hb = nodeH.get(pc.kb);
      let v;
      if (ln.kind === 'road') {
        const hw = (ln.w || 4) * 0.3;
        const g = fillGaps(pts.map((q, i) => {
          const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, pts.length - 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
          return median([ground(q.x, q.z), ground(q.x + nx * hw, q.z + nz * hw), ground(q.x - nx * hw, q.z - nz * hw)]);
        }));
        if (!g) return null;
        const sm = smoothProfile(s, g, sigma), t0 = s[0], t1 = s[s.length - 1], T = Math.max(Math.min(3 * sigma, (t1 - t0) / 2), 1e-6);
        const ea = Number.isFinite(ha) ? ha - sm[0] : 0, eb = Number.isFinite(hb) ? hb - sm[sm.length - 1] : 0;
        const fall = (d) => { const t = Math.min(Math.max(1 - d / T, 0), 1); return t * t * (3 - 2 * t); }; // Anpassung an die Knotenhöhe läuft über 3σ aus
        v = limitGrade(s, sm.map((x, i) => x + ea * fall(s[i] - t0) + eb * fall(t1 - s[i])), grade);
      } else {
        if (!Number.isFinite(ha) || !Number.isFinite(hb)) return null;
        const t0 = s[0], len = s[s.length - 1] - t0 || 1;
        v = s.map((x) => ha + ((hb - ha) * (x - t0)) / len);
      }
      for (let i = S.length ? 1 : 0; i < s.length; i++) { S.push(s[i]); H.push(v[i]); }
    }
    if (H.length < 2 || !H.every(Number.isFinite)) return null;
    // auf PROFILE_STEP-Raster bringen
    const n = profileCount(L, step), out = new Array(n);
    let j = 0;
    for (let i = 0; i < n; i++) {
      const si = profileS(i, n, L, step);
      while (j < S.length - 2 && S[j + 1] < si) j++;
      const t = S[j + 1] > S[j] ? Math.min(Math.max((si - S[j]) / (S[j + 1] - S[j]), 0), 1) : 0;
      out[i] = Math.round((H[j] + (H[j + 1] - H[j]) * t) * 100);
    }
    return out;
  });
}
