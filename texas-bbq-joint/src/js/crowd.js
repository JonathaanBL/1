// One potato per guest on a real-looking tablecloth. Same camera as render/shots.py, so everything sits flat.
import { Board } from './film.js';
const DIST = 26, HALF = 12, PITCH = 28 * Math.PI / 180, ASPECT = 2600 / 1430, SIZE = 0.3;
const S = Math.sin(PITCH), K = Math.cos(PITCH), F = DIST / HALF;
const project = (x, y, z) => { const dy = y + DIST * K, dz = z - DIST * S, q = dy * K - dz * S; return [0.5 + x / q * F / 2, 0.5 - (dy * S + dz * K) / q * F * ASPECT / 2, q]; };

export class Crowd {
  constructor(el, cloth, film, still) {
    this.board = new Board(el); this.cloth = cloth; this.film = film; this.still = still; this.n = 0; this.age = 0;
    let seed = 7; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647, spots = [];
    for (let j = 0; j < 62; j++) for (let i = -40; i <= 40; i++) {
      const x = (i + (j % 2) / 2) * 1.22 + (r() - 0.5) * 0.24, y = -6.3 + j * 0.86 + (r() - 0.5) * 0.2, [u, v, q] = project(x, y, 0.354);
      if (u > -0.02 && u < 1.02 && v > 0.03 && v < 1.0) spots.push({ u, v, q, k: r() * 8 | 0, d: Math.hypot(x, (y + 1) * 1.12) + r() * 0.4, size: 0.93 + r() * 0.14 });
    }
    this.spots = spots.sort((a, b) => a.d - b.d).slice(0, 1500); this.spots.forEach((s, i) => { s.i = i; });
    this.back = [...this.spots].sort((a, b) => b.q - a.q);
    for (let i = 0; i < 8; i++) film.load(i);
    film.onload = () => { this.board.dirty = true; };
    this.board.onfit = () => this.aim(true);
  }
  set(n) { this.n = Math.min(n, this.spots.length); this.aim(!this.view); }
  // Frame the potatoes on the table, leaving room for the panel.
  aim(now) {
    const { w, h } = this.board; if (!this.n || !w) return;
    let a = 1, b = 0, c = 1, d = 0;
    for (const s of this.spots) { if (s.i >= this.n) break; a = Math.min(a, s.u); b = Math.max(b, s.u); c = Math.min(c, s.v); d = Math.max(d, s.v); }
    const px = 0.07, pad = this.pad?.() ?? 0, free = 1 - pad;
    const need = Math.max(b - a + px, (d - c + 0.13) / ASPECT / free * (w / h)), ww = Math.min(need, 1, ASPECT * w / h), hh = ww * ASPECT * h / w;
    const wide = Math.min(ww, 1 / (ASPECT * h / w));
    this.to = { w: wide, x: Math.min(1 - wide, Math.max(0, (a + b) / 2 - wide / 2)), y: 0 };
    const tall = wide * ASPECT * h / w; this.to.y = Math.min(1 - tall, Math.max(0, (c + d) / 2 + 0.01 - tall * free / 2));
    if (now || this.still) this.view = { ...this.to }; this.board.dirty = true;
  }
  tick(dt) {
    const g = this.board, k = this.still ? 1 : 1 - Math.exp(-dt * 5); if (!this.view) return;
    let move = 0; for (const a of ['w', 'x', 'y']) { const d = this.to[a] - this.view[a]; this.view[a] += d * k; move += Math.abs(d); }
    const was = this.age; this.age += (this.n - this.age) * (this.still ? 1 : 1 - Math.exp(-dt * 4)); if (Math.abs(this.n - this.age) < 0.4) this.age = this.n;
    if (!g.dirty && move < 1e-5 && was === this.age) return; g.dirty = false;
    const W = g.w / this.view.w, X = -this.view.x * W, H = W / ASPECT, Y = -this.view.y * H, c = g.ctx, f = this.film;
    c.drawImage(this.cloth, X, Y, W, H);
    for (const s of this.back) {
      const in_ = Math.min(1, (this.age - s.i) / Math.max(3, this.n * 0.12)); if (in_ <= 0) continue;
      const b = f.ready.get(s.k); if (!b) continue;
      const fr = f.frames[s.k], e = 1 - (1 - in_) ** 3, z = 5.6 * SIZE * s.size / s.q * F / 2 * W / f.w, x = X + s.u * W - f.w * z / 2, y = Y + s.v * H - f.h * z / 2 - (1 - e) * 120;
      if (x > g.w || y > g.h || x + f.w * z < 0) continue;
      c.globalAlpha = Math.min(1, in_ * 3); c.drawImage(b, x + fr.x * z, y + fr.y * z, fr.w * z, fr.h * z);
    }
    c.globalAlpha = 1;
  }
}
