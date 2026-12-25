/* Buildings for the street scene: real footprints and heights, facades built window by window near the camera. */
import { Batch, KERB, at, frame, hex, rng, shade, sub, type Col, type Frame } from './kit';
import type { Signs, Uv } from './signs';

export type Pt = [number, number];
export interface Lot { p: Pt[]; h: number; y: number; box: [number, number, number, number] }
export type Goods = 'flowers' | 'produce' | 'cafe' | 'books' | 'board';
type Draw = (g: CanvasRenderingContext2D) => void;
export interface Shop { w?: number; name: string; bg: string; fg: string; awn?: string; frame?: string; font?: string; goods?: Goods; blade?: boolean; lamps?: boolean; own?: (f: Frame, w: number, B: Batch, S: Signs) => void; /** `own` draws all of it, sign and awning too */ bare?: boolean; /** a stretch of plain wall */ blank?: boolean; panel?: [Draw, Draw] } // panel: a drawn sign (720 x 150) and awning valance (900 x 48)
/** What crowns a window: a lintel, nothing, a round head, a stone frame with a keystone, a curved pediment or a straight hood on brackets. */
export type Top = 'plain' | 'none' | 'round' | 'frame' | 'pediment' | 'hood';
export interface Style {
  mat: 'brick' | 'plaster'; wall: string; trim: string; frame: string; storeys?: number; bays?: number; shops?: Shop[]; door?: number; /* which shop the way up to the flats follows (0); -1: before the first */ cornice?: string | null; escape?: [number, number] | [number, number][]; escCol?: string;
  arch?: number; /* storeys from the top with round-headed windows */ heads?: string; /* lintels and sills in another colour */ parapet?: string; courses?: boolean; stone?: boolean; /* stone blocks around windows and corners */
  mansard?: string; band?: string; ground?: 'shop' | 'home'; ac?: number;
  g?: number; /* height of a ground floor without shops */ win?: number; /* width of a window */
  at?: number[]; /* middles of the windows, metres from the left end, where they are not evenly spaced */ tops?: Top[]; /* storey by storey, from the one over the shops */ slot?: number; /* a column of narrow windows, by turns oval, at this place */
  belts?: number[]; /* a heavy course on dentils under these storeys (1 = the one over the shops) */ stripes?: number; /* pale courses all over this storey */ quoins?: 'L' | 'R' | 'LR'; foot?: { mat: 'brick' | 'plaster'; wall: string; h: number }; /* the ground floor's wall, and how far it reaches above the shops */
}

/** Unpack [flat points, height, year][]: drop near-collinear points, wind every polygon the same way. */
export function lots(raw: [number[], number, number][]): Lot[] {
  return raw.map(([f, h, y]) => {
    let p: Pt[] = []; for (let i = 0; i < f.length; i += 2) p.push([f[i], f[i + 1]]);
    let a = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; }); if (a < 0) p.reverse();
    for (let k = 0; k < 2; k++) p = p.filter((q, i) => {
      if (p.length <= 4) return true; const u = p[(i + p.length - 1) % p.length], v = p[(i + 1) % p.length], L = Math.hypot(v[0] - u[0], v[1] - u[1]);
      return L < 0.3 || Math.abs((v[0] - u[0]) * (q[1] - u[1]) - (v[1] - u[1]) * (q[0] - u[0])) / L > 0.3;
    });
    const X = p.map(q => q[0]), Z = p.map(q => q[1]);
    return { p, h, y, box: [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)] };
  });
}
export const inside = (l: Lot, x: number, z: number) => {
  if (x < l.box[0] || x > l.box[2] || z < l.box[1] || z > l.box[3]) return false;
  let c = false; for (let i = 0, j = l.p.length - 1; i < l.p.length; j = i++) { const [a, b] = l.p[i], [d, e] = l.p[j]; if (b > z !== e > z && x < ((d - a) * (z - b)) / (e - b) + a) c = !c; } return c;
};

