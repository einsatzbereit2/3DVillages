// Qualitätsstufen. "auto" wählt anhand des Geräts eine Startstufe und schaltet nur herunter,
// wenn die Bildrate dauerhaft zu niedrig ist (nie hinauf, damit nichts hin- und herspringt).
export const LEVELS = {
  niedrig: { label: 'Niedrig', pixelRatio: 1, shadows: 0, post: false, msaa: 0, ao: false, trees: 0.35, terrainTex: 2048 },
  mittel: { label: 'Mittel', pixelRatio: 1.5, shadows: 2048, post: true, msaa: 0, ao: false, trees: 0.7, terrainTex: 3072 },
  hoch: { label: 'Hoch', pixelRatio: 2, shadows: 4096, post: true, msaa: 4, ao: true, trees: 1, terrainTex: 4096 },
};
export const ORDER = ['niedrig', 'mittel', 'hoch'];

export function autoStart(coarsePointer) {
  return coarsePointer ? 'mittel' : 'hoch';
}

// Misst die mittlere Bildzeit in Fenstern von ~3 s und meldet, ob heruntergeschaltet werden soll.
export function createFpsWatch({ lowFps = 30, windowMs = 3000, warmupMs = 2500 } = {}) {
  let start = performance.now(), frames = 0, t0 = start, warmDone = false;
  return {
    reset() { start = t0 = performance.now(); frames = 0; warmDone = false; },
    tick(now) {
      if (!warmDone) { if (now - start < warmupMs) return false; warmDone = true; t0 = now; frames = 0; return false; }
      frames++;
      if (now - t0 < windowMs) return false;
      const fps = (frames * 1000) / (now - t0);
      t0 = now; frames = 0;
      return fps < lowFps;
    },
  };
}
