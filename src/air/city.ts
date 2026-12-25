/* The city: every block of plan.ts filled with buildings, streets, trees and cars, the pizzerias in their real rows
   (src/data/rows.ts), and the shores around. Landmarks stand in landmarks.ts (Manhattan, bridges, harbour) and towns.ts
   (Midtown's west side, Hoboken, Brooklyn). */
import * as THREE from 'three';
import { Batch, TILE, at, hex, rng, shade, sub, type Col, type Frame, type Mats, type V3 } from '../street/kit';
import { awning, facade, roofBits, styleFor, type Lot, type Shop, type Style } from '../street/buildings';
import type { Signs } from '../street/signs';
import { fleet } from './boats';
import { vehicle } from './vehicles';
import { cityTree, foliageMaterials, plantTrees, type TreeAt } from '../street/trees';
import { PLACES } from '../data/places';
import { ROWS, type Piece, type Row } from '../data/rows';
import type { Dir } from '../compass';
import { BPC, BRIDGE, DUM, HOB, ISLAND, MWD, SHORE, TOWNS, VIL, WALL, area, clip, contains, grow, inset, lots, mid, on, plan, poly, randomFor, rect, ring, type Block, type Grid, type Poly, type Town, type Zone, NEW } from './plan';
import { landmarks, SITES } from './landmarks';
import { STROLL } from './piers';
import { central, WALKS } from './central';
import { RIVERSIDE, paint, paintToRiver, pave, place, road, roads, toRiver } from './roads';
import { shores } from './shores';
import { dumbo } from './dumbo';
import { prospect } from './prospect';
import { midwood } from './midwood';
import { crossing } from './brooklyn-bridge';
import { clouds } from './clouds';
import { towns } from './towns';
import { uptown } from './uptown';
import { hoboken } from './hoboken';
import { newport } from './newport';
import { riverwalk } from './riverwalk';
import { haze } from './mats';
import type { Models, People } from './models';

const box2lot = (p: Poly, h: number, y = 1900): Lot => ({ p: p.map(q => [q.x, q.z]), h, y, box: [Math.min(...p.map(q => q.x)), Math.min(...p.map(q => q.z)), Math.max(...p.map(q => q.x)), Math.max(...p.map(q => q.z))] });
const pts = (p: Poly) => p.map(q => [q.x, q.z] as const);
export const pick = <T,>(a: readonly T[], R: () => number) => a[Math.floor(R() * a.length)];

/* ---------- shapes ---------- */
/** The frame of the wall over edge i, its right end where the edge starts, and its length. */
export function wallOf(p: Poly, i: number): [Frame, number] {
  const a = p[i], b = p[(i + 1) % p.length], L = Math.hypot(b.x - a.x, b.z - a.z); return [{ x: b.x, y: 0, z: b.z, rx: (a.x - b.x) / L, rz: (a.z - b.z) / L }, L];
}
/** Walls round a polygon with windows drawn by the material (`far` or `tower`); kind can differ by edge. */
export function walls(B: Batch, p: Poly, y0: number, y1: number, m: string, kind: number | ((s: number) => number), col: Col, sd: number) {
  p.forEach((a, i) => { const [f, L] = wallOf(p, i); if (L < 0.2) return; B.face(m, f, 0, y0, L, y1, 0, col, [0, y0, L, y0, L, y1, 0, y1], [sd + i, typeof kind === 'number' ? kind : kind(a.s), L, y1]); });
}
export const roof = (B: Batch, p: Poly, y: number, col: Col, m = 'top') => B.poly(m, pts(p), y, col);
/** A plain extruded solid. */
export function solid(B: Batch, m: string, p: Poly, y0: number, y1: number, col: Col, top = col) {
  p.forEach((_, i) => { const [f, L] = wallOf(p, i); if (L > 0.05) B.face(m, f, 0, y0, L, y1, 0, col); }); B.poly(m, pts(p), y1, top);
}
/** Walls leaning in from one polygon to a smaller one with the same corners (or to a point). */
export function taper(B: Batch, m: string, p: Poly, y0: number, q: Poly | { x: number; z: number }, y1: number, col: Col) {
  p.forEach((a, i) => { const j = (i + 1) % p.length, b = p[j], A = Array.isArray(q) ? q[i] : q, C = Array.isArray(q) ? q[j] : q, L = Math.hypot(b.x - a.x, b.z - a.z), win = m === 'tower' ? [[0, y0, L, y0, L, y1, 0, y1], [y1, 0, L, y1]] : []; B.quad(m, [b.x, y0, b.z], [a.x, y0, a.z], [A.x, y1, A.z], [C.x, y1, C.z], col, ...win); });
}
/** A flat ribbon on the ground from a to b. */
export function strip(B: Batch, m: string, a: readonly [number, number], b: readonly [number, number], w: number, y: number, col: Col) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (-(b[1] - a[1]) / L) * (w / 2), z = ((b[0] - a[0]) / L) * (w / 2);
  B.quad(m, [a[0] + x, y, a[1] + z], [b[0] + x, y, b[1] + z], [b[0] - x, y, b[1] - z], [a[0] - x, y, a[1] - z], col);
}

/* ---------- colours ---------- */
export const WALLS: Record<string, string[]> = {
  village: ['#8e4a38', '#a0573f', '#7d3f31', '#a8603f', '#96503f', '#8a4433', '#b0674a', '#7a4f3d', '#6d3a2e', '#d8cbb2', '#e2ddd1', '#a39c92', '#cfc0a8', '#5a3a30', '#c9a67c'],
  nyu: ['#b98a68', '#c9ab86', '#a3664c', '#d8cdb8', '#8c4f3c', '#bba288', '#9c9288', '#dcd6c8'],
  soho: ['#e3dccd', '#cfc4b0', '#d9d1c2', '#b8a88e', '#9b5a43', '#a8b0b3', '#6b625a', '#ece7db', '#8d5140', '#c4b79f'],
  les: ['#94503d', '#a55e45', '#83443a', '#b7775a', '#c7a07a', '#d6c8ae', '#7a4a3b', '#dedacf', '#a99c8c', '#9b4b3c'],
  hoboken: ['#8e4a38', '#a0573f', '#6d3a2e', '#7a4f3d', '#b0674a', '#5f4034', '#96503f', '#c9a67c', '#d8cbb2', '#a8603f', '#8b5a45', '#b9ad9c'],
  uptown: ['#a5523f', '#8f4a3a', '#b5674c', '#9c5b45', '#b98d6d', '#c9b697', '#d9d3c6', '#8b8782', '#6f6a66', '#e2ddd1'],
  dumbo: ['#8f4a37', '#a3583f', '#9a4e3a', '#7d4030', '#b06a4c', '#c9b697', '#d6cfc0', '#a99b88'],
  stone: ['#cfc4ae', '#bfb198', '#d6cdbb', '#a8967c', '#b9a58a', '#8d7a66', '#8a5c48', '#c9bda6', '#ddd6c6'],
  glass: ['#7d99ab', '#5d7a8c', '#8fa9b5', '#6d8fa6', '#47606f', '#9db4bd', '#39474f'],
  roof: ['#d2d0ca', '#c4c1ba', '#dedcd6', '#b5b0a6', '#a39d92', '#8d8a85', '#6f6e6d', '#55565a', '#bcb7ad', '#cfc9bd', '#c0c6c4'],
};
const zoneWalls = (z: Zone) => WALLS[z === 'village' || z === 'nyu' || z === 'les' || z === 'hoboken' || z === 'dumbo' ? z : z === 'tribeca' || z === 'soho' ? 'soho' : 'stone'];

