/* Joe's block of Carmine St: x runs along the street toward Sixth Ave, z from the shopfronts toward Father Demo Square,
   metres. Kerb lines come from the city's street widths, buildings and trees from tools/fetch-street.mjs, facades and
   the square from photos on Wikimedia Commons (2008-2025). Shop names other than Joe's are invented. */
import * as THREE from 'three';
import data from './joes.json';
import { Batch, KERB, at, disc, frame, hex, rng, shade, sub, type Col, type Frame, type V3 } from './kit';
import { city, inside, lots, type Lot, type Pt, type Style } from './buildings';
import { car, type CarKind } from './cars';
import { joesShop } from './shop';
import type { Signs } from './signs';
import type { TreeAt } from './trees';

/** The two places you look from (y is eye height), what you face there, and the way between them through the open door. */
export const SPOTS = { street: { at: [-4, 1.68, 10.4], look: [-0.1, 2.7, 1] }, shop: { at: [-0.4, 1.83, -1.5], look: [-0.4, 1.75, -5] } } satisfies Record<string, { at: V3; look: V3 }>;
export const PATH: V3[] = [SPOTS.street.at as V3, [-1.05, 1.83, 3.4], [-1.05, 1.83, 0.4], SPOTS.shop.at as V3];
/** Joe's front in the plane z = 1: x0, y0, x1, y1. A tap on it goes in, or back out from inside. */
export const FRONT = [-2.65, 0.1, 2.95, 4.5] as const;

const beds: Pt[][] = [
  [[-29, 18.6], [-19.6, 18.6], [-19.6, 22.6], [-29, 22.6]], [[-16, 18.6], [-4.6, 18.6], [-6.6, 22.6], [-16, 22.6]],
  [[-33.2, 24.4], [-29, 24.4], [-29, 33.4], [-33.2, 33.4]], [[-33.2, 36.2], [-29, 36.2], [-29, 45.4], [-33.2, 45.4]],
  [[0.6, 25.6], [-2.2, 22.8], [-10.2, 30.2], [-7.4, 33.2]], [[-10.2, 35.8], [-13, 32.8], [-22, 41.2], [-19.4, 44.2]],
];
const inPoly = (p: Pt[], x: number, z: number) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [d, e] = p[j]; if (b > z !== e > z && x < ((d - a) * (z - b)) / (e - b) + a) c = !c; } return c; };

export function buildJoes(B: Batch, S: Signs, root: THREE.Object3D) {
  const R = rng(2026), all = lots(data.buildings as [number[], number, number][]);
  ground(B, S, R);
  /** Lettering in several faces, measured so it stays centred on cx (and spaced) whatever font has loaded. */
  const line = (g: CanvasRenderingContext2D, cx: number, y: number, max: number, gap: number, parts: [text: string, style: string, px: number, family: string][]) => {
    const font = (p: typeof parts[number], k = 1) => { g.font = `${p[1]} ${p[2] * k}px ${p[3]}`; return g.measureText(p[0]).width; }, k = Math.min(1, max / (parts.reduce((a, p) => a + font(p) + gap, -gap)));
    let x = cx - parts.reduce((a, p) => a + font(p, k) + gap * k, -gap * k) / 2; g.textBaseline = 'middle'; for (const p of parts) { const w = font(p, k); g.fillText(p[0], x, y); x += w + gap * k; }
  };
  const SERIF = 'Fraunces, Georgia, serif', SANS = "'DM Sans', Helvetica, sans-serif";
  const joesSign = (g: CanvasRenderingContext2D) => { g.fillStyle = '#f4f0e6'; g.fillRect(0, 0, 720, 150); g.fillStyle = '#b81a20'; line(g, 360, 81, 640, 34, [['Joe\u2019s', 'italic 600', 118, SERIF], ['PIZZA', '700', 122, SANS]]); };
  const joesValance = (g: CanvasRenderingContext2D) => { g.fillStyle = '#6f2521'; g.fillRect(0, 0, 900, 48); g.fillStyle = '#f3ead8'; line(g, 140, 26, 200, 0, [['7 Carmine St.', '700', 25, SANS]]); line(g, 540, 26, 420, 12, [['Famous', 'italic 600', 26, SERIF], ['JOE\u2019S PIZZA', '700', 34, SANS]]); };
  const NEAR: [number, number, Style | 'skip'][] = [
    [-4, -6, { mat: 'brick', wall: '#b98a5f', trim: '#a5825f', heads: '#5b3b2c', frame: '#26221f', storeys: 5, bays: 6, parapet: '#86563f', escape: [[0, 1], [3, 4]], escCol: '#46291f', ac: 0.25, shops: [
      { name: 'Carmine St. Tobacco', bg: '#2f4a5c', fg: '#f6f3ea', w: 2.1, blade: true }, { name: 'Demo Hardware', bg: '#2d3b34', fg: '#f0dfae', w: 2.9, goods: 'board' },
      { name: "JOE'S PIZZA", bg: '#f3eee4', fg: '#c0302a', frame: '#2a1d1a', awn: '#6f2521', w: 5.6, own: (f, w) => joesShop(B, S, f, w, root), panel: [joesSign, joesValance] }], door: 1 }], // Joe's is the last shop, with the flats' door beside it
    [-13.5, -6, { mat: 'brick', wall: '#b59058', trim: '#d2bd8d', heads: '#b99d68', frame: '#2b2623', storeys: 5, bays: 4, arch: 1, courses: true, cornice: '#8d7347', escape: [1, 2], escCol: '#5d4a33', ac: 0.2, shops: [{ name: 'Minetta Books', bg: '#23342f', fg: '#f3e7cf', font: '600 serif', lamps: true, goods: 'books', frame: '#23342f' }] }],
    [-21, -5, { mat: 'brick', wall: '#8d3b2c', trim: '#8a4236', heads: '#743126', frame: '#e6dfd0', storeys: 5, bays: 4, arch: 1, cornice: '#ddd3bd', escape: [1, 2], ac: 0.2, shops: [{ name: 'Bleecker Barber', bg: '#f1ece0', fg: '#22324f', blade: true }, { name: 'Trattoria Demo', bg: '#4d1f1c', fg: '#f0dcb0', font: '600 serif', awn: '#4d1f1c', goods: 'cafe', frame: '#3a1a17' }] }],
    [-29, -8, { mat: 'brick', wall: '#9c3f35', trim: '#e9e3d6', frame: '#ece7dc', storeys: 2, bays: 3, cornice: '#ded7c8', shops: [{ name: 'CORNELIA CAFF\u00c8', bg: '#eeeae0', fg: '#22302b', frame: '#e4dfd3', goods: 'cafe' }] }],
    [6, -5, { mat: 'brick', wall: '#a5805a', trim: '#d9d3c4', heads: '#a08058', frame: '#e8e3d6', storeys: 3, mansard: '#7f9c8b', shops: [{ name: 'Sixth & Carmine Grocery', bg: '#ddd8cb', fg: '#1f4a37', awn: '#1f4a37', frame: '#3a3d3c', goods: 'produce' }], door: -1, ac: 0.45 }],
    [14, -13, { mat: 'brick', wall: '#a5805a', trim: '#d9d3c4', heads: '#a08058', frame: '#e8e3d6', storeys: 3, mansard: '#7f9c8b', ac: 0.45, shops: [{ name: 'Sixth Ave Optical', bg: '#ddd8cb', fg: '#27323f', frame: '#3a3d3c' }, { name: 'Carmine Copy', bg: '#ddd8cb', fg: '#7a2b26', frame: '#3a3d3c' }] }],
    [18, -18, { mat: 'plaster', wall: '#cdc6b6', trim: '#dcd6c8', frame: '#1f2123', storeys: 2, courses: true, shops: [{ name: 'CHICKEN & BISCUITS', bg: '#1c1d1f', fg: '#e8893a', frame: '#1c1d1f', lamps: true }] }],
    [-55, -25, 'skip'],
    // across Bleecker: red brick with stone blocks and keystones, then tan tenements
    [-48, 25, { mat: 'brick', wall: '#904431', trim: '#cdbf9f', frame: '#e6e1d5', storeys: 6, stone: true, courses: true, cornice: '#cfc7b6', escape: [[1, 2], [5, 6]], ac: 0.3 }],
    [-66, 22, { mat: 'brick', wall: '#b9935a', trim: '#8d8466', heads: '#8a8263', frame: '#25211e', storeys: 6, arch: 2, courses: true, cornice: '#8d8466', escape: [[1, 2], [4, 5]], escCol: '#8a5b45', ac: 0.25 }],
    [-82, 31, { mat: 'brick', wall: '#7f332d', trim: '#6a3a30', frame: '#d9d3c6', storeys: 5, parapet: '#bdb7aa', escape: [1, 2] }], [-99, 30, { mat: 'brick', wall: '#bb9c68', trim: '#8c6a43', frame: '#26221f', storeys: 5, arch: 1, cornice: '#5f432c' }],
    [-82, -9, { mat: 'brick', wall: '#c0ae8d', trim: '#cbbd9f', frame: '#5d5a52', ground: 'home' }],
    [16, 70, { mat: 'brick', wall: '#7a4032', trim: '#a08f7b', frame: '#2a2725', storeys: 6, ground: 'home', escape: [2, 3] }], [46, 59, { mat: 'brick', wall: '#7a4032', trim: '#a08f7b', frame: '#2a2725', storeys: 6, ground: 'home', escape: [2, 3] }],
  ];
  const special = (l: Lot) => NEAR.find(([x, z]) => inside(l, x, z))?.[2];
  city(B, S, all, special, [[-8, 13], [-24, 34], [10, 14], [-30, 8]], (x, z) => Math.abs(z) < 24 || x > 10 || (x > -48 && x < -30));
  church(B);
  square(B, S);
  street(B, S);
  return trees();
}

