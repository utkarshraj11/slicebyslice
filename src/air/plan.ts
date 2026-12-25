/* The street plan of the map, in metres (x = east, z = south): real streets in their real order, distances shortened
   (1.3 km from 14th St to the Battery instead of 4.4, 1.1 km from 14th to 59th St instead of 3.6, Midwood just past
   Prospect Park), blocks and buildings at their true size. Each town (Manhattan, Hoboken, DUMBO, Midwood) is a convex polygon; every street cuts them in two, what is left between the streets are blocks, and blocks are cut into lots. */
import { rng } from '../street/kit';

/** A corner, and what the edge from it to the next corner is: 1 a street, 0 a party wall, 2 the back of a building. */
export interface V { x: number; z: number; s: number }
export type Poly = V[];
export interface Street { a: [number, number]; b: [number, number]; w: number; name: string }

export const poly = (p: readonly (readonly [number, number])[], s = 1): Poly => p.map(([x, z]) => ({ x, z, s }));
export const area = (p: Poly) => { let a = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; a += q.x * r.z - r.x * q.z; }); return a / 2; };
export const mid = (p: Poly) => { let x = 0, z = 0; for (const q of p) { x += q.x; z += q.z; } return { x: x / p.length, z: z / p.length }; };
/** The part of a polygon on the side of a line its normal points to; the new edge is of kind s. */
export function clip(p: Poly, x: number, z: number, nx: number, nz: number, s: number): Poly {
  const out: Poly = [], d = p.map(q => (q.x - x) * nx + (q.z - z) * nz);
  p.forEach((a, i) => {
    const j = (i + 1) % p.length, b = p[j], X = () => { const t = d[i] / (d[i] - d[j]); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; };
    if (d[i] >= 0) { out.push(a); if (d[j] < 0) out.push({ ...X(), s }); } else if (d[j] >= 0) out.push({ ...X(), s: a.s });
  });
  return out.filter((a, i) => { const b = out[(i + 1) % out.length]; return Math.hypot(b.x - a.x, b.z - a.z) > 0.05; });
}
/** Every edge moved d inwards (convex polygons). */
export function inset(p: Poly, d: number | ((s: number) => number)): Poly {
  let r = p;
  p.forEach((a, i) => { const b = p[(i + 1) % p.length], L = Math.hypot(b.x - a.x, b.z - a.z), k = typeof d === 'number' ? d : d(a.s); if (r.length > 2 && L > 0.05) r = clip(r, a.x - ((b.z - a.z) / L) * k, a.z + ((b.x - a.x) / L) * k, -(b.z - a.z) / L, (b.x - a.x) / L, a.s); });
  return r.length > 2 && area(r) > 1 ? r : [];
}
/** The polygon with every edge moved d outwards. */
export const grow = (p: Poly, d: number): Poly => p.map((b, i) => {
  const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length], n = (u: V, v: V) => { const l = Math.hypot(v.x - u.x, v.z - u.z); return [(v.z - u.z) / l, -(v.x - u.x) / l]; };
  const [x0, z0] = n(a, b), [x1, z1] = n(b, c), k = d / (1 + x0 * x1 + z0 * z1); return { x: b.x + (x0 + x1) * k, z: b.z + (z0 + z1) * k, s: b.s };
});
export const contains = (p: Poly, x: number, z: number) => p.every((a, i) => { const b = p[(i + 1) % p.length]; return (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x) >= 0; });

/* ---------- frames: a district's own street grid, turned from the island's ---------- */
/** A point `along` a street line and `out` to its left-hand (east) side. */
export interface Grid { x: number; z: number; dx: number; dz: number }
export const on = (g: Grid, along: number, out: number): [number, number] => [g.x + g.dx * along + g.dz * out, g.z + g.dz * along - g.dx * out];
const unit = (x: number, z: number, dx: number, dz: number): Grid => { const l = Math.hypot(dx, dz); return { x, z, dx: dx / l, dz: dz / l }; };

/** West Village: Bleecker St, origin where Christopher St crosses it. Lines run 22° off the avenues, as in life. */
export const VIL = unit(-161, -230, 0.3746, 0.9272);
/** Broadway and SoHo, origin at Wall St. */
export const BWY = unit(-13, 540, -0.312, 1);
/** The Brooklyn Bridge, from beside City Hall to DUMBO. */
export const BRIDGE = unit(84, 452, 1, -0.1);
/** Wall St from Broadway to the river (it runs downhill to the south-east). */
export const WALL = unit(-13, 540, 1, 0.25);