/* ---------- what stands on a roof ---------- */
/** A wooden water tank on its iron legs. */
export function tank(B: Batch, x: number, y: number, z: number, k = 1, legs = 3) {
  const w = hex('#6f523a'), d = hex('#2b2826'), f: Frame = { x, y, z, rx: 1, rz: 0 };
  for (const [a, b] of [[-1.1, -1.1], [1.1, -1.1], [1.1, 1.1], [-1.1, 1.1]]) B.box('iron', f, a * k - 0.09, 0, b * k - 0.09, a * k + 0.09, legs, b * k + 0.09, d);
  B.box('iron', f, -1.35 * k, legs - 0.15, -1.35 * k, 1.35 * k, legs, 1.35 * k, d); B.lathe('matte', x, y + legs, z, [[1.75 * k, 0], [1.68 * k, 3.3 * k]], 12, w); B.lathe('matte', x, y + legs + 3.3 * k, z, [[1.95 * k, 0], [0.05, 1.2 * k]], 12, d);
}
/** Parapet, bulkhead, chimneys, condensers, skylights, vents; more on a bigger roof. */
export function rooftop(B: Batch, p: Poly, h: number, wall: Col, R: () => number, tall: boolean) {
  const Y = h - 0.7, col = hex(pick(WALLS.roof, R)); roof(B, p, Y, col);
  p.forEach((_, i) => { const [f, L] = wallOf(p, i); if (L < 0.4) return; B.quad('trim', at(f, L, Y, -0.3), at(f, 0, Y, -0.3), at(f, 0, h, -0.3), at(f, L, h, -0.3), shade(wall, 0.8)); B.quad('trim', at(f, 0, h, 0), at(f, L, h, 0), at(f, L, h, -0.3), at(f, 0, h, -0.3), hex('#b3aca0')); });
  let L = 0, k = 0; p.forEach((_, i) => { const l = wallOf(p, i)[1]; if (l > L) { L = l; k = i; } });
  const [e] = wallOf(p, k), c = mid(p), A = area(p), g: Frame = { x: c.x, y: Y, z: c.z, rx: e.rx, rz: e.rz }, r = Math.sqrt(A) / 2, dark = hex('#3a3b3d'), grey = hex('#a9a9a6');
  const spot = () => { const a = R() * 6.28, q = R() * r * 0.75, s = sub(g, Math.cos(a) * q, 0, Math.sin(a) * q); return contains(inset(p, 1), s.x, s.z) ? s : null; };
  if (R() < 0.75) { const w = 1 + R() * 0.8 + (A > 400 ? 1.5 : 0), d = 1.5 + R(), q = R() < 0.5 ? wall : hex(pick(['#8f8a82', '#b9b2a6', '#7a5c4b'], R)), y = tall ? 4 : 2.6; B.box('plaster', g, -w, 0, -d, w, y, d, q); B.box('trim', g, -w - 0.1, y, -d - 0.1, w + 0.1, y + 0.12, d + 0.1, hex('#8d877d')); B.box('matte', g, -0.45, 0, d, 0.45, 2, d + 0.03, dark, false); }
  if (h > 17 && A > 150 && R() < (h > 24 ? 0.6 : 0.28)) { const s = sub(g, (R() < 0.5 ? -1 : 1) * r * 0.45, 0, (R() - 0.5) * r * 0.5); if (contains(inset(p, 2), s.x, s.z)) tank(B, s.x, Y, s.z, A > 300 ? 1.2 : 0.95, 2.4 + R() * 2); }
  for (let i = 0, n = Math.min(14, 2 + A / 60); i < n; i++) {
    const s = spot(), q = R(); if (!s) continue;
    if (q < 0.34) { for (let j = 0, m = 1 + Math.floor(R() * 3); j < m; j++) { B.box('matte', s, j * 1.3, 0.15, -0.45, j * 1.3 + 0.95, 1, 0.5, grey); B.poly('matte', pts(ring(...((v: V3) => [v[0], v[2]] as const)(at(s, j * 1.3 + 0.47, 0, 0.02)), 0.34, 8)), Y + 1.02, dark); } }
    else if (q < 0.55) { B.box('brick', s, -0.35, 0, -0.5, 0.35, 1.7, 0.5, shade(wall, 0.8)); B.box('matte', s, -0.2, 1.7, -0.3, 0.2, 2.05, 0.3, hex('#8a4a35')); }
    else if (q < 0.72) { B.box('matte', s, -0.7, 0, -1, 0.7, 0.4, 1, hex('#8a8883')); B.box('darkGlass', s, -0.6, 0.4, -0.9, 0.6, 0.5, 0.9, [1, 1, 1]); }
    else if (q < 0.86) B.box('matte', s, -0.12, 0, -0.12, 0.12, 1.1, 0.12, grey);
    else if (A > 250) { B.box('matte', s, -1.1, 0.3, -2, 1.1, 2, 2, grey); B.box('matte', s, 1.1, 0.7, -0.4, 4.5, 1.2, 0.4, hex('#b9bab8')); }
    else B.box('matte', s, -1.6, 0.02, -1.6, 1.6, 0.14, 1.6, hex('#8b6f52')); // a small deck
  }
}
/** A fire escape as seen from across a street or higher: platforms, rails and stairs. */
function escape(B: Batch, f: Frame, x: number, h: number, fh: number) {
  const c = hex('#262322'), w = 3.4;
  for (let y = 4 + fh * 0.12, i = 0; y < h - fh * 0.8; y += fh, i++) {
    B.box('iron', f, x, y, 0, x + w, y + 0.07, 1, c, false); B.box('iron', f, x, y + 0.86, 0.95, x + w, y + 0.92, 1, c, false); B.box('iron', f, x, y + 0.45, 0.95, x + w, y + 0.49, 1, c, false);
    for (const q of [0, w - 0.05]) B.box('iron', f, x + q, y, 0.95, x + q + 0.05, y + 0.92, 1, c, false);
    if (y + fh < h - fh * 0.8) { const a = i % 2 ? x + 0.5 : x + w - 0.5, b = i % 2 ? x + w - 0.8 : x + 0.8, up = at(f, b, y + fh, 0.45), lo = at(f, a, y, 0.45); B.tube('iron', lo, up, 0.14, 0.14, 3, c); }
  }
}

/* ---------- towers ---------- */
/** A tower: storeys drawn by the `tower` material, optional setbacks [height share, metres in], and plant on the roof. */
export function tower(B: Batch, p: Poly, h: number, kind: number, col: Col, R: () => number, steps: [number, number][] = [], y0 = 0) {
  let q = p, y = y0; const sd = R() * 90, top = hex(pick(WALLS.roof, R));
  for (const [k, d] of [...steps, [1, 0] as [number, number]]) { const y1 = y0 + (h - y0) * k; walls(B, q, y, y1, 'tower', kind, col, sd); y = y1; if (kind === 1 || kind === 3) q.forEach((_, i) => { const [f, L] = wallOf(q, i); if (L > 3) B.box('trim', f, -0.4, y - 0.9, -0.3, L + 0.4, y + 0.3, 0.5, shade(col, 1.06), false); }); const n = d ? inset(q, d) : []; roof(B, q, y - 0.5, top); if (!d || n.length < 3) break; q = n; }
  const m = inset(q, Math.sqrt(area(q)) * 0.2); if (m.length > 2) { solid(B, 'plaster', m, y - 0.6, y + 4.5, shade(col, 0.75), top); const c = mid(m); if (kind === 1 && R() < 0.5) tank(B, c.x, y + 4.5, c.z, 1.2, 2.5); else B.box('matte', { x: c.x, y: y + 4.5, z: c.z, rx: 1, rz: 0 }, -2, 0, -1.5, 2, 1.8, 1.5, hex('#9c9c99'));
    const Q = rng(Math.round(c.x * 7 + c.z * 13)), [e] = wallOf(q, 0), in1 = inset(q, 2.6); // machinery round the bulkhead
    for (let i = 0, n = 4 + area(q) / 110; i < n && in1.length; i++) { const a = in1[Math.floor(Q() * in1.length)], b = in1[Math.floor(Q() * in1.length)], t = Q(), x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; if (contains(m, x, z)) continue; const f: Frame = { x, y: y - 0.5, z, rx: e.rx, rz: e.rz }, w = 0.8 + Q() * 1.4; B.box('matte', f, -w, 0, -w * 0.7, w, 1.2 + Q() * 1.6, w * 0.7, hex(pick(['#a9a9a6', '#8d9092', '#b9bab8', '#6f6e6d', '#8b6f52'], Q))); } }
  return q;
}

