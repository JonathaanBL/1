// Esquina Studio: what moves and answers on the page. The 3D corner lives in corner.js and only loads on devices with a graphics card.
{
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const me = document.currentScript, calm = matchMedia('(prefers-reduced-motion: reduce)'), root = document.documentElement;
  const says = JSON.parse($('#says').textContent), stage = $('.stage'), view = $('.view'), still = $('.still'), tube = $('.tube'), word = $('.tube span'), first = word.textContent;
  let corner = null, name = '';

  /* the name on the still picture: laid over the wall with the same perspective as the drawing */
  const place = () => {
    const tall = matchMedia('(orientation: portrait)').matches, w = still.clientWidth, h = still.clientHeight, [a, b, c, d] = JSON.parse(stage.dataset[tall ? 'p' : 'l']).map(([x, y]) => [x * w / 100, y * h / 100]), W = 660, H = 227;
    const dx1 = b[0] - c[0], dx2 = d[0] - c[0], dx3 = a[0] - b[0] + c[0] - d[0], dy1 = b[1] - c[1], dy2 = d[1] - c[1], dy3 = a[1] - b[1] + c[1] - d[1], k = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / k, i = (dx1 * dy3 - dx3 * dy1) / k;
    tube.style.transform = `matrix3d(${[(b[0] - a[0] + g * b[0]) / W, (b[1] - a[1] + g * b[1]) / W, 0, g / W, (d[0] - a[0] + i * d[0]) / H, (d[1] - a[1] + i * d[1]) / H, 0, i / H, 0, 0, 1, 0, a[0], a[1], 0, 1].join()})`;
  };
  const fit = () => { word.style.fontSize = '139px'; const w = word.offsetWidth; if (w > 554) word.style.fontSize = 139 * 554 / w + 'px'; };

  /* one name, everywhere: the neon sign, the three example sites, the buttons and the WhatsApp message */
  const boxes = $$('[data-name]'), asks = $$('[data-sample], [data-ask]'), shops = $$('.after .ms-nav b'), shopNames = shops.map(b => b.textContent);
  asks.forEach(a => { a.words = [...a.childNodes].find(n => n.nodeType === 3); a.plain = [a.words.data, a.href]; });
  const write = from => {
    const has = $('input[name=has]:checked'); if (from) name = from.value.trim().replace(/\s+/g, ' ');
    boxes.forEach(b => { if (b !== from) b.value = from ? from.value : b.value; }); word.textContent = name || first; fit(); corner?.set(name || first);
    shops.forEach((b, i) => { b.textContent = name || shopNames[i]; });
    asks.forEach(a => {
      a.words.data = name ? says.cta.replace('{n}', () => name) : a.plain[0]; if (!name && !has) { a.href = a.plain[1]; return; }
      const u = new URL(a.plain[1]), text = [name ? says.wa.replace('{n}', () => name) : u.searchParams.get('text')]; if (has) text.push(has.value);
      a.href = u.origin + u.pathname + '?text=' + encodeURIComponent(text.join(' '));
    });
  };
  boxes.forEach(b => b.addEventListener('input', () => write(b))); $$('form.name').forEach(f => f.addEventListener('submit', e => { e.preventDefault(); document.activeElement.blur(); }));
  $('.ask').addEventListener('change', e => { if (e.target.type === 'radio') write(); });
  document.fonts.load('139px neon').then(() => { place(); const typed = boxes.find(b => b.value); if (typed) write(typed); else fit(); tube.classList.add('on'); }); addEventListener('resize', place);

  /* films play only while they are on screen */
  const films = new IntersectionObserver(l => l.forEach(({ target: v, isIntersecting }) => { if (!isIntersecting || calm.matches) return v.pause(); if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); }), { threshold: 0.2 });
  $$('video[data-src]').forEach(v => films.observe(v));
  const lit = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { e.target.classList.add('on'); lit.unobserve(e.target); } }), { rootMargin: '0px 0px -15% 0px' }); $$('[data-lit]').forEach(e => lit.observe(e));
  $$('.wipe').forEach(b => b.addEventListener('click', () => b.setAttribute('aria-pressed', b.classList.toggle('on'))));

  /* the WhatsApp button stays away while a main button is in view */
  const float = $('#float'), seen = new Map(), watch = new IntersectionObserver(l => { l.forEach(e => seen.set(e.target, e.isIntersecting)); const show = ![...seen.values()].some(Boolean); float.classList.toggle('show', show); float.setAttribute('aria-hidden', !show); show ? float.removeAttribute('tabindex') : float.setAttribute('tabindex', '-1'); });
  [stage, $('#contacto')].forEach(e => watch.observe(e)); const bar = $('.top'); addEventListener('scroll', () => bar.classList.toggle('solid', scrollY > stage.offsetHeight - innerHeight * 0.6), { passive: true });
  if (location.hash === '#suscripcion') $('.fold').open = true;

  /* 3D: only with a real graphics card, and only if the visitor has not asked for less motion */
  const force = window.__corner3d, card = () => {
    if (force) return true; if (calm.matches || navigator.connection?.saveData) return false; const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }); if (!gl) return false;
    const i = gl.getExtension('WEBGL_debug_renderer_info'), n = String(gl.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); gl.getExtension('WEBGL_lose_context')?.loseContext(); return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(n);
  };
  if (card()) {
    root.classList.add('deep');
    const start = async () => {
      let raf = 0, t0 = 0, last = 0, seenNow = true, p = 0, mx = 0, my = 0, tx = 0, ty = 0, slow = [], ratio = Math.min(devicePixelRatio || 1, innerWidth < 800 ? 1.75 : 1.5), w = 0, h = 0; const canvas = document.createElement('canvas'), phone = innerWidth < 800;
      try {
        const [{ corner: build }] = await Promise.all([import(new URL(me.dataset.corner, location.href)), document.fonts.load('40px neon'), document.fonts.load('600 40px antonio')]);
        corner = build(canvas, { name: name || first, open: stage.dataset.open.toUpperCase(), media: me.dataset.media, software: !!force, phone });
      } catch (e) { root.classList.remove('deep'); return; }
      canvas.setAttribute('aria-hidden', 'true'); still.after(canvas);
      const size = () => { const nw = view.clientWidth, nh = view.clientHeight; if (nw === w && Math.abs(nh - h) < 120 && phone && h) return; w = nw; h = nh; corner.size(w, h, ratio); }; size();
      const goal = () => Math.min(1, Math.max(0, scrollY / (stage.offsetHeight - innerHeight))), acts = $$('.act', view), show = (x, a, b, c, d) => Math.min(1, Math.max(0, (x - a) / (b - a || 1))) * Math.min(1, Math.max(0, (d - x) / (d - c || 1)));
      const words = () => { const o = [show(p, -1, 0, 0.1, 0.24), show(p, -1, 0, 0.02, 0.1), show(p, 0.4, 0.52, 0.72, 0.84), show(p, 0.93, 0.985, 2, 3)]; acts.forEach((a, i) => { a.style.opacity = o[i]; a.style.visibility = o[i] > 0.02 ? 'visible' : 'hidden'; }); view.style.setProperty('--shade', Math.max(o[0], o[2] * 0.6).toFixed(2)); };
      const frame = now => {
        raf = 0; if (!seenNow || document.hidden) { last = 0; return; } t0 ||= now; const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016; if (last && now - last < 250) slow.push(now - last); last = now;
        if (slow.length === 50) { const s = slow.sort((a, b) => a - b)[25]; slow = []; if (s > 24 && ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.72); corner.size(w, h, ratio); } }
        p += (goal() - p) * (1 - Math.exp(-dt * 7)); if (Math.abs(goal() - p) < 0.0004) p = goal(); mx += (tx - mx) * 0.04; my += (ty - my) * 0.04; corner.draw(p, (now - t0) / 1000, dt, mx, my); words(); bar.classList.toggle('away', p > 0.84 && goal() < 1 || p > 0.84 && scrollY < stage.offsetHeight - innerHeight + 40); raf = requestAnimationFrame(frame);
      };
      const go = () => { if (!raf) raf = requestAnimationFrame(frame); }; p = goal();
      new IntersectionObserver(([e]) => { seenNow = e.isIntersecting; corner.films.forEach(v => { if (!seenNow) return v.pause(); if (!v.src) v.src = v.dataset.file; v.play().catch(() => {}); }); if (seenNow) go(); }).observe(view);
      document.addEventListener('visibilitychange', go); addEventListener('resize', size); if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', e => { tx = e.clientX / innerWidth * 2 - 1; ty = 1 - e.clientY / innerHeight * 2; }, { passive: true });
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); seenNow = false; canvas.remove(); corner = null; root.classList.remove('deep', 'live'); acts.forEach(a => a.removeAttribute('style')); });
      corner.draw(p, 0); words(); go(); requestAnimationFrame(() => root.classList.add('live')); window.__corner = { at: () => p };
    };
    if (document.readyState === 'complete') start(); else addEventListener('load', start);
  }
}
