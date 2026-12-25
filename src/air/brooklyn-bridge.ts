/* The Brooklyn Bridge: two granite towers with a pair of pointed arches each, four cables, hangers crossed by the fan of
   stays, an open steel deck with the wooden promenade above the traffic, and the stone arches it comes ashore on.
   Proportions are the published ones at about 3/4 size (tower 278 ft high, 140 × 59 ft at the water, openings 33.75 ft wide,
   deck 85 ft wide), looks from Wikimedia Commons and HAER photos. The spans are shortened, so there are fewer hangers and
   stays than in life. Local coordinates: s = metres from the Manhattan end, x = to the right of the way to Brooklyn (south). */
import { at, hex, rng, shade, type Batch, type Col, type Frame, type V3 } from '../street/kit';
import { BRIDGE, DUM, on } from './plan';

const LAND = 34, E0 = 193, T0 = 262, T1 = 545, E1 = 624, W = 10, TRUSS = 4.4, FOOT = 0.15, RISE = 25.85, EASE = 0.9, ARCH = 3.2;
/** Height of the roadway. */
const deck = (s: number) => (s < E0 ? FOOT + RISE * Math.max(0, (s - LAND) / (E0 - LAND)) ** EASE : FOOT + RISE + ARCH * Math.sin(((s - E0) / (E1 - E0)) * Math.PI));
/** The way down in Brooklyn (built in dumbo.ts): a bend to the right, then straight; its height by distance from the anchorage. */
export const DOWN = { from: E1, w: 2 * W, bend: 42.9, turn: Math.atan2(DUM.dz, DUM.dx) + Math.PI / 2 - Math.atan2(BRIDGE.dz, BRIDGE.dx), len: 238, levels: [[0, 26], [60, 25], [176, 11], [238, 0.2]] as [number, number][] };
/** How far the promenade lies above the road, `t` metres past the Brooklyn anchorage. */
export const promenade = (t: number) => Math.max(1, TRUSS - t * 0.06);
/** Between the lanes; the left one toward Manhattan is the bike lane. */
export const LANES = [-7.55, 5.3, 7.55];

const STONE = hex('#d3c8b4'), LOWER = hex('#c2b7a4'), STEEL = hex('#806453'), WIRE = hex('#a08d79'), WOOD = hex('#94826c'), LAMP: Col = [2, 2, 2];

type Along = (s: number, y: number, x: number) => V3;
const P: Along = (s, y, x) => { const v = on(BRIDGE, s, -x); return [v[0], y, v[1]]; };