/* ---------- ground ---------- */
function ground(B: Batch, S: Signs, R: () => number) {
  B.poly('asphalt', [[-430, -430], [430, -430], [430, 430], [-430, 430]], 0, hex('#5a5a5c'));
  const w = hex('#928d84'), g = hex('#8f8d8a');
  const slabs: [Pt[], string][] = [
    [[[-36, 6.7], [23, 6.7], [25.4, 5.2], [120, -83.1], [120, -160], [-36, -160]], 'walk'],
    [[[-35, 16.4], [-34.4, 15.8], [13.6, 15.8], [14, 16.4], [-34.4, 61.6], [-35, 61.4]], 'hexpave'],
    [[[-44.2, 17.6], [-44.8, 17], [-200, 14.7], [-200, 160], [-44.2, 160]], 'walk'], [[[-43.3, 4.8], [-43.9, 5.4], [-200, 3.2], [-200, -160], [-43.3, -160]], 'walk'],
    [[[39.2, 17.5], [140, -76.8], [200, 60], [104.8, 117]], 'walk'], [[[36.2, 20.4], [-34, 85.9], [-34, 200], [101, 120]], 'walk'],
  ];
  for (const [p, m] of slabs) {
    B.poly(m, p, KERB, m === 'walk' ? w : hex('#a3917a'));
    p.forEach((a, i) => { const b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (Math.max(Math.abs(a[0]), Math.abs(a[1]), Math.abs(b[0]), Math.abs(b[1])) > 125) return;
      let ar = 0; p.forEach((q, k) => { const r = p[(k + 1) % p.length]; ar += q[0] * r[1] - r[0] * q[1]; });
      const [s, e] = ar > 0 ? [b, a] : [a, b], f: Frame = { x: s[0], y: 0, z: s[1], rx: (e[0] - s[0]) / L, rz: (e[1] - s[1]) / L };
      for (let x = 0; x < L; x += 1.8) B.box('granite', f, x + 0.004, 0, -0.16, Math.min(L, x + 1.8) - 0.004, KERB + 0.006, 0.0, shade(g, 0.85 + R() * 0.3), false); });
  }
  const white = hex('#c9c8c2'), paint = (f: Frame, x0: number, z0: number, x1: number, z1: number) => B.quad('paintLine', at(f, x0, 0.012, z1), at(f, x1, 0.012, z1), at(f, x1, 0.012, z0), at(f, x0, 0.012, z0), white);
  const zebra = (f: Frame, L: number, D = 3) => { for (let x = 0.3; x < L - 0.3; x += 0.95) paint(f, x, 0, x + 0.45, D); };
  zebra(sub(frame(-31.6, 6.9), 0, 0, 0, -Math.PI / 2), 8.8); zebra(sub(frame(11.5, 6.9), 0, 0, 0, -Math.PI / 2), 8.8); zebra(frame(-43.2, 1.2), 7); zebra(frame(-44, 18.2), 8.8);
  { const a = Math.atan2(0.683, 0.731), f = frame(24.6, 8, a - Math.PI / 2); zebra(sub(f, 0, 0, 0), 17.6, 3.4); }
  avenue(B, paint);
  { const f = frame(-27, 11.2); for (const z of [2.3, -2.4]) for (let x = 0; x < 36; x += 6) paint(f, x, z, x + 1.6, z + 0.1); }
  // patches, tar lines, covers
  for (let i = 0; i < 16; i++) { const x = -30 + R() * 48, z = 7.6 + R() * 7, w2 = 0.7 + R() * 2.2, d = 0.5 + R() * 0.9, f = frame(x, z, (R() - 0.5) * 0.12); if (z + d < 15.6) B.quad('asphalt', at(f, 0, 0.006, d), at(f, w2, 0.006, d), at(f, w2, 0.006, 0), at(f, 0, 0.006, 0), hex(R() < 0.5 ? '#3f3f41' : '#515153')); }
  for (const [x, z, a, w2] of [[-34.6, 6.7, 0, 3], [8.5, 6.7, 0, 3], [-31.6, 15.8, Math.PI, 3], [11.5, 15.8, Math.PI, 3], [-36, 1.2, -Math.PI / 2, 3], [-35, 18.2, -Math.PI / 2, 3], [-43.4, 4.2, Math.PI / 2, 3], [-44.2, 21.2, Math.PI / 2, 3]] as const) { // ramps with a bumpy red strip at the crossings
    const f = sub(frame(x, z), 0, 0, 0, a), c = hex('#a49f95'), k = 0; B.quad('concrete', at(f, k - 0.3, 0.004, 0.75), at(f, k + w2 + 0.3, 0.004, 0.75), at(f, k + w2, KERB + 0.01, -0.02), at(f, k, KERB + 0.01, -0.02), c); B.quad('concrete', at(f, k, KERB + 0.01, -0.02), at(f, k + w2, KERB + 0.01, -0.02), at(f, k + w2, KERB + 0.011, -1.3), at(f, k, KERB + 0.011, -1.3), c);
    B.quad('matte', at(f, k + 0.3, KERB + 0.016, -0.12), at(f, k + w2 - 0.3, KERB + 0.016, -0.12), at(f, k + w2 - 0.3, KERB + 0.016, -0.72), at(f, k + 0.3, KERB + 0.016, -0.72), hex('#6f362c')); for (let i = 0; i < 26; i++) for (let j = 0; j < 6; j++) { const u = k + 0.36 + i * ((w2 - 0.72) / 25), v = -0.17 - j * 0.1; B.quad('matte', at(f, u, KERB + 0.022, v), at(f, u + 0.035, KERB + 0.022, v), at(f, u + 0.035, KERB + 0.022, v - 0.035), at(f, u, KERB + 0.022, v - 0.035), hex('#87473a')); } }
  const cover = S.draw(200, 200, c => { c.fillStyle = '#2f2d2b'; c.fillRect(0, 0, 200, 200); c.strokeStyle = '#6a6560'; c.lineWidth = 6; for (const r of [92, 66, 40, 14]) { c.beginPath(); c.arc(100, 100, r, 0, 7); c.stroke(); } for (let i = 0; i < 24; i++) { c.save(); c.translate(100, 100); c.rotate((i / 24) * 6.283); c.fillStyle = '#5b5651'; c.fillRect(-3, 44, 6, 46); c.restore(); } });
  for (const [x, z] of [[-9, 10.4], [6, 12], [-22, 11.4], [-14.4, 13]] as const) disc(B, 'sign', x, 0.014, z, 0.4, cover);
  for (let i = 0; i < 2600; i++) { // fallen leaves gather along kerbs and around the square
    const a = R(), x = -34 + R() * 56, z = a < 0.35 ? 6.85 + R() * R() * 1.3 : a < 0.65 ? 15.65 - R() * R() * 1.2 : a < 0.8 ? 6.6 - R() * R() * 5 : 16 + R() * 24, up = z < 6.7 || z > 15.8; if (z > 15.8 && x > 13.6 - (z - 15.8) * 1.06) continue;
    const s = 0.018 + R() * 0.026, f = frame(x, z, R() * 6.28, (up ? KERB : 0) + 0.02), q = R() * 0.02; B.quad('leafLitter', at(f, -s, q, 0), at(f, 0, 0, s * 0.62), at(f, s, R() * 0.03, 0), at(f, 0, 0.004, -s * 0.62), hex(['#c9952e', '#a9742a', '#7d7a2d', '#d3ab3f', '#7a4d24'][Math.floor(R() * 5)]));
  }
}

/* ---------- Our Lady of Pompeii on the Bleecker corner (1928): limestone front with paired columns between three tall
   round-headed windows, a pediment, beige brick down Bleecker St, and the bell tower on the corner ---------- */
