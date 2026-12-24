#!/usr/bin/env node
// Sails the harbour's whole half-hour lap (src/air/boats.ts) against what is really built at water level, and exits 1 when a
// hull touches land, a pier, a bridge tower or another boat. Run it after changing a route or the shore (needs `pnpm preview`):
//   node tools/boats.mjs          also writes shots/water.png, a chart with a 100 m grid to plan routes on
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const out = new URL('../shots/', import.meta.url); await mkdir(out, { recursive: true });
const b = await chromium.launch(process.env.CI ? {} : { channel: 'chrome', args: ['--use-angle=metal'] }), p = await b.newPage({ ignoreHTTPSErrors: true, viewport: { width: 600, height: 400 } });
await p.goto(`${process.env.URL ?? 'https://localhost:4173'}/?debug`, { waitUntil: 'commit' }); await p.waitForFunction(() => window.__air, null, { timeout: 60000 });
const r = await p.evaluate(() => {
  const A = window.__air, X0 = -1000, Z0 = -2100, S = 2, W = 1000, H = 2450, land = new Uint8Array(W * H), boats = [], own = new Set(); A.shot(0, 0, 900, 0, 0.5); // stops the clock
  A.root.traverse(o => { if (o.name === 'boat') { boats.push(o); o.traverse(m => own.add(m)); } });
  A.root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || own.has(o) || /foam|cloud|river/.test(o.name) || !o.geometry.index) return; o.updateMatrixWorld(); const e = o.matrixWorld.elements, P = o.geometry.attributes.position.array, I = o.geometry.index.array, at = k => { const x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2]; return [(e[0] * x + e[4] * y + e[8] * z + e[12] - X0) / S, e[1] * x + e[5] * y + e[9] * z + e[13], (e[2] * x + e[6] * y + e[10] * z + e[14] - Z0) / S]; };
    for (let k = 0; k < I.length; k += 3) { const t = [at(I[k]), at(I[k + 1]), at(I[k + 2])]; if (Math.min(...t.map(v => v[1])) > 14 || Math.max(...t.map(v => v[1])) < -2.45) continue; // a bridge's deck is higher
      const put = (x, z) => { if (x >= 0 && z >= 0 && x < W && z < H) land[Math.floor(z) * W + Math.floor(x)] = 1; };
      for (let i = 0; i < 3; i++) { const a = t[i], c = t[(i + 1) % 3], n = Math.min(4000, Math.ceil(Math.hypot(c[0] - a[0], c[2] - a[2])) + 1); for (let j = 0; j <= n; j++) put(a[0] + ((c[0] - a[0]) * j) / n, a[2] + ((c[2] - a[2]) * j) / n); }
      for (let z = Math.max(0, Math.floor(Math.min(...t.map(v => v[2])))), z1 = Math.min(H - 1, Math.max(...t.map(v => v[2]))); z <= z1; z++) { const xs = []; for (let i = 0; i < 3; i++) { const a = t[i], c = t[(i + 1) % 3], y = z + 0.5; if (a[2] > y !== c[2] > y) xs.push(a[0] + ((c[0] - a[0]) * (y - a[2])) / (c[2] - a[2])); } if (xs.length === 2) for (let x = Math.max(0, Math.round(Math.min(...xs))); x < Math.min(W, Math.max(...xs)); x++) put(x, z); } }
  });
  const bad = {}, near = [1e9], jump = [0], was = []; const hull = o => { const { L, W: w } = o.userData, a = o.rotation.y, dx = Math.cos(a), dz = -Math.sin(a), q = []; for (const u of [-0.48, -0.24, 0, 0.24, 0.48]) for (const s of u > 0.4 ? [0] : [-0.45, 0, 0.45]) q.push([o.position.x + dx * u * L - dz * s * w, o.position.z + dz * u * L + dx * s * w]); return q; };
  for (let t = 0; t < 1800; t += 0.5) { A.sail(t); const h = boats.map(hull);
    h.forEach((q, i) => { for (const [x, z] of q) { const a = Math.floor((x - X0) / S), c = Math.floor((z - Z0) / S); if (a >= 0 && c >= 0 && a < W && c < H && land[c * W + a]) bad[`boat ${i} on land at ${Math.round(x)}, ${Math.round(z)}`] ??= t; } const o = boats[i].position; if (was[i]) { const d = Math.hypot(o.x - was[i][0], o.z - was[i][1]); if (d > jump[0]) jump.splice(0, 3, d, i, t); } was[i] = [o.x, o.z]; });
    for (let i = 0; i < h.length; i++) for (let j = i + 1; j < h.length; j++) { const u = boats[i], v = boats[j]; if (Math.hypot(u.position.x - v.position.x, u.position.z - v.position.z) > 90) continue; if (v.userData.behind && j === i + 1) /* a tug at its barge */ continue; for (const a of h[i]) for (const c of h[j]) { const d = Math.hypot(a[0] - c[0], a[1] - c[1]); if (d < near[0]) near.splice(0, 4, d, i, j, t); } } }
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d'), d = g.createImageData(W, H); land.forEach((v, i) => d.data.set(v ? [190, 180, 160, 255] : [40, 80, 110, 255], i * 4)); g.putImageData(d, 0, 0);
  g.fillStyle = '#ffd23c'; for (let t = 0; t < 1800; t += 2) { A.sail(t); for (const o of boats) g.fillRect((o.position.x - X0) / S, (o.position.z - Z0) / S, 2, 2); }
  g.font = '13px sans-serif'; for (let x = -1000; x < 1000; x += 100) { g.fillStyle = '#ffffff40'; g.fillRect((x - X0) / S, 0, 1, H); g.fillStyle = '#fff'; for (let z = Z0; z < 2800; z += 500) g.fillText(x, (x - X0) / S + 2, (z - Z0) / S + 12); } for (let z = Z0; z < 2800; z += 100) { g.fillStyle = '#ffffff40'; g.fillRect(0, (z - Z0) / S, W, 1); g.fillStyle = '#9f9'; for (const x of [0, 480, 960]) g.fillText(z, x, (z - Z0) / S - 2); }
  return { n: boats.length, bad: Object.entries(bad), near, jump, png: c.toDataURL() };
});
await writeFile(new URL('water.png', out), Buffer.from(r.png.split(',')[1], 'base64')); await b.close();
for (const [what, t] of r.bad.slice(0, 12)) console.log(`FAIL ${what} (t=${t})`); if (r.near[0] < 8) console.log(`FAIL boats ${r.near[1]} and ${r.near[2]} meet at t=${r.near[3]}`); if (r.jump[0] > 8) console.log(`FAIL boat ${r.jump[1]} jumps ${r.jump[0].toFixed(0)} m at t=${r.jump[2]}`);
console.log(`${r.n} boats, closest two ${r.near[0].toFixed(0)} m apart, longest move in half a second ${r.jump[0].toFixed(1)} m`); process.exit(r.bad.length || r.near[0] < 8 || r.jump[0] > 8 ? 1 : 0);
