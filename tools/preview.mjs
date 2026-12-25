#!/usr/bin/env node
// Screenshots + checks for Slice by Slice.
//
//   pnpm build && pnpm shots              overview + every neighborhood (1440x900), then the checks
//   pnpm shots --mobile                   same at 390x844
//   pnpm shots --place joes               also open a review card
//   pnpm shots --hood village             only this neighborhood
//   pnpm shots --url https://localhost:5173   shoot a running dev server instead of dist/
//   pnpm shots --hood dumbo --zoom 6      zoom in N wheel steps (at --at x,y, default centre) at 2x, to judge detail
//   pnpm shots --gpu                      draw on this computer's GPU (needs Google Chrome): the full picture, quicker
//
// Writes PNGs to ./shots, prints console/page errors, exits 1 when a check fails. Without --gpu Chrome draws in
// software and the map leaves out shadows and smoothing (`soft` in src/air/air.ts). For stills from any angle see
// tools/air-shots.mjs.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HOODS = ['hoboken', 'midtown', 'village', 'fidi', 'dumbo', 'midwood'];
const { values: a } = parseArgs({
  options: { mobile: { type: 'boolean' }, gpu: { type: 'boolean' }, place: { type: 'string' }, hood: { type: 'string' }, url: { type: 'string' }, out: { type: 'string' }, zoom: { type: 'string' }, at: { type: 'string' } },
});

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.hdr': 'application/octet-stream' };
let server;
let url = a.url;
if (!url) {
  const dist = join(ROOT, 'dist');
  server = createServer(async (req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    try {
      const body = await readFile(join(dist, p.endsWith('/') ? p + 'index.html' : p));
      res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }).end(body);
    } catch { res.writeHead(404).end(); }
  }).listen(0);
  url = `http://localhost:${server.address().port}/`;
}

const out = resolve(ROOT, a.out || 'shots');
await mkdir(out, { recursive: true });
const b = await chromium.launch(a.gpu ? { channel: 'chrome', args: ['--use-angle=metal'] } : { args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
// reduced motion: the camera jumps and nothing is drawn until something changes, so a shot is one frame
const common = { ignoreHTTPSErrors: true, reducedMotion: 'reduce' };
const pg = await b.newPage(a.mobile
  ? { ...common, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
  : { ...common, viewport: { width: 1440, height: 900 }, deviceScaleFactor: a.zoom ? 2 : 1 });
const errs = [];
pg.on('pageerror', e => errs.push('PAGEERROR ' + e));
pg.on('console', m => { if (!m.location().url.endsWith('/favicon.ico') && ['error', 'warning'].includes(m.type())) errs.push(`${m.type()}: ${m.text()}${m.text().startsWith('Failed to load') ? ' ' + m.location().url : ''}`); });
const tag = a.mobile ? 'm_' : '';
/** Two frames on: what was asked for is on screen. */
const drawn = () => pg.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 50)))));
const go = async (h, name) => {
  await pg.evaluate(h => { location.hash = h; }, h);
  await drawn();
  if (a.zoom) {
    const [x, y] = (a.at || '620,450').split(',').map(Number);
    await pg.mouse.move(x, y);
    for (let i = 0; i < +a.zoom; i++) { await pg.mouse.wheel(0, -200); await drawn(); }
    name += '_z';
  }
  await pg.waitForTimeout(500); // panels slide in
  await pg.screenshot({ path: join(out, `${tag}${name}.png`) });
};

await pg.goto(url + '?debug');
await pg.waitForSelector('#map.ready, .nomap', { timeout: 180000 });
if (await pg.$('.nomap')) { console.log('FAIL: ' + await pg.textContent('.nomap')); await b.close(); process.exit(1); }
await drawn();
await pg.waitForTimeout(600); // the canvas fades in
await pg.screenshot({ path: join(out, `${tag}overview.png`) });
// every pizzeria has its pin on screen in the opening view
const off = await pg.evaluate(() => [...document.querySelectorAll('.pin3')].filter(e => { const r = e.querySelector('svg').getBoundingClientRect(); return !(r.width && r.left >= -8 && r.right <= innerWidth + 8 && r.top >= 0 && r.bottom <= innerHeight); }).map(e => e.dataset.id));
const pins = await pg.$$eval('.pin3', e => e.map(x => x.dataset.id));
if (pins.length !== 13) errs.push(`FAIL: ${pins.length} pins, expected 13`);
if (off.length) errs.push(`FAIL: pins off screen in the opening view: ${off}`);

