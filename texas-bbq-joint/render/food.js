// The food itself, modelled in code. No photos, no downloads.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng, noise, fbm, clamp, lerp, smooth, displace, paint, canvasTexture, Swarm } from './kit.js';

// Film quality: the Blender export switches this on for finer geometry.
export const quality = { film: false };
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
  if (mats) return mats;
  mats = {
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
    rib: phys({ color: '#4a1a0c' }), bone: phys({ color: '#e8d6b8' }), cup: phys({ color: '#141210' }), corn: phys({ color: '#e0a23c' }),
    steel: phys({ color: '#555' }), paper: phys({ color: '#e9dcc4' }), gravy: phys({ color: '#5a1f0c' }), bean: phys({ color: '#fff' }),
    slaw: phys({ color: '#fff', roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 })
  };
  Object.entries(mats).forEach(([k, m]) => { m.name = k; });
  return mats;
}

/* ---------- small shapes, reused hundreds of times ---------- */

function tube(points, radius, seg = 8, sides = 5, taper = 0, sharp = 2.4) {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), seg, radius, sides, false);
  if (taper) {
    const p = g.attributes.position, curve = g.parameters.path, a = V(0, 0, 0);
    for (let i = 0; i <= seg; i++) {
      curve.getPointAt(i / seg, a);
      const k = 1 - taper * Math.pow(Math.abs(i / seg * 2 - 1), sharp);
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
  const r = rng(seed), parts = [], bend = (r() - 0.3) * 0.24, side = (r() - 0.5) * 0.3, f = k => (r() - 0.5) * k;
  const path = (len, oy, oz, w) => [V(-0.3 * len, oy + f(w), oz + f(w) + side * 0.5), V(-0.15 * len, oy + bend * 0.7 + f(w * 0.6), oz + f(w * 0.6)), V(0, oy + bend, oz - side * 0.4), V(0.15 * len, oy + bend * 0.6 + f(w * 0.6), oz - side * 0.1), V(0.3 * len, oy - 0.05 + f(w), oz + f(w) + side * 0.6)];
  if (quality.film) {
    // One torn, ridged piece of muscle with a few loose fibres coming off it.
    const body = tube(path(1, 0, 0, 0.07), 0.05, 44, 22, 0.8, 1.9), p = body.attributes.position, u = body.attributes.uv, n = body.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const a = u.getY(i) * Math.PI * 2, l = u.getX(i);
      const d = 0.017 * noise(Math.cos(a) * 3.4 + seed, Math.sin(a) * 3.4, l * 1.6) + 0.009 * noise(Math.cos(a) * 8, Math.sin(a) * 8 + seed, l * 3) + 0.016 * noise(seed, l * 7, a * 0.4);
      p.setXYZ(i, p.getX(i) + n.getX(i) * d, p.getY(i) * 1 + n.getY(i) * d, p.getZ(i) + n.getZ(i) * d);
    }
    body.computeVertexNormals(); parts.push(body);
    for (let k = 0; k < 5; k++) parts.push(tube(path(0.7 + r() * 0.5, f(0.05), f(0.09), 0.13), 0.007 + r() * 0.007, 18, 6, 0.75));
    return mergeGeometries(parts);
  }
  for (let k = 0; k < fibres; k++) parts.push(tube(path(0.8 + r() * 0.25, (k - 1) * 0.02 + f(0.012), f(0.04), 0.07), 0.019 + r() * 0.01, 9, 5, 0.45));
  return mergeGeometries(parts);
}
// Icosahedra come with split corners; weld them so they shade smoothly.
const ball = (rad, detail) => { const g = new THREE.IcosahedronGeometry(rad, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); const w = mergeVertices(g); w.computeVertexNormals(); return w; };
const chunkGeo = seed => displace(ball(0.17, quality.film ? 24 : 4).scale(1.35, 0.72, 0.9), (x, y, z) => 0.085 * fbm(x * 6 + seed, y * 26, z * 9) + 0.03 * noise(x * 16, y * 52, z * 30 + seed));
// Grated cheese and slaw: soft-ended, gently curled.
const curl = seed => {
  const r = rng(seed), f = k => (r() - 0.5) * k, dip = 0.03 + r() * 0.05;
  return tube([V(-0.21, -dip + f(0.07), f(0.17)), V(-0.105, f(0.04), f(0.1)), V(0, 0.02 + f(0.02), f(0.06)), V(0.105, f(0.04), f(0.1)), V(0.21, -dip + f(0.07), f(0.17))], 0.021, 34, 10, 0.93, 34).scale(1, 0.82, 1);
};
const shredGeo = () => { if (quality.film) return curl(4); const g = new THREE.BoxGeometry(0.4, 0.036, 0.042, 8, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) + 0.9 * x * x * -1); p.setZ(i, p.getZ(i) + 0.05 * Math.sin(x * 9)); } g.computeVertexNormals(); return g; };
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
  const g = new THREE.SphereGeometry(1, quality.film ? 900 : 320, quality.film ? 170 : 56), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const phi = uv.getX(i) * Math.PI * 2, v = 1 - uv.getY(i);
    const nx = Math.cos(phi), nz = Math.sin(phi);
    let drip = 0.05 * noise(nx * 3, nz * 3, 2);
    for (const [at, wide, long] of DRIPS) { const q = Math.abs(((phi - at + Math.PI * 3) % (Math.PI * 2)) - Math.PI) / wide; if (q < 1.6) drip = Math.max(drip, quality.film ? 0.05 + long * Math.exp(-Math.pow(q, 2.6) * 1.3) : long * Math.exp(-(q ** 4))); }
    const end = 1.2 + drip * k, th = Math.min(v / (quality.film ? 1 : 0.93), 1) * end, edge = smooth(0.8, 0.93, v), under = smooth(0.93, 1, v);
    let x = -nx * Math.sin(th) * A, y = Math.cos(th) * B, z = nz * Math.sin(th) * D;
    const n = V(x / (A * A), y / (B * B), z / (D * D)).normalize();
    const top = th < 1.1 ? lerp(-0.2, 0, smooth(0.5, 1.1, th)) : 0;
    const d = lump(x, y, z) + 0.085 + 0.035 * fbm(x * 3, y * 3, z * 3) + (quality.film ? (0.04 * smooth(0.72, 0.88, v) - 0.135 * (1 - Math.sqrt(Math.max(0, 1 - smooth(0.9, 1, v) ** 2)))) : 0.05 * edge * (1 - under) - 0.13 * under) + top;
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
  chicken: pick('#c98045', '#d99a62', '#b0622a', '#9a4a1c', '#e3b582', '#bf7236')
};

