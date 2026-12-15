// „Postkarte speichern“ (Etappe 56): der aktuelle Blick als Bild zum Herunterladen, mit Titel und Quellenangabe.
// Es wird nur die 3D-Ansicht genommen (ohne Bedienelemente). Nichts wird gespeichert oder gesendet:
// Das Bild entsteht im Browser und wird über einen Download-Link übergeben.

/**
 * Zeichnet die Postkarte auf eine 2D-Leinwand.
 * @param src      Leinwand mit dem gerenderten Bild (direkt nach dem Rendern lesen, sonst ist sie leer)
 * @param o.title  große Zeile, o.line: kleine Zeile darunter (z. B. Datum), o.credits: Quellenangabe (Pflicht)
 * @param o.font   Schriftfamilie der Seite (keine fremden Schriften)
 */
export function drawPostcard(src, { title = '', line = '', credits = '', font = 'system-ui, sans-serif' } = {}) {
  const w = src.width, h = src.height, cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  c.drawImage(src, 0, 0);
  const u = Math.max(1, Math.min(w, h) / 600); // Grundmaß: Schrift wächst mit der Bildgröße
  // Titel links unten auf halbdurchsichtigem Band
  const pad = 16 * u, th = 30 * u, lh = 15 * u, ch = 11 * u;
  const band = pad * 2 + th + (line ? lh + 6 * u : 0) + ch + 8 * u;
  const grad = c.createLinearGradient(0, h - band * 1.6, 0, h);
  grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(0,0,0,0.55)');
  c.fillStyle = grad; c.fillRect(0, h - band * 1.6, w, band * 1.6);
  c.fillStyle = '#fff'; c.textBaseline = 'alphabetic'; c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 4 * u;
  let y = h - pad - ch - 8 * u - (line ? lh + 6 * u : 0);
  c.font = `700 ${th}px ${font}`; c.fillText(title, pad, y, w - 2 * pad);
  if (line) { y += lh + 6 * u; c.font = `500 ${lh}px ${font}`; c.fillText(line, pad, y, w - 2 * pad); }
  c.font = `400 ${ch}px ${font}`; c.globalAlpha = 0.9; c.fillText(credits, pad, h - pad, w - 2 * pad);
  return cv;
}

/** Leinwand als JPEG herunterladen (Dateiname nur aus Buchstaben, Ziffern und Bindestrich) */
export function downloadCanvas(cv, name) {
  return new Promise((resolve) => cv.toBlob((blob) => {
    if (!blob) { resolve(false); return; }
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    resolve(true);
  }, 'image/jpeg', 0.92));
}

/** Dateiname: „unser-leopoldsdorf-2026-12-22.jpg“ */
export function postcardName(title, date) {
  const slug = String(title).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ortsmodell';
  const d = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return `${slug}-${d}.jpg`;
}
