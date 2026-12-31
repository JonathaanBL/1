// Three live scenes: the Outlaw potato, the Smoke Stack, the catering crowd.
import * as THREE from 'three';
import { makeRenderer, studioEnvironment, keyLight, canvasTexture, clamp, lerp, smooth, rng } from './kit.js';
import { buildPotato, buildSmokeStack, crowdPotato } from './food.js';

// Same breakpoint as styles.css: phones and upright tablets.
export const phone = matchMedia('(max-width: 760px), (orientation: portrait) and (max-width: 1100px)');
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

class Scene3D {
  constructor(canvas, { fov = 26, small, still }) {
    this.canvas = canvas; this.small = small; this.still = still;
    this.renderer = makeRenderer(canvas, small);
    this.scene = new THREE.Scene();
    this.scene.environment = studioEnvironment(this.renderer);
    this.scene.environmentIntensity = 0.72;
    this.camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 400);
    this.dirty = true; this.on = false; this.slow = 0;
    this.spin = 0; this.spinTo = 0;
    new ResizeObserver(() => this.resize()).observe(canvas);
    new IntersectionObserver(e => { this.on = e[e.length - 1].isIntersecting; this.dirty = true; }, { rootMargin: '10% 0px' }).observe(canvas);
  }
  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.dirty = true;
    this.fit?.();
  }
  // Phones that can't keep up get fewer pixels instead of fewer frames.
  watch(dt) {
    this.slow = dt > 0.034 ? this.slow + 1 : Math.max(0, this.slow - 2);
    const r = this.renderer.getPixelRatio();
    if (this.slow > 24 && r > 1) { this.renderer.setPixelRatio(Math.max(1, r - 0.35)); this.renderer.setSize(this.w, this.h, false); this.slow = 0; }
  }
  drag(el) {
    let x = null;
    el.addEventListener('pointerdown', e => { if (e.target.closest('a,button,label,input')) return; x = e.clientX; el.setPointerCapture(e.pointerId); el.classList.add('grab'); });
    el.addEventListener('pointermove', e => { if (x === null) return; this.spinTo += (e.clientX - x) * 0.011; x = e.clientX; });
    const end = () => { x = null; el.classList.remove('grab'); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }
}

/* ---------- 1. the potato ---------- */

// Where each potato's highest point sits, in model units above its lowest.
export const TALL = { famous: 2.5, golden: 2.95, monster: 3.2 };
const LOW = -0.98;

