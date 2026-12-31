// Shared pieces for every 3D scene: noise, seeded random, renderer, light.
import * as THREE from 'three';
import { SimplexNoise } from 'three/examples/jsm/math/SimplexNoise.js';

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const simplex = new SimplexNoise({ random: rng(7) });
export const noise = (x, y, z) => simplex.noise3d(x, y, z);
export const fbm = (x, y, z, o = 4) => {
  let v = 0, a = 0.5;
  for (let i = 0; i < o; i++) { v += a * noise(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; }
  return v;
};

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// Push every vertex along its normal by fn(x, y, z).
export function displace(geo, fn) {
  const p = geo.attributes.position, n = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = fn(x, y, z);
    p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
  }
  geo.computeVertexNormals();
  return geo;
}

// Colour every vertex with fn(x, y, z) -> THREE.Color.
export function paint(geo, fn) {
  const p = geo.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) fn(p.getX(i), p.getY(i), p.getZ(i)).toArray(c, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}

export function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// A photographer's set: big warm softbox upper left, cool strip right, dark floor.
export function studioEnvironment(renderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x6a4a3c);
  const box = (color, power, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  box(0xfff0d8, 9, 5, 4, -5, 6, 4);
  box(0xffffff, 3.2, 2, 6, 7, 2, 2);
  box(0xffb98a, 2.4, 9, 2, 0, 2, -8);
  box(0xffe9d0, 2.2, 8, 8, 0, 9, 0);
  box(0xd98a6a, 0.8, 10, 10, 0, -6, 0);
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(s, 0.035).texture;
  pm.dispose();
  return env;
}

export function makeRenderer(canvas, small) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.75 : 2));
  r.toneMapping = THREE.NeutralToneMapping;
  r.toneMappingExposure = 1.0;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  return r;
}

export function keyLight(size = 3.4, map = 2048) {
  const l = new THREE.DirectionalLight(0xfff0db, 2.7);
  l.position.set(-3.4, 6.2, 4.2);
  l.castShadow = true;
  l.shadow.mapSize.set(map, map);
  Object.assign(l.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.5, far: 18 });
  l.shadow.bias = -0.0006;
  l.shadow.normalBias = 0.022;
  l.shadow.radius = 5;
  return l;
}

const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = new THREE.Vector3(), AX = new THREE.Vector3();

// Many copies of one shape, each able to fly off on its own path.
export class Swarm {
  constructor(geo, mat, items) {
    this.items = items;
    this.mesh = new THREE.InstancedMesh(geo, mat, items.length);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    items.forEach((it, i) => it.color && this.mesh.setColorAt(i, it.color));
    this.last = null;
    this.set(0, 0);
  }
  // open 0..1 lifts and loosens the layer, drop 0..1 holds it above the frame.
  set(open, drop) {
    const key = open.toFixed(4) + '|' + drop.toFixed(4);
    if (key === this.last) return;
    this.last = key;
    this.items.forEach((it, i) => {
      const d = drop <= 0 ? 0 : clamp(drop * 1.6 - it.delay * 0.6), e = d * d;
      P.copy(it.pos);
      P.x += it.fly.x * open + it.fly.x * e * 1.4;
      P.y += it.fly.y * open + e * 5.2;
      P.z += it.fly.z * open + it.fly.z * e * 1.4;
      AX.set(it.fly.z + 0.01, 0.3, -it.fly.x).normalize();
      Q2.setFromAxisAngle(AX, open * it.spin * 0.55 + e * it.spin * 2.4);
      Q.copy(it.quat).premultiply(Q2);
      S.copy(it.scale).multiplyScalar(d >= 0.999 ? 0 : 1);
      this.mesh.setMatrixAt(i, M.compose(P, Q, S));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
