import { openFilm, Board } from './film.js';
import { smoke } from './smoke.js';
import { Crowd } from './crowd.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = matchMedia('(max-width:760px),(orientation:portrait) and (max-width:1100px)'); // same as in styles.css
const keep = phone.matches ? 14 : 26;
const data = JSON.parse($('#data').textContent);
const progress = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };
const parts = []; // everything that moves: { tick(dt) }
const near = (el, go) => { const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { o.disconnect(); go(); } }, { rootMargin: '150% 0px' }); o.observe(el); };

/* ---------- open now? always in Rochester time ---------- */
{
  const HOURS = data.hours; // [open, close] per weekday, Sunday first
  const day = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const say = h => (h > 12 ? h - 12 : h) + (h >= 12 ? ' PM' : ' AM');
  const tell = () => {
    const f = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'long', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
    const d = day.indexOf(f.weekday), now = +f.hour + f.minute / 60, [o, c] = HOURS[d], open = now >= o && now < c;
    const next = now < o ? 'today' : day[(d + 1) % 7];
    $$('[data-open]').forEach(e => { e.textContent = open ? `Open now until ${say(c)}` : `Closed now. Opens ${next} at ${say(now < o ? o : HOURS[(d + 1) % 7][0])}`; });
    $$('[data-day]').forEach(e => e.classList.toggle('today', e.dataset.day.split(',').includes(String(d))));
  };
  tell(); setInterval(tell, 30000);
}

