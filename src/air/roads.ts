/* What is painted on the streets, the way New York does it: crosswalks from corner to corner with a stop line before them,
   white lines between lanes that go the same way, a double yellow one between opposite ways, parking lanes, green bike lanes on
   the one-way avenues, red bus lanes. `roads()` only works out where everything goes; `node tools/roads.mjs` checks it. */
import { ISLAND, contains, grow, type Block, type Poly, type Street } from './plan';
import { hex, rng, type Batch, type Col, type V3 } from '../street/kit';
import { strip } from './city';

type XY = [number, number];
/** One way of travel on a street, metres right of its middle line; `back` runs from b to a (its o counts from that direction). */
interface Way { o: number; back?: true }
export interface Road { /** a one-way street runs from a to b */ s: Street; two: boolean; ways: Way[]; /** width of a lane */ lw: number; /** middles of the lanes where cars stand */ park: XY; bike: boolean; bus: boolean; /** width of the planted strip down its middle */ mid: number }
export interface Crossing { /** where it meets the kerb left and right, seen along the street */ l: number; r: number; /** the street lies on this side of it */ way: 1 | -1; /** how far it runs on past the left and right kerb, where another street joins at a slant */ xl: number; xr: number }
/** A stretch of street between two junctions, in metres along it, with what is painted at its ends. */
export interface Stretch { road: Road; t0: number; t1: number; ends: Crossing[]; /** whether there is a kerb beside this place, left (side < 0) or right */ kerb(t: number, side: number): boolean }
/** Pavement on a side of a street where no block stands: [metres along it, how deep it is], every 3 m. */
export interface Sidewalk { road: Road; side: number; d: XY[] }

const WALK = 3.2, SET = 0.5; // how long a crosswalk's bars are, how far they start from the corner
const FAR = 20; // how far past its own kerb a crosswalk may run on
const NORTH = [-205, 29, 232]; // Eighth, Sixth and Madison Ave run uptown, the avenues between them downtown
const ONE = /^(Avenue|Broadway|(Fifth|Sixth|Seventh|Eighth) Ave|Church St|Water St|Hudson St)$/, BUS = /^(14th St|St)$/;

export const place = (s: Street) => { const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), dx = (s.b[0] - s.a[0]) / L, dz = (s.b[1] - s.a[1]) / L; return { L, dx, dz, P: (t: number, o: number): XY => [s.a[0] + dx * t - dz * o, s.a[1] + dz * t + dx * o] }; };

/** Which way a street runs and how its width is shared out. */
export function road(s: Street): Road {
  const { dx, dz } = place(s), two = s.w >= 14 && !ONE.test(s.name), h = s.w / 2, side = h - 2.4; // 2.4: the parking lane
  const north = /^(Church|Hudson)/.test(s.name) || NORTH.some(x => Math.abs(x - s.a[0]) < 2), k = dx < -0.01 || (Math.abs(dx) <= 0.01 && dz < 0) ? -1 : 1, off = (s.a[1] * dx - s.a[0] * dz) * k;
  const turn = !two && (s.w >= 14 ? dz < 0 !== north : k > 0 === (Math.floor((off + 10) / 68) % 2 === 0)); if (turn) s = { ...s, a: s.b, b: s.a }; // side streets take turns
  if (two) { const mid = s.name === 'Park Ave' ? 3.6 : 0, n = Math.min(s.w > 25 ? 3 : 2, Math.max(1, Math.floor((side - mid / 2) / 3.1))), lw = Math.min(3.5, (side - mid / 2) / n), o = Array.from({ length: n }, (_, i) => mid / 2 + (i + 0.5) * lw); return { s, two, mid, lw, ways: o.flatMap(v => [{ o: v }, { o: v, back: true as const }]), park: [1.15 - h, h - 1.15], bike: false, bus: n > 1 && BUS.test(s.name) }; }
  if (s.w < 14) return { s, two, mid: 0, lw: s.w, ways: [{ o: 0 }], park: [1.15 - h, h - 1.15], bike: false, bus: false };
  const bike = s.w >= 22, from = bike ? 5.2 - h : -side, n = Math.floor((side - from) / 3.1), lw = Math.min(3.5, (side - from) / n), mid = (from + side) / 2;
  return { s, two, mid: 0, lw, ways: Array.from({ length: n }, (_, i) => ({ o: mid + (i - (n - 1) / 2) * lw })), park: [bike ? 3.95 - h : 1.15 - h, h - 1.15], bike, bus: bike && s.a[0] > 100 };
}

