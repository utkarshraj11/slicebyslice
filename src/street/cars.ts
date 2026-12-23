/* Cars without badges. The body is one skin around the car (q: 0 rear middle, 1 rear corner, 2 front corner, 3 front middle;
   t: 0 sill, 1 shoulder), so lamps, grille and shut lines are patches lying on it. Local x = forward, z = across, metres. */
import { Batch, at, hex, type Col, type Frame, type V3 } from './kit';
import type { Signs } from './signs';

export type CarKind = 'sedan' | 'hatchback' | 'suv' | 'taxi' | 'van';
type Pts = readonly (readonly [number, number])[];
type Skin = (u: number, v: number) => V3;

interface Spec {
  L: number; W: number; H: number; r: number; wb: number; fo: number; y0: number; // wb wheelbase, fo front overhang, y0 ground clearance
  belt: Pts; crown: Pts; nose: Pts; tail: Pts; // shoulder height and bonnet/boot crown by x (0 rear..1 front); how far the ends lean in by t
  glass: [number, number, number, number, number, number]; // rear foot, rear head (from the tail), front head, front foot (from the nose), half widths at foot and head
  panes: [number, number][]; back: [number, number]; // side windows and rear window as q; the first side pane is the front door's
  lamp: [number, number, number, number]; tail2: [number, number, number, number]; // q0, q1, t0, t1
  grille: [number, number, number]; spokes: number; clad?: boolean; roll?: number;
}
const SPEC: Record<Exclude<CarKind, 'taxi'>, Spec> = {
  sedan: { L: 4.86, W: 1.84, H: 1.445, r: 0.335, wb: 2.82, fo: 0.96, y0: 0.19, belt: [[0, 1.0], [0.06, 1.04], [0.2, 1.03], [0.45, 0.965], [0.7, 0.925], [0.8, 0.9], [0.92, 0.81], [1, 0.7]], crown: [[0, 0.03], [0.15, 0.045], [0.5, 0.03], [0.76, 0.075], [1, 0.05]],
    nose: [[0, 0.1], [0.2, 0.03], [0.36, 0], [0.55, 0.01], [0.8, 0.07], [1, 0.19]], tail: [[0, 0.12], [0.25, 0.02], [0.5, 0], [0.58, 0.02], [0.85, 0.05], [1, 0.04]],
    glass: [0.5, 1.42, 2.02, 1.12, 0.8, 0.58], panes: [[1.53, 1.985], [1.16, 1.49]], back: [0, 0.74], lamp: [2.08, 2.62, 0.7, 0.93], tail2: [0.42, 1.035, 0.7, 0.9], grille: [2.62, 0.62, 0.82], spokes: 10 },
  hatchback: { L: 4.32, W: 1.79, H: 1.47, r: 0.32, wb: 2.64, fo: 0.88, y0: 0.18, belt: [[0, 1.02], [0.1, 1.03], [0.45, 0.98], [0.7, 0.945], [0.8, 0.915], [0.92, 0.83], [1, 0.72]], crown: [[0, 0.01], [0.5, 0.02], [0.78, 0.07], [1, 0.05]],
    nose: [[0, 0.1], [0.2, 0.03], [0.36, 0], [0.55, 0.01], [0.8, 0.07], [1, 0.18]], tail: [[0, 0.12], [0.25, 0.02], [0.5, 0], [0.58, 0.03], [0.85, 0.06], [1, 0.09]],
    glass: [0.1, 0.52, 1.86, 1.02, 0.78, 0.59], panes: [[1.5, 1.985], [1.17, 1.46]], back: [0, 0.72], lamp: [2.06, 2.64, 0.68, 0.93], tail2: [0.6, 1.035, 0.66, 0.97], grille: [2.64, 0.64, 0.8], spokes: 5 },
  suv: { L: 4.62, W: 1.87, H: 1.71, r: 0.366, wb: 2.7, fo: 0.92, y0: 0.23, belt: [[0, 1.16], [0.1, 1.17], [0.45, 1.115], [0.7, 1.08], [0.8, 1.06], [0.93, 0.99], [1, 0.9]], crown: [[0, 0.01], [0.5, 0.02], [0.78, 0.07], [1, 0.05]],
    nose: [[0, 0.13], [0.2, 0.04], [0.36, 0], [0.55, 0.005], [0.8, 0.03], [0.93, 0.07], [1, 0.14]], tail: [[0, 0.15], [0.25, 0.02], [0.45, 0], [0.55, 0.03], [0.85, 0.05], [1, 0.08]],
    glass: [0.09, 0.33, 1.74, 0.98, 0.82, 0.66], panes: [[1.6, 1.985], [1.27, 1.565], [1.05, 1.235]], back: [0, 0.74], lamp: [2.06, 2.6, 0.74, 0.92], tail2: [0.6, 1.035, 0.68, 0.94], grille: [2.66, 0.65, 0.86], spokes: 5, clad: true },
  van: { L: 5.5, W: 2.02, H: 2.5, r: 0.348, wb: 3.45, fo: 0.95, y0: 0.24, belt: [[0, 1.22], [0.45, 1.22], [0.74, 1.2], [0.82, 1.2], [0.92, 1.1], [1, 0.95]], crown: [[0, 0], [0.7, 0], [0.86, 0.08], [1, 0.06]],
    nose: [[0, 0.1], [0.2, 0.03], [0.36, 0], [0.55, 0.01], [0.8, 0.05], [1, 0.16]], tail: [[0, 0.05], [0.2, 0], [0.5, 0], [0.6, 0.03], [1, 0.035]],
    glass: [0.045, 0.1, 1.5, 0.72, 0.965, 0.86], panes: [[1.72, 1.985]], back: [0.06, 0.62], lamp: [2.05, 2.55, 0.62, 0.92], tail2: [0.78, 1.006, 0.55, 0.96], grille: [2.58, 0.56, 0.8], spokes: 6, clad: true, roll: 0.975 },
};