export class PotatoScene extends Scene3D {
  constructor(canvas, o) {
    super(canvas, o);
    this.scene.add(keyLight(3.6, this.small ? 1024 : 2048));
    this.camera.position.set(0, 3.6, 12); this.camera.lookAt(0, 0, 0); this.camera.updateMatrixWorld();
    this.right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
    this.up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
    this.root = new THREE.Group(); this.scene.add(this.root);
    this.cache = {}; this.p = 0; this.pTo = 0; this.t = 0;
    this.drop = this.still ? 0 : 1;
    this.steam();
    this.use('famous', 'pork');
  }
  steam() {
    const puff = canvasTexture(128, 128, (g, w) => { const f = g.createRadialGradient(64, 64, 4, 64, 64, 62); f.addColorStop(0, 'rgba(255,255,255,.55)'); f.addColorStop(0.5, 'rgba(255,255,255,.2)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, w, w); });
    const r = rng(9);
    this.puffs = Array.from({ length: 7 }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: 0 }));
      s.userData = { off: r(), x: (r() - 0.5) * 1.5, z: (r() - 0.5) * 0.7, sway: r() * 6 };
      this.root.add(s); return s;
    });
  }
  use(size, meat) {
    const key = size + meat, first = !this.now;
    if (this.key === key) return;
    this.key = key; this.size = size;
    if (this.now) this.root.remove(this.now.group);
    this.now = (this.cache[key] ??= buildPotato({ size, meat, small: this.small }));
    // Keep a few in memory, let the rest go.
    const keys = Object.keys(this.cache);
    if (keys.length > 4) { const old = keys.find(k => k !== key); this.cache[old].dispose(); delete this.cache[old]; }
    this.root.add(this.now.group);
    if (!first) this.drop = this.still ? 0 : 1;
    this.fit(); this.dirty = true;
  }
  px(units) { return units * this.h / (2 * Math.tan(this.camera.fov * Math.PI / 360) * this.camera.position.length()); }
  // Three framings, in pixels: centre x, base y and width of the potato.
  fit() {
    if (!this.w) return;
    const { w, h } = this, tall = phone.matches;
    this.ledge = h - (this.panel?.() ?? h * 0.45) - 14; // phone: the floor sits on top of the picker
    this.frames = [
      tall ? { x: 0.5, y: 0.83, s: Math.min(w * 1.02, h * 0.66) } : { x: 0.5, y: 0.955, s: Math.min(w * 0.52, h * 0.88, Math.max(w * 0.4, w * 0.9 - 430)) },
      tall ? { x: 0.32, y: 0.95, s: Math.min(w * 0.6, h * 0.42) } : { x: 0.5, y: 0.96, s: Math.min(w * 0.36, h * 0.45) },
      tall ? { x: 0.42, y: this.ledge / h, s: Math.min(w * 0.8, (this.ledge - 34) * 0.98) } : { x: 0.31, y: 0.88, s: Math.min(w * 0.42, h * 0.74) }
    ];
    this.onfit?.(this.frames[2], this.frames[2].s / 3.44);
  }
  place(p) {
    const a = smooth(0.12, 0.34, p), b = smooth(0.6, 0.76, p), [f0, f1, f2] = this.frames;
    const mix = k => lerp(lerp(f0[k], f1[k], a), f2[k], b), u = this.px(1);
    const s = mix('s') / 3.44 / u;
    this.root.scale.setScalar(s);
    const cx = (mix('x') - 0.5) * this.w / u, cy = (0.5 - mix('y')) * this.h / u - LOW * s;
    this.root.position.set(0, 0, 0).addScaledVector(this.right, cx).addScaledVector(this.up, cy);
    return a - b;
  }
  tick(dt) {
    if (!this.on || !this.w) return;
    this.watch(dt);
    this.t += dt;
    const before = this.p;
    this.p = this.still ? this.pTo : damp(this.p, this.pTo, 9, dt);
    if (this.drop > 0) this.drop = Math.max(0, this.drop - dt / 1.9);
    this.spin = damp(this.spin, this.spinTo, 8, dt);
    const moving = !this.still || this.dirty || Math.abs(this.p - before) > 1e-5 || Math.abs(this.spin - this.spinTo) > 1e-3;
    if (!moving) return;
    this.dirty = false;
    const open = clamp(this.place(this.p));
    this.now.pose(open, (i, n) => (i === 0 ? 0 : clamp(this.drop * (1 + n * 0.16) - (n - i) * -0.02 - (1 - i / n) * 0.75)));
    this.now.group.rotation.y = -0.38 + this.spin + (this.still ? 0 : 0.22 * Math.sin(this.t * 0.35)) + smooth(0.08, 0.8, this.p) * Math.PI * 2;
    this.now.group.rotation.z = this.still ? 0 : 0.012 * Math.sin(this.t * 0.8);
    for (const s of this.puffs) {
      const u = s.userData, k = (this.t * 0.13 + u.off) % 1;
      s.position.set(u.x + 0.22 * Math.sin(this.t * 0.7 + u.sway), 1.2 + k * 2.4, u.z);
      s.scale.setScalar(0.7 + k * 1.7);
      s.material.opacity = this.still ? 0 : 0.2 * Math.sin(k * Math.PI) * (1 - open) * (1 - this.drop) * (1 - smooth(0.6, 0.72, this.p));
    }
    this.renderer.render(this.scene, this.camera);
    this.onframe?.(open);
  }
  // Screen position of a layer's label point.
  spot(name, side = 1) {
    const l = this.now.layers[name];
    if (!l) return null;
    const v = l.anchor.clone(); v.x = Math.abs(v.x) * side; v.y += l.group.position.y;
    // labels hold still while the food turns
    v.multiplyScalar(this.root.scale.x).add(this.root.position).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * this.w, y: (0.5 - v.y * 0.5) * this.h };
  }
}

/* ---------- 2. the Smoke Stack ---------- */

export class StackScene extends Scene3D {
  constructor(canvas, o) {
    super(canvas, o);
    this.scene.add(keyLight(3.4, this.small ? 1024 : 2048));
    this.food = buildSmokeStack({ small: this.small });
    this.scene.add(this.food.group);
    this.p = this.pTo = 0; this.t = 0;
  }
  fit() { this.dist = Math.max(14.2, 7.6 / Math.min(1, this.camera.aspect) + 1.4); }
  tick(dt) {
    if (!this.on || !this.w) return;
    this.watch(dt); this.t += dt;
    this.p = this.still ? this.pTo : damp(this.p, this.pTo, 8, dt);
    this.spin = damp(this.spin, this.spinTo, 8, dt);
    if (this.still && !this.dirty && this.last === this.p + this.spin) return;
    this.last = this.p + this.spin; this.dirty = false;
    const open = 1 - smooth(0.12, 0.8, this.p);
    this.food.pose(open);
    this.food.group.rotation.y = 0.1 + this.spin + (this.still ? 0 : 0.16 * Math.sin(this.t * 0.4)) + open * -1.3;
    const d = lerp(Math.max(8, this.dist * 0.6), this.dist, open);
    this.camera.position.set(0, d * lerp(0.17, 0.13, open), d); this.camera.lookAt(0, 0.1, 0);
    this.renderer.render(this.scene, this.camera);
  }
}