const GLASS: Col = [1, 1, 1];
let seed = 1;
/** A window set back in its opening: reveals, frame, sashes, sill, lintel, sometimes an air conditioner. */
export function windowAt(B: Batch, f: Frame, x: number, y: number, w: number, h: number, s: { wall: Col; mat: string; trim: Col; frame: Col; kind?: number; ac?: boolean; lintel?: boolean; arch?: boolean; stone?: boolean; top?: Top }) {
  const D = -0.2, z = -0.13, k = seed++;
  B.quad(s.mat, at(f, x, y, 0), at(f, x, y, D), at(f, x, y + h, D), at(f, x, y + h, 0), s.wall); B.quad(s.mat, at(f, x + w, y, D), at(f, x + w, y, 0), at(f, x + w, y + h, 0), at(f, x + w, y + h, D), s.wall);
  B.quad(s.mat, at(f, x, y + h, D), at(f, x + w, y + h, D), at(f, x + w, y + h, 0), at(f, x, y + h, 0), s.wall);
  B.face('room', f, x, y, x + w, y + h, D + 0.02, GLASS, [0, 0, w, 0, w, h, 0, h], [w, h, (k * 0.6180339) % 1 * 97, s.kind ?? 0]);
  const t = 0.055;
  B.box('matte', f, x, y, D, x + t, y + h, z, s.frame, false); B.box('matte', f, x + w - t, y, D, x + w, y + h, z, s.frame, false);
  B.box('matte', f, x + t, y + h - t, D, x + w - t, y + h, z, s.frame, false); B.box('matte', f, x + t, y, D, x + w - t, y + t, z, s.frame, false);
  B.box('matte', f, x + t, y + h * 0.5 - 0.03, D, x + w - t, y + h * 0.5 + 0.03, z + 0.03, s.frame, false);
  B.box('trim', f, x - 0.1, y - 0.13, D, x + w + 0.1, y, 0.09, s.trim, false);
  if (s.arch) { // fill the corners over a round head and ring it with stone
    const r0 = w / 2, cx = x + r0, cy = y + h - r0, n = 10, q = (i: number, k = 1): [number, number] => [cx + Math.cos((i / n) * Math.PI) * r0 * k, cy + Math.sin((i / n) * Math.PI) * r0 * k];
    for (let i = 0; i < n; i++) { const a = q(i), b = q(i + 1), c = q(i, 1.34), d = q(i + 1, 1.34); B.quad(s.mat, at(f, b[0], b[1], 0.004), at(f, a[0], a[1], 0.004), at(f, a[0], y + h, 0.004), at(f, b[0], y + h, 0.004), s.wall); B.quad(s.mat, at(f, a[0], a[1], 0), at(f, b[0], b[1], 0), at(f, b[0], b[1], D), at(f, a[0], a[1], D), s.wall);
      B.quad('trim', at(f, b[0], b[1], 0.06), at(f, a[0], a[1], 0.06), at(f, c[0], c[1], 0.06), at(f, d[0], d[1], 0.06), s.trim); B.quad('trim', at(f, d[0], d[1], 0.06), at(f, c[0], c[1], 0.06), at(f, c[0], c[1], 0), at(f, d[0], d[1], 0), s.trim); }
  } else if (s.stone) { // splayed stone head with a keystone, blocks down both jambs
    for (let i = 0, k2 = Math.floor(h / 0.3); i < k2; i++) for (const e of [0, 1]) { const o = i % 2 ? 0.14 : 0.24, x0 = e ? x + w : x - o; B.box('trim', f, x0, y + i * 0.3, 0, x0 + o, y + i * 0.3 + 0.285, 0.05, s.trim, false); }
    for (let i = -2; i <= 2; i++) { const a = x + w / 2 + i * w * 0.24, o = i * 0.07; B.quad('trim', at(f, a - w * 0.115, y + h, 0.06), at(f, a + w * 0.115, y + h, 0.06), at(f, a + w * 0.125 + o, y + h + (i ? 0.38 : 0.52), 0.06), at(f, a - w * 0.125 + o, y + h + (i ? 0.38 : 0.52), 0.06), shade(s.trim, i ? 1 : 1.08)); }
  } else if (s.top === 'frame') {
    for (const e of [x - 0.18, x + w]) B.box('trim', f, e, y - 0.05, 0, e + 0.18, y + h, 0.07, s.trim, false); B.box('trim', f, x - 0.18, y + h, 0, x + w + 0.18, y + h + 0.2, 0.08, s.trim, false); B.box('trim', f, x - 0.25, y + h + 0.2, 0, x + w + 0.25, y + h + 0.28, 0.17, s.trim, false); B.box('trim', f, x + w / 2 - 0.12, y + h - 0.03, 0, x + w / 2 + 0.12, y + h + 0.44, 0.2, shade(s.trim, 0.94), false);
  } else if (s.top === 'pediment' || s.top === 'hood') {
    const a = x - 0.24, b = x + w + 0.24, top = y + h; for (const e of [a, b - 0.2]) B.box('trim', f, e, top - 0.34, 0, e + 0.2, top + 0.1, 0.17, shade(s.trim, 0.9), false); B.box('trim', f, a, top + 0.06, 0, b, top + 0.22, 0.12, s.trim, false); B.box('trim', f, a - 0.06, top + 0.22, 0, b + 0.06, top + 0.32, 0.26, s.trim, false);
    if (s.top === 'pediment') { const n = 8, r = (b - a) / 2 + 0.06, y0 = top + 0.32, q = (i: number, k: number, z: number) => at(f, x + w / 2 + Math.cos((i / n) * Math.PI) * r * k, y0 + Math.sin((i / n) * Math.PI) * 0.46 * k, z); for (let i = 0; i < n; i++) { B.quad('trim', q(i + 1, 0, 0.1), q(i, 0, 0.1), q(i, 0.8, 0.1), q(i + 1, 0.8, 0.1), shade(s.trim, 0.82)); B.quad('trim', q(i + 1, 0.76, 0.26), q(i, 0.76, 0.26), q(i, 1, 0.26), q(i + 1, 1, 0.26), s.trim); B.quad('trim', q(i + 1, 1, 0.26), q(i, 1, 0.26), q(i, 1, 0), q(i + 1, 1, 0), s.trim); } }
  } else if (s.lintel !== false) { B.box('trim', f, x - 0.12, y + h, 0, x + w + 0.12, y + h + 0.24, 0.05, s.trim, false); B.box('trim', f, x - 0.17, y + h + 0.24, 0, x + w + 0.17, y + h + 0.31, 0.12, s.trim, false); }
  if (s.ac) { const c = hex('#b9b7ae'); B.box('matte', f, x + w * 0.16, y + t, D, x + w * 0.84, y + 0.46, 0.3, c); for (let i = 0; i < 6; i++) B.box('iron', f, x + w * 0.2, y + 0.11 + i * 0.05, 0.3, x + w * 0.8, y + 0.125 + i * 0.05, 0.306, hex('#6b6a64'), false); }
}

function wallWithHoles(B: Batch, m: string, f: Frame, L: number, y0: number, y1: number, holes: [number, number, number, number][], c: Col) { // one storey: holes share sill and head
  if (!holes.length) { B.face(m, f, 0, y0, L, y1, 0, c); return; }
  const [, s, , e] = holes[0]; B.face(m, f, 0, y0, L, s, 0, c); B.face(m, f, 0, e, L, y1, 0, c);
  let x = 0; for (const [a, , b] of holes) { B.face(m, f, x, s, a, e, 0, c); x = b; } B.face(m, f, x, s, L, e, 0, c);
}

export function fireEscape(B: Batch, f: Frame, x0: number, x1: number, ys: number[], drop: number, col = '#1d1b1a') {
  const c = hex(col), D = 1.0, r = 0.02, bar = (a: [number, number, number], b: [number, number, number], q = r) => B.tube('iron', at(f, ...a), at(f, ...b), q, q, 5, c);
  ys.forEach((y, i) => {
    const left = i % 2 === 0;
    for (let k = 0; k <= 9; k++) { const z = 0.05 + (k * (D - 0.05)) / 9; B.box('iron', f, z > 0.25 && z < 0.85 && left ? x0 + 1.05 : x0, y, z - 0.025, z > 0.25 && z < 0.85 && !left ? x1 - 1.05 : x1, y + 0.03, z + 0.025, c); }
    B.box('iron', f, x0, y - 0.07, D - 0.04, x1, y + 0.02, D, c); B.box('iron', f, x0, y - 0.07, 0, x0 + 0.04, y + 0.02, D, c); B.box('iron', f, x1 - 0.04, y - 0.07, 0, x1, y + 0.02, D, c);
    for (const h of [0.45, 0.92]) { bar([x0, y + h, D], [x1, y + h, D]); bar([x0, y + h, 0], [x0, y + h, D]); bar([x1, y + h, 0], [x1, y + h, D]); }
    for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / Math.round((x1 - x0) / 0.16)) bar([x, y, D], [x, y + 0.92, D], 0.009);
    for (let z = 0.16; z < D; z += 0.16) { bar([x0, y, z], [x0, y + 0.92, z], 0.009); bar([x1, y, z], [x1, y + 0.92, z], 0.009); }
    for (const x of [x0 + 0.1, x1 - 0.1]) bar([x, y - 0.75, 0], [x, y - 0.03, D - 0.1], 0.018); // brackets
    const up = i < ys.length - 1 ? ys[i + 1] - y : 0; // the stair goes up to the next platform's hatch
    if (up) { const nx = !left ? x0 + 0.3 : x1 - 0.3, bx = left ? x0 + 1.5 : x1 - 1.5, n = 11;
      for (const z of [0.32, 0.78]) { bar([bx, y, z], [nx, y + up, z], 0.024); bar([bx, y + 0.8, z], [nx, y + up + 0.8, z], 0.012); }
      for (let k = 1; k < n; k++) { const q = k / n, x = bx + (nx - bx) * q; B.box('iron', f, x - 0.09, y + up * q, 0.32, x + 0.09, y + up * q + 0.02, 0.78, c); } }
  });
  const y = ys[0], x = x0 + 0.5; for (const o of [0, 0.42]) bar([x + o, y - drop, 0.94], [x + o, y + 0.9, 0.94], 0.018); for (let k = 0.2; k < drop; k += 0.3) bar([x, y - k, 0.94], [x + 0.42, y - k, 0.94], 0.011);
}

