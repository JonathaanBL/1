import { scene, photo, lighten } from './relief.js';
import { smoke } from './smoke.js';
import { Crowd } from './crowd.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = matchMedia('(max-width:600px),(orientation:portrait) and (max-width:1100px)'); // same as in styles.css
const data = JSON.parse($('#data').textContent);
const progress = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };
const parts = []; // everything that moves: { tick(dt) }
const near = (el, go, margin = '80% 0px') => { const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { o.disconnect(); go(); } }, { rootMargin: margin }); o.observe(el); };

/* ---------- open now? always in Rochester time ---------- */
{
  const HOURS = data.hours; // [open, close] per weekday, Sunday first
  const day = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const say = h => (h > 12 ? h - 12 : h) + (h >= 12 ? ' PM' : ' AM');
  // Days when most kitchens change their hours: the page says to call instead of guessing.
  const holiday = t => { const f = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', month: 'numeric', day: 'numeric' }).formatToParts(t).map(x => [x.type, x.value])), d = +f.day; return ['1/1', '7/4', '12/24', '12/25', '12/31'].includes(f.month + '/' + d) || (f.month === '11' && f.weekday === 'Thu' && d > 21 && d < 29); };
  const tell = () => {
    const f = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'long', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
    const d = day.indexOf(f.weekday), now = +f.hour + f.minute / 60, [o, c] = HOURS[d], open = now >= o && now < c;
    const next = now < o ? 'today' : day[(d + 1) % 7];
    const soon = holiday(new Date()) ? 'today' : now >= c && holiday(new Date(Date.now() + 864e5)) ? 'tomorrow' : '';
    $$('[data-open]').forEach(e => { e.textContent = soon ? `Holiday hours ${soon}. Call first.` : open ? `Open now until ${say(c)}` : `Closed now. Opens ${next} at ${say(now < o ? o : HOURS[(d + 1) % 7][0])}`; });
    $$('[data-day]').forEach(e => e.classList.toggle('today', e.dataset.day.split(',').includes(String(d))));
  };
  tell(); setInterval(tell, 30000);
}

/* ---------- everything leans towards the pointer, or sways a little on a phone ---------- */
const lean = { x: 0, y: 0, tx: 0, ty: 0, t: 0, mouse: false };
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { lean.mouse = true; lean.tx = e.clientX / innerWidth * 2 - 1; lean.ty = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
if (!still) parts.push({ tick(dt) {
  lean.t += dt; const k = 1 - Math.exp(-dt * 4), x = lean.mouse ? lean.tx : Math.sin(lean.t * 0.8) * 0.75, y = lean.mouse ? lean.ty : Math.cos(lean.t * 0.62) * 0.5; lean.x += (x - lean.x) * k; lean.y += (y - lean.y) * k;
} });
/* ---------- each animation plays by itself, over and over, with a small pause button in its corner ----------
   length: seconds. loop: where it goes back to, on a frame identical to the last one. calm: the frame shown to people who asked for less motion. */
function player(button, watch, { length, loop = 0, calm }) {
  let seen_ = false, held = still, shown = null;
  const f = { t: still ? calm : 0, playing: false, dirty: true, away: false, wait: 0, name: button.dataset.name,
    // starts when it comes into view and waits when it leaves
    tick(dt) {
      f.playing = seen_ && !f.away && !held;
      if (f.playing) { if (f.wait > 0) f.wait -= dt; else { f.t += dt; if (f.t >= length) f.t += loop - length; f.dirty = true; } }
      if (shown !== held) { shown = held; button.setAttribute('aria-label', `${held ? 'Play' : 'Pause'} ${f.name}`); button.classList.toggle('held', held); }
      button.style.setProperty('--v', clamp((f.t - loop) / (length - loop)) * 360 + 'deg');
    } };
  button.addEventListener('click', () => { held = !held; f.wait = 0; }); f.hold = x => { held = x; };
  new IntersectionObserver(e => { seen_ = e[e.length - 1].isIntersecting; }, { threshold: 0.4 }).observe(watch); return f;
}
const seen = el => { const s = { on: false }; new IntersectionObserver(e => { s.on = e[e.length - 1].isIntersecting; }).observe(el); return s; };
const pause = ms => new Promise(r => setTimeout(r, ms));

/* ---------- the potato: drops in layer by layer, comes apart, joins the line-up ---------- */
const LAYERS = ['potato', 'butter', 'cheese', 'cream', 'bacon', 'meat']; // from the bottom up
const HOME = { potato: 1027, butter: 900, cheese: 832, cream: 752, bacon: 700, meat: 432 }; // height of each one inside the finished potato
const GROW = 1.905, MIDDLE = 1035; // the layers were photographed smaller than the finished potato
const SIZE = { famous: 1, golden: 1.13, monster: 1.41 };
async function potato() {
  const stage = $('.stage'), pin = $('.pin'), hero = $('.hero'), chooser = $('.chooser'), wall = $('.wall'), tags = $$('.tag'), title = $('h1');
  root.classList.add('live');
  const strip = $('.proposal').offsetHeight; pin.style.setProperty('--strip', strip + 'px'); // the notice above the header pushes the first screen down
  // Where the finished potato stands under the title. A light picture holds its place until the real one arrives.
  const stand = (w, h, o) => { const y = pin.getBoundingClientRect().top, tall = phone.matches, base = tall ? Math.min(h * 0.765, $('.facts').getBoundingClientRect().top - y - 16) : h - 46 - strip; return { base, s: Math.min((tall ? 1 : 0.56) * w / o.w, tall ? (base - (title.offsetTop + title.offsetHeight) * 0.94) / o.h : h * 0.92 / o.w) }; };
  const poster = $('.poster'), size = JSON.parse($('#food').textContent).famous, at = stand(pin.clientWidth, pin.clientHeight, size); Object.assign(poster.style, { width: size.w * at.s + 'px', left: pin.clientWidth / 2 - size.w * at.s / 2 + 'px', top: at.base - size.h * at.s + 'px' });
  const view = scene($('#potato')), t0 = performance.now(), [whole, shade] = await Promise.all([view.load('famous'), view.load('shadow')]);
  const got = Promise.all(LAYERS.map(n => view.load('open-' + n))); let open = null; got.then(a => { open = a; view.dirty = true; }).catch(() => {});
  // On a slow connection the finished potato is simply there, without waiting for its entrance.
  await Promise.race([got.catch(() => {}), pause(Math.max(0, 900 - performance.now() + t0))]);
  const fog = still ? null : smoke($('#smoke1'), { strength: 0.3 }); if (fog) parts.push(fog);
  const sizes = { famous: whole }; for (const n of ['golden', 'monster']) near($('.jump'), () => view.load(n).then(p => { sizes[n] = p; }).catch(() => {}), '-5% 0px'); // the other sizes load once someone starts scrolling
  let p = progress(stage), grab = null, yaw = 0, pull = 0, tilt = 0, lift = 0, was = 0, cur = { name: 'famous', t: 1 }, old = null; const on = seen(pin);
  const DROP = 1.75, film = player($('.pin .player'), pin, { length: 12.6, loop: 1.8, calm: 2.3 }); if (!still && !open) film.t = DROP; // seconds until the last layer lands

  let room = '', spot0 = null; // measured once per screen size
  const draw = () => {
    const { w, h } = view, tall = phone.matches; if (room !== w + 'x' + h) { room = w + 'x' + h; spot0 = stand(w, h, whole); }
    const intro = open ? film.t : 9, apart = open ? smooth(2.9, 4.8, film.t) * (1 - smooth(9, 10.7, film.t)) * (1 - smooth(0, 0.3, p)) : 0, line = smooth(0.08, 0.8, p);
    const base = spot0.base, free = h - strip - (tall ? 70 : 20);
    const panel = tall ? chooser.offsetHeight : 0, floor = tall ? h - panel - 18 : h * 0.8, turn = [lean.x * 0.2 + yaw, -lean.y * 0.1 + tilt, 0];
    // two places to stand: under the title, and on the line-up wall
    const s0 = spot0.s, s2 = Math.min((tall ? 0.78 : 0.42) * w / whole.w / 1.08, (floor - 26) / (whole.h * 1.38));
    const s = lerp(s0, s2, line), cx = lerp(w / 2, w * (tall ? 0.44 : 0.33), line), foot = lerp(base, floor, line);
    view.clear(); poster.hidden = true;
    const land = intro < DROP, ground = (1 - apart) * (land ? smooth(0.1, 0.5, intro) : 1), sw = whole.w * s * 1.06;
    view.draw(shade, cx - sw / 2, foot - sw * 0.085, sw, sw * 0.13, { alpha: ground });

    const spot = {};
    if (open && (apart > 0 || land)) {
      const U = { x: 656, y: 8, w: 1206, h: 1421 }, s1 = Math.min(free * 0.95 / U.h, w * (tall ? 0.66 : 0.6) / U.w), ox = w * (tall ? 0.355 : 0.5) - (U.x + U.w / 2) * s1, oy = free * 0.51 - (U.y + U.h / 2) * s1, mid = open[0].x + open[0].w / 2;
      open.forEach((l, i) => {
        const t = smooth(0.0 + (5 - i) * 0.05, 0.75 + (5 - i) * 0.05, apart), k = lerp(s * GROW * 0.93, s1, t), lx = l.x + l.w / 2, ly = l.y + l.h / 2;
        let x = lerp(cx - whole.w * s / 2 + (MIDDLE + (lx - mid) * GROW * 0.93) * s, ox + lx * s1, t), y = lerp(foot + (HOME[LAYERS[i]] - whole.h) * s, oy + ly * s1, t), roll = 0, alpha = 1, bob = 0;
        if (land) { const a = clamp((intro - 0.15 - i * 0.2) / 0.42), q = a * a; y -= (1 - q) * h * 1.05; roll = (1 - q) * (i % 2 ? 0.5 : -0.4); if (a >= 1) bob = Math.sin(clamp((intro - 0.57 - i * 0.2) / 0.25) * Math.PI) * 0.05; }
        else alpha = smooth(0, 0.03, apart);
        const W = l.w * k * (1 + bob), H = l.h * k * (1 - bob);
        view.draw(l, x - W / 2, y - H / 2, W, H, { turn: [turn[0] * (1 + t * (i - 2) * 0.12), turn[1] + Math.sin(t * Math.PI) * 0.3 * (i - 2.5) / 2.5 + (land ? roll * 0.6 : 0), roll], alpha });
        spot[LAYERS[i]] = { l: x - W / 2, r: x + W / 2, y };
      });
    }
    // the finished potato covers its layers at both ends of the trick
    const solid = land ? smooth(DROP - 0.16, DROP, intro) : 1 - smooth(0.02, 0.16, apart);
    if (line > 0.98) {
      const e = 1 - (1 - cur.t) ** 3, one = (n, dx, spin, alpha) => { const f = sizes[n]; if (!f) return false; const k = s * SIZE[n]; view.draw(f, cx - f.w * k / 2 + dx, foot - f.h * k, f.w * k, f.h * k, { turn: [turn[0] + spin, turn[1], 0], alpha }); return true; };
      if (old && cur.t < 1) one(old, -e * w * 0.16, -0.9 * e, 1 - smooth(0.1, 0.75, e));
      if (!one(cur.name, (1 - e) * w * 0.16, 0.9 * (1 - e), smooth(0.1, 0.8, e)) && !(old && cur.t < 1)) one('famous', 0, 0, 1);
    } else { const squash = land ? 0 : lift; const other = cur.name !== 'famous' && sizes[cur.name], mix = other ? smooth(0.4, 0.95, line) : 0;
      view.draw(whole, cx - whole.w * s * (1 + squash) / 2, foot - whole.h * s * (1 - squash), whole.w * s * (1 + squash), whole.h * s * (1 - squash), { turn, alpha: solid * (1 - mix ** 3) });
      if (mix > 0) { const k = s * lerp(1, SIZE[cur.name], mix); view.draw(other, cx - other.w * k / 2, foot - other.h * k, other.w * k, other.h * k, { turn, alpha: mix }); } }

    // page parts that follow the potato
    const h0 = 1 - smooth(0, 0.35, p), quiet = h0 * (1 - smooth(0, 0.3, apart)), facts = $('.facts'), bar = $('.pin .player');
    hero.inert = h0 < 0.4; title.style.opacity = facts.style.opacity = quiet; facts.inert = quiet < 0.4; bar.style.opacity = h0; bar.inert = h0 < 0.4; title.style.transform = `translateY(${-p * h * 0.5}px)`;
    pin.style.setProperty('--tin-k', smooth(0.08, 0.72, p)); wall.style.opacity = smooth(0.5, 1, line); chooser.style.opacity = smooth(0.55, 0.9, p); chooser.inert = p < 0.6;
    if (fog) $('#smoke1').style.opacity = 1 - smooth(0.1, 0.5, p);
    pin.style.setProperty('--floor', floor + 'px');
    $$('li', wall).forEach(li => { const n = li.dataset.size; li.style.setProperty('--h', (sizes[n] ?? whole).h * s2 * SIZE[n] + 'px'); });
    // labels keep their distance from each other
    const show = smooth(0.8, 1, apart), ys = tags.map(t => spot[t.dataset.layer]?.y ?? 0), step = tall ? 1 : 2;
    if (show > 0.01) for (let i = tags.length - 1 - step; i >= 0; i--) ys[i] = Math.min(ys[i], ys[i + step] - (tags[i].offsetHeight + tags[i + step].offsetHeight) / 2 - 8);
    const L = Math.min(...Object.values(spot).map(o => o.l)), R = Math.max(...Object.values(spot).map(o => o.r));
    tags.forEach((t, i) => {
      t.style.opacity = show; if (show < 0.01) return;
      const o = spot[t.dataset.layer], left = !tall && i % 2 === 1, edge = tall ? w * 0.72 : left ? Math.max(L - w * 0.03, t.offsetWidth + 20) : Math.min(R + w * 0.03, w - t.offsetWidth - 20);
      t.classList.toggle('left', left); t.style.transform = `translate(${edge}px, calc(${ys[i]}px - 50%))`; t.style.setProperty('--line', Math.max(0, Math.abs(edge - (left ? o.l : o.r)) - 14) + 'px');
    });
  };

  // turn it with a finger or the mouse; it swings back by itself
  pin.addEventListener('pointerdown', e => { if (!e.target.closest('a,button,label,input')) { grab = [e.clientX, e.clientY]; pin.classList.add('grab'); } });
  addEventListener('pointermove', e => { if (!grab) return; yaw = clamp(yaw + (e.clientX - grab[0]) / view.w * 1.6, -0.5, 0.5); tilt = clamp(tilt - (e.clientY - grab[1]) / view.h * 0.6, -0.2, 0.2); grab = [e.clientX, e.clientY]; pull = 0; view.dirty = true; }, { passive: true });
  const drop = () => { grab = null; pin.classList.remove('grab'); }; addEventListener('pointerup', drop); addEventListener('pointercancel', drop);

  // pick a size
  const form = $('#pick'), put = () => {
    const size = form.elements.size.value, it = data.potatoes[size];
    $('#price').textContent = '$' + it.price; $('#about').textContent = it.text; $$('li', wall).forEach(li => li.classList.toggle('on', li.dataset.size === size));
    if (size !== cur.name) { old = cur.name; cur = { name: size, t: still ? 1 : 0 }; view.dirty = true; }
  };
  form.addEventListener('change', put); put();

  parts.push({ tick(dt) {
    const to = progress(stage), p0 = p; p += (to - p) * (still ? 1 : 1 - Math.exp(-dt * 9)); if (Math.abs(to - p) < 1e-5) p = to;
    film.away = p > 0.2; if (film.away && film.t < DROP) { film.t = DROP; film.dirty = true; } film.tick(dt); if (!on.on && p === p0) return;
    if (film.t < was) title.classList.remove('thud');
    if (film.playing && was < DROP && film.t >= DROP) { lift = 0.05; title.classList.add('thud'); fog && fog.puff(); } was = film.t;
    if (lift) { pull += (-lift * 420 - pull * 17) * dt; lift += pull * dt; if (Math.abs(lift) + Math.abs(pull) < 0.002) lift = pull = 0; }
    if (cur.t < 1) cur.t = Math.min(1, cur.t + dt * 1.7);
    if (!grab) { const k = Math.exp(-dt * 3.2); yaw = Math.abs(yaw) < 1e-3 ? 0 : yaw * k; tilt = Math.abs(tilt) < 1e-3 ? 0 : tilt * k; }
    if (!still || p !== p0 || view.dirty || film.dirty) { view.dirty = film.dirty = false; draw(); }
  } });
}

/* ---------- the Smoke Stack builds itself ---------- */
const layers = $$('.layers li');
async function stackStart() {
  if (!still) { const f = smoke($('#smoke2'), { strength: 0.3, color: [0.9, 0.78, 0.68] }); f && parts.push(f); }
  const view = scene($('#stack')), box = $('.stack-in'), on = seen(box), film = player($('.stack .player'), $('.stack-view'), { length: 11.4, calm: 7 }), all = await Promise.all(['base', 'brisket', 'cheese2', 'slaw', 'pork', 'cheese1', 'bun'].map(n => view.load('stack-' + n)));
  const x0 = Math.min(...all.map(l => l.x)), x1 = Math.max(...all.map(l => l.x + l.w)), y0 = Math.min(...all.map(l => l.y)), y1 = Math.max(...all.map(l => l.y + l.h)), W = x1 - x0, H = y1 - y0, GAP = H * 0.17;
  parts.push({ tick(dt) {
    film.tick(dt); if (!on.on || (still && !view.dirty && !film.dirty)) return; view.dirty = film.dirty = false;
    // everything floats apart, lands from the bottom up while the camera moves in, and lifts off again
    const q = clamp((film.t - 0.5) / 5.3) * (1 - smooth(9, 11.2, film.t)), t = all.map((_, i) => i ? smooth(i * 0.1, i * 0.1 + 0.32, q) : 1), up = all.map((_, i) => { let y = 0; for (let k = 1; k <= i; k++) y += GAP * (1 - t[k]); return y; });
    const high = H + up[6], s = Math.min(view.w * 0.9 / W, view.h * 0.95 / high), left = view.w / 2 - W * s / 2, top = view.h / 2 - high * s / 2; view.clear();
    all.forEach((l, i) => view.draw(l, left + (l.x - x0) * s, top + (l.y - y0 + up[6] - up[i]) * s, l.w * s, l.h * s, { turn: [lean.x * 0.17, -lean.y * 0.07 + (1 - t[i]) * 0.16, (1 - t[i]) * (i % 2 ? 0.05 : -0.05)], pivot: t[i] === 1 ? [view.w / 2, top + (H / 2 + up[6]) * s] : undefined }));
    layers.forEach((li, i, a) => li.classList.toggle('on', t[a.length - i] > 0.9));
  } });
}

/* ---------- the kitchen: real footage from the restaurant. The page's own pause button runs it ---------- */
async function pitStart() {
  const box = $('.pit'), pin = $('.pit-pin'), v = $('#pit'), shots = $$('.shots button'), at = shots.map(b => +b.dataset.at), on = seen(box), film = player($('.pit .player'), pin, { length: 14.65, calm: 4 });
  // the single-file version carries the video inside the page
  const inside = $('#pic-pit'); if (inside) v.src = URL.createObjectURL(await (await fetch('data:video/mp4;base64,' + inside.textContent.trim())).blob()); else v.src = phone.matches ? v.dataset.tall : v.dataset.src;
  v.preload = 'auto'; if (still) v.currentTime = 4;
  const fog = still ? null : smoke($('#smoke3'), { strength: 0.16 }); if (fog) parts.push(fog);
  // Some phones refuse to play by themselves (battery saver): then the button shows "play".
  const start = () => v.play().catch(e => { if (e.name === 'NotAllowedError') film.hold(true); });
  $('.pit .player').addEventListener('click', () => { if (v.paused) start(); });
  shots.forEach((b, i) => b.addEventListener('click', () => { v.currentTime = at[i] + 0.01; if (v.paused && !still) { film.hold(false); start(); } }));
  let was = 0, now = -1, p = 0, clock = 0, out = 0;
  parts.push({ tick(dt) {
    film.t = v.currentTime; film.away = p > 0.75; film.tick(0); if (film.playing) { if (v.paused && v.readyState > 1) start(); } else if (!v.paused) v.pause();
    if (!on.on) return; const t = v.currentTime, i = Math.max(0, at.filter(a => t >= a - 0.2).length - 1); if (i !== now) { now = i; shots.forEach((b, k) => b.setAttribute('aria-pressed', k === i)); }
    if (fog && was < 1.7 && t >= 1.7) fog.puff(); was = t;
    // on the way out the smoke fills the screen, and the tray is what comes out of it
    if (still) return;
    // the doors open, the smoke pours out and the title comes through it (the clock brings it in even if the video can't play)
    if (out < 1) { clock += dt; out = Math.max(out, smooth(0.9, 2.6, t), smooth(3.5, 4.5, clock)); pin.style.setProperty('--out', out); }
    const pour = smooth(0.5, 1.5, t) * (1 - smooth(1.9, 3.8, t)) * 0.55, r = box.getBoundingClientRect(), room = r.height - pin.offsetHeight; p = room > 40 ? clamp((pin.getBoundingClientRect().top - r.top) / room) : 0;
    if (fog) fog.more = Math.max(pour, smooth(0, 0.4, p) * 0.9); pin.style.setProperty('--haze', smooth(0.12, 0.5, p)); pin.style.opacity = 1 - smooth(0.36, 0.85, p); pin.style.visibility = p > 0.86 ? 'hidden' : ''; pin.inert = p > 0.45;
  } });
}

/* ---------- the tray: it shows each dish, or point at one ---------- */
async function trayStart() {
  const box = $('.tray'), buttons = $$('.picks button'), names = buttons.map(b => b.dataset.spot), view = scene($('#tray')), on = seen(box), film = player($('.tray .player'), $('.tray-view'), { length: 12.6, loop: 1.6, calm: 1.7 });
  const [tray, shade, ...dishes] = await Promise.all(['tray', 'shadow', ...names.map(n => 'tray-' + n)].map(n => view.load(n))), up = names.map(() => 0);
  let pick = null, auto = null, map = null;
  const choose = n => { pick = n; view.dirty = true; buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.spot === n)); };
  // A dish someone picks stays up for a while, then the tour goes on from there.
  const visit = n => { film.t = 1.81 + names.indexOf(n) * 1.5; film.wait = 5; film.dirty = true; };
  buttons.forEach(b => { const go = () => visit(b.dataset.spot); b.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) go(); }); b.addEventListener('focus', go); b.addEventListener('click', go); });
  view.el.addEventListener('pointerdown', e => { if (!map) return; const c = view.el.getBoundingClientRect(), d = dishes.map(o => { const [x, y, k] = map(o); return Math.hypot((x + o.w * k / 2 - e.clientX + c.left) / o.w, (y + o.h * k / 2 - e.clientY + c.top) / o.h); }); visit(names[d.indexOf(Math.min(...d))]); });
  parts.push({ tick(dt) {
    film.tick(dt); if (!on.on || (still && !view.dirty && !film.dirty)) return; view.dirty = film.dirty = false;
    const i = Math.floor((film.t - 1.8) / 1.5), now = i >= 0 && i < names.length ? names[i] : null; if (now !== auto) { auto = now; choose(now); }
    const e = smooth(-0.3, 1.6, film.t), full = [view.w / 2, view.h / 2], s = Math.min(view.w / tray.w, view.h / tray.h) * lerp(0.82, 0.99, e), ox = full[0] - tray.w * s / 2 - tray.x * s, oy = full[1] - tray.h * s / 2 - tray.y * s;
    map = o => [ox + o.x * s, oy + o.y * s, s]; const turn = [lean.x * 0.1 + (1 - e) * 0.35, -lean.y * 0.06 - (1 - e) * 0.75, (1 - e) * -0.06], any = Math.max(...up), rest = 1 - any * 0.42;
    names.forEach((n, k) => { const d = (n === pick ? 1 : 0) - up[k]; up[k] += d * (still ? 1 : 1 - Math.exp(-dt * 8)); });
    view.clear(); const o = { turn, pivot: full }; view.draw(tray, ...map(tray).slice(0, 2), tray.w * s, tray.h * s, { ...o, dim: rest });
    dishes.map((d, k) => [d, up[k]]).filter(d => d[1] > 0.01).sort((a, b) => a[1] - b[1]).forEach(([d, u]) => {
      const [x, y] = map(d), g = 1 + 0.13 * u, w = d.w * s * g, h = d.h * s * g, X = x + d.w * s / 2, Y = y + d.h * s / 2;
      view.draw(shade, X - w * 0.68, Y - h * 0.45, w * 1.36, h * 1.25, { ...o, alpha: u * 1.0 }); view.draw(d, X - w / 2, Y - h / 2 - 12 * u, w, h, { ...o, lift: 26 * u, base: 0.08, dim: lerp(rest, 1.05, u) });
    });
  } });
}

