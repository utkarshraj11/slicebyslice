/* Small pieces the towns share: frames on a town's grid, woods, piers. */
import { area, contains, grow, inset, mid, on, poly, rect, type Grid, type Poly } from './plan';
import { hex, type Batch, type Col, type Frame } from '../street/kit';
import { roof, solid, taper, wallOf } from './city';
import type { Ctx } from './landmarks';

type XY = readonly [number, number];

/** A line moved d metres to its right-hand side, corners mitred. */
export const off = (L: XY[], d: number): XY[] => {
  const n = L.slice(1).map((b, i) => { const a = L[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  return L.map((p, i) => { const u = n[Math.max(0, i - 1)], v = n[Math.min(n.length - 1, i)], k = d / Math.max(0.35, 1 + u[0] * v[0] + u[1] * v[1]); return [p[0] + (u[0] + v[0]) * k, p[1] + (u[1] + v[1]) * k]; });
};

/** `B` is the district they are drawn with. */
export function props({ G, H, tree }: Ctx, R: () => number, B = H) {
  const LAWN = hex('#5d7440'), W: Col = [1, 1, 1], white = hex('#e9e6dd'), ink = hex('#26282b'), rock = hex('#6b665d'), timber = hex('#6d5847');
  const fr = (g: Grid, a: number, o: number, y = 0): Frame => { const v = on(g, a, o); return { x: v[0], y, z: v[1], rx: g.dz, rz: -g.dx }; }; // right = the grid's "out", so out of the frame = along
  /** Trees over a polygon, except where `not` says. */
  const wood = (p: Poly, n: number, put: (x: number, z: number, s: number) => void, not: (x: number, z: number) => boolean = () => false, s0 = 0.7) => { const X = p.map(v => v.x), Z = p.map(v => v.z), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z); for (let i = 0; i < n; i++) { const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0); if (contains(p, x, z) && !not(x, z)) put(x, z, s0 + R() * 0.5); } };
  /** A pier or a park on piles over the water. */
  const deck = (B: Batch, q: Poly, lawn: number, put = tree) => { q.forEach((_, i) => { const [f, l] = wallOf(q, i); B.face('matte', f, 0, -1.2, l, 0.05, 0, hex('#847d72')); B.face('matte', f, 0, -6, l, -1.2, -0.6, hex('#2f2c28')); }); roof(G, q, 0.05, hex('#b1aba0'), 'pave'); if (lawn) { const g = inset(q, 3); roof(G, g, 0.12, LAWN, 'lawn'); wood(inset(g, 2), lawn, put, undefined, 0.45); } };
  const shape = (p: XY[]): Poly => { const q = poly(p); return area(q) > 0 ? q : [...q].reverse(); };
  /** A ribbon between two distances off a line; y1 is the height of its far side. */
  const band = (B: Batch, m: string, L: XY[], d0: number, d1: number, y: number, col: Col, y1 = y) => { const a = off(L, d0), c = off(L, d1); for (let i = 0; i + 1 < L.length; i++) B.quad(m, [c[i][0], y1, c[i][1]], [c[i + 1][0], y1, c[i + 1][1]], [a[i + 1][0], y, a[i + 1][1]], [a[i][0], y, a[i][1]], col); };
  /** The same with thickness: steps, rails, low walls. */
  const ridge = (m: string, L: XY[], d0: number, d1: number, y0: number, y1: number, col: Col) => { band(B, m, L, d0, d1, y1, col); const a = off(L, d0), c = off(L, d1); for (let i = 0; i + 1 < L.length; i++) { B.quad(m, [c[i][0], y0, c[i][1]], [c[i + 1][0], y0, c[i + 1][1]], [c[i + 1][0], y1, c[i + 1][1]], [c[i][0], y1, c[i][1]], col); B.quad(m, [a[i + 1][0], y0, a[i + 1][1]], [a[i][0], y0, a[i][1]], [a[i][0], y1, a[i][1]], [a[i + 1][0], y1, a[i + 1][1]], col); } };
  /** Something every `step` metres beside a line; the frame's right runs along it, its front looks to the river. */
  const every = (L: XY[], d: number, step: number, put: (f: Frame, i: number) => void, from = step / 2) => { const q = off(L, d); let t = from, n = 0; for (let i = 0; i + 1 < q.length; i++) { const l = Math.hypot(q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1]) || 1, rx = (q[i + 1][0] - q[i][0]) / l, rz = (q[i + 1][1] - q[i][1]) / l; for (; t < l; t += step) put({ x: q[i][0] + rx * t, y: 0, z: q[i][1] + rz * t, rx, rz }, n++); t -= l; } };
  const rail = (L: XY[], d = -0.4) => { ridge('iron', L, d - 0.08, d + 0.08, 1, 1.14, ink); ridge('iron', L, d - 0.04, d + 0.04, 0.5, 0.58, ink); every(L, d, 4.6, f => B.box('iron', f, -0.07, 0, -0.07, 0.07, 1.1, 0.07, ink, false)); };
  const bench = (f: Frame) => { B.box('matte', f, -1, 0.42, -0.25, 1, 0.52, 0.25, timber, false); B.box('matte', f, -1, 0.55, -0.32, 1, 0.95, -0.25, timber, false); };
  const lamp = (f: Frame) => { B.tube('iron', [f.x, 0, f.z], [f.x, 4.2, f.z], 0.1, 0.06, 4, ink); B.lathe('trim', f.x, 4.2, f.z, [[0.1, 0], [0.32, 0.25], [0.05, 0.7]], 6, white); };
  const paints = ['#dcdcd8', '#c3c6c8', '#8d9296', '#3f4348', '#1f2225', '#2f4668', '#7d2522'].map(hex), car = (f: Frame, side = 0) => { const c = paints[Math.floor(R() * 7)], g = side ? { ...f, rx: -f.rz, rz: f.rx } : f; B.box('gloss', g, -2.2, 0.3, -0.9, 2.2, 0.85, 0.9, c); B.box('darkGlass', g, -1.4, 0.85, -0.76, 0.9, 1.4, 0.76, W); };
  /** Loose stone sloping into the water. */
  const riprap = (L: XY[], w = 3) => { band(G, 'land', L, -w, 0.1, 0.07, rock); band(G, 'land', L, 0, 3, -0.15, rock, -3); every(L, 0, 0.8, f => { const a = R() * 3, s = 0.25 + R() ** 2 * 0.75, d = (R() - 0.4) * w * 1.6; B.box('matte', { x: f.x - f.rz * d, y: d > 0 ? -d * 0.95 - 0.3 : -0.1, z: f.z + f.rx * d, rx: Math.cos(a), rz: Math.sin(a) }, -s, 0, -s * 0.7, s, s * 0.9, s * 0.7, hex(['#8b857a', '#6a655c', '#56524b'][Math.floor(R() * 3)]), false); }); };
  const parasol = (x: number, z: number, col: Col, r = 1.5) => { B.tube('iron', [x, 0, z], [x, 2.3, z], 0.05, 0.05, 3, white); B.lathe('cloth', x, 2.1, z, [[r, 0], [0.05, 0.7]], 8, col); };
  /** A boat at its berth, bow toward the river (way 1) or the shore (-1); with a mast if it sails. */
  const craft = (g: Grid, a: number, o: number, L: number, w: number, decks: number, way = 1, mast = 0) => {
    const y = -1.9 + L * 0.08, dh = Math.min(2.5, 0.9 + L * 0.08), hull = (kw: number, kl: number, aft: number) => { const m = (w / 2) * kw, l = (L / 2) * kl, p = (u: number, v: number) => on(g, a + v, o + way * (u - aft * L)); return shape([p(-l, -m), p(-l, m), p(l * 0.4, m), p(l, 0), p(l * 0.4, -m)]); };
    solid(B, 'gloss', hull(1, 1, 0), -3, y, hex(R() < 0.2 ? '#2f4a66' : '#eef0ee'), hex('#d9d4c6'));
    for (let i = 0; i < decks; i++) { const b = y + i * dh; solid(B, 'darkGlass', hull(0.76 - i * 0.14, 0.62 - i * 0.12, 0.06), b, b + dh * 0.7, W); solid(B, 'gloss', hull(0.82 - i * 0.14, 0.66 - i * 0.12, 0.06), b + dh * 0.62, b + dh, white); }
    if (mast) { const [x, z] = on(g, a, o + way * L * 0.08); B.tube('steel', [x, y, z], [x, y + mast, z], 0.09, 0.06, 4, white); const e = on(g, a, o - way * L * 0.36); B.tube('cloth', [x, y + 1.6, z], [e[0], y + 1.6, e[1]], 0.16, 0.12, 4, hex('#38557a')); } };
  /** A rectangle drawn in toward its middle: ku along its first side, kw across. */
  const shrink = (q: Poly, ku: number, kw: number): Poly => { const c = mid(q), [f] = wallOf(q, 0); return q.map(v => { const x = v.x - c.x, z = v.z - c.z, u = (x * f.rx + z * f.rz) * ku, w = (z * f.rx - x * f.rz) * kw; return { x: c.x + f.rx * u - f.rz * w, z: c.z + f.rz * u + f.rx * w, s: v.s }; }); };
  const hip = (q: Poly, y: number, h: number, col: Col) => { const g = grow(q, 0.6), a = wallOf(g, 0)[1], b = wallOf(g, 1)[1], m = Math.min(a, b) * 0.96; taper(B, 'copper', g, y, shrink(g, (a - m) / a, (b - m) / b), y + h, col); };
  /** A tunnel's ventilation tower: buff brick, a turret on each corner, tall slots between. */
  const vent = (g: Grid, a0: number, a1: number, o0: number, o1: number, h: number) => { const q = rect(g, a0, a1, o0, o1), buff = hex('#b99a7b'), cream = hex('#d3c9b4'), n = Math.min(a1 - a0, o1 - o0) * 0.3; solid(B, 'plaster', grow(q, 0.5), 0, h * 0.2, cream); solid(B, 'brick', q, h * 0.2, h * 0.86, buff, hex('#6f6a62'));
    for (const [a, o] of [[a0, o0], [a1 - n * 1.3, o0], [a0, o1 - n * 1.3], [a1 - n * 1.3, o1 - n * 1.3]]) { const t = rect(g, a, a + n * 1.3, o, o + n * 1.3); solid(B, 'brick', t, h * 0.84, h * 0.97, buff); solid(B, 'matte', grow(t, 0.15), h * 0.95, h, hex('#2f3032')); }
    q.forEach((_, i) => { const [f, L] = wallOf(q, i), m = L * 0.29; B.box('trim', f, m - 0.6, h * 0.3, 0, L - m + 0.6, h * 0.76, 0.12, cream, false); for (let j = 0; j < 4; j++) { const w = (L - m * 2) / 4; B.box('darkGlass', f, m + j * w + w * 0.18, h * 0.32, 0.1, m + (j + 1) * w - w * 0.18, h * 0.73, 0.2, W, false); } B.box('trim', f, -0.3, h * 0.78, 0, L + 0.3, h * 0.8, 0.3, cream, false); }); };
  return { fr, wood, deck, shape, band, ridge, every, rail, bench, lamp, car, riprap, parasol, craft, shrink, hip, vent };
}
