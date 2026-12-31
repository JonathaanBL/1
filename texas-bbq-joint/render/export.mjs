// node render/export.mjs <folder>   writes one JSON per dish
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const js = (await build({ entryPoints: [new URL('export.js', import.meta.url).pathname], bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const b = await chromium.launch(), p = await b.newPage();
p.on('pageerror', e => console.log('ERR', e.message));
await p.setContent('<body></body>'); await p.addScriptTag({ content: js }); await p.waitForFunction('window.ready');
const save = (n, s) => { writeFileSync(`${out}/${n}.json`, s); console.log(n, (s.length / 1e6).toFixed(1), 'MB'); };
for (const s of ['famous', 'golden', 'monster']) for (const m of ['pork', 'brisket', 'chicken']) save(`${s}-${m}`, await p.evaluate(([s, m]) => potato(s, m), [s, m]));
for (const n of ['stack', 'ribs', 'tray', 'plain']) save(n, await p.evaluate(n => window[n](), n));
await b.close();
