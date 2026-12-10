// Baumerkennung aus dem Laserscan: lokale Maxima der Oberflächenhöhe über Grund (nDSM = DSM − DTM).
// Beide Raster müssen dieselbe Lage haben (so erzeugt sie "npm run heights").
export function sameGrid(a, b) {
  return a.w === b.w && a.h === b.h && Math.abs(a.x0 - b.x0) < 1e-6 && Math.abs(a.y0 - b.y0) < 1e-6 && Math.abs(a.rx - b.rx) < 1e-9;
}

export function detectTrees(dtm, dsm, { minH = 3, maxH = 38, radius = 2 } = {}) {
  const { w, h } = dtm;
  const nd = new Float32Array(w * h);
  for (let i = 0; i < nd.length; i++) {
    const a = dsm.data[i], g = dtm.data[i];
    const bad = !Number.isFinite(a) || !Number.isFinite(g) || a === dsm.nodata || g === dtm.nodata || a < -500 || g < -500;
    nd[i] = bad ? 0 : Math.max(a - g, 0);
  }
  // 3×3-Mittel glättet Rauschen, damit pro Krone nur ein Maximum bleibt
  const sm = new Float32Array(w * h);
  for (let r = 1; r < h - 1; r++) for (let c = 1; c < w - 1; c++) {
    const i = r * w + c;
    sm[i] = (nd[i - w - 1] + nd[i - w] + nd[i - w + 1] + nd[i - 1] + nd[i] + nd[i + 1] + nd[i + w - 1] + nd[i + w] + nd[i + w + 1]) / 9;
  }
  const peaks = [];
  for (let r = radius; r < h - radius; r++) for (let c = radius; c < w - radius; c++) {
    const i = r * w + c, v = sm[i];
    if (v < minH) continue;
    let top = true;
    for (let dr = -radius; dr <= radius && top; dr++) for (let dc = -radius; dc <= radius; dc++) {
      if (!dr && !dc) continue;
      const j = i + dr * w + dc, o = sm[j];
      if (o > v || (o === v && j < i)) { top = false; break; }
    }
    if (!top) continue;
    let hmax = 0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) hmax = Math.max(hmax, nd[i + dr * w + dc]);
    if (hmax > maxH) continue; // Masten, Kräne
    peaks.push({ E: dtm.x0 + (c + 0.5) * dtm.rx, N: dtm.y0 - (r + 0.5) * dtm.ry, h: hmax });
  }
  return peaks;
}

// Dünnt eine Punktliste aus: größere Bäume zuerst, Mindestabstand d (m). Erhöht d, bis höchstens cap übrig sind.
export function thin(points, d, cap) {
  const sorted = points.slice().sort((a, b) => b.h - a.h);
  for (;; d += 0.75) {
    const cell = d, grid = new Map(), out = [];
    for (const p of sorted) {
      const ci = Math.floor(p.x / cell), cj = Math.floor(p.z / cell);
      let ok = true;
      for (let i = ci - 1; i <= ci + 1 && ok; i++) for (let j = cj - 1; j <= cj + 1 && ok; j++) {
        for (const q of grid.get(i * 100003 + j) || []) if (Math.hypot(q.x - p.x, q.z - p.z) < d) { ok = false; break; }
      }
      if (!ok) continue;
      const k = ci * 100003 + cj;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(p); out.push(p);
    }
    if (out.length <= cap) return { points: out, d };
  }
}
