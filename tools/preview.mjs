#!/usr/bin/env node
// Screenshot + smoke test for Slice by Slice.
//
//   pnpm build && pnpm shots              overview + every neighborhood (1440x900)
//   pnpm shots --mobile                   same at 390x844
//   pnpm shots --place joes               also open a review card
//   pnpm shots --hood village             only this neighborhood
//   pnpm shots --url http://localhost:5173   shoot a running dev server instead of dist/
//   pnpm shots --hood dumbo --zoom 6      zoom in N wheel steps (at --at x,y, default centre) at 2x, to judge detail
//
// Writes PNGs to ./shots and prints console/page errors and an approximate fps.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HOODS = ['hoboken', 'midtown', 'village', 'fidi', 'dumbo', 'midwood'];
const { values: a } = parseArgs({
  options: { mobile: { type: 'boolean' }, place: { type: 'string' }, hood: { type: 'string' }, url: { type: 'string' }, out: { type: 'string' }, zoom: { type: 'string' }, at: { type: 'string' } },
});

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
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
const b = await chromium.launch({ args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const pg = await b.newPage(a.mobile
  ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
  : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: a.zoom ? 2 : 1 });
const errs = [];
pg.on('pageerror', e => errs.push('PAGEERROR ' + e));
pg.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(`${m.type()}: ${m.text()}`); });
const tag = a.mobile ? 'm_' : '';
const go = async (h, name) => {
  await pg.evaluate(h => { location.hash = h; }, h);
  await pg.waitForTimeout(1800);
  if (a.zoom) {
    const [x, y] = (a.at || '620,450').split(',').map(Number);
    await pg.mouse.move(x, y);
    for (let i = 0; i < +a.zoom; i++) { await pg.mouse.wheel(0, -200); await pg.waitForTimeout(60); }
    await pg.waitForTimeout(300); name += '_z';
  }
  await pg.screenshot({ path: join(out, `${tag}${name}.png`) });
};

await pg.goto(url);
await pg.waitForTimeout(2800);
await pg.screenshot({ path: join(out, `${tag}overview.png`) });
for (const h of a.hood ? [a.hood] : HOODS) await go(h, h);
if (a.place) await go(a.place, `card_${a.place}`);
if (a.place && !(await pg.$('#card.open'))) errs.push(`FAIL: #${a.place} did not open the review card`);

// regression check: after a small drag, the compass must straighten the view again
if (!a.mobile) {
  await pg.evaluate(() => { location.hash = ''; }); await pg.click('.compass .dial'); await pg.waitForTimeout(1500);
  const north = () => pg.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--north'));
  const n0 = await north();
  await pg.mouse.move(700, 500); await pg.mouse.down(); for (let i = 1; i <= 10; i++) await pg.mouse.move(700 + i * 6, 500); await pg.mouse.up();
  await pg.click('.compass .dial'); await pg.waitForTimeout(1500);
  if ((await north()) !== n0) await pg.waitForTimeout(5000); // a slow machine may still be turning
  if ((await north()) !== n0) errs.push(`FAIL: compass reset left the view at ${await north()}, expected ${n0}`);
}
const fps = await pg.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now();
  (function f() { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else r(n / 2); })(); }));
// regression checks, desktop only
if (!a.mobile) {
  await pg.setViewportSize({ width: 900, height: 600 }); // software WebGL: fewer pixels, quicker checks
  // a press beside a pin, released over it: moving on with no button held must not turn the map
  await pg.evaluate(() => { location.hash = 'village'; }); await pg.waitForTimeout(1800);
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
  await pg.evaluate(() => { location.hash = 'village'; }); await pg.waitForTimeout(300);
  await pg.evaluate(() => { location.hash = 'joes'; }); await pg.waitForSelector('#card.open');
  await pg.goBack();
  await pg.waitForSelector('#card.open', { state: 'detached', timeout: 15000 }).catch(() => errs.push('FAIL: Back to #village left the review card open'));

  await pg.close(); // one map drawing at a time

  // opening a street link settles (it once rewrote its own address forever); the heavy scene itself is stubbed out
  const p2 = await b.newPage({ viewport: { width: 900, height: 600 } }); p2.on('pageerror', e => errs.push('PAGEERROR ' + e));
  await p2.route(/(assets\/street-[^/]*\.js|street\/street\.ts)/, r => r.fulfill({ contentType: 'text/javascript', body: 'export async function createStreet(h,o){o.onReady();return{go(){},destroy(){}}}' }));
  // the page reports for itself, because a looping one answers nothing: 50 address changes, or 2 s open without them
  await p2.addInitScript(() => {
    let n = 0, open = 0; addEventListener('hashchange', () => { if (++n === 50) console.log('street: loops'); });
    setInterval(() => { if (document.querySelector('.street.ready') && ++open === 10) console.log('street: settled'); }, 200);
  });
  const said = p2.waitForEvent('console', { predicate: m => m.text().startsWith('street: '), timeout: 60000 }).then(m => m.text(), () => 'street: never opened');
  await p2.goto(url + '#joes/street');
  if ((await said) !== 'street: settled') errs.push(`FAIL: #joes/street, ${await said}`);
  else await p2.close(); // closing a looping page can hang; b.close() ends it

  // without WebGL the rest of the page still works
  const p3 = await b.newPage(); p3.on('pageerror', e => errs.push('PAGEERROR (no WebGL) ' + e));
  await p3.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { return /webgl/.test(t) ? null : g.call(this, t, ...r); }; });
  await p3.goto(url + '#joes'); 
  await Promise.all(['.nomap', '#card.open'].map(q => p3.waitForSelector(q, { timeout: 15000 }))).catch(() => errs.push('FAIL: without WebGL the page should show a message and the review card'));
  await p3.close();
}
console.log(`screenshots -> ${out}`);
console.log(`~${fps.toFixed(0)} fps (software WebGL in headless Chrome; a real GPU is much faster)`);
console.log(errs.length ? 'errors:' : 'no console errors');
for (const e of errs) console.log('  ' + e);
await b.close();
server?.close();
// warnings (e.g. the ReadPixels stalls from screenshots) are noise; page errors and failed checks are not
if (errs.some(e => /^(PAGEERROR|error:|FAIL)/.test(e))) process.exit(1);
