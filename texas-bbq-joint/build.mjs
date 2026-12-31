// Builds the whole site into one file: dist/index.html (fonts, code and data inside).
import { build } from 'esbuild';
import { readFileSync as read, writeFileSync as write, mkdirSync } from 'node:fs';

const here = p => new URL(p, import.meta.url).pathname;
const data = JSON.parse(read(here('src/data.json'), 'utf8'));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const font = (name, file, weight) => `@font-face{font-family:'${name}';font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${read(here('src/fonts/' + file)).toString('base64')}) format('woff2')}`;

const menu = data.menu.map(g => `
      <section class="group"><h3>${esc(g.title)}</h3>${g.note ? `<p>${esc(g.note)}</p>` : ''}<ul>${g.items.map(([n, d, p]) => `<li><b>${esc(n)}</b><span>${p ? '$' + esc(p) : 'Price online'}</span>${d ? `<small>${esc(d)}</small>` : ''}</li>`).join('')}</ul></section>`).join('');

const schema = {
  '@context': 'https://schema.org', '@type': 'Restaurant', name: 'Texas BBQ Joint', servesCuisine: 'Barbecue', telephone: '+1-585-352-4227', url: 'https://bbqrochester.com/', priceRange: '$10-20',
  address: { '@type': 'PostalAddress', streetAddress: '122 S Union St', addressLocality: 'Spencerport', addressRegion: 'NY', postalCode: '14559', addressCountry: 'US' },
  openingHours: ['Mo-Th 11:00-20:00', 'Fr 11:00-21:00', 'Sa 12:00-21:00', 'Su 13:00-20:00']
};

const js = (await build({ entryPoints: [here('src/js/main.js')], bundle: true, minify: true, format: 'iife', target: 'es2021', write: false, legalComments: 'none' })).outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const css = font('Ultra', 'ultra.woff2', 400) + font('Franklin', 'franklin.woff2', '100 900') + read(here('src/styles.css'), 'utf8');

const fill = { poster: 'data:image/webp;base64,' + read(here('src/img/potato.webp')).toString('base64'), order: esc(data.order), orderShack: esc(data.orderShack), menu, data: JSON.stringify({ hours: data.hours, potatoes: data.potatoes }).replace(/</g, '\\u003c'), schema: JSON.stringify(schema) };
const html = read(here('src/index.html'), 'utf8')
  .replace(/\{\{(\w+)\}\}/g, (_, k) => fill[k])
  .replace('/*CSS*/', () => css)
  .replace('/*JS*/', () => js);

mkdirSync(here('dist'), { recursive: true });
write(here('dist/index.html'), html);
console.log(`dist/index.html ${(html.length / 1024).toFixed(0)} KB`);
