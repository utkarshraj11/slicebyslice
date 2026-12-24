/* Cars, buses and lorries as seen from a rooftop or higher; no badges. Local x = forward, z = across, metres, wheels on y = 0.
   `kind` says how a vertex is lit and coloured (material `car` in mats.ts): 0 the car's paint, 1 its own colour, 2 a cab's roof
   light, 3 headlamp, 4 tail lamp, 5 glass. A car carries two bodies in one shape, a saloon and (`alt`, `altN`: how far to move)
   a tall one; the shader picks one by the car's number, so all of them are one draw. */
import * as THREE from 'three';
import type { Col, V3 } from '../street/kit';

const W: Col = [1, 1, 1], K: Col = [0.018, 0.018, 0.02], GLASS: Col = [0.02, 0.028, 0.034], HUB: Col = [0.34, 0.35, 0.37], LAMP: Col = [0.78, 0.8, 0.8], TAIL: Col = [0.3, 0.008, 0.008];
interface Look { /** outline from tail to nose: x, height of the shoulder, half width */ st: V3[]; y0: number; /** cabin: x of its foot and of its roof, at the back and front */ foot: [number, number]; roof: [number, number]; H: number; wide: [number, number]; r: number; mid: number; lamp: number; tail: number; cab: boolean }
const LOW: Look = { st: [[-2.34, 0.6, 0.68], [-2.25, 0.9, 0.82], [-1.75, 0.99, 0.9], [-0.9, 0.98, 0.92], [0.2, 0.95, 0.925], [1.02, 0.92, 0.92], [1.75, 0.83, 0.89], [2.18, 0.72, 0.8], [2.33, 0.54, 0.64]], y0: 0.27, foot: [-1.7, 1.08], roof: [-0.98, 0.26], H: 1.42, wide: [0.82, 0.62], r: 0.33, mid: -0.28, lamp: 0.6, tail: 0.74, cab: false };
const TALL: Look = { st: [[-2.32, 0.7, 0.72], [-2.27, 1.04, 0.85], [-1.75, 1.09, 0.92], [-0.9, 1.08, 0.94], [0.2, 1.05, 0.945], [1.02, 1.02, 0.94], [1.75, 0.95, 0.92], [2.2, 0.84, 0.84], [2.34, 0.6, 0.68]], y0: 0.34, foot: [-2.22, 1.16], roof: [-1.94, 0.38], H: 1.7, wide: [0.86, 0.7], r: 0.37, mid: -0.32, lamp: 0.74, tail: 0.9, cab: true };

