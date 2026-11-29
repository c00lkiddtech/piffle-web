// math.js — vector math + collision
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function lerp2(ax, ay, bx, by, t) { return [ax + (bx - ax) * t, ay + (by - ay) * t]; }
export function len(x, y) { return Math.sqrt(x * x + y * y); }
export function normalize(x, y) {
  const l = len(x, y); return l ? [x / l, y / l] : [0, 0];
}
export function dot(ax, ay, bx, by) { return ax * bx + ay * by; }
export function reflect(vx, vy, nx, ny) {
  const d = 2 * dot(vx, vy, nx, ny);
  return [vx - d * nx, vy - d * ny];
}
export function angle(x, y) { return Math.atan2(y, x); }

// circleVsAABB — circle at (cx,cy) radius r vs axis-aligned box (ax,ay,aw,ah)
// returns {hit, nx, ny, overlap} or null
export function circleVsAABB(cx, cy, r, ax, ay, aw, ah) {
  const nearX = clamp(cx, ax, ax + aw);
  const nearY = clamp(cy, ay, ay + ah);
  const dx = cx - nearX, dy = cy - nearY;
  const dist2 = dx * dx + dy * dy;
  if (dist2 >= r * r) return null;
  const dist = Math.sqrt(dist2) || 0.0001;
  return { hit: true, nx: dx / dist, ny: dy / dist, overlap: r - dist };
}