/* ---------- 3. one potato per guest ---------- */

const SPACE = 1.66;

export class CrowdScene extends Scene3D {
  constructor(canvas, o) {
    super(canvas, { ...o, fov: 30 });
    this.max = 1500;
    this.light = keyLight(10, this.small ? 1024 : 2048);
    this.scene.add(this.light);
    // Up close the potatoes need detail; in a crowd they need to be light.
    this.near = crowdPotato(this.small ? 14 : 20); this.mid = crowdPotato(this.small ? 6 : 9); this.far = crowdPotato(this.small ? 3 : 4);
    this.mesh = new THREE.InstancedMesh(this.near, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45, clearcoat: 0.45, clearcoatRoughness: 0.35 }), this.max);
    this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
    // Red gingham tablecloth, woven the way real gingham is: two stripes crossing.
    const cloth = canvasTexture(256, 256, (g, w) => {
      g.fillStyle = '#f1f2ee'; g.fillRect(0, 0, w, w);
      g.fillStyle = 'rgba(179,36,28,.52)'; g.fillRect(0, 0, w / 2, w); g.fillRect(0, 0, w, w / 2);
      g.globalAlpha = 0.07; for (let i = 0; i < w; i += 4) { g.fillStyle = i % 8 ? '#fff' : '#300'; g.fillRect(0, i, w, 2); g.fillRect(i, 0, 2, w); }
    });
    cloth.repeat.set(100, 100); cloth.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.95, envMapIntensity: 0.7 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.82; floor.receiveShadow = true; this.scene.add(floor);
    const r = rng(4), G = Math.PI * (3 - Math.sqrt(5));
    this.spots = Array.from({ length: this.max }, (_, i) => ({ x: Math.cos(i * G) * Math.sqrt(i) * SPACE, z: Math.sin(i * G) * Math.sqrt(i) * SPACE, a: r() * 6.28, s: 0.86 + r() * 0.24 }));
    this.n = 0; this.to = 10; this.o3 = new THREE.Object3D();
  }
  set(n) { this.to = n; this.dirty = true; if (this.still) this.n = n; }
  tick(dt) {
    if (!this.on || !this.w) return;
    const gap = this.to - this.n;
    if (Math.abs(gap) < 0.02 && !this.dirty) return;
    this.n = Math.abs(gap) < 0.02 ? this.to : damp(this.n, this.to, 4.5, dt);
    this.dirty = false;
    const n = this.n, o = this.o3;
    for (let i = 0; i < this.max; i++) {
      const k = clamp((n - i) / Math.max(1.5, n * 0.12)), s = this.spots[i];
      const pop = k < 1 ? k * (1 + 0.6 * Math.sin(k * Math.PI)) : 1;
      o.position.set(s.x, (1 - k) * 2.5, s.z); o.rotation.set(0, s.a, 0); o.scale.setScalar(Math.max(0.0001, s.s * pop));
      o.updateMatrix(); this.mesh.setMatrixAt(i, o.matrix);
    }
    this.mesh.geometry = n < 60 ? this.near : n < 260 ? this.mid : this.far;
    this.mesh.count = Math.min(this.max, Math.ceil(n));
    this.mesh.instanceMatrix.needsUpdate = true;
    const R = Math.sqrt(Math.max(n, 6)) * SPACE, a = Math.min(1.5, this.camera.aspect), d = 6 + R * 3.5 / a;
    this.camera.position.set(0, d * 0.52, d * 0.86); this.camera.lookAt(0, 0, R * 0.05);
    this.camera.far = d * 6; if (!phone.matches) this.camera.setViewOffset(this.w, this.h, 0, this.h * 0.11, this.w, this.h); this.camera.updateProjectionMatrix();
    const c = this.light.shadow.camera, q = R + 3; c.left = c.bottom = -q; c.right = c.top = q; c.far = q * 6; c.updateProjectionMatrix();
    this.light.position.set(-0.45, 0.8, 0.4).multiplyScalar(q * 2.4);
    this.light.shadow.normalBias = 0.02 + R * 0.002;
    this.renderer.render(this.scene, this.camera);
  }
}
