// The food itself, modelled in code. No photos, no downloads.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng, noise, fbm, clamp, lerp, smooth, displace, paint, canvasTexture, Swarm } from './kit.js';

const C = h => new THREE.Color(h);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const tmp = C(0);

/* ---------- textures ---------- */

function skinBump() {
  const r = rng(11);
  return canvasTexture(1024, 512, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) {
      const v = r() < 0.5 ? 60 + r() * 50 : 150 + r() * 70;
      g.strokeStyle = `rgba(${v},${v},${v},${0.12 + r() * 0.3})`;
      g.lineWidth = 0.6 + r() * 1.8;
      const x = r() * w, y = r() * h, l = 4 + r() * 22;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l * 0.5, y + (r() - 0.5) * 9, x + l, y + (r() - 0.5) * 11); g.stroke();
    }
    for (let i = 0; i < 90; i++) {
      const x = r() * w, y = r() * h, a = 4 + r() * 9;
      const f = g.createRadialGradient(x, y, 0, x, y, a);
      f.addColorStop(0, 'rgba(20,20,20,.8)'); f.addColorStop(1, 'rgba(20,20,20,0)');
      g.fillStyle = f; g.beginPath(); g.ellipse(x, y, a, a * 0.5, 0, 0, 7); g.fill();
    }
  }, false);
}

function fibreBump(seed = 3) {
  const r = rng(seed);
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#888'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const v = r() * 255 | 0;
      g.strokeStyle = `rgba(${v},${v},${v},.35)`; g.lineWidth = 0.6 + r() * 2;
      const y = r() * h; g.beginPath(); g.moveTo(-4, y); g.bezierCurveTo(w * 0.3, y + r() * 12 - 6, w * 0.6, y + r() * 12 - 6, w + 4, y); g.stroke();
    }
  }, false);
}

