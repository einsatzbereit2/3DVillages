// Qualitätsstufen. "auto" wählt anhand des Geräts eine Startstufe und schaltet nur herunter,
// wenn die Bildrate dauerhaft zu niedrig ist (nie hinauf, damit nichts hin- und herspringt).
export const LEVELS = {
  niedrig: { label: 'Niedrig', pixelRatio: 1, shadows: 0, post: false, msaa: 0, ao: false, trees: 0.35, terrainTex: 2048, snow: 1200 },
  mittel: { label: 'Mittel', pixelRatio: 1.5, shadows: 2048, post: true, msaa: 0, ao: false, trees: 0.7, terrainTex: 3072, snow: 2500 },
  hoch: { label: 'Hoch', pixelRatio: 2, shadows: 4096, post: true, msaa: 4, ao: true, trees: 1, terrainTex: 4096, snow: 4000 },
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

// ---------- Stil an das Gerät anpassen ----------
// Aufwendige Stile (z. B. „Foto“: Wolkenhimmel, Wasserglanz, Bodenstruktur, Ambient Occlusion) nennen in themes.js
// einen leichteren Ersatz (`fallback`). Gewechselt wird nur bei Qualität „Auto“, nie ohne Hinweis, und die Wahl wird
// nirgends gespeichert. Reihenfolge beim Ruckeln: Hoch → Mittel → leichterer Stil → Niedrig.

const SOFTWARE_GPU = /swiftshader|llvmpipe|softpipe|software|basic render|mesa offscreen|lavapipe/i;

/**
 * Schwaches Gerät schon beim Start erkennen (ohne zu messen).
 * @param info { renderer: GPU-Name oder '', webgl2: bool, maxTexture: Zahl, memory: navigator.deviceMemory (GB) oder undefined }
 * @returns Grund als Schlüssel ('software' | 'webgl1' | 'texture' | 'memory') oder '' (Gerät ist stark genug)
 */
export function weakDevice({ renderer = '', webgl2 = true, maxTexture = 16384, memory } = {}) {
  if (SOFTWARE_GPU.test(renderer)) return 'software';
  if (!webgl2) return 'webgl1';
  if (maxTexture < 4096) return 'texture';
  if (typeof memory === 'number' && memory > 0 && memory < 4) return 'memory';
  return '';
}

/** GPU-Angaben aus einem WebGL-Kontext lesen (three.js-Renderer oder roher Kontext). */
export function gpuInfo(gl) {
  let renderer = '';
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    renderer = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
  } catch { /* manche Browser verbergen den Namen */ }
  return {
    renderer,
    webgl2: typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext,
    maxTexture: gl.getParameter(gl.MAX_TEXTURE_SIZE) || 0,
    memory: typeof navigator !== 'undefined' ? navigator.deviceMemory : undefined,
  };
}

/**
 * Nächster Schritt, wenn die Bildrate zu niedrig ist.
 * @returns { level } eine Stufe tiefer, { theme } leichterer Stil, oder null (nichts mehr zu tun)
 */
export function nextStep({ level, theme, themeIds = [], allowTheme = true }) {
  const i = ORDER.indexOf(level);
  const fb = allowTheme && theme?.fallback && themeIds.includes(theme.fallback) ? theme.fallback : '';
  if (i > ORDER.indexOf('mittel')) return { level: ORDER[i - 1] };
  if (fb) return { theme: fb };
  if (i > 0) return { level: ORDER[i - 1] };
  return null;
}
