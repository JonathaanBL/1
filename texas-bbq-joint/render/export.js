// Turns the models in src/js/food.js into plain data that Blender can read.
import * as THREE from 'three';
import { quality, buildPotato, buildSmokeStack, buildRibs, buildTray } from './food.js';
quality.film = true;

const b64 = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
const f32 = a => b64(new Float32Array(a)), r5 = a => a.map(v => +v.toFixed(5));

function pack(model, layers) {
  const out = { meshes: {}, objects: [], swarms: [], layers: {} }, seen = new Map();
  const mesh = g => {
    if (seen.has(g)) return seen.get(g);
    const id = 'm' + seen.size; seen.set(g, id);
    const idx = g.index ? g.index.array : Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i);
    out.meshes[id] = { p: f32(g.attributes.position.array), i: b64(new Uint32Array(idx)), c: g.attributes.color ? f32(g.attributes.color.array) : null, uv: g.attributes.uv ? f32(g.attributes.uv.array) : null, groups: g.groups.map(x => [x.start, x.count, x.materialIndex]) };
    return id;
  };
  model.pose(0);
  for (const [name, l] of Object.entries(layers)) {
    out.layers[name] = { lift: l.lift, base: l.base ?? l.y ?? 0, m: l.placed ? r5(l.group.matrix.toArray()) : null, at: l.anchor ? r5(l.anchor.toArray()) : [0, 0.3, 0] };
    const swarm = new Map((l.swarms ?? []).map(s => [s.mesh, s]));
    for (const o of l.group.children) {
      const mat = [].concat(o.material).map(m => m.name);
      if (swarm.has(o)) out.swarms.push({ layer: name, mesh: mesh(o.geometry), mat, items: swarm.get(o).items.map(t => [r5(t.pos.toArray()), r5(t.quat.toArray()), r5(t.scale.toArray()), r5(t.fly.toArray()), +t.spin.toFixed(4), +t.delay.toFixed(4), r5(t.color.toArray())]) });
      else { o.updateMatrix(); out.objects.push({ layer: name, mesh: mesh(o.geometry), mat, m: r5(o.matrix.toArray()), fly: o.userData.fly ? r5(o.userData.fly.toArray()) : null }); }
    }
  }
  return JSON.stringify(out);
}
window.potato = (size, meat) => { const p = buildPotato({ size, meat }); return pack(p, p.layers); };
window.stack = () => { const p = buildSmokeStack(); return pack(p, Object.fromEntries(p.layers.map(l => [l.name, l]))); };
window.ribs = () => { const p = buildRibs(); return pack(p, p.layers); };
window.tray = () => { const p = buildTray(); return pack(p, p.layers); };
window.plain = () => { quality.film = false; const p = buildPotato({ small: true }); const o = pack(p, p.layers); quality.film = true; return o; };
window.ready = 1;
