/* Liberty Island and Ellis Island. The Statue is modelled at true size from its published measures (46 m from feet to flame,
   on a 47 m pedestal) and photos of its front and back; Fort Wood's star, the pedestal's steps, the way it faces (148°) and the
   two islands' outlines are OpenStreetMap's, the islands drawn in behind the fort. */
import { at, hex, rng, shade, sub, type Batch, type Col, type Frame, type V3 } from '../street/kit';
import { inside, lots } from '../street/buildings';
import { area, mid, poly, ring, type Poly } from './plan';
import { roof, wallOf } from './city';
import type { Ctx } from './landmarks';

const { abs, sin, cos, min, max, hypot, exp, PI, atan2 } = Math;
const clamp = (v: number, a: number, b: number) => max(a, min(b, v)), soft = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ---------- a solid given by its distance function, turned into a smooth mesh ---------- */
type Solid = (x: number, y: number, z: number) => number;
const join = (a: number, b: number, k: number) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - (h * h * k) / 4; };
/** A round bar from a to b, radii ra → rb. */
const bar = (x: number, y: number, z: number, a: V3, b: V3, ra: number, rb: number) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], t = clamp(((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / (ux * ux + uy * uy + uz * uz), 0, 1); return hypot(x - a[0] - ux * t, y - a[1] - uy * t, z - a[2] - uz * t) - ra - (rb - ra) * t; };
const egg = (x: number, y: number, z: number, c: V3, r: V3) => { const u = (x - c[0]) / r[0], v = (y - c[1]) / r[1], w = (z - c[2]) / r[2], k = hypot(u, v, w); return (k * (k - 1)) / (hypot(u / r[0], v / r[1], w / r[2]) || 1); };
/** Surface nets over a box of cells of size s, set into the frame f; tint gives each point its colour. */
function mesh(B: Batch, m: string, f: Frame, d: Solid, lo: V3, hi: V3, s: number, tint: (x: number, y: number, z: number) => Col) {
  const [nx, ny, nz] = lo.map((v, i) => Math.ceil((hi[i] - v) / s) + 1), F = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), I = (i: number, j: number, k: number) => i + nx * (j + ny * k), K = 5;
  for (let k = 0; k < nz; k += K) for (let j = 0; j < ny; j += K) for (let i = 0; i < nx; i += K) { // far from the surface one sample stands for a whole block
    const c = d(lo[0] + (i + K / 2) * s, lo[1] + (j + K / 2) * s, lo[2] + (k + K / 2) * s), skip = abs(c) > K * s * 0.87 * 1.5 + 0.5;
    for (let c2 = k; c2 < min(nz, k + K); c2++) for (let b = j; b < min(ny, j + K); b++) for (let a = i; a < min(nx, i + K); a++) F[I(a, b, c2)] = skip ? c : d(lo[0] + a * s, lo[1] + b * s, lo[2] + c2 * s); }
  const o = B.buf(m), base = o.p.length / 3, P: number[] = [], N: number[] = [], T: number[] = []; let n = 0;
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], C = [0, 1, 2, 3, 4, 5, 6, 7].map(q => [q & 1, (q >> 1) & 1, q >> 2]);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const p = I(i, j, k), w = nx * ny, r = F[p] < 0; if (r === F[p + 1] < 0 && r === F[p + nx] < 0 && r === F[p + nx + 1] < 0 && r === F[p + w] < 0 && r === F[p + w + 1] < 0 && r === F[p + w + nx] < 0 && r === F[p + w + nx + 1] < 0) continue;
    const v = C.map(c => F[I(i + c[0], j + c[1], k + c[2])]);
    let x = 0, y = 0, z = 0, q = 0; for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); x += C[a][0] + (C[b][0] - C[a][0]) * t; y += C[a][1] + (C[b][1] - C[a][1]) * t; z += C[a][2] + (C[b][2] - C[a][2]) * t; q++; }
    P.push(lo[0] + (i + x / q) * s, lo[1] + (j + y / q) * s, lo[2] + (k + z / q) * s); N.push(0, 0, 0); id[p] = n++; }
  const face = (a: number, b: number, c: number, e: number, flip: boolean) => { if (min(a, b, c, e) < 0) return; const q = flip ? [a, e, c, b] : [a, b, c, e], g = (i: number, h: number) => P[q[i] * 3 + h], u = [0, 1, 2].map(h => g(2, h) - g(0, h)), w = [0, 1, 2].map(h => g(3, h) - g(1, h)), r = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (const i of q) for (let h = 0; h < 3; h++) N[i * 3 + h] += r[h]; T.push(q[0], q[1], q[2], q[0], q[2], q[3]); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = F[I(i, j, k)] < 0;
    if (a !== F[I(i + 1, j, k)] < 0) face(id[I(i, j - 1, k - 1)], id[I(i, j, k - 1)], id[I(i, j, k)], id[I(i, j - 1, k)], !a);
    if (a !== F[I(i, j + 1, k)] < 0) face(id[I(i - 1, j, k - 1)], id[I(i - 1, j, k)], id[I(i, j, k)], id[I(i, j, k - 1)], !a);
    if (a !== F[I(i, j, k + 1)] < 0) face(id[I(i - 1, j - 1, k)], id[I(i, j - 1, k)], id[I(i, j, k)], id[I(i - 1, j, k)], !a); }
  for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], l = hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1, a = N[i * 3] / l, b = N[i * 3 + 1] / l, c = N[i * 3 + 2] / l; o.p.push(...at(f, x, y, z)); o.n.push(f.rx * a - f.rz * c, b, f.rz * a + f.rx * c); o.c.push(...tint(x, y, z)); o.u.push(x, y); }
  for (const t of T) o.i.push(base + t);
}