function church(B: Batch) {
  const st = hex('#d6c8a8'), dk = hex('#b7a988'), pane = hex('#23282c'), f = frame(-77.2, 1.2), L = 30.4, H = 17.5, G = 6.6, back = -48;
  /** A round-headed window (or opening) standing proud of the wall by z. */
  const arch = (q: Frame, x: number, y: number, w: number, h: number, z: number, o: { m?: string; ring?: number; bars?: number; rail?: boolean } = {}) => {
    const m = o.m ?? 'darkGlass', r = w / 2, cx = x + r, cy = y + h - r, n = 14, k = o.ring ?? 0.38, col: Col = m === 'matte' ? pane : [1, 1, 1], P = (i: number, e: number): [number, number] => [cx + Math.cos((i / n) * Math.PI) * e, cy + Math.sin((i / n) * Math.PI) * e];
    B.face(m, q, x, y, x + w, cy, z + 0.02, col, );
    for (let i = 0; i < n; i++) { const a = P(i, r), b = P(i + 1, r), c = P(i, r + k), d = P(i + 1, r + k); B.quad(m, at(q, cx, cy, z + 0.02), at(q, a[0], a[1], z + 0.02), at(q, b[0], b[1], z + 0.02), at(q, b[0], b[1], z + 0.02), col);
      B.quad('trim', at(q, a[0], a[1], z + 0.3), at(q, c[0], c[1], z + 0.3), at(q, d[0], d[1], z + 0.3), at(q, b[0], b[1], z + 0.3), st); B.quad('trim', at(q, b[0], b[1], z + 0.3), at(q, b[0], b[1], z), at(q, a[0], a[1], z), at(q, a[0], a[1], z + 0.3), dk); B.quad('trim', at(q, c[0], c[1], z + 0.3), at(q, c[0], c[1], z), at(q, d[0], d[1], z), at(q, d[0], d[1], z + 0.3), st); }
    for (const e of [x - k, x + w]) B.box('trim', q, e, y, z, e + k, cy, z + 0.3, st, false);
    B.box('trim', q, x - k - 0.1, y - 0.25, z, x + w + k + 0.1, y, z + 0.4, st, false);
    for (let i = 1; i <= (o.bars ?? 0); i++) { const e = x + (w * i) / ((o.bars ?? 0) + 1); B.box('trim', q, e - 0.09, y, z, e + 0.09, cy + r * 0.72, z + 0.16, st, false); } if (o.bars) B.box('trim', q, x, cy - 0.12, z, x + w, cy + 0.1, z + 0.16, st, false);
    if (o.rail) balusters(q, x - 0.1, x + w + 0.1, y, z + 0.32);
  };
  const balusters = (q: Frame, x0: number, x1: number, y: number, z: number) => { B.box('trim', q, x0, y + 0.95, z - 0.14, x1, y + 1.12, z + 0.14, st); B.box('trim', q, x0, y, z - 0.14, x1, y + 0.14, z + 0.14, st); for (let x = x0 + 0.2; x < x1; x += 0.34) { const p = at(q, x, y + 0.14, z); B.lathe('trim', p[0], p[1], p[2], [[0.05, 0], [0.095, 0.22], [0.045, 0.55], [0.07, 0.81]], 6, st); } };
  const dentils = (q: Frame, x0: number, x1: number, y: number, z: number) => { B.box('trim', q, x0, y, z - 0.6, x1, y + 0.75, z, st, false); B.box('trim', q, x0 - 0.15, y + 1.15, z - 0.6, x1 + 0.15, y + 1.4, z + 0.6, st); B.box('trim', q, x0 - 0.25, y + 1.4, z - 0.6, x1 + 0.25, y + 1.62, z + 0.75, st); for (let x = x0 + 0.1; x < x1; x += 0.62) B.box('trim', q, x, y + 0.8, z - 0.1, x + 0.3, y + 1.15, z + 0.4, dk, false); };
  const column = (q: Frame, x: number, y: number, z: number, h: number, r: number) => { const p = at(q, x, y, z); B.lathe('trim', p[0], p[1], p[2], [[r * 1.4, 0], [r * 1.4, r * 0.4], [r * 1.12, r * 0.75], [r, r], [r * 1.02, h * 0.35], [r * 0.86, h - r * 2.6], [r * 1.0, h - r * 2.5], [r * 0.95, h - r * 1.7], [r * 1.2, h - r * 1.5], [r * 1.05, h - r * 1.0], [r * 1.5, h - r * 0.35]], 16, st); B.box('trim', sub(q, x, y, z), -r * 1.5, h - r * 0.35, -r * 1.5, r * 1.5, h, r * 1.5, st); };

  B.box('trim', f, 0, 0, -12, L, H + 1, 0, st); B.box('brick', f, 0.05, 0, back, L - 0.05, H, -12, hex('#cbb083')); B.poly('roof', [[-77, -46], [-46.8, -46], [-46.8, 1], [-77, 1]], H + 0.3, hex('#6f6c68'));
  // ground storey: coursed blocks, three pairs of doors up a flight of steps
  for (let y = 1.5; y < G - 0.4; y += 0.62) B.box('trim', f, -0.02, y, 0, L + 0.02, y + 0.56, 0.12, shade(st, 0.96), false);
  B.box('granite', f, -0.1, 0, -12, L + 0.1, 1.35, 0.3, hex('#a8a297')); B.box('trim', f, -0.15, G, -12, L + 0.15, G + 0.45, 0.45, st); B.box('trim', f, -0.08, G + 0.45, -12, L + 0.08, G + 0.75, 0.3, dk);
  for (let i = 0; i < 6; i++) B.box('granite', f, 6 - i * 0.12, KERB, 0, 24.4 + i * 0.12, 1.2 - i * 0.175, 1.3 + i * 0.32, hex('#a5a199'));
  for (let i = 0; i < 3; i++) { const x = 7.5 + i * 6; B.box('trim', f, x - 0.5, 1.2, 0, x + 3.9, 5.3, 0.42, st); B.box('matte', f, x, 1.2, 0.3, x + 3.4, 4.75, 0.44, hex('#5a3018')); for (let k = 0; k < 2; k++) for (let j = 0; j < 4; j++) B.box('matte', f, x + 0.18 + k * 1.72, 1.4 + j * 0.82, 0.44, x + 1.5 + k * 1.72, 2.08 + j * 0.82, 0.48, hex('#74421f'), false);
    B.box('trim', f, x - 0.8, 5.3, 0, x + 4.2, 5.6, 0.85, st); const m = x + 1.7; B.quad('trim', at(f, x - 0.8, 5.6, 0.8), at(f, x + 4.2, 5.6, 0.8), at(f, m, 6.5, 0.8), at(f, m, 6.5, 0.8), st); for (const [a, b] of [[x - 0.8, m], [m, x + 4.2]]) { const ya = a === m ? 6.5 : 5.6, yb = b === m ? 6.5 : 5.6; B.quad('trim', at(f, a, ya, 0.85), at(f, b, yb, 0.85), at(f, b, yb, 0), at(f, a, ya, 0), st); } }
  // upper storey: end bays, then paired columns with the great windows between
  for (const x of [1.4, L - 3.8]) { arch(f, x, 8.7, 2.4, 5.2, 0, { bars: 1, rail: true }); B.box('trim', f, x + 0.2, 2.2, 0.1, x + 2.2, 4.9, 0.22, dk); B.box('matte', f, x + 0.45, 2.4, 0.2, x + 1.95, 4.7, 0.24, hex('#3a2a20')); }
  for (let i = 0; i < 4; i++) { const x = 5.1 + i * 6; B.box('trim', f, x - 0.25, G + 0.75, 0, x + 2.35, G + 1.75, 1.35, st); for (const o of [0.45, 1.65]) column(f, x + o, G + 1.75, 0.75, H - 1.6 - G - 1.75, 0.46); }
  for (let i = 0; i < 3; i++) arch(f, 7.75 + i * 6, G + 1.8, 2.9, 6.7, 0, { bars: 2, rail: true, ring: 0.3 });
  dentils(f, 0, L, H - 1.6, 0.35); dentils(f, 4.7, 25.7, H - 1.6, 1.4);
  { const a = 4.5, b = 25.9, y = H + 0.02, m = (a + b) / 2, z = 1.4, top = y + 4; B.quad('trim', at(f, a, y, z), at(f, b, y, z), at(f, m, top, z), at(f, m, top, z), shade(st, 0.95)); for (const [p, q2] of [[a, m], [m, b]]) { const u = [p === m ? top : y, q2 === m ? top : y]; for (const [o, w, t] of [[0, 0.6, 0.35], [0.35, 0.8, 0.3]]) { B.quad('trim', at(f, p, u[0] + o, z + w), at(f, q2, u[1] + o, z + w), at(f, q2, u[1] + o + t, z + w), at(f, p, u[0] + o + t, z + w), st); B.quad('trim', at(f, p, u[0] + o + t, z + w), at(f, q2, u[1] + o + t, z + w), at(f, q2, u[1] + o + t, -10), at(f, p, u[0] + o + t, -10), dk); B.quad('trim', at(f, p, u[0] + o, z - 0.4), at(f, q2, u[1] + o, z - 0.4), at(f, q2, u[1] + o, z + w), at(f, p, u[0] + o, z + w), dk); } }
    for (const x of [a + 0.5, m, b - 0.5]) { const p = at(f, x, x === m ? top + 0.6 : y + 0.75, z - 0.2); B.box('trim', frame(p[0], p[2], 0, p[1]), -0.5, 0, -0.5, 0.5, 0.7, 0.5, st); B.lathe('trim', p[0], p[1] + 0.7, p[2], [[0.4, 0], [0.2, 0.3], [0.5, 0.8], [0.3, 1.3], [0.05, 1.7]], 10, st); } }
  balusters(f, 0.2, 4.2, H + 0.05, 0.6);
  // Bleecker St side: stone piers and a row of round-headed windows in the brick
  const side = sub(f, L, 0, 0, Math.PI / 2); B.box('granite', side, 0, 0, -0.2, 46, 1.35, 0.22, hex('#a8a297')); B.box('trim', side, 0, G, -0.2, 46, G + 0.45, 0.35, st); dentils(side, 0, 46, H - 1.6, 0.3);
  for (let i = 0; i < 7; i++) { const x = 8.6 + i * 5.4; arch(side, x + 0.7, 8.7, 2.5, 5.3, 0, { bars: 1 }); B.box('trim', side, x - 1.15, G + 0.45, 0, x - 0.35, H - 1.6, 0.35, st, false); B.box('trim', side, x - 1.3, G + 0.45, 0, x - 0.2, G + 1.3, 0.45, st, false); B.box('trim', side, x + 0.9, 2.3, 0, x + 3.0, 5.2, 0.16, st, false); B.face('darkGlass', side, x + 1.15, 2.5, x + 2.75, 4.95, 0.17, [1, 1, 1]); B.box('trim', side, x + 1.9, 2.5, 0.17, x + 2.0, 4.95, 0.2, st, false); }
  arch(side, 2.6, 8.7, 2.4, 5.2, 0, { bars: 1, rail: true });
  // bell tower: two square stages with tall openings, a ring of columns, a ribbed dome and a cross (40.3 m)
  const T = sub(f, L - 7.6, 0, -0.6), stage = (q: Frame, w: number, y0: number, y1: number, open: [number, number]) => { B.box('trim', q, 0, y0, -w, w, y1, 0, st); for (let i = 0; i < 4; i++) { const g = [q, sub(q, w, 0, 0, Math.PI / 2), sub(q, w, 0, -w, Math.PI), sub(q, 0, 0, -w, -Math.PI / 2)][i]; arch(g, (w - open[0]) / 2, y0 + 1.3, open[0], open[1], 0.02, { m: 'matte', ring: 0.3, rail: true }); for (const e of [0.05, w - 0.95]) B.box('trim', g, e, y0 + 0.4, 0, e + 0.9, y1 - 1, 0.24, st, false); B.box('trim', g, -0.2, y0, 0, w + 0.2, y0 + 0.5, 0.35, st); B.box('trim', g, -0.15, y1 - 1, 0, w + 0.15, y1 - 0.6, 0.3, dk); B.box('trim', g, -0.5, y1 - 0.4, 0, w + 0.5, y1, 0.65, st); } };
  stage(T, 7, H, 25.6, [2.5, 4.7]); const T2 = sub(T, 0.75, 0, -0.75); stage(T2, 5.5, 25.6, 32, [2, 3.6]);
  const c = at(T, 3.5, 0, -3.5); B.lathe('trim', c[0], 32, c[2], [[2.5, 0], [2.5, 0.6], [2.2, 0.7]], 24, st); B.lathe('matte', c[0], 32.6, c[2], [[1.25, 0], [1.25, 3.4]], 16, pane); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.2832, p = { x: c[0] + Math.cos(a) * 1.85, y: 0, z: c[2] + Math.sin(a) * 1.85, rx: 1, rz: 0 }; column(p, 0, 32.6, 0, 3, 0.2); }
  B.lathe('trim', c[0], 35.6, c[2], [[2.1, 0], [2.1, 0.5], [2.5, 0.6], [2.5, 0.8], [2, 0.85]], 24, st); B.lathe('copper', c[0], 36.4, c[2], [[2.05, 0], [1.95, 0.6], [1.6, 1.25], [1, 1.75], [0.35, 2], [0.3, 2.1]], 24, hex('#5b6066'));
  B.lathe('iron', c[0], 38.4, c[2], [[0.3, 0], [0.32, 0.25], [0.05, 0.5]], 10, hex('#3c4144')); for (const [x0, y0, x1, y1] of [[-0.05, 38.8, 0.05, 40.3], [-0.42, 39.65, 0.42, 39.75]]) B.box('iron', frame(c[0], c[2]), x0, y0, -0.05, x1, y1, 0.05, hex('#2e3335'));
}

