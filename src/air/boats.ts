/* Boats: hulls, and the routes they sail. A route is a closed course round piers, islands and bridge towers; a boat's place on it
   follows from the time alone, so its wake is simply where it was in the last seconds. Every lap is a whole fraction of LAP, so
   the harbour repeats, and `node tools/boats.mjs` tries all of it: no hull may touch land, a pier or another boat. */
import * as THREE from 'three';
import { Batch, TILE, hex, type Col, type Frame, type Mats, type V3 } from '../street/kit';

export const LAP = 1800;
type Stop = readonly [x: number, z: number, /** seconds alongside */ stop?: number];
export interface Route { lap: number; pts: readonly Stop[]; /** a ferry with two bows: runs to the last point and returns stern first */ shuttle?: true }

const F: Frame = { x: 0, y: 0, z: 0, rx: 1, rz: 0 }, UP = 1.4, WHITE = hex('#e9e6dd');
/** A boat along x, bow at +L/2; with two bows if it never turns round. */
export function boat(B: Batch, L: number, W: number, hull: Col, decks: number, top: Col, band?: Col, twin = false) {
  const H = 1.6 + L / 40, n = 9, half = (x: number) => (W / 2) * (x < 0 && !twin ? 1 - 0.16 * x * x : Math.sqrt(Math.max(0, 1 - Math.abs(x) ** 2.6))), P = (i: number, s: number, y: number, k: number): V3 => { const x = -1 + (2 * i) / n; return [(x * L * k) / 2, y, s * half(x) * k]; };
  for (let i = 0; i < n; i++) { for (const s of [1, -1]) { const q = [P(i, s, -2.5, 0.9), P(i + 1, s, -2.5, 0.9), P(i + 1, s, H - 2.4, 1), P(i, s, H - 2.4, 1)] as const, w = [P(i, s, H - 2.75, 1.004), P(i + 1, s, H - 2.75, 1.004), P(i + 1, s, H - 2.3, 1.004), P(i, s, H - 2.3, 1.004)] as const; if (s > 0) { B.quad('gloss', ...q, hull); B.quad('matte', ...w, band ?? WHITE); } else { B.quad('gloss', q[1], q[0], q[3], q[2], hull); B.quad('matte', w[1], w[0], w[3], w[2], band ?? WHITE); } } B.quad('matte', P(i, 1, H - 2.4, 1), P(i + 1, 1, H - 2.4, 1), P(i + 1, -1, H - 2.4, 1), P(i, -1, H - 2.4, 1), hex('#8d9292')); }
  if (!twin) B.quad('gloss', P(0, -1, -2.5, 0.9), P(0, 1, -2.5, 0.9), P(0, 1, H - 2.4, 1), P(0, -1, H - 2.4, 1), hull);
  const a = twin ? -0.4 : -0.44, b = twin ? 0.4 : 0.27;
  for (let i = 0; i < decks; i++) { const k = 1 - i * 0.1, y = H - 2.4 + i * 2.7, w = W * 0.42 * k; B.box('gloss', F, L * a * k, y, -w, L * b * k, y + 2.5, w, top); B.box('gloss', F, L * a * k - 0.3, y + 2.4, -w - 0.3, L * b * k + 0.3, y + 2.6, w + 0.3, WHITE); for (const s of [-1, 1]) B.box('darkGlass', F, L * (a + 0.02) * k, y + 1, s < 0 ? -w - 0.04 : w - 0.02, L * (b - 0.02) * k, y + 1.9, s < 0 ? -w + 0.02 : w + 0.04, [1, 1, 1]); B.box('darkGlass', F, L * b * k - 0.02, y + 1, -w * 0.85, L * b * k + 0.05, y + 1.9, w * 0.85, [1, 1, 1]); if (band) B.box('gloss', F, L * a * k - 0.05, y, -w - 0.05, L * b * k + 0.06, y + 0.5, w + 0.05, band); }
  if (!decks) return; const y = H - 2.4 + decks * 2.7;
  for (const s of twin ? [-1, 1] : [1]) { const x = s * L * (twin ? 0.26 : 0.12); B.box('gloss', F, x - L * 0.05, y, -W * 0.18, x + L * 0.05, y + 2.4, W * 0.18, top); B.box('darkGlass', F, x - L * 0.052, y + 1.1, -W * 0.185, x + L * 0.052, y + 1.9, W * 0.185, [1, 1, 1]); } // the wheelhouse
  B.lathe('gloss', twin ? 0 : -L * 0.12, y, 0, [[W * 0.09, 0], [W * 0.08, 3.4], [W * 0.05, 3.4]], 10, band ?? hex('#30343a')); B.tube('steel', [L * (twin ? 0.2 : 0.06), y, 0], [L * (twin ? 0.2 : 0.06), y + 5, 0], 0.08, 0.04, 5, WHITE);
}
/** Small boats at their berths, drawn as part of the district: [x, z, turn]. */
export function moor(B: Batch, R: () => number, berths: [number, number, number][]) {
  for (const [x, z, r] of berths) { const s = new Batch(TILE), c = Math.cos(r), n = Math.sin(r); boat(s, 9 + R() * 7, 3.4, WHITE, 1, WHITE);
    for (const [m, b] of s.bufs) { const to = B.buf(m), k = to.p.length / 3; for (let i = 0; i < b.p.length; i += 3) { to.p.push(b.p[i] * c + b.p[i + 2] * n + x, b.p[i + 1], b.p[i + 2] * c - b.p[i] * n + z); to.n.push(b.n[i] * c + b.n[i + 2] * n, b.n[i + 1], b.n[i + 2] * c - b.n[i] * n); } to.c.push(...b.c); to.u.push(...b.u); for (const j of b.i) to.i.push(k + j); } }
}
function sloop(B: Batch, h: number) {
  boat(B, h * 0.8, 3.4, WHITE, 0, WHITE); B.box('gloss', F, -h * 0.14, -0.6, -0.9, h * 0.1, 0.3, 0.9, WHITE); B.tube('steel', [0.6, 0, 0], [0.6, h, 0], 0.09, 0.06, 5, WHITE); B.tube('steel', [0.6, UP, 0], [-h * 0.36, UP, 0.5], 0.07, 0.07, 5, WHITE);
  for (const T of [[[0.4, 1.6, 0], [-h * 0.36, 1.6, 0.6], [0.5, h * 0.97, 0]], [[0.8, 1.4, 0], [h * 0.36, 0.4, 0], [0.6, h * 0.8, 0.2]]] as V3[][]) { B.quad('cloth', T[0], T[1], T[2], T[2], WHITE); B.quad('cloth', T[2], T[1], T[0], T[0], WHITE); }
}
/** An open barge with its heaps of sand and stone. */
function barge(B: Batch, L: number, W: number) {
  boat(B, L, W, hex('#5b2a22'), 0, WHITE, hex('#3a2520')); const e = W * 0.42; for (const [x0, x1, z0, z1] of [[-0.44, 0.34, -e, -e + 0.5], [-0.44, 0.34, e - 0.5, e], [-0.44, -0.43, -e, e], [0.33, 0.34, -e, e]]) B.box('matte', F, L * x0, 0.6, z0, L * x1, 2.6, z1, hex('#6b3a2c'));
  for (let i = 0; i < 4; i++) B.lathe('matte', L * (-0.33 + i * 0.185), 0.7, 0, [[W * 0.36, 0], [W * 0.3, 1.2], [W * 0.12, 3], [0.1, 3.5]], 12, hex(i % 2 ? '#a89672' : '#8b8478'));
}