/* ---------- one ordinary building ---------- */
/** Hoboken by part: the shops along Washington St, the old rows either side of it, the bigger and newer blocks west of Willow and past 14th. */
const quarter = (p: Poly) => { const c = mid(p), x = c.x - HOB.x, z = c.z - HOB.z, a = x * HOB.dx + z * HOB.dz, o = x * HOB.dz - z * HOB.dx; return o < -214 || a < -770 ? 'new' : Math.abs(o) < 34 ? 'shops' : 'rows'; };
const storeys = (Z: Zone, R: () => number, big: boolean, part = ''): [number, number, number] => { // storeys, metres each, how `far` draws it
  const q = R();
  if (Z === 'village') return q < 0.03 && big ? [9 + R() * 7, 3, 2] : q < 0.3 ? [3, 3.4, 0] : q < 0.55 ? [4, 3.4, 0] : q < 0.88 ? [5, 3.3, 0] : [6, 3.3, 0];
  if (Z === 'nyu') return q < 0.3 && big ? [10 + R() * 9, 3.1, 2] : q < 0.7 ? [5 + R() * 3, 3.6, 1] : [4 + R() * 3, 3.4, 0];
  if (Z === 'soho') return [5 + R() * 2.4, 4.1, 1];
  if (Z === 'tribeca') return q < 0.12 ? [15 + R() * 9, 3.6, 2] : [5 + R() * 4.5, 4.1, 1];
  if (Z === 'hoboken') return part === 'new' ? (q < 0.1 && big ? [7 + R() * 4, 3.1, 2] : q < 0.6 && big ? [5 + R() * 2, 3.3, R() < 0.5 ? 1 : 2] : q < 0.7 ? [4, 3.3, 0] : [5, 3.2, 0]) : part === 'shops' ? [q < 0.22 ? 3 : q < 0.72 ? 4 : 5, 3.5, 0] : [q < 0.42 ? 3 : q < 0.88 ? 4 : 5, 3.4, 0];
  if (Z === 'dumbo') return q < 0.1 && big ? [12 + R() * 6, 3.3, 2] : [4 + R() * 4, 4, 1];
  if (Z === 'les') return q < 0.05 && big ? [11 + R() * 8, 3.1, 2] : [5 + R() * 1.8, 3.1, 0];
  return q < 0.2 ? [16 + R() * 14, 3.3, 2] : q < 0.6 ? [8 + R() * 7, 3.7, 1] : [5 + R() * 3, 3.4, 0];
};
interface Near { x: number; z: number; r: number }
export function house(B: Batch, S: Signs, p: Poly, Z: Zone, R: () => number, near: Near[], far: boolean) {
  const A = area(p), part = Z === 'hoboken' ? quarter(p) : '', [n, fh, look] = storeys(Z, R, A > 160, part), h = Math.floor(n) * fh + 1.2, hue = pick(part === 'new' && look === 1 ? WALLS.uptown.slice(0, 5) : look === 2 && R() < 0.6 ? [...WALLS.stone, '#e6e2d8', '#8a4e3c'] : part === 'new' ? WALLS.uptown : zoneWalls(Z), R), wall = shade(hex(hue), 0.9 + R() * 0.2);
  if (look === 2 && R() < (part ? 0.05 : 0.22)) { tower(B, inset(p, 1).length ? inset(p, 1) : p, h, R() < 0.6 ? 0 : 2, hex(pick(WALLS.glass, R)), R); return h; }
  const close = (i: number) => { const a = p[i], b = p[(i + 1) % p.length], x = (a.x + b.x) / 2, z = (a.z + b.z) / 2; return a.s === 1 && near.some(q => Math.hypot(q.x - x, q.z - z) < q.r); };
  const shops = R() < (Z === 'soho' || Z === 'les' ? 0.8 : part ? { shops: 0.95, new: 0.2, rows: 0.08 }[part]! : 0.4), sd = R() * 90;
  p.forEach((a, i) => {
    const [f, L] = wallOf(p, i); if (L < 0.2) return;
    if (close(i) && L > 3 && look < 2) { facade(B, S, f, L, h, { ...styleFor(box2lot(p, h), R), storeys: Math.floor(n), wall: hue, ground: shops || L > 14 ? 'shop' : 'home' }, R, true); return; }
    const flats = part && look === 2 && a.s, k = flats ? 3 : a.s === 1 ? look + (shops && look < 2 ? 10 : 0) : a.s === 2 ? look : 4; B.face(flats ? 'tower' : 'far', f, 0, 0, L, h, 0, wall, [0, 0, L, 0, L, h, 0, h], [sd + i, k, L, h]);
    if (a.s === 1 && !far && look < 2 && L > 3) {
      const c = R() < 0.5 ? shade(wall, 0.6) : hex(pick(['#4a3a30', '#6b5a49', '#cfc4b0', '#39423d', '#5b2f27'], R)); B.box('trim', f, -0.1, h - 0.4, 0, L + 0.1, h + 0.12, 0.6, c, false); B.box('trim', f, 0, h - 0.95, 0, L, h - 0.4, 0.22, shade(c, 0.9), false);
      if (look === 0 && n > 4.5 && L > 5 && R() < 0.55) escape(B, f, (L - 3.4) * R(), h, (h - 5.2) / (Math.floor(n) - 1));
      if (shops && R() < 0.4) awning(B, S, f, 0.6, Math.min(L - 0.4, 5.5), 3.3, 1.3, pick(['#8c2f25', '#2c5a40', '#24425e', '#3a3a3d', '#a8842c', '#efe6d3'], R));
    }
  });
  if (far) roof(B, p, h - 0.4, hex(pick(WALLS.roof, R))); else rooftop(B, p, h, wall, R, h > 30);
  return h;
}

/* ---------- the pizzerias ---------- */
/** Where each row stands: the left end of its street front (as seen from the street), and which way that front runs. */
const FRONTS: Record<string, { at: [number, number]; r: [number, number]; facing: Dir; look: number; w?: number[]; /** half the angle kept clear in front, radians */ clear?: number; /** the row is cut to the shape of its block */ fit?: boolean; /** where the other real rows round it start (`around` in rows.ts) */ around?: { at: [number, number]; r: [number, number] }[] }> = {
  lindustrie: { at: on(VIL, 8.5, -8.3), r: [-VIL.dz, VIL.dx], facing: 'N', look: -0.42, around: [{ at: on(VIL, -8.5, -70), r: [VIL.dz, -VIL.dx] }] },
  mamas: { at: on(VIL, 8.5, 8.3), r: [VIL.dx, VIL.dz], facing: 'W', look: 0.42, around: [{ at: on(VIL, 60.2, -8.3), r: [-VIL.dx, -VIL.dz] }, { at: on(VIL, -25.5, 8.3), r: [VIL.dx, VIL.dz] }, { at: on(VIL, 75.8, 8.3), r: [VIL.dx, VIL.dz] }, { at: on(VIL, 87.8, -8.3), r: [-VIL.dx, -VIL.dz] }] },
  johns: { at: on(VIL, 264.1, -8.3), r: [-VIL.dx, -VIL.dz], facing: 'E', look: 0.42, fit: true, around: [{ at: on(VIL, 245, 8.4), r: [VIL.dx, VIL.dz] }, { at: on(VIL, 190.4, 8.4), r: [VIL.dx, VIL.dz] }, { at: on(VIL, 290.1, -8.3), r: [-VIL.dx, -VIL.dz] }] },
  joes: { at: on(VIL, 331.5, 22.3), r: [VIL.dz, -VIL.dx], facing: 'S', look: -0.45 },
  upside: { at: on(WALL, 138, -9), r: [-WALL.dx, -WALL.dz], facing: 'N', look: 0.35, w: [15.5, 29.5] }, // 67 and 63 Wall St, narrowed to the map's block
  bennys: { at: on(HOB, -378.9, -15), r: [-HOB.dx, -HOB.dz], facing: 'E', look: 0.4, fit: true, around: [{ at: on(HOB, -461.1, 15), r: [HOB.dx, HOB.dz] }] },
  basiles: { at: on(HOB, -60.5, 15), r: [HOB.dx, HOB.dz], facing: 'W', look: 0.42, fit: true, w: [9.6, 8, 8.4, 8.1, 8.6, 8.5], around: [{ at: on(HOB, -9.5, 27.6), r: [HOB.dz, -HOB.dx] }] }, // the whole block front, First to Newark St
  panello: { at: on(HOB, -479, -289), r: [-HOB.dx, -HOB.dz], facing: 'E', look: -0.74, around: [{ at: on(HOB, -521, -271), r: [HOB.dx, HOB.dz] }] },
  lazzaras: { at: [-189.5, -1112.5], r: [1, 0], facing: 'S', look: -0.35, clear: 0.55, around: [{ at: [-120, -1095.5], r: [-1, 0] }, { at: [-127, -1163.5], r: [-1, 0] }] },
  pops: { at: [-220, -1593], r: [0, -1], facing: 'E', look: -0.35 },
  ignazios: { at: on(DUM, 31.5, -8), r: [-DUM.dx, -DUM.dz], facing: 'N', look: 0.56, around: [{ at: on(DUM, 22.5, 16.5), r: [DUM.dx, DUM.dz] }] },
  grimaldis: { at: on(DUM, 12, -54), r: [DUM.dx, DUM.dz], facing: 'S', look: -0.5, clear: 0.6, around: [{ at: on(DUM, 12, -23), r: [-DUM.dz, DUM.dx] }, { at: on(DUM, -12.3, -21.5), r: [DUM.dz, -DUM.dx] }, { at: on(DUM, -12.3, -110.5), r: [DUM.dz, -DUM.dx] }] },
  difara: { at: on(MWD, 12, -8), r: [-MWD.dz, MWD.dx], facing: 'N', look: -0.4, clear: 0.5, w: [6, 5.6, 6.4, 5.4, 11, 5, 5, 7.6], around: [{ at: on(MWD, -12, -60), r: [MWD.dz, -MWD.dx] }, { at: on(MWD, 12, 31), r: [-MWD.dz, MWD.dx] }] },
};
interface Spot { pos: THREE.Vector3; n: [number, number]; /** camera azimuth that shows the front */ theta: number; facing: Dir; w: number; box: Poly }
/** Compressed like the rest of the skyline: true to about 20 storeys, then ever less. */
export const tall = (m: number) => (m < 60 ? m : 60 + (m - 60) * 0.46);

