// Shows cut-out photos in 3D: every photo has a depth map, so it turns like an object instead of a flat picture.
import { gl3d } from './gpu.js';
const VERT = `attribute vec2 g;uniform sampler2D d;uniform vec4 box;uniform vec2 res;uniform vec3 rot;uniform float thick,base;uniform vec3 piv;varying vec2 v;varying float s;
void main(){v=g;float z=(texture2DLod(d,g,0.).r-base)*thick*box.z+piv.z;vec2 q=(g-.5)*box.zw+piv.xy;
float cy=cos(rot.x),sy=sin(rot.x),cx=cos(rot.y),sx=sin(rot.y),cz=cos(rot.z),sz=sin(rot.z);
vec3 p=vec3(q.x*cy+z*sy,q.y,z*cy-q.x*sy);p=vec3(p.x,p.y*cx-p.z*sx,p.z*cx+p.y*sx);p.xy=mat2(cz,sz,-sz,cz)*p.xy;
float k=1./(1.-p.z/(res.x*1.9+400.));vec2 o=(box.xy+box.zw*.5-piv.xy+p.xy*k)/res*2.-1.;s=p.z/max(box.z,1.);gl_Position=vec4(o.x,-o.y,0,1);}`;
const FRAG = `precision mediump float;uniform sampler2D c;uniform float a,lit,dim;varying vec2 v;varying float s;
void main(){vec4 t=texture2D(c,v);gl_FragColor=vec4(t.rgb*(1.+s*lit)*dim,t.a)*a;}`;
const FINE = 72, COARSE = 20; // squares across each photo, on a normal device and on a slow one

// On a slow device every scene draws fewer points and fewer pixels. See the pace check in main.js.
const scenes = new Set(); let light = false;
export const lighten = cap => { light = true; for (const s of scenes) { s.cap = cap; s.lighten?.(); s.fit(); } };
// Photos reach the graphics card one per frame, so a batch of them never freezes the page.
let line = Promise.resolve();
const turn = () => (line = line.then(() => new Promise(r => { const t = setTimeout(r, 60); requestAnimationFrame(() => { clearTimeout(t); r(); }); })));

// The photos come from files on the server, or from inside the page when it is a single file.
const list = JSON.parse(document.getElementById('food').textContent), known = {};
const get = async name => { const own = document.getElementById('pic-' + name), i = new Image(); i.decoding = 'async'; i.src = own ? 'data:image/webp;base64,' + own.textContent : `food/${name}.webp`; await i.decode(); return i; };
export const photo = async (name, deep) => { const k = name + !!deep; return { ...await (known[k] ??= Promise.all([get(name), deep ? get(name + '-depth') : null]).then(([img, d]) => ({ name, ...list[name], img, deep: d }))) }; };

