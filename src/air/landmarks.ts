/* The buildings, bridges and piers people know the place by: our own simple models at the map's shortened distances (heights
   are compressed by `tall`). No brand names, no copies of public artworks. */
import * as THREE from 'three';
import { Batch, TILE, at, hex, rng, shade, sub, type Col, type Frame, type Mats, type V3 } from '../street/kit';
import type { Signs } from '../street/signs';
import { BPC, BRIDGE, BWY, ISLAND, SHORE, contains, grow, inset, mid, on, poly, rect, ring, type Block, type Grid, type Poly } from './plan';
import { SITES as TOWN_SITES } from './towns';
import { SITES as HOBOKEN_SITES } from './hoboken';
import { SITES as NEWPORT_SITES } from './newport';
import { SITES as DUMBO_SITES } from './dumbo';
import { SITES as PROSPECT_SITES } from './prospect';
import { SITES as MIDWOOD_SITES } from './midwood';
import { GOV } from './shores';
import { ellis, liberty } from './liberty';
import { SITES as HISTORIC_SITES, historic } from './historic';
import { BRIDGES, type City, roof, solid, strip, tall, taper, tower, wallOf, walls } from './city';

/* ---------- where they stand ---------- */
const NS: Grid = { x: 0, z: 0, dx: 0, dz: 1 }; // along = south, out = east: plain map directions
const E = (x0: number, x1: number, z0: number, z1: number) => rect(NS, z0, z1, x0, x1), F = (a0: number, a1: number, o0: number, o1: number) => rect(BWY, a0, a1, o0, o1);
const P = () => ({
  spruce: F(-134, -114, 14, 60), chase: F(-100, -67, 91, 139),
  oneWall: F(6, 36, 11, 40), water55: F(48, 74, 100, 137), exch20: F(48, 76, 54, 90),
  bobst: E(44, 119, -90, -42), leonard: F(-262, -238, -60, -34), longlines: F(-262, -232, 12, 44),
  garden: E(-187, -123, -955, -908), yards: E(-390, -315, -1095, -906), vanderbilt: E(150, 190, -1296, -1256), skinny: E(150, 180, -1566, -1521), skinny2: E(-42, -10, -1634, -1594), citi: E(250, 290, -1505, -1451), nyt: E(-190, -146, -1227, -1181), yorker: E(-284, -222, -1028, -981),
});
/** Ground the ordinary buildings leave free. */
export const SITES = () => [...Object.values(P()), ...HISTORIC_SITES(), ...TOWN_SITES(), ...HOBOKEN_SITES(), ...NEWPORT_SITES(), ...DUMBO_SITES(), ...PROSPECT_SITES(), ...MIDWOOD_SITES()];

export interface Ctx { /** one batch a district: south, north, uptown, west, Hoboken, DUMBO, Prospect Park, Midwood, and the ground */ B: Batch; N: Batch; U: Batch; W: Batch; H: Batch; D: Batch; P: Batch; K: Batch; G: Batch; S: Signs; M: Mats['M']; root: THREE.Group; movers: City['movers']; tree(x: number, z: number, s: number): void; /** a tree only seen from afar */ bush(x: number, z: number, s: number, y?: number): void; cutTo(p: Poly, h: number, B: Batch): Batch; blocks: Block[] }
const roll = (seed: number) => rng(seed);

