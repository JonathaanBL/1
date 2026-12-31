// Draws the picture people see when the link is shared (share.jpg) and the home screen icon (icon.png).
//   node tools/share.mjs   (needs playwright)
import { createRequire } from 'node:module'; import { readFileSync as read } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'), at = p => new URL('../src/' + p, import.meta.url).pathname, b = p => read(at(p)).toString('base64');
const css = `@font-face{font-family:U;src:url(data:font/woff2;base64,${b('fonts/ultra.woff2')})}*{margin:0}body{background:#b3241c;color:#e6e8e3;font-family:U;position:relative;overflow:hidden;text-align:center}`, img = `<img src="data:image/webp;base64,${b('photos/food/famous.webp')}">`;
const web = await chromium.launch();
for (const [file, w, h, body, more] of [
  ['share.jpg', 1200, 630, `<p style="font-size:52px;padding-top:22px;line-height:1">Home of the</p><p style="font-size:268px;letter-spacing:-.045em;line-height:.95;margin-left:-10px">Outlaw</p>${img}`, 'img{position:absolute;width:640px;left:280px;bottom:14px;filter:drop-shadow(0 12px 14px rgb(40 6 2/.5))}'],
  ['icon.png', 180, 180, img, 'img{position:absolute;width:166px;left:7px;top:34px}']]) {
  const p = await web.newPage({ viewport: { width: w, height: h } }); await p.setContent(`<style>${css}${more}</style>${body}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  await p.screenshot({ path: at('img/' + file), ...(file.endsWith('jpg') ? { type: 'jpeg', quality: 84 } : {}) });
}
await web.close();