/** Smooth curve through points, straight on beyond its ends. */
function curve(p: Pts) {
  const n = p.length, m = p.map((_, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); });
  return (x: number) => {
    if (x <= p[0][0]) return p[0][1] + m[0] * (x - p[0][0]); if (x >= p[n - 1][0]) return p[n - 1][1] + m[n - 1] * (x - p[n - 1][0]);
    let i = 1; while (x > p[i][0]) i++; const [x0, y0] = p[i - 1], [x1, y1] = p[i], h = x1 - x0, s = (x - x0) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * y0 + (s3 - 2 * s2 + s) * h * m[i - 1] + (3 * s2 - 2 * s3) * y1 + (s3 - s2) * h * m[i];
  };
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t, ease = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const range = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const cross = (a: V3, b: V3): V3 => { const c: V3 = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...c) || 1; return [c[0] / l, c[1] / l, c[2] / l]; };
const less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], push = (a: V3, n: V3, k: number): V3 => [a[0] + n[0] * k, a[1] + n[1] * k, a[2] + n[2] * k];
/** Outward normal of a skin whose u runs forward and v up. */
const normal = (P: Skin, e = 0.004): Skin => (u, v) => cross(less(P(u + e, v), P(u - e, v)), less(P(u, v + e), P(u, v - e)));
/** Half outline of a rounded box from x = a to b: ends da, db deep, half width w. */
const ring = (q: number, a: number, b: number, da: number, db: number, w: number, n: number): [number, number] => {
  if (q > 1 && q < 2) return [mix(a + da, b - db, q - 1), w];
  const g = (q <= 1 ? q : 3 - q) * Math.PI / 2, c = Math.cos(g), s = Math.sin(g), r = (Math.abs(c) ** n + Math.abs(s) ** n) ** (-1 / n);
  return [q <= 1 ? a + da * (1 - r * c) : b - db * (1 - r * c), w * r * s];
};
const SIDE = curve([[0, 0.93], [0.1, 0.968], [0.25, 0.986], [0.45, 0.997], [0.62, 0.996], [0.755, 1.002], [0.785, 0.996], [0.88, 0.976], [0.95, 0.947], [1, 0.9]]);
const BLACK = hex('#0b0c0d'), DARK = hex('#17181a'), CHROME = hex('#c9ccd0'), TYRE = hex('#151617');