export function landmarks(k: Ctx) {
  const { B, N, W, G, tree } = k, p = P(), R = roll(5), glass = hex('#7f9db0'), dark = hex('#2c2f33'), white = hex('#e9e6dd'), LAWN = hex('#5d7440'), PAVE = hex('#b9b3a8');
  /** Cut to a pizzeria's own group when it would hide it. */
  const T = (q: Poly, h: number, D: Batch) => k.cutTo(q, h, D);
  const crown = (D: Batch, q: Poly, y: number, h: number, c: Col, m = 'copper') => taper(D, m, q, y, mid(q), y + h, c);
  const spire = (D: Batch, c: { x: number; z: number }, y: number, h: number, r = 1.2, col: Col = hex('#9ea4a8')) => D.lathe('steel', c.x, y, c.z, [[r, 0], [r * 0.6, h * 0.5], [0.08, h]], 8, col);

  /* ---------- Lower Manhattan ---------- */
  { // the World Trade Center: One's square base turning into an octagon and back, the memorial's two pools, the towers on Church St
    const c = { x: on(BWY, -72, -300)[0], z: on(BWY, -72, -300)[1] }, h = tall(417), y0 = 24, s = 21, base = rect({ ...BWY, x: c.x, z: c.z }, -s, s, -s, s), top = ring(c.x, c.z, s, 4, Math.atan2(base[0].z - c.z, base[0].x - c.x) + Math.PI / 4), g = hex('#86a7bb');
    walls(B, base, 0, y0, 'tower', 0, hex('#a9bcc6'), 3);
    base.forEach((a, i) => { const b = base[(i + 1) % 4], t0 = top[i], t1 = top[(i + 3) % 4], tri = (u: V3, v: V3, w: V3) => { const L = Math.hypot(v[0] - u[0], v[2] - u[2]) || 1; B.quad('tower', u, v, w, w, g, [0, u[1], L, v[1], L / 2, w[1], L / 2, w[1]], [i * 3 + 1, 0, 40, h]); };
      tri([b.x, y0, b.z], [a.x, y0, a.z], [t0.x, h, t0.z]); tri([t1.x, h, t1.z], [t0.x, h, t0.z], [a.x, y0, a.z]); });
    roof(B, top, h - 0.5, hex('#a9adad')); B.lathe('steel', c.x, h, c.z, [[13, 0], [13, 5], [9, 5]], 24, hex('#b9bfc2')); spire(B, c, h + 3, tall(541) - h, 1.6, hex('#c4cacd'));
    const at2 = (a: number, o: number) => { const q = on(BWY, a, o); return { x: q[0], z: q[1] }; };
    for (const [a, o, w, d, H, kd, col] of [[-55, -108, 17, 20, 329, 0, '#8fa9b8'], [-28, -106, 14, 18, 298, 0, '#a3bac6'], [-104, -190, 9, 22, 226, 0, '#9db6c4'], [-98, -128, 10, 24, 120, 3, '#cfc6b2']] as const) { const q = rect({ ...BWY, ...at2(a, o) }, -w, w, -d, d); tower(B, q, tall(H), kd, hex(col), R); }
    for (const o of [-245, -198]) { const q = rect({ ...BWY, ...at2(-38, o) }, -14, 14, -14, 14); roof(G, grow(q, 2), 0.3, hex('#4a4b4c'), 'pave'); roof(G, q, 0.36, hex('#16262b'), 'glassy'); roof(G, inset(q, 9), 0.42, hex('#05090b'), 'matte'); }
    const site = k.blocks.find(b => b.name === 'wtc')!.p; for (let i = 0; i < 230; i++) { const a = -8 - R() * 75, o = -275 + R() * 135, q = on(BWY, a, o); if (contains(site, ...q) && [-245, -198].every(v => Math.abs(o - v) > 19 || Math.abs(a + 38) > 19)) tree(q[0], q[1], 0.5 + R() * 0.25); }
    const o = at2(-80, -148), rib = hex('#eceae4'); for (let i = -12; i <= 12; i++) for (const e of [-1, 1]) { const u = i * 2.1, H = 17 * Math.cos((i / 14) * 1.2), a = at2(-80 + u * 0.35, -148 + u), v = (t: number, y: number): V3 => [a.x + BWY.dx * t * e, y, a.z + BWY.dz * t * e]; B.tube('trim', v(8, 0.1), v(2.4, H * 0.8), 0.4, 0.34, 4, rib); B.tube('trim', v(2.4, H * 0.8), v(13 * Math.cos(i / 9), H * 1.35), 0.34, 0.15, 4, rib); } B.box('glassy', { x: o.x, y: 0, z: o.z, rx: BWY.dz, rz: -BWY.dx }, -26, 0, -5, 26, 7, 5, hex('#93a3aa'));
  }
  tower(T(p.chase, 110, B), inset(p.chase, 3), tall(248), 3, hex('#c9cccb'), R);
  tower(T(p.oneWall, 110, B), p.oneWall, tall(199), 1, hex('#ddd0b4'), R, [[0.5, 2], [0.68, 2], [0.82, 2], [0.93, 2]]);
  { tower(T(p.exch20, 110, B), p.exch20, tall(226), 1, hex('#cdbf9f'), R, [[0.4, 3], [0.6, 3], [0.8, 3]]); }
  tower(T(p.water55, 110, B), p.water55, tall(209), 2, hex('#a9a49a'), R);
  { const D = T(p.spruce, 120, B), H = tall(265), st = hex('#b7c0c6'); tower(D, grow(p.spruce, 6).length ? p.spruce : p.spruce, 20, 1, hex('#a0634a'), R); const u = inset(p.spruce, 1.5); u.forEach((_, i) => { const [f, L] = wallOf(u, i), n = Math.max(4, Math.round(L / 2.4)); for (let j = 0; j < n; j++) for (let y = 20; y < H; y += 9) { const o = (q: number, t: number) => 0.9 * Math.sin(q * 1.9 + t * 0.045 + i) + 0.6 * Math.sin(q * 0.7 - t * 0.08), x0 = (L * j) / n, x1 = (L * (j + 1)) / n, y1 = Math.min(H, y + 9); D.quad('tower', at(f, x0, y, o(j, y)), at(f, x1, y, o(j + 1, y)), at(f, x1, y1, o(j + 1, y1)), at(f, x0, y1, o(j, y1)), st, [x0, y, x1, y, x1, y1, x0, y1], [7, 3, L, H]); } }); roof(D, grow(u, 0.6), H, hex('#9a9d9e')); }
  { // the Battery: the round fort, paths, trees; the ferry terminal beside it
    const park = k.blocks.find(b => mid(b.p).z > 660)!.p, c = on(BWY, 166, -56), ci = { x: c[0], z: c[1] };
    const walks: [[number, number], [number, number]][] = [[[-140, 672], c], [c, [-30, 725]], [[40, 672], c], [[20, 672], [-30, 725]], [[-90, 668], [-60, 735]]]; for (const [a, b] of walks) strip(G, 'pave', a, b, 5, 0.22, PAVE);
    for (let i = 0; i < 210; i++) { const x = -160 + R() * 250, z = 664 + R() * 80; if (!contains(inset(park, 5), x, z) || Math.hypot(x - ci.x, z - ci.z) < 21) continue; if (walks.every(([a, b]) => Math.abs((x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]) > 5)) tree(x, z, 0.85 + R() * 0.5); }
    const t = E(70, 122, 700, 728); solid(B, 'glassy', t, -1, 17, hex('#86a3ad'), hex('#c9cdcb')); B.box('steel', { x: 96, y: 17, z: 700, rx: 1, rz: 0 }, -28, 0, -3, 28, 1.2, 2, hex('#d5d8d8')); for (const x of [78, 96, 114]) B.box('matte', { x, y: -4, z: 736, rx: 1, rz: 0 }, -1.2, 0, -8, 1.2, 6, 14, hex('#6b5a45')); }
  { // Battery Park City: offices with stepped tops and pyramids, a winter garden, brick flats, the esplanade
    const o = (x: number, z: number, w: number, d: number, h: number, kd: number, c: string, st: [number, number][] = []) => tower(B, E(x - w, x + w, z - d, z + d), h, kd, hex(c), R, st);
    for (const [x, z, h, t] of [[-388, 412, tall(197), 0], [-452, 420, tall(225), 1], [-440, 474, tall(171), 0], [-378, 466, tall(152), 1]] as const) { BUILT.push([x, z, 19, 19]); const q = o(x, z, 19, 19, h, 3, '#bfa58f', [[0.35, 2.5], [0.62, 2.5]]); if (t) crown(B, inset(q, 1), h, 15, hex('#8fae9f')); else B.lathe('copper', x, h, z, [[13, 0], [11, 5], [6, 9], [0.1, 11]], 20, hex('#8fae9f')); }
    { BUILT.push([-424, 446, 15, 11]); const c = { x: -424, z: 446 }; for (let i = 0; i < 12; i++) { const u = (t: number, r: number): V3 => [c.x + Math.cos(t) * r, 1 + Math.sin(t) * r * 1.15, c.z - 9 + i * 1.7]; for (let j = 0; j < 10; j++) { const t0 = (j / 10) * Math.PI, t1 = ((j + 1) / 10) * Math.PI, z = 1.7; const A = u(t0, 14), C = u(t1, 14); B.quad('glassy', [A[0], A[1], A[2] + z], [A[0], A[1], A[2]], [C[0], C[1], C[2]], [C[0], C[1], C[2] + z], j % 2 ? hex('#9fb8bf') : hex('#7f9aa4')); } } }
    for (const [x, z, w, d, h, kd, c] of [[-425, 262, 18, 14, 74, 0, '#7f98a6'], [-470, 300, 14, 17, 78, 0, '#93a9b3'], [-405, 318, 13, 17, 62, 3, '#b98d6d'], [-440, 345, 17, 12, 66, 3, '#a86a4d'], [-478, 262, 13, 13, 58, 3, '#c0a07c'], [-396, 352, 12, 12, 54, 0, '#8aa0aa']] as const) { o(x, z, w, d, h, kd, c); BUILT.push([x, z, w, d]); }
    const Q = rng(44); for (let i = 0; i < 90; i++) { const x = -465 + Q() * 185, z = 535 + Q() * 110, w = 9 + Q() * 5, d = 9 + Q() * 5, q = E(x - w, x + w, z - d, z + d); if (q.every(v => contains(inset(BPC[2], 9), v.x, v.z)) && !BUILT.some(b => Math.abs(b[0] - x) < b[2] + w + 7 && Math.abs(b[1] - z) < b[3] + d + 7)) { BUILT.push([x, z, w, d]); o(x, z, w, d, 30 + Q() * 34, Q() < 0.25 ? 0 : 3, ['#b0694b', '#c39a74', '#a65f45', '#cdbb9c', '#8fa6b0'][Math.floor(Q() * 5)], Q() < 0.4 ? [[0.8, 2]] : []); } }
    for (const [n, b] of BPC.entries()) { const g = inset(b, 6); if (n !== 1) roof(G, g, 0.16, LAWN, 'lawn'); for (let i = 0; i < 90; i++) { const xs = g.map(v => v.x), zs = g.map(v => v.z), x = Math.min(...xs) + R() * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + R() * (Math.max(...zs) - Math.min(...zs)); if (contains(inset(g, 3), x, z) && !BUILT.some(q => Math.abs(q[0] - x) < q[2] + 3 && Math.abs(q[1] - z) < q[3] + 3)) tree(x, z, 0.6 + R() * 0.4); } } BUILT.length = 0;
    for (const b of BPC) b.forEach((_, i) => { const [f, L] = wallOf(inset(b, 2), i); for (let t = 4; t < L; t += 8) if (R() < 0.8) { const v = at(f, t, 0, 0); tree(v[0], v[2], 0.55 + R() * 0.3); } }); }
  { const D = T(p.leonard, 110, B), H = tall(250), c = mid(p.leonard), Q = rng(9); for (let y = 0; y < H; y += 7.4) { const j = y > H * 0.7 ? 3.4 : y > 14 ? 1.5 : 0.3, s = y > H * 0.7 ? 8.5 : 9.5, q = rect({ ...BWY, x: c.x + (Q() - 0.5) * j * 2, z: c.z + (Q() - 0.5) * j * 2 }, -s - Q() * j * 0.5, s + Q() * j * 0.5, -s - Q() * j * 0.5, s + Q() * j * 0.5); walls(D, q, y, Math.min(H, y + 7.2), 'tower', 0, hex('#9fb3be'), y); roof(D, q, Math.min(H, y + 7.2), hex('#d6d8d6')); } }
  { const D = T(p.longlines, 100, B), H = tall(170), c = hex('#b9a08c'); solid(D, 'plaster', inset(p.longlines, 4), 0, H, c); const q = inset(p.longlines, 4); q.forEach((_, i) => { const [f, L] = wallOf(q, i); for (const x of [L * 0.18, L * 0.62]) D.box('plaster', f, x, 0, 0, x + L * 0.2, H + 2, 3.2, shade(c, 0.94)); }); }

  /* ---------- the Village ---------- */
  { walls(W, p.bobst, 0, 46, 'tower', 3, hex('#a4553f'), 3); roof(W, p.bobst, 45.4, hex('#7f6a60')); solid(W, 'plaster', inset(p.bobst, 9), 45, 49, hex('#93503d')); }
  { // Washington Square: paths meeting at the fountain, the arch at the foot of Fifth Avenue
    const q = k.blocks.find(b => b.name === 'washington')!.p, c = { x: 131, z: -156 }, z0 = Math.min(...q.map(v => v.z)); roof(G, ring(c.x, c.z, 24, 32), 0.3, hex('#c2bbae'), 'pave'); B2(G, c.x, c.z); for (const v of q) strip(G, 'pave', [v.x, v.z], [c.x, c.z], 6, 0.24, PAVE); for (const v of [[c.x, z0], [c.x, -100], [80, c.z], [215, c.z]] as const) strip(G, 'pave', v, [c.x, c.z], 8, 0.25, PAVE);
    for (let i = 0; i < 330; i++) { const x = 62 + R() * 145, z = z0 + R() * 112, d = [...q.map(v => [v.x, v.z] as const), [c.x, z0] as const, [c.x, -100] as const, [80, c.z] as const, [215, c.z] as const]; if (contains(inset(q, 5), x, z) && Math.hypot(x - c.x, z - c.z) > 28 && Math.hypot(x - c.x, z - z0 - 12) > 17 && d.every(v => { const L = Math.hypot(v[0] - c.x, v[1] - c.z), t = ((x - c.x) * (v[0] - c.x) + (z - c.z) * (v[1] - c.z)) / L; return t < 0 || Math.abs(((x - c.x) * (v[1] - c.z) - (z - c.z) * (v[0] - c.x)) / L) > 6; })) tree(x, z, 0.8 + R() * 0.55); } }
  { // the West 4th Street courts, and Father Demo Square
    const q = k.blocks.find(b => b.name === 'courts')!.p, m = mid(q); roof(G, inset(q, 3), 0.2, hex('#8b8f8d'), 'pave'); const f: Frame = { x: m.x, y: 0.3, z: m.z, rx: 1, rz: 0 }, court = (x: number, z: number, w: number, d: number, c: string) => { const u = sub(f, x, 0, z); G.quad('pave', at(u, -w, 0, d), at(u, w, 0, d), at(u, w, 0, -d), at(u, -w, 0, -d), hex(c)); for (const [a, b, e, g] of [[-w, -d, w, -d], [-w, d, w, d], [-w, -d, -w, d], [w, -d, w, d], [0, -d, 0, d]]) strip(G, 'paint2', [u.x + a, u.z + b], [u.x + e, u.z + g], 0.22, 0.34, white); for (const s of [-1, 1]) { G.box('steel', u, s * (w - 0.1) - 0.08, 0, -0.08, s * (w - 0.1) + 0.08, 3.4, 0.08, dark); G.box('trim', u, s * (w - 0.9) - 0.05, 2.8, -0.9, s * (w - 0.9) + 0.05, 3.9, 0.9, white); } };
    court(-14, -6, 14, 7.6, '#3f6b52'); court(-14, 12, 9, 5, '#8a4236'); court(18, 0, 7, 12, '#8a4236'); q.forEach((_, i) => { const [e, L] = wallOf(inset(q, 3), i); for (let x = 0; x <= L; x += 3) G.box('iron', e, x - 0.04, 0.2, -0.04, x + 0.04, 5, 0.04, dark); for (const y of [2.6, 5]) G.box('iron', e, 0, y - 0.04, -0.03, L, y + 0.04, 0.03, dark); });
    const d = k.blocks.find(b => b.name === 'demo')!.p, c = mid(d); roof(G, inset(d, 2), 0.24, hex('#a0988c'), 'pave'); B2(G, c.x, c.z, 0.45);
    const bed = inset(d, 6); bed.forEach((_, i) => { const [e, L] = wallOf(bed, i); for (let x = 2; x < L - 7; x += 9) { G.box('granite', e, x, 0.24, -2.6, x + 6, 0.75, 0, hex('#a9a296')); G.quad('lawn', at(e, x + 0.2, 0.78, -0.2), at(e, x + 5.8, 0.78, -0.2), at(e, x + 5.8, 0.78, -2.4), at(e, x + 0.2, 0.78, -2.4), LAWN); const v = at(e, x + 3, 0, -1.3); tree(v[0], v[2], 0.6 + R() * 0.25); G.box('matte', e, x + 0.8, 0.62, -3.5, x + 3.2, 0.72, -2.9, hex('#6d4a30')); G.box('matte', e, x + 0.8, 0.72, -2.95, x + 3.2, 1.15, -2.88, hex('#6d4a30')); } });
    for (let i = 0; i < 10; i++) { const x = c.x + (R() - 0.5) * 42, z = c.z + (R() - 0.5) * 60; if (contains(inset(d, 3), x, z) && Math.hypot(x - c.x, z - c.z) > 8) tree(x, z, 0.65 + R() * 0.3); } }

  /* ---------- Midtown (its west side: towns.ts) ---------- */
  { const m = mid(p.garden); N.lathe('plaster', m.x, 0, m.z, [[23, 0], [23, 30], [20, 33], [0, 31]], 36, hex('#b7aa97')); }
  for (const [x, z, h, s] of [[-370, -925, 296, 15], [-335, -936, 387, 16], [-372, -1004, 308, 14], [-335, -1003, 279, 13], [-370, -1070, 305, 14]] as const) { const q = E(x - s, x + s, z - s, z + s), H = tall(h); walls(N, q, 0, H - 22, 'tower', 0, glass, h); const a = q.map((v, i) => ({ ...v, y: H - 22 + (i < 2 ? 24 : 4) })); q.forEach((v, i) => { const j = (i + 1) % 4, b = q[j]; N.quad('tower', [b.x, H - 22, b.z], [v.x, H - 22, v.z], [v.x, a[i].y, v.z], [b.x, a[j].y, b.z], glass, [0, 3, 2 * s, 3, 2 * s, 24, 0, 24], [h, 0, 2 * s, H]); }); N.quad('glassy', ...([3, 2, 1, 0].map(i => [a[i].x, a[i].y, a[i].z]) as [V3, V3, V3, V3]), hex('#8fa9b5')); }
  { const m = mid(p.vanderbilt), H = tall(397); taper(N, 'tower', p.vanderbilt, 0, inset(p.vanderbilt, 9), H, glass); walls(N, inset(p.vanderbilt, 5), 0, H - 16, 'tower', 0, glass, 4); roof(N, inset(p.vanderbilt, 9), H, glass); spire(N, m, H, 14); }
  tower(N, inset(p.skinny, 5), tall(426), 3, hex('#e6e4dd'), R); tower(N, inset(p.skinny2, 4), tall(440), 0, hex('#a7bfca'), R, [[0.6, 1.5], [0.85, 1.5]]); tower(N, inset(p.nyt, 6), tall(228), 2, hex('#b9bdbb'), R); tower(N, p.yorker, 112, 1, hex('#a5795a'), R, [[0.4, 4], [0.6, 4], [0.8, 4]]);
  { const q = inset(p.citi, 2), H = tall(279); walls(N, q, 0, H - 22, 'tower', 2, hex('#d3d8d9'), 4); const m = mid(q), hi = (v: { x: number }) => H - 22 + (v.x > m.x ? 22 : 0); q.forEach((v, i) => { const b = q[(i + 1) % 4]; N.quad('steel', [b.x, H - 22, b.z], [v.x, H - 22, v.z], [v.x, hi(v) + 0.01, v.z], [b.x, hi(b) + 0.01, b.z], hex('#cdd2d3')); }); N.quad('steel', ...([3, 2, 1, 0].map(i => [q[i].x, hi(q[i]), q[i].z]) as [V3, V3, V3, V3]), hex('#dfe3e4')); }

  historic(k); bridges(k); shoreline(k); liberty(k); ellis(k);
}
const BUILT: number[][] = [];
/** A fountain basin. */
function B2(G: Batch, x: number, z: number, k = 1) { G.lathe('granite', x, 0.3, z, [[11 * k, 0], [11 * k, 0.8], [10 * k, 0.8], [10 * k, 0.2]], 28, hex('#b7b2a6')); roof(G, ring(x, z, 10 * k, 24), 0.75, hex('#5f7f85'), 'glassy'); G.lathe('trim', x, 0.7, z, [[0.9 * k, 0], [0.35 * k, 3.4 * k], [0.05, 6 * k]], 8, hex('#e8eef0')); }
/* ---------- bridges ---------- */
/** A suspension bridge along a line: s = metres from its origin. */
function span(B: Batch, g: Grid, o: { t: [number, number]; ends: [number, number]; land: [number, number]; y: number; top: number; w: number; across: number[]; col: Col; cable: Col; stays: boolean; leg: (f: Frame) => void }) {
  const [t0, t1] = o.t, [e0, e1] = o.ends, [l0, l1] = o.land, P = (s: number, y: number, x: number): V3 => { const v = on(g, s, x); return [v[0], y, v[1]]; }, W = o.w / 2;
  const deck = (s: number) => { const r = s < e0 ? (s - l0) / (e0 - l0) : s > e1 ? (l1 - s) / (l1 - e1) : 1; return 1 + (o.y - 1) * Math.max(0, Math.min(1, r)) ** 0.9 + (r >= 1 ? 3.2 * Math.sin(((s - e0) / (e1 - e0)) * Math.PI) : 0); };
  for (let s = l0; s < l1; s += 10) { const n = Math.min(l1, s + 10), a = deck(s), b = deck(n), th = s > e0 && s < e1 ? 3 : 2;
    B.quad('road', P(s, a, -W), P(s, a, W), P(n, b, W), P(n, b, -W), hex('#6b6d6e')); for (const x of [-W, W]) for (const e of [1, -1]) { const q = [P(s, a - th, x), P(n, b - th, x), P(n, b + 1.1, x), P(s, a + 1.1, x)] as [V3, V3, V3, V3]; if (e > 0) B.quad('matte', ...q, o.col); else B.quad('matte', q[3], q[2], q[1], q[0], o.col); }
    B.quad('matte', P(s, a - th, W), P(s, a - th, -W), P(n, b - th, -W), P(n, b - th, W), shade(o.col, 0.6)); for (const x of [-W * 0.55, -W * 0.28, W * 0.28, W * 0.55]) B.quad('paint2', P(s, a + 0.05, x - 0.12), P(s, a + 0.05, x + 0.12), P(s + 4, a + 0.05 + (b - a) * 0.4, x + 0.12), P(s + 4, a + 0.05 + (b - a) * 0.4, x - 0.12), hex('#d9d6cc'));
    if (o.stays && s >= e0 - 60 && s < e1 + 60) B.quad('trim', P(s, a + 2, -2.2), P(s, a + 2, 2.2), P(n, b + 2, 2.2), P(n, b + 2, -2.2), hex('#a58d6d')); // the boardwalk
    if ((s < e0 || s >= e1) && a > 6 && Math.round(s / 10) % 2 === 0) B.box('granite', { x: P(s, 0, 0)[0], y: 0, z: P(s, 0, 0)[2], rx: g.dz, rz: -g.dx }, -W * 0.85, 0, -1.6, W * 0.85, a - th, 1.6, hex('#a79c8a')); }
  for (const s of o.t) { const v = P(s, 0, 0); o.leg({ x: v[0], y: 0, z: v[2], rx: g.dz, rz: -g.dx }); }
  for (const s of o.ends) { const v = P(s, 0, 0); B.box('granite', { x: v[0], y: 0, z: v[2], rx: g.dz, rz: -g.dx }, -W - 1, -1, -9, W + 1, deck(s) - 0.2, 9, hex('#a99c86')); }
  const cable = (s: number) => { const m = (t0 + t1) / 2; if (s >= t0 && s <= t1) { const q = (s - m) / ((t1 - t0) / 2), lo = deck(m) + 3; return lo + (o.top - lo) * q * q; } const [e, t] = s < t0 ? [e0, t0] : [e1, t1], q = (s - e) / (t - e), lo = deck(e) + 1; return lo + (o.top - lo) * (q * 0.62 + q * q * 0.38); };
  for (const x of o.across) { for (let s = e0; s < e1 - 0.1; s += 7) { const n = Math.min(e1, s + 7); B.tube('cable', P(s, cable(s), x), P(n, cable(n), x), 0.32, 0.32, 5, o.cable); if (cable(s) - deck(s) > 2) B.tube('cable', P(s, deck(s) + 0.5, x), P(s, cable(s), x), 0.08, 0.08, 3, o.cable); }
    if (o.stays) for (const t of o.t) for (const e of [-1, 1]) for (let i = 1; i <= 6; i++) { const s = t + e * i * 14; if (s > e0 && s < e1) B.tube('cable', P(t, o.top - 1.5, x), P(s, deck(s) + 0.5, x), 0.07, 0.07, 3, o.cable); } }
}
function bridges({ B }: Ctx) {
  const st = hex('#a1927b'), steel = hex('#6c88a0'), grey = hex('#8b9196');
  span(B, BRIDGE, { t: [262, 545], ends: [150, 624], land: [34, 624], y: 26, top: 61, w: 19, across: [-8.6, -3, 3, 8.6], col: hex('#8d7f6b'), cable: hex('#a8a194'), stays: true, leg: f => { // granite towers, each with two pointed arches
    B.box('granite', f, -13.5, -7, -6, 13.5, 3, 6, shade(st, 0.8)); B.box('granite', f, -12, 3, -4.6, 12, 25, 4.6, st); for (const [a, b] of [[-12, -7.6], [-2, 2], [7.6, 12]]) B.box('granite', f, a, 25, -4, b, 54, 4, st);
    for (const c of [-4.8, 4.8]) for (let i = 0; i < 18; i++) { const w = 2.85 * (1 - ((i + 0.5) / 18) ** 1.7), y = 43 + i * 0.622; B.box('granite', f, c - 2.85, y, -3.9, c - w, y + 0.622, 3.9, st); B.box('granite', f, c + w, y, -3.9, c + 2.85, y + 0.622, 3.9, st); }
    B.box('granite', f, -12, 54, -4.2, 12, 60.5, 4.2, st); B.box('granite', f, -12.8, 60.5, -5, 12.8, 62, 5, shade(st, 1.08)); B.box('granite', f, -12.2, 62, -4.4, 12.2, 63.2, 4.4, st); } });
  const steelLeg = (c: Col, H: number, W: number) => (f: Frame) => { B.box('granite', f, -W - 3, -7, -6, W + 3, 4, 6, hex('#a79c8a')); for (const x of [-W, -W * 0.36, W * 0.36, W]) B.box('matte', f, x - 1.1, 4, -1.8, x + 1.1, H, 1.8, c); for (const y of [16, 36, H - 6]) B.box('matte', f, -W, y, -1.4, W, y + 2.6, 1.4, c); for (const [a, b] of [[-W, -W * 0.36], [W * 0.36, W]]) for (let y = 38; y < H - 8; y += 12) { B.tube('matte', at(f, a, y, 0), at(f, b, y + 10, 0), 0.4, 0.4, 4, c); B.tube('matte', at(f, b, y, 0), at(f, a, y + 10, 0), 0.4, 0.4, 4, c); } for (const x of [-W, -W * 0.36, W * 0.36, W]) B.lathe('matte', at(f, x, 0, 0)[0], H, at(f, x, 0, 0)[2], [[1.4, 0], [1.2, 2], [0.1, 3.4]], 8, c); };
  span(B, BRIDGES[2][0], { t: [172, 492], ends: [70, 650], land: [-20, 650], y: 26, top: 64, w: 24, across: [-11, -4, 4, 11], col: steel, cable: steel, stays: false, leg: steelLeg(steel, 64, 11) });
  span(B, { x: 400, z: -112, dx: 0.995, dz: 0.1 }, { t: [140, 400], ends: [70, 500], land: [-10, 640], y: 27, top: 62, w: 24, across: [-11, 11], col: grey, cable: grey, stays: false, leg: steelLeg(grey, 62, 11) });
}

