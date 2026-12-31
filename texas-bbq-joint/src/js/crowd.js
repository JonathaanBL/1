// One potato per guest on a real-looking tablecloth. The numbers are the camera the cloth was made with, so everything sits flat.
import { Flat } from './relief.js';
const DIST = 26, HALF = 12, PITCH = 28 * Math.PI / 180, ASPECT = 2600 / 1430, SIZE = 0.3;
const S = Math.sin(PITCH), K = Math.cos(PITCH), F = DIST / HALF;
const project = (x, y, z) => { const dy = y + DIST * K, dz = z - DIST * S, q = dy * K - dz * S; return [0.5 + x / q * F / 2, 0.5 - (dy * S + dz * K) / q * F * ASPECT / 2, q]; };

// Eight versions of the same photo, each turned, stretched and lit a little differently, with its shadow.
const cook = (img, i) => {
  const W = 420, H = 320, c = document.createElement('canvas'), x = c.getContext('2d'), w = 372 * (0.95 + (i * 5 % 8) / 90), h = w * img.naturalHeight / img.naturalWidth * (0.94 + (i * 3 % 8) / 70); c.width = W; c.height = H;
  x.save(); x.translate(W / 2 + 6, H - 34); x.scale(1, 0.2); const g = x.createRadialGradient(0, 0, 60, 0, 0, 205); g.addColorStop(0, 'rgba(40,8,4,.75)'); g.addColorStop(1, 'rgba(40,8,4,0)'); x.fillStyle = g; x.fillRect(-210, -210, 420, 420); x.restore();
  x.translate(W / 2, H - 22); x.rotate((i * 7 % 8 - 3.5) * 0.014); x.scale(i % 2 ? -1 : 1, 1); x.filter = `brightness(${0.93 + (i * 3 % 8) / 60})`; x.imageSmoothingQuality = 'high'; x.drawImage(img, -w / 2, -h, w, h); return c;
};

export class Crowd {
  constructor(el, cloth, one, still) {
    this.board = new Flat(el); this.cloth = cloth; this.kinds = Array.from({ length: 8 }, (_, i) => cook(one.img, i)); this.still = still; this.n = 0; this.age = 0;
    let seed = 7; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647, spots = [];
    for (let j = 0; j < 62; j++) for (let i = -40; i <= 40; i++) {
      const x = (i + (j % 2) / 2) * 1.22 + (r() - 0.5) * 0.24, y = -6.3 + j * 0.86 + (r() - 0.5) * 0.2, [u, v, q] = project(x, y, 0.354);
      if (u > -0.02 && u < 1.02 && v > 0.03 && v < 1.0) spots.push({ u, v, q, k: r() * 8 | 0, d: Math.hypot(x, (y + 1) * 1.12) + r() * 0.4, size: 0.93 + r() * 0.14 });
    }
    this.spots = spots.sort((a, b) => a.d - b.d).slice(0, 1500); this.spots.forEach((s, i) => { s.i = i; });
    this.back = [...this.spots].sort((a, b) => b.q - a.q);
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
    const W = g.w / this.view.w, X = -this.view.x * W, H = W / ASPECT, Y = -this.view.y * H, c = g.ctx;
    c.drawImage(this.cloth, X, Y, W, H);
    for (const s of this.back) {
      const in_ = Math.min(1, (this.age - s.i) / Math.max(3, this.n * 0.12)); if (in_ <= 0) continue;
      const b = this.kinds[s.k], e = 1 - (1 - in_) ** 3, z = 4.25 * SIZE * s.size / s.q * F / 2 * W, y = Y + s.v * H - (1 - e) * 120, x = X + s.u * W, hh = z * b.height / b.width;
      if (x - z > g.w || y - z > g.h || x + z < 0) continue;
      c.globalAlpha = Math.min(1, in_ * 3); c.drawImage(b, x - z / 2, y - hh * 0.62, z, hh);
    }
    c.globalAlpha = 1;
  }
}
