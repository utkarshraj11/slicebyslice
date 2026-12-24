#!/usr/bin/env node
// Stills from the realistic city on the real GPU (needs Google Chrome and a build served over https, `pnpm preview`):
//   node tools/air-shots.mjs <name> x,z,distance,theta,pitch[,place[,time[,y]]] ...   -> shots/<name>_0.jpg ...
//   or a place id alone for the view its pin opens (fails when something hides the pizzeria's sign there). No views: checks that every pin shows in the opening view. MOBILE=1 for a phone-sized frame, URL= for another server
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const [name, ...views] = process.argv.slice(2), out = new URL('../shots/', import.meta.url);
await mkdir(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] });
const p = await b.newPage({ ignoreHTTPSErrors: true, viewport: process.env.MOBILE ? { width: 390, height: 844 } : { width: 1512, height: 850 } });
p.on('pageerror', e => console.log('PAGEERROR', e.message)); p.on('console', m => m.type() === 'error' && !/Failed to load/.test(m.text()) && console.log(m.text().slice(0, 1600)));
const t = Date.now(); await p.goto(`${process.env.URL ?? 'https://localhost:4173'}/?debug`, { waitUntil: 'commit' });
await p.waitForFunction(() => window.__air || /could not load|needs WebGL/.test(document.querySelector('.nomap')?.textContent ?? ''), null, { polling: 100, timeout: 60000 });
if (!await p.evaluate(() => !!window.__air)) { console.log('FAIL the city did not load'); await b.close(); process.exit(1); }
console.log('ready after', Date.now() - t, 'ms');
for (const [i, v] of views.entries()) {
  const a = v.split(','), jpg = await p.evaluate(a => { const A = window.__air, s = A.spots[a[0]]; return s ? A.shot(s.pos.x, s.pos.z, 88, s.theta, 0.42, a[0], +(a[1] ?? 0), 6.5) : A.shot(...a.map((q, i) => (i === 5 ? q || null : +q))); }, a);
  const hidden = v.includes(',') ? '' : await p.evaluate(id => window.__air.hidden(id), v); if (hidden) { console.log(`FAIL ${v}: ${hidden}`); process.exitCode = 1; }
  await writeFile(new URL(`${name}_${i}.jpg`, out), Buffer.from(jpg.split(',')[1], 'base64'));
}
// every pizzeria's pin is on screen in the opening view
if (!views.length) { await p.waitForTimeout(400); const off = await p.evaluate(() => [...document.querySelectorAll('.overlay:not([hidden]) .pin3')].filter(e => { const r = e.querySelector('svg').getBoundingClientRect(); return !(r.width && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight); }).map(e => e.dataset.id)); console.log(off.length ? `FAIL pins off screen: ${off}` : 'ok   all pins on screen'); if (off.length) process.exitCode = 1; }
console.log(await p.evaluate(() => { const r = window.__air.info; return `${r.render.calls} draws, ${(r.render.triangles / 1e6).toFixed(2)}M triangles with shadows, ${r.memory.geometries} geometries, heap ${Math.round(performance.memory.usedJSHeapSize / 1e6)} MB`; }));
await b.close();