class Shape {
  p: number[] = []; n: number[] = []; c: number[] = []; k: number[] = []; i: number[] = [];
  quad(a: V3, b: V3, c: V3, d: V3, col: Col, kind = 0) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, o = this.k.length; for (const q of [a, b, c, d]) { this.p.push(...q); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(...col); this.k.push(kind); } this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  /** The same on both sides of the car. */
  pair(a: V3, b: V3, c: V3, d: V3, col: Col, kind = 0) { this.quad(a, b, c, d, col, kind); const m = (q: V3): V3 => [q[0], q[1], -q[2]]; this.quad(m(b), m(a), m(d), m(c), col, kind); }
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: Col, kind = 0) { this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, kind); this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, kind); this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, kind); this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, kind); this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col, kind); }
  /** A skin over a grid of points, shaded round, on both sides. */
  skin(g: V3[][], col: (j: number) => Col) {
    for (const s of [1, -1]) { const o = this.k.length, m = g[0].length, at = (i: number, j: number) => g[Math.max(0, Math.min(g.length - 1, i))][Math.max(0, Math.min(m - 1, j))];
      g.forEach((row, i) => row.forEach((q, j) => { const a = at(i - 1, j), b = at(i + 1, j), c = at(i, j - 1), d = at(i, j + 1), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; this.p.push(q[0], q[1], q[2] * s); this.n.push(n[0] / l, n[1] / l, (n[2] / l) * s); this.c.push(...col(j)); this.k.push(0); }));
      for (let i = 0; i < g.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = o + i * m + j, b = a + m; if (s > 0) this.i.push(a, b, b + 1, a, b + 1, a + 1); else this.i.push(a, b + 1, b, a, a + 1, b + 1); } }
  }
  wheel(x: number, z: number, r: number) { for (const [R, d, c] of [[r * 1.17, 0, K], [r, 0.02, [0.03, 0.03, 0.032]], [r * 0.62, 0.035, HUB]] as [number, number, Col][]) for (let i = 0; i < 4; i++) { const P = (q: number): V3 => { const a = Math.PI / 8 + (q * Math.PI) / 4; return [x + Math.cos(a) * R, Math.max(0.01, r + Math.sin(a) * R), z + d]; }; if (i < 3) this.pair(P(0), P(i * 2 + 1), P(i * 2 + 2), P(Math.min(7, i * 2 + 3)), c, 1); } for (const s of [1, -1]) this.pair([x + s * r * 0.5, 0, s > 0 ? z : z - 0.2], [x + s * r * 0.5, 0, s > 0 ? z - 0.2 : z], [x + s * r, r * 0.8, s > 0 ? z - 0.2 : z], [x + s * r, r * 0.8, s > 0 ? z : z - 0.2], K, 1); }
  shadow(x: number, z: number) { this.quad([-x, 0.02, z], [x, 0.02, z], [x, 0.02, -z], [-x, 0.02, -z], [0.012, 0.013, 0.015], 1); }
}
function car(l: Look) {
  const S = new Shape(), { st, y0, foot, roof, H, wide } = l, y = (x: number) => { const i = Math.max(1, st.findIndex(q => q[0] >= x)), [a, b] = [st[i - 1], st[i]]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); };
  const cut = ([x, top, w]: V3): V3[] => { const h = top - y0; return [[x, y0, w * 0.93], [x, y0 + h * 0.24, w], [x, top - h * 0.2, w], [x, top - 0.02, w * 0.92], [x, top + 0.03, 0]]; }, rows = st.map(cut);
  S.skin(rows, j => (j < 1 ? [0.1, 0.1, 0.1] : W)); for (const [q, s] of [[rows[0], -1], [rows.at(-1)!, 1]] as const) for (let j = 0; j < 3; j++) { const m = (v: V3): V3 => [v[0], v[1], -v[2]]; if (s > 0) S.quad(q[j], m(q[j]), m(q[j + 1]), q[j + 1], j ? W : [0.1, 0.1, 0.1]); else S.quad(m(q[j]), q[j], q[j + 1], m(q[j + 1]), j ? W : [0.1, 0.1, 0.1]); }
  const [b, f] = foot, [rb, rf] = roof, yb = y(b), yf = y(f), [w0, w1] = wide, h = H - 0.07, B: V3 = [b, yb, w0], F: V3 = [f, yf, w0], C: V3 = [rb, h, w1], D: V3 = [rf, h, w1], m = (v: V3): V3 => [v[0], v[1], -v[2]], mix = (a: V3, c: V3, t: number): V3 => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t], out = (v: V3, x: number, z: number): V3 => [v[0] + x, v[1], v[2] + z];
  S.pair(B, F, D, C, GLASS, 5); S.quad(F, m(F), m(D), D, GLASS, 5); S.quad(m(B), B, C, m(C), GLASS, 5); // the glasshouse, then its pillars and roof over it
  for (const [p, q, e] of [[B, C, 0.17], [F, D, -0.09]] as const) { S.pair(...((e > 0 ? [out(p, 0, 0.012), out(p, e * 1.5, 0.012), out(q, e, 0.012), out(q, 0, 0.012)] : [out(p, e * 1.6, 0.012), out(p, 0, 0.012), out(q, 0, 0.012), out(q, e, 0.012)]) as [V3, V3, V3, V3]), W); }
  { const t = (l.mid - b) / (f - b), u = (l.mid - rb) / (rf - rb), p = mix(B, F, t), q = mix(C, D, u); S.pair(out(p, -0.05, 0.012), out(p, 0.05, 0.012), out(q, 0.05, 0.012), out(q, -0.05, 0.012), K, 1); if (l.cab) { const e = mix(B, F, 0.27), g = mix(C, D, 0.24); S.pair(out(e, -0.05, 0.012), out(e, 0.05, 0.012), out(g, 0.05, 0.012), out(g, -0.05, 0.012), W); } else S.pair(out(B, 0, 0.012), out(B, 0.01, 0.012), out(C, 0.01, 0.012), out(C, 0, 0.012), W); }
  const e = 0.03, r: V3[] = [[rb - e, h, w1 + e], [rf + e, h, w1 + e], [rf - 0.06, H, w1 - 0.1], [rb + 0.08, H, w1 - 0.1]]; S.pair(r[0], r[1], r[2], r[3], W); S.quad(r[1], m(r[1]), m(r[2]), r[2], W); S.quad(m(r[0]), r[0], r[3], m(r[3]), W); S.quad(r[3], r[2], m(r[2]), m(r[3]), W);
  for (const s of [1, -1]) { const z = (a: number, c: number) => (s > 0 ? [a, c] : [-c, -a]) as [number, number]; S.box(2.05, 2.29, l.lamp, l.lamp + 0.12, ...z(0.5, 0.76), LAMP, 3); S.box(-2.32, -2.16, l.tail, l.tail + 0.13, ...z(0.46, 0.79), TAIL, 4); S.box(0.78, 0.92, y(0.85), y(0.85) + 0.13, ...z(0.9, 1.06), W); }
  S.quad([2.35, l.y0 + 0.1, 0.42], [2.35, l.y0 + 0.1, -0.42], [2.32, l.lamp + 0.03, -0.42], [2.32, l.lamp + 0.03, 0.42], K, 1); S.quad([-2.35, l.y0 + 0.16, -0.24], [-2.35, l.y0 + 0.16, 0.24], [-2.34, l.y0 + 0.28, 0.24], [-2.34, l.y0 + 0.28, -0.24], [0.6, 0.6, 0.55], 1);
  if (l.cab) S.box(-0.62, -0.42, H, H + 0.17, -0.34, 0.34, [0.95, 0.85, 0.5], 2); else S.box(-0.5, -0.5, H - 0.1, H - 0.1, 0, 0, [0.95, 0.85, 0.5], 2);
  for (const x of [-1.42, 1.44]) S.wheel(x, 0.92, l.r); S.shadow(2.5, 1.08); return S;
}
function bus() {
  const S = new Shape(), L = 6.1, w = 1.28, H = 3.05, y0 = 0.32, side: Col = [0.86, 0.88, 0.9], blue: Col = [0.03, 0.12, 0.34], st = [-L, -L + 0.12, L - 0.35, L], half = [w - 0.14, w, w, w - 0.22];
  S.skin(st.map((x, i) => [[x, y0, half[i]], [x, 0.75, half[i]], [x, 2.75, half[i]], [x, 2.98, half[i] - 0.12], [x, H, half[i] - 0.4], [x, H + 0.04, 0]]), () => side); for (const s of [1, -1]) { const x = s * L, z = half[s > 0 ? 3 : 0], a: V3 = [x, y0, z * s], b: V3 = [x, y0, -z * s], c: V3 = [x, 2.98, -z * s], d: V3 = [x, 2.98, z * s]; S.quad(a, b, c, d, side); }
  S.pair([-L + 0.12, 0.95, w + 0.012], [L - 0.35, 0.95, w + 0.012], [L - 0.35, 1.2, w + 0.012], [-L + 0.12, 1.2, w + 0.012], blue, 1); for (let i = 0; i < 7; i++) { const x = -L + 0.7 + i * 1.5; S.pair([x, 1.4, w + 0.012], [x + 1.36, 1.4, w + 0.012], [x + 1.36, 2.5, w + 0.012], [x, 2.5, w + 0.012], GLASS, 5); }
  for (const x of [-0.7, 4.65]) S.quad([x, 0.42, w + 0.02], [x + 1, 0.42, w + 0.02], [x + 1, 2.55, w + 0.02], [x, 2.55, w + 0.02], GLASS, 5); // doors at the kerb
  S.quad([L + 0.02, 1.05, w - 0.3], [L + 0.02, 1.05, 0.3 - w], [L + 0.02, 2.45, 0.3 - w], [L + 0.02, 2.45, w - 0.3], GLASS, 5); S.quad([L + 0.02, 2.55, 0.8], [L + 0.02, 2.55, -0.8], [L + 0.02, 2.85, -0.8], [L + 0.02, 2.85, 0.8], [0.8, 0.36, 0.04], 3); S.quad([-L - 0.02, 1.7, -0.8], [-L - 0.02, 1.7, 0.8], [-L - 0.02, 2.5, 0.8], [-L - 0.02, 2.5, -0.8], GLASS, 5);
  for (const s of [1, -1]) { const z = s * 0.85; S.box(L - 0.05, L + 0.03, 0.6, 0.8, z - 0.14, z + 0.14, LAMP, 3); S.box(-L - 0.03, -L + 0.05, 0.7, 1.15, s * 0.98 - 0.09, s * 0.98 + 0.09, TAIL, 4); } S.box(-4.6, -2.4, H, H + 0.28, -0.85, 0.85, [0.7, 0.72, 0.74], 1); S.box(1.2, 2.6, H, H + 0.22, -0.7, 0.7, [0.7, 0.72, 0.74], 1);
  for (const x of [-3.5, 3.6]) S.wheel(x, w, 0.48); S.shadow(L + 0.3, w + 0.2); return S;
}
function lorry() {
  const S = new Shape(), w = 1.12, box: Col = [0.78, 0.78, 0.76]; S.box(-3.5, 1.45, 0.75, 3.05, -w, w, box, 1); S.box(-3.5, 2.0, 0.5, 0.78, -0.7, 0.7, K, 1); for (const s of [1, -1]) S.box(-3.52, -3.46, 0.8, 1, s * 0.9 - 0.12, s * 0.9 + 0.12, TAIL, 4);
  const c = 0.98; S.pair([1.6, 0.5, c], [3.5, 0.5, c], [3.45, 1.25, c], [1.6, 1.25, c], W); S.pair([1.6, 1.25, c], [3.35, 1.25, c], [2.75, 2.15, c - 0.08], [1.6, 2.15, c - 0.08], W); S.pair([1.95, 1.3, c + 0.012], [3.1, 1.3, c + 0.012], [2.62, 2.02, c - 0.055], [1.95, 2.02, c - 0.055], GLASS, 5); S.quad([3.5, 0.5, c], [3.5, 0.5, -c], [3.45, 1.25, -c], [3.45, 1.25, c], W); S.quad([3.45, 1.25, c], [3.45, 1.25, -c], [3.35, 1.25, -c], [3.35, 1.25, c], W); S.quad([3.35, 1.25, c - 0.05], [3.35, 1.25, 0.05 - c], [2.75, 2.13, 0.12 - c], [2.75, 2.13, c - 0.12], GLASS, 5); S.quad([1.6, 2.15, c - 0.08], [2.75, 2.15, c - 0.08], [2.75, 2.15, 0.08 - c], [1.6, 2.15, 0.08 - c], W); S.quad([3.52, 0.6, 0.5], [3.52, 0.6, -0.5], [3.49, 1, -0.5], [3.49, 1, 0.5], K, 1); for (const s of [1, -1]) S.box(3.4, 3.53, 0.75, 0.95, s * 0.76 - 0.13, s * 0.76 + 0.13, LAMP, 3);
  for (const x of [-2.2, 2.55]) S.wheel(x, 1.0, 0.44); S.shadow(3.7, 1.2); return S;
}
/** From far up: a body, a cabin, a dark patch of road. */
function speck() {
  const S = new Shape(), G: Col = [0.035, 0.045, 0.055], hull = (y0: number, a: V3, y1: number, b: V3, side: Col, top: Col) => { S.pair([a[0], y0, a[2]], [a[1], y0, a[2]], [b[1], y1, b[2]], [b[0], y1, b[2]], side); S.quad([a[1], y0, a[2]], [a[1], y0, -a[2]], [b[1], y1, -b[2]], [b[1], y1, b[2]], side); S.quad([a[0], y0, -a[2]], [a[0], y0, a[2]], [b[0], y1, b[2]], [b[0], y1, -b[2]], side); S.quad([b[0], y1, b[2]], [b[1], y1, b[2]], [b[1], y1, -b[2]], [b[0], y1, -b[2]], top); };
  hull(0.2, [-2.32, 2.32, 0.92], 0.9, [-2.25, 2.2, 0.9], W, W); hull(0.9, [-1.85, 1.1, 0.84], 1.5, [-1.4, 0.35, 0.68], G, W); S.shadow(2.5, 1.05); return S;
}
const geometry = (s: Shape) => { const g = new THREE.BufferGeometry(), set = (k: string, a: number[], n: number) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n)); set('position', s.p, 3); set('normal', s.n, 3); set('color', s.c, 3); set('kind', s.k, 1); g.setIndex(s.i); return g; };
export function vehicle(what: 'car' | 'bus' | 'lorry' | 'speck') {
  if (what !== 'car') return geometry(what === 'bus' ? bus() : what === 'lorry' ? lorry() : speck()); const a = car(LOW), b = car(TALL), g = geometry(a), less = (p: number[], q: number[]) => new THREE.BufferAttribute(Float32Array.from(p, (v, i) => v - q[i]), 3);
  if (a.p.length !== b.p.length) throw new Error('the two car bodies must have the same points'); g.setAttribute('alt', less(b.p, a.p)); g.setAttribute('altN', less(b.n, a.n)); return g;
}