/* ---------- the potato: lands, spins, comes apart, joins the line-up ---------- */
async function potato() {
  const stage = $('.stage'), pin = $('.pin'), hero = $('.hero'), chooser = $('.chooser'), wall = $('.wall'), tags = $$('.tag'), title = $('h1');
  root.classList.add('live');
  const open = await openFilm('open', keep), first = await open.load(0);
  if (!first) throw new Error('no frames');
  const board = new Board($('#potato')), fog = still ? null : smoke($('#smoke1'), { strength: 0.42 }); if (fog) parts.push(fog);
  let turn, pick, p = progress(stage), angle = 0, spin = 0, grab = null, intro = still || p > 0.02 ? 0 : 1, wait = 0;
  let cur = { name: 'famous-pork', t: 1 }, old = null;
  open.onload = () => { board.dirty = true; };
  openFilm('turn', keep).then(f => { turn = f; f.onload = open.onload; });
  near(stage, () => openFilm('pick', 9).then(f => { pick = f; f.frames.forEach((_, i) => f.load(i)); f.onload = open.onload; }));

  const shut = open.frames[0], wide = open.frames[open.last];
  const SIZE = { famous: 1, golden: 1, monster: 1.14 };
  const place = (f, cx, bottom, s) => [cx - (f.x + f.w / 2) * s, bottom - (f.y + f.h) * s, s];
  const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

  const draw = () => {
    const { w, h, ctx } = board, tall = phone.matches;
    const apart = smooth(0.07, 0.36, p) * (1 - smooth(0.52, 0.66, p)), line = smooth(0.6, 0.76, p);
    const panel = tall ? chooser.offsetHeight : 0, floor = tall ? h - panel - 18 : h * 0.8;
    // three places to stand: under the title, spread out, on the line-up wall
    const s0 = Math.min((tall ? 1.0 : 0.56) * w, h * (tall ? 0.62 : 0.92)) / shut.w;
    const a = place(shut, w / 2, tall ? h * 0.765 : h - 52, s0);
    const s1 = Math.min(h * 0.94 / wide.h, w * (tall ? 0.72 : 0.6) / wide.w), b = [w * (tall ? 0.36 : 0.5) - (wide.x + wide.w / 2) * s1, h * 0.5 - (wide.y + wide.h / 2) * s1, s1];
    const tallest = pick ? Math.max(...pick.frames.map(f => f.h)) * SIZE.monster : shut.h * 1.35;
    const s2 = Math.min((tall ? 0.78 : 0.42) * w / (shut.w * 1.12), (floor - 26) / tallest), c = place(shut, w * (tall ? 0.44 : 0.33), floor, s2);
    const at = mix(mix(a, b, apart), c, line);
    board.clear();
    // soft shadow on the ground
    const g = (1 - apart) * (1 - intro), sx = at[0] + (shut.x + shut.w / 2) * at[2], sy = at[1] + (shut.y + shut.h) * at[2], sr = shut.w * at[2] * 0.42;
    if (g > 0.02) { ctx.save(); ctx.translate(sx, sy - sr * 0.05); ctx.scale(1, 0.13); const q = ctx.createRadialGradient(0, 0, 0, 0, 0, sr); q.addColorStop(0, `rgba(38,6,2,${0.6 * g})`); q.addColorStop(0.55, `rgba(38,6,2,${0.3 * g})`); q.addColorStop(1, 'rgba(38,6,2,0)'); ctx.fillStyle = q; ctx.fillRect(-sr, -sr, sr * 2, sr * 2); ctx.restore(); }

    if (line > 0.98 && pick) {
      const one = (it, dx, tilt) => { const i = pick.frames.findIndex(f => f.name === it.name); if (i < 0 || !pick.ready.has(i)) return false; const f = pick.frames[i], s = s2 * SIZE[it.name.split('-')[0]], [x, y] = place({ ...f, x: shut.x, w: shut.w }, w * (tall ? 0.44 : 0.33), floor, s); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w * (tall ? 1 : 0.6), h); ctx.clip(); ctx.translate(dx + w * 0.33, floor); ctx.rotate(tilt); ctx.translate(-w * 0.33, -floor); pick.draw(ctx, i, x, y, s); ctx.restore(); return true; };
      const e = 1 - (1 - cur.t) ** 3, W = w * (tall ? 1 : 0.66);
      if (old && cur.t < 1) one(old, -e * W, -0.12 * Math.sin(e * 3.14));
      if (!one(cur, (1 - e) * W, 0.1 * (1 - e)) && !old) open.draw(ctx, 0, ...at);
    } else if (turn && Math.abs(angle) > 0.4 && apart < 0.02 && intro === 0) { if (!turn.draw(ctx, angle, ...at)) open.draw(ctx, 0, ...at); }
    else open.draw(ctx, (intro > 0 ? intro : apart) * open.last, ...(intro > 0 ? mix(a, b, smooth(0, 1, intro) * 0.55) : at));

    // page parts that follow the potato
    const h0 = 1 - smooth(0.03, 0.12, p);
    hero.style.opacity = h0; hero.inert = h0 < 0.4; title.style.transform = `translateY(${-p * h * 1.1 + (intro > 0 ? 0 : 0)}px)`;
    pin.style.setProperty('--tin-k', smooth(0.6, 0.7, p)); wall.style.opacity = line; chooser.style.opacity = smooth(0.68, 0.78, p); chooser.inert = p < 0.72;
    if (fog) $('#smoke1').style.opacity = 1 - smooth(0.5, 0.62, p);
    pin.style.setProperty('--floor', floor + 'px');
    $$('li', wall).forEach(li => { const f = pick?.frames.find(f => f.name === li.dataset.size + '-pork'); li.style.setProperty('--h', (f ? f.h : shut.h) * s2 * SIZE[li.dataset.size] + 'px'); });
    const show = smooth(0.8, 1, apart) * (p < 0.6 ? 1 : 0), spots = wide.at;
    // labels keep their distance from each other
    const ys = tags.map(t => at[1] + spots[t.dataset.layer][1] * open.h * at[2]), step = tall ? 1 : 2;
    if (show > 0.01) for (let i = tags.length - 1 - step; i >= 0; i--) ys[i] = Math.min(ys[i], ys[i + step] - (tags[i].offsetHeight + tags[i + step].offsetHeight) / 2 - 8);
    tags.forEach((t, i) => {
      t.style.opacity = show; if (show < 0.01) return;
      const [u] = spots[t.dataset.layer], left = !tall && i % 2 === 1, x = at[0] + u * open.w * at[2], y = ys[i];
      const reach = wide.w * at[2] / 2, mid = at[0] + (wide.x + wide.w / 2) * at[2], edge = tall ? w * 0.72 : mid + (left ? -1 : 1) * (reach + w * 0.05);
      const from = left ? mid - reach * 0.62 : Math.max(x, mid + reach * 0.5);
      t.classList.toggle('left', left); t.style.transform = `translate(${edge}px, calc(${y}px - 50%))`; t.style.setProperty('--line', Math.max(0, Math.abs(edge - from) - 10) + 'px');
    });
  };

  // spin it with a finger or the mouse
  pin.addEventListener('pointerdown', e => { if (p < 0.05 && !e.target.closest('a,button,label')) { grab = e.clientX; spin = 0; pin.classList.add('grab'); } });
  addEventListener('pointermove', e => { if (grab === null) return; const d = (e.clientX - grab) / board.w * 26; grab = e.clientX; angle += d; spin = d * 40; board.dirty = true; }, { passive: true });
  const drop = () => { grab = null; pin.classList.remove('grab'); }; addEventListener('pointerup', drop); addEventListener('pointercancel', drop);

  // pick a size and a meat
  const form = $('#pick'), put = () => {
    const size = form.elements.size.value, meat = form.elements.meat.value, it = data.potatoes[size], name = `${size}-${meat}`;
    $('#price').textContent = '$' + it.price; $('#about').textContent = it.text;
    $$('li', wall).forEach(li => li.classList.toggle('on', li.dataset.size === size));
    if (name !== cur.name) { old = cur; cur = { name, t: still ? 1 : 0 }; board.dirty = true; }
  };
  form.addEventListener('change', put); put();

  if (intro) { for (let i = open.last; i > open.last - 6; i--) open.load(i); }
  parts.push({ tick(dt) {
    const to = progress(stage), was = p; p += (to - p) * (still ? 1 : 1 - Math.exp(-dt * 9)); if (Math.abs(to - p) < 1e-5) p = to;
    if (intro > 0) {
      wait += dt; if (wait > 0.35) intro = Math.max(0, intro - dt * lerp(0.75, 2.1, 1 - intro)); board.dirty = true;
      if (intro === 0) { title.classList.add('thud'); fog && fog.puff(); }
    }
    if (cur.t < 1) { cur.t = Math.min(1, cur.t + dt * 1.9); board.dirty = true; }
    if (grab === null && angle) {
      const n = turn?.frames.length ?? 36;
      if (p > 0.03) { const home = Math.round(angle / n) * n; angle += (home - angle) * (1 - Math.exp(-dt * 10)); if (Math.abs(home - angle) < 0.3) angle = 0; spin = 0; board.dirty = true; }
      else if (Math.abs(spin) > 0.2) { angle += spin * dt; spin *= Math.exp(-dt * 2.4); board.dirty = true; }
    }
    if (p !== was || board.dirty) { board.dirty = false; draw(); }
  } });
}

