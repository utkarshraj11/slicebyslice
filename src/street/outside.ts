/* What shows through a pizzeria's windows: the street in front, the houses across it as they stand (src/data/rows.ts),
   parked cars and trees, and the shop's own building, which keeps the sun out of the room. Metres: x along the
   shopfront, z out to the street. Joe's has a hand-placed block of its own (joes.ts). */
import type { Piece } from '../data/rows';
import { Batch, KERB, frame, hex, shade, type Frame } from './kit';
import { facade, type Style } from './buildings';
import { car, type CarKind } from './cars';
import type { Signs } from './signs';
import type { TreeAt } from './trees';

/** The facade of a building of rows.ts along a frame; `plain` leaves out its shops and other details (for a filler). */
export function front(B: Batch, S: Signs, f: Frame, b: Piece, R: () => number, plain = false, w = b.w) {
  const h = b.storeys * 3.35 + 1.1, s: Style = { mat: b.look?.style === 'stone' ? 'plaster' : 'brick', wall: b.wall, trim: b.look?.trim ?? '#c9b99e', frame: b.look?.frame ?? '#2b2927', storeys: b.storeys, cornice: b.cornice, escCol: b.look?.escape, ac: 0.12, ...b.style };
  facade(B, S, f, w, h, plain ? { ...s, at: undefined, tops: undefined, slot: undefined, shops: undefined, ground: 'home' } : s, R, true); if (!plain) B.box(s.mat, f, 0, 0, -12, w, h, -0.45, shade(hex(b.wall), 0.85));
}

export interface Outside {
  /** z of the kerb on this side, of the kerb across, and of the fronts across */
  near: number; far: number; fronts: number;
  /** side streets that open across the way, from x to x (between the houses' corners) */
  mouths?: [number, number][];
  /** rows across, left to right as seen from here, so x falls from the first number given */
  rows: [Piece[], number][];
  cars: [CarKind, x: number, z: number, color: string][];
  trees: [x: number, z: number, form: TreeAt['form']][];
  /** the room, and how far its own building reaches to either side and up */
  shell: { W: number; H: number; D: number; x0: number; x1: number; h: number };
}
export function outside(B: Batch, S: Signs, R: () => number, o: Outside): TreeAt[] {
  const walk = hex('#928d84'), cuts = [...(o.mouths ?? [])].sort((a, b) => a[0] - b[0]), far: [number, number][] = []; let from = -120; for (const [a, b] of cuts) { far.push([from, a + 3]); from = b - 3; } far.push([from, 120]);
  B.poly('asphalt', [[-120, o.near], [120, o.near], [120, 90], [-120, 90]], 0, hex('#5a5a5c'));
  for (const [a, c, z0, z1, kerb] of [[-120, 120, 0, o.near, o.near] as const, ...far.map(([a, c]) => [a, c, o.far, 60, o.far] as const)]) { const here = kerb === o.near; B.poly('walk', [[a, z0], [c, z0], [c, z1], [a, z1]], KERB, walk);
    for (let x = Math.max(a, -40); x < Math.min(c, 60); x += 1.8) B.box('granite', frame(x, kerb), 0, 0, here ? -0.16 : 0, 1.79, KERB + 0.006, here ? 0 : 0.16, shade(hex('#8f8d8a'), 0.85 + R() * 0.3), false); }
  for (const [row, x0] of o.rows) { let x = x0; for (const b of row) { front(B, S, { x, y: 0, z: o.fronts, rx: -1, rz: 0 }, b, R); x -= b.w; } }
  const { W, H, D, x0, x1, h } = o.shell, t = 0.12; for (const [a, y0, b, y1, z] of [[x0, 0, -t, h, 0], [W + t, 0, x1, h, 0], [-t, H + 0.3, W + t, h, 0], [-t, 0, W + t, H + 0.3, D - 0.1]]) if (b > a) B.box('brick', frame(0, 0), a, y0, D - 3.6, b, y1, z, hex('#564a44'));
  for (const [k, x, z, c] of o.cars) car(B, S, frame(x, z, z > (o.near + o.far) / 2 ? Math.PI : 0), k, c);
  return o.trees.map(([x, z, form]) => ({ x, z, y: KERB, dbh: 8, form, tint: 'green' }));
}