/* ---------- catering ---------- */
let crowd = null;
const range = $('#guests'), out = $('#count'), call = $('#cater-call');
// The slider feels even from 10 to 1,500: small parties get as much travel as big ones.
const guests = () => { const v = 10 * Math.pow(150, range.value / 100); return v < 100 ? Math.round(v / 5) * 5 : v < 500 ? Math.round(v / 10) * 10 : Math.round(v / 50) * 50; };
const count = () => { const n = guests(), s = n.toLocaleString('en-US'); out.textContent = s; call.textContent = `Call about ${s} people`; range.setAttribute('aria-valuetext', `${n} people`); range.style.setProperty('--v', range.value + '%'); crowd?.set(n); };
range.addEventListener('input', count);
// The ticket writes itself while you fill in the form. Nothing is sent: see README.
const ask = $('#quote'), line = { date: $('#t-date'), food: $('#t-food'), who: $('#t-who') }, today = new Date(); ask.elements.date.min = new Date(today - today.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const request = () => { const e = ask.elements, d = e.date.value && new Date(e.date.value + 'T12:00'), food = [...$$('input:checked', ask)].map(i => i.value); return { guests: `${guests().toLocaleString('en-US')} people`, date: d && !isNaN(d) ? d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) : '', food: food.join(', '), who: [e.who.value.trim(), e.phone.value.trim()].filter(Boolean).join(', ') }; };
const ticket = () => { const r = request(); $('#t-guests').textContent = r.guests; for (const k in line) { line[k].textContent = r[k] || line[k].dataset.empty; line[k].classList.toggle('empty', !r[k]); } $('#copied').textContent = ''; };
ask.addEventListener('input', ticket); range.addEventListener('input', ticket); ask.addEventListener('submit', async e => {
  e.preventDefault(); const r = request(), text = `Catering request\nGuests: ${r.guests}\nDate: ${r.date || 'not set yet'}\nFood: ${r.food || 'not sure yet'}\nContact: ${r.who || 'not given'}`;
  try { await navigator.clipboard.writeText(text); $('#copied').textContent = 'Copied. Paste it in a text or an email.'; } catch { $('#copied').textContent = 'Your browser blocked copying. Read it to us over the phone.'; }
}); count(); ticket();
const crowdStart = async () => {
  const img = new Image(); img.src = data.cloth; await img.decode();
  crowd = new Crowd($('#crowd'), img, await photo('famous'), still); const ui = $('.cater-ui');
  crowd.pad = () => phone.matches ? 0 : clamp((ui.offsetHeight + 40) / crowd.board.h, 0, 0.45);
  crowd.set(guests()); let on = false; new IntersectionObserver(e => { on = e[0].isIntersecting; }).observe($('#crowd')); parts.push({ tick(dt) { if (on) crowd.tick(dt); } });
};