export class Relief {
  constructor(el, cap = 2) {
    this.el = el; this.cap = cap; this.pics = {}; this.dirty = true; scenes.add(this);
    const gl = this.gl = gl3d(el, { alpha: true });
    if (!gl || !gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)) throw new Error('no 3D here');
    this.init();
    el.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    el.addEventListener('webglcontextrestored', () => { this.lost = false; this.init(); for (const p of Object.values(this.pics)) this.upload(p); this.dirty = true; });
    new ResizeObserver(() => this.fit()).observe(el); this.fit();
  }
  init() {
    const gl = this.gl, sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o)); return o; }, pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.bindAttribLocation(pr, 0, 'g'); gl.linkProgram(pr); gl.useProgram(pr);
    this.u = Object.fromEntries(['c', 'd', 'box', 'res', 'rot', 'thick', 'base', 'piv', 'dim', 'a', 'lit'].map(k => [k, gl.getUniformLocation(pr, k)]));
    gl.enableVertexAttribArray(0); this.pts = gl.createBuffer(); this.idx = gl.createBuffer(); this.mesh(light ? COARSE : FINE);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1i(this.u.c, 0); gl.uniform1i(this.u.d, 1);
  }
  lighten() { if (!this.lost) this.mesh(COARSE); }
  mesh(N) {
    const gl = this.gl, pts = new Float32Array((N + 1) * (N + 1) * 2), idx = new Uint16Array(N * N * 6); let i = 0, j = 0;
    for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) { pts[i++] = x / N; pts[i++] = y / N; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = y * (N + 1) + x, b = a + N + 1; idx.set([a, b, a + 1, a + 1, b, b + 1], j); j += 6; }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pts); gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); this.count = idx.length;
  }
  fit() {
    this.w = this.el.clientWidth; this.h = this.el.clientHeight; const d = Math.min(devicePixelRatio || 1, this.cap);
    this.el.width = Math.max(2, Math.round(this.w * d)); this.el.height = Math.max(2, Math.round(this.h * d)); this.gl.viewport(0, 0, this.el.width, this.el.height); this.dirty = true;
  }
  tex(img, mip) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
  }
  upload(p) {
    // Square power-of-two copy: older phones only shrink those cleanly.
    const S = Math.min(this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE), Math.max(p.img.naturalWidth, p.img.naturalHeight) > 1100 && this.el.width > 1100 ? 2048 : 1024), c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(p.img, 0, 0, S, S);
    this.gl.activeTexture(this.gl.TEXTURE0); p.c = this.tex(c, true); p.d = this.tex(p.deep, false);
  }
  async load(name) { if (!this.pics[name]) { const p = await photo(name, true); await turn(); this.upload(p); this.pics[name] = p; this.dirty = true; } return this.pics[name]; }
  clear() { this.gl.clearColor(0, 0, 0, 0); this.gl.clear(this.gl.COLOR_BUFFER_BIT); this.gl.uniform2f(this.u.res, this.w, this.h); }
  // x, y, w, h in page pixels. turn: [left-right, up-down, roll] in radians. pivot: [x, y] to turn around. lift: towards you, in pixels.
  draw(p, x, y, w, h, { turn = [0, 0, 0], alpha = 1, pivot, lift = 0, base = 0.5, dim = 1 } = {}) {
    if (!p || alpha < 0.004 || this.lost) return; const gl = this.gl, u = this.u;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.c); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, p.d);
    gl.uniform4f(u.box, x, y, w, h); gl.uniform3f(u.rot, turn[0], turn[1], turn[2] || 0); gl.uniform1f(u.thick, p.thick); gl.uniform1f(u.base, base); gl.uniform1f(u.a, alpha); gl.uniform1f(u.dim, dim);
    gl.uniform3f(u.piv, pivot ? x + w / 2 - pivot[0] : 0, pivot ? y + h / 2 - pivot[1] : 0, lift); gl.uniform1f(u.lit, 0.3 * Math.min(1, Math.hypot(turn[0], turn[1]) * 4)); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0);
  }
}

// The same drawing without depth, for devices that can't do 3D. Also used for the catering table.
export class Flat {
  constructor(el, cap = 2) { this.el = el; this.cap = cap; this.pics = {}; this.dirty = true; scenes.add(this); this.ctx = el.getContext('2d'); new ResizeObserver(() => this.fit()).observe(el); this.fit(); }
  fit() {
    this.w = this.el.clientWidth; this.h = this.el.clientHeight; const d = Math.min(devicePixelRatio || 1, this.cap);
    this.el.width = Math.round(this.w * d); this.el.height = Math.round(this.h * d); this.ctx.setTransform(d, 0, 0, d, 0, 0); this.ctx.imageSmoothingQuality = 'high'; this.dirty = true; this.onfit?.();
  }
  async load(name) { this.pics[name] ??= await photo(name); this.dirty = true; return this.pics[name]; }
  clear() { this.ctx.clearRect(0, 0, this.w, this.h); }
  draw(p, x, y, w, h, { turn = [0, 0, 0], alpha = 1 } = {}) { if (!p || alpha < 0.004) return; const c = this.ctx; c.save(); c.globalAlpha = alpha; c.translate(x + w / 2, y + h / 2); c.rotate(turn[2] || 0); c.drawImage(p.img, -w / 2, -h / 2, w, h); c.restore(); }
}
export const scene = el => { try { return new Relief(el); } catch (e) { console.warn('flat pictures:', e.message); const n = el.cloneNode(); el.replaceWith(n); return new Flat(n); } };