/* ---------- the figure ----------  x to the right as you face her, y up from her feet, z toward you */
/** The robe's outline every so many metres up: [height, left edge, right edge, half its depth, how far forward]. */
const ROBE = [[0, -5.5, 5.6, 4.9, -0.7], [3, -4.7, 5.4, 4.4, -0.5], [8, -4.3, 5.6, 4.0, 0], [13, -4.0, 5.7, 3.7, 0.4], [16, -4.3, 5.6, 3.7, 0.5], [18.5, -4.6, 5.3, 3.6, 0.6], [21, -4.1, 5.0, 3.4, 0.8], [23.5, -3.6, 4.7, 3.1, 0.9], [26, -3.2, 4.1, 2.6, 0.9], [28, -2.2, 3.1, 2.0, 0.9]];
const robe = (y: number) => { let i = 0; while (i < ROBE.length - 2 && y > ROBE[i + 1][0]) i++; const a = ROBE[i], b = ROBE[i + 1], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1), p = ROBE[max(0, i - 1)], q = ROBE[min(ROBE.length - 1, i + 2)]; return [1, 2, 3, 4].map(k => { const s = (b[k] - p[k]) / 2, e = (q[k] - a[k]) / 2, c = b[k] - a[k]; return a[k] + t * (s + t * (3 * c - 2 * s - e + t * (s + e - 2 * c))); }); };
const pleat = (u: number) => abs(sin(PI * u)); // round cloth tubes with sharp valleys between them
/** The cloak's lower hem by the angle round the figure (0 = front, a quarter turn = her left). */
const HEM = [[-3.15, 4.6], [-2.1, 5.2], [-1.5, 8.2], [-0.35, 3.6], [0.3, 6.6], [0.36, 7.8], [1.1, 9.8], [1.7, 7.6], [3.15, 4.6]];
const hem = (t: number) => { let i = 0; while (i < HEM.length - 2 && t > HEM[i + 1][0]) i++; const [a, h] = HEM[i], [b, k] = HEM[i + 1]; return h + ((k - h) * (t - a)) / (b - a); };
let crease = 0; // 0 in the bottom of a fold, 1 on its ridge: shades the metal