/* ---------- courses ---------- */
const BRAKE = 70; // metres before and after a landing over which a boat slows down
/** Where a boat is along its route at any time, and where that lies. */
export function course({ lap, pts, shuttle }: Route) {
  const FINE = 60, curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, p[1])), !shuttle, 'centripetal'); curve.arcLengthDivisions = pts.length * FINE;
  const far = curve.getLengths(), S = far.at(-1)!, n = Math.round(S / 3), way = Array.from({ length: n + 1 }, (_, i) => curve.getPointAt(i / n)), stops = pts.flatMap((p, i) => (p[2] ? [{ s: far[Math.round((i * (far.length - 1)) / (shuttle ? pts.length - 1 : pts.length))], wait: p[2] }] : []));
  const near = (s: number) => Math.min(1e9, ...stops.map(q => Math.abs(s - q.s)).map(d => (shuttle ? d : Math.min(d, S - d)))), table: { s: number; sail: number; wait: number }[] = []; let sail = 0, wait = 0, was = 0;
  for (const s of [...way.map((_, i) => (i / n) * S), ...stops.map(q => q.s)].sort((a, b) => a - b)) { sail += (s - was) / Math.min(1, Math.sqrt((near((s + was) / 2) + 0.4) / BRAKE)); was = s; table.push({ s, sail, wait }); const q = stops.find(q => q.s === s); if (q && table.at(-2)?.s !== s) table.push({ s, sail, wait: (wait += q.wait) }); }
  const k = ((shuttle ? lap / 2 : lap) - wait) / sail, when = table.map(q => q.sail * k + q.wait);
  return {
    S, speed: 1 / k, /** metres along it */
    at(t: number) { let u = ((t % lap) + lap) % lap; if (shuttle && u > lap / 2) u = lap - u; let a = 0, b = when.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (when[m] <= u) a = m; else b = m; } return table[a].s + (table[b].s - table[a].s) * Math.min(1, (u - when[a]) / (when[b] - when[a] || 1)); },
    place(s: number): [number, number] { const u = ((shuttle ? Math.max(0, Math.min(S, s)) : ((s % S) + S) % S) / S) * n, i = Math.min(n - 1, Math.floor(u)), a = way[i], b = way[i + 1]; return [a.x + (b.x - a.x) * (u - i), a.z + (b.z - a.z) * (u - i)]; },
  };
}
const ring = (lap: number, x: number, z: number, rx: number, rz: number): Route => ({ lap, pts: Array.from({ length: 8 }, (_, i) => [x + Math.cos(i * 0.785) * rx, z + Math.sin(i * 0.785) * rz] as const) });
/** Boats keep right, so each channel has a lane either way. Seconds after a point: a landing. */
export const ROUTES = {
  hudson: { lap: 1800, pts: [[-245, 1900], [-240, 1400], [-240, 1050], [-285, 850], [-372, 728], [-462, 648], [-545, 545], [-590, 430], [-606, 250], [-606, -100], [-610, -450], [-608, -850], [-590, -1250], [-590, -1900], [-615, -2230], [-660, -2300], [-705, -2230], [-720, -1900], [-720, -1250], [-705, -850], [-684, -500], [-668, -160], [-664, 50], [-678, 260], [-668, 480], [-585, 622], [-476, 702], [-385, 795], [-345, 900], [-338, 1050], [-335, 1400], [-330, 1900], [-315, 2250], [-287, 2300], [-260, 2250]] },
  east: { lap: 450, pts: [[394, 640], [405, 560], [440, 500], [488, 462, 14], [500, 400], [520, 290], [580, 130], [645, -20], [655, -300], [645, -800], [600, -920], [556, -800], [555, -300], [582, -80], [545, 90], [482, 250], [452, 340], [405, 420], [367, 470], [343, 510, 14], [328, 590], [318, 660], [328, 735], [358, 765], [386, 725]] },
  terminal: { lap: 300, pts: [[-700, -10, 16], [-699, -60], [-688, -92], [-660, -92], [-642, -50], [-628, 60], [-604, 200], [-585, 310], [-560, 350], [-534, 342], [-524, 305, 16], [-528, 268], [-548, 246], [-582, 240], [-632, 210], [-680, 130], [-702, 55]] },
  midtown: { lap: 300, pts: [[-738, -640, 18], [-736, -700], [-712, -800], [-650, -930], [-560, -1050], [-500, -1080], [-468, -1040], [-464, -985, 18], [-480, -930], [-530, -900], [-600, -860], [-660, -760], [-690, -640], [-706, -590], [-728, -590]] },
  liberty: { lap: 600, pts: [[-118, 783, 24], [-175, 762], [-250, 820], [-380, 930], [-460, 985], [-560, 991], [-680, 985], [-742, 1040], [-738, 1100], [-712, 1140, 24], [-690, 1200], [-610, 1275], [-490, 1290], [-410, 1230], [-370, 1110], [-315, 1000], [-200, 905], [-110, 870], [-64, 838], [-78, 808]] },
  governors: { lap: 225, pts: [[250, 990], [120, 1000], [10, 1075], [-15, 1200], [0, 1330], [70, 1420], [200, 1440], [320, 1380], [385, 1250], [392, 1120], [350, 1020]] },
  staten: { lap: 900, shuttle: true, pts: [[104, 802, 25], [70, 870], [-50, 980], [-105, 1150], [-112, 1700], [-130, 2500], [-150, 3200, 25]] },
  sail0: ring(150, -700, 665, 26, 44), sail1: ring(150, 445, 850, 30, 50), sail2: ring(300, 180, 1560, 110, 60), sail3: ring(300, -470, 1490, 60, 90), sail4: ring(225, -520, -1400, 28, 80), sail5: ring(225, 745, -260, 42, 70),
} satisfies Record<string, Route>;
/** late: seconds behind the start of the lap (set so that no two meet, see the top); behind: metres after another on the same route. */
export const FLEET: { route: keyof typeof ROUTES; late: number; behind?: number; L: number; W: number; make(B: Batch, L: number, W: number): void }[] = [
  { route: 'staten', late: 0, L: 84, W: 20, make: (B, L, W) => boat(B, L, W, hex('#d9742a'), 3, hex('#e08a3a'), undefined, true) },
  { route: 'hudson', late: 585, L: 60, W: 15, make: barge }, { route: 'hudson', late: 585, behind: 41.5, L: 20, W: 7.5, make: (B, L, W) => boat(B, L, W, hex('#1d2a33'), 2, hex('#c9402f')) },
  { route: 'hudson', late: 1215, L: 54, W: 14, make: (B, L, W) => boat(B, L, W, hex('#eef0ee'), 3, hex('#f4f4f0'), hex('#3a6a9a')) }, { route: 'hudson', late: 20, L: 26, W: 7, make: (B, L, W) => boat(B, L, W, hex('#f4f4f0'), 1, hex('#f4f4f0')) },
  { route: 'east', late: 365, L: 30, W: 9, make: (B, L, W) => boat(B, L, W, hex('#f2f2ee'), 2, hex('#f2f2ee'), hex('#2b5f9e')) }, { route: 'east', late: 105, L: 30, W: 9, make: (B, L, W) => boat(B, L, W, hex('#f2f2ee'), 2, hex('#f2f2ee'), hex('#2b5f9e')) },
  { route: 'terminal', late: 60, L: 28, W: 8, make: (B, L, W) => boat(B, L, W, hex('#20304a'), 1, hex('#eef0ee'), hex('#d9a53a')) }, { route: 'midtown', late: 65, L: 28, W: 8, make: (B, L, W) => boat(B, L, W, hex('#20304a'), 1, hex('#eef0ee'), hex('#d9a53a')) },
  { route: 'liberty', late: 0, L: 34, W: 9, make: (B, L, W) => boat(B, L, W, hex('#f2f2ee'), 2, hex('#f2f2ee'), hex('#4a7a5c')) }, { route: 'governors', late: 10, L: 26, W: 7, make: (B, L, W) => boat(B, L, W, hex('#e8c23a'), 1, hex('#e8c23a')) },
  ...([['sail0', 16], ['sail1', 14], ['sail2', 18], ['sail3', 17], ['sail4', 15], ['sail5', 14]] as const).map(([route, h]) => ({ route, late: 0, L: h * 0.8, W: 3.4, make: (B: Batch) => sloop(B, h) })),
];
/** Middle and heading (a unit vector, bow first) of a boat at a time. */
export function berth(c: ReturnType<typeof course>, v: (typeof FLEET)[number], t: number): [number, number, number, number] {
  const s = c.at(t - v.late) - (v.behind ?? 0), a = c.place(s - v.L * 0.3), b = c.place(s + v.L * 0.3), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
}