export function cornice(B: Batch, f: Frame, L: number, y: number, c: Col, deep = 0.55) {
  B.box('trim', f, -0.05, y - 0.75, 0, L + 0.05, y - 0.62, 0.12, c); B.box('trim', f, 0, y - 0.62, 0, L, y - 0.12, 0.06, c);
  B.box('trim', f, -0.12, y - 0.12, 0, L + 0.12, y + 0.02, deep, c); B.box('trim', f, -0.17, y + 0.02, 0, L + 0.17, y + 0.12, deep + 0.09, c);
  const n = Math.max(2, Math.round(L / 0.62)); for (let i = 0; i <= n; i++) { const x = (i * (L - 0.16)) / n; B.box('trim', f, x, y - 0.5, 0.05, x + 0.16, y - 0.12, deep * 0.72, c); B.box('trim', f, x + 0.03, y - 0.62, 0.05, x + 0.13, y - 0.5, deep * 0.4, c); }
}

/** A sloped awning with a hanging valance over [x0, x1], optionally lettered. */
export function awning(B: Batch, S: Signs, f: Frame, x0: number, x1: number, y: number, out: number, col: string, text?: Uv, v = 0.26) {
  const c = hex(col), lo = y - 0.75;
  B.quad('cloth', at(f, x0, lo, out), at(f, x1, lo, out), at(f, x1, y, 0.03), at(f, x0, y, 0.03), c);
  if (text) S.face(B, f, x0, lo - v, x1, lo, out + 0.004, text); else B.face('cloth', f, x0, lo - v, x1, lo, out, c);
  for (let i = 0, n = Math.round((x1 - x0) / 0.24), d = (x1 - x0) / n; i < n; i++) { const a = x0 + i * d; B.quad('cloth', at(f, a + d * 0.2, lo - v - 0.06, out), at(f, a + d * 0.8, lo - v - 0.06, out), at(f, a + d, lo - v, out), at(f, a, lo - v, out), c); } // scalloped edge
  for (const x of [x0, x1]) { const q: [number, number, number][] = [[x, lo, out], [x, lo, 0.03], [x, y, 0.03]]; B.quad('cloth', at(f, ...q[0]), at(f, ...q[1]), at(f, ...q[2]), at(f, ...q[2]), c); B.quad('cloth', at(f, x, lo - v, out), at(f, x, lo - v, out - 0.6), at(f, x, lo, out - 0.6), at(f, x, lo, out), c); }
  for (const x of [x0 + 0.03, x1 - 0.03]) B.tube('steel', at(f, x, lo - 0.02, 0.02), at(f, x, lo - 0.02, out - 0.02), 0.013, 0.013, 5, hex('#8a8a88'));
}