/* ---------- piers, boats, islands ---------- */
/** Small boats at their berths, drawn as part of the district: [x, z, turn]. */
export function moor(B: Batch, R: () => number, berths: [number, number, number][]) {
  const white = hex('#e9e6dd');
  for (const [x, z, r] of berths) { const s = new Batch(TILE), c = Math.cos(r), n = Math.sin(r); boat(s, 9 + R() * 7, 3.4, white, 1, white); s.bufs.delete('foam');
    for (const [m, b] of s.bufs) { const to = B.buf(m), k = to.p.length / 3; for (let i = 0; i < b.p.length; i += 3) { to.p.push(b.p[i] * c + b.p[i + 2] * n + x, b.p[i + 1], b.p[i + 2] * c - b.p[i] * n + z); to.n.push(b.n[i] * c + b.n[i + 2] * n, b.n[i + 1], b.n[i + 2] * c - b.n[i] * n); } to.c.push(...b.c); to.u.push(...b.u); for (const j of b.i) to.i.push(k + j); } }
}
export function boat(B: Batch, L: number, W: number, hull: Col, decks: number, top: Col, band?: Col) {
  const H = 1.6 + L / 40, f: Frame = { x: 0, y: 0, z: 0, rx: 1, rz: 0 }, P = (y: number, k: number): V3[] => [[-L / 2, y, W / 2 * k], [L * 0.28, y, W / 2 * k], [L / 2 + (k > 0.95 ? 1 : 0), y, 0], [L * 0.28, y, -W / 2 * k], [-L / 2, y, -W / 2 * k]], a = P(-2.4, 0.86), b = P(H - 2.4, 1);
  a.forEach((_, i) => { const j = (i + 1) % 5; B.quad('gloss', a[i], a[j], b[j], b[i], hull); }); B.quad('matte', b[0], b[1], b[3], b[4], hex('#8d9292')); B.quad('matte', b[1], b[2], b[3], b[3], hex('#8d9292'));
  for (let i = 0; i < decks; i++) { const k = 1 - i * 0.12, y = H - 2.4 + i * 2.7; B.box('gloss', f, -L * 0.44 * k, y, -W * 0.42 * k, L * 0.27 * k, y + 2.5, W * 0.42 * k, top); for (const s of [-1, 1]) B.box('darkGlass', f, -L * 0.42 * k, y + 1, s < 0 ? -W * 0.42 * k - 0.04 : W * 0.42 * k - 0.02, L * 0.25 * k, y + 1.9, s < 0 ? -W * 0.42 * k + 0.02 : W * 0.42 * k + 0.04, [1, 1, 1]); if (band) B.box('gloss', f, -L * 0.443 * k, y, -W * 0.425 * k, L * 0.273 * k, y + 0.5, W * 0.425 * k, band); }
  if (decks) { B.box('gloss', f, L * 0.05, H - 2.4 + decks * 2.7, -W * 0.18, L * 0.17, H + decks * 2.7, W * 0.18, top); B.lathe('gloss', -L * 0.12, H - 2.4 + decks * 2.7, 0, [[W * 0.09, 0], [W * 0.08, 3]], 10, band ?? hex('#30343a')); }
  // the wake: uv runs back from the bow and out to either side (drawn by the `foam` material)
  const w = 26 + L * 0.55, l = 60 + L * 3.2, x = L * 0.45; B.quad('foam', [x - l, -2.4, w], [x, -2.4, w], [x, -2.4, -w], [x - l, -2.4, -w], [W / w, 1, 1], [1, 1, 0, 1, 0, -1, 1, -1]);
}
/** Governors Island a little in from its shore, for the trees. */
const ISLE = inset(poly(GOV), 9);
function shoreline({ B, W, G, M, root, movers, tree }: Ctx) {
  const quay = grow(ISLAND, SHORE), R = rng(8), deckC = hex('#b1aba0'), LAWN = hex('#5f7a42'), white = hex('#e8e8e3'), wood = hex('#6b5a45');
  /** The river's edge at a given z: west or east side. */
  const edge = (z: number, west: boolean) => { let x = west ? 1e9 : -1e9; quay.forEach((a, i) => { const b = quay[(i + 1) % quay.length]; if (a.z > z !== b.z > z) { const q = a.x + ((b.x - a.x) * (z - a.z)) / (b.z - a.z); x = west ? Math.min(x, q) : Math.max(x, q); } }); return x; };
  const pier = (z: number, L: number, w: number, west = true, y = 0.1) => { const x = edge(z, west), q = west ? E(x - L, x + 3, z - w / 2, z + w / 2) : E(x - 3, x + L, z - w / 2, z + w / 2); q.forEach((_, i) => { const [f, l] = wallOf(q, i); W.face('matte', f, 0, y - 1.2, l, y, 0, hex('#847d72')); W.face('matte', f, 0, -6, l, y - 1.2, -0.6, hex('#2f2c28')); }); roof(G, q, y, deckC, 'pave'); return { q, x0: west ? x - L : x, x1: west ? x : x + L }; };
  const green = (q: Poly, n: number) => { const g = inset(q, 3); roof(G, g, 0.2, LAWN, 'lawn'); const xs = q.map(v => v.x), zs = q.map(v => v.z); for (let i = 0; i < n; i++) { const x = Math.min(...xs) + R() * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + R() * (Math.max(...zs) - Math.min(...zs)); if (contains(inset(q, 5), x, z)) tree(x, z, 0.45 + R() * 0.3); } };
  green(pier(-250, 120, 26).q, 34); green(pier(-318, 105, 18).q, 14); { const { x0, x1 } = pier(-395, 100, 34); solid(W, 'glassy', E(x0 + 4, x1 - 4, -409, -381), 0, 12, hex('#a9b8bd'), hex('#d3d6d3')); }
  pier(-470, 80, 12); pier(-540, 95, 30); for (const z of [-640, -712, -784, -856]) { const { x0, x1 } = pier(z, 110, 30); solid(W, 'plaster', E(x0 + 4, x1 - 2, z - 13, z + 13), 0, 13, hex(z % 3 ? '#c9c4b6' : '#9fb0b8'), hex('#a9aaa5')); }
  { const { x0, x1 } = pier(-60, 92, 92), o = E(x0 + 3, x1 - 3, -103, -17), i = E(x0 + 24, x1 - 24, -82, -38); solid(W, 'plaster', o, 0, 9, hex('#b9b09c'), hex('#8f938f')); roof(G, i, 9.1, hex('#3f7a3c'), 'lawn'); const c = mid(i); for (const x of [i.map(v => v.x)]) { for (const z of [-82, -60, -38]) strip(G, 'paint2', [Math.min(...x), z], [Math.max(...x), z], 0.4, 9.2, white); for (const q of [Math.min(...x), Math.max(...x), c.x]) strip(G, 'paint2', [q, -82], [q, -38], 0.4, 9.2, white); } }
  pier(90, 125, 14); pier(126, 125, 14); green(pier(172, 135, 22).q, 26); { const { q } = pier(212, 140, 26); green(q, 10); }
  for (const [z, L, w] of [[478, 70, 22], [508, 78, 30], [545, 70, 16]] as const) { const { x0, x1 } = pier(z, L, w, false); if (w === 30) { solid(B, 'glassy', E(x0 + 14, x1 - 5, z - 12, z + 12), 0, 14, hex('#8fa5ad'), hex('#c5c9c6')); roof(G, E(x0 + 18, x1 - 9, z - 8, z + 8), 14.2, LAWN, 'lawn'); } else if (w === 22) { // a tall ship
      const s = new Batch(TILE); boat(s, 52, 9, hex('#23272b'), 0, white); s.bufs.delete('foam'); const m: Frame = { x: 0, y: 0, z: 0, rx: 1, rz: 0 }; for (const x of [-15, 0, 15]) { s.tube('matte', at(m, x, 0, 0), at(m, x, 34, 0), 0.35, 0.15, 6, hex('#c9a878')); for (const y of [12, 19, 26]) s.tube('matte', at(m, x, y, -7 + y / 9), at(m, x, y, 7 - y / 9), 0.16, 0.16, 5, hex('#3a332b')); for (const e of [-1, 1]) s.tube('iron', at(m, x - 5, 1, e * 4), at(m, x, 31, 0), 0.05, 0.05, 3, hex('#222')); } s.tube('matte', at(m, 25, 1, 0), at(m, 40, 6, 0), 0.3, 0.12, 5, hex('#c9a878')); const g = new THREE.Group(); s.build(M, g); g.position.set((x0 + x1) / 2 + 6, 0, z - w / 2 - 6); root.add(g); } }
  { const { x0 } = pier(620, 46, 40, false); for (const dz of [-10, 8]) G.lathe('paint2', x0 + 26, 0.16, 620 + dz, [[6, 0], [6.6, 0]], 20, white); }
  // a marina in the cove at Battery Park City, and slips by the ferry sheds
  moor(B, R, Array.from({ length: 22 }, (_, i) => [-520 - (i % 2) * 15, 384 + Math.floor(i / 2) * 9, i % 2 ? 0 : Math.PI])); G.box('matte', { x: -513, y: -1.6, z: 436, rx: 1, rz: 0 }, -1, 0, -56, 1, 0.5, 56, wood);

  const sail = (L: number, W: number, hull: string, decks: number, top: string, band: string | undefined, a: [number, number], b: [number, number], t: number, v: number) => { const s = new Batch(TILE); boat(s, L, W, hex(hull), decks, hex(top), band ? hex(band) : undefined); const g = new THREE.Group(); s.build(M, g); g.rotation.y = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); root.add(g); movers.push({ o: g, a, b, t, v }); };
  sail(84, 20, '#d9742a', 3, '#e08a3a', undefined, [96, 790], [-330, 2600], 0.12, 7); sail(30, 9, '#f2f2ee', 2, '#f2f2ee', '#2b5f9e', [395, 660], [560, -260], 0.2, 9); sail(30, 9, '#f2f2ee', 2, '#f2f2ee', '#2b5f9e', [640, -420], [385, 800], 0.55, 9); sail(28, 8, '#20304a', 1, '#eef0ee', '#d9a53a', [-560, 320], [-724, 30], 0.3, 8); sail(28, 8, '#20304a', 1, '#eef0ee', '#d9a53a', [-770, 420], [-560, 520], 0.6, 8);
  sail(60, 15, '#5b2a22', 0, '#5b2a22', undefined, [-690, 1700], [-700, -1900], 0.36, 4); sail(20, 7.5, '#1d2a33', 2, '#c9402f', undefined, [-692, 1660], [-702, -1940], 0.374, 4); sail(54, 14, '#eef0ee', 3, '#f4f4f0', '#3a6a9a', [-690, 1700], [-700, -1900], 0.86, 4); sail(26, 7, '#f4f4f0', 1, '#f4f4f0', undefined, [-560, 900], [-600, -1200], 0.4, 8); sail(26, 7, '#e8c23a', 1, '#e8c23a', undefined, [420, 900], [330, 480], 0.4, 8);
  for (const [x, z, h] of [[-660, 640, 16], [-360, 1050, 14], [-360, 1260, 18], [-60, 1060, 13], [-300, 1040, 15], [-700, 330, 14]] as const) { const s = new Batch(TILE); boat(s, h * 0.8, 3.4, white, 0, white); s.bufs.delete('foam'); s.tube('steel', [0.6, 0, 0], [0.6, h, 0], 0.09, 0.06, 5, white); for (const f of [0, 1]) { const T: V3[] = [[0.4, 1.6, 0], [-h * 0.36, 1.6, 0.6], [0.5, h * 0.97, 0]]; if (f) T.reverse(); s.quad('cloth', T[0], T[1], T[2], T[2], white); } s.quad('cloth', [0.8, 1.4, 0], [h * 0.36, 0.4, 0], [0.6, h * 0.8, 0.2], [0.6, h * 0.8, 0.2], white); const g = new THREE.Group(); s.build(M, g); g.rotation.set(0, x % 7, 0.1); root.add(g); movers.push({ o: g, a: [x, z], b: [x + 160, z - 240], t: R(), v: 1.6 }); }
  // Governors Island: Castle Williams, the round fort on its north-west corner; Fort Jay's four-pointed star; the long arched barracks across the island; the hills beyond
  { const red = hex('#94543f'), st = hex('#8d8478'), at2 = (a: number, r: number, x: number, z: number): [number, number] => [x + Math.cos(a) * r, z + Math.sin(a) * r];
    B.lathe('brick', 90, 0, 1152, [[17, 0], [17, 11.6], [17.4, 11.6], [17.4, 12.6], [12.4, 12.6], [12.4, 0.2]], 36, red); for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283, q = at2(a, 17.02, 90, 1152), f: Frame = { x: q[0], y: 0, z: q[1], rx: Math.sin(a), rz: -Math.cos(a) }; for (const y of [1.6, 5, 8.4]) B.box('matte', f, -0.7, y, -0.3, 0.7, y + 1.7, 0.05, hex('#2c2f33'), false); }
    const star = (r: number) => Array.from({ length: 4 }, (_, i) => i * 1.571 + 0.55).flatMap(a => [[-0.785, 0.56], [-0.26, 0.86], [0, 1.3], [0.26, 0.86]].map(([d, k]) => at2(a + d, r * k, 186, 1124))), wall = star(27); G.poly('lawn', star(35), 0.3, hex('#7d9350')); wall.forEach((v, i) => { const w = wall[(i + 1) % wall.length], L = Math.hypot(w[0] - v[0], w[1] - v[1]); B.box('granite', { x: w[0], y: 0, z: w[1], rx: (v[0] - w[0]) / L, rz: (v[1] - w[1]) / L }, 0, 0, -1.4, L, 5, 0, st); });
    for (const [x, z, w, d] of [[186, 1113, 11, 2.6], [186, 1135, 11, 2.6], [175, 1124, 2.6, 8], [197, 1124, 2.6, 8]] as const) { const q = E(x - w, x + w, z - d, z + d); walls(B, q, 0, 6.5, 'far', 0, red, x); roof(B, q, 6.5, hex('#6d6f72')); }
    for (const [x, z, w, d, h] of [[125, 1206, 34, 6, 15], [205, 1206, 34, 6, 15], [97, 1224, 6, 14, 15], [233, 1224, 6, 14, 15], [270, 1150, 5, 7, 8], [276, 1172, 5, 7, 8], [284, 1194, 5, 7, 8], [288, 1216, 5, 7, 8]] as const) { const q = E(x - w, x + w, z - d, z + d); walls(B, q, 0, h, 'far', 0, h > 9 ? hex('#a05a44') : hex('#d6bd7f'), x); roof(B, q, h, hex('#74767a')); } { const f: Frame = { x: 165, y: 0, z: 1212.4, rx: 1, rz: 0 }; B.box('brick', f, -6.2, 7, -12.8, 6.2, 19, 0.4, hex('#a05a44')); for (const x of [-5, 5]) B.box('brick', f, x - 1.2, 0, -12.8, x + 1.2, 7, 0.4, hex('#a05a44')); B.lathe('copper', 165, 19, 1206, [[3, 0], [2.4, 3], [0.2, 6]], 12, hex('#6fa58f')); }
    for (const [x, z, r, h] of [[130, 1312, 32, 13], [178, 1296, 26, 9], [110, 1346, 20, 7]] as const) G.lathe('lawn', x, -0.1, z, [[r, 0], [r * 0.72, h * 0.45], [r * 0.4, h * 0.86], [0.1, h]], 26, hex('#6d8a48')); roof(G, ring(165, 1246, 24, 24), 0.05, hex('#6d8a48'), 'lawn');
    for (let i = 0, n = 0; i < 900 && n < 150; i++) { const x = 45 + R() * 280, z = 1070 + R() * 290; if (!contains(ISLE, x, z) || Math.hypot(x - 186, z - 1124) < 44 || Math.hypot(x - 90, z - 1152) < 23 || (Math.abs(x - 165) < 80 && Math.abs(z - 1214) < 28) || Math.hypot(x - 165, z - 1246) < 26 || (x > 262 && z < 1226 && z > 1140) || [[130, 1312, 32], [178, 1296, 26], [110, 1346, 20]].some(q => Math.hypot(x - q[0], z - q[1]) < q[2])) continue; tree(x, z, 0.8 + R() * 0.5); n++; } }
}