function meatPile(kind, big, small) {
  const m = materials(), list = [], base = big ? 0.86 : 0.8, hgt = big ? 1.08 : 0.62, rx = big ? 1.34 : 1.12, rz = big ? 0.88 : 0.74;
  const top = (x, z) => base + hgt * Math.pow(clamp(1 - (x * x) / (rx * rx) - (z * z) / (rz * rz)), 0.72);
  const swarms = [], meshes = [];
  // A solid heart so the pile never looks hollow.
  const core = new THREE.Mesh(displace(new THREE.SphereGeometry(1, 72, 48).scale(rx * 0.84, hgt * 0.86, rz * 0.84), (x, y, z) => 0.1 * fbm(x * 4, y * 7, z * 4)), phys({ name: kind === 'chicken' ? 'coreLight' : 'core', color: kind === 'chicken' ? '#c08a52' : '#7c3a22', roughness: 0.6, bumpMap: textures().fibre, bumpScale: 4 }));
  core.position.y = base - 0.06; core.castShadow = core.receiveShadow = true; meshes.push(core);
  const col = MEAT_COLORS[kind] ?? MEAT_COLORS.pork, q = small ? 0.62 : 1;
  const n = Math.round((big ? 980 : 640) * q * (kind === 'brisket' ? 0.45 : 1));
  swarms.push(...split(scatter(31, Math.round(n * 1.15), { rx: rx * 1.04, rz: rz * 1.04, pow: 0.5, y: (x, z, _, r) => top(x, z) + r() * 0.09 - 0.03, tilt: 0.85, s0: 0.75, s1: 1.3, color: col, loose: 0.75 }), [1, 2, 5, 9].map(k => strandGeo(k, small ? 2 : 3)), m.meat));
  swarms.push(...split(scatter(47, big ? 30 : 18, { rx: rx * 0.92, rz: rz * 0.92, y: (x, z) => top(x, z) + 0.02, tilt: 0.9, s0: 0.7, s1: 1.3, color: kind === 'chicken' ? pick('#c98a4a', '#e7be88', '#8a4a22') : pick('#6b3019', '#7f3c21', '#93492a', '#532312'), loose: 0.8 }), [chunkGeo(1), chunkGeo(4)], m.chunk));
  if (kind === 'brisket') {
    const cnt = big ? 6 : 5;
    for (let i = 0; i < cnt; i++) {
      const s = brisketSlice(big ? 1.25 : 1.12, big ? 0.62 : 0.54, 0.09, i + 3), t = i - (cnt - 1) / 2, x = t * (big ? 0.33 : 0.34) - 0.05;
      s.position.set(x, top(x * 0.9, 0.18) + 0.1, 0.24 + 0.04 * Math.sin(i * 4));
      s.rotation.set(-0.95 + 0.07 * Math.sin(i * 7), 0.34, 0.42 - t * 0.13 + 0.05 * Math.sin(i * 3));
      s.userData.fly = V(t * 0.24, 0.12 * (i % 2 ? 1 : -1), 0);
      s.userData.home = s.position.clone();
      meshes.push(s);
    }
  }
  return { swarms, meshes, top };
}