let board: Uv | null = null;
/** Things a shop puts out on the sidewalk, in the shop's frame. */
function goods(B: Batch, S: Signs, g: Frame, w: number, kind: Goods, R: () => number, right: boolean) {
  const Y = KERB, a = right ? 0.25 : 1.5, b = right ? w - 1.5 : w - 0.25, wood = hex('#8f6b43');
  const leafy = (x: number, y: number, z: number, r: number, cols: string[], n = 26) => { for (let i = 0; i < n; i++) { const t = R() * 6.28, q = r * (0.3 + R() * 0.8), s2 = r * 0.34, f = sub(g, x + Math.cos(t) * q, y + R() * r * 1.1, z + Math.sin(t) * q, R() * 6.28), c = hex(cols[Math.floor(R() * cols.length)]); B.quad('leafLitter', at(f, -s2, -s2 * 0.5, 0), at(f, 0, 0, s2 * 0.7), at(f, s2, s2 * 0.7, 0), at(f, 0, s2 * 0.4, -s2 * 0.7), c); } };
  if (kind === 'flowers') { for (let x = a + 0.2; x < b; x += 0.36) for (const [z, y] of [[0.3, 0.42], [0.65, 0.1]] as const) { const p = at(g, x, Y + y, z), c = [['#c94f6d', '#e58aa0'], ['#e8c23c', '#f0dc7a'], ['#efece2', '#d8dfc6'], ['#8b5aa8', '#b68ccc'], ['#d9702e', '#efa04e']][Math.floor(R() * 5)]; B.lathe('gloss', p[0], p[1], p[2], [[0.1, 0], [0.13, 0.3]], 9, hex(R() < 0.5 ? '#3c4a44' : '#a9adaa')); leafy(x, Y + y + 0.34, z, 0.15, ['#4d7034', '#5f8440', ...c, ...c]); } B.box('matte', g, a, Y, 0.1, b, Y + 0.42, 0.48, wood); }
  if (kind === 'produce') { for (let x = a; x < b - 0.5; x += 0.58) for (const [z, y] of [[0.15, 0.72], [0.62, 0.5]] as const) { const c = hex(['#d9772a', '#b9382a', '#6f9a3a', '#e2bd3c', '#7d2f3d', '#c9b04a'][Math.floor(R() * 6)]), t = sub(g, x, Y + y, z); B.box('matte', t, 0, 0, 0, 0.54, 0.2, 0.44, wood); for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) { const p = at(t, 0.07 + i * 0.1, 0.17 + R() * 0.03, 0.07 + k * 0.1); B.lathe('gloss', p[0], p[1], p[2], [[0.055, 0], [0.045, 0.05], [0.005, 0.07]], 6, shade(c, 0.8 + R() * 0.4)); } B.box('iron', t, 0.02, -y, 0.05, 0.05, 0, 0.4, hex('#2a2a2a')); } }
  if (kind === 'books') { for (const x of [a, a + 1.1]) { const t = sub(g, x, Y, 0.2); B.box('matte', t, 0, 0.55, 0, 0.95, 0.62, 0.5, wood); for (const q of [0.04, 0.86]) B.box('matte', t, q, 0, 0.05, q + 0.05, 0.55, 0.45, wood); for (let i = 0; i < 17; i++) for (const z of [0.03, 0.26]) B.box('matte', t, 0.03 + i * 0.053, 0.62, z, 0.075 + i * 0.053, 0.78 + R() * 0.07, z + 0.18, hex(['#7a2f27', '#2d4a63', '#c9b98f', '#3f5a3c', '#d8d2c2', '#8c6a2a', '#1f2a33'][Math.floor(R() * 7)])); } }
  if (kind === 'cafe') { for (let x = a + 0.35; x < b - 0.3; x += 1.7) { const p = at(g, x, Y, 0.75), k = hex('#22282a'); B.lathe('iron', p[0], p[1], p[2], [[0.2, 0], [0.2, 0.02], [0.025, 0.04], [0.025, 0.7], [0.33, 0.71], [0.33, 0.735], [0, 0.735]], 16, k); for (const o of [-0.55, 0.55]) { const c = sub(g, x + o, Y, 0.75, o > 0 ? -Math.PI / 2 : Math.PI / 2), m = hex('#6d4a2c'); B.box('matte', c, -0.2, 0.43, -0.2, 0.2, 0.46, 0.2, m); for (const y of [0.58, 0.7, 0.82]) B.box('matte', c, -0.2, y, -0.22, 0.2, y + 0.07, -0.2, m); for (const [u, v, h2] of [[-0.19, -0.2, 0.9], [0.17, -0.2, 0.9], [-0.19, 0.17, 0.43], [0.17, 0.17, 0.43]] as const) B.box('iron', c, u, 0, v, u + 0.02, h2, v + 0.02, k); } }
    for (const x of [a - 0.1, b + 0.05]) { const p = at(g, x, Y, 1.15); B.lathe('matte', p[0], p[1], p[2], [[0.17, 0], [0.22, 0.4], [0.18, 0.4]], 12, hex('#4a4d4b')); leafy(x, Y + 0.42, 1.15, 0.26, ['#3f5f33', '#54773d', '#6b8a46'], 60); } }
  if (kind === 'board' || kind === 'cafe') { const x = right ? w - 2.0 : 1.6, t = sub(g, x, Y, 1.7, right ? 0.5 : -0.5), uv = (board ??= S.draw(120, 180, c => { c.fillStyle = '#1d211f'; c.fillRect(0, 0, 120, 180); c.strokeStyle = '#8f6b43'; c.lineWidth = 8; c.strokeRect(0, 0, 120, 180); c.fillStyle = '#efe9d8'; c.textAlign = 'center'; c.font = '600 17px Fraunces, Georgia, serif'; c.fillText('Open', 60, 40); c.fillText('all day', 60, 62); c.fillStyle = '#d8b45a'; for (let i = 0; i < 4; i++) c.fillRect(26, 88 + i * 18, 44 + ((i * 37) % 26), 4); }));
    for (const k of [0, Math.PI]) { const h = sub(t, 0, 0, 0, k); B.quad('sign', at(h, -0.3, 0.05, 0.24), at(h, 0.3, 0.05, 0.24), at(h, 0.3, 1.0, 0.02), at(h, -0.3, 1.0, 0.02), [1, 1, 1], [uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]]); } }
}