/** Hoboken: Washington St, origin where Newark St crosses it; along = south, out = toward the Hudson. */
export const HOB = unit(-935, -60, 0.09, 1);
/** Newport, Jersey City: the water's edge south of Hoboken's rail yard; along = south, out = toward the Hudson, so inland is below 0. */
export const NEW = unit(...on(HOB, 112, 152), -0.0905, 1);
/** DUMBO: Water St, origin at Old Fulton St; along = north-east, out = toward the East River. */
export const DUM = unit(707, 448, 0.797, -0.604);
/** Brooklyn Heights: the river's edge below the Promenade, from the ferry landing; along = south, out = inland, so the river is below 0. */
export const HTS = unit(...on(DUM, -92, 66), -0.323, 0.946);
/** Midwood: E 15th St, origin at Avenue J; along = south, out = east. */
export const MWD = unit(1290, 985, -0.3146, 0.949);
/** Grand Army Plaza, Brooklyn, looking down Prospect Park: along = south, toward Midwood; out = east. */
export const PRK = unit(975, 662, 0.697, 0.717);
/** Ocean Ave past the park's south-east corner, where it swings round Midwood's north side (along = east, out = north), and Flatbush Ave past Parkside Ave. */
export const OCEAN = unit(...on(MWD, -131.4, 0), 0.9807, 0.1945), FLATBUSH = unit(...on(PRK, 296, 118.6), 0.9948, -0.1);
/** The bend that takes Ocean Ave from there south past E 17th St: r = 55 is its middle, t goes from -0.12 to 1.57. */
export const bend = (r: number, t: number) => on(MWD, -96.1 - r * Math.cos(t), 161 + r * Math.sin(t));
/** A rectangle in a grid's own directions. */
export const ring = (x: number, z: number, r: number, n = 24, turn = 0): Poly => poly(Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + turn; return [x + Math.cos(a) * r, z + Math.sin(a) * r] as const; }));
export const oval = (x: number, z: number, a: number, b: number, turn = 0, n = 28) => poly(Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2, u = Math.cos(t) * a, v = Math.sin(t) * b; return [x + u * Math.cos(turn) - v * Math.sin(turn), z + u * Math.sin(turn) + v * Math.cos(turn)] as const; }));
export const rect = (g: Grid, a0: number, a1: number, o0: number, o1: number): Poly => { const p = poly([on(g, a0, o0), on(g, a1, o0), on(g, a1, o1), on(g, a0, o1)]); return area(p) > 0 ? p : [...p].reverse(); };

/* ---------- Manhattan ---------- */
export const ISLAND = poly([[-405, -2500], [440, -2500], [450, -150], [395, 100], [260, 370], [150, 570], [70, 690], [-40, 740], [-150, 690], [-250, 560], [-330, 360], [-385, 60]]);
export const SHORE = 58; // from the last blocks to the water's edge
/** Battery Park City: landfill west of West St, in three convex pieces. */
export const BPC = [poly([[-505, 236], [-392, 236], [-362, 372], [-500, 372]]), poly([[-500, 386], [-359, 386], [-318, 484], [-478, 512]]), poly([[-474, 526], [-312, 498], [-262, 580], [-352, 668], [-420, 612]])];

/** Lines the park's surroundings hang on: Flatbush Ave from the bridge to the plaza and from there down the park's east side, Prospect Park West, Eastern Parkway. */
const line = (p: [number, number], q: [number, number]) => unit(p[0], p[1], q[0] - p[0], q[1] - p[1]);
export const FLN = line(on(DUM, 250, -190), on(PRK, 0, 0)), FLS = line(on(PRK, 36, 17.2), on(PRK, 136, 56.2)), PPW = line(on(PRK, 32.8, -13.4), on(PRK, 125.8, -137.4)), EPK = line(on(PRK, 20, 30), on(PRK, 60, 230)), WASH = line(on(PRK, 50, 152), on(PRK, 190, 88));
/** A polygon with its corners given on a grid, [along, out]. */
export const plot = (g: Grid, c: [number, number][]): Poly => { const p = poly(c.map(q => on(g, ...q))); return area(p) > 0 ? p : p.reverse(); };

/** The towns across the rivers: only their blocks, the land around them is in city.ts. */
export const TOWNS = {
  hoboken: rect(HOB, -800, 7, -346, 117), newport: rect(NEW, 14, 318, -262, -50),
  dumbo: rect(DUM, -9.3, 378, -179, -5), heights: poly([on(HTS, 278, 34), on(HTS, -5, 34), on(DUM, -9.3, -5), on(DUM, -9.3, -187), on(HTS, 250, 146), on(HTS, 278, 110)]),
  slope: plot(PPW, [[-31.6, -89.8], [29.3, -7], [156, -7], [154, -170], [112, -228]]), downtown: plot(DUM, [[-250, -202], [217.6, -202], [143.1, -266], [-166, -266], [-230, -240]]),
  crown: plot(PRK, [[-108.6, 184.8], [-99, 256], [-70, 283], [-20, 293], [66, 306], [10.2, 41], [-12.9, 41]]), lefferts: plot(PRK, [[59, 160], [89, 315], [200, 300], [284, 285], [284, 124], [202, 92]]),
  ocean: plot(PRK, [[208, 74.5], [284, 74], [284, 104]]), windsor: plot(PRK, [[134, -160], [203, -88], [284, -81], [284, -252], [200, -286], [90, -264.5], [2, -244]]),
  // Midwood: between Caton Ave, which cuts the numbered streets at a slant as in life, Ocean Ave and the clouds; a strip on Coney Island Ave west of E 13th St; the Parade Ground between Caton Ave and the park, on the park's grid; the flats between Ocean and Flatbush Ave, and past Flatbush Ave
  midwood: [0.3, 0.75, 1.2].reduce((p, t) => { const c = bend(0, 0), q = bend(46, t); return clip(p, ...q, c[0] - q[0], c[1] - q[1], 1); }, clip(clip(clip(rect(MWD, -175, 190, -131, 207), ...on(PRK, 352, 0), PRK.dx, PRK.dz, 1), ...on(OCEAN, 0, -9), -OCEAN.dz, OCEAN.dx, 1), ...on(MWD, 110, 236), -MWD.dx * 0.8 - MWD.dz * 0.6, -MWD.dz * 0.8 + MWD.dx * 0.6, 1)),
  coney: rect(MWD, 9, 160, -181, -141),
  caton: clip(rect(PRK, 296, 342, -110, 59), ...on(MWD, -9, 0), -MWD.dx, -MWD.dz, 1),
  ditmas: poly(([[-162.9, -90.2], [-216.7, 30], [-222, 60], [-205, 150], [-170, 186], [-159.8, 154], [-129, -91.7], [-135.6, -104.3]] as [number, number][]).map(q => on(MWD, ...q))),
  flatbush: poly(([[-188.6, -76.8], [-271, -34], [-262, 0], [-229.5, 14.7]] as [number, number][]).map(q => on(MWD, ...q))),
};
export type Town = 'manhattan' | keyof typeof TOWNS;
export interface Block { p: Poly; zone: Zone; town: Town; name?: string }
export type Zone = 'village' | 'nyu' | 'soho' | 'tribeca' | 'les' | 'fidi' | 'chelsea' | 'midtown' | 'hoboken' | 'riverfront' | 'dumbo' | 'park' | 'site' | 'towers' | /** round Central Park, built by uptown.ts */ 'uptown';