/** Launch them all; returns what puts every boat, and the wake behind it, where it belongs at a time. */
export function fleet(M: Mats['M'], root: THREE.Object3D) {
  const lanes = Object.fromEntries(Object.entries(ROUTES).map(([k, r]) => [k, course(r)])), N = 30, ships = FLEET.map(v => {
    const B = new Batch(TILE), g = new THREE.Group(); v.make(B, v.L, v.W); B.build(M, g); g.name = 'boat'; g.userData = { L: v.L, W: v.W, behind: v.behind }; root.add(g); if (v.L < 16) { g.rotation.order = 'YXZ'; g.rotation.x = 0.1; return { v, g, c: lanes[v.route] }; } // sails lean and leave no wake
    const wake = new THREE.BufferGeometry(), w = 14 + v.L * 0.7, set = (k: string, a: Float32Array, n: number) => wake.setAttribute(k, new THREE.BufferAttribute(a, n)); set('position', new Float32Array(N * 6 + 6), 3); set('normal', Float32Array.from({ length: N * 6 + 6 }, (_, i) => +(i % 3 === 1)), 3); set('color', new Float32Array(N * 6 + 6).fill(v.W / w), 3); set('uv', Float32Array.from({ length: N * 4 + 4 }, (_, i) => (i % 2 ? (i % 4 === 1 ? 1 : -1) : (Math.floor(i / 4) / N) ** 1.5)), 2);
    wake.setIndex(Array.from({ length: N }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2]).flat()); const m = new THREE.Mesh(wake, M.foam); m.name = 'foam'; m.frustumCulled = false; m.receiveShadow = true; root.add(m); return { v, g, c: lanes[v.route], wake, w };
  });
  return (t: number) => { for (const { v, g, c, wake, w } of ships) {
    const [x, z, dx, dz] = berth(c, v, t); g.position.set(x, 0, z); g.rotation.y = Math.atan2(-dz, dx); if (!wake) continue;
    const P = wake.attributes.position as THREE.BufferAttribute, C = wake.attributes.color as THREE.BufferAttribute, last = (50 + v.L * 2.6) / c.speed; // seconds until it has died down
    for (let i = 0; i <= N; i++) { const age = (i / N) ** 1.5 * last, q = c.at(t - v.late - age), go = c.at(t - v.late - age + 0.5) - c.at(t - v.late - age - 0.5), way = go > c.S / 2 ? go - c.S : go < -c.S / 2 ? go + c.S : go, s = q - (v.behind ?? 0) + Math.sign(way) * v.L * 0.45, a = c.place(s - 2), b = c.place(s + 2), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * w, nz = ((b[0] - a[0]) / l) * w, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      P.setXYZ(i * 2, mx + nx, -2.4, mz + nz); P.setXYZ(i * 2 + 1, mx - nx, -2.4, mz - nz); const k = Math.min(1, Math.abs(way) / c.speed) ** 1.5; C.setY(i * 2, k); C.setY(i * 2 + 1, k); }
    P.needsUpdate = C.needsUpdate = true; } };
}