/** The part of a line that lies in a convex block. */
function within(p: Poly, [x, z]: XY, dx: number, dz: number): XY | null {
  let t0 = -1e9, t1 = 1e9;
  p.forEach((a, i) => { const b = p[(i + 1) % p.length], ex = b.x - a.x, ez = b.z - a.z, c = ex * (z - a.z) - ez * (x - a.x), k = ex * dz - ez * dx; if (Math.abs(k) < 1e-9) { if (c < 0) t1 = -1e9; } else if (k > 0) t0 = Math.max(t0, -c / k); else t1 = Math.min(t1, -c / k); });
  return t1 > t0 ? [t0, t1] : null;
}

/** The roadway round the island, as one street for each side of it. */
const RING: Street[] = grow(ISLAND, 16.5).map((p, i, e) => { const q = e[(i + 1) % e.length]; return { a: [p.x, p.z], b: [q.x, q.z], w: 33, name: 'ring' }; });

export function roads(streets: Street[], blocks: Block[]): { stretches: Stretch[]; sidewalks: Sidewalk[] } {
  const all = [...streets, ...RING], sidewalks: Sidewalk[] = [];
  const stretches = streets.flatMap(st => {
    if (st.name === 'Bridge approach') return []; // under the ramp
    const r = road(st), s = r.s, { L, dx, dz, P } = place(s), h = s.w / 2; if (L < 12) return [];
    if (streets.some(o => { const q = place(o), f = ([x, z]: XY) => [(x - o.a[0]) * q.dx + (z - o.a[1]) * q.dz, Math.abs((z - o.a[1]) * q.dx - (x - o.a[0]) * q.dz)]; return q.L > L + 1 && [s.a, s.b].every(e => { const [t, d] = f(e); return d < 1 && t > -1 && t < q.L + 1; }); })) return []; // a piece of a longer street, which is painted as a whole
    /* junctions: from, to, and how much later one kerb ends than the other because the streets meet at an angle */
    const J: [number, number, number, number][] = [];
    for (const o of all) { if (o === st) continue; const q = place(o), sin = dx * q.dz - dz * q.dx; if (Math.abs(sin) < 0.25) continue;
      const x = o.a[0] - s.a[0], z = o.a[1] - s.a[1], t = (x * q.dz - z * q.dx) / sin, u = (x * dz - z * dx) / sin, reach = h / Math.abs(sin) + 3, k = o.w / 2 / Math.abs(sin), lag = h * Math.abs((dx * q.dx + dz * q.dz) / sin);
      if (u > -reach && u < q.L + reach && t > -k - 3 && t < L + k + 3) J.push([t - k, t + k, lag, lag]); }
    J.sort((a, b) => a[0] - b[0]); const M: typeof J = [];
    for (const j of J) { const m = M.at(-1); if (m && j[0] - m[1] < 20) { if (j[1] > m[1]) { m[1] = j[1]; m[3] = j[3]; } } else M.push([...j]); } // two side streets that all but face each other are one junction
    const near = blocks.filter(b => b.p.some((p, i) => { const q = b.p[(i + 1) % b.p.length], u = (p.x - s.a[0]) * dz - (p.z - s.a[1]) * dx, v = (q.x - s.a[0]) * dz - (q.z - s.a[1]) * dx; return Math.min(u, v) < h + FAR + 1 && Math.max(u, v) > -h - FAR - 1; })), paved = ([x, z]: XY) => near.some(b => contains(b.p, x, z));
    const beside = all.filter(o => o !== st).map(o => ({ o, q: place(o) })), joined = ([x, z]: XY) => beside.some(({ o, q }) => { const u = x - o.a[0], v = z - o.a[1], t = u * q.dx + v * q.dz; return t > 0 && t < q.L && Math.abs(v * q.dx - u * q.dz) < o.w / 2; });
    const laid = [-1, 1].map(side => { const d: XY[] = [], runs: XY[][] = [];
      for (let t = 0; t <= L; t += 3) { const open = [1, 2.8].every(e => { const p = P(t, side * (h + e)); return !paved(p) && !joined(p); }); if (open) { let k = 3; for (let e = 3; e < 16; e += 0.5) { const p = P(t, side * (h + e)); if (joined(p)) break; if (paved(p)) { k = e; break; } } d.push([t, k]); } if (!open || t + 3 > L) { if (d.length > 7) { runs.push([...d]); sidewalks.push({ road: r, side, d: [...d] }); } d.length = 0; } }
      return runs; });
    const kerb = (t: number, side: number) => paved(P(t, Math.sign(side) * (h + 1))) || laid[side < 0 ? 0 : 1].some(d => t > d[0][0] - 1.5 && t < d.at(-1)![0] + 1.5);
    const out: Stretch[] = []; let t = 0, lag = -1;
    const put = (t1: number, lag1: number) => {
      if (t1 - t < 8) return; const ends: Crossing[] = [];
      for (const [way, e, g] of [[1, t, lag], [-1, t1, lag1]] as const) { if (g < 0) continue;
        const probe = way > 0 ? Math.min(e + g + 1.5, (t + t1) / 2) : Math.max(e - g - 1.5, (t + t1) / 2);
        /** Where the pavement of one side starts: a number; null when it runs on past the junction or there is none. */
        const corner = (o: number) => { const run = near.map(b => within(b.p, P(0, o), dx, dz)).find(q => q && q[0] <= probe && q[1] >= probe); if (!run) return null; const c = run[way > 0 ? 0 : 1]; return Math.abs(c - e) < g + 5 ? c : null; };
        const l = corner(-h - 0.4), rr = corner(h + 0.4); if (l === null && rr === null) continue;
        const c: Crossing = { l: l ?? rr!, r: rr ?? l!, way, xl: 0, xr: 0 }; if (Math.abs(c.l - c.r) > 0.9 * s.w) c.l = c.r = way > 0 ? Math.max(c.l, c.r) : Math.min(c.l, c.r); // nobody walks a long slant: straight over from the farther corner
        const [p, q] = walk(r, c), W = Math.hypot(q[0] - p[0], q[1] - p[1]), on = (k: number): XY => [p[0] + ((q[0] - p[0]) * k) / W, p[1] + ((q[1] - p[1]) * k) / W], d = way * (SET + WALK / 2);
        if (Array.from({ length: 39 }, (_, i) => on(((i + 1) * W) / 40)).some(paved)) continue; // some hand-drawn streets run into a block
        const more = (side: -1 | 1) => { if (kerb((side < 0 ? c.l : c.r) + d, side) || paved(on(side < 0 ? -1 : W + 1))) return 0; for (let e = 1; e < FAR; e += 0.5) if (paved(on(side < 0 ? -e : W + e))) return ((e - 0.4) * s.w) / W; return -1; }; // on to the next pavement
        c.xl = more(-1); c.xr = more(1); if (c.xl >= 0 && c.xr >= 0) ends.push(c); }
      out.push({ road: r, t0: t, t1, ends, kerb });
    };
    for (const [a, b, g0, g1] of M) { if (a > t) put(a, g0); if (b > t) { t = b; lag = g1; } } if (t < L) put(L, -1);
    return out;
  });
  /* where two streets join at a slant, both have a crosswalk over the same roadway: the shorter one stays */
  const W = stretches.flatMap(l => l.ends.map(c => { const [a, b] = walk(l.road, c); return { l, c, a, b, L: Math.hypot(b[0] - a[0], b[1] - a[1]) }; })).sort((p, q) => p.L - q.L), kept: typeof W = [];
  for (const w of W) { if (kept.some(k => Math.hypot(k.a[0] - w.a[0], k.a[1] - w.a[1]) < 90 && clash(k, w))) w.l.ends.splice(w.l.ends.indexOf(w.c), 1); else kept.push(w); }
  return { stretches, sidewalks };
}

