// Builds the site twice:
//   dist/index.html + dist/food + dist/img   for a server (loads the food as it is needed)
//   dist/texas-bbq-joint.html                one single file, to send or open without internet
import { build } from 'esbuild';
import { readFileSync as read, writeFileSync as write, mkdirSync, copyFileSync } from 'node:fs';

const here = p => new URL(p, import.meta.url).pathname;
const data = JSON.parse(read(here('src/data.json'), 'utf8')), food = JSON.stringify(JSON.parse(read(here('src/photos/food/food.json'), 'utf8')));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const b64 = p => read(here(p)).toString('base64');
const font = (name, file, weight) => `@font-face{font-family:'${name}';font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${b64('src/fonts/' + file)}) format('woff2')}`;

const menu = data.menu.map(g => `
      <section class="group"><div><h3>${esc(g.title)}</h3>${g.note ? `<p class="note">${esc(g.note)}</p>` : ''}</div><ul>${g.items.map(([n, d, p]) => `<li><b>${esc(n)}</b><span>${p ? '$' + esc(p) : 'Price online'}</span>${d ? `<small>${esc(d)}</small>` : ''}</li>`).join('')}</ul></section>`).join('');

const schema = {
  '@context': 'https://schema.org', '@type': 'Restaurant', name: 'Texas Bar-B-Q Joint', alternateName: 'Texas BBQ Joint', servesCuisine: 'Barbecue', telephone: '+1-585-352-4227', url: 'https://bbqrochester.com/', priceRange: '$10-20',
  address: { '@type': 'PostalAddress', streetAddress: '122 S Union St', addressLocality: 'Spencerport', addressRegion: 'NY', postalCode: '14559', addressCountry: 'US' },
  openingHours: ['Mo-Th 11:00-20:00', 'Fr 11:00-21:00', 'Sa 12:00-21:00', 'Su 13:00-20:00']
};

const js = (await build({ entryPoints: [here('src/js/main.js')], bundle: true, minify: true, format: 'iife', target: 'es2021', write: false, legalComments: 'none' })).outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const css = font('Ultra', 'ultra.woff2', 400) + font('Franklin', 'franklin.woff2', '100 900') + read(here('src/styles.css'), 'utf8');
const names = Object.keys(JSON.parse(food)).flatMap(n => [n, n + '-depth']), photo = n => data.photos.find(p => p.file === n + '.webp');
for (const d of ['dist/food', 'dist/img', 'dist/photos', 'dist/video']) mkdirSync(here(d), { recursive: true });

function page(single) {
  const img = p => { if (single) return 'data:image/webp;base64,' + b64('src/' + p); copyFileSync(here('src/' + p), here('dist/' + p)); return p; };
  const fill = {
    poster: 'data:image/webp;base64,' + b64('src/img/poster.webp'), ribs: img('img/ribs.webp'), ribsSet: single ? '' : `srcset="${img('img/ribs-small.webp')} 820w, img/ribs.webp 1500w" sizes="(max-width:600px) 94vw, 46vw" `, order: esc(data.order), orderShack: esc(data.orderShack), menu,
    // the attributes travel with the photo: src, alt and size
    ...Object.fromEntries(['storefront', 'outlaw'].flatMap(n => { const p = photo(n); return [[n, `${img('photos/' + p.file)}" alt="${esc(p.alt)}" width="${p.w}" height="${p.h}`], [n + 'Credit', esc(p.credit)]]; })),
    pitPoster: img('video/pit.webp'), pitSrc: single ? '' : `data-src="${img('video/pit.mp4')}" data-tall="${img('video/pit-tall.mp4')}" `,
    share: single ? '' : ['share.jpg', 'icon.png'].map(f => (copyFileSync(here('src/img/' + f), here('dist/' + f)), '')).join('') + `<meta property="og:type" content="website"><meta property="og:title" content="Texas Bar-B-Q Joint: website proposal"><meta property="og:description" content="Home of the Outlaw potato. A design proposal, not the official site."><meta property="og:url" content="${data.site}"><meta property="og:image" content="${data.site}share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="A loaded Outlaw potato on red"><meta name="twitter:card" content="summary_large_image"><link rel="apple-touch-icon" href="icon.png"><meta name="apple-mobile-web-app-title" content="Outlaw">`,
    food: `<script type="application/json" id="food">${food}</script>` + (single ? names.map(n => `\n<script type="text/plain" id="pic-${n}">${b64(`src/photos/food/${n}.webp`)}</script>`).join('') + `\n<script type="text/plain" id="pic-pit">${b64('src/video/pit.mp4')}</script>` : ''),
    data: JSON.stringify({ hours: data.hours, potatoes: data.potatoes, cloth: img('img/cloth.webp') }).replace(/</g, '\\u003c'), schema: JSON.stringify(schema)
  };
  return read(here('src/index.html'), 'utf8').replace(/\{\{(\w+)\}\}/g, (_, k) => fill[k]).replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
}
write(here('dist/index.html'), page(false)); names.forEach(n => copyFileSync(here(`src/photos/food/${n}.webp`), here(`dist/food/${n}.webp`)));
const one = page(true), size = names.reduce((n, f) => n + read(here(`src/photos/food/${f}.webp`)).length, 0); write(here('dist/texas-bbq-joint.html'), one);
console.log(`one file: ${(one.length / 1048576).toFixed(1)} MB, food photos: ${(size / 1048576).toFixed(1)} MB`);