/* ---------- Father Demo Square: railed beds under zelkovas, benches, and the three-tier fountain on its round steps ---------- */
const FOUNT = { x: -20.5, z: 29.6 };
function square(B: Batch, S: Signs) {
  const iron = hex('#171819'), stone = hex('#8d8a85'), R = rng(77);
  /** A railing between two points, posts every 2 m. */
  const rail = (a: Pt, b: Pt, y: number, hi = 1) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), f: Frame = { x: a[0], y, z: a[1], rx: (b[0] - a[0]) / L, rz: (b[1] - a[1]) / L }, n = Math.max(1, Math.round(L / 0.14)), posts = Math.max(1, Math.round(L / 2));
    for (const h of [0.14, 0.3, 0.92 * hi]) B.box('iron', f, 0, h, -0.018, L, h + 0.03, 0.018, iron);
    for (let k = 0; k <= n; k++) { const x = (k / n) * L; B.tube('iron', at(f, x, 0, 0), at(f, x, hi, 0), 0.009, 0.007, 4, iron); if (k < n) for (const s of [0, 1]) B.tube('iron', at(f, x, s ? 0.3 : 0.16, 0), at(f, x + L / n, s ? 0.16 : 0.3, 0), 0.006, 0.006, 3, iron); }
    for (let k = 0; k <= posts; k++) { const p = at(f, (k / posts) * L, 0, 0); B.lathe('iron', p[0], p[1], p[2], [[0.07, 0], [0.07, 0.18], [0.045, 0.22], [0.045, hi], [0.07, hi + 0.03], [0.05, hi + 0.09], [0.06, hi + 0.15], [0.01, hi + 0.22]], 8, iron); } };
  for (const b of beds) {
    let a = 0; b.forEach((q, i) => { const r = b[(i + 1) % b.length]; a += q[0] * r[1] - r[0] * q[1]; }); const p = a > 0 ? b.slice().reverse() : b;
    B.poly('soil', p, KERB + 0.1, [1, 1, 1]);
    p.forEach((s, i) => { const e = p[(i + 1) % p.length], L = Math.hypot(e[0] - s[0], e[1] - s[1]), f: Frame = { x: s[0], y: KERB, z: s[1], rx: (e[0] - s[0]) / L, rz: (e[1] - s[1]) / L }; B.box('granite', f, 0, 0, -0.24, L, 0.18, 0, stone); const u = at(f, 0.1, 0, -0.12), v = at(f, L - 0.1, 0, -0.12); rail([u[0], u[2]], [v[0], v[2]], KERB + 0.18, 0.86); });
  }
  // fountain: three round steps, a ring of roses behind a low rail, then the basins
  const fx = FOUNT.x, fz = FOUNT.z, Y = KERB; for (let i = 0; i < 3; i++) B.lathe('granite', fx, Y + i * 0.15, fz, [[4.5 - i * 0.36, 0], [4.5 - i * 0.36, 0.15], [4.1 - i * 0.36, 0.15]], 48, stone);
  B.lathe('granite', fx, Y + 0.45, fz, [[3.75, 0], [3.4, 0.0], [3.4, 0.12], [3.2, 0.12]], 48, stone); disc(B, 'soil', fx, Y + 0.52, fz, 3.3, null, [1, 1, 1], 40); for (let i = 0; i < 24; i++) { const P = (k: number): Pt => [fx + Math.cos((k / 24) * 6.2832) * 3.5, fz + Math.sin((k / 24) * 6.2832) * 3.5]; rail(P(i), P(i + 1), Y + 0.45, 0.72); }
  B.lathe('granite', fx, Y + 0.5, fz, [[2.35, 0], [2.35, 0.45], [2.45, 0.5], [2.1, 0.52], [2.1, 0.2]], 40, stone); disc(B, 'water', fx, Y + 0.88, fz, 2.12, null, [1, 1, 1], 40);
  B.lathe('iron', fx, Y + 0.6, fz, [[0.6, 0], [0.5, 0.35], [0.28, 0.5], [0.24, 0.85], [0.4, 0.95], [1.35, 1.22], [1.45, 1.32], [1.3, 1.3], [0.3, 1.2], [0.2, 1.35], [0.17, 1.75], [0.3, 1.85], [0.85, 2.05], [0.93, 2.14], [0.8, 2.12], [0.2, 2.04], [0.14, 2.2], [0.12, 2.5], [0.2, 2.6], [0.5, 2.76], [0.55, 2.84], [0.1, 2.8], [0.08, 3.0], [0.12, 3.08], [0.01, 3.25]], 28, hex('#39413f'));
  for (const [r0, y0, r1, y1, n] of [[1.45, 1.9, 1.68, 0.9, 30], [0.93, 2.72, 1.08, 1.92, 22], [0.55, 3.42, 0.66, 2.74, 16]]) for (let i = 0; i < n; i++) { const a = ((i + R() * 0.5) / n) * 6.28, c = Math.cos(a), s = Math.sin(a); B.tube('spray', [fx + c * r0, Y + y0, fz + s * r0], [fx + c * r1, Y + y1, fz + s * r1], 0.01, 0.022, 4, [0.9, 0.95, 1]); }
  // grey granite bands crossing the hex pavers
  const band = (a: Pt, b: Pt, w: number) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (-(b[1] - a[1]) / L) * w * 0.5, nz = ((b[0] - a[0]) / L) * w * 0.5; B.poly('granite', [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], KERB + 0.008, hex('#8a8781')); };
  band([-34.6, 17.4], [12.4, 17.4], 0.9); band([-34.2, 17], [-34.2, 59], 0.9); band([12.2, 17.2], [-33, 59.4], 0.9); for (let i = 0; i < 32; i++) { const P = (k: number, r: number): Pt => [fx + Math.cos((k / 32) * 6.2832) * r, fz + Math.sin((k / 32) * 6.2832) * r]; B.poly('granite', [P(i, 4.5), P(i + 1, 4.5), P(i + 1, 5.4), P(i, 5.4)], KERB + 0.009, hex('#8a8781')); }
  const bench = (x: number, z: number, a: number) => { const f = frame(x, z, a, KERB), w = hex('#6f4a2c'); for (let i = 0; i < 4; i++) B.box('matte', f, -0.95, 0.42, -0.2 + i * 0.12, 0.95, 0.455, -0.1 + i * 0.12, w); for (let i = 0; i < 3; i++) B.box('matte', f, -0.95, 0.55 + i * 0.13, -0.3 - i * 0.03, 0.95, 0.645 + i * 0.13, -0.265 - i * 0.03, w);
    for (const e of [-0.95, 0, 0.95]) { B.box('iron', f, e - 0.02, 0, -0.32, e + 0.02, 0.9, -0.27, iron); B.box('iron', f, e - 0.02, 0, 0.2, e + 0.02, 0.44, 0.25, iron); let p = at(f, e, 0.44, 0.24); for (let k = 1; k <= 8; k++) { const g = (k / 8) * Math.PI, q = at(f, e, 0.44 + Math.sin(g) * 0.24, -0.02 + Math.cos(g) * 0.26); B.tube('iron', p, q, 0.016, 0.016, 5, iron); p = q; } } };
  // benches back onto the beds, in runs
  for (const x of [-28, -26, -22.2]) bench(x, 23.1, 0); for (const x of [-14.6, -12.6, -9.6]) bench(x, 23.1, 0); for (const z of [26, 28.2, 31.4]) bench(-28.5, z, Math.PI / 2); for (const z of [37.8, 40, 43.2]) bench(-28.5, z, Math.PI / 2);
  for (const t of [0.2, 0.5, 0.8]) { bench(-2.2 - 8 * t - 0.35, 22.8 + 7.4 * t - 0.35, -2.38); bench(-13 - 9 * t - 0.35, 32.8 + 8.4 * t - 0.35, -2.38); }
  for (const [x, z] of [[-17.8, 18], [-28.4, 34.8], [-4.4, 24.4], [-11.8, 34.2], [-24, 46.8]] as const) { lampPost(B, x, z); }
  // fire call box, park signs, a stone seat, bins
  { const x = -2.6, z = 17.9, red = hex('#a81f1a'); B.lathe('gloss', x, KERB, z, [[0.36, 0], [0.36, 0.1], [0.28, 0.3], [0.2, 0.42], [0.17, 1.0], [0.24, 1.08], [0.22, 1.16]], 16, red); const f = frame(x, z, 0, KERB); B.box('gloss', f, -0.21, 1.16, -0.18, 0.21, 1.75, 0.18, red); B.box('steel', f, -0.13, 1.32, 0.18, 0.13, 1.6, 0.19, hex('#a9abab')); B.lathe('gloss', x, KERB + 1.75, z, [[0.3, 0], [0.28, 0.08], [0.1, 0.26], [0.09, 0.42], [0.13, 0.5], [0.08, 0.6], [0.01, 0.72]], 14, red); }
  const plate = S.draw(220, 150, g => { g.fillStyle = '#26332c'; g.fillRect(0, 0, 220, 150); g.strokeStyle = '#e9e4d2'; g.lineWidth = 4; g.strokeRect(7, 7, 206, 136); g.fillStyle = '#e9e4d2'; g.font = '600 32px Fraunces, Georgia, serif'; g.textAlign = 'center'; g.fillText('FATHER', 110, 50); g.fillText('DEMO', 110, 86); g.fillText('SQUARE', 110, 122); });
  S.face(B, frame(-6.9, 18.5, Math.PI, KERB), 0, 0.42, 0.72, 0.92, 0, plate); S.face(B, frame(-6.2, 22.76, 0, KERB), -1.2, 0.42, -0.48, 0.92, 0, plate); S.face(B, frame(-29, 34, -Math.PI / 2, KERB), 0, 0.42, 0.72, 0.92, 0.02, plate);
  for (const [x, z] of [[4.8, 19.6], [7.4, 17.9]] as const) { B.lathe('granite', x, KERB, z, [[0.75, 0], [0.75, 0.42], [0.7, 0.46], [0.32, 0.46], [0.32, 0.62], [0, 0.62]], 28, hex('#94908a')); }
  for (const [x, z] of [[-17, 23.4], [-28.3, 24.3], [-3.4, 25.6]] as const) bin(B, x, z);
}
/** Bushes: hedges inside the beds' rails and roses round the fountain. */
function shrubs(): TreeAt[] {
  const R = rng(31), out: TreeAt[] = [];
  for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.2832; out.push({ x: FOUNT.x + Math.cos(a) * 2.95, z: FOUNT.z + Math.sin(a) * 2.95, y: KERB + 0.5, dbh: 0.34 + R() * 0.14, form: 3, tint: i % 3 ? 'shrub' : 'rose' }); }
  for (const b of beds) { const cx = b.reduce((s, q) => s + q[0], 0) / b.length, cz = b.reduce((s, q) => s + q[1], 0) / b.length;
    b.forEach((p, i) => { const q = b[(i + 1) % b.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let d = 0.5; d < L - 0.3; d += 0.72 + R() * 0.25) { if (R() < 0.16) continue; const x = p[0] + ((q[0] - p[0]) * d) / L, z = p[1] + ((q[1] - p[1]) * d) / L, k = 0.8 / Math.max(0.6, Math.hypot(cx - x, cz - z)); out.push({ x: x + (cx - x) * k, z: z + (cz - z) * k, y: KERB + 0.08, dbh: 0.32 + R() * 0.2, form: 3, tint: 'shrub' }); } }); }
  return out;
}
const bin = (B: Batch, x: number, z: number) => { const c = hex('#2f4a3a'); for (let i = 0; i < 26; i++) { const p = (i / 26) * 6.283; B.tube('iron', [x + Math.cos(p) * 0.24, KERB + 0.04, z + Math.sin(p) * 0.24], [x + Math.cos(p) * 0.31, KERB + 0.88, z + Math.sin(p) * 0.31], 0.007, 0.007, 4, c); } for (const [r, y] of [[0.24, 0.05], [0.275, 0.45], [0.315, 0.88]]) B.lathe('iron', x, KERB + y, z, [[r, -0.02], [r + 0.012, 0], [r, 0.02]], 22, c); B.lathe('rubber', x, KERB + 0.05, z, [[0.2, 0], [0.25, 0.66], [0.02, 0.74]], 14, hex('#1a1a1c')); };
function lampPost(B: Batch, x: number, z: number) {
  const c = hex('#15181a'); B.lathe('iron', x, KERB, z, [[0.2, 0], [0.2, 0.12], [0.13, 0.3], [0.1, 0.8], [0.055, 0.95], [0.045, 3.2], [0.09, 3.28], [0.06, 3.36], [0.15, 3.44]], 12, c); B.lathe('light', x, KERB + 3.44, z, [[0.14, 0], [0.21, 0.2], [0.18, 0.42], [0.08, 0.52]], 14, [0.85, 0.82, 0.72]); B.lathe('iron', x, KERB + 3.96, z, [[0.12, 0], [0.05, 0.1], [0.01, 0.24]], 10, c);
}