const heightOf = (b: Piece) => b.storeys * (b.tall ? 4.5 : 3.35) + 1.1;
/** The ground a building of a real row stands on, its street front along g, W wide; edges: 3 that front, 1 another street, 2 the back. `block` is what it is cut to. */
function footprint(g: Frame, b: Piece, W: number, block?: Poly): Poly {
  const d = Math.min(b.d, 24); let p = poly([at(g, W, 0, 0), at(g, 0, 0, 0), at(g, 0, 0, -d), at(g, W, 0, -d)].map(q => [q[0], q[2]] as const)).map((q, i) => ({ ...q, s: [3, +(b.corner === 'L'), 2, +(b.corner === 'R')][i] }));
  if (b.cant) { const [x, , z] = at(g, b.cant, 0, 0); p = clip(p, x, z, g.rx + g.rz, g.rz - g.rx, 1); }
  block?.forEach((_, i) => { const [e] = wallOf(block, i); p = clip(p, e.x, e.z, e.rz, -e.rx, 1); }); return p;
}
/** One building of a real row; `s` seeds its windows. */
function building(B: Batch, S: Signs, p: Poly, b: Piece, W: number, s: number, R: () => number, self: Row['self'] | null = null) {
  if (b.own) { b.own(wallOf(p, 0)[0], W, B, S); return; }
  const k = b.look ?? {}, big = b.storeys > 12, glass = k.style === 'glass', h = heightOf(b), base = big ? (glass ? 5.4 : 17.5) : h, wall = hex(b.wall), shops: Shop[] = []; let door: number | undefined;
  if (self) { const [a, c] = self.shopAt ?? [0, Math.min(W, 6)], e = Math.min(c, W - 1.6); const others = (m: number) => { for (let q = 0, n = Math.round(m / 5.5); q < n; q++) shops.push({ ...TRADE[trade++ % TRADE.length] }); }; others(a); const at0 = shops.length; shops.push({ w: e - a - 0.6, name: self.sign, bg: self.signBg ?? '#f3eee4', fg: self.signFg ?? '#c0302a', font: '800 serif', awn: self.awn?.[0], lamps: true, blade: true, frame: k.frame }); others(W - c > 3 ? Math.max(3, W - c) : 0); door = Math.max(0, at0 - 1); }
  else if (k.band) for (const c of [k.band].flat()) shops.push({ ...TRADE[trade++ % TRADE.length], bg: c, fg: lum(c) < 0.45 ? '#f4efe2' : '#22201d', awn: b.awn?.[0], frame: k.frame }); // its real sign colours, an invented name
  const st: Style = { mat: k.style === 'stone' ? 'plaster' : 'brick', wall: b.wall, trim: k.trim ?? '#c9b99e', frame: k.frame ?? '#2b2927', storeys: big ? (glass ? 1 : 5) : b.storeys, arch: b.tall ? 1 : 0, bays: k.bays, shops, door, cornice: big ? null : b.cornice, escape: k.escape ? (self && ((self.shopAt ?? [0, 6])[0] + (self.shopAt ?? [0, 6])[1]) / 2 < W / 2 ? [(k.bays ?? 4) - 2, (k.bays ?? 4) - 1] : [1, 2]) : undefined, /* clear of the pizzeria's sign */ escCol: k.escape, courses: k.style === 'stone', ac: big ? 0 : 0.12, ...b.style };
  if (glass && !big) { tower(B, p, h, 0, wall, R); return; } // a glazed link between two lofts
  const plain: Partial<Style> = { at: undefined, slot: undefined, bays: undefined, escape: undefined, door: undefined }; // round the corner: evenly spaced windows, flats below unless `side` says more
  p.forEach((a, j) => { const [e, L] = wallOf(p, j); if (L < 0.2) return; if (a.s === 3) facade(B, S, e, L, base, st, R, true); else if (a.s === 1 && L > 1.8) facade(B, S, e, L, base, { ...st, ...plain, ...(b.cant && L < 3.2 ? { at: [L / 2], shops: st.shops!.slice(0, 1).map(q => ({ ...q, w: undefined, goods: undefined })) } : { ground: 'home', g: 3.95, shops: [], ...(L > 6 && b.side) }) }, R, true); else B.face('far', e, 0, 0, L, base, 0, wall, [0, 0, L, 0, L, base, 0, base], [s + j, a.s === 2 ? 0 : 4, L, base]); });
  if (k.winAwn && k.bays) { const G = 3.95, H = (h - 0.95 - G) / (b.storeys - 1), e = wallOf(p, 0)[0], ww = Math.min(1.12, (W / k.bays) * 0.52); for (let i = 1; i < b.storeys; i++) for (let q = 0; q < k.bays; q++) { const x = ((q + 0.5) * W) / k.bays; awning(B, S, e, x - ww / 2 - 0.12, x + ww / 2 + 0.12, G + (i - 1) * H + H * 0.24 + Math.min(1.85, H * 0.58) + 0.2, 0.75, k.winAwn); } } // an awning over every window, at facade()'s spacing
  if (big) { const H = tall(b.storeys * 3.6); tower(B, inset(p, 0.4), H, glass ? 0 : 1, wall, R, b.storeys > 30 ? [[0.55, 2.2], [0.75, 2.2], [0.9, 2]] : [[0.72, 2.5]], base); }
  else if (b.hip) { const q = inset(p, 3.2), y = h + 3.2; if (q.length === p.length) { taper(B, 'copper', p, h, q, y, hex(b.hip)); roof(B, q, y, hex('#8fae9f')); } else rooftop(B, p, h, wall, R, false); }
  else roofBits(B, box2lot(p, h), R, wall, st.mat, true, true, b.roof);
}
/** A pizzeria's row; `taken` is the ground it leaves no room on. */
function row(B: Batch, S: Signs, id: string, blocks: Block[]): { spot: Spot; taken: Poly[] } {
  const { at: [x, z], r: [rx, rz], facing, look, w, fit } = FRONTS[id], f: Frame = { x, y: 0, z, rx, rz }, n: [number, number] = [-rz, rx], row = ROWS[id], R = rng(id.charCodeAt(0) * 97 + id.length); let s = 0, spot!: Spot, deep = 0;
  const c = at(f, 2, 0, -2), block = fit ? inset(blocks.find(q => contains(q.p, c[0], c[2]))!.p, 3) : undefined, taken: Poly[] = [];
  [...row.left, row.self, ...row.right].forEach((b, i) => {
    const W = w?.[i] ?? b.w, g = sub(f, s, 0, 0), self = b === row.self ? row.self : null, p = footprint(g, b, W, block); building(B, S, p, b, W, s, R, self); taken.push(grow(p, 0.3)); // a little over the pavement, so that what is left of the block keeps its street edges
    if (self) { const [a, c] = self.shopAt ?? [0, Math.min(W, 6)], q = at(g, Math.min((a + c) / 2, W - 2), 5.2, 0.6); spot = { pos: new THREE.Vector3(...q), n, theta: Math.atan2(n[0], n[1]) + look, facing, w: W, box: p }; }
    s += W; deep = Math.max(deep, Math.min(b.d, 24));
  });
  return { spot, taken: fit ? taken : [poly([at(f, s, 0, 0.5), at(f, 0, 0, 0.5), at(f, 0, 0, -deep), at(f, s, 0, -deep)].map(v => [v[0], v[2]] as const))] };
}
const lum = (c: string) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255); return 0.3 * r + 0.59 * g + 0.11 * b; };
let trade = 0;
const TRADE: Shop[] = [{ name: 'Leroy Coffee', bg: '#20282b', fg: '#efe7d6', font: '600 serif', lamps: true, goods: 'cafe' }, { name: 'FLOWERS', bg: '#dfe3d3', fg: '#365239', awn: '#5e7d5b', goods: 'flowers' }, { name: 'Shoe Repair', bg: '#4b3425', fg: '#f3dfb4', blade: true }, { name: 'Bedford Vintage', bg: '#8a4a2c', fg: '#f6e6c6', font: '600 serif', goods: 'board' }, { name: 'Village Cleaners', bg: '#2d5277', fg: '#f7f7f2' }, { name: 'Jones Books', bg: '#24425e', fg: '#f1e6cc', font: '600 serif', awn: '#24425e', goods: 'books' }];
/** What is left of a block once something has taken its place in it. */
function subtract(p: Poly, q: Poly): Poly[] {
  const out: Poly[] = []; let rest = p;
  q.forEach((_, i) => { const [f] = wallOf(q, i); if (rest.length < 3) return; const o = clip(rest, f.x, f.z, -f.rz, f.rx, 0); if (o.length > 2 && area(o) > 40) out.push(o); rest = clip(rest, f.x, f.z, f.rz, -f.rx, 0); });
  return rest.length > 2 && area(rest) > 1 ? out : [p];
}

/** How far from a block's corner its kerb starts to turn. */
const round = (p: Poly, i: number) => { const a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length]; return Math.min(3.2, Math.hypot(a.x - b.x, a.z - b.z) / 3, Math.hypot(c.x - b.x, c.z - b.z) / 3); };