/** One shop: stall riser, plate glass over a lit room, glazed door, sign band. */
function shopfront(B: Batch, S: Signs, f: Frame, x0: number, x1: number, H: number, s: Shop, R: () => number, st: Style, wall: Col) {
  if (s.blank) { B.box(st.foot?.mat ?? st.mat, f, x0, 0, -0.4, x1, H, 0, st.foot ? hex(st.foot.wall) : wall); return; }
  if (s.own && s.bare) { s.own(sub(f, x0, 0, 0), x1 - x0, B, S); return; }
  const fr = hex(s.frame ?? '#23211f'), g = sub(f, x0, 0, 0), w = x1 - x0, top = H - 0.95, D = -0.35, bg = hex(s.bg), v = Math.floor(R() * 3);
  B.box('gloss', g, 0, top, D, w, H - 0.8, 0.05, fr);
  if (s.panel) { // a sign board on the brick, over a lettered awning
    B.box(st.mat, g, 0, H - 0.8, 0, w, H + 0.05, 0.02, wall); const u = S.draw(720, 150, s.panel[0]), t = S.draw(900, 48, s.panel[1]), a = w * 0.1, b = w * 0.9;
    B.box('matte', g, a - 0.05, H - 0.86, 0, b + 0.05, H + 0.14, 0.2, hex('#5a5a58')); S.face(B, g, a, H - 0.81, b, H + 0.09, 0.206, u, 'sign', 0.8);
    awning(B, S, g, 0, w, H - 0.88, 1.2, s.awn!, t);
  } else {
    B.box('matte', g, 0, H - 0.8, 0, w, H - 0.08, 0.16, bg); B.box('trim', g, -0.04, H - 0.08, 0, w + 0.04, H + 0.05, 0.26, shade(bg, 0.7));
    const q = Math.min(w - 0.3, 3.84) / 2, uv = S.text(s.name, s.bg, s.fg, 6, s.font ?? '700', 0.66); // one width per name keeps the lettering atlas small
    S.face(B, g, w / 2 - q, H - 0.44 - q / 6, w / 2 + q, H - 0.44 + q / 6, 0.166, uv); for (const e of [0, 1]) S.face(B, g, e ? w / 2 + q : 0, H - 0.44 - q / 6, e ? w : w / 2 - q, H - 0.44 + q / 6, 0.166, [uv[0], uv[1], uv[0], uv[1]]);
    if (s.lamps) for (let i = 0, n = Math.max(2, Math.round(w / 1.6)); i < n; i++) { const x = ((i + 0.5) * w) / n, k = hex('#1c1d1c'); B.tube('iron', at(g, x, H + 0.1, 0.05), at(g, x, H + 0.32, 0.35), 0.014, 0.014, 5, k); B.tube('iron', at(g, x, H + 0.32, 0.35), at(g, x, H + 0.16, 0.6), 0.014, 0.014, 5, k); const p = at(g, x, H + 0.02, 0.6); B.lathe('gloss', p[0], p[1], p[2], [[0.15, 0], [0.12, 0.07], [0.03, 0.15]], 10, k); B.lathe('light', p[0], p[1] + 0.01, p[2], [[0.05, 0], [0.05, 0.05]], 8, [3, 2.3, 1.4]); }
    if (s.blade) { const uv = S.text(s.name, s.bg, s.fg, 1.9, s.font ?? '700', 0.3); B.tube('iron', at(g, 0.35, H + 0.62, 0), at(g, 0.35, H + 0.62, 1.15), 0.02, 0.02, 6, hex('#1b1b1b')); B.box('matte', g, 0.33, H + 0.04, 0.12, 0.37, H + 0.6, 1.12, shade(bg, 0.8)); for (const [z, t] of [[1.12, 1], [0.12, -1]]) S.face(B, sub(g, 0.35, 0, z, (t * Math.PI) / 2), 0, H + 0.06, 1, H + 0.58, 0.022, uv); }
  }
  B.box('gloss', g, 0, 0, D, 0.14, top, 0.02, fr); B.box('gloss', g, w - 0.14, 0, D, w, top, 0.02, fr);
  if (s.own) { s.own(g, w, B, S); return; }
  const dw = 1.05, right = R() < 0.5, d0 = right ? w - 0.14 - dw : 0.14, a = right ? 0.14 : 0.14 + dw, b = right ? w - 0.14 - dw : w - 0.14, k = ((seed++ * 0.618) % 1) * 97, sill = v === 2 ? 0.3 : 0.6, W = b - a;
  B.box('gloss', g, a, 0, D, b, sill, -0.02, fr); B.face('room', g, a, sill, b, top, D + 0.2, GLASS, [0, 0, W, 0, W, top - sill, 0, top - sill], [W, top - sill, k, s.goods === 'cafe' ? 4 : s.goods ? 1 : 1 + 2 * Math.floor(R() * 2)]);
  const n = Math.max(1, Math.round(W / (v === 1 ? 1.1 : 1.8)));
  for (let i = 0; i <= n; i++) { const x = a + ((W - 0.06) * i) / n; B.box('gloss', g, x, sill, D, x + 0.06, top, -0.06, fr); }
  if (v !== 2) for (let i = 0; i < n; i++) { const x = a + (W * i) / n + 0.12; B.box('gloss', g, x, 0.12, -0.02, x + W / n - 0.24, sill - 0.12, 0.0, shade(fr, 1.35), false); } // panelled bulkhead
  B.box('gloss', g, a, top - 0.55, D, b, top - 0.5, -0.06, fr); if (v === 1) for (let i = 1; i < n * 3; i++) { const x = a + (W * i) / (n * 3); B.box('gloss', g, x, top - 0.5, D, x + 0.025, top, -0.1, fr, false); }
  B.face('room', g, d0, 0.12, d0 + dw, top, D - 0.35, GLASS, [0, 0, dw, 0, dw, top, 0, top], [dw, top, k + 1, 1]);
  for (const x of [d0, d0 + dw]) B.quad('gloss', at(g, x, 0, x === d0 ? 0 : D - 0.35), at(g, x, 0, x === d0 ? D - 0.35 : 0), at(g, x, top, x === d0 ? D - 0.35 : 0), at(g, x, top, x === d0 ? 0 : D - 0.35), fr);
  B.box('concrete', g, d0, 0, D - 0.35, d0 + dw, 0.06, 0, hex('#8d8a84')); B.box('gloss', g, d0, 0.06, D - 0.35, d0 + 0.09, top, D - 0.28, fr); B.box('gloss', g, d0 + dw - 0.09, 0.06, D - 0.35, d0 + dw, top, D - 0.28, fr); B.box('gloss', g, d0, 0.06, D - 0.35, d0 + dw, 0.3, D - 0.28, fr); B.box('gloss', g, d0, 2.15, D - 0.35, d0 + dw, 2.24, D - 0.28, fr);
  B.box('steel', g, d0 + (right ? 0.14 : dw - 0.18), 0.95, D - 0.28, d0 + (right ? 0.18 : dw - 0.14), 1.35, D - 0.2, hex('#c9c6bf'));
  if (R() < 0.45) S.face(B, g, a + W * 0.12, top - 0.98, a + W * 0.12 + 0.62, top - 0.66, D + 0.23, S.text('OPEN', '#120d0f', '#ff5a3c', 1.95, '700', 0.6), 'signLit', 2.2);
  if (s.awn) awning(B, S, g, 0, w, H - 0.86, 1.25, s.awn);
  if (s.goods) goods(B, S, g, w, s.goods, R, right);
}