export function brisketSlice(w, h, d, seed = 0) {
  // A real slice is uneven: flat fat side, ragged ends, thicker on one side, and it sags.
  const m = materials(), s = new THREE.Shape(), N = 160;
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2, c = Math.cos(a), si = Math.sin(a), k = 1 + 0.06 * noise(c * 1.6 + seed * 3, si * 1.6, seed) + 0.028 * noise(c * 6 + seed, si * 6, 2) + 0.012 * noise(c * 17, si * 17, seed);
    const x = Math.sign(c) * Math.pow(Math.abs(c), 0.74) * w / 2 * k, y = Math.sign(si) * Math.pow(Math.abs(si), si > 0 ? 0.85 : 0.6) * h / 2 * k * (1 + 0.14 * c);
    i ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, steps: 3 });
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    uv.setXY(i, x / w + 0.5, y / h * 0.96 + 0.5);
    p.setZ(i, p.getZ(i) - d / 2 + 0.05 * Math.sin(x * 3 + seed) + 0.03 * noise(x * 3, y * 3, seed));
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
  // The way the restaurant plates it: a blanket of grated cheese that falls down the sides.
  if (quality.film) {
    const q = rng(505), n = big ? 3100 : 2500, gold_ = pick('#f9b233', '#fcc04c', '#f5a51f', '#ffcb63'), white = pick('#ffe6b0', '#fbdf9f', '#ffeec6');
    shreds.length = 0;
    for (let i = 0; i < n; i++) {
      const a = q() * 6.283, reach = 1.4 + 0.2 * noise(Math.cos(a) * 1.7, Math.sin(a) * 1.7, 8) + (q() < 0.07 ? 0.3 * q() : 0), th = reach * Math.pow(q(), 0.62), thick = 0.05 + q() * 0.2 * smooth(reach + 0.05, reach - 0.5, th) + 0.03 * q();
      const x = -Math.cos(a) * Math.sin(th) * A, y = Math.cos(th) * B * 0.94, z = Math.sin(a) * Math.sin(th) * D, nr = V(x / (A * A), y / (B * B), z / (D * D)).normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(UP, nr).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((q() - 0.5) * 0.9, q() * 6.28, (q() - 0.5) * 0.9)));
      const sz = 0.72 + q() * 0.4, d = lump(x, y, z) + thick;
      shreds.push({ pos: V(x + nr.x * d, y + nr.y * d, z + nr.z * d), quat, scale: V(sz * (0.85 + q() * 0.75), sz * 0.92, sz * 0.92), fly: V(x * 0.3 + (q() - 0.5) * 0.34, (q() - 0.4) * 0.5, z * 0.3 + (q() - 0.5) * 0.34), spin: (q() - 0.5) * 3, delay: q(), color: (q() < 0.7 ? gold_ : white)(q) });
    }
  }
  layer('cheese', 1.62, { meshes: [meltMesh(quality.film ? 0 : big ? 1.35 : 1)], swarms: split(shreds, quality.film ? [4, 5, 6, 7, 12, 13, 14, 15].map(curl) : [shredGeo()], m.shred) }, V(1.5, 0.5, 0.45));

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
  const F = quality.film, d1 = dollop(F ? 0.5 : 0.44, F ? 0.12 : 0.15, 1), d2 = dollop(F ? 0.42 : 0.3, F ? 0.15 : 0.12, 4);
  d1.position.set(0.98, 0.86 + up * 0.55, 0.66); d1.rotation.set(0.62, 0, -0.5); if (F) { d1.position.set(0.56, 0.96 + up * 0.5, 0.66); d1.rotation.set(0.72, 0.2, -0.24); }
  d2.position.set(-1.28, 0.74 + up * 0.35, 0.36); d2.rotation.set(0.35, 0, 0.62); if (F) { d2.position.set(-0.98, 0.9 + up * 0.4, 0.42); d2.rotation.set(0.45, 0, 0.42); }
  layer('cream', (lift += 0.55), { meshes: [d1, d2] }, V(1.15, 0.86, 0.6));

  const bits = scatter(17, Math.round((quality.film ? 1.6 : 1) * (big ? 210 : 130) * (small ? 0.75 : 1)), { rx: 1.52, rz: 0.98, pow: 0.36, y: (x, z, k, r) => over(x, z, k, r) + 0.06 + up * clamp(1.4 - Math.hypot(x / 1.3, z / 0.85)), tilt: 1.3, s0: 0.6, s1: 1.15, loose: 0.6, color: pick('#7a2a24', '#93423a', '#5a1c17', '#a85a4e', '#6d231c') });
  layer('bacon', (lift += 0.52), { swarms: split(bits, [baconGeo(1), baconGeo(6)], m.bacon) }, V(1.35, 0.8, 0.5));

  const pile = meatPile(meat, big, small);
  layer('meat', (lift += 0.6), pile, V(0.95, 1.1, 0.4));
  layers.meat.group.position.y = layers.meat.base = up;

  const green = scatter(23, Math.round((quality.film ? 0.8 : 1) * (big ? 190 : 140) * (small ? 0.8 : 1)), { rx: big ? 1.3 : 1.12, rz: big ? 0.84 : 0.74, pow: 0.55, y: (x, z, k, r) => pile.top(x, z) + 0.09 + r() * 0.05 + (meat === 'brisket' ? 0.22 * clamp(1 - Math.abs(z) * 2.4) : 0), tilt: 2.4, s0: 0.8, s1: 1.5, loose: 0.9, color: pick('#3f8a2c', '#2f6f22', '#5aa53a') });
  const sprinkle = !quality.film ? [] : scatter(29, big ? 60 : 44, { rx: 1.0, rz: 0.66, pow: 0.6, y: (x, z, _, r) => pile.top(x, z) + 0.12 + r() * 0.05 + (meat === 'brisket' ? 0.12 : 0), tilt: 0.9, s0: 0.75, s1: 1.1, loose: 0.9, color: r => (r() < 0.55 ? pick('#fcc04c', '#f9b233') : pick('#fff3d3', '#fff8e4'))(r) });
  const heap = !quality.film ? [] : scatter(37, 150, { rx: 0.5, rz: 0.34, x: -0.12, pow: 0.7, y: (x, z, _, r) => pile.top(x, z) + 0.12 + r() * 0.07 + (meat === 'brisket' ? 0.14 : 0), tilt: 2, s0: 0.8, s1: 1.3, loose: 0.9, color: pick('#4f7f35', '#3c6a28', '#6b9447') });
  layer('parsley', (lift += 0.34), { swarms: [...split([...green, ...heap], [leafGeo()], m.leaf), ...(sprinkle.length ? split(sprinkle, [4, 5, 6, 7].map(curl), m.shred) : [])] }, V(0.2, 1.6, 0.3));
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
  const g = new THREE.BoxGeometry(1.88, 0.05, 1.88, 60, 2, 60), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), rr = Math.hypot(x, z), over = Math.max(0, rr - 1.06);
    p.setY(i, p.getY(i) - over * 0.95 - over * over * 0.8 + 0.02 * noise(x * 2 + seed, 0, z * 2));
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
  const slices = [], droop = s => { const g = s.geometry, q = g.attributes.position, v = V(0, 0, 0); s.updateMatrix(); const inv = s.matrix.clone().invert(); for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i).applyMatrix4(s.matrix); const d = Math.max(0, Math.hypot(v.x, v.z) - 0.72); v.y -= d * d * 0.5 - 0.03 * noise(v.x * 2, 1, v.z * 2); v.applyMatrix4(inv); q.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); };
  for (let k = 0; k < 2; k++) {
    const row = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const s = brisketSlice(2.16 - 0.22 * Math.abs(i - 2), 0.62, 0.085, i + k * 6);
      s.rotation.x = -Math.PI / 2 + 0.25; s.position.set(0.05 * Math.sin(i * 9 + k), 0, -0.76 + i * 0.4); row.add(s);
    }
    row.rotation.y = k ? 0.5 : -0.12; row.position.y = k * 0.215 - 0.04; row.updateMatrixWorld(true);
    // flatten the group so every slice carries its own place
    [...row.children].forEach(s => { s.applyMatrix4(row.matrix); droop(s); slices.push(s); });
  }
  add('brisket', -0.5, -0.48, slices);
  const disc = (h, rr) => (x, z, _, r) => h * Math.sqrt(clamp(1 - (x * x + z * z) / (rr * rr))) + r() * 0.13;
  const slaw = scatter(61, Math.round(620 * q), { rx: 1.14, rz: 1.14, pow: 0.48, y: disc(0.16, 1.3), tilt: 1, s0: 0.75, s1: 1.25, loose: 0.3, color: r => (r() < 0.8 ? pick('#f4f6df', '#e8efc4', '#fbfbef') : r() < 0.6 ? pick('#f08a2c', '#f29a45') : pick('#7a3a78', '#8f4b8a'))(r) });
  const bed = new THREE.Mesh(displace(new THREE.CylinderGeometry(0.9, 0.9, 0.12, 64, 3), (x, y, z) => 0.03 * noise(x * 4, y * 4, z * 4)), m.cream); bed.castShadow = bed.receiveShadow = true;
  add('slaw', -0.2, 0.08, [bed], split(slaw, quality.film ? [8, 9, 10, 11].map(curl) : [shredGeo()], m.slaw));
  const pork = scatter(67, Math.round(620 * q), { rx: 1.03, rz: 1.03, pow: 0.5, y: disc(0.3, 1.32), tilt: 1.1, s0: 0.8, s1: 1.35, loose: 0.36, color: MEAT_COLORS.pork });
  const lumps = scatter(71, 22, { rx: 1.02, rz: 1.02, pow: 0.4, y: disc(0.28, 1.3), tilt: 1, s0: 0.8, s1: 1.2, loose: 0.4, color: pick('#6b3019', '#7f3c21', '#532312') });
  const heart = new THREE.Mesh(displace(new THREE.SphereGeometry(1, 60, 36).scale(1.0, 0.27, 1.0), (x, y, z) => 0.07 * fbm(x * 4, y * 6, z * 4)), phys({ name: 'core', color: '#6b2e1a', roughness: 0.6, bumpMap: textures().fibre, bumpScale: 4 })); heart.castShadow = heart.receiveShadow = true;
  add('pork', 0.1, 0.66, [heart], [...split(pork, [1, 2, 5, 9].map(k => strandGeo(k, small ? 2 : 3)), m.meat), ...split(lumps, [chunkGeo(2)], m.chunk)]);
  add('cheddar2', 0.42, 1.14, [cheeseSlice(0.95)]);
  add('top', 0.47, 1.62, [bunMesh(true)]);
  return { group, layers, pose(open) { layers.forEach(l => { l.group.position.y = l.y + l.lift * open; l.swarms.forEach(s => s.set(open * 0.55, 0)); }); } };
}