/** Many copies of one shape, each with its own place, size and tint. */
function scatter(geo: THREE.BufferGeometry, mat: THREE.Material, list: Item[], cast = true) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((t, i) => { o.position.set(t.x, t.y ?? 0, t.z); o.rotation.y = t.r ?? 0; const s = t.s ?? 1; o.scale.set(s, s * (t.sy ?? 1), s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setRGB(...t.c)); });
  m.castShadow = cast; m.receiveShadow = true; return m;
}
interface Item { x: number; y?: number; z: number; r?: number; s?: number; sy?: number; c: Col }
/** Something with a detailed version for near the camera; without a middle it goes by the camera's own distance. */
export interface Lod { x?: number; z?: number; near: THREE.Object3D; far: THREE.Object3D }
/** The same in map cells, so that what is off screen is not drawn. */
function cells(root: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, list: Item[], cast = true) {
  const by = new Map<string, Item[]>(); for (const t of list) { const k = Math.floor(t.x / 420) + ',' + Math.floor(t.z / 420); by.get(k)?.push(t) ?? by.set(k, [t]); } for (const l of by.values()) root.add(scatter(geo, mat, l, cast));
}
type Detail = [THREE.BufferGeometry, THREE.Material, /** for its shadow */ THREE.Material?];
/** In map cells, each with a plain shape for far off and a detailed one (parts sharing the same places) for near. */
function nearFar(root: THREE.Object3D, lod: Lod[], far: [THREE.BufferGeometry, THREE.Material], near: Detail[], list: Item[]) {
  const by = new Map<string, Item[]>(), C = 280; for (const t of list) { const k = Math.floor(t.x / C) + ',' + Math.floor(t.z / C); by.get(k)?.push(t) ?? by.set(k, [t]); }
  for (const [k, l] of by) { const [x, z] = k.split(',').map(v => (+v + 0.5) * C), f = scatter(...far, l), n = new THREE.Group(); for (const [g, m, depth] of near) { const q = new THREE.InstancedMesh(g, m, 0); q.count = l.length; q.instanceMatrix = f.instanceMatrix; q.instanceColor = depth || near.length === 1 ? f.instanceColor : null; if (depth) q.customDepthMaterial = depth; q.castShadow = q.receiveShadow = true; n.add(q); } n.visible = false; root.add(f, n); lod.push({ x, z, near: n, far: f }); }
}
/** A round lumpy crown on a short trunk, about 9 m tall. */
function crown(detail: number, blobs: number, seed: number) {
  const R = rng(seed), B = new Batch({}), P: number[] = [], N: number[] = [], C: number[] = [], v = new THREE.Vector3();
  const blob = (x: number, y: number, z: number, r: number, k: number) => {
    const g = new THREE.IcosahedronGeometry(1, detail), p = g.getAttribute('position'); const o = [R() * 9, R() * 9];
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = 1 + 0.17 * Math.sin(v.x * 5 + o[0]) * Math.sin(v.y * 4.3 + o[1]) + 0.1 * Math.sin(v.z * 7.1 + o[0] * 2 + v.x * 3); P.push(x + v.x * r * q, y + v.y * r * 0.82 * q, z + v.z * r * q); v.y += 0.25; v.normalize(); N.push(v.x, v.y, v.z); C.push(k, k, k); }
  };
  blob(0, 6.3, 0, 2.5, 1); for (let i = 0, n = blobs; i < n; i++) { const a = (i / n) * 6.28 + R(), q = 1.5 + R() * 0.7; blob(Math.cos(a) * q, 5.1 + R() * 1.7, Math.sin(a) * q, 1.5 + R() * 0.7, 0.88 + R() * 0.2); }
  B.tube('t', [0, 0, 0], [0, 4.6, 0], 0.22, 0.16, 5, [1, 1, 1]); const t = B.buf('t'); for (const i of t.i) { P.push(t.p[i * 3], t.p[i * 3 + 1], t.p[i * 3 + 2]); N.push(t.n[i * 3], t.n[i * 3 + 1], t.n[i * 3 + 2]); C.push(0.55, 0.42, 0.5); }
  const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', P], ['normal', N], ['color', C]] as const) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), 3)); return g.scale(1.1, 1.25, 1.1).translate(0, -1.3, 0); // the outline of a leafy tree (cityTree), which takes over close by
}
const PAINTS = ['#e9e8e4', '#e9e8e4', '#c9cbcc', '#8d9296', '#45494d', '#1d1f22', '#1d1f22', '#2b3b55', '#7a1f1f', '#4d5b49', '#b9b2a2'].map(hex), TAXI = hex('#eaa914'), VANS = ['#e9e8e4', '#d8d9d8', '#e4e0d2', '#7d8b96', '#3c4f6b', '#8a3a2c'].map(hex);

/* ---------- everything ---------- */
type XY = readonly [number, number];
interface Traffic { mesh: THREE.InstancedMesh; /** what stands in for it close to the camera */ near?: THREE.InstancedMesh; /** height of what they go on */ y: number; /** metres over which they appear and vanish at a street's end */ ramp: number; cars: { l: { x: number; z: number; dx: number; dz: number; L: number }; t: number; v: number; o: number }[] }
export interface City { root: THREE.Group; /** detail drawn only from low down, and what stands in for it from far up */ low: THREE.Group; high: THREE.Group; spots: Record<string, Spot>; /** what stands in the way of a pizzeria's front */ cut: Record<string, THREE.Group>; traffic: Traffic[]; /** what has a plain and a detailed version */ lod: Lod[]; /** trains */ movers: { o: THREE.Object3D; a: XY; b: XY; t: number; v: number }[]; /** put the boats where they are at a time */ sail(t: number): void; trees: THREE.MeshStandardMaterial }

