/* What people know Midtown's west side by, in the same simple models as landmarks.ts: no brand names, no copies of public
   artworks. Brooklyn: dumbo.ts, prospect.ts, midwood.ts. New Jersey: hoboken.ts, newport.ts, riverwalk.ts. */
import { at, hex, rng, type Frame } from '../street/kit';
import { contains, grow, inset, oval, poly, ring } from './plan';
import { roof, solid, strip, tall, tower, wallOf, walls } from './city';
import { props } from './props';
import type { Ctx } from './landmarks';

const E = (x0: number, x1: number, z0: number, z1: number) => poly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
const CIRCLE = { x: -205, z: -1648 };
const P = {
  hearst: E(-272, -220, -1567, -1521), twins: E(-285, -234, -1707, -1662), terminal: E(-284, -220, -1227, -1181), circle: ring(CIRCLE.x, CIRCLE.z, 27, 12),
};
/** Ground the ordinary buildings leave free. */
export const SITES = () => Object.values(P);

export function towns(k: Ctx) {
  const { U, G, S, tree, bush } = k, R = rng(91), LAWN = hex('#5d7440'), PAVE = hex('#b9b3a8'), white = hex('#e9e6dd'), ink = hex('#2c2f33');
  const { wood } = props(k, R);

  /* ---------- Midtown's west side ---------- */
  { // a glass tower braced in triangles on an old stone base (Eighth Ave at 57th St)
    const h = tall(182), q = inset(P.hearst, 5), g = hex('#8fa8b4'), st = hex('#cfd6d8'); tower(U, P.hearst, 22, 1, hex('#d2c6ac'), R); walls(U, q, 21, h, 'tower', 0, g, 6); roof(U, q, h, hex('#9aa3a6'));
    q.forEach((_, i) => { const [f, L] = wallOf(q, i), n = Math.round(L / 10.5), w = L / n; for (let y = 22, r = 0; y < h - 3; y += 13, r++) { const t = Math.min(h, y + 13), x0 = r % 2 ? -0.5 : 0; for (let j = 0; j <= n; j++) for (const e of [-0.5, 0.5]) { const a = (j + (r % 2 ? 0.5 : 0)) * w, b = a + e * w; if (Math.min(a, b) < -0.1 || Math.max(a, b) > L + 0.1) continue; U.tube('steel', at(f, a, y, 0.25), at(f, b, t, 0.25), 0.5, 0.5, 4, st); } U.box('steel', f, 0, t - 0.35, 0, L, t + 0.35, 0.5, st, false); void x0; } }); }
  { // twin glass towers over a curved arcade, on the circle
    const g = hex('#7f98a6'); tower(U, P.twins, 30, 0, g, R); for (const [z0, z1] of [[-1705, -1688], [-1681, -1664]]) { const q = tower(U, E(-280, -250, z0, z1), tall(229), 0, g, R, [[0.9, 1.5]], 28); void q; } }
  { // the bus terminal: brown brick behind steel trusses
    const c = hex('#7a5a48'); solid(U, 'brick', P.terminal, 0, 24, c, hex('#8d8a85')); P.terminal.forEach((_, i) => { const [f, L] = wallOf(P.terminal, i), n = Math.round(L / 9); for (const y of [5, 14, 23]) U.box('matte', f, 0, y, 0.2, L, y + 1, 1.1, hex('#5c4a40'), false); for (let j = 0; j < n; j++) for (const e of [0, 1]) U.tube('matte', at(f, ((j + e) * L) / n, 6, 0.7), at(f, ((j + 1 - e) * L) / n, 23, 0.7), 0.35, 0.35, 4, hex('#5c4a40')); }); }
  { // Columbus Circle: a ring of road round a column
    const { x, z } = CIRCLE; roof(G, ring(x, z, 27, 36), 0.18, hex('#77787a'), 'road'); roof(G, ring(x, z, 15, 32), 0.3, PAVE, 'pave'); roof(G, ring(x, z, 9.5, 28), 0.34, LAWN, 'lawn'); roof(G, ring(x, z, 5, 24), 0.38, PAVE, 'pave'); U.box('granite', { x, y: 0, z, rx: 1, rz: 0 }, -2, 0, -2, 2, 4, 2, white); U.lathe('granite', x, 4, z, [[0.9, 0], [0.7, 14], [1.1, 14.4], [1.1, 15]], 12, white); U.lathe('trim', x, 19, z, [[0.6, 0], [0.5, 1.6], [0.2, 2.6]], 8, white); for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283; tree(x + Math.cos(a) * 12.3, z + Math.sin(a) * 12.3, 0.5); } }
  { // Times Square: walls of light where Broadway crosses Seventh Ave (invented pictures)
    const art = [0, 1, 2, 3, 4, 5].map(i => S.draw(256, 160, g => {
      const pal = [['#d9473a', '#ffd9a0', '#7a1420'], ['#1f6fd1', '#e8f4ff', '#0a2a5a'], ['#f2b81c', '#2a1a08', '#fff3cf'], ['#12a37a', '#e9fff4', '#07463a'], ['#8a3bd1', '#ffe0f4', '#30104f'], ['#f4f4ef', '#d9473a', '#23282b']][i], t = g.createLinearGradient(0, 0, 256, 160); t.addColorStop(0, pal[0]); t.addColorStop(1, i === 5 ? pal[0] : pal[2]); g.fillStyle = t; g.fillRect(0, 0, 256, 160); g.fillStyle = pal[1];
      if (i === 0 || i === 5) { g.beginPath(); g.moveTo(60, 34); g.lineTo(196, 34); g.lineTo(128, 146); g.fill(); g.fillStyle = i ? '#f2c96b' : '#d9473a'; for (const [x, y] of [[104, 60], [146, 66], [126, 98]]) { g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); } } // a slice
      else if (i === 1) for (let j = 0; j < 5; j++) { g.globalAlpha = 0.25 + j * 0.16; g.beginPath(); g.arc(128, 80, 74 - j * 14, 0, 7); g.fill(); }
      else if (i === 2) for (let j = 0; j < 8; j++) g.fillRect(16 + j * 29, 130 - ((j * 53) % 90), 18, 16 + ((j * 53) % 90));
      else if (i === 3) for (let j = -4; j < 9; j++) { g.beginPath(); g.moveTo(j * 34, 160); g.lineTo(j * 34 + 17, 160); g.lineTo(j * 34 + 97, 0); g.lineTo(j * 34 + 80, 0); g.fill(); }
      else { g.font = '800 92px Fraunces, serif'; g.textAlign = 'center'; g.fillText('NYC', 128, 112); } })); let n = 0;
    const board = (x: number, z: number, e: number, w: number, y: number, h: number) => { const f: Frame = { x, y: 0, z, rx: 0, rz: -e }; U.box('matte', f, -w / 2 - 0.3, y - 0.3, -1.4, w / 2 + 0.3, y + h + 0.3, 0, ink); S.face(U, f, -w / 2, y, w / 2, y + h, 0.05, art[n++ % 6], 'signLit', 1.5); };
    for (const [z0, z1] of [[-1301, -1252], [-1369, -1315], [-1437, -1383]]) for (let z = z0 + 7; z < z1 - 5; z += 15) { let y = 7; for (let i = 0; i < 3; i++) { const h = 6 + R() * 8; board(-118.9, z + 1, 1, 9 + R() * 4, y, h); y += h + 1.5; } const bx = z > -1308 ? 29 - (134 * (-968 - z)) / 340 + 10.5 : -91; if (R() < 0.85) { y = 7; for (let i = 0; i < 3; i++) { const h = 6 + R() * 7; board(bx, z + 1, -1, 9 + R() * 4, y, h); y += h + 1.5; } } } }
  { // Central Park
    const p = k.blocks.find(b => b.name === 'central')!.p, lake = oval(-40, -2010, 62, 34, 0.5), pond = oval(78, -1712, 30, 17, -0.5), meadow = oval(-110, -1820, 58, 66), great = oval(-30, -2180, 60, 48), pool = oval(-20, -2290, 80, 26); for (const q of [meadow, great]) roof(G, q, 0.22, hex('#7f9a52'), 'lawn'); for (const q of [lake, pond, pool]) { roof(G, grow(q, 2.5), 0.23, hex('#8a8168'), 'pave'); roof(G, q, 0.3, hex('#4f6f74'), 'glassy'); }
    const loop: [number, number][] = [[-160, -1680], [-60, -1690], [40, -1740], [92, -1820], [96, -2000], [88, -2160], [70, -2325], [-90, -2325], [-165, -2200], [-168, -2000], [-172, -1800], [-160, -1680]], walk: [number, number][] = [[20, -1735], [-10, -1960], [40, -2070], [-150, -2090]]; for (const [l, w] of [[loop, 8], [walk, 5]] as const) for (let i = 0; i < l.length - 1; i++) strip(G, 'pave', l[i], l[i + 1], w, 0.27, hex('#9c968a'));
    const by = (x: number, z: number) => [lake, pond, pool, meadow, great].some(q => contains(q, x, z)) || [loop, walk].some(l => l.some((a, i) => { const b = l[i + 1]; if (!b) return false; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / L; return t > -4 && t < L + 4 && Math.abs((x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0])) / L < 7; }));
    wood(inset(p, 5), 2600, (x, z, s) => (z > -1760 && x < -60 ? tree(x, z, s) : bush(x, z, s + 0.15)), by, 0.75); }

}
