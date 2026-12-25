#!/usr/bin/env node
// One-off: Central Park's water, lawns, drives and paths from OpenStreetMap, laid out on the map's ground -> src/data/central.json
// The park is 4 km long and ends here at 96th St; what lies north of 86th St (the Reservoir) is pressed together further than the rest.
import { writeFile } from 'node:fs/promises';

const W = -190, E = 116, S = -1661, N86 = -2214, N96 = -2337; // the block on the map (plan.ts): its sides, and where the two cross streets fall
const O = [40.76806, -73.98165], K = Math.cos((40.78 * Math.PI) / 180) * 111320, far = [(-73.95825 - O[1]) * K, (40.80035 - O[0]) * 110574], len = Math.hypot(...far), [ux, uy] = far.map(v => v / len);
/** Metres along Central Park West from 59th St, and across toward Fifth Ave -> x, z. */
const lay = ({ lat, lon }) => { const x = (lon - O[1]) * K, y = (lat - O[0]) * 110574; return [x * ux + y * uy, x * uy - y * ux]; };
const put = ([a, c]) => [W + (c / 815) * (E - W), a < 2150 ? S + ((N86 - S) * a) / 2150 : N86 + ((N96 - N86) * (a - 2150)) / 880].map(v => Math.round(v * 10) / 10);
/** Fewer points: none further than d from the line that is left. */
const thin = (p, d) => { if (p.length < 3) return p; const [a, b] = [p[0], p.at(-1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let m = 0, k = 0; p.forEach((q, i) => { const e = L > 0.1 ? Math.abs((q[0] - a[0]) * (b[1] - a[1]) - (q[1] - a[1]) * (b[0] - a[0])) / L : Math.hypot(q[0] - a[0], q[1] - a[1]); if (e > m) { m = e; k = i; } }); return m > d ? [...thin(p.slice(0, k + 1), d).slice(0, -1), ...thin(p.slice(k), d)] : [a, b]; };

const box = '40.7640,-73.9825,40.7960,-73.9500', q = `[out:json][timeout:50];(way(${box})[natural=water];relation(${box})[natural=water];way(${box})[highway];way(${box})[name~"^(Sheep Meadow|The Great Lawn|Cedar Hill|East Green|Pilgrim Hill|Heckscher Ballfields|Wollman Rink)$"];);out geom;`;
let all; for (const host of ['https://overpass-api.de', 'https://overpass.kumi.systems']) try { const r = await fetch(`${host}/api/interpreter`, { method: 'POST', body: new URLSearchParams({ data: q }), headers: { 'user-agent': 'map-research/1.0' }, signal: AbortSignal.timeout(55000) }); if (r.ok) { all = (await r.json()).elements; break; } } catch { /* the other one */ }
if (!all) throw new Error('OpenStreetMap did not answer');

const line = (g, d) => { const p = thin(g.map(lay).map(put), d); return p; }, shut = (g, d) => line(g, d).slice(0, -1), inPark = g => g.map(lay).every(([a, c]) => a > 12 && a < 3020 && c > 14 && c < 798);
/** The ways of a relation joined end to end into rings. */
const rings = ways => { const left = ways.map(w => [...w]), out = [], same = (a, b) => a.lat === b.lat && a.lon === b.lon; while (left.length) { const r = left.pop(); for (let i = 0; !same(r[0], r.at(-1)) && i < left.length; i++) { const w = left[i], e = r.at(-1); if (same(w[0], e) || same(w.at(-1), e)) { r.push(...(same(w[0], e) ? w : [...w].reverse()).slice(1)); left.splice(i, 1); i = -1; } } out.push(r); } return out; };
const out = { water: {}, isles: [], lawns: {}, drives: [], cross: [], paths: [] };
for (const e of all) { const t = e.tags ?? {}, g = e.geometry;
  if (t.natural === 'water') { if (e.members) { if (!['The Lake', 'Turtle Pond'].includes(t.name)) continue; const of = role => rings(e.members.filter(m => m.role === role).map(m => m.geometry)); out.water[t.name] = shut(of('outer')[0], 0.25); out.isles.push(...of('inner').map(r => shut(r, 0.25)).filter(r => r.length > 2)); } else if (['Jacqueline Kennedy Onassis Reservoir', 'The Pond', 'Conservatory Water', 'Azalea Pond'].includes(t.name)) out.water[t.name] = shut(g, 0.25); }
  else if (!t.highway) out.lawns[t.name] = shut(g, 0.3);
  else if (/Transverse/.test(t.name ?? '')) out.cross.push(line(g, 0.3));
  else if (/^(West|East|Center|Terrace) Drive$/.test(t.name ?? '')) out.drives.push(line(g, 0.25));
  else if (/footway|path|pedestrian|steps|cycleway|bridleway/.test(t.highway) && t.tunnel !== 'yes' && t.footway !== 'crossing' && inPark(g)) { const p = line(g, 0.6), L = p.slice(1).reduce((s, b, i) => s + Math.hypot(b[0] - p[i][0], b[1] - p[i][1]), 0); if (L > 7) out.paths.push(p); }
}
const flat = v => (Array.isArray(v) ? v.map(p => p.flat()) : Object.fromEntries(Object.entries(v).map(([k, p]) => [k, p.flat()]))); // x, z, x, z ...
const json = JSON.stringify({ lay: [W, E, S, N86, N96], ...Object.fromEntries(Object.entries(out).map(([k, v]) => [k, flat(v)])) }); await writeFile(new URL('../src/data/central.json', import.meta.url), json + '\n');
console.log(Object.entries(out).map(([k, v]) => `${k} ${Array.isArray(v) ? v.length : Object.entries(v).map(([n, p]) => `${n}:${p.length}`).join(' ')}`).join('\n'), `\n${json.length} bytes`);
