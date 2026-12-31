// The corner at night: a small building drawn in 3D. The visitor's name is the neon sign, and the shop windows show the demos.
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, DoubleSide, FogExp2, Group, HalfFloatType,
  HemisphereLight, LineSegments, LinearFilter, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, Plane, PlaneGeometry, PointLight,
  RepeatWrapping, SRGBColorSpace, Scene, ShaderMaterial, Shape, ShapeGeometry, Path, Sprite, SpriteMaterial, TextureLoader, Vector3, Vector4, VideoTexture,
  WebGLRenderTarget, WebGLRenderer, ACESFilmicToneMapping,
} from 'three';

const CORAL = '#ff5a3c', AMBER = '#ffb45e', H = 6.7, LA = 7.4, LB = 14.2;
const paint = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77);
const tex = (canvas, color = true) => { const t = new CanvasTexture(canvas); if (color) t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };

const brick = bump => paint(1024, 1024, (c, w, h) => {
  c.fillStyle = bump ? '#3a3a3a' : '#191614'; c.fillRect(0, 0, w, h); const bw = w / 8, bh = h / 16;
  for (let y = 0; y < 16; y++) for (let x = -1; x < 9; x++) {
    const v = rnd(), px = (x + (y % 2) / 2) * bw + 3, py = y * bh + 3;
    c.fillStyle = bump ? `rgb(${170 + v * 60 | 0},${170 + v * 60 | 0},${170 + v * 60 | 0})` : `rgb(${50 + v * 20 | 0},${43 + v * 15 | 0},${39 + v * 13 | 0})`; c.fillRect(px, py, bw - 7, bh - 7);
  }
  for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${rnd() > 0.5 ? '255,240,220' : '0,0,0'},${rnd() * 0.07})`; c.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); }
});

const inside = () => paint(1400, 800, (c, w, h) => {
  let g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5e3216'); g.addColorStop(0.45, '#c47a35'); g.addColorStop(1, '#3a1d0c'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = '#2b1509'; for (const y of [250, 350, 450]) { c.fillRect(420, y, 560, 9); for (let x = 432; x < 960;) { const bw = 12 + rnd() * 20, bh = 34 + rnd() * 46; c.globalAlpha = 0.55 + rnd() * 0.45; c.fillRect(x, y - bh, bw, bh); x += bw + 5 + rnd() * 14; } c.globalAlpha = 1; }
  c.fillStyle = '#1d0e06'; c.fillRect(250, 565, 900, 235); c.fillStyle = '#8a4d20'; c.fillRect(250, 558, 900, 10);
  for (const x of [330, 520, 880, 1070]) { c.fillStyle = '#150a04'; c.fillRect(x - 32, 640, 64, 10); c.fillRect(x - 4, 650, 8, 150); }
  for (const x of [180, 700, 1220]) { c.fillStyle = '#1a0c05'; c.fillRect(x - 2, 0, 4, 130); g = c.createRadialGradient(x, 165, 4, x, 165, 210); g.addColorStop(0, 'rgba(255,236,190,1)'); g.addColorStop(0.14, 'rgba(255,205,130,.75)'); g.addColorStop(1, 'rgba(255,170,80,0)'); c.fillStyle = g; c.fillRect(x - 220, 0, 440, 400); }
  for (const x of [70, 1330]) for (let i = 0; i < 26; i++) { c.strokeStyle = '#1c1207'; c.lineWidth = 7; c.beginPath(); c.moveTo(x, 800); c.quadraticCurveTo(x + (rnd() - 0.5) * 90, 640, x + (rnd() - 0.5) * 230, 470 + rnd() * 170); c.stroke(); }
});

const disc = soft => tex(paint(128, 128, (c, w) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); if (soft) { g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.32)'); g.addColorStop(1, 'rgba(255,255,255,0)'); } else { g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.84, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); } c.fillStyle = g; c.fillRect(0, 0, w, w); }));

const FLOOR = {
  vertexShader: 'uniform mat4 mirror; varying vec4 vM; varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vM=mirror*w; gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: `
    uniform sampler2D view; uniform float t, neon; uniform vec3 coral, amber; varying vec4 vM; varying vec3 vW;
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    float f4(vec2 p){ return n(p)*.5+n(p*2.1)*.25+n(p*4.3)*.15+n(p*9.)*.1; }
    float pool(vec2 c, float r){ float d=length(vW.xz-c); return 1./(1.+d*d*r); }
    vec2 drop(vec2 p){ vec2 c=floor(p), f=fract(p)-.5; float k=h(c), a=fract(t*.7+k), r=length(f+vec2(h(c+3.)-.5,h(c+7.)-.5)*.4); float w=sin((r-a*.45)*60.)*smoothstep(.07,0.,abs(r-a*.45))*(1.-a); return normalize(f+.001)*w*step(.45,k); }
    void main(){
      vec2 p=vW.xz; float walk=step(-LA-1.9,p.x)*step(p.x,2.1)*step(p.y,2.1);
      float wet=smoothstep(.34,.62,f4(p*.42+3.)); wet=mix(wet,.55+.45*wet,1.-walk);
      vec2 tile=abs(fract(p/1.05)-.5); float line=walk*smoothstep(.475,.495,max(tile.x,tile.y));
      float grain=f4(p*14.); vec3 base=mix(vec3(.018,.018,.02),vec3(.04,.036,.033),grain)*(1.-.55*line)*(1.-.45*wet);
      vec3 light=coral*neon*2.1*pool(vec2(-3.4,2.6),.13)+amber*2.4*pool(vec2(-4.,1.),.5)+amber*1.3*pool(vec2(1.6,-6.8),.12);
      vec2 r=(vec2(f4(p*3.+t*.03),f4(p*3.+9.))-.5)*.035*(1.2-wet)+drop(p*1.7)*.012*wet; vec2 uv=vM.xy/vM.w; float sp=mix(.05,.016,wet); vec3 s=vec3(0.); float tw=0.;
      for(int i=-4;i<=4;i++){ float k=float(i)/4., w=exp(-k*k*2.2); s+=texture2D(view,uv+r+vec2((h(p*90.+k)-.5)*sp*.25,k*sp)).rgb*w; tw+=w; } s/=tw;
      vec3 v=normalize(cameraPosition-vW); float fr=.16+.84*pow(1.-max(v.y,0.),4.); float edge=smoothstep(0.,.05,abs(max(p.x-2.1,max(p.y-2.1,-LA-1.9-p.x))));
      vec3 col=(base*(light+.35)+s*fr*mix(.34,.95,wet))*mix(.35,1.,edge); float d=length(vW-cameraPosition); col=mix(vec3(.012,.012,.017),col,exp(-d*d*.0011));
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`.replace(/LA/g, LA.toFixed(1)),
};

export function corner(canvas, { name, open, media, still = false, software = false, phone = false }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: still, failIfMajorPerformanceCaveat: !software });
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  const scene = new Scene(), night = new Color('#07070b'); scene.background = night; scene.fog = new FogExp2(night, 0.03);
  const camera = new PerspectiveCamera(36, 1, 0.1, 120), add = (o, x = 0, y = 0, z = 0, parent = scene) => { o.position.set(x, y, z); parent.add(o); return o; };
  const box = (w, h, d, m, x, y, z, parent) => add(new Mesh(new BoxGeometry(w, h, d), m), x, y, z, parent);
  scene.add(new HemisphereLight('#3a4666', '#1a120c', 0.75));

  /* walls */
  const map = tex(brick(false)), bump = tex(brick(true), false); for (const m of [map, bump]) { m.wrapS = m.wrapT = RepeatWrapping; m.repeat.set(0.55, 0.62); }
  const wall = new MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 5, roughness: 0.72 }), metal = new MeshStandardMaterial({ color: '#0d0c0c', roughness: 0.38, metalness: 0.7 }), trim = new MeshStandardMaterial({ color: '#1d1916', roughness: 0.55 });
  const facade = (len, holes) => { const s = new Shape([[0, 0], [len, 0], [len, H], [0, H]].map(([x, y]) => new Vector3(x, y, 0))); for (const [x, y, w, h] of holes) { const p = new Path(); p.moveTo(x, y); p.lineTo(x, y + h); p.lineTo(x + w, y + h); p.lineTo(x + w, y); p.closePath(); s.holes.push(p); } return new Mesh(new ShapeGeometry(s), wall); };
  const frame = (g, x, y, w, h, bars = []) => { const t = 0.09, d = 0.22; box(w + t * 2, t, d, metal, x + w / 2, y - t / 2, -0.04, g); box(w + t * 2, t, d, metal, x + w / 2, y + h + t / 2, -0.04, g); box(t, h, d, metal, x - t / 2, y + h / 2, -0.04, g); box(t, h, d, metal, x + w + t / 2, y + h / 2, -0.04, g); for (const b of bars) box(0.045, h, 0.1, metal, x + b, y + h / 2, -0.04, g); };

  const a = add(new Group(), -LA, 0, 0); a.add(facade(LA, [[0.7, 0.75, 4.3, 2.35], [5.55, 0, 1.2, 2.9]])); frame(a, 0.7, 0.75, 4.3, 2.35, [1.43, 2.86]); frame(a, 5.55, 0, 1.2, 2.9);
  const room = new MeshBasicMaterial({ map: tex(inside()) }); room.color.setScalar(1.15); add(new Mesh(new PlaneGeometry(7.6, 4.3), room), 3.5, 1.75, -1.5, a); box(0.07, 0.6, 0.1, metal, 6.58, 1.25, 0.05, a);
  const cloth = new MeshStandardMaterial({ side: DoubleSide, roughness: 0.85, map: tex(paint(1024, 64, (c, w, h) => { for (let i = 0; i < 22; i++) { c.fillStyle = i % 2 ? '#c9bda6' : '#8d2f1b'; c.fillRect(i * w / 22, 0, w / 22 + 1, h); } })) });
  const awning = add(new Mesh(new PlaneGeometry(4.75, 1.12), cloth), 2.85, 3.36, 0.5, a); awning.rotation.x = -1.12; const skirt = add(new Mesh(new PlaneGeometry(4.75, 0.24), cloth), 2.85, 2.99, 1.0, a); skirt.rotation.x = 0;
  box(LA + 0.3, 0.16, 0.34, trim, LA / 2, H, 0.1, a); box(LA + 0.2, 0.07, 0.2, trim, LA / 2, H - 0.3, 0.06, a); box(LA, 0.5, 0.05, trim, LA / 2, 0.25, 0.02, a).visible = false;

  const b = add(new Group(), 0, 0, 0); b.rotation.y = Math.PI / 2; const mid = phone ? 2.2 : 4.4, wins = [[phone ? 2.6 : 1.5, 0.75, 2.2, 2.75], [7.1 - mid / 2, 0.85, mid, 2.75], [phone ? 9.4 : 10.5, 0.75, 2.2, 2.75]]; b.add(facade(LB, wins));
  box(LB + 0.2, 0.16, 0.34, trim, LB / 2, H, 0.1, b); box(LB, 0.07, 0.2, trim, LB / 2, H - 0.3, 0.06, b);
  const loader = new TextureLoader(), films = [];
  ['truss', 'bead', 'grano'].forEach((id, i) => {
    const [x, y, w, h] = wins[i], m = new MeshBasicMaterial({ color: '#000' }); frame(b, x, y, w, h); add(new Mesh(new PlaneGeometry(w, h), m), x + w / 2, y + h / 2, -0.1, b);
    const show = t => { t.colorSpace = SRGBColorSpace; t.anisotropy = 8; m.map = t; m.color.setScalar(id === 'grano' ? 0.72 : 0.92); m.needsUpdate = true; };
    const poster = id === 'bead' && !phone ? 'bead-desktop.webp' : `demo-${id}.webp`; loader.load(media + poster, show);
    if (!still) { const v = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'none' }); v.dataset.file = media + (id === 'bead' && !phone ? 'bead-desktop.mp4' : `demo-${id}.mp4`); v.addEventListener('playing', () => show(new VideoTexture(v)), { once: true }); films.push(v); }
    box(w + 0.5, 0.05, 0.42, metal, x + w / 2, y + h + 0.42, 0.2, b); const l = new PointLight(i === 1 ? '#a9c2ff' : AMBER, 17, 9, 2); add(l, x + w / 2, y + h * 0.5, 1.1, b);
    const g = new Sprite(new SpriteMaterial({ map: disc(true), color: i === 1 ? '#5a78c0' : '#c4703a', blending: AdditiveBlending, transparent: true, opacity: 0.16, depthWrite: false })); g.scale.set(w * 2, h * 2, 1); add(g, x + w / 2, y + h / 2, 0.3, b);
  });

  /* the neon sign */
  const sheet = paint(2048, 704, () => {}), neonTex = tex(sheet), neonMat = new MeshBasicMaterial({ map: neonTex, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const sign = add(new Mesh(new PlaneGeometry(6.6, 2.27), neonMat), LA / 2 - 0.05, 5.0, 0.16, a);
  const write = text => {
    const c = sheet.getContext('2d'), W = sheet.width, HH = sheet.height; c.clearRect(0, 0, W, HH); c.textAlign = 'center'; c.textBaseline = 'middle'; let s = 430; c.font = `400 ${s}px neon`; const w = c.measureText(text).width; s = Math.min(430, s * (W - 330) / w); c.font = `400 ${s}px neon`;
    const y = HH / 2 + s * 0.03; for (const [blur, col, al] of [[150, '#ff2f12', 0.75], [70, '#ff3d1c', 0.8], [26, '#ff6a48', 1]]) { c.shadowColor = col; c.shadowBlur = blur; c.globalAlpha = al; c.fillStyle = '#ff5534'; c.fillText(text, W / 2, y); } c.shadowBlur = 8; c.shadowColor = '#ffb39c'; c.globalAlpha = 1; c.fillStyle = '#ffd9cc'; c.fillText(text, W / 2, y); neonTex.needsUpdate = true;
  };
  const halo = new Sprite(new SpriteMaterial({ map: disc(true), color: '#d83a1e', blending: AdditiveBlending, transparent: true, opacity: 0.34, depthWrite: false })); halo.scale.set(11, 5.4, 1); add(halo, LA / 2, 5, 0.3, a);
  const glow = [new PointLight(CORAL, 26, 13, 2), new PointLight(CORAL, 16, 10, 2), new PointLight(CORAL, 16, 10, 2)]; add(glow[0], LA / 2, 5, 1.25, a); add(glow[1], 1.4, 5, 1.1, a); add(glow[2], 6, 5, 1.1, a);
  add(new PointLight(AMBER, 15, 9, 2), 2.8, 1.9, 1.5, a); add(new PointLight(AMBER, 7, 6, 2), 6.2, 1.6, 1.1, a);

  /* the open sign on the corner */
  const blade = add(new Group(), 0.5, 4.15, 0.5); blade.rotation.y = -Math.PI / 4; const tall = 2.7, face = tex(paint(220, 1024, (c, w, h) => { c.fillStyle = '#120f0d'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffb648'; c.lineWidth = 7; c.shadowColor = '#ff9a2a'; c.shadowBlur = 26; c.strokeRect(24, 24, w - 48, h - 48); c.fillStyle = '#ffe2ae'; c.textAlign = 'center'; c.textBaseline = 'middle'; const L = [...open], st = (h - 130) / L.length; c.font = `600 ${Math.min(118, st * 0.95)}px antonio, sans-serif`; L.forEach((ch, i) => { c.fillText(ch, w / 2, 65 + st * (i + 0.5)); c.fillText(ch, w / 2, 65 + st * (i + 0.5)); }); }));
  const lit = new MeshBasicMaterial({ map: face, toneMapped: false }), side = metal; const bx = new Mesh(new BoxGeometry(0.16, tall, 0.58), [lit, lit, side, side, side, side]); blade.add(bx); box(0.06, 0.06, 0.5, metal, 0, tall / 2 - 0.3, -0.42, blade); box(0.06, 0.06, 0.5, metal, 0, -tall / 2 + 0.3, -0.42, blade); add(new PointLight('#ffa63c', 7, 6, 2), 1.3, 4.1, 1.3);

  /* the city behind */
  const bokeh = disc(false), tones = ['#ffb45e', '#ff7a4a', '#ffd9a0', '#7fa0d8', '#c9503a'];
  const light = (x, y, z, k, color, o) => { const m = new Sprite(new SpriteMaterial({ map: bokeh, color, transparent: true, opacity: o, blending: AdditiveBlending, depthWrite: false, fog: false })); m.scale.set(k, k, 1); add(m, x, y, z); };
  for (let i = 0; i < 9; i++) { const z = 3 - i * i * 0.85; light(-15 - i * 1.5, 5.4, z, 1.15 - i * 0.05, '#ffbe72', 0.62 - i * 0.03); light(-24 - i * 1.2, 5.2, z - 3, 0.95, '#ffbe72', 0.34); }
  for (let i = 0; i < 90; i++) { const left = i % 6 < 4, k = 0.3 + rnd() * 1.2; light(left ? -12 - rnd() * 30 : 4 + rnd() * 16, 0.4 + rnd() * rnd() * 7, left ? -10 - rnd() * 22 : -28 - rnd() * 14, k, tones[i % 5], 0.1 + rnd() * 0.36); }

  /* rain */
  const drops = phone ? 260 : 520, pos = new Float32Array(drops * 6), off = new Float32Array(drops * 2), top = new Float32Array(drops * 2); for (let i = 0; i < drops; i++) { const x = -12 + rnd() * 24, z = -16 + rnd() * 28, o = rnd(); pos.set([x, 0, z, x + 0.02, 0, z], i * 6); off.set([o, o], i * 2); top.set([0, 1], i * 2); }
  const rg = new BufferGeometry(); rg.setAttribute('position', new BufferAttribute(pos, 3)); rg.setAttribute('off', new BufferAttribute(off, 1)); rg.setAttribute('top', new BufferAttribute(top, 1));
  const rain = new LineSegments(rg, new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'attribute float off,top; uniform float t; varying float a; void main(){ vec3 p=position; p.y=mod(off*9.-t*(8.+off*3.),9.)+top*.34; a=top; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: 'varying float a; void main(){ gl_FragColor=vec4(vec3(.75,.72,.7),a*.13); }' })); rain.frustumCulled = false; scene.add(rain);

  /* wet street */
  const target = new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearFilter, samples: 0 }), mirror = new Matrix4(), eye = new PerspectiveCamera();
  const uni = { view: { value: target.texture }, mirror: { value: mirror }, t: { value: 0 }, neon: { value: 1 }, coral: { value: new Color(CORAL) }, amber: { value: new Color(AMBER) } };
  const floor = new Mesh(new PlaneGeometry(120, 120), new ShaderMaterial({ ...FLOOR, uniforms: uni })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const bias = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1), up = new Vector3(), ahead = new Vector3(), plane = new Plane(), clip = new Vector4(), q = new Vector4();
  const reflect = () => {
    camera.getWorldDirection(ahead); up.set(0, 1, 0).applyQuaternion(camera.quaternion); eye.position.copy(camera.position); eye.position.y *= -1; up.y *= -1; ahead.y *= -1; eye.up.copy(up).negate(); eye.lookAt(ahead.add(eye.position)); eye.updateMatrixWorld(); eye.projectionMatrix.copy(camera.projectionMatrix);
    eye.matrixWorldInverse.copy(eye.matrixWorld).invert(); mirror.copy(bias).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    plane.setComponents(0, 1, 0, 0.01).applyMatrix4(eye.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const P = eye.projectionMatrix, e = P.elements;
    q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); clip.multiplyScalar(2 / clip.dot(q)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w;
    floor.visible = rain.visible = false; renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, eye); renderer.setRenderTarget(null); floor.visible = true; rain.visible = !still;
  };

  /* camera: the sign, around the corner, in through the middle window */
  const V = (x, y, z) => new Vector3(x, y, z); let path, aim, wide;
  const plan = aspect => {
    wide = aspect > 1; camera.fov = wide ? 36 : 52; const half = Math.tan(camera.fov * Math.PI / 360), full = wide ? Math.min(2.75 / 2 / half, mid / 2 / half / aspect) : mid / 2 / half / aspect * 1.08, far = wide ? 8.2 : 9.6;
    path = new CatmullRomCurve3(wide ? [V(4.6, 1.5, 12.6), V(8.2, 1.6, 8.4), V(10.6, 1.9, 0.5), V(far, 2.1, -6.6), V(full + 0.06, 2.225, -7.1)] : [V(3.4, 1.5, 16.6), V(8.4, 1.6, 9.5), V(11.4, 1.9, 1), V(far, 2.1, -6.6), V(full + 0.06, 2.225, -7.1)], false, 'centripetal');
    aim = new CatmullRomCurve3(wide ? [V(-4.55, 2.95, 0), V(-1.6, 2.7, -0.6), V(0, 2.3, -4.6), V(0, 2.15, -7), V(0, 2.225, -7.1)] : [V(-2.95, 1.0, 0), V(-1.4, 1.9, -0.6), V(0, 1.9, -4.6), V(0, 2.1, -7), V(0, 2.225, -7.1)], false, 'centripetal');
  };
  const size = (w, h, ratio) => { renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); target.setSize(Math.round(w * ratio * (phone ? 0.4 : 0.5)), Math.round(h * ratio * (phone ? 0.4 : 0.5))); camera.aspect = w / h; plan(w / h); camera.updateProjectionMatrix(); };
  let flick = 1, since = 9; const ease = x => x * x * (3 - 2 * x);
  const draw = (p, time, dt = 0.016, mx = 0, my = 0) => {
    since += dt; flick = since < 1.1 ? (Math.sin(since * 71) * Math.sin(since * 43) > -0.1 + since * -0.9 ? 1 : 0.12) : 0.97 + 0.03 * Math.sin(time * 9) * Math.sin(time * 3.1);
    neonMat.opacity = flick; halo.material.opacity = 0.34 * flick; glow[0].intensity = 26 * flick; glow[1].intensity = glow[2].intensity = 16 * flick; uni.neon.value = flick; uni.t.value = rain.material.uniforms.t.value = time;
    const k = Math.min(1, Math.max(0, p)), s = path.getPoint(ease(k) * 0.35 + k * 0.65), l = aim.getPoint(ease(k) * 0.35 + k * 0.65), calm = 1 - k; camera.position.copy(s); camera.position.x += mx * 0.55 * calm; camera.position.y += my * 0.22 * calm + Math.sin(time * 0.5) * 0.03 * calm; camera.lookAt(l); camera.updateMatrixWorld();
    reflect(); renderer.render(scene, camera);
  };
  const set = (text, spark = true) => { write(text); if (spark) since = 0; };
  set(name, false);
  const corners = () => [[-3.3, 1.135], [3.3, 1.135], [3.3, -1.135], [-3.3, -1.135]].map(([x, y]) => { const v = sign.localToWorld(V(x, y, 0)).project(camera); return [(v.x + 1) * 50, (1 - v.y) * 50]; });
  return { size, draw, set, films, corners, bare: () => { sign.visible = false; }, dispose: () => { target.dispose(); renderer.dispose(); renderer.forceContextLoss(); } };
}