const figure: Solid = (x, y, z) => {
  const [l, r, b, cz] = robe(clamp(y, 0, 28)), a = (r - l) / 2, dx = x - (l + r) / 2, dz = z - cz, q = hypot(dx / a, dz / b), t = atan2(dx / a, dz / b);
  let d = (q - 1) * min(a, b);
  if (d < 2.5) { // the cloth: a gown in upright pleats, over it a cloak gathered at her left shoulder, its folds fanning out from there
    const over = soft(-0.14, 0.14, y - hem(t)), edge = y - 26.3 - (x - 1.2) * 1.06, chest = soft(-0.3, 0.3, edge), gown = pleat(t * 4.3 + 0.35 * sin(t * 3 + y * 0.2)), fan = atan2(x - 3.4, 30 - y), big = pleat(fan * 5.2 + 0.3 * sin(y * 0.32 + x * 0.3)), fine = pleat(fan * 13 + 0.4 * sin(y * 0.5)), up = pleat(atan2(x + 3.5, 29 - y) * 7);
    const cloak = 0.42 + big * (0.42 + 0.26 * sin(fan * 4 + y * 0.18)) + fine * 0.12, low = gown * (0.62 - 0.02 * y), top = up * 0.15;
    crease = over * (1 - chest) * (0.72 * big + 0.28 * fine) + (1 - over) * gown * 0.8 + chest * up; d -= low * (1 - over) + (cloak * (1 - chest) + top * chest) * over + 0.55 * exp(-((edge + 0.4) ** 2) / 0.5) * soft(-1, 1, 4 - x); } else crease = 0.6;
  d = max(d * 0.8, y - 27.6, -y);
  d = join(d, bar(x, y, z, [-2.2, 25.9, 0.9], [2.9, 26.1, 0.8], 1.95, 1.75), 1); d = join(d, egg(x, y, z, [-1.6, 0.9, -5], [1, 1.1, 1.5]), 0.6); // her right heel, lifted behind
  if (y > 17) { // the raised arm, worked out only within its reach: a sleeve fallen back to the shoulder, cloth hanging from it, the bare arm leaning forward to the torch
    const s = bar(x, y, z, [-2.3, 25.8, 0.9], [-4, 30.7, 1.7], 2.05, 1.6), h = min(bar(x, y, z, [-4.9, 30, 1.6], [-4.7, 25.6, 1.1], 0.8, 0.95), bar(x, y, z, [-4.7, 25.6, 1.1], [-3.6, 21.6, 0.9], 0.95, 0.65)), k = pleat(y * 0.62 + x * 0.55 + 0.2 * sin(z * 2)) * soft(-1.4, -3.2, x);
    const c = join(s, h, 0.6) - 0.34 * k; if (c < d) crease = k; d = join(d, c, 0.35);
    let arm = join(bar(x, y, z, [-3.6, 28.5, 1.5], [-4.15, 33.2, 2.3], 1.15, 1.05), bar(x, y, z, [-4.15, 33.2, 2.3], [-4.75, 38, 3.3], 1.05, 0.66), 0.4); arm = join(arm, egg(x, y, z, [-4.8, 39.3, 3.5], [0.86, 1.25, 0.9]), 0.5); for (let i = 0; i < 4; i++) arm = join(arm, bar(x, y, z, [-5.5, 38.5 + i * 0.56, 3.9], [-4.2, 38.55 + i * 0.58, 4.35], 0.3, 0.27), 0.1); if (arm < d) crease = 0.9; d = join(d, arm, 0.12); }
  if (x > -2 && y > 5 && y < 31) { // the arm that holds the tablet, under the cloak down to the wrist
    const k = pleat(atan2(x - 3, 28 - y) * 6 + z * 0.35), c = join(bar(x, y, z, [3.2, 25.7, 0.7], [6.6, 18, -0.2], 1.7, 1.7), bar(x, y, z, [6.6, 18, -0.2], [7.9, 19.2, 1.7], 1.6, 1.15), 0.6), w = join(c, bar(x, y, z, [6.3, 17.4, 0.2], [5.4, 10.4, 0.6], 1.35, 0.9), 0.8) - 0.32 * k;
    if (w < d) crease = k; d = join(d, w, 0.4); let hand = bar(x, y, z, [7.9, 19.2, 1.6], [9.1, 20.3, 2.9], 0.85, 0.6); for (let i = 0; i < 4; i++) hand = join(hand, bar(x, y, z, [9.7, 19.9 + i * 0.52, 3.2], [8.75, 20.3 + i * 0.54, 4.35], 0.3, 0.24), 0.1); if (hand < d) crease = 0.9; d = join(d, hand, 0.2); }
  return join(d, bar(x, y, z, [0.6, 26.4, 1.1], [0.6, 30, 1.7], 1.35, 1.1), 0.5);
};
const head: Solid = (x0, y, z) => {
  const x = x0 - 0.6, m = abs(x); let d = join(egg(x, y, z, [0, 32, 1.8], [1.5, 2.05, 1.85]), egg(x, y, z, [0, 30.8, 2.2], [1.22, 1.5, 1.3]), 0.5); crease = 1;
  d = join(d, bar(x, y, z, [0, 32.1, 3.42], [0, 31.2, 3.76], 0.15, 0.2), 0.2); d = join(d, bar(m, y, z, [0.15, 32.3, 3.45], [0.95, 32.25, 3.1], 0.2, 0.16), 0.2); // nose, brows
  d = -join(-d, egg(m, y, z, [0.55, 31.85, 3.72], [0.4, 0.24, 0.34]), 0.2); d = join(d, egg(m, y, z, [0.55, 31.84, 3.28], [0.27, 0.15, 0.2]), 0.06); // eyes
  d = join(d, bar(m, y, z, [0, 30.62, 3.5], [0.38, 30.58, 3.36], 0.16, 0.08), 0.1); d = join(d, bar(m, y, z, [0, 30.36, 3.44], [0.3, 30.38, 3.34], 0.15, 0.08), 0.1); d = join(d, egg(x, y, z, [0, 29.75, 3.1], [0.5, 0.42, 0.42]), 0.3); // lips, chin
  const w = pleat(y * 1.6 + m * 1.5 + z * 0.3), hair = join(join(egg(x, y, z, [0, 32.3, 1.2], [1.8, 1.95, 2]), bar(m, y, z, [0.1, 33.3, 3.1], [1.6, 31.6, 2.3], 0.5, 0.55), 0.3), join(egg(x, y, z, [0, 31.4, -0.9], [1.05, 1, 0.9]), bar(m, y, z, [1.55, 31, 0.9], [1.55, 28.4, 0.9], 0.42, 0.3), 0.2), 0.3) - 0.1 * w;
  if (hair < d) crease = 0.35 + 0.65 * w; return min(d, hair);
};
const flame: Solid = (x, y, z) => join(join(egg(x, y, z, [0, 0.75, 0], [0.85, 0.85, 0.85]), bar(x, y, z, [0, 1, -0.1], [0.1, 2.6, -0.55], 0.62, 0.08), 0.3), join(bar(x, y, z, [0.35, 0.9, 0.2], [0.75, 1.9, 0.1], 0.42, 0.06), bar(x, y, z, [-0.4, 0.8, 0.2], [-0.75, 1.75, 0.35], 0.42, 0.06), 0.1), 0.2);