/** A round bar as a strip that always faces the camera; from afar it fades instead of flickering (material `wire`). */
export function wire(B: Batch, a: V3, b: V3, r: number, col: Col) {
  const q = B.buf('wire'), k = q.p.length / 3, l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
  for (const [v, side] of [[a, -1], [a, 1], [b, 1], [b, -1]] as const) { q.p.push(...v); q.n.push((b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l); q.u.push(side, r); q.c.push(...col); }
  q.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
}
/** A beam along a line, from x0 to x1 across; its bottom and top follow the line. */
function beam(B: Batch, m: string, P: Along, s: number, n: number, x0: number, x1: number, lo: (s: number) => number, hi: (s: number) => number, col: Col) {
  B.quad(m, P(s, lo(s), x1), P(n, lo(n), x1), P(n, hi(n), x1), P(s, hi(s), x1), col); B.quad(m, P(n, lo(n), x0), P(s, lo(s), x0), P(s, hi(s), x0), P(n, hi(n), x0), col);
  B.quad(m, P(s, hi(s), x1), P(n, hi(n), x1), P(n, hi(n), x0), P(s, hi(s), x0), col); B.quad(m, P(s, lo(s), x0), P(n, lo(n), x0), P(n, lo(n), x1), P(s, lo(s), x1), shade(col, 0.6));
}

/** Tall round arches on slim piers under a deck, between x0 and x1 across: `n` of them from s0 to s1, up to `top`; 0 = solid wall. */
export function arcade(B: Batch, P: Along, s0: number, s1: number, x0: number, x1: number, n: number, top: (s: number) => number, col: Col = LOWER) {
  const END = 1.5, bay = (s1 - s0 - 2 * END) / n, wall = (p: number, q: number, yp: number, yq: number) => { B.quad('ashlar', P(p, yp, x1), P(q, yq, x1), P(q, top(q), x1), P(p, top(p), x1), col); B.quad('ashlar', P(q, yq, x0), P(p, yp, x0), P(p, top(p), x0), P(q, top(q), x0), col); }, inside = shade(col, 0.8);
  for (let i = 0; i < n; i++) {
    const p = s0 + END + bay * i, a = p + 0.75, b = p + bay - 0.75, r = (b - a) / 2, high = Math.min(top(a), top(b)), spring = Math.max(0.6, high * 0.82 - 0.9 - r), y = (s: number) => spring + Math.sqrt(Math.max(0, r * r - (s - a - r) ** 2));
    wall(p, a, 0, 0); wall(b, p + bay, 0, 0); B.quad('ashlar', P(a, 0, x1), P(a, 0, x0), P(a, spring, x0), P(a, spring, x1), inside); B.quad('ashlar', P(b, 0, x0), P(b, 0, x1), P(b, spring, x1), P(b, spring, x0), inside);
    for (let j = 0; j < 8; j++) { const u = a + r * (1 - Math.cos((j / 8) * Math.PI)), v = a + r * (1 - Math.cos(((j + 1) / 8) * Math.PI)); wall(u, v, y(u), y(v)); B.quad('ashlar', P(v, y(v), x1), P(v, y(v), x0), P(u, y(u), x0), P(u, y(u), x1), shade(col, 0.6)); }
    for (const [u, v] of [[p, a], [b, p + bay]] as const) beam(B, 'ashlar', P, u, v, x0 - 0.18, x1 + 0.18, () => spring - 0.45, () => spring, shade(col, 1.08));
  }
  for (const [a, b] of [[s0, s0 + END], [s1 - END, s1]]) { beam(B, 'ashlar', P, a, b, x0 - 0.4, x1 + 0.4, () => 0, top, col); for (const s of [a, b]) { const q: [V3, V3, V3, V3] = [P(s, 0, x0 - 0.4), P(s, 0, x1 + 0.4), P(s, top(s), x1 + 0.4), P(s, top(s), x0 - 0.4)]; B.quad('ashlar', ...(s === a ? q : [q[1], q[0], q[3], q[2]]) as typeof q, col); } } // a stouter pier at either end
  const m = Math.ceil((s1 - s0) / 8); for (let i = 0; i < m; i++) { const a = s0 + ((s1 - s0) * i) / m, b = s0 + ((s1 - s0) * (i + 1)) / m; if (!n) wall(a, b, 0, 0); beam(B, 'ashlar', P, a, b, x0 - 0.3, x1 + 0.3, s => top(s) - 0.7, top, shade(col, 1.08)); } // the cornice
}

function tower(B: Batch, s: number) {
  const c = P(s, 0, 0), f: Frame = { x: c[0], y: 0, z: c[2], rx: -BRIDGE.dz, rz: BRIDGE.dx };
  /** A block that tapers from [left, right, half depth] at y0 to another at y1. */
  const block = (y0: number, [a, b, z]: readonly number[], y1: number, [A, C, Z]: readonly number[], col: Col) => { const q = [at(f, a, y0, z), at(f, b, y0, z), at(f, b, y0, -z), at(f, a, y0, -z)], t = [at(f, A, y1, Z), at(f, C, y1, Z), at(f, C, y1, -Z), at(f, A, y1, -Z)]; q.forEach((v, i) => { const j = (i + 1) % 4; B.quad('ashlar', v, q[j], t[j], t[i], col); }); B.quad('ashlar', t[0], t[1], t[2], t[3], col); };
  const box = (x0: number, x1: number, y0: number, y1: number, z: number, col: Col) => block(y0, [x0, x1, z], y1, [x0, x1, z], col);
  // three shafts, stepping in on the way up; height, half depth, outer edge
  const steps = [[-7, 7.5, 17.1], [5, 7.4, 17], [6.6, 6.9, 16.5], [22.6, 6.7, 16.3], [23.4, 7.3, 16.9], [24.8, 7.3, 16.9], [25.6, 6.2, 16], [41, 6, 15.8], [42.6, 5.4, 15.3], [59.6, 5.3, 15.2], [60.6, 6.2, 16.1], [62.2, 6.2, 16.1], [62.3, 5.7, 15.6], [63.2, 5.7, 15.6]];
  for (let i = 0; i + 1 < steps.length; i++) { const [y, z, e] = steps[i], [Y, Z, E] = steps[i + 1], col = y < 22 ? LOWER : y < 24 || y > 59 ? shade(STONE, 1.06) : STONE, g = e - 10.7 - 5.3 + 2.7, G = E - 10.7 - 5.3 + 2.7, i0 = y < 25 ? 10.7 - (e - 16) : 10.7, i1 = y < 25 ? 10.7 - (E - 16) : 10.7;
    block(y, [-g, g, z], Y, [-G, G, Z], col); block(y, [i0, e, z], Y, [i1, E, Z], col); block(y, [-e, -i0, z], Y, [-E, -i1, Z], col); }
  // the wall between them: solid below the road, pierced by the arches above it
  const Z = 4.5, spring = 44.5, rise = 9, r = (rise * rise + 16) / 8, end = Math.asin(rise / r), n = 10;
  for (const e of [-1, 1]) { const c = e * 6.7, [x0, x1] = [c - 4.3, c + 4.3]; box(x0, x1, -7, 25.4, 5.3, shade(LOWER, 0.94)); box(x0, x1, spring + rise, 59.4, Z, STONE); box(x0, x1, 59.4, 60.4, 5.1, shade(STONE, 1.06)); box(x0, x1, 60.4, 61.6, 4.6, STONE); for (const y of [54.7, 57.2]) box(x0, x1, y, y + 0.45, Z + 0.25, shade(STONE, 1.06));
    for (const k of [-1, 1]) { const p = (j: number, R: number, z: number) => { const t = (j / n) * end; return at(f, c + k * Math.max(0, R * Math.cos(t) - r + 4), spring + R * Math.sin(t), z); }, up = (a: V3, b: V3, c: V3, d: V3, col: Col, flip: boolean) => (flip ? B.quad('ashlar', b, a, d, c, col) : B.quad('ashlar', a, b, c, d, col));
      for (let j = 0; j < n; j++) { const y = (i: number) => spring + r * Math.sin((i / n) * end), o = (i: number, z: number) => at(f, c + k * 4, y(i), z);
        for (const z of [-1, 1]) { up(p(j, r, z * Z), o(j, z * Z), o(j + 1, z * Z), p(j + 1, r, z * Z), STONE, k * z < 0); up(p(j, r, z * (Z + 0.2)), p(j, r + 0.9, z * (Z + 0.2)), p(j + 1, r + 0.9, z * (Z + 0.2)), p(j + 1, r, z * (Z + 0.2)), shade(STONE, 1.08), k * z < 0); } // spandrel, then the ring of stones round the arch
        up(p(j, r, Z + 0.2), p(j + 1, r, Z + 0.2), p(j + 1, r, -Z - 0.2), p(j, r, -Z - 0.2), shade(STONE, 0.85), k > 0); }
      const e0 = c + k * 4; box(Math.min(e0, e0 - k * 0.3), Math.max(e0, e0 - k * 0.3), spring - 0.7, spring, Z + 0.4, shade(STONE, 1.06)); } }
  // the flag
  const pole = at(f, 0, 63.2, 0), fly = (u: number, v: number, z: number) => at(f, 0, 70.6 - v * 2.7, z + 0.1 + u * 4.6).map((q, i) => q + (i === 1 ? -0.5 * u * u : 0)) as V3; wire(B, pole, [pole[0], 71, pole[2]], 0.11, hex('#dcdad2'));
  const cloth = (u: number, v: number, U: number, V: number, col: Col, off = 0) => { const q = [fly(u, V, 0), fly(U, V, 0), fly(U, v, 0), fly(u, v, 0)]; for (const k of [1, -1]) { const w = q.map(v => [v[0] + f.rx * off * k, v[1], v[2] + f.rz * off * k] as V3); if (k > 0) w.reverse(); B.quad('cloth', w[0], w[1], w[2], w[3], col); } };
  for (let i = 0; i < 7; i++) cloth(0, i / 7, 1, (i + 1) / 7, hex(i % 2 ? '#ece9e0' : '#b23a34')); cloth(0, 0, 0.4, 4 / 7, hex('#2d3e66'), 0.05);
}

/** Everything from Manhattan's streets to the anchorage in Brooklyn. */
export function brooklynBridge(B: Batch) {
  /* ---------- the deck ---------- */
  const mid = (T0 + T1) / 2, onSpan = (s: number) => s > E0 - 0.1 && s < E1 - 0.1, depth = (s: number) => (onSpan(s) ? 1.1 : Math.min(1.9, deck(s) * 0.35)), under = (s: number) => deck(s) - depth(s), PITCH = (E1 - E0) / 124;
  /** Height and half width of the promenade: it comes up from the street, and parts round the middle shaft of a tower. */
  const lift = (s: number) => Math.max(0.25, Math.min(TRUSS, (TRUSS * (s - 70)) / (E0 - 70))), wide = (s: number) => 2.1 + 4.6 * Math.max(0, Math.min(1, (17 - Math.min(Math.abs(s - T0), Math.abs(s - T1))) / 7));
  const spots: number[] = []; for (let s = LAND; s < E0 - 1; s += (E0 - LAND) / 36) spots.push(s); for (let i = 0; i <= 124; i++) spots.push(E0 + i * PITCH);
  for (let i = 0; i + 1 < spots.length; i++) { const s = spots[i], n = spots[i + 1], y = deck(s), Y = deck(n);
    B.quad('road', P(s, y, W), P(n, Y, W), P(n, Y, -W), P(s, y, -W), hex('#62615f')); B.quad('matte', P(s, under(s), -W), P(n, under(n), -W), P(n, under(n), W), P(s, under(s), W), shade(STEEL, 0.5));
    if (i % 2 === 0) for (const x of LANES) B.quad('paint2', P(s, y + 0.05, x + 0.09), P(n, Y + 0.05, x + 0.09), P(n, Y + 0.05, x - 0.09), P(s, y + 0.05, x - 0.09), hex('#e2dfd4'));
    beam(B, 'concrete', P, s, n, -5.45, -5.15, deck, s => deck(s) + 0.85, hex('#b3aea3')); // the wall beside the bike lane
    const a = wide(s), b = wide(n), p = y + lift(s), q = Y + lift(n), low = onSpan(s) ? 0.35 : 9; B.quad('trim', P(s, p, a), P(n, q, b), P(n, q, -b), P(s, p, -a), WOOD);
    for (const e of [-1, 1]) { const Q: [V3, V3, V3, V3] = [P(s, Math.max(y, p - low), e * a), P(n, Math.max(Y, q - low), e * b), P(n, q, e * b), P(s, p, e * a)]; B.quad('matte', ...(e > 0 ? Q : [Q[1], Q[0], Q[3], Q[2]]) as typeof Q, STEEL);
      for (const [h, r] of [[1.15, 0.07], [0.6, 0.04]]) wire(B, P(s, p + h, e * a), P(n, q + h, e * b), r, STEEL); for (const k of [0, 0.5]) wire(B, P(s + (n - s) * k, p + (q - p) * k, e * (a + (b - a) * k)), P(s + (n - s) * k, p + (q - p) * k + 1.15, e * (a + (b - a) * k)), 0.05, STEEL);
      if (onSpan(s)) B.quad('matte', P(s, p - 0.35, a), P(s, p - 0.35, -a), P(n, q - 0.35, -b), P(n, q - 0.35, b), shade(STEEL, 0.6)); }
    if (i % 8 === 4 && s > 80) { const e = i % 16 === 4 ? 1 : -1, v = P(s, p, e * a); wire(B, v, [v[0], v[1] + 3.4, v[2]], 0.07, STEEL); wire(B, [v[0], v[1] + 3.4, v[2]], [v[0], v[1] + 3.8, v[2]], 0.16, LAMP); }
    if (!onSpan(s)) continue;
    // four open trusses, two storeys of them, tied across above the traffic
    beam(B, 'matte', P, s, s + 0.4, -W + 0.2, W - 0.2, s => deck(s) - 1.9, under, shade(STEEL, 0.6)); // floor beams
    for (const e of [-1, 1]) { for (const [d, u, t] of [[-1.35, 0.1, 0.2], [-0.15, 0.1, 0], [-1.35, -1.15, 0]]) beam(B, 'matte', P, s, n, e > 0 ? W - 0.3 : -W - 0.15 + t, e > 0 ? W + 0.15 - t : 0.3 - W, s => deck(s) + d, s => deck(s) + u, t ? shade(STEEL, 0.75) : STEEL);
      for (const x of [3, W - 0.1]) { const v = (t: number, h: number) => P(t, deck(t) + h, e * x), m = (s + n) / 2; wire(B, v(s, TRUSS), v(n, TRUSS), 0.2, STEEL); wire(B, v(s, 2.4), v(n, 2.4), 0.14, STEEL); wire(B, v(s, 0), v(s, TRUSS), 0.12, STEEL); wire(B, v(s, 0), v(n, 2.4), 0.08, STEEL); wire(B, v(n, 0), v(s, 2.4), 0.08, STEEL); wire(B, v(s, 2.4), v(m, TRUSS), 0.06, STEEL); wire(B, v(m, TRUSS), v(n, 2.4), 0.06, STEEL); }
      wire(B, P(s, y + TRUSS, e * 3), P(s, y + TRUSS, e * (W - 0.1)), 0.15, STEEL); }
  }

  /* ---------- towers, cables, hangers, stays ---------- */
  tower(B, T0); tower(B, T1);
  const TOP = 60, lo = deck(mid) + TRUSS + 0.6, bend = (TOP - lo) / (mid - T0) ** 2;
  /** Height of a cable: the same curve in all three spans, down to the road at the anchorages. */
  const cable = (s: number) => { if (s >= T0 && s <= T1) return lo + bend * (s - mid) ** 2; const [e, t] = s < T0 ? [E0, T0] : [E1, T1], L = Math.abs(e - t), d = Math.abs(s - t); return TOP - ((TOP - deck(e) - 1) / L + bend * L) * d + bend * d * d; };
  for (const [top, low] of [[13.2, W - 0.1], [1.6, 2.7]]) for (const e of [-1, 1]) { // the cables lean: wider apart over the towers
    const X = (s: number) => e * (low + (top - low) * Math.max(0, (cable(s) - lo) / (TOP - lo))), c = (s: number) => P(s, cable(s), X(s));
    for (let i = 0; i < 124; i++) { const s = E0 + i * PITCH; wire(B, c(s), c(s + PITCH), 0.27, WIRE); if (low > 5 && i % 3 === 1) { const [x, y, z] = c(s); wire(B, [x, y + 0.3, z], [x, y + 0.7, z], 0.16, LAMP); }
      for (const t of [s, s + PITCH / 2]) if (cable(t) - deck(t) > TRUSS + 1 && Math.min(Math.abs(t - T0), Math.abs(t - T1)) > 6.5) wire(B, P(t, deck(t), e * low), c(t), 0.035, WIRE); }
    for (const t of [T0, T1]) for (const d of [-1, 1]) for (let i = 1; i <= 20; i++) { const s = t + d * (5 + i * 3.3); if (s > E0 + 9 && s < E1 - 9) wire(B, P(t + d * 5, TOP - 0.7, e * top), P(s, deck(s) + TRUSS, e * low), 0.04, WIRE); } }

  /* ---------- anchorages and the way up from Manhattan ---------- */
  const side = (s0: number, s1: number, e: number, m: string, col: Col, lo: (s: number) => number, up = 1.1) => { const k = Math.ceil((s1 - s0) / 5); for (let i = 0; i < k; i++) beam(B, m, P, s0 + ((s1 - s0) * i) / k, s0 + ((s1 - s0) * (i + 1)) / k, e > 0 ? W - 0.4 : -W - 0.3, e > 0 ? W + 0.3 : 0.4 - W, lo, s => deck(s) + up, col); };
  for (const [s, l, w] of [[E0, 8, 12], [E1, 9, 13]]) { const t = (d: number) => deck(s) - d, a = s - l, b = s + l, g = (s0: number, s1: number, x0: number, x1: number, y0: number, y1: number, col: Col) => beam(B, 'ashlar', P, s0, s1, x0, x1, () => y0, () => y1, col), end = (s0: number, x: number, y0: number, y1: number, k: number, col: Col) => { const q: [V3, V3, V3, V3] = [P(s0, y0, -x), P(s0, y0, x), P(s0, y1, x), P(s0, y1, -x)]; B.quad('ashlar', ...(k < 0 ? q : [q[1], q[0], q[3], q[2]]) as typeof q, col); };
    for (const [d, y0, y1, col] of [[0.9, -1, 2.2, LOWER], [0, 2.2, t(3.2), LOWER], [0.7, t(3.2), t(2.4), shade(STONE, 1.04)], [0.2, t(2.4), t(0.12), STONE]] as [number, number, number, Col][]) { g(a - d, b + d, -w - d, w + d, y0, y1, col); end(a - d, w + d, y0, y1, -1, col); end(b + d, w + d, y0, y1, 1, col); }
    for (const e of [-1, 1]) { g(a, b, e > 0 ? w - 0.7 : -w, e > 0 ? w : 0.7 - w, t(0.2), deck(s) + 1.2, STONE); for (const u of [a, b]) { const k = u === a ? -1 : 1, q: [V3, V3, V3, V3] = [P(u, t(0.2), e > 0 ? W : -w), P(u, t(0.2), e > 0 ? w : -W), P(u, deck(s) + 1.2, e > 0 ? w : -W), P(u, deck(s) + 1.2, e > 0 ? W : -w)]; for (const z of [0, 1]) B.quad('ashlar', ...((k < 0) === !z ? q : [q[1], q[0], q[3], q[2]]) as typeof q, STONE); } } }
  // Arches where the ground is free, steel girders where Chambers St slants through below and over the road along the river
  const N = -1, S = 1, crown = (s: number) => under(s) + 0.4;
  for (const [e, s0, s1, n] of [[N, 86, 146, 13], [S, 44, 92, 11]]) { arcade(B, P, s0, s1, e > 0 ? W - 2.8 : -W - 0.1, e > 0 ? W + 0.1 : 2.8 - W, n, crown); side(s0, s1, e, 'ashlar', STONE, s => crown(s) - 0.05); }
  for (const [e, s0, s1] of [[N, LAND, 86], [N, 146, E0 - 8], [S, LAND, 44], [S, 92, E0 - 8]]) side(s0, s1, e, 'matte', STEEL, s => (s < 45 ? 0 : under(s) - 0.2), 1.2);
  { const c = P(157.5, 0, 0), l = Math.hypot(1, 0.692), f: Frame = { x: c[0], y: 0, z: c[2], rx: (-BRIDGE.dz - 0.692 * BRIDGE.dx) / l, rz: (BRIDGE.dx - 0.692 * BRIDGE.dz) / l }, y = under(150); // the pier on the river road's green middle, square to that road
    for (const x of [-9.8, 0, 9.8]) B.box('ashlar', f, x - 1.5, 0, -1.1, x + 1.5, y - 1.4, 1.1, LOWER); B.box('ashlar', f, -12, y - 1.4, -1.4, 12, y, 1.4, STONE); }
}

/* ---------- traffic ---------- */
/** Cars all the way over: they drive straight on past the anchorage, and the shader (`RIDE`) lays that line over the deck and round the bend. */
export function crossing() {
  const R = rng(1883), from = LAND + 4, L = DOWN.from + DOWN.len - 6 - from, a = on(BRIDGE, from, 0), b = on(BRIDGE, from + L, 0), out: { l: { x: number; z: number; dx: number; dz: number; L: number }; t: number; v: number; o: number }[] = [];
  for (const [o, home] of [[4.2, 0], [6.45, 0], [8.7, 0], [6.45, 1], [8.7, 1]]) { const v = 8 + R() * 2, l = home ? { x: b[0], z: b[1], dx: -BRIDGE.dx, dz: -BRIDGE.dz, L } : { x: a[0], z: a[1], dx: BRIDGE.dx, dz: BRIDGE.dz, L }; for (let t = R() * 30; t < L - 20; t += 16 + R() * 44) out.push({ l, t, v, o }); }
  return out;
}
const n = (v: number) => v.toFixed(5), [l0, l1, l2, l3] = DOWN.levels, slope = (a: [number, number], b: [number, number]) => `mix(${n(a[1])},${n(b[1])},clamp((u-${n(a[0])})/${n(b[0] - a[0])},0.,1.))`;
/** The same line and heights as `deck` and `DOWN`, for a point beside the straight line; `ride.w` = how far the road has turned. */
export const RIDE = `vec4 ride(vec2 p){const vec2 g=vec2(${n(BRIDGE.x)},${n(BRIDGE.z)}),d=vec2(${n(BRIDGE.dx)},${n(BRIDGE.dz)}),r=vec2(-d.y,d.x);const float T=${n(DOWN.turn)},B=${n(DOWN.bend)};
  float s=dot(p-g,d),x=dot(p-g,r),u=s-${n(E1)},a=clamp(u/B,0.,1.)*T,h=s<${n(E0)}?${n(FOOT)}+${n(RISE)}*pow(max((s-${n(LAND)})/${n(E0 - LAND)},0.),${n(EASE)}):u<0.?${n(FOOT + RISE)}+${n(ARCH)}*sin((s-${n(E0)})/${n(E1 - E0)}*3.14159265):u<${n(l1[0])}?${slope(l0, l1)}:u<${n(l2[0])}?${slope(l1, l2)}:${slope(l2, l3)};
  vec2 q=u<0.?vec2(u,x):vec2(sin(a),1.-cos(a))*B/T+vec2(cos(a),sin(a))*max(u-B,0.)+vec2(-sin(a),cos(a))*x;q=g+d*(${n(E1)}+q.x)+r*q.y;return vec4(q.x,h,q.y,a);}`;