// Cut face of a brisket slice: bark, smoke ring, grain, a seam of fat.
function brisketFace() {
  const r = rng(21);
  return canvasTexture(512, 256, (g, w, h) => {
    const f = g.createLinearGradient(0, 0, 0, h);
    f.addColorStop(0, '#1c0c08'); f.addColorStop(0.06, '#2c110b'); f.addColorStop(0.1, '#b8473a'); f.addColorStop(0.2, '#c4604c');
    f.addColorStop(0.32, '#a56a50'); f.addColorStop(0.74, '#9a6248'); f.addColorStop(0.85, '#e6c79f'); f.addColorStop(0.94, '#cf9f70'); f.addColorStop(1, '#3a1a10');
    g.fillStyle = f; g.fillRect(0, 0, w, h);
    // muscle grain: short soft dabs across the slice, not long lines
    for (let i = 0; i < 2600; i++) {
      const x = r() * w, y = 26 + r() * (h * 0.66), a = 1.5 + r() * 4;
      g.fillStyle = r() < 0.55 ? `rgba(84,34,22,${r() * 0.28})` : `rgba(244,200,166,${r() * 0.3})`;
      g.beginPath(); g.ellipse(x, y, a, a * (0.35 + r() * 0.4), 0.5 + r() * 0.5, 0, 7); g.fill();
    }
    for (let i = 0; i < 9; i++) { g.strokeStyle = 'rgba(240,210,172,.5)'; g.lineWidth = 1 + r() * 2.5; const x = r() * w, y = 60 + r() * 100; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 20, y + 14, x + 34, y - 12, x + 60 + r() * 30, y + 8); g.stroke(); }
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(10,4,2,${r() * 0.8})`; g.fillRect(r() * w, r() * 18, 1 + r() * 5, 1 + r() * 5); }
  });
}

let tex;
const textures = () => (tex ??= { skin: skinBump(), fibre: fibreBump(), brisket: brisketFace() });

/* ---------- materials ---------- */

const phys = o => new THREE.MeshPhysicalMaterial(o);
let mats;
function materials() {
  const t = textures();
  return (mats ??= {
    skin: phys({ vertexColors: true, roughness: 0.66, bumpMap: t.skin, bumpScale: 3.2, clearcoat: 0.25, clearcoatRoughness: 0.5, side: THREE.DoubleSide }),
    flesh: phys({ vertexColors: true, roughness: 0.92, sheen: 0.5, sheenColor: C('#fff1c8') }),
    melt: phys({ color: '#f5a70c', roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.22, sheen: 0.4, sheenColor: C('#ffd66b') }),
    shred: phys({ color: '#fff', roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35 }),
    mac: phys({ color: '#fff', roughness: 0.3, clearcoat: 0.75, clearcoatRoughness: 0.2, side: THREE.DoubleSide }),
    cream: phys({ color: '#fbf8ef', roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.25, sheen: 0.3 }),
    butter: phys({ color: '#ffd955', roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.18 }),
    bacon: phys({ color: '#fff', roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.3 }),
    meat: phys({ color: '#fff', roughness: 0.46, clearcoat: 0.55, clearcoatRoughness: 0.32, bumpMap: t.fibre, bumpScale: 2.2 }),
    chunk: phys({ color: '#fff', roughness: 0.78, bumpMap: t.fibre, bumpScale: 4 }),
    leaf: phys({ color: '#fff', roughness: 0.6, side: THREE.DoubleSide }),
    bark: phys({ color: '#26100a', roughness: 0.62, clearcoat: 0.5, clearcoatRoughness: 0.4, bumpMap: t.fibre, bumpScale: 5 }),
    slice: phys({ map: t.brisket, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.28 }),
    bun: phys({ vertexColors: true, roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.4, sheen: 0.5, sheenColor: C('#ffe2b0') }),
    slaw: phys({ color: '#fff', roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 })
  });
}

/* ---------- small shapes, reused hundreds of times ---------- */

function tube(points, radius, seg = 8, sides = 5, taper = 0) {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), seg, radius, sides, false);
  if (taper) {
    const p = g.attributes.position, curve = g.parameters.path, a = V(0, 0, 0);
    for (let i = 0; i <= seg; i++) {
      curve.getPointAt(i / seg, a);
      const k = 1 - taper * Math.pow(Math.abs(i / seg * 2 - 1), 2.4);
      for (let j = 0; j <= sides; j++) {
        const n = i * (sides + 1) + j;
        p.setXYZ(n, a.x + (p.getX(n) - a.x) * k, a.y + (p.getY(n) - a.y) * k, a.z + (p.getZ(n) - a.z) * k);
      }
    }
    g.computeVertexNormals();
  }
  return g;
}

// A pulled shred: a few thin fibres that run together, curl and fray at the ends.
function strandGeo(seed, fibres = 3) {
  const r = rng(seed), parts = [], bend = (r() - 0.3) * 0.2, side = (r() - 0.5) * 0.22;
  for (let k = 0; k < fibres; k++) {
    const oy = (k - 1) * 0.02 + (r() - 0.5) * 0.012, oz = (r() - 0.5) * 0.04, f = () => (r() - 0.5) * 0.07;
    parts.push(tube([V(-0.3 + r() * 0.1, oy + f(), oz + f() + side * 0.5), V(-0.15, oy + bend * 0.7, oz), V(0, oy + bend, oz - side * 0.4), V(0.15, oy + bend * 0.6, oz - side * 0.1), V(0.3 - r() * 0.1, oy - 0.04 + f(), oz + f() + side * 0.6)], 0.019 + r() * 0.01, 9, 5, 0.45));
  }
  return mergeGeometries(parts);
}
// Icosahedra come with split corners; weld them so they shade smoothly.
const ball = (rad, detail) => { const g = new THREE.IcosahedronGeometry(rad, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); const w = mergeVertices(g); w.computeVertexNormals(); return w; };
const chunkGeo = seed => displace(ball(0.17, 4).scale(1.35, 0.72, 0.9), (x, y, z) => 0.085 * fbm(x * 6 + seed, y * 26, z * 9) + 0.03 * noise(x * 16, y * 52, z * 30 + seed));
const shredGeo = () => { const g = new THREE.BoxGeometry(0.4, 0.036, 0.042, 8, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) + 0.9 * x * x * -1); p.setZ(i, p.getZ(i) + 0.05 * Math.sin(x * 9)); } g.computeVertexNormals(); return g; };
const baconGeo = seed => { const g = new RoundedBoxGeometry(0.17, 0.035, 0.12, 3, 0.012), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, p.getY(i) + 0.035 * noise(x * 11 + seed, 0, z * 11)); p.setX(i, x + 0.03 * noise(z * 14, seed, 0)); } g.computeVertexNormals(); return g; };
const macGeo = () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 11 }, (_, i) => { const a = i / 10 * Math.PI * 0.95; return V(Math.cos(a) * 0.13, Math.sin(a) * 0.13 - 0.07, 0); })), 12, 0.056, 9, false);
const leafGeo = () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.035, 0.01, 0.045, 0.045, 0.02, 0.06); s.bezierCurveTo(0.03, 0.09, 0, 0.1, 0, 0.1); s.bezierCurveTo(0, 0.1, -0.03, 0.09, -0.02, 0.06); s.bezierCurveTo(-0.045, 0.045, -0.035, 0.01, 0, 0); return new THREE.ShapeGeometry(s, 3); };

/* ---------- the potato ---------- */

const A = 1.72, B = 0.92, D = 1.04; // half length, half height, half depth
const lump = (x, y, z) => 0.1 * fbm(x * 0.7, y * 0.9 + 4, z * 0.9, 3) + 0.022 * fbm(x * 3, y * 3, z * 3, 3);
const lip = phi => 1.08 + 0.09 * Math.sin(phi * 2 + 0.6) + 0.07 * noise(Math.cos(phi) * 2.2, Math.sin(phi) * 2.2, 3);

function skinMesh() {
  const g = new THREE.SphereGeometry(1, 180, 96), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const phi = uv.getX(i) * Math.PI * 2, v = 1 - uv.getY(i), t0 = lip(phi), th = t0 + v * (Math.PI - t0);
    let x = -Math.cos(phi) * Math.sin(th) * A, y = Math.cos(th) * B, z = Math.sin(phi) * Math.sin(th) * D;
    const n = V(x / (A * A), y / (B * B), z / (D * D)).normalize(), curl = Math.exp(-v * 22);
    const d = lump(x, y, z) + 0.09 * curl;
    p.setXYZ(i, x + n.x * d, y + n.y * d - 0.05 * curl, z + n.z * d);
  }
  uv.array.forEach((_, i) => { if (i % 2 === 0) uv.array[i] *= 3; else uv.array[i] *= 2; });
  g.computeVertexNormals();
  const dark = C('#4a2612'), mid = C('#8a5429'), pale = C('#b47a42');
  paint(g, (x, y, z) => {
    const n = 0.5 + fbm(x * 2.2, y * 2.2, z * 2.2) * 0.9, s = noise(x * 12, y * 12, z * 12);
    return tmp.copy(dark).lerp(mid, clamp(n + 0.12)).lerp(pale, clamp(n - 0.45) * 1.1).multiplyScalar(s > 0.62 ? 0.6 : 1).clone();
  });
  const m = new THREE.Mesh(g, materials().skin);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// Height of the fluffy inside at a point; everything sits on it.
const inside = (x, z) => {
  const q = 1 - (x * x) / (A * A) - (z * z) / (D * D);
  return q <= 0 ? -0.2 : 0.3 + 0.38 * Math.sqrt(q) + 0.05 * fbm(x * 3, 1, z * 3) ;
};

function fleshMesh() {
  const g = new THREE.SphereGeometry(1, 120, 80);
  g.scale(A * 0.93, 0.66, D * 0.9);
  g.translate(0, 0.08, 0);
  displace(g, (x, y, z) => (y > 0.12 ? 0.07 * fbm(x * 4, y * 4, z * 4, 5) + 0.03 * Math.abs(noise(x * 9, y * 9, z * 9)) : -0.12 * smooth(0.12, -0.1, y)));
  const a = C('#f1d790'), b = C('#fff3cf');
  paint(g, (x, y, z) => tmp.copy(a).lerp(b, clamp(0.5 + fbm(x * 5, y * 5, z * 5) * 1.3)).clone());
  const m = new THREE.Mesh(g, materials().flesh);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// Where each tongue of cheese runs: angle, half width, length.
const DRIPS = (() => { const r = rng(77), o = []; for (let a = 0; a < Math.PI * 2 - 0.2; a += 0.26 + r() * 0.2) o.push([a, 0.075 + r() * 0.085, 0.08 + Math.pow(r(), 1.6) * 0.5]); return o; })();

// Melted sheet with drips running over the skin.
function meltMesh(k = 1) {
  const g = new THREE.SphereGeometry(1, 320, 56), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const phi = uv.getX(i) * Math.PI * 2, v = 1 - uv.getY(i);
    const nx = Math.cos(phi), nz = Math.sin(phi);
    let drip = 0.05 * noise(nx * 3, nz * 3, 2);
    for (const [at, wide, long] of DRIPS) { const q = Math.abs(((phi - at + Math.PI * 3) % (Math.PI * 2)) - Math.PI) / wide; if (q < 1.6) drip = Math.max(drip, long * Math.exp(-(q ** 4))); }
    const end = 1.2 + drip * k, th = Math.min(v / 0.93, 1) * end, edge = smooth(0.8, 0.93, v), under = smooth(0.93, 1, v);
    let x = -nx * Math.sin(th) * A, y = Math.cos(th) * B, z = nz * Math.sin(th) * D;
    const n = V(x / (A * A), y / (B * B), z / (D * D)).normalize();
    const top = th < 1.1 ? lerp(-0.2, 0, smooth(0.5, 1.1, th)) : 0;
    const d = lump(x, y, z) + 0.085 + 0.035 * fbm(x * 3, y * 3, z * 3) + 0.05 * edge * (1 - under) - 0.13 * under + top;
    p.setXYZ(i, x + n.x * d, y + n.y * d, z + n.z * d);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, materials().melt);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// Drop n things on a mound; returns the instances for a Swarm.
function scatter(seed, n, o) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, q = Math.pow(r(), o.pow ?? 0.55), x = Math.cos(a) * q * o.rx + (o.x ?? 0), z = Math.sin(a) * q * o.rz + (o.z ?? 0);
    const y = o.y(x, z, q, r), e = 0.06;
    const nrm = V(o.y(x - e, z, q, () => 0.5) - o.y(x + e, z, q, () => 0.5), 2 * e, o.y(x, z - e, q, () => 0.5) - o.y(x, z + e, q, () => 0.5)).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(UP, nrm);
    quat.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * (o.tilt ?? 0.7), r() * 6.28, (r() - 0.5) * (o.tilt ?? 0.7))));
    const s = lerp(o.s0 ?? 0.8, o.s1 ?? 1.2, r());
    out.push({
      pos: V(x, y, z), quat, scale: V(s * lerp(0.8, 1.25, r()), s, s),
      fly: V(x * 0.34 + (r() - 0.5) * 0.3, (r() - 0.35) * (o.loose ?? 0.5), z * 0.34 + (r() - 0.5) * 0.3),
      spin: (r() - 0.5) * 3, delay: r(), color: o.color(r, q)
    });
  }
  return out;
}
const pick = (...h) => { const c = h.map(C); return r => c[Math.floor(r() * c.length)].clone().multiplyScalar(0.86 + r() * 0.28); };

function split(items, geos, mat) {
  return geos.map((g, k) => new Swarm(g, mat, items.filter((_, i) => i % geos.length === k)));
}

const MEAT_COLORS = {
  pork: pick('#a4562f', '#b87245', '#8a4022', '#c98d5c', '#5f2814', '#ad6238', '#96482a'),
  chicken: pick('#e0b27c', '#eac79a', '#cf9558', '#b9743a', '#f0d6b0')
};

function meatPile(kind, big, small) {
  const m = materials(), list = [], base = big ? 0.86 : 0.8, hgt = big ? 1.08 : 0.62, rx = big ? 1.34 : 1.12, rz = big ? 0.88 : 0.74;
  const top = (x, z) => base + hgt * Math.pow(clamp(1 - (x * x) / (rx * rx) - (z * z) / (rz * rz)), 0.72);
  const swarms = [], meshes = [];
  // A solid heart so the pile never looks hollow.
  const core = new THREE.Mesh(displace(new THREE.SphereGeometry(1, 72, 48).scale(rx * 0.84, hgt * 0.86, rz * 0.84), (x, y, z) => 0.1 * fbm(x * 4, y * 7, z * 4)), phys({ color: kind === 'chicken' ? '#c08a52' : '#7c3a22', roughness: 0.6, bumpMap: textures().fibre, bumpScale: 4 }));
  core.position.y = base - 0.06; core.castShadow = core.receiveShadow = true; meshes.push(core);
  const col = MEAT_COLORS[kind] ?? MEAT_COLORS.pork, q = small ? 0.62 : 1;
  const n = Math.round((big ? 980 : 640) * q * (kind === 'brisket' ? 0.45 : 1));
  swarms.push(...split(scatter(31, Math.round(n * 1.15), { rx: rx * 1.04, rz: rz * 1.04, pow: 0.5, y: (x, z, _, r) => top(x, z) + r() * 0.09 - 0.03, tilt: 0.85, s0: 0.75, s1: 1.3, color: col, loose: 0.75 }), [1, 2, 5, 9].map(k => strandGeo(k, small ? 2 : 3)), m.meat));
  swarms.push(...split(scatter(47, big ? 30 : 18, { rx: rx * 0.92, rz: rz * 0.92, y: (x, z) => top(x, z) + 0.02, tilt: 0.9, s0: 0.7, s1: 1.3, color: kind === 'chicken' ? pick('#c98a4a', '#e7be88', '#8a4a22') : pick('#6b3019', '#7f3c21', '#93492a', '#532312'), loose: 0.8 }), [chunkGeo(1), chunkGeo(4)], m.chunk));
  if (kind === 'brisket') {
    const cnt = big ? 7 : 5;
    for (let i = 0; i < cnt; i++) {
      const s = brisketSlice(1.05, 0.5, 0.1, i), t = i - (cnt - 1) / 2, x = t * (big ? 0.34 : 0.36);
      s.position.set(x, top(x * 0.8, 0) + 0.16, 0.12 + 0.03 * Math.sin(i * 4));
      s.rotation.set(-0.42 + 0.06 * Math.sin(i * 7), 0.62, -0.2 + 0.09 * Math.sin(i * 3));
      s.userData.fly = V(t * 0.24, 0.12 * (i % 2 ? 1 : -1), 0);
      s.userData.home = s.position.clone();
      meshes.push(s);
    }
  }
  return { swarms, meshes, top };
}

export function brisketSlice(w, h, d, seed = 0) {
  const m = materials(), s = new THREE.Shape(), r = rng(seed + 90), N = 26;
  for (let i = 0; i <= N; i++) {
    const a = i / N * Math.PI * 2, c = Math.cos(a), si = Math.sin(a), k = 1 + 0.035 * Math.sin(a * 3 + seed) + 0.02 * r() * (i % N ? 1 : 0);
    const x = Math.sign(c) * Math.pow(Math.abs(c), 0.62) * w / 2 * k, y = Math.sign(si) * Math.pow(Math.abs(si), 0.7) * h / 2 * k;
    i ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.022, bevelSegments: 3, curveSegments: 20 });
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h * 0.96 + 0.5);
    p.setZ(i, p.getZ(i) - d / 2 + 0.05 * Math.sin(p.getX(i) * 3 + seed));
  }
  g.computeVertexNormals();
  const o = new THREE.Mesh(g, [m.slice, m.bark]);
  o.castShadow = o.receiveShadow = true;
  return o;
}

/*
  A full potato. Layers from the skin up; each knows how far it lifts when the
  potato comes apart, so the page can label it.
*/
export function buildPotato({ size = 'famous', meat = 'pork', small = false } = {}) {
  const m = materials(), group = new THREE.Group(), layers = {}, big = size === 'monster', gold = size === 'golden', q = small ? 0.6 : 1;
  const layer = (name, lift, parts, anchor) => {
    const g = new THREE.Group();
    (parts.meshes ?? []).forEach(o => g.add(o));
    (parts.swarms ?? []).forEach(s => g.add(s.mesh));
    group.add(g);
    layers[name] = { group: g, lift, swarms: parts.swarms ?? [], meshes: (parts.meshes ?? []).filter(o => o.userData.fly), anchor };
  };
  const over = (x, z, _, r) => {
    const q = Math.sqrt((x * x) / (A * A) + (z * z) / (D * D));
    return (q < 0.86 ? inside(x, z) + 0.13 : Math.sqrt(Math.max(0.001, 1 - Math.min(q * 0.93, 0.995) ** 2)) * B + 0.12) + r() * 0.07;
  };

  layer('potato', 0, { meshes: [skinMesh(), fleshMesh()] }, V(1.3, -0.25, 0.6));

  const pat = new THREE.Mesh(displace(new RoundedBoxGeometry(0.62, 0.2, 0.46, 8, 0.07), (x, y, z) => 0.02 * noise(x * 4, y * 4, z * 4)), m.butter);
  pat.position.set(-0.42, 0.74, 0.24); pat.rotation.set(0.14, 0.5, -0.1); pat.castShadow = pat.receiveShadow = true;
  const pat2 = pat.clone(); pat2.position.set(0.42, 0.75, 0.1); pat2.rotation.set(-0.1, -0.3, 0.12);
  layer('butter', 0.55, { meshes: [pat, pat2] }, V(0.7, 0.76, 0.3));

  const shreds = scatter(5, Math.round((big ? 900 : 640) * q), { rx: A * 0.99, rz: D * 1.02, pow: 0.42, y: over, tilt: 0.8, s0: 0.7, s1: 1.2, loose: 0.42, color: r => (r() < 0.62 ? pick('#f7a516', '#ffb92e', '#f19a0c') : pick('#fff0c4', '#ffe9ae'))(r) });
  layer('cheese', 1.62, { meshes: [meltMesh(big ? 1.35 : 1)], swarms: split(shreds, [shredGeo()], m.shred) }, V(1.5, 0.5, 0.45));

  let lift = 1.62;
  if (gold) {
    const mound = (x, z, _, r) => 0.76 + 0.5 * Math.pow(clamp(1 - (x * x) / 2.1 - (z * z) / 0.86), 0.6) + r() * 0.12;
    const mac = scatter(13, Math.round(330 * (small ? 0.75 : 1)), { rx: 1.42, rz: 0.94, pow: 0.5, y: mound, tilt: 3, s0: 0.85, s1: 1.15, loose: 0.6, color: pick('#ffc033', '#ffcf52', '#fbb021', '#ffd978') });
    const heart = new THREE.Mesh(displace(new THREE.SphereGeometry(1, 60, 40).scale(1.24, 0.46, 0.78), (x, y, z) => 0.06 * fbm(x * 3, y * 3, z * 3)), m.melt);
    heart.position.y = 0.72; heart.castShadow = heart.receiveShadow = true;
    layer('mac', (lift += 0.6), { meshes: [heart], swarms: split(mac, [macGeo()], m.mac) }, V(1.35, 0.95, 0.3));
  }
  const up = gold ? 0.36 : 0;

  const dollop = (rx, h, seed) => {
    const g = new THREE.SphereGeometry(1, 72, 50).scale(rx, h, rx * 0.86), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rr = Math.hypot(x, z) / rx, a = Math.atan2(z, x);
      const edge = 1 + 0.13 * Math.sin(a * 3 + seed) + 0.07 * Math.sin(a * 5 + seed * 2);
      p.setXYZ(i, x * edge, y + (y > 0 ? 0.03 * Math.sin(a + rr * 9 + seed) * smooth(0, 0.4, rr) * smooth(1, 0.7, rr) + 0.09 * Math.exp(-rr * rr * 26) : 0), z * edge);
    }
    g.computeVertexNormals();
    const o = new THREE.Mesh(g, m.cream); o.castShadow = o.receiveShadow = true; return o;
  };
  const d1 = dollop(0.44, 0.15, 1), d2 = dollop(0.3, 0.12, 4);
  d1.position.set(0.98, 0.86 + up * 0.55, 0.66); d1.rotation.set(0.62, 0, -0.5);
  d2.position.set(-1.28, 0.74 + up * 0.35, 0.36); d2.rotation.set(0.35, 0, 0.62);
  layer('cream', (lift += 0.55), { meshes: [d1, d2] }, V(1.15, 0.86, 0.6));

  const bits = scatter(17, Math.round((big ? 210 : 130) * (small ? 0.75 : 1)), { rx: 1.52, rz: 0.98, pow: 0.36, y: (x, z, k, r) => over(x, z, k, r) + 0.06 + up * clamp(1.4 - Math.hypot(x / 1.3, z / 0.85)), tilt: 1.3, s0: 0.6, s1: 1.15, loose: 0.6, color: pick('#8e2416', '#b23a22', '#6a170d', '#d9694a', '#c44a2c', '#e79a78') });
  layer('bacon', (lift += 0.52), { swarms: split(bits, [baconGeo(1), baconGeo(6)], m.bacon) }, V(1.35, 0.8, 0.5));

  const pile = meatPile(meat, big, small);
  layer('meat', (lift += 0.6), pile, V(0.95, 1.1, 0.4));
  layers.meat.group.position.y = layers.meat.base = up;

  const green = scatter(23, Math.round((big ? 190 : 140) * (small ? 0.8 : 1)), { rx: big ? 1.3 : 1.12, rz: big ? 0.84 : 0.74, pow: 0.55, y: (x, z, k, r) => pile.top(x, z) + 0.1 + r() * 0.05 + (meat === 'brisket' ? 0.22 * clamp(1 - Math.abs(z) * 2.4) : 0), tilt: 2.4, s0: 0.8, s1: 1.5, loose: 0.9, color: pick('#3f8a2c', '#2f6f22', '#5aa53a') });
  layer('parsley', (lift += 0.34), { swarms: split(green, [leafGeo()], m.leaf) }, V(0.2, 1.6, 0.3));
  layers.parsley.group.position.y = layers.parsley.base = up;

  const order = Object.values(layers);
  return {
    group, layers, scale: big ? 1.12 : 1,
    // open: 0 plated, 1 fully apart. drop(name) -> 0 landed, 1 still in the air.
    pose(open, drop = () => 0) {
      order.forEach((l, i) => {
        const d = drop(i, order.length), e = d * d;
        l.group.position.y = (l.base ?? 0) + l.lift * open;
        l.swarms.forEach(s => s.set(open, d));
        l.group.children.forEach(o => {
          if (o.isInstancedMesh || i === 0) return;
          const h = (o.userData.home ??= o.position.clone()), f = o.userData.fly;
          o.position.set(h.x + (f ? f.x * open : 0), h.y + (f ? f.y * open : 0) + e * 5.4, h.z);
          o.visible = d < 0.999;
        });
      });
    },
    dispose() { group.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry) o.geometry.dispose(); }); }
  };
}

/* ---------- the Smoke Stack ---------- */

function bunMesh(top) {
  const pts = top
    ? [[0, 0.72], [0.4, 0.69], [0.8, 0.56], [1.1, 0.33], [1.2, 0.12], [1.14, 0.0], [1.02, -0.03], [0, -0.03]]
    : [[0, 0.17], [1.04, 0.17], [1.16, 0.1], [1.17, -0.04], [1.02, -0.17], [0, -0.18]];
  const curve = new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], 0)), false, 'catmullrom', 0.35);
  const g = new THREE.LatheGeometry(curve.getPoints(46).map(p => new THREE.Vector2(Math.max(0, p.x), p.y)).reverse(), 96);
  g.computeVertexNormals();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), rr = Math.hypot(x, z);
    // five folds of a kaiser roll
    const f = top ? 0.13 * (Math.pow(Math.abs(Math.sin((a + rr * 1.1) * 2.5)), 0.5) - 0.6) * smooth(0.02, 0.3, rr) * smooth(1.22, 0.9, rr) : 0;
    p.setY(i, y + (y > 0.05 ? f : 0) + 0.012 * noise(x * 4, y * 4, z * 4));
  }
  g.computeVertexNormals();
  const crust = C(top ? '#b9691f' : '#c4833c'), gold = C('#e3a95a'), crumb = C('#fbe9c2'), flour = C('#f8e4bb');
  paint(g, (x, y, z) => {
    const rr = Math.hypot(x, z), cut = top ? y < 0.02 && rr < 1.06 : y > 0.14 && rr < 1.06;
    if (cut) return tmp.copy(crumb).multiplyScalar(0.92 + 0.12 * noise(x * 14, y * 9, z * 14)).clone();
    const n = 0.5 + fbm(x * 2, y * 3, z * 2) * 0.9;
    return tmp.copy(gold).lerp(crust, clamp(top ? smooth(0.05, 0.6, y) * 0.75 + n * 0.35 : n)).lerp(flour, clamp(noise(x * 7, y * 7, z * 7) - 0.35) * 0.6).clone();
  });
  const m = new THREE.Mesh(g, materials().bun);
  m.castShadow = m.receiveShadow = true;
  return m;
}

function cheeseSlice(seed) {
  const g = new THREE.BoxGeometry(1.9, 0.05, 1.9, 48, 1, 48), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), rr = Math.hypot(x, z), over = Math.max(0, rr - 1.0);
    p.setY(i, p.getY(i) - over * over * 1.5 - over * 0.45 + 0.02 * noise(x * 2 + seed, 0, z * 2));
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, materials().melt);
  m.rotation.y = seed; m.castShadow = m.receiveShadow = true;
  return m;
}

export function buildSmokeStack({ small = false } = {}) {
  const m = materials(), group = new THREE.Group(), layers = [], q = small ? 0.65 : 1;
  const add = (name, y, lift, objs, swarms = []) => {
    const g = new THREE.Group(); objs.forEach(o => g.add(o)); swarms.forEach(s => g.add(s.mesh));
    g.position.y = y; group.add(g); layers.push({ name, group: g, y, lift, swarms });
  };
  add('bottom', -0.92, -1.35, [bunMesh(false)]);
  add('cheddar', -0.72, -0.98, [cheeseSlice(0.5)]);
  const slices = [];
  for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) {
    const s = brisketSlice(2.1 - 0.16 * Math.abs(i - 1.5), 0.62, 0.13, i + k * 5);
    s.rotation.set(-Math.PI / 2 + 0.16, 0, 0.05 * Math.sin(i * 5 + k)); s.position.set(0.05 * Math.sin(i * 9 + k), k * 0.17 + 0.02 * i, -0.72 + i * 0.47);
    if (k) s.rotation.z += 0.3;
    slices.push(s);
  }
  // Front row stands up so the smoke ring faces you.
  for (let i = 0; i < 3; i++) { const s = brisketSlice(0.86, 0.34, 0.14, 20 + i); s.position.set(-0.72 + i * 0.72, 0.09, 0.9 - 0.12 * Math.abs(i - 1) * 2); s.rotation.set(0.05, (i - 1) * 0.42, 0.04 * (i - 1)); slices.push(s); }
  add('brisket', -0.56, -0.48, slices);
  const disc = (h, rr) => (x, z, _, r) => h * Math.sqrt(clamp(1 - (x * x + z * z) / (rr * rr))) + r() * 0.13;
  const slaw = scatter(61, Math.round(620 * q), { rx: 1.14, rz: 1.14, pow: 0.48, y: disc(0.16, 1.3), tilt: 1, s0: 0.75, s1: 1.25, loose: 0.3, color: r => (r() < 0.8 ? pick('#f4f6df', '#e8efc4', '#fbfbef') : r() < 0.6 ? pick('#f08a2c', '#f29a45') : pick('#7a3a78', '#8f4b8a'))(r) });
  const bed = new THREE.Mesh(displace(new THREE.CylinderGeometry(1.0, 1.0, 0.14, 64, 3), (x, y, z) => 0.03 * noise(x * 4, y * 4, z * 4)), m.cream); bed.castShadow = bed.receiveShadow = true;
  add('slaw', -0.16, 0.08, [bed], split(slaw, [shredGeo()], m.slaw));
  const pork = scatter(67, Math.round(620 * q), { rx: 1.12, rz: 1.12, pow: 0.5, y: disc(0.3, 1.32), tilt: 1.1, s0: 0.8, s1: 1.35, loose: 0.36, color: MEAT_COLORS.pork });
  const lumps = scatter(71, 22, { rx: 1.02, rz: 1.02, pow: 0.4, y: disc(0.28, 1.3), tilt: 1, s0: 0.8, s1: 1.2, loose: 0.4, color: pick('#6b3019', '#7f3c21', '#532312') });
  const heart = new THREE.Mesh(displace(new THREE.SphereGeometry(1, 60, 36).scale(1.0, 0.27, 1.0), (x, y, z) => 0.07 * fbm(x * 4, y * 6, z * 4)), phys({ color: '#6b2e1a', roughness: 0.6, bumpMap: textures().fibre, bumpScale: 4 })); heart.castShadow = heart.receiveShadow = true;
  add('pork', 0.16, 0.66, [heart], [...split(pork, [1, 2, 5, 9].map(k => strandGeo(k, small ? 2 : 3)), m.meat), ...split(lumps, [chunkGeo(2)], m.chunk)]);
  add('cheddar2', 0.52, 1.14, [cheeseSlice(0.95)]);
  add('top', 0.6, 1.62, [bunMesh(true)]);
  return { group, layers, pose(open) { layers.forEach(l => { l.group.position.y = l.y + l.lift * open; l.swarms.forEach(s => s.set(open * 0.55, 0)); }); } };
}

/* ---------- a tiny potato for crowds ---------- */

export function crowdPotato(detail = 4) {
  const g = displace(ball(1, detail).scale(1.5, 0.86, 0.98), (x, y, z) => 0.12 * noise(x, y, z) + (y > 0.36 ? 0.07 * Math.abs(noise(x * 4, y * 4, z * 4)) + 0.035 * noise(x * 14, y * 14, z * 14) : 0));
  const skin = C('#7d4a25'), dark = C('#5a3218'), ched = C('#ffb01c'), meat = C('#9a4c28'), cream = C('#fdf6e4');
  paint(g, (x, y, z) => {
    const e = 0.34 + 0.16 * noise(x * 2.4, 5, z * 2.4);
    if (y < e) return tmp.copy(dark).lerp(skin, clamp(0.5 + noise(x * 3, y * 3, z * 3))).clone();
    if (y > 0.72 && Math.hypot(x * 0.8, z) < 0.62) return Math.hypot(x - 0.22, z - 0.12) < 0.3 ? cream.clone() : meat.clone().multiplyScalar(1 + 0.5 * noise(x * 8, y * 8, z * 8));
    const s = noise(x * 5, y * 16, z * 16) ;
    return (s > 0.45 ? tmp.set('#ffe6a4') : tmp.copy(ched)).multiplyScalar(1 + 0.16 * noise(x * 9, y * 9, z * 9)).clone();
  });
  return g;
}