const off = why => e => { console.warn(why, e); };
if (window.ResizeObserver) {
  potato().catch(e => { off('potato')(e); root.classList.remove('live'); });
  near($('.pit'), () => pitStart().catch(e => { $('.pit-pin').style.setProperty('--out', 1); off('kitchen')(e); })); near($('.tray'), () => trayStart().catch(off('tray'))); near($('.stack'), () => stackStart().catch(off('stack'))); near($('.catering'), () => crowdStart().catch(off('crowd')));
}

// Pace check: when half of the recent frames are slower than 22 a second, the page asks for less.
// First the smoke goes and the photos get lighter; if that is not enough, it also draws less often.
let last = performance.now(), slow = 0, skip = 0, late = []; const LIGHT = [() => { for (const c of $$('.smoke')) c.hidden = true; lighten(1.5); }, () => { lighten(1.25); skip = 66; }];
const pace = ms => { if (slow >= LIGHT.length || ms > 1500) return; late.push(ms); if (late.length < 25) return; const mid = [...late].sort((a, b) => a - b)[12]; late = []; if (mid > 45) LIGHT[slow++](); };
document.addEventListener('visibilitychange', () => { late = []; last = performance.now(); });
const loop = t => { if (skip && t - last < skip) return requestAnimationFrame(loop); pace(t - last); const dt = Math.min(skip ? 0.1 : 0.05, (t - last) / 1000); last = t; for (const x of parts) x.tick(dt); requestAnimationFrame(loop); };
requestAnimationFrame(loop);

/* ---------- the neon in the window flickers on ---------- */
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { e[0].target.classList.add('lit'); o.disconnect(); } }, { threshold: 1 }).observe($('.neon'));

/* ---------- the two tin signs swing when you scroll ---------- */
if (!still) {
  const signs = $$('.sign'); let y = scrollY, v = 0, a = 0, on = false;
  new IntersectionObserver(e => { on = e.some(x => x.isIntersecting); }).observe($('.signs'));
  parts.push({ tick() { const n = scrollY; v += (n - y) * 0.012 - a * 0.045; y = n; v *= 0.955; a = clamp(a + v * 0.5, -9, 9); if (on) signs.forEach((s, i) => { s.style.transform = `rotateX(${a}deg) rotateZ(${a * (i ? -0.05 : 0.05)}deg)`; }); } });
}
