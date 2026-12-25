#!/usr/bin/env node
// Checks every crosswalk of src/air/roads.ts against the street plan, and exits 1 when one ends anywhere but at a pavement,
// runs over a building's block, crosses another one, or slants more than a walker would. Needs no browser and no build:
//   node tools/roads.mjs
import { createServer } from 'vite';
const v = await createServer({ configFile: false, root: new URL('..', import.meta.url).pathname, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const [{ plan, contains }, { roads, walk, place, toRiver, clash }] = [await v.ssrLoadModule('/src/air/plan.ts'), await v.ssrLoadModule('/src/air/roads.ts')];
const { blocks, streets } = plan(), { stretches: all, sidewalks } = roads(streets, blocks), bad = [], W = [], paved = (x, z) => blocks.some(b => contains(b.p, x, z));
for (const { road, ends, kerb } of all) for (const c of ends) W.push({ road, c, kerb, name: road.s.name, q: walk(road, c) });
for (const [i, w] of W.entries()) {
  const [a, b] = w.q, L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], where = `${w.name} at ${a.map(Math.round)}`, { dx, dz } = place(w.road.s);
  const d = w.c.way * 2.1; if (!(paved(a[0] - u[0], a[1] - u[1]) || (!w.c.xl && w.kerb(w.c.l + d, -1))) || !(paved(b[0] + u[0], b[1] + u[1]) || (!w.c.xr && w.kerb(w.c.r + d, 1)))) bad.push(`${where}: ends in the road`);
  for (let t = 1; t < L - 1; t += 0.5) if (paved(a[0] + u[0] * t, a[1] + u[1] * t)) { bad.push(`${where}: runs over a block`); break; }
  if (Math.abs(u[0] * dx + u[1] * dz) > 0.7) bad.push(`${where}: slants`);
  for (const o of W.slice(i + 1)) if (Math.hypot(o.q[0][0] - a[0], o.q[0][1] - a[1]) < 90 && clash({ a, b }, { a: o.q[0], b: o.q[1] })) bad.push(`${where}: clashes with the one on ${o.name}`);
}
const R = toRiver(streets, blocks); for (const c of R) if (!paved(c.a[0] + -c.dz, c.a[1] + c.dx)) bad.push(`to the river at ${c.a.map(Math.round)}: starts in the road`);
for (const b of bad) console.log('FAIL', b);
console.log(`${W.length} crosswalks, ${R.length} to the river, ${sidewalks.length} added pavements, ${bad.length} wrong`); await v.close(); process.exit(bad.length ? 1 : 0);