/* ---------- a film that follows the scroll ---------- */
async function scrub(name, box, canvas, fitTo, after, zoom) {
  const film = await openFilm(name, keep), board = new Board(canvas); let p = progress(box);
  await film.load(0); film.onload = () => { board.dirty = true; };
  const l = Math.min(...film.frames.map(f => f.x)), t = Math.min(...film.frames.map(f => f.y)), r = Math.max(...film.frames.map(f => f.x + f.w)), b = Math.max(...film.frames.map(f => f.y + f.h));
  const end = film.frames[film.last];
  parts.push({ tick(dt) {
    const to = progress(box), was = p; p += (to - p) * (still ? 1 : 1 - Math.exp(-dt * 9)); if (Math.abs(to - p) < 1e-5) p = to;
    if (p === was && !board.dirty) return; board.dirty = false;
    // frame everything while it is apart, then move in on the finished dish
    const k = fitTo(p) * film.last, e = zoom ? smooth(0, 1, k / film.last) : 0, L = lerp(l, end.x - end.w * 0.05, e), R = lerp(r, end.x + end.w * 1.05, e), T = lerp(t, end.y - end.h * 0.08, e), B = lerp(b, end.y + end.h * 1.08, e);
    const s = Math.min(board.w / (R - L), board.h / (B - T)) * 0.98, x = board.w / 2 - (L + R) / 2 * s, y = board.h / 2 - (T + B) / 2 * s;
    board.clear(); film.draw(board.ctx, k, x, y, s); after?.(film.frames[Math.round(k)], u => [x + u[0] * film.w * s, y + u[1] * film.h * s], p);
  } });
}