export async function buildCity(M: Mats['M'], models: Models, folk: People, S: Signs, phone: boolean, tick: (k: number) => Promise<void>): Promise<City> {
  const root = new THREE.Group(), { blocks, streets } = plan(), area4 = Object.fromEntries(['ground', 'north', 'uptown', 'parkwest', 'parkeast', 'stoops', 'west', 'east', 'south', ...Object.keys(TOWNS), ...PLACES.map(p => 'pins-' + p.hood)].map(k => [k, new Batch(TILE)])); // one mesh a material in each, so what is off screen is not drawn
  const G = area4.ground, spots: Record<string, Spot> = {}, cutB: Record<string, Batch> = {}, leafy: { x: number; z: number; c: Col; s: number }[] = [], fine: TreeAt[] = [];
  const greens = ['#567a37', '#62833c', '#4b7033', '#6e8a41', '#66803e', '#7d8c46'].map(hex), PAVE = hex('#b4b0a7'), LAWN = hex('#5d7440'), FLAG = hex('#a8a49b'), PIT = hex('#3a2e22'), LINE = hex('#d9d6cc'), YELLOW = hex('#c9a043');
  const zoneBatch = (t: Town, c: { x: number; z: number }) => (t !== 'manhattan' ? area4[t] : c.z < -1648 ? (c.x < -36 ? area4.parkwest : area4.parkeast) : c.z < -1040 ? area4.uptown : c.z < -560 ? area4.north : c.z > 300 ? area4.south : c.x < 17 ? area4.west : area4.east);
  // hand-placed buildings that reach a planted kerb or lawn: no tree may stand in them
  const built = ([[HOB, -164, -78, 113, 118], [HOB, -562, -419, 113, 118], [NEW, 12, 29, -76, -54], [NEW, 22, 30, -110, -92], [NEW, 180, 201, -263, -257], [NEW, 205, 319, -263, -221], [NEW, 273, 281, -216, -210], [NEW, 210, 225, -56, -33], [NEW, 222, 239, -76, -56],
    [NEW, 248, 272, -57, -32], [NEW, 28, 53, -4, 28], [NEW, 70, 85, -56, -44]] as [Grid, number, number, number, number][]).map(q => rect(...q)), inside = (x: number, z: number) => x < -700 && built.some(q => contains(q, x, z));
  const tree = (x: number, z: number, s: number, R: () => number) => { if (inside(x, z)) return; if (Object.values(spots).some(q => Math.hypot(q.pos.x - x, q.pos.z - z) < 95)) fine.push({ x, z, y: 0.1, dbh: 4 + s * 7, far: true, form: R() < 0.5 ? 1 : 2, tint: 'green' }); else leafy.push({ x, z, c: pick(greens, R), s: s * (0.9 + R() * 0.3) }); };
  const pinsB = (id: string) => area4['pins-' + PLACES.find(p => p.id === id)!.hood], row0: Record<string, ReturnType<typeof row>> = {}; trade = 0; for (const id in FRONTS) { row0[id] = row(pinsB(id), S, id, blocks); spots[id] = row0[id].spot; }
  /** Whether a spot is seen from close enough for kerbs, cornices and street trees. */
  const detail = (t: Town, x: number, z: number) => t !== 'manhattan' || z > -800 || !phone || Object.values(spots).some(q => Math.hypot(q.pos.x - x, q.pos.z - z) < 260);
  const near = Object.values(spots).map(q => ({ x: q.pos.x, z: q.pos.z, r: phone ? 24 : 46 }));
  /** The pizzerias whose fronts something this tall over this footprint would hide from the camera that shows them, joined by '+'. */
  const hides = (p: Poly, h: number) => { const c = mid(p); return Object.keys(spots).filter(id => { const s = spots[id]; if (Math.hypot(s.pos.x - c.x, s.pos.z - c.z) > 110) return false;
    for (const k of [-0.5, 0, 0.5]) for (let w = FRONTS[id].clear ?? 0.3, a = -w; a <= w + 0.01; a += 0.1) for (let t = 3; t < 100; t += 2.5) { if (h < 1 + t * 0.5) break; const e = s.theta + a, x = s.pos.x - s.n[1] * -k * 12 + Math.sin(e) * t, z = s.pos.z + s.n[0] * -k * 12 + Math.cos(e) * t; if (contains(p, x, z)) return true; } return false; }).join('+'); };
  const cutFor = (ids: string) => (cutB[ids] ??= new Batch(TILE));

  /* ground: roadway, blocks, the shore round the island */
  const river = toRiver(streets, blocks);
  roof(G, grow(ISLAND, 33), 0, hex('#77787a'), 'road'); const quay = grow(ISLAND, SHORE); roof(G, quay, -0.12, PAVE, 'pave');
  quay.forEach((_, i) => { const [f, L] = wallOf(quay, i); G.face('concrete', f, 0, -6, L, -0.1, 0, hex('#8b867c')); });
  { const a = grow(ISLAND, 38), b = grow(ISLAND, 50); a.forEach((p, i) => { const j = (i + 1) % a.length; if (p.z < -1500 && a[j].z < -1500) return; G.quad('lawn', [p.x, 0.08, p.z], [a[j].x, 0.08, a[j].z], [b[j].x, 0.08, b[j].z], [b[i].x, 0.08, b[i].z], LAWN); });
    const R = rng(21); for (const d of [14.5, 40.5, 47]) { const e = grow(ISLAND, d); e.forEach((p, i) => { const q = e[(i + 1) % e.length], L = Math.hypot(q.x - p.x, q.z - p.z); for (let t = 5; t < L; t += (9 + R() * 5) * (p.x + q.x < 0 && Math.abs(p.z + ((q.z - p.z) * t) / L + 2160) < 290 ? 0.55 : 1)) { const x = p.x + ((q.x - p.x) * t) / L, z = p.z + ((q.z - p.z) * t) / L; if (z > -2450 && R() < 0.7 && !river.some(c => Math.hypot(x - c.a[0], z - c.a[1]) < 60 && Math.abs((x - c.a[0]) * c.dx + (z - c.a[1]) * c.dz) < 3.5)) leafy.push({ x: x + (R() - 0.5) * 2, z: z + (R() - 0.5) * 2, c: pick(greens, R), s: 0.6 + R() * 0.35 }); } }); }
    const along = (d: number, w: number, m: string, y: number, c: Col, every = 0) => grow(ISLAND, d).forEach((p, i, e) => { const q = e[(i + 1) % e.length], L = Math.hypot(q.x - p.x, q.z - p.z), P = (t: number): XY => [p.x + ((q.x - p.x) * t) / L, p.z + ((q.z - p.z) * t) / L]; if (Math.max(p.z, q.z) < -2450) return; if (!every) strip(G, m, P(0), P(L), w, y, c); else for (let t = 0; t < L; t += every) strip(G, m, P(t), P(t + every / 3), w, y, c); });
    for (const d of [4.6, 8.4, 20.1, 23.7, 27.3]) along(d, 0.18, 'paint2', 0.03, LINE, 9); for (const d of [0.8, 30.9]) along(d, 0.14, 'paint2', 0.03, LINE); for (const d of [12.3, 16.6]) along(d, 0.14, 'paint2', 0.03, YELLOW);
    along(35.6, 4.4, 'road', 0.05, hex('#6f7072')); along(35.6, 0.14, 'paint2', 0.09, YELLOW, 6); along(54, 8, 'pave', 0.06, PAVE); // the bicycle path beside the road, the promenade at the water
    grow(ISLAND, 14.5).forEach((p, i, e) => { const q = e[(i + 1) % e.length]; if (Math.max(p.z, q.z) > -2450) strip(G, 'lawn', [p.x, p.z], [q.x, q.z], 2.6, 0.12, LAWN); }); }
  for (const p of BPC) { const g = grow(p, 7), y = -0.06; /* under the bicycle path, which it reaches */ roof(G, g, y, PAVE, 'pave'); g.forEach((_, i) => { const [f, L] = wallOf(g, i); G.face('concrete', f, 0, -6, L, y, 0, hex('#8b867c')); }); }
  for (const t of Object.values(TOWNS)) roof(G, grow(t, 8), 0, hex('#77787a'), 'road');
  await tick(0.05);

  /* blocks */
  const taken = [...SITES(), ...Object.values(row0).flatMap(q => q.taken)];
  for (const id in FRONTS) FRONTS[id].around?.forEach(({ at: [x, z], r: [rx, rz] }, i) => { let s = 0; for (const b of ROWS[id].around![i]) { const p = footprint(sub({ x, y: 0, z, rx, rz }, s, 0, 0), b, b.w), cut = hides(p, heightOf(b)); building(cut ? cutFor(cut) : pinsB(id), S, p, b, b.w, x + s, randomFor(p)); taken.push(grow(p, 0.3)); s += b.w; } });
  const rest: { p: Poly; b: Block }[] = [];
  for (const b of blocks) {
    const R = randomFor(b.p), c = mid(b.p), isPark = b.zone === 'park', q = inset(b.p, 3), flags = q.length === b.p.length, [col, m] = isPark ? [LAWN, 'lawn'] : [PAVE, 'pave']; roof(G, flags ? q : b.p, 0.15, col, m);
    if (flags) b.p.forEach((v, i) => { // the pavement along each street front, its corners rounded; at the back only a plain strip
      const [f, L] = wallOf(b.p, i), n = q.length, j = (i + 1) % n, h = (i + n - 1) % n, u = 1.5 * Math.round(Math.abs(v.x + v.z)), street = v.s !== 2, r0 = street && b.p[j].s !== 2 ? round(b.p, j) : 0, r1 = street && b.p[h].s !== 2 ? round(b.p, i) : 0, along = (p: { x: number; z: number }) => u + (p.x - f.x) * f.rx + (p.z - f.z) * f.rz;
      G.quad(street ? 'flag' : m, at(f, r0, 0.15, 0), at(f, L - r1, 0.15, 0), [q[i].x, 0.15, q[i].z], [q[j].x, 0.15, q[j].z], street ? FLAG : col, [u + r0, 0, u + L - r1, 0, along(q[i]), 3, along(q[j]), 3]);
      if (!r1) return; const [g] = wallOf(b.p, h), A = at(f, L - r1, 0, 0), C = at(g, r1, 0, 0), K = [b.p[i].x, 0, b.p[i].z], arc = Array.from({ length: 5 }, (_, k) => { const t = k / 4, w = [(1 - t) ** 2, 2 * t * (1 - t), t * t]; return [0, 2].map(c => w[0] * A[c] + w[1] * K[c] + w[2] * C[c]); });
      for (let k = 0; k < 4; k++) { const [x0, z0] = arc[k], [x1, z1] = arc[k + 1], l = Math.hypot(x1 - x0, z1 - z0); G.quad('flag', [x0, 0.15, z0], [x1, 0.15, z1], [q[i].x, 0.15, q[i].z], [q[i].x, 0.15, q[i].z], FLAG, [u + k * l, 0, u + k * l + l, 0, u + k * l, 3, u + k * l, 3]); G.quad('pave', [x0, 0, z0], [x1, 0, z1], [x1, 0.15, z1], [x0, 0.15, z0], hex('#9a958b')); } });
    else if (isPark) { b.p.forEach((_, i) => { const [f, L] = wallOf(b.p, i); G.quad('pave', at(f, 0, 0.2, 0), at(f, L, 0.2, 0), at(f, L, 0.2, -4), at(f, 0, 0.2, -4), PAVE); }); }
    if (detail(b.town, c.x, c.z)) b.p.forEach((v, i) => { if (v.s === 2) return; const [f, L] = wallOf(b.p, i), n = b.p.length, r = (k: number, e: number) => (flags && b.p[e].s !== 2 ? round(b.p, k) : 0); G.face('pave', f, r((i + 1) % n, (i + 1) % n), 0, L - r(i, (i + n - 1) % n), 0.15, 0, hex('#9a958b')); // kerb (casts no shadow: on something this low it only shows as a ragged edge), street trees
      for (let t = 4 + R() * 5; t < L - 4; t += 8 + R() * 7) if (R() < (b.zone === 'fidi' ? 0.16 : b.zone === 'soho' || b.zone === 'tribeca' ? 0.2 : b.zone === 'midtown' || b.zone === 'dumbo' ? 0.25 : ['village', 'hoboken', 'uptown'].includes(b.zone) ? 0.78 : 0.45)) { const q = at(f, t, 0, -0.9); if (!Object.values(spots).some(s => Math.hypot(s.pos.x - q[0], s.pos.z - q[2]) < 17)) { tree(q[0], q[2], 0.5 + R() * 0.4, R); if (!inside(q[0], q[2])) { const a = at(f, t - 0.8, 0, -0.9), e = at(f, t + 0.8, 0, -0.9); strip(G, 'paint2', [a[0], a[2]], [e[0], e[2]], 1.2, 0.17, PIT); } } } });
    if (isPark || b.zone === 'site' || b.zone === 'uptown') continue;
    let left = [inset(b.p, 3)]; for (const q of taken) left = left.flatMap(p => (p.length ? subtract(p, q) : [])); left = left.filter(p => 2 * area(p) > 3.4 * p.reduce((l, a, i) => { const b = p[(i + 1) % p.length]; return l + Math.hypot(a.x - b.x, a.z - b.z); }, 0)); // a strip behind a real row is a yard, not a building lot
    for (const p of left) if (p.length > 2) rest.push({ p, b });
  }
  let n = 0;
  for (const { p, b } of rest) {
    const R = randomFor(p, 1), c = mid(p), Z = b.zone, far = !detail(b.town, c.x, c.z), B = zoneBatch(b.town, c); if (++n % 40 === 0) await tick(0.05 + (0.6 * n) / rest.length);
    if (Z === 'towers') { const hue = hex(pick(['#a8583f', '#9b4f3a', '#b0654a'], R)); roof(G, p, 0.2, LAWN, 'lawn'); const e = wallOf(p, 0)[0], g: Grid = { x: c.x, z: c.z, dx: e.rx, dz: e.rz };
      for (const o of [-24, 24]) { const h = 36 + Math.floor(R() * 6) * 3; for (const q of [rect(g, o - 17, o + 17, -6, 6), rect(g, o - 6, o + 6, -17, 17)]) { walls(B, q, 0, h, 'far', 2, hue, 5); roof(B, q, h - 0.3, hex('#8d8a85')); } B.box('plaster', { x: on(g, o, 0)[0], y: h, z: on(g, o, 0)[1], rx: g.dx, rz: g.dz }, -4, -0.3, -4, 4, 4, 4, hue); }
      for (let i = 0; i < 26; i++) { const x = c.x + (R() - 0.5) * 90, z = c.z + (R() - 0.5) * 60; if (contains(inset(p, 3), x, z)) leafy.push({ x, z, c: pick(greens, R), s: 0.7 + R() * 0.4 }); } continue; }
    const T: Record<string, [[number, number], [number, number]]> = { village: [[6.4, 10.5], [13, 18]], nyu: [[13, 24], [18, 24]], soho: [[8, 17], [21, 27]], tribeca: [[10, 20], [22, 28]], les: [[7.4, 12], [17, 22]], chelsea: [[9, 24], [20, 27]], midtown: [[20, 42], [28, 34]], fidi: [[22, 36], [40, 60]], hoboken: quarter(p) === 'new' ? [[9, 26], [17, 22]] : [[6, 8.8], [13, 17]], riverfront: [[26, 38], [24, 24]], dumbo: [[18, 34], [22, 24]] };
    const [w, d] = T[Z] ?? T.fidi;
    for (const l of lots(p, w, d, R)) {
      const h0 = Z === 'midtown' ? 60 : Z === 'fidi' ? 70 : 24, id = hides(l.p, h0), D = id ? cutFor(id) : B, k = mid(l.p);
      if (BRIDGES.some(([g, a0, a1]) => { const t = (k.x - g.x) * g.dx + (k.z - g.z) * g.dz, o = Math.abs((k.x - g.x) * g.dz - (k.z - g.z) * g.dx); return t > a0 && t < a1 && o < (b.town === 'dumbo' ? 24 : 15); })) continue;
      if (Z === 'riverfront') tower(D, inset(l.p, 1.5), 26 + R() * 30, R() < 0.4 ? 0 : 3, hex(pick(['#a4553f', '#b98d6d', '#8fa9b5', '#c9b697', '#7f98a6'], R)), R, R() < 0.5 ? [[0.8, 2.5]] : []);
      else if (Z === 'fidi' || Z === 'midtown') {
        const q = R(), lift = Z === 'midtown' ? Math.max(0.5, 1.25 - Math.abs(c.x - 40) / 420) : 1, m = q < 0.24 ? 24 + R() * 22 : 40 + R() ** 1.4 * 78 * lift, a = area(l.p);
        if (m < 46 || a < 260) house(D, S, l.p, 'tribeca', R, near, far);
        else if (q < 0.66) tower(D, l.p, m, 1, hex(pick(WALLS.stone, R)), R, [[0.5 + R() * 0.15, 2.4], [0.78, 2.6], [0.92, 2]]);
        else { const s = inset(l.p, 1.5 + R() * 2.5); tower(D, s.length > 2 && area(s) > 200 ? s : l.p, m, R() < 0.5 ? 0 : R() < 0.5 ? 2 : 3, hex(pick(R() < 0.62 ? WALLS.glass : ['#e4e0d6', '#d8d3c8', '#4a4038', '#9c958a'], R)), R); }
      } else house(D, S, l.p, Z, R, near, far);
      if (l.yard && !far) { roof(G, l.yard, 0.2, [1, 1, 1], 'yard'); if (R() < 0.42) { const q = mid(l.yard); leafy.push({ x: q.x, z: q.z, c: pick(greens, R), s: 0.55 + R() * 0.5 }); } }
    }
  }
  await tick(0.68);

  /* streets: paint, crossings, parked cars and traffic */
  const parked: { x: number; z: number; r: number; c: Col }[] = [], R = rng(77);
  const net = roads(streets, blocks); for (const w of net.sidewalks) pave(G, w, FLAG, PAVE);
  for (const l of net.stretches) {
    const { s, park } = l.road, { dx, dz, P } = place(s), [mx, mz] = P((l.t0 + l.t1) / 2, 0), fineS = mz > -800 || detail('manhattan', mx, mz);
    const [z0, z1] = paint(G, l), r = Math.atan2(-dz, dx);
    for (const o of park) for (let t = z0 + 3; t < z1 - 2; t += 5.6 + R() * 0.7) { const [x, z] = P(t, o); if (l.kerb(t, o) && R() < (phone ? 0.4 : 0.66) * (fineS ? 1 : 0.6) && !Object.values(spots).some(q => Math.hypot(q.pos.x - x, q.pos.z - z) < 6)) parked.push({ x, z, r: r + (R() < 0.5 ? Math.PI : 0) + (R() - 0.5) * 0.04, c: R() < 0.05 ? TAXI : pick(PAINTS, R) }); }
  }
  for (const c of river) paintToRiver(G, c, PAVE);
  const traffic: Traffic[] = [], cars: Traffic['cars'] = [], buses: Traffic['cars'] = [], lorries: Traffic['cars'] = [], lod: Lod[] = [], people: Traffic['cars'] = [], drive = (a: XY, b: XY, os: number[], gap: number) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), l = { x: a[0], z: a[1], dx: (b[0] - a[0]) / L, dz: (b[1] - a[1]) / L, L }; for (const o of os) { const v = 7 + R() * 3, t0 = R() * gap; for (let t = t0; t < L + Math.min(0, t0 - 14); t += gap * (0.6 + R() * 0.9)) { const q = R(); (q < 0.05 ? buses : q < 0.1 ? lorries : cars).push({ l, t, v, o }); } } };
  for (const st of streets) { const { s, ways } = road(st); if (place(s).L < 150) continue; for (const w of ways) drive(w.back ? s.b : s.a, w.back ? s.a : s.b, [w.o], s.w < 14 ? 90 : 24 + 9 * ways.length); }
  for (const [d, back] of [...RIVERSIDE.in.map(d => [d, 0]), ...RIVERSIDE.out.map(d => [d, 1])]) { const e = grow(ISLAND, d); e.forEach((p, i) => { const q = e[(i + 1) % e.length]; if (Math.hypot(p.x - q.x, p.z - q.z) < 60) return; const a: XY = [p.x, p.z], b: XY = [q.x, q.z]; if (back) drive(b, a, [0], 58); else drive(a, b, [0], 58); }); }
  for (const s of streets) { // walkers keep to the pavement: along each side of a street, from where a block starts to where the last one ends, over the crossings between
    const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), mx = (s.a[0] + s.b[0]) / 2, mz = (s.a[1] + s.b[1]) / 2, dx = (s.b[0] - s.a[0]) / L, dz = (s.b[1] - s.a[1]) / L; const up = mz < -1648 && s.w > 20; if (L < 25 || (mz < -480 && mx > -500 && !up && !Object.values(spots).some(q => Math.hypot(q.pos.x - mx, q.pos.z - mz) < 190))) continue;
    for (const side of [-1, 1]) {
      const o = side * (s.w / 2 + 1.45), P = (t: number): XY => [s.a[0] + dx * t - dz * o, s.a[1] + dz * t + dx * o], beside = blocks.filter(b => b.p.some((p, i) => { const q = b.p[(i + 1) % b.p.length], u = (p.x - s.a[0]) * dz - (p.z - s.a[1]) * dx, v = (q.x - s.a[0]) * dz - (q.z - s.a[1]) * dx; return Math.min(u, v) < 40 && Math.max(u, v) > -40; })), runs: [number, number][] = [];
      for (let t = 0; t <= L; t += 3) { const [x, z] = P(t); if (!beside.some(b => contains(b.p, x, z))) continue; const r = runs.at(-1); if (r && t - r[1] < 30) r[1] = t; else runs.push([t, t]); }
      for (const [t0, t1] of runs) { if (t1 - t0 < 12) continue; const [ax, az] = P(t0), [bx, bz] = P(t1), l = { x: ax, z: az, dx, dz, L: t1 - t0 }, back = { x: bx, z: bz, dx: -dx, dz: -dz, L: t1 - t0 }; for (let t = R() * 9; t < l.L; t += (phone ? 26 : 13) * (up ? 1.6 : 1) * (0.3 + R() * 1.4)) people.push({ l: R() < 0.5 ? l : back, t, v: 0.9 + R() * 0.7, o: (R() - 0.5) * 0.3 }); } // between the trees and what the shops put out
    } }
  for (const [a, b] of [...STROLL, ...WALKS]) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 20) continue; const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, l = { x: a[0], z: a[1], dx, dz, L }, back = { x: b[0], z: b[1], dx: -dx, dz: -dz, L }; for (let t = R() * 24; t < L; t += (phone ? 2 : 1) * 24 * (0.3 + R() * 1.4)) people.push({ l: R() < 0.5 ? l : back, t, v: 0.9 + R() * 0.7, o: (R() - 0.5) * 3.4 }); }
  const Q = rng(1883), speck = vehicle('speck'), shapes = { car: vehicle('car'), bus: vehicle('bus'), lorry: vehicle('lorry') }, vans = parked.filter((_, i) => i % 23 === 7), still = parked.filter((_, i) => i % 23 !== 7); nearFar(root, lod, [speck, M.car], [[shapes.car, M.car]], still); cells(root, shapes.lorry, M.car, vans.map(v => ({ ...v, c: pick(VANS, R) })));
  for (const [list, geo, paint] of [[cars, shapes.car, () => (R() < 0.3 ? TAXI : pick(PAINTS, R))], [buses, shapes.bus, () => hex('#e6e9ec')], [lorries, shapes.lorry, () => pick(VANS, R)], [crossing(), shapes.car, () => (Q() < 0.3 ? TAXI : pick(PAINTS, Q))]] as const) {
    const lit = traffic.length > 2 ? M.carDeck : M.carLit, m = scatter(geo, lit, list.map(() => ({ x: 0, z: 0, c: paint() })), false); m.frustumCulled = false; root.add(m); traffic.push({ mesh: m, y: 0.03, ramp: 4, cars: list });
    if (geo === shapes.car) { const f = new THREE.InstancedMesh(speck, lit, 0); f.count = list.length; f.instanceMatrix = m.instanceMatrix; f.instanceColor = m.instanceColor; f.receiveShadow = true; f.frustumCulled = false; root.add(f); lod.push({ near: m, far: f }); } }
  const lowOnly = new THREE.Group(), highOnly = new THREE.Group(), crowd = (g: THREE.BufferGeometry, n: number) => { const m = new THREE.InstancedMesh(g, M.folk, n); m.receiveShadow = true; m.frustumCulled = false; lowOnly.add(m); return m; };
  folk.far.forEach((g, k) => { const list = people.filter((_, i) => i % folk.far.length === k); traffic.push({ mesh: crowd(g, list.length), near: crowd(folk.near[k], 150), y: 0.16, ramp: 0.5, cars: list }); }); // shortcut: walkers cross side streets at pavement height, 13 cm up; matters only if the camera gets closer than 34 m
  await tick(0.74);

  /* landmarks, bridges, the shores beyond */
  const movers: City['movers'] = [], low: Item[] = [];
  const cutTo = (p: Poly, h: number, B: Batch) => { const id = hides(p, h); return id ? cutFor(id) : B; };
  const ctx = { B: area4.south, N: area4.north, U: area4.uptown, W: area4.west, H: area4.hoboken, D: area4.dumbo, P: area4.slope, K: area4.midwood, PW: area4.parkwest, PE: area4.parkeast, L: area4.stoops, G, S, M, models, root, movers, tree: (x: number, z: number, s: number) => tree(x, z, s, R), bush: (x: number, z: number, s: number, y = 0) => { const c = pick(greens, R); if (y || !inside(x, z)) low.push({ x, y, z, c, s }); }, cutTo, blocks };
  landmarks(ctx); towns(ctx); central(ctx); uptown(ctx); dumbo(ctx); prospect(ctx); midwood(ctx); hoboken(ctx); newport(ctx); riverwalk(ctx);
  shores(ctx); const sail = fleet(M, models, root);
  for (const o of [...movers.map(m => m.o), ...root.children.filter(c => c.name === 'boat')]) o.traverse(m => { m.castShadow = false; }); // shadows are drawn once: theirs would stay behind
  clouds(M, root, phone); await tick(0.8);

  /* plants; `lowOnly` is what only shows from low down, `highOnly` what stands in for it from far up */
  leafy.forEach((t, i) => Object.assign(t, { r: i * 1.7, sy: 0.9 + ((i * 37) % 10) / 40 })); const some = phone ? leafy.filter((_, i) => i % 5 < 3) : leafy, { leaf, depth } = foliageMaterials(); haze(leaf);
  const kinds = [0, 1, 2].map(n => { const t = cityTree(n); return [[t.leaves, leaf, depth], [t.wood, M.bark]] as Detail[]; }), woods = (list: Item[], far: (n: number) => THREE.BufferGeometry) => kinds.forEach((k, n) => nearFar(root, lod, [far(n), M.crown], k, list.filter((_, i) => i % 3 === n)));
  woods(some, n => crown(0, 5, [3, 8, 14][n]));
  cells(highOnly, crown(0, 1, 5), M.crown, fine.map((t, i) => ({ x: t.x, z: t.z, s: t.dbh / 11, r: i, c: greens[i % 6] })));
  const by = (t: Item) => Object.values(spots).some(q => Math.hypot(q.pos.x - t.x, q.pos.z - t.z) < 650); low.forEach((t, i) => (t.r = i * 1.7)); const small = crown(0, 2, 5), tiny = crown(0, 0, 5).scale(1.25, 1, 1.25); woods(low.filter(by), () => small); woods(low.filter(t => !by(t)), () => tiny);
  if (fine.length) plantTrees(fine, M, lowOnly, { leaf, depth }); await tick(0.86);

  for (const [k, b] of Object.entries(area4)) { const g = new THREE.Group(); b.build(M, g); for (const m of [...g.children]) (k === 'stoops' || k.startsWith('pins') && ['trim', 'iron', 'cloth', 'gloss', 'leafLitter', 'steel', 'room', 'light'].includes(m.name) ? lowOnly : root).add(m); }
  const cut: Record<string, THREE.Group> = {}; for (const id in cutB) { cut[id] = new THREE.Group(); cutB[id].build(M, cut[id]); root.add(cut[id]); }
  root.add(lowOnly, highOnly); return { root, low: lowOnly, high: highOnly, spots, cut, traffic, lod, movers, sail, trees: leaf };
}
/** The line of the Manhattan Bridge: x, z at Canal St. */
export const MANHATTAN_BRIDGE: Grid = { x: 250, z: 292, dx: 0.9988, dz: 0.05 };
const south = (a: number, o: number): Grid => { const [x, z] = on(DUM, a, o); return { x, z, dx: -DUM.dz, dz: DUM.dx }; };
/** Bridge decks fly over what they cross: [line, from, to] kept clear of ordinary buildings. The last ones are the ways down into Brooklyn (dumbo.ts). */
export const BRIDGES: [Grid, number, number][] = [[BRIDGE, 60, 260], [BRIDGE, 560, 650], [MANHATTAN_BRIDGE, -20, 160], [MANHATTAN_BRIDGE, 560, 690],
  [south(53, 25), 0, 210], [south(274, -26), 0, 110], [south(275, -95), 0, 90]];
