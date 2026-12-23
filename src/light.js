// The dark. Every light is painted on a small canvas, pillars and crates cut their shadows out of it,
// and the sum is multiplied over the hall. Painting small and stretching it keeps the shadow edges soft.
import { T, LOW } from './hall.js';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export class Light {
  constructor(w, h) { this.w = w; this.h = h; this.sum = canvas(w, h); this.one = canvas(w, h); this.s = this.sum.getContext('2d'); this.o = this.one.getContext('2d'); this.spots = new Map(); }
  begin(ambient) { this.s.globalCompositeOperation = 'source-over'; this.s.fillStyle = `rgb(${ambient})`; this.s.fillRect(0, 0, this.w, this.h); this.s.globalCompositeOperation = 'lighter'; }
  /** blocks: solid things of the hall that throw a shadow; ox, oy: where the hall starts on the screen */
  add(x, y, r, rgb, power = 1, blocks = null, ox = 0, oy = 0) {
    if (r <= 0 || power <= 0 || x + r < 0 || y + r < 0 || x - r > this.w || y - r > this.h) return;
    if (!blocks) { this.s.globalAlpha = Math.min(1, power); this.s.drawImage(this.spot(rgb), x - r, y - r, r * 2, r * 2); this.s.globalAlpha = 1; return; }
    const { o, s } = this, x0 = Math.max(0, Math.floor(x - r)), y0 = Math.max(0, Math.floor(y - r)), w = Math.min(this.w, Math.ceil(x + r)) - x0, h = Math.min(this.h, Math.ceil(y + r)) - y0; if (w <= 0 || h <= 0) return;
    o.globalCompositeOperation = 'source-over'; o.clearRect(x0, y0, w, h);
    const q = o.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${power})`); q.addColorStop(.35, `rgba(${rgb},${power * .72})`); q.addColorStop(.7, `rgba(${rgb},${power * .24})`); q.addColorStop(1, `rgba(${rgb},0)`);
    o.fillStyle = q; o.fillRect(x0, y0, w, h);
    if (blocks) { o.globalCompositeOperation = 'destination-out'; o.fillStyle = 'rgba(0,0,0,.8)'; o.beginPath(); for (const b of blocks) this.shadow(b, x, y, r, ox, oy); o.fill(); }
    s.drawImage(this.one, x0, y0, w, h, x0, y0, w, h);
  }
  /** Lights without shadows are many and alike: each colour is painted once and then only stretched */
  spot(rgb) {
    const key = rgb.join(); let c = this.spots.get(key); if (c) return c; c = canvas(64, 64); const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [at, a] of [[0, 1], [.35, .72], [.7, .24], [1, 0]]) q.addColorStop(at, `rgba(${rgb},${a})`); g.fillStyle = q; g.fillRect(0, 0, 64, 64); this.spots.set(key, c); return c;
  }
  /** Adds the shape behind one block, seen from the light. The block itself stays lit. */
  shadow(b, x, y, r, ox, oy) {
    const l = ox + b.x * T + 2, t = oy + b.y * T + 5, e = l + 12, u = t + 9; if (Math.hypot((l + e) / 2 - x, (t + u) / 2 - y) > r + 12 || (x > l - 2 && x < e + 2 && y > t - 2 && y < u + 2)) return;
    const far = (px, py) => { const d = Math.hypot(px - x, py - y) || 1; return [x + (px - x) / d * r * 3, y + (py - y) / d * r * 3]; };
    // Clockwise edges; only the ones that face away from the light throw a shadow
    for (const [ax, ay, bx, by, away] of [[l, t, e, t, y > t], [e, t, e, u, x < e], [e, u, l, u, y < u], [l, u, l, t, x > l]]) if (away) { const p = far(ax, ay), q = far(bx, by); this.quad(ax, ay, bx, by, q, p); }
  }
  quad(ax, ay, bx, by, q, p) {
    // One winding for all, or overlapping shapes would cancel out
    const turn = (bx - ax) * (q[1] - ay) - (by - ay) * (q[0] - ax), pts = [[ax, ay], [bx, by], q, p]; if (turn < 0) pts.reverse();
    this.o.moveTo(...pts[0]); for (let i = 1; i < 4; i++) this.o.lineTo(...pts[i]); this.o.closePath();
  }
  over(g) { g.save(); g.imageSmoothingEnabled = true; g.globalCompositeOperation = 'multiply'; g.drawImage(this.sum, 0, 0); g.restore(); }
}
export const throwsShadow = t => !LOW.has(t.kind) && t.kind !== 'torch' && t.kind !== 'basin';
