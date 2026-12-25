#!/usr/bin/env node
// Stills from the street scene on the real GPU (needs Google Chrome and a build served over https, `pnpm preview`):
//   node tools/street-shots.mjs <name> x,z,yaw,pitch[,height] ...      -> shots/<name>_0.jpg ...   (yaw 0 faces the shops, + is left)
//   PLACE=johns for another shop than Joe's, MOBILE=1 for a phone-sized frame, URL=https://localhost:4173 for another server
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const [name, ...views] = process.argv.slice(2), out = new URL('../shots/', import.meta.url);
await mkdir(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] });
const p = await b.newPage({ ignoreHTTPSErrors: true, viewport: process.env.MOBILE ? { width: 390, height: 844 } : { width: 1512, height: 850 } });
p.on('pageerror', e => console.log('PAGEERROR', e.message)); p.on('console', m => m.type() === 'error' && !/Failed to load/.test(m.text()) && console.log(m.text().slice(0, 1200)));
p.on('response', r => r.status() >= 400 && console.log(r.status(), r.url()));
await p.goto(`${process.env.URL ?? 'https://localhost:4173'}/?debug#${process.env.PLACE ?? 'joes'}/inside`, { waitUntil: 'commit' });
await p.waitForFunction(() => window.__street || document.querySelector('.street.failed'), null, { polling: 100, timeout: 30000 });
await Promise.all(views.map(async (v, i) => writeFile(new URL(`${name}_${i}.jpg`, out), Buffer.from((await p.evaluate(a => window.__street.shot(...a), v.split(',').map(Number))).split(',')[1], 'base64'))));
await b.close();