// dragging turns the map; Q then E, or "Whole map" (there only while the view is away from the opening one), brings back the view the page opened with
const settled = async () => { await drawn(); await pg.waitForFunction(() => window.__air.idle()); await drawn(); }; // the last change is on screen, also on a slow renderer
const where = () => pg.$$eval('.pin3', e => e.map(p => { const r = p.getBoundingClientRect(); return [r.left, r.top]; })), first = await where(), whole = pg.locator('.controls button').first();
const back = async how => { const far = Math.max(...(await where()).map(([x, y], i) => Math.hypot(x - first[i][0], y - first[i][1]))); if (far > 1) errs.push(`FAIL: ${how} left a pin ${far.toFixed(0)} px from where it opened`); if (await whole.isVisible()) errs.push(`FAIL: "Whole map" still shows after ${how}`); };
/** the direction from one pin to another: moving the map hardly changes it (0.3° against 12° or more) */
const angle = () => pg.evaluate(() => { const [a, b] = ['panello', 'upside'].map(id => document.querySelector(`.pin3[data-id=${id}]`).getBoundingClientRect()); return (Math.atan2(b.top - a.top, b.left - a.left) * 180) / Math.PI; });
const turn = async () => {
  const [x, y] = await pg.evaluate(() => { for (let y = 200; y < innerHeight; y += 20) for (let x = 100; x < innerWidth - 60; x += 20) if (document.elementFromPoint(x, y)?.tagName === 'CANVAS') return [x, y]; }), was = await angle(); // clear of pins and labels
  await pg.mouse.move(x, y); await pg.mouse.down(); for (let i = 1; i <= 10; i++) await pg.mouse.move(x + i * 6, y); await pg.mouse.up(); await settled();
  const by = Math.abs((((await angle()) - was + 540) % 360) - 180); if (by < 5) errs.push(`FAIL: dragging did not turn the map (${by.toFixed(1)}°)`);
  if (!(await whole.isVisible())) errs.push('FAIL: "Whole map" does not show on a turned map');
};
await settled(); await back('opening the page');
await turn(); await pg.keyboard.press('q'); await settled(); await pg.keyboard.press('e'); await settled(); await back('Q then E');
await turn(); await pg.mouse.wheel(0, -240); await settled(); if (await whole.isVisible()) { await whole.click(); await settled(); } await back('"Whole map"');

for (const h of a.hood ? [a.hood] : HOODS) await go(h, h);
if (a.place) await go(a.place, `card_${a.place}`);
if (a.place && !(await pg.$('#card.open'))) errs.push(`FAIL: #${a.place} did not open the review card`);

