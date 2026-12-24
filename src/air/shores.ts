/* The ground across the rivers and Governors Island, down to the water. Past the towns it lies under the clouds (clouds.ts). */
import { hex, type Frame } from '../street/kit';
import { area, poly } from './plan';
import { BROOKLYN } from './dumbo';
import { COAST } from './riverwalk';
import type { Ctx } from './landmarks';

export const GOV = [[60, 1130], [150, 1060], [270, 1090], [330, 1200], [260, 1330], [110, 1370], [40, 1260]] as const;

export function shores({ G }: Ctx) {
  for (const [L, c] of [[COAST, '#7d7e80'], [BROOKLYN, '#7d7e80'], [GOV, '#5f7443']] as const) { G.poly(L === GOV ? 'lawn' : 'land', L, -0.2, hex(c)); L.forEach((a, i) => { const b = L[(i + 1) % L.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), s = Math.sign(area(poly(L))), f: Frame = s > 0 ? { x: b[0], y: 0, z: b[1], rx: (a[0] - b[0]) / l, rz: (a[1] - b[1]) / l } : { x: a[0], y: 0, z: a[1], rx: (b[0] - a[0]) / l, rz: (b[1] - a[1]) / l }; G.face('concrete', f, 0, -6, l, -0.2, 0, hex('#7f7a70')); }); }
}