/* ---------- ribs, and the Round-Up tray ---------- */

// n bones of baby back, curved the way a rack curves.
function rackMeshes(n) {
  const pitch = 0.27, L = n * pitch, g = new THREE.BoxGeometry(L, 0.2, 1.3, n * 22, 8, 64), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const u = x / L * 2, v = z / 0.65, up = y / 0.1, side = Math.abs(v);
    const ridge = 0.5 + 0.5 * Math.cos((x + 0.03 * noise(z * 2.4, x, 6)) / pitch * Math.PI * 2 + (n % 2 ? 0 : Math.PI));
    z *= 1 + 0.05 * noise(x * 2.2, 1, 3) - (0.07 * (1 - ridge)) * side - 0.1 * u * u;
    const round = Math.pow(clamp(1 - Math.pow(side, 5) * 0.75 - Math.pow(Math.abs(u), 14) * 0.7), 0.7);
    y = up * (0.13 + 0.03 * noise(x * 1.1, 5, z * 1.3)) * round * (0.95 + 0.32 * ridge) + (up > 0 ? 0.045 * fbm(x * 1.7, 2, z * 1.7) + 0.008 * noise(x * 7, 2, z * 7) : 0);
    y += 0.26 * (1 - v * v) - 0.05;                     // the arch
    p.setXYZ(i, x + 0.02 * noise(z * 4, x, 1), y, z);
  }
  g.computeVertexNormals();
  const rack = new THREE.Mesh(g, materials().rib), out = [rack], r = rng(n);
  for (let i = 0; i < n; i++) for (const e of [1, -1]) {
    if (e < 0 && r() < 0.5) continue;
    const b = new THREE.Mesh(displace(new THREE.CapsuleGeometry(0.04, 0.09, 10, 20).scale(1, 1, 0.75), (x, y, z) => 0.01 * noise(x * 12, y * 12, z * 12)), materials().bone);
    b.rotation.x = Math.PI / 2 + e * 0.42; b.position.set((i - (n - 1) / 2) * pitch, -0.02 + r() * 0.03, e * (0.6 + r() * 0.07)); out.push(b);
  }
  return out;
}
export function buildRibs(n = 11) {
  const group = new THREE.Group(); rackMeshes(n).forEach(o => group.add(o));
  return { group, layers: { rack: { group, lift: 0 } }, pose() {} };
}

