// Liest ein (kleines, bereits zugeschnittenes) GeoTIFF komplett in den Speicher und gibt Werte an E/N-Koordinaten zurück.
// Erwartet ein nach Norden ausgerichtetes Raster (so liefert es gdalwarp).
export async function loadRaster(file) {
  const { fromFile } = await import('geotiff');
  const tiff = await fromFile(file);
  const img = await tiff.getImage();
  const [x0, y0] = img.getOrigin();
  const [rx, ry] = img.getResolution();
  const w = img.getWidth(), h = img.getHeight();
  const [data] = await img.readRasters({ interleave: false });
  const nodata = img.getGDALNoData();
  return {
    w, h, x0, y0, rx, ry: Math.abs(ry), nodata, data,
    at(E, N) {
      const c = Math.floor((E - x0) / rx), r = Math.floor((y0 - N) / Math.abs(ry));
      if (c < 0 || r < 0 || c >= w || r >= h) return NaN;
      const v = data[r * w + c];
      return !Number.isFinite(v) || v === nodata || v < -500 ? NaN : v;
    },
  };
}
