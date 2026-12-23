/** Google encoded polyline → [lat, lng] pairs. */
function decode(encoded: string): [number, number][] {
  const out: [number, number][] = [];
  let i = 0;
  const pos = [0, 0];
  while (i < encoded.length) {
    for (const axis of [0, 1]) {
      let shift = 0;
      let result = 0;
      let byte: number;
      do {
        byte = encoded.charCodeAt(i++) - 63;
        result |= (byte & 0x1f) << shift;
        shift += 5;
      } while (byte >= 0x20 && i < encoded.length);
      pos[axis] += result & 1 ? ~(result >> 1) : result >> 1;
    }
    out.push([pos[0] / 1e5, pos[1] / 1e5]);
  }
  return out;
}

export type Shape = { points: [number, number][]; width: number; height: number };

/**
 * The route as a bare shape, longest side 1. Coordinates stop here on purpose:
 * the app has no login, so only the shape may reach the browser.
 */
export function routeShape(polyline: string | null): Shape | null {
  const pts = polyline ? decode(polyline) : [];
  if (pts.length < 2) return null;

  const k = Math.cos((pts[0][0] * Math.PI) / 180);
  const xs = pts.map((p) => p[1] * k);
  const ys = pts.map((p) => -p[0]);
  const [minX, minY] = [Math.min(...xs), Math.min(...ys)];
  const [w, h] = [Math.max(...xs) - minX, Math.max(...ys) - minY];
  const span = Math.max(w, h) || 1e-6;
  return {
    points: pts.map((_, i) => [(xs[i] - minX) / span, (ys[i] - minY) / span]),
    width: w / span,
    height: h / span,
  };
}
