// Plays a rendered sequence of the food. Frames are decoded a few at a time so phones keep up.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export class Film {
  constructor(meta, buffer, keep) {
    Object.assign(this, meta); this.keep = keep; this.ready = new Map(); this.busy = new Set();
    this.blobs = this.frames.map(f => new Blob([new Uint8Array(buffer, f.o, f.l)], { type: 'image/webp' }));
  }
  get last() { return this.frames.length - 1; }
  load(i) {
    if (this.ready.has(i)) return Promise.resolve(this.ready.get(i));
    if (this.busy.has(i)) return Promise.resolve();
    this.busy.add(i);
    return createImageBitmap(this.blobs[i]).then(b => {
      this.busy.delete(i); this.ready.set(i, b);
      if (this.ready.size > this.keep) { const far = [...this.ready.keys()].sort((a, c) => this.gap(c) - this.gap(a))[0]; if (far !== i) { this.ready.get(far).close(); this.ready.delete(far); } }
      this.onload?.(); return b;
    }).catch(() => { this.busy.delete(i); });
  }
  gap(i) { const d = Math.abs(i - (this.now ?? 0)); return this.loop ? Math.min(d, this.frames.length - d) : d; }
  // The closest frame that is ready; asks for the ones around it.
  at(i) {
    const n = this.frames.length, wrap = k => this.loop ? ((k % n) + n) % n : clamp(k, 0, n - 1);
    i = wrap(Math.round(i)); this.now = i;
    const reach = Math.min(this.keep >> 1, n >> 1);
    for (let d = 0; d < reach && this.busy.size < 4; d++) { if (!this.ready.has(wrap(i + d))) this.load(wrap(i + d)); if (!this.ready.has(wrap(i - d))) this.load(wrap(i - d)); }
    if (this.ready.has(i)) return i;
    let best = -1; for (const k of this.ready.keys()) if (best < 0 || this.gap(k) < this.gap(best)) best = k;
    return best;
  }
  // x, y: where the full frame starts. s: size of one frame pixel on the canvas.
  draw(ctx, i, x, y, s) {
    const k = this.at(i); if (k < 0) return false;
    const f = this.frames[k]; ctx.drawImage(this.ready.get(k), x + f.x * s, y + f.y * s, f.w * s, f.h * s); return true;
  }
}

// In the one-file version the films sit inside the page; on a server they are separate files.
export async function openFilm(name, keep) {
  const inline = document.getElementById('film-' + name), meta = JSON.parse(document.getElementById('films').textContent)[name];
  let buffer;
  if (inline) { const s = atob(inline.textContent.trim()), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); buffer = u.buffer; inline.remove(); }
  else { const r = await fetch(`film/${name}.bin`); if (!r.ok) throw new Error(name); buffer = await r.arrayBuffer(); }
  return new Film(meta, buffer, keep);
}

export class Board {
  // A canvas that always matches its size on screen.
  constructor(el, cap = 2) {
    this.el = el; this.ctx = el.getContext('2d'); this.cap = cap;
    new ResizeObserver(() => this.fit()).observe(el); this.fit();
  }
  fit() {
    this.w = this.el.clientWidth; this.h = this.el.clientHeight; const d = Math.min(devicePixelRatio || 1, this.cap);
    this.el.width = Math.round(this.w * d); this.el.height = Math.round(this.h * d); this.ctx.setTransform(d, 0, 0, d, 0, 0); this.ctx.imageSmoothingQuality = 'high'; this.dirty = true; this.onfit?.();
  }
  clear() { this.ctx.clearRect(0, 0, this.w, this.h); }
}