export function plan() {
  let all: Poly[] = [ISLAND]; const streets: Street[] = [];
  /** Cut a street through every block whose middle passes the test. */
  const st = (name: string, w: number, p: [number, number], d: [number, number], where: (c: { x: number; z: number }) => boolean) => {
    const l = Math.hypot(d[0], d[1]), dx = d[0] / l, dz = d[1] / l, nx = -dz, nz = dx;
    all = all.flatMap(b => {
      if (!where(mid(b))) return [b];
      const L = clip(b, p[0] + (nx * w) / 2, p[1] + (nz * w) / 2, nx, nz, 1), R = clip(b, p[0] - (nx * w) / 2, p[1] - (nz * w) / 2, -nx, -nz, 1);
      const ok = [L, R].filter(q => q.length > 2 && area(q) > 60); if (L.length < 3 || R.length < 3) return ok;
      const t: number[] = []; b.forEach((q, i) => { const r = b[(i + 1) % b.length], a = (q.x - p[0]) * nx + (q.z - p[1]) * nz, c = (r.x - p[0]) * nx + (r.z - p[1]) * nz; if (a > 0 !== c > 0) { const k = a / (a - c); t.push((q.x + (r.x - q.x) * k - p[0]) * dx + (q.z + (r.z - q.z) * k - p[1]) * dz); } });
      if (t.length === 2) { t.sort((a, c) => a - c); streets.push({ a: [p[0] + dx * t[0], p[1] + dz * t[0]], b: [p[0] + dx * t[1], p[1] + dz * t[1]], w, name }); }
      return ok;
    });
  };
  const EW: [number, number] = [1, 0], NS: [number, number] = [0, 1], B: [number, number] = [BWY.dx, BWY.dz], X: [number, number] = [BWY.dz, -BWY.dx], W: [number, number] = [WALL.dx, WALL.dz];
  const bx = (z: number) => BWY.x + ((z - BWY.z) * BWY.dx) / BWY.dz; // Broadway's x at z
  const houston = (x: number) => 185 + (x - 60) * 0.312, canal = (x: number) => 300 + (x - 50) * 0.15, chambers = (x: number) => 405 + (x - 20) * 0.25;

  st('14th St', 24, [0, -560], EW, () => true);
  st('State St', 18, [-40, 660], [1, 0.02], c => c.z > -560);
  st('Broadway', 18, [BWY.x, BWY.z], B, c => c.z > -560 && c.z < 660);
  st('Houston St', 26, [60, 185], X, c => c.z > -560);
  st('Canal St', 26, [50, 300], [1, 0.15], c => c.z > houston(c.x) && c.z < 660);
  st('Chambers St', 15, [20, 405], [1, 0.25], c => c.z > canal(c.x) && c.z < 660);
  // the way up to the Brooklyn Bridge
  st('Bridge approach', 30, [BRIDGE.x, BRIDGE.z], [BRIDGE.dx, BRIDGE.dz], c => c.z > canal(c.x) && c.z < 660 && c.x > 84);

  // West Village: Seventh Ave cuts straight through the tilted grid; Sixth Ave is its east edge
  const west = (c: { x: number; z: number }) => c.z > -560 && c.z < houston(c.x) && c.x < bx(c.z);
  st('Sixth Ave', 24, [29, 0], NS, west);
  st('W 13th St', 10, [0, -492], EW, west);
  st('W 12th St', 10, [0, -424], EW, west);
  const vil = (c: { x: number; z: number }) => west(c) && c.x < 17 && c.z > -424;
  st('Seventh Ave', 22, [-105, 0], NS, vil);
  const T: [number, number] = [VIL.dx, VIL.dz], U: [number, number] = [VIL.dz, -VIL.dx];
  for (const [o, n] of [[0, 'Bleecker St'], [-78, 'Bedford St'], [-154, 'Hudson St'], [-230, 'Washington St'], [76, 'W 4th St'], [150, 'Waverly Pl']] as const) st(n, o === 0 ? 10.5 : o === -154 ? 15 : 9.5, on(VIL, 0, o), T, vil);
  for (const [t, n] of [[-68, 'W 10th St'], [-136, 'Perry St'], [-204, 'W 11th St'], [0, 'Christopher St'], [68, 'Grove St'], [136, 'Barrow St'], [340, 'Carmine St'], [408, 'Downing St']] as const) st(n, t === 0 || t === 340 ? 11 : 9.5, on(VIL, t, 0), U, vil);
  // as in life Jones St runs from Bleecker to W 4th St only, opposite John's, and Morton St ends at Bleecker; John's block between them is the tip Seventh Ave cuts off
  const out = (c: { x: number; z: number }) => (c.x - VIL.x) * VIL.dz - (c.z - VIL.z) * VIL.dx;
  st('Jones St', 9.5, on(VIL, 237.2, 0), U, c => vil(c) && out(c) > 0 && out(c) < 76);
  st('Commerce St', 9.5, on(VIL, 204, 0), U, c => vil(c) && (c.x < -105 || out(c) > 76)); st('Morton St', 9.5, on(VIL, 272, 0), U, c => vil(c) && (out(c) < 0 || out(c) > 76));
  // north of the tilted grid, between W 14th and W 12th
  for (const x of [-105, -205, -300]) st('Eighth Ave', 18, [x, 0], NS, c => west(c) && c.x < 17 && c.z < -424);
  // Washington Square and the university, square to Sixth Ave
  const nyu = (c: { x: number; z: number }) => west(c) && c.x > 41;
  for (const [z, n] of [[-356, 'W 10th St'], [-288, 'W 8th St'], [-220, 'Waverly Pl'], [-98, 'W 4th St'], [-34, 'W 3rd St'], [32, 'Bleecker St'], [92, 'Prince St']] as const) st(n, 10.5, [0, z], EW, nyu);
  st('Fifth Ave', 18, [131, 0], NS, c => nyu(c) && (c.z < -220 || c.z > -98));
  st('MacDougal St', 10, [70, 0], NS, c => nyu(c) && c.z > -220 && c.z < -98);
  // the East Village and the Lower East Side
  const east = (c: { x: number; z: number }) => c.z > -560 && c.z < houston(c.x) && c.x > bx(c.z);
  for (const x of [262, 352]) st('Bowery', 22, [x, 0], NS, east);
  for (let z = -492; z < 260; z += 66) st('E 9th St', 10.5, [0, z], EW, east);

  // SoHo and what lies east of it: everything follows Broadway
  const soho = (c: { x: number; z: number }) => c.z > houston(c.x) && c.z < canal(c.x);
  for (const o of [-68, -134, -206, -280, -350, 66, 140, 214, 290]) st(o < 0 ? 'Greene St' : 'Lafayette St', o === -206 ? 16 : 10, on(BWY, 0, o), B, soho);
  for (const t of [62, 118]) st('Spring St', 10, [60 + BWY.dx * t, 185 + BWY.dz * t], [1, 0.27], soho);
  const tri = (c: { x: number; z: number }) => c.z > canal(c.x) && c.z < chambers(c.x);
  for (const o of [-72, -146, -222, -300, 74, 150, 226]) st('Church St', o === -72 ? 14 : 10, on(BWY, 0, o), B, tri);
  st('Franklin St', 10, [34, 352], [1, 0.2], tri);

  // the Financial District: Wall St's narrow streets; the World Trade Center and City Hall Park keep their large blocks
  const fidi = (c: { x: number; z: number }) => c.z > chambers(c.x) && c.z < 660;
  const wtc = (c: { x: number; z: number }) => c.x < bx(c.z) - 74, hall = (c: { x: number; z: number }) => c.x > bx(c.z) && c.z < 490 + (c.x - bx(490)) * 0.25 - 48;
  st('Church St', 15, on(BWY, 0, -76), B, c => fidi(c) && c.x < bx(c.z));
  st('Vesey St', 13, on(BWY, -126, 0), W, c => fidi(c) && c.x < bx(c.z));
  st('Liberty St', 13, on(BWY, -8, -76), W, c => fidi(c) && wtc(c));
  st('Rector St', 11, on(BWY, 52, -76), W, c => fidi(c) && wtc(c) && c.z > 530);
  st('Greenwich St', 13, on(BWY, 0, -150), B, c => fidi(c) && wtc(c) && (c.z > 530 || c.z < 400));
  for (const t of [-62, 40, 86]) st('Thames St', 10, on(BWY, t, 0), W, c => fidi(c) && c.x < bx(c.z) && !wtc(c));
  st('Fulton St', 13, on(BWY, -104, 0), W, c => fidi(c) && c.x > bx(c.z));
  st('Park Row', 15, on(BWY, 0, 86), B, c => fidi(c) && hall(c));
  st('Wall St', 12, on(BWY, 0, 0), W, c => fidi(c) && c.x > bx(c.z) && c.z > 440);
  const wst = (c: { x: number; z: number }) => fidi(c) && c.x > bx(c.z) && !hall(c);
  st('Nassau St', 10, on(BWY, 0, 46), B, wst);
  for (const t of [-54, 46, 88]) st('Pine St', 10, on(BWY, t, 0), W, c => wst(c) && (t !== 46 || c.x > 0));
  st('Water St', 14, on(BWY, 0, 148), B, wst);
  st('William St', 10, on(BWY, 0, 84), B, c => wst(c) && c.z < 540 + (c.x + 13) * 0.25);
  st('Hanover St', 9, on(WALL, 86, 0), B, c => { const x = c.x - WALL.x, z = c.z - WALL.z, s = x * WALL.dz - z * WALL.dx; return wst(c) && s < 0 && s > -45 && x > 50; }); // between 55 and 63 Wall St

  // Chelsea and Midtown: 14th, 17th, 20th, 23rd, 28th, 31st, 34th, 36th, 38th, 40th, 42nd, 45th, 48th, 52nd, 55th, 57th, 59th St
  const north = (c: { z: number }) => c.z < -560;
  st('59th St', 20, [0, -1648], EW, north); st('110th St', 20, [0, -2350], EW, c => c.z < -1648);
  const cpark = (c: { x: number; z: number }) => c.z < -1648 && c.z > -2350 && c.x > -205 && c.x < 131;
  for (const [x, up] of [[-205, 'Central Park West'], [131, 'Avenue'], [-300, 'Avenue'], [232, 'Avenue'], [338, 'Park Ave']] as const) { st('Avenue', 24, [x, 0], NS, c => north(c) && c.z > -1648); st(up, 24, [x, 0], NS, c => c.z < -1648); }
  for (const x of [-105, 29]) st('Avenue', 24, [x, 0], NS, c => north(c) && !cpark(c));
  for (let i = 1; i < 28; i++) if (i !== 16 && i !== 26) st('St', [3, 6, 10, 15].includes(i) ? 20 : 11, [0, -560 - i * 68], EW, c => north(c) && !cpark(c) && (i !== 18 || c.x > -300)); // Lincoln Center lies across the 18th
  // Broadway slants from Herald Square through Times Square to Columbus Circle
  st('Broadway', 17, [29, -968], [-134, -340], c => c.z < -968 && c.z > -1308 && c.x > -105 && c.x < 29); st('Broadway', 17, [-105, -1308], [-100, -340], c => c.z < -1308 && c.z > -1648 && c.x > -205 && c.x < -105);

  const zone = (c: { x: number; z: number }): Zone => {
    if (c.z > 660) return 'park';
    if (c.z < -560) return c.z < -2400 && Math.round(c.x / 100) % 2 ? 'towers' : c.z < -2350 ? 'les' : c.z < -1648 ? 'uptown' : c.z < -900 ? 'midtown' : 'chelsea';
    if (c.z < houston(c.x)) return c.x < 17 ? 'village' : c.x < bx(c.z) ? 'nyu' : 'les';
    if (c.z < canal(c.x)) return c.x < bx(c.z) + 60 ? 'soho' : 'les';
    if (c.z < chambers(c.x)) return c.x < bx(c.z) + 60 ? 'tribeca' : 'les';
    return 'fidi';
  };
  const blocks: Block[] = all.map(p => ({ p, zone: zone(mid(p)), town: 'manhattan' }));
  /** A town on a grid g: streets along it at the `outs`, across it at the `alongs`; [metres, width, name]. */
  const town = (t: keyof typeof TOWNS, g: Grid, outs: [number, number, string][], alongs: [number, number, string][], kind: (a: number, o: number) => Zone) => {
    all = [TOWNS[t]]; for (const [o, w, n] of outs) st(n, w, on(g, 0, o), [g.dx, g.dz], () => true); for (const [a, w, n] of alongs) st(n, w, on(g, a, 0), [g.dz, -g.dx], () => true);
    for (const p of all) { const c = mid(p), x = c.x - g.x, z = c.z - g.z; blocks.push({ p, town: t, zone: kind(x * g.dx + z * g.dz, x * g.dz - z * g.dx) }); }
  };
  town('hoboken', HOB, [[0, 24, 'Washington St'], [62, 12, 'Hudson St'], [-72, 11, 'Bloomfield St'], [-140, 11, 'Garden St'], [-208, 12, 'Willow Ave'], [-280, 12, 'Monroe St']],
    [[0, 13, 'Newark St'], [-70, 13, '1st St'], [-170, 12, '4th St'], [-270, 12, '5th St'], [-370, 12, '6th St'], [-470, 12, '7th St'], [-570, 12, '8th St'], [-664.5, 8, '11th St'], [-675.5, 8, '11th St'], [-770, 14, '14th St']], (a, o) => (o > 62 && a < -66 ? 'site' : 'hoboken')); // hoboken.ts fills the blocks east of Hudson St; 11th St is two halves with a planted strip between
  { // Newport is built by hand (newport.ts), so no ordinary lots; most of its streets stop at Washington Blvd or at the park
    const S: [number, number] = [NEW.dx, NEW.dz], E: [number, number] = [NEW.dz, -NEW.dx], A = (c: { x: number; z: number }) => (c.x - NEW.x) * NEW.dx + (c.z - NEW.z) * NEW.dz, O = (c: { x: number; z: number }) => (c.x - NEW.x) * NEW.dz - (c.z - NEW.z) * NEW.dx;
    all = [TOWNS.newport]; st('Washington Blvd', 18, on(NEW, 0, -172), S, () => true); st('Newport Pkwy', 15, on(NEW, 171, 0), E, () => true);
    st('Park Lane South', 8, on(NEW, 66, 0), E, c => O(c) > -172 && A(c) < 171); st('14th St', 8, on(NEW, 66, 0), E, c => O(c) < -172 && A(c) < 171); st('Park Lane North', 7, on(NEW, 30.5, 0), E, c => O(c) > -172 && A(c) < 66);
    st('River Dr', 8, on(NEW, 0, -79), S, c => O(c) > -172 && A(c) > 66); st('North Blvd', 8, on(NEW, 0, -108), S, c => O(c) > -172 && O(c) < -79 && A(c) > 66 && A(c) < 171);
    st('Town Square Pl', 8, on(NEW, 250, 0), E, c => O(c) > -172 && O(c) < -79 && A(c) > 171); st('Mall Dr East', 8, on(NEW, 0, -218), S, c => O(c) < -172 && A(c) > 171);
    for (const p of all) blocks.push({ p, town: 'newport', zone: 'site' }); streets.push({ a: on(NEW, 9, -270), b: on(NEW, 9, -56), w: 10, name: '18th St' }); }
  { // DUMBO and Brooklyn Heights, in pieces: the elevated highway (dumbo.ts) runs between them, south of York St. Dock and Main St end at Front St; no blocks on the park's side of Water St before Main, nor where the two bridges come down at Sands St
    const D: [number, number] = [DUM.dx, DUM.dz], X: [number, number] = [DUM.dz, -DUM.dx], S: [number, number] = [HTS.dx, HTS.dz], I: [number, number] = [HTS.dz, -HTS.dx], A = (c: { x: number; z: number }) => (c.x - DUM.x) * DUM.dx + (c.z - DUM.z) * DUM.dz, O = (c: { x: number; z: number }) => (c.x - DUM.x) * DUM.dz - (c.z - DUM.z) * DUM.dx, any = () => true;
    const put = (t: Town, kind: (a: number, o: number) => Zone) => { for (const p of all) blocks.push({ p, town: t, zone: kind(A(mid(p)), O(mid(p))) }); };
    all = [rect(DUM, -9.3, 378, -103, 32.5), rect(DUM, -9.3, 43, -179, -141), poly([on(DUM, 67, -141), on(DUM, 255, -141), on(DUM, 237, -179), on(DUM, 67, -179)]), poly([on(DUM, 289, -141), on(DUM, 378, -141), on(DUM, 378, -179), on(DUM, 272, -179)])];
    st('Water St', 10, on(DUM, 0, 0), D, c => O(c) > -113); st('Front St', 10, on(DUM, 0, -62), D, c => O(c) > -113 && O(c) < 0);
    st('Old Fulton St', 18, on(DUM, 0, 0), X, any); st('Washington St', 9, on(DUM, 165, 0), X, any); st('Pearl St', 9, on(DUM, 300, 0), X, any); st('Jay St', 9, on(DUM, 346, 0), X, any);
    st('Main St', 9, on(DUM, 124, 0), X, c => O(c) > -57 && A(c) > 9 && A(c) < 160); st('Dock St', 9, on(DUM, 70, 0), X, c => O(c) > -57 && O(c) < 0 && A(c) > 9 && A(c) < 119); st('Cadman Plaza East', 9, on(DUM, 86, 0), X, c => O(c) < -113 && A(c) > 9 && A(c) < 160);
    all = all.filter(p => O(mid(p)) < 0 || A(mid(p)) > 124); put('dumbo', (a, o) => (o < -113 && a > 9 && a < 81 ? 'site' : 'dumbo'));
    for (const [o, a0, a1, n] of [[-108, -9, 378, 'York St'], [37, 128, 378, 'Plymouth St']] as const) streets.push({ a: on(DUM, a0, o), b: on(DUM, a1, o), w: 10, name: n });
    // the Heights past the highway: brownstone rows; before it the warehouses round the foot of Old Fulton St
    all = [poly([on(HTS, 278, 52), on(HTS, 168, 52), on(HTS, 132.5, 80), on(HTS, 132.5, 158.5), on(HTS, 250, 158.5), on(HTS, 278, 120)]), poly([on(HTS, 124, 167.5), on(DUM, -9.3, -142), on(DUM, -9.3, -187), on(HTS, 207, 167.5)])];
    for (const [e, n] of [[70, 'Columbia Heights'], [114, 'Willow St'], [212, 'Henry St']] as const) st(n, 9, on(HTS, 0, e), S, any); for (const [t, n] of [[163, 'Cranberry St'], [201, 'Orange St'], [241, 'Pineapple St']] as const) st(n, 9, on(HTS, t, 0), I, any);
    streets.push({ a: on(HTS, 126, 163), b: on(HTS, 246, 163), w: 9, name: 'Hicks St' }, { a: on(HTS, 128, 84), b: on(HTS, 128, 163), w: 9, name: 'Middagh St' }, { a: on(HTS, -4, 29), b: on(HTS, 280, 29), w: 10, name: 'Furman St' }); put('heights', () => 'hoboken');
    all = [poly([on(HTS, 105, 34), on(HTS, -5, 34), on(DUM, -9.3, -5), on(DUM, -9.3, -115), on(DUM, -65, -115), on(DUM, -104, -90)])]; st('Columbia Heights', 9, on(HTS, 0, 72), S, any); st('Vine St', 9, on(HTS, 66, 0), I, any); st('Everit St', 9, on(HTS, 0, 124), S, any); put('heights', () => 'hoboken'); }
  { // between DUMBO and Midwood everything is built by hand (prospect.ts): these are its streets, in their real order and on their real side
    const cut = (t: Town, L: [name: string, w: number, g: Grid, across: 0 | 1, at: number, from?: number, to?: number][]) => { all = [TOWNS[t as keyof typeof TOWNS]];
      for (const [n, w, g, x, v, from = -999, to = 999] of L) st(n, w, x ? on(g, v, 0) : on(g, 0, v), x ? [g.dz, -g.dx] : [g.dx, g.dz], c => { const dx = c.x - g.x, dz = c.z - g.z, q = x ? dx * g.dz - dz * g.dx : dx * g.dx + dz * g.dz; return q > from && q < to; });
      for (const p of all) blocks.push({ p, town: t, zone: 'site' }); };
    cut('downtown', [['Court St', 11, DUM, 1, -5], ['Adams St', 16, DUM, 1, 57], ['Fulton St', 11, DUM, 0, -234.5, 60], ['Montague St', 9, DUM, 0, -234.5, -999, -5], ['Smith St', 10, DUM, 1, 128], ['Clinton St', 9, DUM, 1, -72], ['Henry St', 9, DUM, 1, -140], ['Hicks St', 9, DUM, 1, -205]]);
    cut('crown', [['Fulton St', 11, DUM, 0, -234.5], ['Atlantic Ave', 14, DUM, 0, -273], ['Ashland Pl', 9, DUM, 1, 212, -273, -234], ['St Felix St', 9, DUM, 1, 274, -273], ['Vanderbilt Ave', 12, PRK, 0, 122, -45], ['Washington Ave', 12, PRK, 0, 160, -45], ['Classon Ave', 10, PRK, 0, 216, -45], ['St Johns Pl', 9, EPK, 0, 42, 95]]);
    cut('slope', [['8th Ave', 13, PPW, 0, -66], ['7th Ave', 13, PPW, 0, -128], ['6th Ave', 11, PPW, 0, -190], ['Union St', 10, PPW, 1, 40], ['3rd St', 10, PPW, 1, 78], ['9th St', 12, PPW, 1, 117], ['St Johns Pl', 9, PPW, 1, 2, -999, -70]]);
    cut('windsor', [['Prospect Park West', 11, PPW, 0, 0], ['10th Ave', 9, PPW, 0, 62], ['11th Ave', 9, PPW, 0, 124], ['8th Ave', 11, PPW, 0, -66], ['Windsor Pl', 9, PPW, 1, 208], ['Prospect Ave', 11, PPW, 1, 247], ['Seeley St', 9, PPW, 1, 286], ['Vanderbilt St', 9, PPW, 1, 325]]);
    cut('lefferts', [['Empire Blvd', 16, line(on(PRK, 184, 80), on(PRK, 196, 300)), 0, 0], ['President St', 9, EPK, 0, -52, -999, 999], ['Montgomery St', 10, line(on(PRK, 140, 150), on(PRK, 156, 300)), 0, 0], ['Lincoln Rd', 9, PRK, 1, 239], ['Franklin Ave', 11, PRK, 0, 214, 0, 186], ['Bedford Ave', 11, PRK, 0, 268, 0, 186], ['Bedford Ave', 11, PRK, 0, 178, 186], ['Rogers Ave', 11, PRK, 0, 238, 186]]);
    cut('ocean', [['Lincoln Rd', 9, PRK, 1, 239]]);
    for (const [n, w, g, a0, a1, o] of [['Flatbush Ave', 24, FLN, 6, 184, 0], ['Flatbush Ave', 18, FLS, 4, 279, 0], ['Prospect Park West', 13, PPW, 8, 150, 0], ['Eastern Pkwy', 23, EPK, -4, 280, 0], ['Washington Ave', 14, WASH, 8, 145, 0]] as [string, number, Grid, number, number, number][]) streets.push({ a: on(g, a0, o), b: on(g, a1, o), w, name: n });
    for (const [n, w, a, b] of [['Tillary St', 12, on(DUM, -255, -196), on(DUM, -5, -196)], ['Tillary St', 23, on(DUM, -5, -190.5), on(DUM, 378, -190.5)], ['Atlantic Ave', 14, on(DUM, -164, -273), on(DUM, 146, -273)], ['Ocean Ave', 14, on(PRK, 190, 66), on(PRK, 296, 66)], ['Parkside Ave', 12, on(PRK, 290, -250), on(PRK, 290, 282)], ['Prospect Park Southwest', 13, on(PRK, 141, -134.5), on(PRK, 197, -80.5)], ['Prospect Park Southwest', 13, on(PRK, 203, -80), on(PRK, 279, -73.5)], ['15th St', 11, on(PPW, 163, -14), on(PPW, 163, -176)]] as [string, number, [number, number], [number, number]][]) streets.push({ a, b, w, name: n });
  }
  town('coney', MWD, [], [[95, 14, 'Avenue K']], () => 'site');
  town('caton', PRK, [[30, 8, 'Parade Place']], [], (_, o) => (o < 30 ? 'park' : 'site'));
  town('ditmas', OCEAN, [], [[-38, 10, 'E 21st St'], [72, 10, 'Campus Rd']], () => 'site'); town('flatbush', FLATBUSH, [], [], () => 'site');
  { // midwood.ts builds every house here; the avenues are cut first, so that they carry the traffic; E 16th St stops at Avenue K, where the playing field starts
    const A = (c: { x: number; z: number }) => (c.x - MWD.x) * MWD.dx + (c.z - MWD.z) * MWD.dz; all = [TOWNS.midwood]; for (const [a, w, n] of [[0, 18, 'Avenue J'], [-90, 12, 'Avenue I'], [95, 14, 'Avenue K']] as const) st(n, w, on(MWD, a, 0), [MWD.dz, -MWD.dx], () => true);
    for (const [o, n] of [[-68, 'E 14th St'], [0, 'E 15th St'], [84, 'E 16th St'], [152, 'E 17th St']] as const) st(n, 10, on(MWD, 0, o), [MWD.dx, MWD.dz], c => o !== 84 || A(c) < 95);
    for (const p of all) blocks.push({ p, town: 'midwood', zone: 'site' });
    for (const b of blocks.filter(q => q.town === 'midwood' || q.town === 'ditmas')) { const east = clip(b.p, ...on(MWD, 0, 60), MWD.dz, -MWD.dx, 2), west = clip(b.p, ...on(MWD, 0, 36), -MWD.dz, MWD.dx, 2); b.p = west.length > 2 ? west : east; if (west.length > 2 && east.length > 2) blocks.push({ ...b, p: east }); } // the Brighton Line runs between
    for (const [g, a0, o0, a1, o1, w, name] of [[PRK, 347, -48, 347, 76, 10, 'Caton Ave'], [MWD, 14, -136, 160, -136, 10, 'E 13th St'], [MWD, 0, -181, 0, -131, 18, 'Avenue J'], [MWD, 20, -190, 160, -190, 18, 'Coney Island Ave'], [PRK, 296, 66, 316, 66, 14, 'Ocean Ave'], [OCEAN, -90, 0, 152, 0, 18, 'Ocean Ave'], [MWD, -92, 216, 150, 216, 18, 'Ocean Ave'], [FLATBUSH, 0, 0, 150, 0, 18, 'Flatbush Ave']] as const) streets.push({ a: on(g, a0, o0), b: on(g, a1, o1), w, name }); }
  { const a = on(DUM, -96, 0), b = on(DUM, 378, 0); streets.push({ a, b, w: 10, name: 'Water St' }); } // in one piece, so that it carries traffic
  // the open spaces: whichever block holds the point
  const mark = (x: number, z: number, zone: Zone, name: string) => { const b = blocks.find(q => contains(q.p, x, z)); if (!b) throw new Error(`no block at ${name}`); b.zone = zone; b.name = name; };
  mark(131, -160, 'park', 'washington'); mark(...on(VIL, 372, 20), 'park', 'demo'); mark(70, 0, 'park', 'courts');
  mark(...on(DUM, -106, -72), 'park', 'dogs'); mark(...on(DUM, -75, -106), 'park', 'dogs');
  mark(0, -2000, 'park', 'central'); mark(...on(NEW, 48, -100), 'park', 'green');
  for (const [a, o, n] of [[-220, -174, 'church'], [-220, 90, 'stevens'], [-320, 90, 'campus'], [-420, 90, 'campus'], [-520, 90, 'campus'], [-620, 90, 'elysian'], [-220, -244, 'grace'], [-320, -244, 'innocents'], [-620, -244, 'columbus'], [-720, -244, 'northwest'], [-35, -316, 'southwest'], [-120, -316, 'gardens'], [-220, -316, 'ballfield'], [-320, -316, 'gardens']] as const) mark(...on(HOB, a, o), 'park', n);
  mark(...on(BWY, -160, 40), 'park', 'cityhall'); mark(...on(BWY, -66, -160), 'site', 'wtc');
  for (const [x, z] of [[400, -330], [400, -60], [390, 30], [330, 300], [300, 340]] as const) { const b = blocks.find(q => contains(q.p, x, z) && area(q.p) > 1500); if (b) b.zone = 'towers'; }
  return { blocks, streets };
}