/** The Statue on its copper plinth, feet at the frame's height. */
function statue(B: Batch, f: Frame) {
  const cu = hex('#6cae97'), deep = hex('#2a5a4d'), pale = hex('#96cbb7'), dark = hex('#1f3a34'), tint = (d: Solid) => (x: number, y: number, z: number): Col => { d(x, y, z); const k = clamp(0.12 + crease * 1.15, 0, 1), s = 0.35 * soft(0.55, 0.95, 0.5 + 0.5 * sin(x * 2.3 + z * 1.7) * sin(y * 0.23 + x)); return [0, 1, 2].map(i => { const c = deep[i] + (cu[i] - deep[i]) * k; return c + (pale[i] - c) * s * k; }) as unknown as Col; };
  mesh(B, 'matte', f, figure, [-7.2, -0.3, -7.4], [10.6, 41.4, 6], 0.27, tint(figure)); mesh(B, 'matte', f, head, [-2.2, 27.6, -2.3], [3.4, 35, 4.6], 0.13, tint(head));
  B.box('matte', f, -6.3, -1.7, -6.3, 6.3, 0.05, 6.3, cu);
  { // the torch: handle, balcony with its railing of leaves, the gilded flame
    const t = at(f, -4.85, 37, 3.55); B.lathe('matte', ...t, [[0.1, 0], [0.42, 0.35], [0.5, 0.8], [0.34, 1.1], [0.5, 1.6], [0.62, 3.2], [0.8, 4.2], [1, 4.6]], 14, cu); B.lathe('matte', ...t, [[1, 4.6], [1.78, 5.3], [1.8, 5.75], [1.6, 5.75], [1.6, 5.45], [0.9, 5.45], [0.85, 6.5], [1.05, 6.8], [0, 6.9]], 24, shade(cu, 0.62));
    for (let i = 0; i < 20; i++) { const a = (i / 20) * 2 * PI; B.lathe('matte', t[0] + cos(a) * 1.7, t[1] + 5.75, t[2] + sin(a) * 1.7, [[0.17, 0], [0.2, 0.3], [0.02, 0.75]], 4, shade(cu, 0.7)); }
    const g = hex('#f0b63a'); mesh(B, 'gloss', sub(f, -4.85, 43.7, 3.55), flame, [-1.3, -0.2, -1.2], [1.3, 2.9, 1.2], 0.14, () => g); }
  { // the tablet on her forearm, leaning back, its far edge forward
    const n = (v: V3): V3 => { const l = hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; }, h = n([1.5, 6.9, -1.3]), w0: V3 = [2.6, -0.9, 2.3], k = w0[0] * h[0] + w0[1] * h[1] + w0[2] * h[2], w = n([w0[0] - h[0] * k, w0[1] - h[1] * k, w0[2] - h[2] * k]), u: V3 = [w[1] * h[2] - w[2] * h[1], w[2] * h[0] - w[0] * h[2], w[0] * h[1] - w[1] * h[0]], c: V3 = [7.55, 20.7, 2.9];
    const p = (a: number, b: number, e: number) => at(f, c[0] + w[0] * a + h[0] * b + u[0] * e, c[1] + w[1] * a + h[1] * b + u[1] * e, c[2] + w[2] * a + h[2] * b + u[2] * e), slab = (a: number, b: number, a1: number, b1: number, e0: number, e1: number, col: Col) => { const q = [[a, b], [a1, b], [a1, b1], [a, b1]] as const; B.quad('matte', p(a, b, e1), p(a1, b, e1), p(a1, b1, e1), p(a, b1, e1), col); B.quad('matte', p(a1, b, e0), p(a, b, e0), p(a, b1, e0), p(a1, b1, e0), col); q.forEach((v, i) => { const y = q[(i + 1) % 4]; B.quad('matte', p(v[0], v[1], e0), p(y[0], y[1], e0), p(y[0], y[1], e1), p(v[0], v[1], e1), shade(col, 0.85)); }); };
    slab(-2.07, -3.1, 2.07, 3.1, -0.3, 0.3, cu); slab(-1.6, -3.55, 1.6, 3.55, -0.3, 0.3, cu); for (const [y, L] of [[1.2, 0.8], [0.2, 0.35], [-0.8, 1.45]]) for (let i = -L; i < L - 0.1; i += 0.36) slab(i, y - 0.3, i + 0.2, y + 0.3, 0.3, 0.36, dark); }
  { // the diadem, tipped forward: 25 windows and seven rays
    const T = 0.5, c: V3 = [0.6, 32.1, 1.75], p = (r: number, a: number, e: number) => at(f, c[0] + r * sin(a), c[1] + r * cos(a) * cos(T) - e * sin(T), c[2] + r * cos(a) * sin(T) + e * cos(T)), N = 26, A = 1.72;
    for (let i = 0; i < N; i++) { const a = -A + (2 * A * i) / N, b = a + (2 * A) / N, q = (r0: number, e0: number, r1: number, e1: number, col: Col, g = 0) => B.quad('matte', p(r0, b - g, e0), p(r0, a + g, e0), p(r1, a + g, e1), p(r1, b - g, e1), col); q(1.85, 0.75, 2.45, 0.95, cu); q(2.45, 0.95, 2.5, -0.1, cu); q(2.5, -0.1, 1.8, -0.2, cu); if (i) { const s = 0.045; B.quad('matte', p(2, a + s, 0.82), p(2, a - s, 0.82), p(2.32, a - s, 0.93), p(2.32, a + s, 0.93), dark); } }
    for (const a of [-1.6, -1.12, -0.56, 0, 0.56, 1.12, 1.6]) { const L = 2.45 + (abs(a) < 1.3 ? 2.95 : 2.6), t = p(L, a, 0.4), s = 0.09, q = [p(2.42, a - s, 0.4), p(2.42, a, 0.72), p(2.42, a + s, 0.4), p(2.42, a, 0.08)]; q.forEach((v, i) => { B.quad('matte', q[(i + 1) % 4], v, t, t, shade(cu, 0.9)); }); } }
}