// regression checks, desktop only
if (!a.mobile) {
  await pg.setViewportSize({ width: 900, height: 600 }); // fewer pixels, quicker checks
  // opening a pizzeria shows its sign: nothing stands between it and the camera
  for (const id of pins) { await pg.evaluate(h => { location.hash = h; }, id); await settled(); const by = await pg.evaluate(id => window.__air.hidden(id), id); if (by) errs.push(`FAIL: ${id}'s sign is behind ${by}`); }

  // a full turn, zoomed in a little: neighbourhood labels stay where they are beside their pins, not leaping from side to side (12 leaps before they kept their spot, 4 since)
  await pg.mouse.move(450, 300); await pg.mouse.wheel(0, -240); await drawn();
  const labels = () => pg.evaluate(() => Object.fromEntries([...document.querySelectorAll('.hlabel')].map(e => {
    const q = e.getBoundingClientRect(), own = [...document.querySelectorAll(`.pin3[data-hood=${e.dataset.hood}]`)].filter(p => p.style.display !== 'none').map(p => p.getBoundingClientRect()), mid = v => (Math.min(...v) + Math.max(...v)) / 2;
    return [e.dataset.hood, q.width && getComputedStyle(e).visibility !== 'hidden' && q.right > 0 && q.left < innerWidth && q.bottom > 0 && q.top < innerHeight ? [q.left - mid(own.map(r => r.left)), q.top - mid(own.map(r => r.top))] : null];
  })));
  let leaps = 0, was = await labels();
  for (let i = 0; i < 6; i++) { // six drags of a sixth of a turn
    await pg.mouse.move(350, 300); await pg.mouse.down(); await pg.mouse.move(358, 300);
    for (let k = 1; k <= 8; k++) { await pg.mouse.move(358 + k * 24, 300); await drawn(); const now = await labels(); for (const h in now) if (was[h] && now[h] && Math.hypot(now[h][0] - was[h][0], now[h][1] - was[h][1]) > 80) leaps++; was = now; }
    await pg.mouse.up();
  }
  if (leaps > 7) errs.push(`FAIL: neighbourhood labels leapt ${leaps} times in one turn`);

  // a press beside a pin, released over it: moving on with no button held must not turn the map
  await pg.evaluate(() => { location.hash = 'village'; }); await drawn();
  const at = await pg.waitForFunction(() => {
    for (const s of document.querySelectorAll('.pin3 svg')) {
      const q = s.getBoundingClientRect(), y = q.top + 18;
      for (let x = Math.floor(q.left) - 6; x < q.left + 14; x++)
        if (document.elementFromPoint(x, y)?.tagName === 'CANVAS' && document.elementFromPoint(x + 4, y)?.closest('.pin3')) return { x, y };
    }
  }).then(h => h.jsonValue());
  await pg.mouse.move(at.x, at.y); await pg.mouse.down(); await pg.mouse.move(at.x + 4, at.y); await pg.mouse.up();
  await pg.mouse.move(at.x + 200, at.y + 60, { steps: 5 });
  if (await pg.$('#map.dragging')) errs.push('FAIL: the map still turns after a press released over a pin');

  // Back from a review to its neighbourhood closes the card
  await pg.evaluate(() => { location.hash = 'village'; }); await drawn();
  await pg.evaluate(() => { location.hash = 'joes'; }); await pg.waitForSelector('#card.open');
  await pg.goBack();
  await pg.waitForSelector('#card.open', { state: 'detached', timeout: 15000 }).catch(() => errs.push('FAIL: Back to #village left the review card open'));

  await pg.close(); // one map drawing at a time

  // opening a street link settles (it once rewrote its own address forever); the heavy scene itself is stubbed out
  const p2 = await b.newPage({ ...common, viewport: { width: 900, height: 600 } }); p2.on('pageerror', e => errs.push('PAGEERROR ' + e));
  await p2.route(/(assets\/street-[^/]*\.js|street\/street\.ts)/, r => r.fulfill({ contentType: 'text/javascript', body: 'export async function createStreet(h,id,o){h.dataset.shop=id;o.onReady();return{destroy(){}}}' }));
  // the page reports for itself, because a looping one answers nothing: 50 address changes, or 2 s open without them
  await p2.addInitScript(() => {
    let n = 0, open = 0; addEventListener('hashchange', () => { if (++n === 50) console.log('street: loops'); });
    setInterval(() => { if (document.querySelector('.street.ready') && ++open === 10) console.log('street: settled'); }, 200);
  });
  const said = p2.waitForEvent('console', { predicate: m => m.text().startsWith('street: '), timeout: 60000 }).then(m => m.text(), () => 'street: never opened');
  await p2.goto(url + '#joes/inside');
  if ((await said) !== 'street: settled') errs.push(`FAIL: #joes/inside, ${await said}`);
  else { // the city waits until you leave the street, then builds
    await p2.evaluate(() => { location.hash = 'johns/inside'; }); await p2.waitForSelector('.street.ready [data-shop=johns]', { timeout: 15000 }).catch(() => errs.push('FAIL: a link from one shop to another kept the first one open'));
    if (!(await p2.$('.pin3'))) { await p2.click('.streetback'); await p2.waitForSelector('#map.ready', { timeout: 180000 }).catch(() => errs.push('FAIL: leaving the street did not bring the map')); }
    else errs.push('FAIL: a street link also built the city');
    await p2.close(); // closing a looping page can hang; b.close() ends it
  }

  // without WebGL the rest of the page still works
  const p3 = await b.newPage(common); p3.on('pageerror', e => errs.push('PAGEERROR (no WebGL) ' + e));
  await p3.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { return /webgl/.test(t) ? null : g.call(this, t, ...r); }; });
  await p3.goto(url + '#joes'); 
  await Promise.all(['.nomap', '#card.open'].map(q => p3.waitForSelector(q, { timeout: 15000 }))).catch(() => errs.push('FAIL: without WebGL the page should show a message and the review card'));
  await p3.close();
}
console.log(`screenshots -> ${out}`);
console.log(errs.length ? 'errors:' : 'no console errors');
for (const e of errs) console.log('  ' + e);
await b.close();
server?.close();
// warnings (e.g. the ReadPixels stalls from screenshots) are noise; page errors and failed checks are not
if (errs.some(e => /^(PAGEERROR|error:|FAIL)/.test(e))) process.exit(1);