/** A whole street front over the edge the frame starts at. */
export function facade(B: Batch, S: Signs, f: Frame, L: number, h: number, s: Style, R: () => number, street: boolean) {
  const wall = hex(s.wall), trim = hex(s.trim), fr = hex(s.frame), heads = hex(s.heads ?? s.trim), n = s.storeys ?? Math.max(1, Math.round(h / 3.35)), shops = street && s.ground !== 'home' && (L > 3.2 || !!s.shops?.length);
  const G = shops ? 3.95 : s.g ?? Math.min(3.5, h / n), top = h - (s.mansard ? 1.9 : 0.95), H = n > 1 ? (top - G) / (n - 1) : 0, bays = Math.max(1, L < 1.8 ? 0 : s.at?.length ?? s.bays ?? Math.round(L / 2.35)), ww = s.win ?? Math.min(1.12, (L / bays) * 0.52);
  const axis = (i: number) => s.at?.[i] ?? ((i + 0.5) * L) / bays, xs = Array.from({ length: L < 1.8 ? 0 : bays }, (_, i) => axis(i) - ww / 2), foot = s.foot && { mat: s.foot.mat, wall: hex(s.foot.wall) }, low = foot ?? { mat: s.mat, wall };
  if (shops) {
    let list = s.shops ?? []; if (!list.length) { const k = Math.max(1, Math.round(L / 5.4)); list = Array.from({ length: k }, () => TRADES[trade++ % TRADES.length]); }
    const door = L > 5.5 ? 1.35 : 0, fixed = list.reduce((a, q) => a + (q.w ?? 0), 0), each = (L - door - fixed - 0.3 * (list.length + 1)) / Math.max(1, list.filter(q => !q.w).length); let x = 0;
    const pier = (w: number) => { B.box(low.mat, f, x, 0, -0.4, x + w, G, 0.04, low.wall); x += w; };
    const flats = () => { pier(0.12); const d = door - 0.24; B.box(low.mat, f, x, 2.75, -0.4, x + d, G, 0, low.wall); B.box('gloss', f, x, 0, -0.42, x + d, 2.75, -0.3, shade(fr, 0.8)); B.face('room', f, x + 0.2, 0.9, x + d - 0.2, 2.1, -0.29, GLASS, [0, 0, d - 0.4, 0, d - 0.4, 1.2, 0, 1.2], [d - 0.4, 1.2, seed++, 0]); B.box('light', f, x + d / 2 - 0.1, 2.5, -0.28, x + d / 2 + 0.1, 2.6, -0.16, [2, 1.6, 1]); x += d; pier(0.12); };
    if (door && s.door === -1) flats();
    list.forEach((q, i) => {
      pier(0.3); const w = q.w ?? each; shopfront(B, S, f, x, x + w, G, q, R, s, wall); x += w;
      if (i === (s.door ?? 0) && door) flats();
    });
    pier(L - x); B.box('trim', f, 0, G + 0.05, 0, L, G + 0.27, 0.1, trim);
  } else {
    const wh = Math.min(1.75, G * 0.5), y = G * 0.36; wallWithHoles(B, low.mat, f, L, 0, G, xs.map(x => [x, y, x + ww, y + wh]), low.wall);
    for (const x of xs) { windowAt(B, f, x, y, ww, wh, { wall: low.wall, mat: low.mat, trim: heads, frame: fr, lintel: street, stone: s.stone }); if (street) for (let k = 0.06; k < ww; k += 0.13) B.tube('iron', at(f, x + k, y, -0.03), at(f, x + k, y + wh, -0.03), 0.008, 0.008, 4, hex('#1a1918')); }
    if (street) B.box('trim', f, 0, 0, 0, L, 0.55, 0.07, trim);
  }
  const ys: number[] = [];
  for (let i = 1; i < n; i++) {
    const y0 = G + (i - 1) * H, wh = Math.min(1.85, H * 0.58), y = y0 + H * 0.24, top = street ? s.tops?.[i - 1] : undefined, oval = i % 2 === 1, holes = xs.map(x => [x, ww]); ys.push(y - 0.32); if (s.slot && !oval) { holes.push([s.slot - 0.26, 0.52]); holes.sort((a, b) => a[0] - b[0]); }
    wallWithHoles(B, s.mat, f, L, y0, i === n - 1 ? (s.mansard ? h - 1.6 : h) : y0 + H, holes.map(([x, w]) => [x, y, x + w, y + wh]), wall);
    for (const [x, w] of holes) windowAt(B, f, x, y, w, wh, { wall, mat: s.mat, trim: heads, frame: fr, ac: R() < (s.ac ?? 0.13) && w > 0.6, lintel: top ? top === 'plain' : street, arch: top ? top === 'round' : i >= n - (s.arch ?? 0), stone: s.stone, top: w > 0.6 ? top : undefined });
    if (s.slot && oval) { const m = 14, q = (j: number, k: number, z: number) => at(f, s.slot! + Math.cos((j / m) * 2 * Math.PI) * 0.26 * k, y + wh * 0.5 + Math.sin((j / m) * 2 * Math.PI) * 0.46 * k, z); for (let j = 0; j < m; j++) { B.quad('darkGlass', q(0, 0, 0.02), q(j, 1, 0.02), q(j + 1, 1, 0.02), q(j + 1, 1, 0.02), GLASS); B.quad('trim', q(j, 1, 0.08), q(j, 1.5, 0.08), q(j + 1, 1.5, 0.08), q(j + 1, 1, 0.08), trim); } }
    if (s.stripes === i && street) for (let v = y0 + 0.3; v < h - 0.8; v += 0.62) { let a = 0; for (const [x, w] of [...holes, [L, 0]]) { const cut = v + 0.2 > y - 0.15 && v < y + wh + 0.34, e = cut ? x - (w ? 0.16 : 0) : L; if (e > a) B.box('trim', f, a, v, 0, e, v + 0.2, 0.03, trim, false); if (!cut) break; a = x + w + 0.16; } }
    if (s.belts?.includes(i) && street) { B.box('trim', f, 0, y0 - 0.02, 0, L, y0 + 0.12, 0.12, trim, false); B.box('trim', f, -0.04, y0 + 0.12, 0, L + 0.04, y0 + 0.21, 0.24, trim, false); for (let x = 0.08; x < L - 0.1; x += 0.36) B.box('trim', f, x, y0 - 0.16, 0, x + 0.15, y0 - 0.02, 0.13, shade(trim, 0.92), false); }
    if (s.courses && street) B.box('trim', f, 0, y0 + 0.02, 0, L, y0 + 0.17, 0.07, trim, false);
  }
  if (n === 1) B.face(s.mat, f, 0, G, L, h, 0, wall);
  if (foot && street) B.box(foot.mat, f, 0, G, 0, L, G + s.foot!.h, 0.05, foot.wall, false);
  if (s.escape && street && ys.length > 1) for (const [a, b] of (typeof s.escape[0] === 'number' ? [s.escape] : s.escape) as [number, number][]) fireEscape(B, f, Math.max(0.1, axis(a) - ww), Math.min(L - 0.1, axis(b) + ww), ys, s.shops?.some(q => q.panel) ? 0.4 : 1.9, s.escCol);
  if ((s.stone || s.quoins) && street) for (let y = G + 0.4, i = 0; y < h - 1; y += 0.36, i++) for (const e of [0, 1]) { if (!s.stone && !s.quoins!.includes('LR'[e])) continue; const w = i % 2 ? 0.3 : 0.48; B.box('trim', f, e ? L - w : 0, y, 0, e ? L : w, y + 0.34, 0.05, trim, false); }
  if (s.parapet && street) B.box('plaster', f, 0, h - 0.62, 0, L, h, 0.05, hex(s.parapet), false);
  if (street && s.cornice) cornice(B, f, L, h, hex(s.cornice));
  else if (!s.mansard) B.box('trim', f, -0.03, h, -0.3, L + 0.03, h + 0.12, 0.06, trim);
  if (s.mansard) { const c = hex(s.mansard); B.box('trim', f, -0.35, h - 1.75, -0.1, L + 0.35, h - 1.6, 0.4, c); B.quad('copper', at(f, -0.35, h - 1.6, 0.4), at(f, L + 0.35, h - 1.6, 0.4), at(f, L - 0.6, h + 0.25, -1.4), at(f, 0.6, h + 0.25, -1.4), c); }
}