const layers = $$('.layers li');
const stackStart = () => {
  if (!still) { const f = smoke($('#smoke2'), { strength: 0.3, color: [0.9, 0.78, 0.68] }); f && parts.push(f); }
  return scrub('stack', $('.stack-pin'), $('#stack'), p => clamp(p / 0.82), (_, __, p) => layers.forEach((li, i, a) => li.classList.toggle('on', p > 0.1 + (a.length - 1 - i) * 0.12)), true);
};
const trayStart = () => {
  const ring = $('.ring'), buttons = $$('.picks button'); let on = null, map = null, fr = null;
  const show = () => { buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.spot === on)); ring.classList.toggle('on', !!on); if (on && fr) { const [x, y] = map(fr.at[on]); ring.style.transform = `translate(${x}px, ${y}px)`; } };
  const choose = s => { on = s; show(); };
  buttons.forEach(b => { b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') choose(b.dataset.spot); }); b.addEventListener('focus', () => choose(b.dataset.spot)); b.addEventListener('click', () => choose(b.dataset.spot)); });
  $('#tray').addEventListener('pointerdown', e => { if (!fr) return; const c = $('#tray').getBoundingClientRect(); let best = null, d = 1e9; buttons.forEach(b => { const [x, y] = map(fr.at[b.dataset.spot]), q = Math.hypot(x - e.clientX + c.left, y - e.clientY + c.top); if (q < d) { d = q; best = b.dataset.spot; } }); choose(best); });
  return scrub('tray', $('.tray'), $('#tray'), p => p, (f, m) => { fr = f; map = m; show(); });
};

/* ---------- catering ---------- */
let crowd = null;
const range = $('#guests'), out = $('#count'), call = $('#cater-call');
// The slider feels even from 10 to 1,500: small parties get as much travel as big ones.
const guests = () => { const v = 10 * Math.pow(150, range.value / 100); return v < 100 ? Math.round(v / 5) * 5 : v < 500 ? Math.round(v / 10) * 10 : Math.round(v / 50) * 50; };
const count = () => { const n = guests(), s = n.toLocaleString('en-US'); out.textContent = s; call.textContent = `Call about ${s} people`; range.setAttribute('aria-valuetext', `${n} people`); range.style.setProperty('--v', range.value + '%'); crowd?.set(n); };
range.addEventListener('input', count); count();
const crowdStart = async () => {
  const film = await openFilm('crowd', 8), img = new Image(); img.src = data.cloth; await img.decode();
  crowd = new Crowd($('#crowd'), img, film, still); const ui = $('.cater-ui');
  crowd.pad = () => phone.matches ? 0 : clamp((ui.offsetHeight + 40) / crowd.board.h, 0, 0.45);
  crowd.set(guests()); let on = false; new IntersectionObserver(e => { on = e[0].isIntersecting; }).observe($('#crowd')); parts.push({ tick(dt) { if (on) crowd.tick(dt); } });
};

const off = why => e => { console.warn(why, e); };
if (window.createImageBitmap && window.ResizeObserver) {
  potato().catch(e => { off('potato')(e); root.classList.remove('live'); });
  near($('.tray'), () => trayStart().catch(off('tray'))); near($('.stack'), () => stackStart().catch(off('stack'))); near($('.catering'), () => crowdStart().catch(off('crowd')));
}

let last = performance.now();
const loop = t => { const dt = Math.min(0.05, (t - last) / 1000); last = t; for (const x of parts) x.tick(dt); requestAnimationFrame(loop); };
requestAnimationFrame(loop);

/* ---------- the neon in the window flickers on ---------- */
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { e[0].target.classList.add('lit'); o.disconnect(); } }, { threshold: 1 }).observe($('.neon'));

/* ---------- the two tin signs swing when you scroll ---------- */
if (!still) {
  const signs = $$('.sign'); let y = scrollY, v = 0, a = 0, on = false;
  new IntersectionObserver(e => { on = e.some(x => x.isIntersecting); }).observe($('.signs'));
  parts.push({ tick() { const n = scrollY; v += (n - y) * 0.012 - a * 0.045; y = n; v *= 0.955; a = clamp(a + v * 0.5, -9, 9); if (on) signs.forEach((s, i) => { s.style.transform = `rotateX(${a}deg) rotateZ(${a * (i ? -0.05 : 0.05)}deg)`; }); } });
}