export function car(B: Batch, S: Signs, f: Frame, kind: CarKind, color: string) {
  const s = SPEC[kind === 'taxi' ? 'suv' : kind], { L, W, H, r, y0 } = s, c = hex(color), e = L / 2, van = kind === 'van', seed = Math.abs(Math.round(f.x * 37 + f.z * 91));
  const front = e - s.fo, rear = front - s.wb, arch = r + (s.clad ? 0.06 : 0.045), dF = 0.5, dR = van ? 0.12 : kind === 'sedan' ? 0.32 : 0.24;
  const belt = curve(s.belt), crown = curve(s.crown), nose = curve(s.nose), tail = curve(s.tail), top = (x: number) => belt(x / L + 0.5);

  /* ---------- drawing: a mesh over u × v, mirrored to both sides, faces turned to agree with their normals ---------- */
  const skin = (m: string, U: readonly number[], V: readonly number[], P: Skin, N: Skin, col: Col, sides: readonly number[] = [1, -1], uv?: (u: number, v: number) => [number, number]) => {
    for (const k of sides) {
      const b = B.buf(m), o = b.p.length / 3, n = V.length, q: V3[] = [], d: V3[] = [];
      for (const u of U) for (const v of V) {
        const p = P(u, v), g = N(u, v); p[2] *= k; g[2] *= k; q.push(p); d.push(g);
        b.p.push(...at(f, ...p)); b.n.push(f.rx * g[0] - f.rz * g[2], g[1], f.rz * g[0] + f.rx * g[2]); b.c.push(...col); b.u.push(...(uv ? uv(u, v) : [u, v]));
      }
      const tri = (i: number, j: number, l: number) => { const a = less(q[j], q[i]), h = less(q[l], q[i]), x = a[1] * h[2] - a[2] * h[1], y = a[2] * h[0] - a[0] * h[2], z = a[0] * h[1] - a[1] * h[0]; if (Math.hypot(x, y, z) < 1e-8) return; const w = d[i], w2 = d[l]; if (x * (w[0] + w2[0]) + y * (w[1] + w2[1]) + z * (w[2] + w2[2]) > 0) b.i.push(o + i, o + j, o + l); else b.i.push(o + i, o + l, o + j); };
      for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j; tri(a, a + n, a + n + 1); tri(a, a + n + 1, a + 1); }
    }
  };
  /** The same skin lifted off by d. */
  const lift = (P: Skin, N: Skin, d: number): Skin => (u, v) => push(P(u, v), N(u, v), d);
  /** A thin line drawn along a path on a skin. */
  const seam = (P: Skin, N: Skin, path: Pts, w = 0.0035, m = 'rubber', col: Col = BLACK, d = 0.003, sides?: number[]) => {
    const pts: [number, number][] = []; path.forEach((a, i) => { const b = path[i + 1]; if (b) for (let j = 0; j < 5; j++) pts.push([mix(a[0], b[0], j / 5), mix(a[1], b[1], j / 5)]); else pts.push([a[0], a[1]]); });
    const pos = pts.map(p => P(...p)), nor = pts.map(p => N(...p)), across = pts.map((_, i) => cross(less(pos[Math.min(pts.length - 1, i + 1)], pos[Math.max(0, i - 1)]), nor[i]));
    skin(m, pts.map((_, i) => i), [-1, 1], (i, k) => push(push(pos[i], across[i], k * w), nor[i], d), i => [...nor[i]] as V3, col, sides);
  };
  /** Turned about the axle: [radius, out][] from the hub to the tread. */
  const turned = (m: string, x: number, z: number, prof: Pts, seg: number, col: Col) => {
    const n = prof.slice(1).map(([a, b], i) => { const p = prof[i], l = Math.hypot(a - p[0], b - p[1]) || 1; return [-(b - p[1]) / l, (a - p[0]) / l]; });
    for (let i = 0; i < n.length; i++) {
      const soft = (j: number) => { const o = n[j]; if (!o || o[0] * n[i][0] + o[1] * n[i][1] < 0.5) return n[i]; const a = o[0] + n[i][0], b = o[1] + n[i][1], l = Math.hypot(a, b); return [a / l, b / l]; }, E = [soft(i - 1), soft(i + 1)];
      skin(m, range(0, Math.PI * 2, seg), [0, 1], (g, v) => { const [R, o] = prof[i + v]; return [x + Math.cos(g) * R, r + Math.sin(g) * R, z + o]; }, (g, v) => [Math.cos(g) * E[v][0], Math.sin(g) * E[v][0], E[v][1]], col);
    }
  };
  const box = (m: string, x0: number, a: number, z0: number, x1: number, b: number, z1: number, col: Col) => B.box(m, f, x0, a, z0, x1, b, z1, col);
  const bar = (m: string, a: V3, b: V3, ra: number, rb: number, n: number, col: Col, both = true) => { B.tube(m, at(f, ...a), at(f, ...b), ra, rb, n, col); if (both) B.tube(m, at(f, a[0], a[1], -a[2]), at(f, b[0], b[1], -b[2]), ra, rb, n, col); };

  /* ---------- body ---------- */
  const plan = (q: number) => { const p = ring(q, -e, e, dR, dF, W / 2, q < 1.5 ? 3.6 : 2.9); p[1] *= 1 - 0.035 * ease((p[0] - front + 0.3) / 0.9) - (van ? 0.01 : 0.045) * ease((rear + 0.3 - p[0]) / 1.2); return p; };
  const qOf = (x: number) => { let a = 0, b = 3; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (plan(m)[0] < x) a = m; else b = m; } return (a + b) / 2; };
  const side = (t: number) => { const k = SIDE(t); return s.roll && t > 0.78 ? mix(0.996, s.roll, ease((t - 0.78) / 0.22)) : k; };
  const body: Skin = (q, t) => {
    const [x, z] = plan(q), y = y0 + (top(x) - y0) * t, wf = ease((x - (e - dF)) / dF), wr = ease((-e + dR - x) / dR);
    let w = z * side(t); for (const a of [front, rear]) { const d = Math.hypot(x - a, y - r) - arch; if (d < 0.17 && z > 0.5) w += (s.clad ? 0.02 : 0.016) * ease(1 - d / 0.17); }
    return [x - nose(t) * wf + tail(t) * wr, y, w];
  }, bodyN = normal(body);
  const tAt = (x: number, y: number) => (y - y0) / (top(x) - y0), on = (x: number, y: number) => body(qOf(x), tAt(x, y));
  const cols: number[] = [...range(0, 1, 9)], opening = (a: number) => { for (const k of [0.15, 0.09, 0.045, 0.0005]) cols.push(qOf(a - arch - k), qOf(a + arch + k)); for (const g of range(Math.PI, 0, 14)) cols.push(qOf(a + Math.cos(g) * arch * 0.9999)); };
  opening(rear); opening(front); cols.push(...range(rear + arch + 0.15, front - arch - 0.15, 4).slice(1, -1).map(qOf), ...range(2, 3, 13)); cols.sort((a, b) => a - b);
  const sill = (q: number) => { const x = plan(q)[0]; for (const a of [front, rear]) if (Math.abs(x - a) < arch) return tAt(x, r + Math.sqrt(arch * arch - (x - a) ** 2)); return 0; }, up = (P: Skin): Skin => (q, t) => P(q, Math.max(t, sill(q)));
  const T = [0, 0.05, 0.12, 0.22, 0.34, 0.45, 0.52, 0.58, 0.67, 0.752, 0.787, 0.84, 0.9, 0.95, 1], paint = 'paint', trim = 'rubber';
  skin(paint, cols, T, up(body), up(bodyN), c);

  // bonnet, boot lid and the ledge around the cabin
  const [g0, g1, g2, g3, zb, zt] = s.glass, foot = (q: number) => ring(q, -e + g0, e - g3, van ? 0.05 : 0.16, 0.3, zb, 3.2), head = (q: number) => ring(q, -e + g1, e - g2, van ? 0.05 : 0.1, 0.16, zt, 3.6);
  const lid: Skin = (q, v) => { const [x, y, z] = body(q, 1), w = ease((x - (e - dF)) / dF), bulge = van ? 0 : 0.012 * ease((0.72 - v) / 0.08) * ease((x - (e - g3)) / 0.2); return [x, y + crown(x / L + 0.5) * (1 - v * v) * (1 - w * w) + bulge * (1 - w), z * v]; };
  const lidN: Skin = (q, v) => { const n = normal(lid)(Math.min(2.95, Math.max(0.05, q)), v); return n[1] < 0 ? [-n[0], -n[1], -n[2]] : n; };
  const hole = (x: number) => { let a = 0, b = 3; if (x <= -e + g0 || x >= e - g3) return 0; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (foot(m)[0] < x) a = m; else b = m; } return foot((a + b) / 2)[1] - 0.02; };
  { const Q = [...cols.filter((q, i) => q < 1 || q > 2 || i % 3 === 0), ...[-0.001, 0.0005, 0.004, 0.012, 0.035, 0.08, 0.16].flatMap(d => [qOf(-e + g0 + d), qOf(e - g3 - d), qOf(e - g3 - d * 1.9)])].sort((a, b) => a - b), lo = (q: number) => { const p = body(q, 1); return p[2] > 0.01 ? Math.min(1, hole(p[0]) / p[2]) : 0; };
    const V = range(0, 1, 5); skin(paint, Q, V, (q, v) => lid(q, mix(lo(q), 1, v)), (q, v) => lidN(q, mix(lo(q), 1, v)), c); }

  /* ---------- cabin ---------- */
  const lidAt = (x: number, z: number) => { const p = on(x, top(x)); return top(x) + crown(x / L + 0.5) * (1 - Math.min(1, z / p[2]) ** 2); }, mid = (g1 - g2) / 2, half = (L - g1 - g2) / 2;
  const eave = (x: number) => H - (van ? 0.1 : 0.055) - (van ? 0.02 : 0.05) * Math.min(1, Math.abs((x - mid) / half)) ** 2.5;
  const cab: Skin = (q, h) => {
    const [ax, az] = foot(q), [bx, bz] = head(q), y = lidAt(ax, az) - 0.012, k = Math.max(0, h - 0.86) / 0.14, i = h * 0.96 + 0.04 * k * k + (van ? 0 : 0.035 * Math.sin(Math.min(1, h) * Math.PI) * -1);
    return [mix(ax, bx, h * 0.97 + 0.03 * k * k), mix(y, eave(bx) + 0.012, h - 0.012 * k * k), mix(az, bz, i)];
  }, cabN = normal(cab);
  const roof: Skin = (q, v) => { const [x, y, z] = cab(q, 1), w = Math.abs(x - mid) / half; return [x, y + (H - y) * (1 - v ** 4) * (1 - Math.min(1, w) ** 6), z * v]; };
  const roofN: Skin = (q, v) => { const n = normal(roof)(Math.min(2.93, Math.max(0.07, q)), v); return n[1] < 0 ? [-n[0], -n[1], -n[2]] : n; };
  const panes = [...s.panes, s.back, [2.17, 3] as [number, number]], inside = hex('#1b1c1f');
  { const rim = 0.018, QS = [...new Set([...panes.flatMap(([a, b]) => [a - rim, a, b, b + rim]), ...range(0, 1, 6), ...range(1, 2, 8), ...range(2, 3, 9)].filter(q => q >= 0 && q <= 3).map(q => +q.toFixed(4)))].sort((a, b) => a - b), HS = [0, 0.035, 0.065, 0.47, 0.875, 0.9, 0.95, 1];
    const lo = 0.065, hi = 0.875, lift2 = lift(cab, cabN, -0.03), back = (N: Skin): Skin => (u, v) => { const n = N(u, v); return [-n[0], -n[1], -n[2]]; };
    for (let i = 0; i < QS.length - 1; i++) for (let j = 0; j < HS.length - 1; j++) {
      const q = (QS[i] + QS[i + 1]) / 2, h = (HS[j] + HS[j + 1]) / 2, near = panes.some(([a, b]) => q > a - rim && q < b + rim), pane = panes.some(([a, b]) => q > a && q < b), post = q > s.panes[s.panes.length - 1][0] && q < s.panes[0][1] && !van;
      const m = pane && h > lo && h < hi ? 'carGlass' : (near || post) && h > 0.035 && h < 0.9 ? 'gloss' : paint, U = [QS[i], QS[i + 1]], V = [HS[j], HS[j + 1]];
      skin(m, U, V, cab, cabN, m === paint ? c : BLACK); if (m !== 'carGlass' && h > lo) skin('matte', U, V, lift2, back(cabN), inside);
    }
    skin(paint, QS, range(0, 1, 6), roof, roofN, c); skin('matte', QS, [0, 1], (q, v) => push(roof(q, v), [0, 1, 0], -0.04), () => [0, -1, 0], hex('#8b8780')); }
  // what you see through the glass
  { const seat = hex(['#26272a', '#3a332c', '#5e564b'][seed % 3]), xF = e - g3, yd = lidAt(xF - 0.3, 0.3), xb = (foot(s.panes[0][0])[0] + head(s.panes[0][0])[0]) / 2, lowest = 0.42;
    const x0 = van ? xb - 0.45 : -e + g0 + 0.12, x1 = xF - 0.12, z = zb - 0.03; box('matte', x0, lowest - 0.02, -z, x1, lowest, z, DARK);
    for (const k of [1, -1]) skin('matte', range(x0, x1, 6), [0, 1], (x, v) => [x, v ? lidAt(x, zb) : lowest, z], () => [0, 0, -1], inside, [k]);
    box('matte', xF - 0.72, 0.6, -z + 0.02, xF - 0.12, yd - 0.035, z - 0.02, DARK); if (kind === 'sedan') box('matte', x0, 0.6, -z + 0.06, x0 + 0.55, lidAt(-e + g0 + 0.3, 0.3) - 0.05, z - 0.06, inside);
    if (van) box('matte', x0 - 0.04, lowest, 0.05 - zt, x0, H - 0.16, zt - 0.05, hex('#3a3c3f'));
    const chair = (x: number, w: number, zc: number) => { const hh = H - (van ? 1.25 : 0.42); for (const k of [1, -1]) { skin('matte', range(0, 1, 5), range(-1, 1, 4), (u, v) => [x - u * 0.16 - 0.06 * v * v + 0.05, mix(0.6, hh, u), zc + v * w * (1 - 0.18 * u * u)], () => [1, 0.2, 0], seat, [k]); skin('matte', range(0, 1, 5), range(-1, 1, 4), (u, v) => [x - u * 0.16 - 0.06 + 0.06 * v * v - 0.03, mix(0.6, hh, u), zc + v * w * (1 - 0.18 * u * u)], () => [-1, 0, 0], seat, [k]); }
      for (const k of [1, -1]) box('matte', x - 0.24, hh, k * zc - 0.11, x - 0.16, hh + 0.16, k * zc + 0.11, seat); };
    chair(xb + 0.12, 0.25, 0.37); if (!van) chair(-e + (kind === 'sedan' ? 1.42 : 0.98), 0.32, 0.34);
    let p: V3 | null = null; for (const g of range(0, Math.PI * 2, 14)) { const q: V3 = [xF - 0.86 - Math.sin(g) * 0.075, yd - 0.02 + Math.sin(g) * 0.17, -0.37 + Math.cos(g) * 0.18]; if (p) bar('matte', p, q, 0.014, 0.014, 5, BLACK, false); p = q; } }

  /* ---------- wheel openings, wheels ---------- */
  box('rubber', -e + 0.2, y0 - 0.01, -W / 2 + 0.3, e - 0.25, y0 + 0.1, W / 2 - 0.3, BLACK);
  const silver = hex(['#b4b7bb', '#4a4c50', '#c4c6c9', '#8d9094'][seed % 4]), rimR = r * (van ? 0.64 : 0.7);
  for (const a of [front, rear]) {
    const G = range(0, Math.PI, 14), ends = [[-1, 0], ...G.map(g => [-Math.cos(g), Math.sin(g)]), [1, 0]], edge = ends.map(([x, y], i) => on(a + x * arch, i && i < ends.length - 1 ? r + y * arch : y0)), at2 = (i: number, d: number): V3 => [edge[i][0], edge[i][1], edge[i][2] - d], inN: Skin = i => [-ends[i][0], -ends[i][1], 0], I = ends.map((_, i) => i);
    skin(s.clad ? trim : paint, I, [0, 0.028], at2, inN, s.clad ? DARK : c); skin('rubber', I, [0.028, 0.34], at2, inN, hex('#050506'));
    skin('rubber', I, [0, 1], (i, v) => [a + (edge[i][0] - a) * v, edge[i][1] * v + r * (1 - v), W / 2 - 0.35], () => [0, 0, 1], hex('#050506'));
    if (s.clad) { const P: Skin = (g, k) => on(a + Math.cos(g) * (arch + k), Math.max(y0 + 0.004, r + Math.sin(g) * (arch + k))), N: Skin = (g, k) => bodyN(qOf(a + Math.cos(g) * (arch + k)), tAt(a, r + Math.sin(g) * (arch + k))); skin(trim, range(-0.3, Math.PI + 0.3, 20), [-0.006, 0.055, 0.062], (g, k) => push(P(g, k), N(g, k), k > 0.06 ? 0 : 0.009), N, DARK); }
    const z = on(a, r + arch + 0.03)[2] - (van ? 0.05 : 0.035), R = rimR;
    turned('rubber', a, z, [[R * 0.985, -0.012], [R * 1.02, 0.003], [mix(R, r, 0.45), 0.011], [mix(R, r, 0.82), 0.004], [r, -0.03], [r, -0.21]], 28, TYRE);
    turned('steel', a, z, [[R * 0.9, -0.09], [R * 0.95, -0.006], [R * 1.0, -0.004], [R * 1.01, -0.012]], 28, silver);
    turned('rubber', a, z, [[0, -0.1], [R * 0.92, -0.1]], 14, hex('#0a0a0b')); turned('steel', a, z, [[0.07, -0.075], [R * 0.68, -0.075]], 18, hex('#77797c'));
    turned('steel', a, z, [[0, -0.006], [0.026, -0.007], [0.03, -0.013], [0.058, -0.02], [0.075, -0.05]], 12, silver);
    const n = s.spokes, pair = n === 10, spin = a * 1.7 + seed;
    for (let i = 0; i < n; i++) { const g = ((pair ? Math.floor(i / 2) * 2 + 0.5 + (i % 2 ? 0.62 : 0) : i) / n) * Math.PI * 2 + spin, cs = Math.cos(g), sn = Math.sin(g), w0 = pair ? 0.015 : van ? 0.045 : 0.034, w1 = pair ? 0.012 : van ? 0.03 : 0.022;
      const P = (u: number, v: number, d: number): V3 => { const l = mix(0.045, R * 0.95, u), w = mix(w0, w1, u) * v; return [a + cs * l - sn * w, r + sn * l + cs * w, z - 0.02 + 0.012 * Math.sin(u * Math.PI * 0.9) + d]; };
      skin('steel', [0, 0.5, 1], [-1, -0.55, 0.55, 1], (u, v) => P(u, v, Math.abs(v) > 0.9 ? -0.007 : 0), (_, v) => { const k = Math.abs(v) > 0.9 ? 0.75 * Math.sign(v) : 0.1 * v; return [-sn * k, cs * k, Math.sqrt(1 - k * k)]; }, silver);
      for (const v of [-1, 1]) skin('steel', [0, 0.5, 1], [0, 1], (u, d) => P(u, v, -0.007 - d * 0.035), () => [-sn * v, cs * v, 0], silver); }
  }
  // sills
  { const q0 = qOf(rear + arch + 0.001), q1 = qOf(front - arch - 0.001), P = lift(body, bodyN, 0.006); skin(trim, range(q0, q1, 6), s.clad ? [0, 0.06, 0.15, 0.2] : [0, 0.055], P, bodyN, DARK); }

  /* ---------- shut lines, handles, mirrors ---------- */
  const X = (x: number, y: number): [number, number] => [qOf(x), tAt(x, y)], b = foot(s.panes[0][0] - 0.02)[0], fd = front - arch - (van ? 0.1 : 0.13), ts = s.clad ? 0.2 : 0.06;
  seam(body, bodyN, [[qOf(fd + 0.02), 0.995], [qOf(fd), 0.75], [qOf(fd), 0.35], [qOf(fd + 0.02), ts]]);
  seam(body, bodyN, [[qOf(b), 1], [qOf(b), 0.6], [qOf(b + 0.01), ts]]); seam(body, bodyN, [[qOf(b + 0.01), ts + 0.015], [qOf(fd + 0.02), ts + 0.015]]);
  if (van) { for (const x of [b - 1.32]) seam(body, bodyN, [[qOf(x), 1], [qOf(x), ts]], undefined, undefined, undefined, undefined, [1]); seam(body, bodyN, [[qOf(rear - 0.62), 0.86], [qOf(b - 0.03), 0.86]], 0.012, undefined, undefined, undefined, [1]); seam(cab, cabN, [[s.panes[0][0] - 0.05, 0], [s.panes[0][0] - 0.05, 0.93]]); seam(cab, cabN, [[1.32, 0], [1.32, 0.93], [1.67, 0.93]], undefined, undefined, undefined, undefined, [1]); }
  else { const w = arch + 0.075, o = (g: number) => X(rear + Math.cos(g) * w, r + Math.sin(g) * w), x = rear + 0.2; seam(body, bodyN, [[qOf(x), 1], X(x + 0.05, r + w + 0.13), o(0.95), o(0.6), o(0.25), [qOf(rear + w), ts]]); seam(body, bodyN, [[qOf(rear + w), ts + 0.015], [qOf(b + 0.01), ts + 0.015]]); }
  for (const x of van ? [b + 0.14] : [b + 0.13, rear + 0.33]) { const t = van ? 0.86 : 0.815, P = (d: number, u: number) => push(body(qOf(x + u), t), bodyN(qOf(x + u), t), d); skin(trim, range(qOf(x - 0.01), qOf(x + 0.17), 3), [t - 0.028, t + 0.026], lift(body, bodyN, 0.002), bodyN, hex('#101113')); bar(paint, P(0.026, -0.02), P(0.03, 0.19), 0.011, 0.011, 7, c); for (const u of [-0.02, 0.19]) bar(paint, P(-0.01, u), P(0.035, u), 0.013, 0.011, 6, c); }
  { const q = 1.97, m = cab(q, 0.12), x = m[0] - 0.02, y = m[1] + 0.055, z = m[2] + 0.17, sx = van ? 0.07 : 0.08, sy = van ? 0.19 : 0.068, sz = van ? 0.1 : 0.11; bar('gloss', [m[0] - 0.03, m[1] - 0.05, m[2] - 0.02], [x, y - sy * 0.55, z - sz * 0.45], 0.026, 0.02, 7, BLACK);
    const E: Skin = (u, v) => { const h = Math.cos(v), k = 0.5; return [x + Math.sign(Math.cos(u)) * Math.abs(Math.cos(u) * h) ** k * sx, y + Math.sign(Math.sin(v)) * Math.abs(Math.sin(v)) ** k * sy, z + Math.sign(Math.sin(u)) * Math.abs(Math.sin(u) * h) ** k * sz]; };
    skin(van ? trim : paint, range(-Math.PI / 2, Math.PI / 2, 10), range(-Math.PI / 2, Math.PI / 2, 8), E, (u, v) => { const p = less(E(u, v), [x, y, z]), F = (d: number, m: number) => (Math.sign(d) * Math.abs(d / m) ** 3) / m, n: V3 = [F(p[0], sx), F(p[1], sy), F(p[2], sz)], l = Math.hypot(...n) || 1; return [n[0] / l, n[1] / l, n[2] / l]; }, van ? DARK : c);
    skin('gloss', [-1, 1], [-1, 1], (u, v) => [x - 0.002, y + v * sy * 0.98, z + u * sz * 0.98], () => [-1, 0, 0], DARK); skin('carGlass', [-1, 1], [-1, 1], (u, v) => [x - 0.006, y + v * sy * 0.82, z + u * sz * 0.85], () => [-1, 0, 0], BLACK); }
  if (!van) { const x = rear - 0.12, y = r + arch + 0.2, w = 0.085; seam(body, bodyN, [X(x - w, y - w), X(x + w, y - w), X(x + w, y + w), X(x - w, y + w), X(x - w, y - w)], 0.002, undefined, undefined, undefined, [-1]); } // fuel flap

  /* ---------- nose ---------- */
  const patch = (m: string, q0: number, q1: number, lo: (u: number) => number, hi: (u: number) => number, d: number, col: Col, nv = 2) => { const U = [0, ...cols.map(q => (q - q0) / (q1 - q0)).filter(u => u > 0.01 && u < 0.99), 1], flat = nv === 1; if (flat) nv = 3; const P: Skin = (u, v) => { const q = mix(q0, q1, u), t = mix(lo(u), hi(u), v); return push(body(q, t), bodyN(q, t), d * (flat ? 1 : Math.min(1, 4 * v * (1 - v) + 0.15))); }; skin(m, U, range(0, 1, nv), P, (u, v) => bodyN(mix(q0, q1, u), mix(lo(u), hi(u), v)), col); };
  { const [q0, q1, t0, t1] = s.lamp, lo = (u: number) => mix(t0 + (t1 - t0) * 0.45, t0, ease(u * 2.2)) + (t1 - t0) * 0.16 * u, hi = (u: number) => mix(t1, t1 - (t1 - t0) * 0.22, u), cut = (g: (u: number) => number, k: number) => (u: number) => mix(g(u), (lo(u) + hi(u)) / 2, k);
    patch('gloss', q0 - 0.012, q1 + 0.01, u => lo(u) - 0.012, u => hi(u) + 0.012, 0.004, BLACK, 1); patch('gloss', q0 + 0.03, q1 - 0.02, cut(lo, 0.16), cut(hi, 0.16), 0.006, hex('#2b2e32'), 1);
    for (const [u, k] of [[0.42, 1], [0.66, 1], [0.86, 0.8]]) { const q = mix(q0, q1, u), t = (lo(u) + hi(u)) / 2, n = bodyN(q, t), p = push(body(q, t), n, 0.007), R = Math.min(0.05, ((hi(u) - lo(u)) * (top(p[0]) - y0)) * 0.36) * k, sd: V3 = cross([0, 1, 0], n), uy = cross(n, sd), D = (g: number, l: number, o: number): V3 => push(push(push(p, sd, Math.cos(g) * l), uy, Math.sin(g) * l), n, o);
      skin('steel', range(0, Math.PI * 2, 16), [0, 1], (g, v) => D(g, v ? R : R * 0.62, v ? 0.007 : 0.002), g => { const a = push(n, less(D(g, 1, 0), p), -0.6), l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; }, CHROME); skin('gloss', range(0, Math.PI * 2, 14), [0, 1], (g, v) => D(g, v * R * 0.62, v ? 0.003 : 0.012), g => { const a = push(n, less(D(g, 1, 0), p), 0.35), l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; }, hex('#5f6a73')); }
    patch('light', q0 + 0.05, q1 - 0.03, cut(lo, 0.1), u => mix(lo(u), hi(u), 0.17), 0.008, [0.62, 0.66, 0.7], 1); patch('glass', q0, q1, lo, hi, 0.016, [1, 1, 1], 4); }
  { const [q0, t0, t1] = s.grille, lo = () => t0, hi = (u: number) => mix(t1 - 0.03, t1, u); patch(trim, q0, 3, lo, hi, 0.005, hex('#060607'), 1);
    const n = 5; for (let i = 0; i < n; i++) patch('gloss', q0 + 0.015, 3, u => mix(lo(), hi(u), (i + 0.3) / n), u => mix(lo(), hi(u), (i + 0.72) / n), 0.018, hex('#2b2d31'), 2); patch('steel', q0 - 0.005, 3, u => hi(u) - 0.004, u => hi(u) + 0.014, 0.01, CHROME, 2); patch('steel', q0 - 0.005, 3, u => lo() - 0.012 + 0 * u, () => t0 + 0.002, 0.009, CHROME, 2);
    patch(trim, 2.5, 3, u => mix(0.16, 0.12, u), u => mix(0.3, 0.38, ease(u * 3)), 0.005, hex('#060607'), 1); for (const t of [0.19, 0.26, 0.32]) patch('gloss', 2.56, 3, () => t, () => t + 0.022, 0.01, hex('#1c1d20'), 2);
    patch(trim, 2.2, 2.42, u => 0.2 - 0.03 * u, u => mix(0.3, 0.4, u), 0.005, hex('#0a0a0b'), 1); patch('gloss', 2.27, 2.37, () => 0.24, () => 0.31, 0.012, hex('#aeb6bb'), 3); patch(trim, qOf(front + arch + 0.02), 3, () => 0, () => (s.clad ? 0.13 : 0.07), 0.006, DARK, 1);
    seam(body, bodyN, [[qOf(front + arch * 0.8), tAt(front + arch * 0.8, r + arch * 0.6) + 0.12], [2.06, s.lamp[2] + 0.08]]); if (!van) seam(lid, lidN, [[2.45, 1], [2.3, 0.9], [2.1, 0.87], [qOf(e - g3 - 0.02), 0.9]]); seam(body, bodyN, [[2.45, 0.955], [2.75, 0.955], [3, 0.955]]); }

  /* ---------- tail ---------- */
  { const [q0, q1, t0, t1] = s.tail2, tall = t1 - t0 > 0.24, lo = (u: number) => mix(t0, t0 + (t1 - t0) * 0.28, u), hi = (u: number) => t1 - 0.02 * u, sub = (a: number, b2: number) => [(u: number) => mix(lo(u), hi(u), a), (u: number) => mix(lo(u), hi(u), b2)] as const;
    patch('gloss', q0 - 0.012, q1 + 0.012, u => lo(u) - 0.01, u => hi(u) + 0.01, 0.004, BLACK, 1); patch('gloss', q0, q1, lo, hi, 0.014, hex('#6d0a0b'), 4);
    { const [a, b2] = sub(0.62, 0.86); patch('gloss', q0 + 0.03, q1 - 0.05, a, b2, 0.0165, hex('#a81512'), 1); } { const [a, b2] = sub(0.18, tall ? 0.34 : 0.42); patch('gloss', q0 + 0.03, mix(q0, q1, 0.55), a, b2, 0.0165, hex('#b9b2ae'), 1); }
    const bt = van ? 0.3 : 0.52; if (!van) seam(body, bodyN, [[0, bt], [0.6, bt], [1, bt], [qOf(rear - arch * 0.86), bt]]); patch(trim, 0, qOf(rear - arch - 0.02), () => 0, () => (van ? 0.3 : s.clad ? 0.24 : 0.13), van ? 0.03 : 0.006, DARK, van ? 3 : 1);
    if (kind === 'sedan') { seam(lid, lidN, [[0.6, 0.98], [0.9, 0.86], [qOf(-e + g0 + 0.05), 0.88]]); seam(body, bodyN, [[0.6, 1], [0.58, 0.72], [0.52, bt]]); } else if (van) { seam(body, bodyN, [[0, 1], [0, 0.3]], 0.006); seam(cab, cabN, [[0, 0], [0, 1]], 0.006); seam(cab, cabN, [[0.9, 0], [0.9, 0.95], [0, 0.95]]); } else seam(body, bodyN, [[0.74, 1], [0.68, 0.75], [0.62, bt]]);
    patch('gloss', 0.72, 0.9, () => (van ? 0.18 : 0.31), () => (van ? 0.22 : 0.345), 0.02, hex('#7d0d0c'), 1); }
  // plates, wipers, roof
  const plate = S.text('SLC ' + (1000 + Math.floor((Math.abs(f.x * 37 + f.z * 91) * 13) % 8999)), '#e8b93a', '#1d2a55', 2, '700', 0.5), pt = van ? 0.42 : kind === 'sedan' ? 0.74 : 0.62;
  for (const [q, t, k] of [[0, pt, -1], [3, 0.44, 1]] as const) { const p = body(q, t), x = p[0] + k * 0.016, o = at(f, x, p[1] - 0.075, 0), fr: Frame = { x: o[0], y: o[1], z: o[2], rx: k * f.rz, rz: -k * f.rx }; B.box('gloss', fr, -0.17, -0.015, -0.05, 0.17, 0.165, 0.001, DARK); S.face(B, fr, -0.152, 0, 0.152, 0.15, 0.003, plate); }
  for (const z of [0.5, -0.12]) { const w = (zz: number, h: number): V3 => { let a = 2, b2 = 3; for (let i = 0; i < 14; i++) { const m = (a + b2) / 2; if (cab(m, h)[2] > Math.abs(zz)) a = m; else b2 = m; } const p = push(cab(a, h), cabN(a, h), 0.014); return [p[0], p[1], zz]; }; bar(trim, w(z, 0.02), w(z - 0.28, 0.13), 0.007, 0.006, 5, BLACK, false); bar(trim, w(z - 0.02, 0.075), w(z - 0.56, 0.13), 0.006, 0.006, 5, BLACK, false); }
  if (kind === 'suv' || kind === 'taxi') { const P = (x: number): V3 => [x, eave(x) + 0.05, zt - 0.03]; const R = range(mid - half * 0.82, mid + half * 0.72, 6); R.forEach((x, i) => { if (i) bar('gloss', P(R[i - 1]), P(x), 0.014, 0.014, 6, DARK); }); for (const x of [R[0], R[3], R[6]]) bar('gloss', P(x), [x, eave(x) - 0.01, zt - 0.03], 0.016, 0.02, 6, DARK); }
  if (kind === 'taxi') {
    const lit = S.text('TAXI', '#f6dc7c', '#17130a', 3, '700', 0.8), o = mid + 0.1; box('gloss', o - 0.1, H - 0.01, -0.33, o + 0.1, H + 0.025, 0.33, BLACK); box('gloss', o - 0.075, H + 0.025, -0.3, o + 0.075, H + 0.185, 0.3, hex('#f0d574'));
    for (const k of [1, -1]) { const p = at(f, o + k * 0.075, H + 0.03, 0); S.face(B, { x: p[0], y: p[1], z: p[2], rx: k * f.rz, rz: -k * f.rx }, -0.29, 0, 0.29, 0.15, 0.003, lit, 'signLit'); }
    const word = S.text('TAXI', 'rgba(0,0,0,0)', '#15130f', 2.8, '800', 0.9), q0 = qOf(b + 0.22), q1 = qOf(b + 0.78);
    for (const k of [1, -1]) skin('decal', range(q0, q1, 6), range(0.44, 0.67, 3), lift(body, bodyN, 0.004), bodyN, [1, 1, 1], [k], (q, t) => { const u = (q - q0) / (q1 - q0); return [mix(word[0], word[2], k > 0 ? u : 1 - u), mix(word[1], word[3], (t - 0.44) / 0.23)]; });
  }
}