/* ---------- the islands ---------- */
/** Metres east and north of the Statue on the real map; the island behind the fort is drawn in to under half. */
const BACK = [-0.53, 0.848];
const draw = ([e, n]: readonly number[]): [number, number] => { let b = e * BACK[0] + n * BACK[1], p = e * BACK[1] - n * BACK[0]; if (b > 45) b = 45 + (b - 45) * 0.42; if (p < -55) p = -55 + (p + 55) * 0.5; return [b * BACK[0] + p * BACK[1], b * BACK[1] - p * BACK[0]]; };
const COASTLINE = [[-194, 78], [-150, 10], [-72, -41], [-23, -72], [10, -80], [45, -73], [73, -52], [83, -5], [87, 44], [52, 104], [-8, 146], [-117, 202], [-142, 205], [-210, 199], [-230, 180], [-226, 137], [-202, 90]];
const FORT = [[-43, -3], [-51, 11], [-37, 19], [-39, 33], [-24, 33], [-20, 45], [-8, 38], [6, 47], [14, 34], [28, 35], [26, 20], [42, 17], [34, 4], [45, -12], [31, -19], [25, -44], [-1, -38], [-13, -49], [-23, -33], [-38, -35], [-35, -20], [-51, -16]];
/** A coastline for `inside` (`contains` is for convex shapes only). */
const coast = (p: Poly) => lots([[p.flatMap(v => [v.x, v.z]), 0, 0]])[0];
const turnTo = (p: Poly) => (area(p) > 0 ? p : [...p].reverse());
const quay = (G: Batch, p: Poly, c: Col) => p.forEach((_, i) => { const [f, L] = wallOf(p, i); G.face('granite', f, 0, -6, L, 0.02, 0, c); G.box('granite', f, 0, 0, -0.7, L, 0.9, 0, shade(c, 1.12)); });
export const LIBERTY = { x: -545, z: 1150 }, ELLIS = { x: -520, z: 830 };