let trade = 0;
const TRADES: Shop[] = [ // invented names
  { name: 'Village Cleaners', bg: '#2d5277', fg: '#f7f7f2' }, { name: 'Trattoria Leroy', bg: '#efe5d0', fg: '#7b2a20', font: '600 serif', awn: '#8c2f25', goods: 'cafe', frame: '#4a2a1e' }, { name: 'LOCKSMITH · KEYS', bg: '#e3b737', fg: '#1e1c18', blade: true },
  { name: 'Downing Wine & Spirits', bg: '#3b1f2b', fg: '#e9d6b0', font: '600 serif', lamps: true }, { name: 'GROCERY · DELI', bg: '#1f6a43', fg: '#fff5dc', awn: '#2c7a4c', goods: 'produce' }, { name: 'Record Room', bg: '#1b1b1d', fg: '#f08a3c', blade: true },
  { name: 'FLOWERS', bg: '#dfe3d3', fg: '#365239', awn: '#5e7d5b', goods: 'flowers', frame: '#3f5a4c' }, { name: 'PHARMACY', bg: '#f4f4f0', fg: '#1f6d5a', frame: '#8d9291' }, { name: 'Shoe Repair', bg: '#4b3425', fg: '#f3dfb4', blade: true, frame: '#4b3425' },
  { name: 'Leroy Coffee', bg: '#20282b', fg: '#efe7d6', font: '600 serif', lamps: true, goods: 'cafe', frame: '#20282b' }, { name: 'NAILS & SPA', bg: '#e9d3d6', fg: '#7a3150', frame: '#b9b4ae' }, { name: 'Bedford Vintage', bg: '#8a4a2c', fg: '#f6e6c6', font: '600 serif', goods: 'board', frame: '#5b3322' },
  { name: 'NOODLE HOUSE', bg: '#a8261f', fg: '#f7e3b0', lamps: true, frame: '#2a1a16' }, { name: 'Framing & Art', bg: '#d9d4c8', fg: '#33302b', font: '600 serif' }, { name: 'MARKET 6', bg: '#24425e', fg: '#f3c94b', awn: '#24425e', goods: 'produce' }, { name: 'Jones Bakery', bg: '#c9a35c', fg: '#3a2413', font: '600 serif', awn: '#7a4b23', goods: 'board', frame: '#5a3a22' },
];
const WALLS: [Style['mat'], string, string, string][] = [
  ['brick', '#8a4634', '#b9a68e', '#22201e'], ['brick', '#9a5a41', '#cbb79a', '#e5dfd2'], ['brick', '#7a3b2d', '#8f7763', '#1f2420'], ['brick', '#a9825c', '#d2c1a0', '#2b2724'], ['brick', '#b08d68', '#8c7357', '#3a332d'],
  ['plaster', '#cfc6b6', '#e8e2d5', '#2c2b2a'], ['brick', '#6d4335', '#a79480', '#dcd6c9'], ['plaster', '#8f5a49', '#7c4c3d', '#241f1c'], ['brick', '#a24d3a', '#ddd3c2', '#33302c'], ['plaster', '#b3aa9b', '#d8d0c2', '#1f1f20'],
];
const POST: [Style['mat'], string, string, string][] = [['brick', '#cdc6b8', '#dcd7cb', '#4a4e50'], ['brick', '#a98a6c', '#c9bda8', '#3b3d3e'], ['brick', '#8a5a48', '#b7a996', '#d9d6cf'], ['plaster', '#bdb8ae', '#d2cec4', '#3a3f42']];
export function styleFor(l: Lot, R: () => number): Style {
  const old = l.y < 1932, P = old ? WALLS : POST, [mat, wall, trim, frame] = P[Math.floor(R() * P.length)], q = R();
  return { mat, wall, trim, frame, cornice: old && R() < 0.8 ? (R() < 0.5 ? trim : ['#3d342d', '#2f3b34', '#5b2f27'][Math.floor(R() * 3)]) : null, escape: old && l.h > 12 && R() < 0.65 ? [0, 1] : undefined, arch: old && q < 0.25 ? 1 : 0, stone: old && mat === 'brick' && q > 0.8, courses: old && q > 0.45 && q < 0.75, ac: old ? 0.16 : 0.3 };
}