/* ---------- Sixth Avenue: one-way uptown, with the two-way-wide green bike lane along the west kerb (2024), a painted
   buffer and a floating parking lane ---------- */
const AV: Frame = frame(-34, 74, Math.atan2(0.683, 0.731)); // x uptown, z across from the square's side (kerbs at -9.3 and 8.8)
const crossing = (x: number) => x > 71 && x < 94; // Carmine St's mouth and the crosswalk
function avenue(B: Batch, paint: (f: Frame, x0: number, z0: number, x1: number, z1: number) => void) {
  const green = hex('#3f7a5c'), G = (x0: number, z0: number, x1: number, z1: number, c: Col, y = 0.009) => B.quad('paintLine', at(AV, x0, y, z1), at(AV, x1, y, z1), at(AV, x1, y, z0), at(AV, x0, y, z0), c);
  for (let x = -60; x < 230; x += 2) if (!crossing(x + 1)) G(x, -9.1, x + 2, -6.1, green); else if (x % 4 === 0 && x < 84) G(x, -9.1, x + 1.6, -6.1, green);
  for (let x = -60; x < 230; x += 1) { if (crossing(x)) continue; paint(AV, x, -6.1, x + 1, -5.98); paint(AV, x, -5.2, x + 1, -5.08); if (x % 3 === 0) { const a = at(AV, x, 0.012, -5.98), b = at(AV, x + 0.16, 0.012, -5.98), c = at(AV, x + 0.9, 0.012, -5.2), d = at(AV, x + 0.74, 0.012, -5.2); B.quad('paintLine', d, c, b, a, hex('#c9c8c2')); } if (x % 5 === 0) G(x, -7.65, x + 1.6, -7.53, hex('#d9b43c'), 0.014); }
  for (let x = -60; x < 230; x += 9) if (!crossing(x)) for (const z of [-2.5, 1.2, 4.9]) z < -2 ? paint(AV, x, z, x + 9, z + 0.1) : paint(AV, x, z, x + 3, z + 0.12);
  paint(AV, 71.4, -2.4, 71.8, 8.6); // stop line
  for (const x of [30, 62, 100]) for (const z of [-8.4, -6.9]) for (const o of [0, 0.95]) for (let i = 0; i < 12; i++) { const p = (i / 12) * 6.283, q = ((i + 1) / 12) * 6.283, P = (a: number, r: number) => at(AV, x + o + Math.cos(a) * r, 0.016, z + Math.sin(a) * r); B.quad('paintLine', P(q, 0.3), P(q, 0.24), P(p, 0.24), P(p, 0.3), hex('#d6d5cf')); } // bicycle marks
  for (let x = -40; x < 70; x += 6.1) { const p = at(AV, x, 0, -5.6); B.lathe('rubber', p[0], 0, p[2], [[0.13, 0], [0.11, 0.04], [0.045, 0.06], [0.045, 0.95], [0.01, 0.97]], 10, hex('#d8d8d4')); }
}