type Line = { a: XY; b: XY };
/** Whether two crosswalks cross, or lie side by side closer than a crosswalk is long. */
export function clash(k: Line, w: Line): boolean {
  const s = (p: XY, q: XY, r: XY) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); if (s(k.a, k.b, w.a) * s(k.a, k.b, w.b) < 0 && s(w.a, w.b, k.a) * s(w.a, w.b, k.b) < 0) return true;
  const ux = k.b[0] - k.a[0], uz = k.b[1] - k.a[1], L = Math.hypot(ux, uz), vx = w.b[0] - w.a[0], vz = w.b[1] - w.a[1]; if (Math.abs(ux * vx + uz * vz) < 0.7 * L * Math.hypot(vx, vz)) return false;
  return [0.1, 0.3, 0.5, 0.7, 0.9].some(f => { const x = w.a[0] + vx * f - k.a[0], z = w.a[1] + vz * f - k.a[1], t = (x * ux + z * uz) / L; return t > 0 && t < L && Math.abs(x * uz - z * ux) / L < WALK + 1.4; });
}

/** Middle line of a crosswalk, from the left kerb to the right one. */
export const walk = (r: Road, c: Crossing): [XY, XY] => { const { P } = place(r.s), h = r.s.w / 2, d = c.way * (SET + WALK / 2), k = (c.r - c.l) / (2 * h); return [P(c.l + d - k * c.xl, -h - c.xl), P(c.r + d + k * c.xr, h + c.xr)]; };