/* ---------- lots ---------- */
/** Cut a block into rows of lots along its long side; `lot` = widths, `deep` = how far buildings reach back (the rest is yard). */
export function lots(b: Poly, lot: [number, number], deep: [number, number], R: () => number): { p: Poly; yard?: Poly }[] {
  let L = 0, ux = 1, uz = 0; b.forEach((a, i) => { const c = b[(i + 1) % b.length], l = Math.hypot(c.x - a.x, c.z - a.z); if (l > L) { L = l; ux = (c.x - a.x) / l; uz = (c.z - a.z) / l; } });
  const ext = (p: Poly, x: number, z: number) => { const d = p.map(q => q.x * x + q.z * z); return [Math.min(...d), Math.max(...d)]; };
  const [v0, v1] = ext(b, -uz, ux), W = v1 - v0, out: { p: Poly; yard?: Poly }[] = [];
  const rows = W > lot[1] * 1.7 && W > 26 ? [clip(b, -uz * (v0 + v1) / 2, ux * (v0 + v1) / 2, uz, -ux, 0), clip(b, -uz * (v0 + v1) / 2, ux * (v0 + v1) / 2, -uz, ux, 0)] : [b];
  rows.forEach((row, r) => {
    if (row.length < 3) return;
    const [t0, t1] = ext(row, ux, uz); let t = t0; const cuts: number[] = [];
    while (t1 - t > lot[0] * 1.6) { let w = lot[0] + R() * (lot[1] - lot[0]); if (t1 - t - w < lot[0] * 0.8) w = (t1 - t) / 2 > lot[0] * 0.7 ? (t1 - t) / 2 : t1 - t; t += w; if (t1 - t > 1) cuts.push(t); else break; }
    let rest = row;
    for (const c of [...cuts, Infinity]) {
      const piece = c === Infinity ? rest : clip(rest, ux * c, uz * c, -ux, -uz, 0); if (c !== Infinity) rest = clip(rest, ux * c, uz * c, ux, uz, 0);
      if (piece.length < 3 || area(piece) < 25) continue;
      const D = deep[0] + R() * (deep[1] - deep[0]), corner = piece.filter(q => q.s).length > 1;
      if (rows.length === 2 && !corner && W / 2 - D > 3) {
        const k = r === 0 ? v0 + D : v1 - D, sx = r === 0 ? uz : -uz, sz = r === 0 ? -ux : ux; // the building keeps to its own street
        const p = clip(piece, -uz * k, ux * k, sx, sz, 2), yard = clip(piece, -uz * k, ux * k, -sx, -sz, 0);
        if (p.length > 2 && area(p) > 25) out.push({ p, yard: yard.length > 2 ? yard : undefined });
      } else out.push({ p: piece });
    }
  });
  return out;
}

export const randomFor = (p: Poly, salt = 0) => { const c = mid(p); return rng(Math.round(c.x * 13 + c.z * 7919) + salt * 101); };
