/* Small pieces the towns share: frames on a town's grid, woods, piers. */
import { contains, inset, on, type Grid, type Poly } from './plan';
import { hex, type Batch, type Frame } from '../street/kit';
import { roof, wallOf } from './city';
import type { Ctx } from './landmarks';

export function props({ G, tree }: Ctx, R: () => number) {
  const LAWN = hex('#5d7440');
  const fr = (g: Grid, a: number, o: number, y = 0): Frame => { const v = on(g, a, o); return { x: v[0], y, z: v[1], rx: g.dz, rz: -g.dx }; }; // right = the grid's "out", so out of the frame = along
  /** Trees over a polygon, except where `not` says. */
  const wood = (p: Poly, n: number, put: (x: number, z: number, s: number) => void, not: (x: number, z: number) => boolean = () => false, s0 = 0.7) => { const X = p.map(v => v.x), Z = p.map(v => v.z), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z); for (let i = 0; i < n; i++) { const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0); if (contains(p, x, z) && !not(x, z)) put(x, z, s0 + R() * 0.5); } };
  /** A pier or a park on piles over the water. */
  const deck = (B: Batch, q: Poly, lawn: number, put = tree) => { q.forEach((_, i) => { const [f, l] = wallOf(q, i); B.face('matte', f, 0, -1.2, l, 0.05, 0, hex('#847d72')); B.face('matte', f, 0, -6, l, -1.2, -0.6, hex('#2f2c28')); }); roof(G, q, 0.05, hex('#b1aba0'), 'pave'); if (lawn) { const g = inset(q, 3); roof(G, g, 0.12, LAWN, 'lawn'); wood(inset(g, 2), lawn, put, undefined, 0.45); } };
  return { fr, wood, deck };
}