const LINE = hex('#d9d6cc'), YELLOW = hex('#c9a043'), PAD = hex('#8a4636'), BIKE = hex('#5d8064'), RED = hex('#8f5145'), TAR = hex('#4a4b4d'), WORN = hex('#8d8c89'), LID = hex('#3a3b3c');
/** Paint one stretch; returns the two places between which cars may stand. */
export function paint(G: Batch, { road: r, t0, t1, ends, kerb }: Stretch): XY {
  const { P } = place(r.s), h = r.s.w / 2, y = 0.03;
  let z0 = t0 + 1, z1 = t1 - 1;
  for (const c of ends) {
    const at = (o: number, d: number) => { const u = (o + h) / (2 * h); return c.l + (c.r - c.l) * u + c.way * d; }; // d metres into the street from the line between the corners
    const o0 = -h - c.xl, w = 2 * h + c.xl + c.xr, n = Math.round((w - 1.4) / 1.15); for (let i = 0; i <= n; i++) { const o = o0 + 0.7 + (i * (w - 1.4)) / n; strip(G, 'paint2', P(at(o, SET), o), P(at(o, SET + WALK), o), 0.55, y, LINE); }
    for (const o of [o0 - 0.5, h + c.xr + 0.5]) strip(G, 'paint2', P(at(o, SET + 0.7), o), P(at(o, SET + WALK - 0.7), o), 0.7, 0.17, PAD); // the red studded pads where it meets the pavement
    const stop = SET + WALK + 1.2, a = r.two ? (c.way > 0 ? -h + 2.4 : 0.3) : -h + (r.bike ? 0.2 : 2.4), b = r.two ? (c.way > 0 ? -0.3 : h - 2.4) : h - 2.4;
    if (r.two || c.way < 0) strip(G, 'paint2', P(at(a, stop), a), P(at(b, stop), b), 0.45, y, LINE);
    const e = c.way > 0 ? Math.max(c.l, c.r) + stop : Math.min(c.l, c.r) - stop; if (c.way > 0) z0 = Math.max(z0, e); else z1 = Math.min(z1, e);
  }
  if (z1 - z0 < 5) return [z0, z1];
  const Q = rng(Math.round(r.s.a[0] * 7 + r.s.a[1] * 13 + t0 * 3)); for (let t = z0 + Q() * 6; t < z1 - 4; t += 6 + Q() * 15) { const o = (Q() - 0.5) * (2 * h - 5), e = Math.min(z1, t + 2.5 + Q() * 9); strip(G, 'paint2', P(t, o), P(e, o), 0.9 + Q() * 2, 0.012, Q() < 0.65 ? TAR : WORN); if (Q() < 0.5) { const [x, z] = P(t - 1.2, o * 0.8); G.lathe('paint2', x, 0.02, z, [[0.45, 0], [0.02, 0]], 10, LID); } } // where the street was dug up and filled in again, manholes
  const line = (o: number, w: number, c = LINE, high = y) => strip(G, 'paint2', P(z0, o), P(z1, o), w, high, c), dash = (o: number) => { for (let t = z0 + 2; t < z1 - 3; t += 9) strip(G, 'paint2', P(t, o), P(t + 3, o), 0.15, 0.045, LINE); };
  if (r.s.w >= 10) for (const p of r.park) if (kerb((z0 + z1) / 2, p)) line(p + (p < 0 ? 1.25 : -1.25), 0.1);
  if (r.bike) { line(1.05 - h, 1.7, BIKE); line(2.1 - h, 0.12); line(2.75 - h, 0.12); }
  const top = Math.max(...r.ways.map(w => w.o));
  if (r.bus) for (const s of r.two ? [-1, 1] : [1]) { line(s * top, r.lw - 0.5, RED); line(s * (top - r.lw / 2), 0.18, LINE, 0.045); }
  if (r.two) for (const o of [-1, 1]) line(o * (r.mid ? r.mid / 2 + 0.25 : 0.16), 0.12, YELLOW);
  for (const w of r.ways) { const o = w.o + r.lw / 2; if (w.o < top - 0.1 && !(r.bus && Math.abs(o - top + r.lw / 2) < 0.1)) dash(w.back ? -o : o); }
  return [z0, z1];
}