export function liberty({ B, G, tree }: Ctx) {
  const { x: X, z: Z } = LIBERTY, P = (q: readonly number[]) => { const [e, n] = draw(q); return [X + e, Z - n] as const; }, LAWN = hex('#5f7a42'), brickC = hex('#96604c'), walk = hex('#b4aa9a'), st = hex('#94846d'), lt = hex('#aca08c'), R = rng(77);
  const f: Frame = { x: X, y: 0, z: Z, rx: 0.848, rz: -0.53 }, isle = turnTo(poly(COASTLINE.map(P))); roof(G, isle, 0.02, LAWN, 'lawn'); quay(G, isle, hex('#8d8474'));
  // the walk round the fort, the mall and the round brick plaza with its flagpole behind it
  const pave = (q: readonly (readonly [number, number])[], y: number, c: Col) => G.poly('pave', q.map(v => { const w = at(f, v[0], 0, v[1]); return [w[0], w[2]] as const; }), y, c), round = (x: number, z: number, r: number, y: number, c: Col) => pave(Array.from({ length: 28 }, (_, i) => [x + cos((i / 28) * 2 * PI) * r, z + sin((i / 28) * 2 * PI) * r] as const), y, c);
  round(0, -4, 61, 0.1, walk); pave([[-9, -40], [9, -40], [9, -96], [-9, -96]], 0.14, brickC); round(0, -92, 22, 0.16, brickC); round(0, -92, 7, 0.2, walk); pave([[-88, -78], [-88, -88], [0, -97], [0, -87]], 0.12, brickC);
  { const q = at(f, 0, 0, -92); B.tube('steel', q, [q[0], 27, q[2]], 0.22, 0.1, 8, hex('#d8dadb')); const w = sub(f, 0.2, 21.5, -92); for (let i = 0; i < 7; i++) for (const s of [0, 1]) { const a = [at(w, 0, (i * 4.6) / 7, 0), at(w, 7.6, (i * 4.6) / 7 - 0.5, 0.5), at(w, 7.6, ((i + 1) * 4.6) / 7 - 0.5, 0.5), at(w, 0, ((i + 1) * 4.6) / 7, 0)] as [V3, V3, V3, V3]; if (s) a.reverse(); B.quad('cloth', ...a, hex(i % 2 ? '#e9e6dd' : '#b23a34')); } for (const s of [-1, 1]) B.face('cloth', s > 0 ? w : sub(w, 0, 0, 0, PI), s > 0 ? 0 : -3.2, 2.1, s > 0 ? 3.2 : 0, 4.6, 0.12, hex('#2d3e66')); }
  // Fort Wood: eleven points of granite, a parapet round the grass on top
  const fort = turnTo(poly(FORT.map(P))), top = 9.5; fort.forEach((_, i) => { const [w, L] = wallOf(fort, i); B.face('granite', w, 0, 0, L, top, 0, st); B.box('granite', w, -0.2, top - 0.9, -1.2, L + 0.2, top + 0.5, 0.35, lt); if (L > 14) B.box('matte', w, L / 2 - 1.1, top - 4.4, -0.3, L / 2 + 1.1, top - 1.6, 0.04, hex('#3a332b'), false); }); roof(B, fort, top - 0.1, hex('#7d8457'), 'lawn');
  { // the terraces and the pedestal, their widths and heights as measured off the front
    const b = (w: number, y0: number, y1: number, c: Col, w1 = w) => { const q = (y: number, k: number): V3[] => [[-k, k], [k, k], [k, -k], [-k, -k]].map(v => at(f, v[0], y, v[1])), L = q(y0, w / 2), U = q(y1, w1 / 2); L.forEach((v, i) => B.quad('granite', v, L[(i + 1) % 4], U[(i + 1) % 4], U[i], c)); B.quad('granite', U[0], U[1], U[2], U[3], shade(c, 1.05)); };
    b(44.5, top - 0.2, 13.7, lt); b(27.5, 13.7, 16.8, lt); for (const s of [0, 1, 2, 3]) { const e = sub(f, 0, 0, 0, (s * PI) / 2); for (let i = 0; i < 9; i++) for (const o of [-1, 1]) B.box('granite', e, o * (13 - i * 1.25) - 0.7, top, 22, o * (13 - i * 1.25) + 0.7, top + 0.47 * (i + 1), 24.4, shade(lt, 1.06)); }
    b(20.2, 16.8, 20, st, 19); b(19, 20, 23.4, st, 18.6); b(18.8, 23.4, 24.6, lt); b(18, 24.6, 27, st, 15.9); b(15.7, 27, 30.8, st); b(16.1, 30.8, 31.4, lt); b(15, 31.4, 38.2, st); b(16, 38.2, 39.6, lt, 16.9); b(17.2, 39.6, 41.9, lt); b(14.2, 41.9, 44.6, st, 13.8); b(14.2, 44.6, 45.3, lt);
    for (let s = 0; s < 4; s++) { const e = sub(f, 0, 0, 0, (s * PI) / 2); B.face('matte', e, -5, 32.4, 5, 37.6, 7.52, hex('#5a4c3d')); for (const x of [-5.4, -1.8, 1.8, 5.4]) { B.box('granite', e, x - 0.62, 31.4, 7.4, x + 0.62, 37.6, 8.1, lt); B.box('granite', e, x - 0.85, 37.2, 7.4, x + 0.85, 38.2, 8.3, lt); } for (const x of [-1, 1]) for (let y = 31.6; y < 38; y += 0.9) B.box('granite', e, x * 7 - 0.95, y, 7.4, x * 7 + 0.95, y + 0.7, 7.85, shade(st, 0.94)); // the loggia between rough corners
      for (let i = 0; i < 10; i++) { const p = at(e, -8.1 + i * 1.8, 21.7, 9.2); B.lathe('granite', p[0], p[1] - 0.62, p[2], [[0.1, 0], [0.55, 0.2], [0.62, 0.62], [0.55, 1.04], [0.1, 1.24]], 8, lt); } B.box('granite', e, -2, 16.8, 9.5, 2, 19.4, 10.6, lt); B.box('matte', e, -0.7, 16.8, 10, 0.7, 18.8, 10.65, hex('#2b2b29'), false); for (let i = 0; i < 6; i++) B.box('granite', e, -8.6 + i * 3.2, 41.9, 8, -8 + i * 3.2, 42.4, 8.65, lt); } }
  statue(B, { ...f, y: 47 });
  { // the museum with its stepped, planted roof; the offices by the pier; the landing
    const m = sub(f, -62, 0, -62, 0.35); B.box('concrete', m, -15, 0, -9, 15, 5, 9, hex('#a89a8a')); B.box('glassy', m, -10, 5, -7, 13, 8.5, 6, hex('#8fa7ad')); B.box('concrete', m, -12, 8.5, -8, 15, 9.2, 7.5, hex('#c4bcae')); G.quad('lawn', at(m, -11.5, 9.25, 7), at(m, 14.5, 9.25, 7), at(m, 14.5, 9.25, -7.5), at(m, -11.5, 9.25, -7.5), hex('#8a9a5c')); for (let i = 0; i < 9; i++) B.box('concrete', m, 15 + i * 0.9, 0, -8, 15.9 + i * 0.9, 5 - i * 0.55, 8, hex('#c4bcae'));
    for (const [x, z, w, d] of [[38, -84, 10, 5], [26, -104, 8, 5], [-34, -112, 9, 5]]) { const o = sub(f, x, 0, z, 0.15); B.box('brick', o, -w, 0, -d, w, 4.2, d, hex('#a5705a')); B.quad('top', at(o, -w - 0.6, 4.2, d + 0.6), at(o, w + 0.6, 4.2, d + 0.6), at(o, w - 3, 7, 0), at(o, -w + 3, 7, 0), hex('#6d675f')); B.quad('top', at(o, w + 0.6, 4.2, -d - 0.6), at(o, -w - 0.6, 4.2, -d - 0.6), at(o, -w + 3, 7, 0), at(o, w - 3, 7, 0), hex('#6d675f')); for (const s of [-1, 1]) B.quad('top', at(o, s * (w + 0.6), 4.2, s * (d + 0.6)), at(o, s * (w + 0.6), 4.2, -s * (d + 0.6)), at(o, s * (w - 3), 7, 0), at(o, s * (w - 3), 7, 0), hex('#615b54')); }
    const l = sub(f, -88, 0, -83); G.box('matte', l, -26, -1.4, -5, 4, 0.5, 5, hex('#7a6a55')); B.box('copper', l, -24, 4.2, -3.6, -2, 4.9, 3.6, hex('#6fb0a6')); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) B.box('trim', l, -23.5 + i * 4.1, 0.5, s * 3.2 - 0.12, -23.2 + i * 4.1, 4.2, s * 3.2 + 0.12, lt); }
  // trees: two lines along the mall, a loose wood on the rest
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) for (const o of [13, 20]) { const q = at(f, s * o, 0, -58 - i * 6.5); if (i < 3 || o > 24) tree(q[0], q[2], 0.8 + R() * 0.25); }
  const land = coast(isle.map(q => ({ ...q, x: mid(isle).x + (q.x - mid(isle).x) * 0.93, z: mid(isle).z + (q.z - mid(isle).z) * 0.93 }))), local = (x: number, z: number) => [(x - X) * f.rx + (z - Z) * f.rz, -(x - X) * f.rz + (z - Z) * f.rx]; let left = 95; for (let i = 0; i < 1500 && left; i++) { const x = X - 150 + R() * 250, z = Z - 160 + R() * 250, [u, v] = local(x, z); if (v > -58 || hypot(u, v + 92) < 27 || abs(u) < 11 || (abs(u + 62) < 25 && abs(v + 62) < 16) || (u < 0 && abs(v + 88) < 8) || v < -103) continue; if (inside(land, x, z)) { tree(x, z, 0.7 + R() * 0.45); left--; } }
}