/* ---------- kerbside: cars, bikes, hydrant, bins, signals ---------- */
/** A bike-share dock on the square's Carmine kerb (there since 2013); plain colours, no operator's marks. */
function dock(B: Batch, S: Signs) {
  const grey = hex('#6d7376'), dark = hex('#17191a'), blue = hex('#35566b');
  B.box('steel', frame(-30.4, 15.72), 0, 0, -0.42, 17.2, 0.05, 0, grey);
  for (let i = 0; i < 20; i++) {
    const x = -29.9 + i * 0.84, f = frame(x, 15.55, -Math.PI / 2); // x runs toward the kerb
    B.box('gloss', sub(f, -0.1, 0.05, 0), -0.12, 0, -0.13, 0.1, 0.78, 0.13, hex('#9aa3a4')); B.box('gloss', sub(f, -0.1, 0.83, 0), -0.15, 0, -0.14, 0.12, 0.09, 0.14, grey);
    if ([3, 4, 9, 14, 15].includes(i)) continue; const T = (p: V3, q: V3, r: number, c: Col) => B.tube('gloss', at(f, ...p), at(f, ...q), r, r, 6, c), o = -0.95;
    for (const wx of [o - 0.5, o + 0.52]) { for (let k = 0; k < 16; k++) { const p = (k / 16) * 6.283, q = ((k + 1) / 16) * 6.283; B.tube('rubber', at(f, wx + Math.cos(p) * 0.32, 0.34 + Math.sin(p) * 0.32, 0), at(f, wx + Math.cos(q) * 0.32, 0.34 + Math.sin(q) * 0.32, 0), 0.026, 0.026, 5, dark); } T([wx, 0.34, -0.05], [wx, 0.34, 0.05], 0.05, grey); for (let k = 0; k < 8; k++) { const p = (k / 8) * 6.283; B.tube('steel', at(f, wx, 0.34, 0), at(f, wx + Math.cos(p) * 0.3, 0.34 + Math.sin(p) * 0.3, 0), 0.003, 0.003, 3, grey); } }
    T([o - 0.5, 0.34, 0], [o - 0.08, 0.32, 0], 0.03, blue); T([o - 0.08, 0.32, 0], [o + 0.38, 0.72, 0], 0.045, blue); T([o - 0.08, 0.32, 0], [o - 0.22, 0.82, 0], 0.028, blue); T([o + 0.52, 0.34, 0], [o + 0.35, 1.0, 0], 0.028, blue); T([o + 0.33, 1.02, -0.26], [o + 0.33, 1.02, 0.26], 0.016, dark); B.box('matte', sub(f, o - 0.24, 0.84, 0), -0.13, 0, -0.08, 0.13, 0.06, 0.08, dark);
    B.box('gloss', sub(f, o - 0.5, 0.4, 0), -0.3, 0.12, -0.04, 0.16, 0.3, 0.04, blue); B.box('gloss', sub(f, o + 0.58, 0.72, 0), -0.12, 0, -0.16, 0.14, 0.2, 0.16, dark); }
  { const f = frame(-31.5, 15.5, 0); B.box('gloss', f, -0.35, 0, -0.2, 0.35, 2.05, 0.2, grey); S.face(B, f, -0.27, 1.05, 0.27, 1.75, 0.205, S.draw(90, 120, g => { g.fillStyle = '#e9eef0'; g.fillRect(0, 0, 90, 120); g.fillStyle = '#35566b'; g.fillRect(0, 0, 90, 24); g.fillStyle = '#9fb6b0'; for (let i = 0; i < 5; i++) g.fillRect(8 + (i % 2) * 38, 34 + i * 15, 32, 9); }), 'signLit', 0.7); B.tube('steel', at(f, 0, 2.05, 0), at(f, 0, 3.1, 0), 0.04, 0.04, 8, grey); B.quad('darkGlass', at(f, -0.6, 3.0, 0.35), at(f, 0.6, 3.0, 0.35), at(f, 0.6, 3.3, -0.35), at(f, -0.6, 3.3, -0.35), [1, 1, 1]); B.quad('steel', at(f, -0.6, 3.29, -0.35), at(f, 0.6, 3.29, -0.35), at(f, 0.6, 2.99, 0.35), at(f, -0.6, 2.99, 0.35), grey); }
}
/** What gathers on a Village sidewalk. */
function clutter(B: Batch, S: Signs) {
  const R = rng(5), dk = hex('#26282a');
  for (const x of [-2.3, 2.4]) { B.lathe('iron', x, KERB, 2.35, [[0.24, 0], [0.24, 0.02], [0.03, 0.05], [0.03, 1.02], [0.3, 1.03], [0.31, 1.06], [0, 1.06]], 20, dk); } // Joe's stand-up tables
  { const f = frame(-8.9, 5.9, Math.PI, KERB), c = hex('#1f3f66'); B.box('gloss', f, -0.28, 0.16, -0.27, 0.28, 1.0, 0.27, c); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI, b = ((i + 1) / 8) * Math.PI, P = (t: number, x: number) => at(f, x, 1.0 + Math.sin(t) * 0.27, Math.cos(t) * 0.27); B.quad('gloss', P(a, -0.28), P(a, 0.28), P(b, 0.28), P(b, -0.28), c); for (const x of [-0.28, 0.28]) { const m = at(f, x, 1, 0); x < 0 ? B.quad('gloss', m, P(a, x), P(b, x), P(b, x), c) : B.quad('gloss', m, P(b, x), P(a, x), P(a, x), c); } } for (const x of [-0.25, 0.2]) for (const z of [-0.24, 0.19]) B.box('gloss', f, x, 0, z, x + 0.05, 0.16, z + 0.05, c); B.box('iron', f, -0.2, 1.02, 0.26, 0.2, 1.08, 0.29, dk); } // mailbox
  { const f = frame(6.7, 5.8, Math.PI / 2, KERB); B.box('steel', f, -0.42, 0, -0.14, 0.42, 2.9, 0.14, hex('#3a3e41')); for (const k of [0, Math.PI]) { const g = sub(f, 0, 0, 0, k); S.face(B, g, -0.36, 1.05, 0.36, 2.75, 0.146, S.draw(150, 330, c => { const q = c.createLinearGradient(0, 0, 150, 330); q.addColorStop(0, k ? '#2c5f7a' : '#c9642f'); q.addColorStop(1, k ? '#8fc0b2' : '#f0c36a'); c.fillStyle = q; c.fillRect(0, 0, 150, 330); c.fillStyle = 'rgba(255,255,255,.92)'; c.font = "800 34px 'DM Sans', Helvetica, sans-serif"; (k ? ['64\u00b0', 'Sunny'] : ['WALK', 'THE', 'VILLAGE']).forEach((t, i) => c.fillText(t, 14, 60 + i * 38, 125)); c.fillRect(14, 292, 60, 5); }), 'signLit', 0.85); } } // information kiosk
  for (const [x, z, n] of [[-12.6, 5.9, 7], [-24.6, 5.8, 5], [15, 4.7, 4]] as const) { for (let i = 0; i < n; i++) { const a = R() * 6.28, q = 0.15 + R() * 0.4, s = 0.24 + R() * 0.1; B.lathe('gloss', x + Math.cos(a) * q * 1.4, KERB, z + Math.sin(a) * q * 0.7, [[s * 0.7, 0], [s, s * 0.5], [s * 0.9, s * 1.1], [s * 0.4, s * 1.6], [0.04, s * 1.8], [0.08, s * 2.05]], 9, hex(i % 4 ? '#141516' : '#c9cbc8')); } B.box('matte', frame(x + 0.75, z, 0.3, KERB), -0.25, 0, -0.18, 0.3, 0.42, 0.2, hex('#a98a5e')); } // bags out for collection
  for (const [x, w] of [[-14.6, 1.5], [-20.4, 1.4], [5.4, 1.6]] as const) { const f = frame(x, 2.6, 0, KERB); B.box('steel', f, 0, 0, -0.9, w, 0.025, 0.5, hex('#6f7375')); B.box('rubber', f, w / 2 - 0.008, 0.024, -0.9, w / 2 + 0.008, 0.028, 0.5, dk); for (const h of [0.2, w - 0.3]) for (const z of [-0.7, 0.25]) B.box('steel', f, h, 0.025, z, h + 0.1, 0.035, z + 0.05, hex('#9a9c9c')); } // cellar doors
  for (const [x, z] of [[-3.8, 4.9], [-17.6, 4.7], [2.9, 4.4], [8.9, 4.9], [-27.3, 4.8]] as const) { B.box('iron', frame(x, z, 0, KERB), 0, 0, 0, 0.62, 0.012, 0.42, hex('#4b4c4b')); B.box('iron', frame(x + 0.05, z + 0.05, 0, KERB), 0, 0.012, 0, 0.52, 0.016, 0.32, hex('#5f605e')); }
  // street lights: tall poles whose arms reach over the road
  const light = (x: number, z: number, a: number) => { const f = frame(x, z, a, KERB), c = hex('#8a8f90'); B.lathe('steel', x, KERB, z, [[0.2, 0], [0.2, 0.7], [0.11, 0.85], [0.07, 8.6]], 10, c); let p: V3 = at(f, 0, 8.4, 0); for (let i = 1; i <= 6; i++) { const t = i / 6, q: V3 = at(f, 0, 8.4 + Math.sin(t * 1.4) * 0.8, t * 2.3); B.tube('steel', p, q, 0.035, 0.035, 6, c); p = q; } B.box('steel', f, -0.14, 9.1, 2.2, 0.14, 9.22, 2.9, c); B.box('light', f, -0.1, 9.08, 2.35, 0.1, 9.1, 2.8, [0.9, 0.88, 0.8]); };
  light(13.4, 5.9, 0); light(-29.6, 6.2, 0); light(-10.8, 16.3, Math.PI);
  for (const x of [-20, 20, 55, 100, 135]) { const p = at(AV, x, 0, 9.5); light(p[0], p[2], Math.atan2(0.683, 0.731) + Math.PI); }
}
function street(B: Batch, S: Signs) {
  const park = (x: number, z: number, a: number, k: CarKind, c: string) => { car(B, S, frame(x, z, a), k, c); };
  park(-26.4, 7.85, Math.PI, 'suv', '#2b3138'); park(-20.6, 7.8, Math.PI, 'sedan', '#7d1f22'); park(-14.8, 7.82, Math.PI, 'sedan', '#8f959a');
  park(-9.4, 14.68, Math.PI, 'sedan', '#d8d5cc'); park(5.7, 14.7, Math.PI, 'sedan', '#30353a');
  for (let i = 0; i < 6; i++) { const z = 24 + i * 5.9; car(B, S, frame(-42.9, z, Math.PI / 2), (['suv', 'sedan', 'sedan', 'suv', 'van', 'sedan'] as const)[i], ['#ddd', '#4a4f55', '#6d1c1e', '#1f2326', '#3d5c7a', '#b9b6ad'][i]); }
  ([[14, 'van', '#e4e3dc'], [20.4, 'sedan', '#27303a'], [26.2, 'suv', '#8a8d8c'], [38, 'sedan', '#5c1f22'], [44, 'suv', '#e6e5e0'], [50, 'sedan', '#3a4b44']] as const).forEach(([x, k, c]) => { const p = at(AV, x, 0, -3.8); car(B, S, { ...AV, x: p[0], z: p[2] }, k, c); });
  const bike = (x: number, z: number, a: number, col: string, y = KERB) => { const f = frame(x, z, a, y), c = hex(col), k = hex('#111'), T = (p: V3, q: V3, r = 0.016, m = c) => B.tube('gloss', at(f, ...p), at(f, ...q), r, r, 6, m);
    for (const wx of [-0.52, 0.52]) { for (let i = 0; i < 24; i++) { const p = (i / 24) * 6.283, q = ((i + 1) / 24) * 6.283; B.tube('rubber', at(f, wx + Math.cos(p) * 0.34, 0.35 + Math.sin(p) * 0.34, 0), at(f, wx + Math.cos(q) * 0.34, 0.35 + Math.sin(q) * 0.34, 0), 0.016, 0.016, 5, k); } for (let i = 0; i < 12; i++) { const p = (i / 12) * 6.283; B.tube('steel', at(f, wx, 0.35, 0), at(f, wx + Math.cos(p) * 0.33, 0.35 + Math.sin(p) * 0.33, 0), 0.002, 0.002, 3, hex('#aaa')); } }
    T([-0.52, 0.35, 0], [-0.08, 0.32, 0]); T([-0.52, 0.35, 0], [-0.2, 0.78, 0], 0.012); T([-0.08, 0.32, 0], [-0.22, 0.88, 0]); T([-0.08, 0.32, 0], [0.36, 0.74, 0], 0.02); T([-0.2, 0.8, 0], [0.34, 0.82, 0], 0.018); T([0.52, 0.35, 0], [0.33, 0.95, 0]); T([0.33, 0.97, -0.22], [0.33, 0.97, 0.22], 0.012, k); B.box('matte', f, -0.36, 0.88, -0.07, -0.1, 0.93, 0.07, k); T([-0.08, 0.32, -0.1], [-0.08, 0.32, 0.1], 0.05, hex('#777')); };
  const rack = (x: number, z: number) => { let p: V3 = [x - 0.4, KERB, z]; for (let i = 1; i <= 12; i++) { const a = Math.PI * (1 - i / 12), q: V3 = [x + Math.cos(a) * 0.4, KERB + 0.45 + Math.sin(a) * 0.4, z]; if (i === 1) { B.tube('steel', p, [x - 0.4, KERB + 0.45, z], 0.025, 0.025, 8, hex('#888')); p = [x - 0.4, KERB + 0.45, z]; } B.tube('steel', p, q, 0.025, 0.025, 8, hex('#888')); p = q; } B.tube('steel', p, [x + 0.4, KERB, z], 0.025, 0.025, 8, hex('#888')); };
  rack(-10.4, 5.9); bike(-10.6, 5.65, 0.06, '#1f6f78'); bike(-10.3, 6.15, Math.PI + 0.05, '#b03a2a'); rack(4.4, 5.9); bike(4.2, 5.68, -0.05, '#2a2c30');
  // hydrant
  { const x = -6.4, z = 6.1, c = hex('#23262a'), a = hex('#b9bcbe'); B.lathe('gloss', x, KERB, z, [[0.17, 0], [0.17, 0.05], [0.115, 0.07], [0.115, 0.5], [0.15, 0.52], [0.15, 0.57]], 14, c); B.lathe('gloss', x, KERB + 0.57, z, [[0.14, 0], [0.12, 0.09], [0.05, 0.15], [0.035, 0.2], [0.001, 0.21]], 14, a); for (const s of [1, -1]) B.tube('gloss', [x + s * 0.1, KERB + 0.4, z], [x + s * 0.2, KERB + 0.4, z], 0.055, 0.06, 10, a); B.tube('gloss', [x, KERB + 0.36, z + 0.1], [x, KERB + 0.36, z + 0.21], 0.075, 0.08, 12, a); }
  bin(B, 2.9, 5.8); bin(B, -31.6, 5.6); bin(B, 14.4, 5.7); // wire bins, news boxes
  [['#a52a22', 'VILLAGE NEWS'], ['#2b5a8c', 'WEEKLY'], ['#d8a52c', 'REAL ESTATE']].forEach(([c, t], i) => { const f = frame(16 + i * 0.62, 5.6, 0, KERB); B.box('gloss', f, 0, 0.12, -0.4, 0.5, 1.05, 0, hex(c)); B.box('iron', f, 0.05, 0, -0.35, 0.45, 0.12, -0.05, hex('#222')); S.face(B, f, 0.05, 0.85, 0.45, 0.98, 0.004, S.text(t, c, '#fff6e2', 3)); B.box('darkGlass', f, 0.07, 0.45, -0.01, 0.43, 0.8, 0.006, [1, 1, 1]); });
  dock(B, S); clutter(B, S);
  // parking sign, street signs, signal at Sixth Ave
  const pole = (x: number, z: number, h: number, r = 0.035) => B.tube('steel', [x, KERB, z], [x, KERB + h, z], r, r, 10, hex('#8e9294'));
  pole(-17.8, 6.3, 3); { const p = S.draw(100, 150, g => { g.fillStyle = '#f3f2ec'; g.fillRect(0, 0, 100, 150); g.fillStyle = '#b3201b'; g.font = "700 27px 'DM Sans', Helvetica, sans-serif"; g.textAlign = 'center'; ['NO', 'PARKING', '8–9:30 AM'].forEach((t, i) => { if (i) g.font = "700 17px 'DM Sans', Helvetica, sans-serif"; g.fillText(t, 50, 40 + i * 30); }); g.fillRect(16, 122, 68, 6); }); for (const a of [0, Math.PI]) S.face(B, frame(-17.8, 6.3, a, KERB), -0.15, 2.45, 0.15, 2.9, 0.045, p); }
  const X = 21.4, Z = 5.4; B.lathe('steel', X, KERB, Z, [[0.24, 0], [0.24, 0.5], [0.12, 0.7], [0.1, 6.4], [0.07, 8.8]], 12, hex('#8b8f8f'));
  B.tube('steel', [X, 6, Z], [X + 5.6, 6.7, Z + 3.4], 0.07, 0.045, 8, hex('#8b8f8f')); { let p: V3 = [X, 8.8, Z]; for (let i = 1; i <= 8; i++) { const a = (i / 8) * 1.45, q: V3 = [X + (1 - Math.cos(a)) * 2.6, 8.8 + Math.sin(a) * 1.1, Z + (1 - Math.cos(a)) * 1.2]; B.tube('steel', p, q, 0.05, 0.05, 6, hex('#8b8f8f')); p = q; } B.box('steel', frame(p[0], p[2], -0.4, p[1] - 0.12), -0.1, 0, -0.15, 0.7, 0.14, 0.15, hex('#8b8f8f')); }
  const head = (x: number, y: number, z: number, a: number) => { const f = frame(x, z, a, y); B.box('gloss', f, -0.17, -0.5, -0.14, 0.17, 0.5, 0.14, hex('#c98f1b')); [['#3a0b08', 0.31], ['#3a2a06', 0], ['x', -0.31]].forEach(([c, dy]) => { const y0 = dy as number; if (c === 'x') B.box('light', f, -0.1, y0 - 0.1, 0.14, 0.1, y0 + 0.1, 0.15, [0.1, 3, 1.6]); else B.box('gloss', f, -0.1, y0 - 0.1, 0.14, 0.1, y0 + 0.1, 0.15, hex(c as string)); B.box('gloss', f, -0.13, y0 + 0.11, 0.14, 0.13, y0 + 0.13, 0.3, hex('#c98f1b')); }); };
  head(X + 5.4, 6.1, Z + 3.3, 0.75); head(X + 0.35, 3.4, Z + 0.1, -0.8);
  for (const [x, z, s] of [[-35.4, 5.6, 1], [-34.4, 17.2, -1]] as const) { B.lathe('steel', x, KERB, z, [[0.2, 0], [0.2, 0.5], [0.11, 0.7], [0.08, 6.6]], 12, hex('#8b8f8f')); B.tube('steel', [x, 6, z], [x - 4.6, 6.5, z], 0.06, 0.04, 8, hex('#8b8f8f')); head(x - 4.4, 5.95, z, Math.PI / 2); head(x + 0.3, 3.3, z, Math.PI / 2);
    const hand = S.draw(64, 64, g => { g.fillStyle = '#0d0e0e'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#ff7a2e'; g.fillRect(20, 28, 25, 24); for (let i = 0; i < 4; i++) g.fillRect(20 + i * 6.6, 12 + Math.abs(i - 1.5) * 3, 5, 24); g.fillRect(12, 32, 9, 6); }), f = frame(x, z, s > 0 ? Math.PI : 0, KERB + 2.5); B.box('gloss', f, -0.2, 0, 0.12, 0.2, 0.42, 0.34, hex('#c98f1b')); S.face(B, f, -0.17, 0.03, 0.17, 0.39, 0.345, hand, 'signLit', 1.4); }
  { const g = (t: string, a: number, y: number) => { const uv = S.text(t, '#0f6b45', '#f4f6ef', 5.2, '700', 0.6); for (const k of [0, Math.PI]) S.face(B, frame(X, Z, a + k, KERB), k ? -1.2 : 0.1, y, k ? -0.1 : 1.2, y + 0.22, 0.02, uv); }; g('CARMINE ST', 0, 3.9); g('AV OF THE AMERICAS', 0.76, 4.2); }
}

/** Real trees: moved to the kerb's inside where the census point falls in the road. */
const AIRY = ['Gleditsia', 'Styphnolobium', 'Robinia', 'Metasequoia', 'Betula', 'Koelreuteria', 'Gymnocladus'], SMALL = ['Prunus', 'Malus', 'Cornus', 'Acer', 'Lagerstroemia', 'Parrotia'], VASE = ['Zelkova', 'Ulmus', 'Celtis', 'Cercis', 'Pyrus', 'Syringa', 'Magnolia'];
function trees(): TreeAt[] {
  const out: TreeAt[] = shrubs();
  (data.trees as [number, number, number, string][]).forEach(([x, z0, dbh, g], i) => {
    let z = z0; if (x > -34 && x < 23 && z > 5.2 && z < 9) z = 5.75; const bed = beds.find(b => inPoly(b, x, z)), here = Math.hypot(x + 8, z - 20) < 62;
    const form = AIRY.includes(g) ? 2 : VASE.includes(g) || SMALL.includes(g) ? 0 : 1, tint = SMALL.includes(g) ? 'plum' : g === 'Ginkgo' || g === 'Gleditsia' ? (i % 3 ? 'gold' : 'turning') : i % 4 === 0 ? 'turning' : 'green';
    out.push({ x, z, y: KERB + (bed ? 0.1 : -0.02), dbh: SMALL.includes(g) ? 4 : Math.max(dbh, here ? 7 : 5), far: !here, form, tint });
  });
  return out;
}
/** Earth and a low iron guard round the sidewalk trees, bare earth round the ones across the avenue. */
export const treePits = (B: Batch, t: TreeAt[]) => { for (const a of t) { if (a.far || a.form === 3 || beds.some(b => inPoly(b, a.x, a.z))) continue; const near = a.z < 7 && a.z > 4 && a.x > -34 && a.x < 13, f = near ? frame(a.x, a.z, 0, KERB) : { ...AV, x: a.x, y: KERB, z: a.z }, q = [[-0.75, -0.65], [0.75, -0.65], [0.75, 0.65], [-0.75, 0.65]].map(([u, v]) => { const p = at(f, u, 0, v); return [p[0], p[2]] as Pt; }); B.poly('soil', q, KERB + 0.013, [1, 1, 1]);
  if (near) { const c = hex('#1b1c1d'); for (const [x0, z0, x1, z1] of [[-0.78, -0.68, 0.78, -0.65], [-0.78, 0.65, -0.3, 0.68], [0.3, 0.65, 0.78, 0.68], [-0.78, -0.68, -0.75, 0.68], [0.75, -0.68, 0.78, 0.68]]) for (const y of [0.1, 0.42]) B.box('iron', f, x0, y, z0, x1, y + 0.025, z1, c); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) B.tube('iron', at(f, s * 0.765, 0, -0.66 + i * 0.166), at(f, s * 0.765, 0.46, -0.66 + i * 0.166), 0.008, 0.008, 4, c); for (let i = 0; i < 9; i++) B.tube('iron', at(f, -0.76 + i * 0.19, 0, -0.665), at(f, -0.76 + i * 0.19, 0.46, -0.665), 0.008, 0.008, 4, c); } } };