/** Lay a pavement where a street has no block beside it, as deep as the space to the next one. */
export function pave(G: Batch, { road: r, side, d }: Sidewalk, flag: Col, plain: Col) {
  const { P } = place(r.s), h = r.s.w / 2, v = (t: number, o: number): V3 => { const p = P(t, side * (h + o)); return [p[0], 0.1, p[1]]; }; // 0.1: under whatever is laid there by hand
  d.forEach((p, i) => { const n = d[i + 1]; if (!n) return; const [[t0, a], [t1, b]] = side < 0 ? [p, n] : [n, p], quad = (m: string, o0: number, o1: number, col: Col, a1 = o1, b1 = o1) => G.quad(m, v(t0, o0), v(t1, o0), v(t1, b1), v(t0, a1), col, [t0, o0, t1, o0, t1, b1, t0, a1]);
    quad('flag', 0, 3, flag); if (a > 3 && b > 3) quad('pave', 3, 3, plain, a, b); });
}

/** The road round the island: three lanes on the city's side of the planted strip, four on the river's; metres out from the last blocks. */
export const RIVERSIDE = { in: [2.7, 6.5, 10.3], out: [18.3, 21.9, 25.5, 29.1], strip: 14.5 };
/** Where people cross it to the river: beside a street's end, at least `apart` metres from the last one. */
export function toRiver(streets: Street[], blocks: Block[], apart = 105): { a: XY; b: XY; dx: number; dz: number }[] {
  return ISLAND.flatMap((p, i) => {
    const q = ISLAND[(i + 1) % ISLAND.length], L = Math.hypot(q.x - p.x, q.z - p.z), dx = (q.x - p.x) / L, dz = (q.z - p.z) / L, ends: XY[] = [];
    for (const s of streets) for (const e of [s.a, s.b]) { const t = (e[0] - p.x) * dx + (e[1] - p.z) * dz, d = Math.abs((e[0] - p.x) * dz - (e[1] - p.z) * dx), w = place(s); if (d < 2 && t > 8 && t < L - 22 && (p.x < 0 || e[1] > 470)) ends.push([t, s.w / 2 / Math.max(0.3, Math.abs(w.dx * dz - w.dz * dx))]); } // the highway on the east side has no crossings north of the Brooklyn Bridge
    let last = -1e9; return ends.sort((a, b) => a[0] - b[0]).flatMap(([t, k]) => { const u = t + k + SET + WALK / 2, x = p.x + dx * u - dz, z = p.z + dz * u + dx; if (t - last < apart || !blocks.some(b => contains(b.p, x, z))) return []; last = t; return [{ a: [p.x + dx * u, p.z + dz * u] as XY, b: [p.x + dx * u + dz * 33, p.z + dz * u - dx * 33] as XY, dx, dz }]; });
  });
}
/** A crosswalk over the riverside road, and the path on through the lawn. */
export function paintToRiver(G: Batch, c: ReturnType<typeof toRiver>[number], pave: ReturnType<typeof hex>) {
  const P = (d: number, t: number): XY => [c.a[0] + ((c.b[0] - c.a[0]) * d) / 33 + c.dx * t, c.a[1] + ((c.b[1] - c.a[1]) * d) / 33 + c.dz * t], m = RIVERSIDE.strip;
  strip(G, 'pave', P(m - 1.4, 0), P(m + 1.4, 0), 4, 0.14, pave); strip(G, 'pave', P(37.6, 0), P(50.4, 0), 4, 0.14, pave);
  for (let d = 0.8; d < 32.6; d += 1.15) if (Math.abs(d - m) > 1.5) strip(G, 'paint2', P(d, -WALK / 2), P(d, WALK / 2), 0.55, 0.03, LINE);
  strip(G, 'paint2', P(0.6, -WALK / 2 - 1.2), P(m - 2.2, -WALK / 2 - 1.2), 0.45, 0.03, LINE); strip(G, 'paint2', P(m + 2.2, WALK / 2 + 1.2), P(31.6, WALK / 2 + 1.2), 0.45, 0.03, LINE);
}