/** Ellis Island at two fifths of its size: the ferry slip between the main building and the hospital's rows of red roofs. */
export function ellis({ B, G, tree }: Ctx) {
  const { x: X, z: Z } = ELLIS, k = 0.42, red = hex('#a3553f'), tile = hex('#b5614a'), stone = hex('#ddd2bd'), cu = hex('#7fb3a0'), R = rng(78), g = (e: number, n: number) => [X + (e + 90) * k, Z - (n + 40) * k] as const, c45 = Math.SQRT1_2;
  const isle = [[-344, -140], [-174, -314], [-71, -214], [-27, -175], [-182, -16], [-160, 5], [-139, 27], [-73, -38], [22, -131], [51, -102], [116, -102], [127, -28], [159, 5], [18, 143], [-29, 177], [-102, 107], [-127, 132], [-191, 65], [-284, -33]], p = turnTo(poly(isle.map(q => g(q[0], q[1]))));
  const land = coast(p); roof(G, p, 0.02, hex('#64794a'), 'lawn'); quay(G, p, hex('#8d8474'));
  /** A frame on the island's own directions: right = up the slip's side (north-east), facing the harbour (south-east). */
  const fr = (e: number, n: number): Frame => { const q = g(e, n); return { x: q[0], y: 0, z: q[1], rx: c45, rz: -c45 }; };
  const hip = (f: Frame, w: number, d: number, y: number, h: number, c: Col) => { const r = min(w, d), a: V3[] = [at(f, -w, y, d), at(f, w, y, d), at(f, w, y, -d), at(f, -w, y, -d)], b: V3[] = w >= d ? [at(f, -w + r, y + h, 0), at(f, w - r, y + h, 0), at(f, w - r, y + h, 0), at(f, -w + r, y + h, 0)] : [at(f, 0, y + h, d - r), at(f, 0, y + h, d - r), at(f, 0, y + h, -d + r), at(f, 0, y + h, -d + r)]; a.forEach((v, i) => B.quad('top', v, a[(i + 1) % 4], b[(i + 1) % 4], b[i], c)); };
  const house = (e: number, n: number, w: number, d: number, h: number) => { const f = fr(e, n); for (const s of [0, 1, 2, 3]) { const o = sub(f, 0, 0, 0, (s * PI) / 2), a = s % 2 ? d : w, b = s % 2 ? w : d; B.face('far', o, -a, 0, a, h, b, red, [0, 0, 2 * a, 0, 2 * a, h, 0, h], [e + s, 1, 2 * a, h]); } hip(f, w + 0.5, d + 0.5, h, min(w, d) * 0.62, tile); };
  { // the main building: three great arches, four towers with copper domes, wings to either side
    const f = fr(0, -22), W = 13, D = 10; B.box('brick', f, -W, 0, -D, W, 11.5, D, red); B.box('trim', f, -W - 0.4, 11.5, -D - 0.4, W + 0.4, 12.4, D + 0.4, stone); hip({ ...f, y: 12.4 }, W, D, 0, 4.6, tile);
    for (const s of [0, 2]) { const e = sub(f, 0, 0, 0, (s * PI) / 2); for (const x of [-7.4, 0, 7.4]) { B.box('trim', e, x - 3, 0.6, D - 0.2, x + 3, 10.6, D + 0.3, stone); const y = 5.6, r = 2.35, q = (a: number) => at(e, x + cos(a) * r, y + sin(a) * r, D + 0.36); B.face('glassy', e, x - r, 1.4, x + r, y, D + 0.36, hex('#4d5d63')); for (let i = 0; i < 8; i++) B.quad('glassy', at(e, x, y, D + 0.36), q((i * PI) / 8), q(((i + 1) * PI) / 8), q(((i + 1) * PI) / 8), hex('#4d5d63')); } B.box('copper', e, -11, 3.6, D, 11, 4.1, D + 3.4, cu); }
    for (const x of [-1, 1]) for (const z of [-1, 1]) { const t = sub(f, x * (W - 0.6), 0, z * (D - 0.6)); B.box('brick', t, -1.9, 0, -1.9, 1.9, 15.5, 1.9, red); for (const y of [5, 10.5, 15]) B.box('trim', t, -2.05, y, -2.05, 2.05, y + 0.7, 2.05, stone); const q = at(t, 0, 15.7, 0); B.lathe('trim', ...q, [[1.6, 0], [1.5, 2.4], [1.75, 2.5], [1.75, 2.9]], 12, stone); B.lathe('copper', q[0], q[1] + 2.9, q[2], [[1.7, 0], [1.6, 0.9], [1, 1.9], [0.25, 2.5], [0.22, 3.3], [0.04, 4.8]], 12, cu); }
    for (const s of [-1, 1]) { const e = sub(f, s * (W + 9), 0, -1); for (const q of [0, 1, 2, 3]) { const o = sub(e, 0, 0, 0, (q * PI) / 2), a = q % 2 ? 7 : 9, b = q % 2 ? 9 : 7; B.face('far', o, -a, 0, a, 8.5, b, red, [0, 0, 2 * a, 0, 2 * a, 8.5, 0, 8.5], [q + s, 1, 2 * a, 8.5]); } B.box('trim', e, -9.2, 8.5, -7.2, 9.2, 9.2, 7.2, stone); hip({ ...e, y: 9.2 }, 9, 7, 0, 2.6, tile); } }
  house(12, 62, 15, 7, 8); house(-60, 90, 9, 14, 7); house(-90, 58, 8, 9, 7); { const f = fr(-158, 12); B.box('trim', f, -11, 0, -4, 11, 5, 4, stone); hip(f, 11.6, 4.6, 5, 2.2, cu); B.box('trim', f, -2.4, 5, -2.4, 2.4, 9.5, 2.4, stone); hip(f, 2.8, 2.8, 9.5, 3, cu); } // the ferry house at the head of the slip
  for (const [e, n, w, d, h] of [[-168, -78, 14, 4.5, 8.5], [-128, -118, 10, 4.5, 8], [-206, -52, 5, 5, 6], [-100, -140, 5, 9, 8], [-262, -118, 9, 4.6, 5], [-240, -140, 9, 4.6, 5], [-218, -162, 9, 4.6, 5], [-196, -184, 9, 4.6, 5], [-174, -206, 9, 4.6, 5], [-152, -228, 9, 4.6, 5], [-310, -128, 5, 7, 6], [-170, -262, 6, 5, 5]]) house(e, n, w, d, h);
  { const q = g(-46, 104); B.lathe('trim', q[0], 14, q[1], [[2.6, 0], [2.6, 4.4], [0.1, 6.2]], 14, stone); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; B.tube('steel', [q[0] + cos(a) * 3, 0, q[1] + sin(a) * 3], [q[0] + cos(a) * 2, 14, q[1] + sin(a) * 2], 0.16, 0.16, 5, hex('#8d9294')); } }
  for (let i = 0, n = 0; i < 700 && n < 60; i++) { const e = -330 + R() * 470, a = -300 + R() * 460, q = g(e, a), wood = (e < -60 && a < -60 && e + a < -190 && e - a > -170 && e - a < 60) || (e > -10 && a < -50 && e - a < 190); if (wood && ring(q[0], q[1], 5, 8).every(v => inside(land, v.x, v.z)) && !(e - a > 70 && e < -60)) { tree(q[0], q[1], 0.55 + R() * 0.3); n++; } }
}
