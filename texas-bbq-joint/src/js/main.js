import { phone, PotatoScene, StackScene, CrowdScene, TALL } from './scenes.js';
import { clamp, smooth } from './kit.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 760px)').matches || (navigator.hardwareConcurrency || 8) <= 4;
const data = JSON.parse($('#data').textContent);

/* ---------- open now? always in Rochester time ---------- */
{
  const HOURS = data.hours; // [open, close] per weekday, Sunday first
  const day = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const say = h => (h > 12 ? h - 12 : h) + (h >= 12 ? ' PM' : ' AM');
  const tell = () => {
    const f = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'long', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
    const d = day.indexOf(f.weekday), now = +f.hour + f.minute / 60, [o, c] = HOURS[d], open = now >= o && now < c;
    const next = now < o ? 'today' : day[(d + 1) % 7];
    $$('[data-open]').forEach(e => { e.textContent = open ? `Open now until ${say(c)}` : `Closed now. Opens ${next} at ${say(now < o ? o : HOURS[(d + 1) % 7][0])}`; e.classList.toggle('is-open', open); });
    $$('[data-day]').forEach(e => e.classList.toggle('today', e.dataset.day.split(',').includes(String(d))));
  };
  tell(); setInterval(tell, 30000);
}

/* ---------- 3D ---------- */
const scenes = [];
const make = (K, sel) => { try { const s = new K($(sel), { small, still }); scenes.push(s); return s; } catch (e) { console.warn('3D off:', e.message); return null; } };

const stage = $('.stage'), pin = $('.pin'), chooser = $('.chooser'), hero = $('.hero');
const progress = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };

const potato = make(PotatoScene, '#potato');
if (!potato) document.documentElement.classList.add('no3d');

const tags = $$('.tag');
if (potato) {
  document.documentElement.classList.add('live');
  potato.drag(pin);

  // The line-up wall: each line is the real height of that potato.
  potato.onfit = (f, u) => {
    pin.style.setProperty('--floor', f.y * potato.h + 'px');
    $$('.wall li').forEach(li => li.style.setProperty('--h', TALL[li.dataset.size] * u + 'px'));
  };
  potato.panel = () => chooser.offsetHeight;
  potato.fit();

  potato.onframe = open => {
    const p = potato.p, show = smooth(0.62, 0.98, open);
    pin.style.setProperty('--tin-k', smooth(0.62, 0.74, p));
    const h = 1 - smooth(0.04, 0.16, p), c = smooth(0.7, 0.8, p);
    hero.style.opacity = h; hero.style.transform = `translateY(${(1 - h) * -40}px)`; hero.inert = h < 0.4;
    chooser.style.opacity = c; chooser.inert = c < 0.4;
    $('.wall').style.opacity = c;
    const tall = phone.matches;
    tags.forEach((t, i) => {
      const left = !tall && i % 2 === 1, s = potato.spot(t.dataset.layer, left ? -1 : 1);
      if (!s) return;
      const edge = tall ? potato.w * 0.67 : left ? potato.w * 0.5 - Math.min(potato.w * 0.24, 400) : potato.w * 0.5 + Math.min(potato.w * 0.24, 400);
      t.style.opacity = show;
      t.classList.toggle('left', left);
      t.style.transform = `translate(${edge}px, ${s.y}px)`;
      t.style.setProperty('--line', Math.max(0, Math.abs(edge - s.x) - 10) + 'px');
    });
  };
}

const stackBox = $('.stack-pin'), stack = make(StackScene, '#stack');
if (stack) stack.drag($('#stack'));

const crowd = make(CrowdScene, '#crowd');
{
  const range = $('#guests'), out = $('#count'), call = $('#cater-call');
  // Slider feels even from 10 to 1,500: small parties get as much travel as big ones.
  const value = () => { const v = 10 * Math.pow(150, range.value / 100); return v < 100 ? Math.round(v / 5) * 5 : v < 500 ? Math.round(v / 10) * 10 : Math.round(v / 50) * 50; };
  const put = () => { const n = value(); out.textContent = n.toLocaleString('en-US'); call.textContent = `Call about ${n.toLocaleString('en-US')} people`; range.setAttribute('aria-valuetext', `${n} people`); range.style.setProperty('--v', range.value + '%'); crowd?.set(n); };
  range.addEventListener('input', put); put();
}

/* ---------- choose your outlaw ---------- */
{
  const form = $('#pick'), price = $('#price'), about = $('#about');
  const put = () => {
    const size = form.elements.size.value, meat = form.elements.meat.value, it = data.potatoes[size];
    price.textContent = '$' + it.price; about.textContent = it.text;
    $$('.wall li').forEach(li => li.classList.toggle('on', li.dataset.size === size));
    potato?.use(size, meat);
  };
  form.addEventListener('change', put); put();
}

/* ---------- loop ---------- */
const onScroll = () => {
  if (potato) potato.pTo = progress(stage);
  if (stack) { stack.pTo = progress(stackBox); }
  const pn = progress(stackBox);
  $$('.layers li').forEach((li, i, all) => li.classList.toggle('on', pn > 0.12 + (all.length - 1 - i) * 0.1));
};
addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); onScroll();
if (potato && scrollY > 10) { potato.p = potato.pTo; potato.drop = 0; }

let last = performance.now();
const loop = t => { const dt = Math.min(0.05, (t - last) / 1000); last = t; scenes.forEach(s => s.tick(dt)); requestAnimationFrame(loop); };
requestAnimationFrame(loop);

/* ---------- the two tin signs swing when you scroll ---------- */
if (!still) {
  const signs = $$('.sign'); let y = scrollY, v = 0, a = 0, on = false;
  new IntersectionObserver(e => { on = e.some(x => x.isIntersecting); }).observe($('.signs'));
  const swing = () => { const n = scrollY; v += (n - y) * 0.012 - a * 0.045; y = n; v *= 0.955; a = clamp(a + v * 0.5, -9, 9); if (on) signs.forEach((s, i) => { s.style.transform = `rotateX(${a}deg) rotateZ(${a * (i ? -0.05 : 0.05)}deg)`; }); requestAnimationFrame(swing); };
  swing();
}