/** Rooftop: tar, coping, a stair bulkhead, chimneys, vents, fans, skylights, sometimes a water tank. */
export function roofBits(B: Batch, l: Lot, R: () => number, wall: Col, mat: string, near: boolean, flat = true, roof?: string) {
  const Y = l.h - (!flat ? 1.5 : near ? 0.6 : 0), tar = hex(roof ?? ['#5f5e5c', '#85827d', '#4c4d50', '#a09c94'][Math.floor(R() * 4)]); B.poly('roof', l.p, Y, tar);
  if (near && flat) l.p.forEach((a, i) => { const b = l.p[(i + 1) % l.p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > 0.4) { const f: Frame = { x: b[0], y: 0, z: b[1], rx: (a[0] - b[0]) / L, rz: (a[1] - b[1]) / L }; B.box(mat, f, 0, Y - 0.1, -0.28, L, l.h, -0.02, shade(wall, 0.8)); B.box('trim', f, -0.02, l.h, -0.32, L + 0.02, l.h + 0.08, 0.05, hex('#a59d90'), false); } });
  const spot = (m: number): Frame | null => { for (let i = 0; i < 6; i++) { const x = l.box[0] + R() * (l.box[2] - l.box[0]), z = l.box[1] + R() * (l.box[3] - l.box[1]); if ([[-m, -m], [m, -m], [m, m], [-m, m]].every(([u, v]) => inside(l, x + u, z + v))) return frame(x, z, 0, Y); } return null; };
  const cx = (l.box[0] + l.box[2]) / 2, cz = (l.box[1] + l.box[3]) / 2, mid = inside(l, cx, cz), tank = mid && l.h > 14 && R() < (near ? 0.45 : 0.3), f: Frame = { x: cx, y: Y, z: cz, rx: 1, rz: 0 }, bw = 0.9 + R() * 0.6;
  if (mid && (tank || R() < 0.6)) { const c = hex(['#7a5c4b', '#9a9287', '#6b5147'][Math.floor(R() * 3)]); B.box(R() < 0.5 ? 'brick' : 'plaster', f, -bw, 0, -1.5, bw, 2.6, 1.5, c); B.box('trim', f, -bw - 0.08, 2.6, -1.58, bw + 0.08, 2.7, 1.58, hex('#8d877d')); B.box('matte', f, -0.42, 0, 1.5, 0.42, 2, 1.53, hex('#3a4446')); }
  if (tank) { const w = hex('#7b5a3e'), k = hex('#2b2826'); for (const [x, z] of [[-1.1, -1.1], [1.1, -1.1], [1.1, 1.1], [-1.1, 1.1]] as const) B.tube('iron', at(f, x, 2.6, z), at(f, x, 5.4, z), 0.09, 0.09, 5, k); B.lathe('matte', cx, f.y + 5.4, cz, [[1.75, 0], [1.7, 3.4]], 18, w); B.lathe('matte', cx, f.y + 8.8, cz, [[1.95, 0], [0.05, 1.3]], 18, k); for (let i = 0; i < 6; i++) B.lathe('iron', cx, f.y + 5.6 + i * 0.6, cz, [[1.77, 0], [1.77, 0.05]], 18, k); for (const [a, b] of [[-1, 1], [1, -1]]) { B.tube('iron', at(f, a * 1.1, 2.6, 1.1), at(f, b * 1.1, 5.4, 1.1), 0.035, 0.035, 4, k); B.tube('iron', at(f, 1.1, 2.6, a * 1.1), at(f, 1.1, 5.4, b * 1.1), 0.035, 0.035, 4, k); } }
  if (!near) return;
  for (let i = 0; i < 5; i++) { const g = spot(0.8), q = R(); if (!g) continue;
    if (q < 0.35) { B.box('matte', g, -0.45, 0.15, -0.45, 0.45, 0.95, 0.45, hex('#a8a8a4')); B.lathe('iron', g.x, Y + 0.95, g.z, [[0.34, 0], [0.34, 0.05], [0.05, 0.06]], 12, hex('#3a3c3d')); } // condenser
    else if (q < 0.6) { B.box('brick', g, -0.35, 0, -0.35, 0.35, 1.7, 0.35, shade(wall, 0.75)); for (const x of [-0.15, 0.15]) B.lathe('matte', g.x + x, Y + 1.7, g.z, [[0.1, 0], [0.09, 0.35]], 8, hex('#8a4a35')); }
    else if (q < 0.8) { B.box('matte', g, -0.6, 0, -0.45, 0.6, 0.35, 0.45, hex('#7f7d78')); B.quad('darkGlass', at(g, -0.55, 0.36, 0.4), at(g, 0.55, 0.36, 0.4), at(g, 0.55, 0.6, 0), at(g, -0.55, 0.6, 0), [1, 1, 1]); B.quad('darkGlass', at(g, 0.55, 0.36, -0.4), at(g, -0.55, 0.36, -0.4), at(g, -0.55, 0.6, 0), at(g, 0.55, 0.6, 0), [1, 1, 1]); }
    else { B.tube('steel', [g.x, Y, g.z], [g.x, Y + 1, g.z], 0.1, 0.1, 8, hex('#8b8b88')); B.lathe('steel', g.x, Y + 1, g.z, [[0.16, 0], [0.2, 0.12], [0.02, 0.22]], 9, hex('#a9a9a5')); } }
}

/** Every building: detailed fronts where they can be seen from the walk, plain walls with drawn windows (`far`) elsewhere. */
export function city(B: Batch, S: Signs, all: Lot[], special: (l: Lot) => Style | 'skip' | undefined, eyes: Pt[], commercial: (x: number, z: number) => boolean) {
  const e0 = eyes[0]; trade = 0; board = null;
  all.forEach((l, i) => {
    const R = rng(i * 7919 + 13), sp = special(l); if (sp === 'skip') return;
    const c: Pt = [(l.box[0] + l.box[2]) / 2, (l.box[1] + l.box[3]) / 2], dist = Math.hypot(c[0] - e0[0], c[1] - e0[1]), near = dist < 105, s = sp ?? styleFor(l, R), wall = hex(s.wall), tint = shade(wall, 0.92), corn = s.cornice ? hex(s.cornice) : shade(wall, 0.7);
    if (dist < 260) roofBits(B, l, R, wall, s.mat, near, !s.mansard); else B.poly('roof', l.p, l.h, hex(R() < 0.5 ? '#8a8782' : '#5f6063'));
    const look = l.y >= 1932 ? (l.h > 45 ? 3 : 2) : l.h > 21 && R() < 0.6 ? 1 : 0, sd = R() * 50; // how `far` draws it: tenement, loft, post-war, tower
    l.p.forEach((a, k) => {
      const b = l.p[(k + 1) % l.p.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 0.15) return;
      const nx = dz / L, nz = -dx / L, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, f: Frame = { x: b[0], y: 0, z: b[1], rx: -dx / L, rz: -dz / L };
      const hit = (d: number) => all.find(o => o !== l && inside(o, mx + nx * d, mz + nz * d)), nb = hit(0.7);
      const drawn = (y0: number, kind: number) => B.face('far', f, 0, y0, L, l.h, 0, tint, [0, y0, L, y0, L, l.h, 0, l.h], [sd + (kind > 9 ? 0 : k), kind, L, l.h]);
      if (nb && nb.h >= l.h - 0.2) return;
      if (nb) { const y = Math.max(0, nb.h - 1); if (near) { B.face(s.mat, f, 0, y, L, l.h, 0, shade(wall, 0.85)); if (L > 9 && l.h - nb.h > 3) for (let q = 3.6 + R() * 2; q < L - 4.8; q += 6.5) B.box(s.mat, sub(f, q, 0, 0), 0, y, 0, 1.1, l.h + 0.9 + R() * 0.6, 0.22, shade(wall, 0.72)); } else drawn(y, 4); return; } // chimney breasts on party walls
      const seen = eyes.some(q => (q[0] - mx) * nx + (q[1] - mz) * nz > 0.5);
      if (near && seen && L > 1.2) { const street = L > 3 && !hit(4) && !hit(9); facade(B, S, f, L, l.h, commercial(mx, mz) ? s : { ...s, ground: 'home' }, R, street); return; }
      if (L < 2.6 || hit(3)) { drawn(0, 4); return; }
      const front = !hit(8); drawn(0, look + (front && R() < 0.6 ? 10 : 0));
      if (front && L > 4 && dist < 300 && look < 2) { const e = s.cornice ? 0.5 : 0.14; B.box('trim', f, -0.1, l.h - 0.35, 0, L + 0.1, l.h + 0.12, e, corn, false); if (s.cornice) B.box('trim', f, 0, l.h - 0.75, 0, L, l.h - 0.35, 0.2, shade(corn, 0.9), false); }
    });
  });
}