const cup = () => { const o = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.4, 0], [0.43, 0.03], [0.54, 0.52], [0.57, 0.54], [0.57, 0.57], [0.52, 0.56], [0.42, 0.06], [0, 0.05]].map(a => new THREE.Vector2(...a)), 72), materials().cup); return o; };
function muffin() {
  const g = new THREE.SphereGeometry(1, 90, 60), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
    if (y > 0) { const k = 1 + 0.07 * fbm(x * 2.5, y * 2.5, z * 2.5) + 0.012 * noise(x * 22, y * 22, z * 22); p.setXYZ(i, x * 0.5 * k, 0.3 + y * 0.27 * k, z * 0.5 * k); }
    else { const q = Math.pow(1 - y * y, 0.09), t = -y, pl = 1 + 0.022 * Math.cos(a * 26); const rr = lerp(0.46, 0.35, t) * q * pl; p.setXYZ(i, Math.cos(a) * rr * Math.min(1, Math.hypot(x, z) * 6), 0.3 - t * 0.38, Math.sin(a) * rr * Math.min(1, Math.hypot(x, z) * 6)); }
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, materials().corn);
}

// Three meats, two sides and cornbread on butcher paper.
export function buildTray() {
  const m = materials(), group = new THREE.Group(), layers = {};
  const lay = (name, x, y, z, ry, s, meshes, swarms = []) => { const g = new THREE.Group(); meshes.forEach(o => g.add(o)); swarms.forEach(w => g.add(w.mesh)); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); g.updateMatrix(); group.add(g); layers[name] = { group: g, lift: 0, swarms, placed: true }; };
  const pan = new THREE.Shape(), W = 2.75, H = 1.9, R = 0.28;
  pan.moveTo(-W + R, -H); pan.lineTo(W - R, -H); pan.quadraticCurveTo(W, -H, W, -H + R); pan.lineTo(W, H - R); pan.quadraticCurveTo(W, H, W - R, H); pan.lineTo(-W + R, H); pan.quadraticCurveTo(-W, H, -W, H - R); pan.lineTo(-W, -H + R); pan.quadraticCurveTo(-W, -H, -W + R, -H);
  const hole = new THREE.Path(pan.getPoints(12).map(q => new THREE.Vector2(q.x * 0.965, q.y * 0.95)));
  const floor = new THREE.Mesh(new THREE.ExtrudeGeometry(pan, { depth: 0.05, bevelEnabled: false }), m.steel); floor.rotation.x = -Math.PI / 2;
  const rimShape = pan.clone(); rimShape.holes = [hole];
  const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(rimShape, { depth: 0.24, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4 }), m.steel); rim.rotation.x = -Math.PI / 2;
  lay('pan', 0, -0.08, 0, 0, 1, [floor, rim]);
  const sheet = new THREE.PlaneGeometry(4.9, 3.3, 140, 100), sp = sheet.attributes.position;
  for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), y = sp.getY(i), e = Math.max(Math.abs(x) / 2.45, Math.abs(y) / 1.65); sp.setZ(i, 0.02 + 0.05 * Math.abs(fbm(x * 1.4, y * 1.4, 5)) + 0.16 * Math.pow(e, 9) * (0.7 + 0.5 * noise(x * 1.3, y * 1.3, 2))); }
  sheet.computeVertexNormals(); const paper = new THREE.Mesh(sheet, m.paper); paper.rotation.x = -Math.PI / 2; paper.rotation.z = 0.02;
  lay('paper', 0, 0, 0, 0, 1, [paper]);
  lay('ribs', -1.12, 0.16, -0.62, 0.1, 0.92, rackMeshes(8));
  const fan = []; for (let i = 0; i < 6; i++) { const s = brisketSlice(1.5, 0.62, 0.085, i + 30); s.rotation.x = -Math.PI / 2 + 0.34; s.position.set(0.03 * Math.sin(i * 7), 0.12, -0.7 + i * 0.3); fan.push(s); }
  lay('brisket', 1.2, 0.08, -0.72, 1.28, 0.98, fan);
  const top = (x, z) => 0.05 + 0.5 * Math.pow(clamp(1 - (x * x) / 0.85 - (z * z) / 0.5), 0.6);
  const heart = new THREE.Mesh(displace(new THREE.SphereGeometry(1, 60, 40).scale(0.76, 0.42, 0.56), (x, y, z) => 0.05 * fbm(x * 5, y * 7, z * 5)), phys({ name: 'core' }));
  const pulled = scatter(81, 300, { rx: 0.98, rz: 0.74, pow: 0.5, y: (x, z, _, r) => top(x, z) + r() * 0.06, tilt: 0.9, s0: 0.6, s1: 1.1, color: MEAT_COLORS.pork });
  lay('pork', -1.5, 0.05, 0.92, -0.2, 1, [heart], split(pulled, [1, 2, 5, 9].map(k => strandGeo(k)), m.meat));
  const macs = scatter(83, 95, { rx: 0.5, rz: 0.5, pow: 0.5, y: (x, z, _, r) => 0.5 + 0.12 * Math.sqrt(clamp(1 - (x * x + z * z) / 0.3)) + r() * 0.08, tilt: 3, s0: 0.62, s1: 0.8, color: pick('#ffc033', '#ffcf52', '#fbb021', '#ffd978') });
  const sauce = new THREE.Mesh(new THREE.SphereGeometry(0.5, 50, 30).scale(1, 0.2, 1), m.melt); sauce.position.y = 0.47;
  lay('mac', 0.02, 0.04, 0.98, 0, 1, [cup(), sauce], split(macs, [macGeo()], m.mac));
  const bean = displace(ball(0.085, 14).scale(1.45, 0.85, 0.95), (x, y, z) => -0.03 * Math.exp(-((x * x) * 90 + (z - 0.08) ** 2 * 200)));
  const beans = scatter(85, 120, { rx: 0.48, rz: 0.48, pow: 0.5, y: (x, z, _, r) => 0.49 + r() * 0.07, tilt: 2, s0: 0.8, s1: 1.05, color: pick('#7a2f12', '#8f3d1a', '#6a2610', '#a34b22') });
  const gravy = new THREE.Mesh(new THREE.SphereGeometry(0.5, 50, 30).scale(1, 0.12, 1), m.gravy); gravy.position.y = 0.48;
  lay('beans', 1.2, 0.04, 1.02, 0, 1, [cup(), gravy], split(beans, [bean], m.bean));
  lay('corn', 2.18, 0.13, 0.72, 0.4, 0.92, [muffin()]);
  return { group, layers, pose() {} };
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
