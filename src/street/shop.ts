/* Inside Joe's, laid out after photos of the real shop: a standing area with framed photos and green marble ledges, a
   tiled counter with a glass case across the room, the kitchen behind it. Built in the shopfront's own frame: x along the
   front, y up from the shop floor, z out to the street (the room runs back to z = D). Pictures are generic drawings, and
   the menu carries no prices on purpose. */
import * as THREE from 'three';
import { Batch, KERB, at, hex, patch, rng, shade, sub, type Col, type Frame, type V3 } from './kit';
import { Signs, type Uv } from './signs';

const H = 2.83, D = -8.5, Z0 = -0.3, COUNTER = -4.6; // ceiling, back wall, shopfront, front of the counter
const black = hex('#1d1c1d'), steel = hex('#b9bbbd'), white = hex('#f1efe9'), green = hex('#2b5546'), cream = hex('#efebe2');

/** The shop's own materials; street.ts lights everything marked `inside` from a capture of the room instead of the sky. */
export function wares(art: THREE.Texture) {
  const std = (roughness: number, o: THREE.MeshStandardMaterialParameters = {}) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, envMapIntensity: 0.2, ...o }); m.userData = { inside: true }; return m; };
  const M = {
    wall: std(0.85), tile: std(0.18), floor: std(0.45), tin: std(0.5), marble: std(0.12), matte: std(0.75), gloss: std(0.25), food: std(0.42, { map: art }), art: std(0.3, { map: art }),
    steel: std(0.46, { metalness: 0.8 }), kraft: std(0.9),
    neon: new THREE.MeshBasicMaterial({ map: art, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  };
  M.neon.userData.noCast = true;
  patch(M.wall, 'diffuseColor.rgb*=mix(.84,1.05,fbm(vec2(vW.x+vW.z,vW.y)*1.3))*mix(.8,1.,smoothstep(.1,.7,vW.y))*mix(1.,.88,smoothstep(2.4,3.,vW.y));');
  patch(M.tile, `vec2 q=vec2(abs(vWN.z)>.5?vW.x:vW.z,vW.y)/.152;vec2 e=abs(fract(q)-.5);float g=smoothstep(.465,.485,max(e.x,e.y));
    diffuseColor.rgb*=mix(.93,1.03,h21(floor(q)))*mix(1.,.5,g)*mix(.86,1.03,fbm(vec2(vW.x+vW.z,vW.y)*.9));`, 'vec2 q=abs(fract(vec2(abs(vWN.z)>.5?vW.x:vW.z,vW.y)/.152)-.5);roughnessFactor=mix(.16,.9,step(.47,max(q.x,q.y)));');
  patch(M.floor, `vec2 q=vW.xz/vec2(.2,.1);q.x+=.5*mod(floor(q.y),2.);vec2 e=abs(fract(q)-.5)*vec2(.2,.1),m=vec2(.1,.05)-e;float j=min(m.x,m.y);
    float worn=fbm(vW.xz*1.1);diffuseColor.rgb*=mix(.7,1.3,h21(floor(q)))*mix(.7,1.25,worn)*mix(.4,1.,smoothstep(.002,.005,j));`, 'roughnessFactor=mix(.3,.75,fbm(vW.xz*2.3));');
  patch(M.marble, 'vec2 p=vec2(vW.x+vW.y,vW.z-vW.y);float v=abs(fbm(p*5.+fbm(p*3.)*3.)-.5);diffuseColor.rgb*=mix(.55,1.6,fbm(p*22.));diffuseColor.rgb+=vec3(.12,.16,.13)*(1.-smoothstep(.0,.012,v))*fbm(p*9.+4.);');
  patch(M.steel, 'diffuseColor.rgb*=mix(.8,1.06,fbm(vec2(vW.x+vW.z,vW.y)*2.2));', 'roughnessFactor*=mix(.7,1.6,fbm(vec2(vW.x+vW.z,vW.y*6.)*3.));');
  patch(M.kraft, 'diffuseColor.rgb*=mix(.88,1.05,fbm(vec2(vW.x+vW.z,vW.y)*7.));');
  // pressed tin: a round-cornered frame and a petalled rosette (mitred squares line up from tile to tile into false seams)
  patch(M.tin, 'vec2 q=abs(fract(vW.xz/.61)-.5);float m=max(q.x,q.y);diffuseColor.rgb*=mix(.6,1.,smoothstep(0.,.012,.5-m))*mix(.88,1.04,fbm(vW.xz*1.4));', '', s => {
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `{vec2 q=fract(vW.xz/.61)-.5,e=max(abs(q)-.2,0.);float m=length(e),r=length(q),a=atan(q.y,q.x);
      vec2 f=sign(q)*e/max(m,1e-4),c=q/max(r,1e-4);
      vec2 n=f*.42*(smoothstep(.27,.255,m)*smoothstep(.215,.23,m)-smoothstep(.2,.185,m)*smoothstep(.145,.16,m));
      n+=c*.42*(smoothstep(.19,.175,r)*smoothstep(.14,.155,r)-smoothstep(.05,.035,r)*smoothstep(.01,.02,r));
      n+=vec2(-c.y,c.x)*.3*sin(a*8.)*smoothstep(.14,.12,r)*smoothstep(.045,.07,r);
      normal=normalize(normal+mat3(viewMatrix)*vec3(n.x,0.,n.y));}`); });
  return M;
}

/** What pizzerias have in common: frames, shakers, plates, pies, boxes, chairs, tables, lamps. Placed in the shop's frame g, pictures drawn on P. */
export function fittings(I: Batch, P: Signs, g: Frame, R: () => number) {
  let pies: Uv[] | undefined;
  /** The pictures of the pies: cheese, pepperoni, fresh mozzarella, a Sicilian tray. */
  const bake = () => (pies ??= [0, 1, 2, 3].map(k => P.draw(k === 3 ? 340 : 380, 380 - (k === 3 ? 120 : 0), c => pizza(c, k))));
  const lathe = (m: string, x: number, y: number, z: number, prof: [number, number][], n: number, c: Col, b = I) => { const p = at(g, x, y, z); b.lathe(m, p[0], p[1], p[2], prof, n, c); };
  const bar = (m: string, a: V3, b: V3, r: number, c: Col, n = 6) => I.tube(m, at(g, ...a), at(g, ...b), r, r, n, c);
  const pic = (s: Frame, x: number, y: number, pw: number, ph: number, uv: Uv, wood: Col, mat = 0.02) => { I.box('gloss', s, x, y, 0, x + pw, y + ph, 0.025, wood); I.face('matte', s, x + 0.014, y + 0.014, x + pw - 0.014, y + ph - 0.014, 0.0255, hex('#e9e5da')); P.face(I, s, x + 0.014 + mat, y + 0.014 + mat, x + pw - 0.014 - mat, y + ph - 0.014 - mat, 0.0262, uv, 'art', 0.95); };
  const jar = (x: number, y: number, zz: number, c: string, h = 0.13) => { lathe('gloss', x, y, zz, [[0.032, 0], [0.034, 0.01], [0.034, h * 0.72]], 12, hex(c)); lathe('gloss', x, y + h * 0.72, zz, [[0.033, 0], [0.03, h * 0.12], [0.036, h * 0.12], [0.036, h * 0.3], [0, h * 0.32]], 12, hex('#b3231d')); };
  const shakers = (x: number, y: number, zz: number, along = 0) => ['#d9c98f', '#8f3a1c', '#5d6a38'].forEach((c, i) => jar(x + (along ? i * 0.085 : (i % 2) * 0.06), y, zz + (along ? (i % 2) * 0.02 : i * 0.085), c, 0.15 - i * 0.012));
  const napkins = (x: number, y: number, zz: number, turn: number) => { const n = sub(g, x, y, zz, turn); I.box('steel', n, -0.06, 0, -0.09, 0.06, 0.17, 0.09, hex('#77787a')); I.face('matte', n, -0.04, 0.025, 0.04, 0.145, 0.0905, hex('#f0ece2')); };
  const plate = (x: number, y: number, zz: number, slice = false) => { lathe('matte', x, y, zz, [[0.075, 0], [0.117, 0.014], [0.115, 0.016], [0.075, 0.004], [0, 0.004]], 20, hex('#e9e6de')); if (slice) pie(x, y + 0.008, zz - 0.115, 0.215, pies![0], 1.18, 1.96); };
  /** A baked pie as a lumpy round sheet; a0..a1 is how much of it is left. */
  function pie(x: number, y: number, zz: number, r: number, uv: Uv, a0 = 0, a1 = Math.PI * 2) {
    const NA = Math.max(5, Math.round((a1 - a0) * 8)), rings = [0.012, 0.2, 0.4, 0.6, 0.78, 0.87, 0.92, 0.97, 1, 0.985], hh = [0.009, 0.01, 0.009, 0.01, 0.009, 0.012, 0.021, 0.02, 0.011, 0], rows: V3[][] = [], q: number[] = [];
    rings.forEach((k, i) => { const row: V3[] = []; for (let j = 0; j <= NA; j++) { const a = a0 + ((a1 - a0) * j) / NA, n = Math.sin(a * 5 + r * 90) * 0.5 + Math.sin(a * 11 + i * 1.7) * 0.5, e = r * k * (i > 5 ? 1 + n * 0.012 : 1); row.push(at(g, x + Math.cos(a) * e, y + hh[i] + (i && i < 9 ? n * 0.0025 : 0), zz + Math.sin(a) * e)); const t = Math.min(0.995, k) * 0.5; q.push(uv[0] + (uv[2] - uv[0]) * (0.5 + Math.cos(a) * t), uv[1] + (uv[3] - uv[1]) * (0.5 + Math.sin(a) * t)); } rows.push(row); });
    I.grid('food', rows, [1, 1, 1], true); const u = I.buf('food').u; u.splice(u.length - q.length, q.length, ...q);
  }
  const tray = (x: number, y: number, zz: number, r = 0.25) => lathe('steel', x, y, zz, [[r - 0.012, 0], [r + 0.004, 0.012], [r, 0.014], [r - 0.02, 0.003], [0, 0.003]], 28, hex('#8e9092'));
  const stack = (x: number, y: number, zz: number, n: number, r = 0.115) => { for (let i = 0; i < n; i++) lathe('matte', x + (R() - 0.5) * 0.006, y + i * 0.007, zz, [[r * 0.7, 0], [r, 0.011]], 18, i % 2 ? hex('#d8d4ca') : hex('#efece4')); lathe('matte', x, y, zz, [[r * 0.94, 0], [r * 0.94, n * 0.007 + 0.006]], 18, hex('#bdb8ac')); lathe('matte', x, y + n * 0.007 + 0.004, zz, [[r, 0.003], [r * 0.7, -0.008], [0, -0.008]], 18, hex('#efece4')); };
  const boxes = (x: number, y: number, zz: number, n: number, turn = 0, s = 0.46) => { for (let i = 0; i < n; i++) { const b = sub(g, x + (R() - 0.5) * 0.018, y + i * 0.047, zz + (R() - 0.5) * 0.018, turn + (R() - 0.5) * 0.06), h = s / 2; I.box('kraft', b, -h, 0.002, -h, h, 0.045, h, shade(hex('#d8d2c4'), 0.9 + R() * 0.14)); if (i % 3 === 0) I.box('kraft', b, -h - 0.001, 0.02, -h - 0.001, h + 0.001, 0.027, h + 0.001, hex('#b04a3c')); } };
  /** A flat board with round corners, centred on f. */
  const slab = (f: Frame, hw: number, hd: number, r: number, y0: number, y1: number, c: Col, edge: Col) => { const top: [number, number][] = [];
    for (const [u, v, a] of [[hw - r, r - hd, -Math.PI / 2], [hw - r, hd - r, 0], [r - hw, hd - r, Math.PI / 2], [r - hw, r - hd, Math.PI]]) for (let k = 0; k <= 5; k++) { const t = a + (k / 5) * (Math.PI / 2); top.push([u + Math.cos(t) * r, v + Math.sin(t) * r]); }
    I.poly('gloss', top.map(([u, v]) => { const p = at(f, u, 0, v); return [p[0], p[2]] as const; }), f.y + y1, c); top.forEach(([x, z], k) => { const [u, v] = top[(k + 1) % top.length]; I.quad('gloss', at(f, u, y0, v), at(f, x, y0, z), at(f, x, y1, z), at(f, u, y1, v), edge); }); };
  /** A black ladder-back chair with a wooden seat; its back is on the -z side before the turn. */
  const chair = (x: number, z: number, turn: number) => { const f = sub(g, x, 0, z, turn), iron = hex('#1a1819'), T4 = (a: V3, b: V3, r: number) => I.tube('gloss', at(f, ...a), at(f, ...b), r, r, 6, iron);
    for (const s of [-1, 1]) { T4([s * 0.18, 0, 0.19], [s * 0.17, 0.44, 0.17], 0.016); T4([s * 0.18, 0, -0.24], [s * 0.18, 0.46, -0.18], 0.017); T4([s * 0.18, 0.46, -0.18], [s * 0.175, 0.97, -0.27], 0.017); T4([s * 0.18, 0.16, 0.18], [s * 0.18, 0.16, -0.22], 0.009); }
    for (let i = 0; i < 4; i++) { const y = 0.56 + i * 0.115, z0 = -0.2 - i * 0.02; I.box('gloss', f, -0.175, y, z0 - 0.012, 0.175, y + 0.055, z0 + 0.008, iron); } slab(f, 0.205, 0.2, 0.06, 0.44, 0.475, hex('#7a4522'), hex('#4a2814')); };
  const BULB: Col[] = [[4.5, 0.25, 0.18], [0.3, 0.7, 5], [0.2, 3.2, 0.6], [4.6, 3, 0.35], [3.6, 3.2, 2.6]], string = (B: Batch, s: Frame, a: number, b: number, y: number, out: number) => { let p: V3 | null = null; const n = Math.round((b - a) / 0.11); for (let i = 0; i <= n; i++) { const q = at(s, a + ((b - a) * i) / n, y - Math.abs(Math.sin((i / n) * Math.PI * Math.round((b - a) / 0.8))) * 0.06, out); if (p) I.tube('matte', p, q, 0.0035, 0.0035, 4, hex('#1f3324')); if (i % 2) B.lathe('light', q[0], q[1] - 0.05, q[2], [[0, 0], [0.014, 0.014], [0.016, 0.03], [0.007, 0.046]], 7, BULB[((i - 1) / 2) % 5]); p = q; } };
  /** A white glass globe on a stem from the ceiling at h. The lamps go into the street's batch B: its `light` glows. */
  const globe = (B: Batch, x: number, y: number, z: number, h: number) => { bar('matte', [x, h, z], [x, y + 0.14, z], 0.008, hex('#1a1819')); const p = at(g, x, y, z), n = 9; B.lathe('light', p[0], p[1], p[2], Array.from({ length: n + 1 }, (_, i) => { const t = -Math.PI / 2 + (Math.PI * i) / n; return [Math.cos(t) * 0.145, Math.sin(t) * 0.145] as [number, number]; }), 20, [2.9, 2.35, 1.5]); };
  return { bake, lathe, bar, pic, jar, shakers, napkins, plate, pie, tray, stack, boxes, slab, chair, string, globe };
}

export function joesShop(B: Batch, _S: Signs, f: Frame, w: number, root: THREE.Object3D) {
  const P = new Signs(), I = new Batch({}), R = rng(75), g = sub(f, 0, KERB + 0.02, 0);
  /** Frames on the walls: x runs into the room on the left wall and toward the street on the right one, z out of the wall. */
  const left = sub(g, 0.008, 0, 0, Math.PI / 2), right = sub(g, w - 0.008, 0, D, -Math.PI / 2), rx = (z: number) => z - D;
  const { bake, lathe, bar, pic, shakers, napkins, plate, pie, tray, stack, boxes } = fittings(I, P, g, R);

  /* ---------- shell ---------- */
  I.quad('floor', at(g, 0, 0, Z0), at(g, w, 0, Z0), at(g, w, 0, D), at(g, 0, 0, D), hex('#5a3d31'));
  I.quad('tin', at(g, 0, H, D), at(g, w, H, D), at(g, w, H, 0), at(g, 0, H, 0), hex('#d6d4cd'));
  I.face('tile', g, 0, 0, w, H, D, white);
  const wall = (s: Frame, a: number, b: number) => { // painted, dark green below, a marble ledge between
    I.face('wall', s, a, 1.02, b, H, 0, cream); I.face('gloss', s, a, 0, b, 1.02, 0.012, green); I.box('gloss', s, a, 0, 0, b, 0.12, 0.03, shade(green, 0.6)); I.box('gloss', s, a, 1.0, 0, b, 1.06, 0.03, shade(green, 0.7));
    for (let x = a + 0.5; x < b - 0.2; x += 0.62) I.box('gloss', s, x, 0.12, 0, x + 0.035, 1.0, 0.024, shade(green, 0.8));
    I.box('wall', s, a, H - 0.09, 0, b, H, 0.06, hex('#cfc8b8'));
  };
  wall(left, 0, -COUNTER); wall(right, rx(-5.3), -D);
  I.face('tile', left, -COUNTER, 0, -D, H, 0, white); I.face('tile', right, 0, 0, rx(-5.3), H, 0, white);

  /* ---------- pictures ---------- */
  const snaps = Array.from({ length: 30 }, (_, i) => P.draw(150, 112, c => snapshot(c, i))), tall = Array.from({ length: 12 }, (_, i) => P.draw(100, 132, c => snapshot(c, i + 40, 100, 132)));
  const FR = [black, black, black, hex('#3b2217'), hex('#7a6a3f'), hex('#8d8d8b')], any = <T,>(a: readonly T[]) => a[Math.floor(R() * a.length)];
  const hang = (s: Frame, x0: number, x1: number, y0: number, y1: number, skip: [number, number, number, number][] = []) => { // a wall covered in frames, roughly in rows
    for (let y = y0; y < y1 - 0.2; y += 0.285) for (let x = x0 + R() * 0.05; x < x1 - 0.17;) {
      const up = R() < 0.35, pw = up ? 0.185 : 0.285, ph = up ? 0.245 : 0.215, yy = y + (R() - 0.5) * 0.022;
      if (x + pw <= x1 && !skip.some(k => x < k[2] && x + pw > k[0] && yy < k[3] && yy + ph > k[1])) pic(s, x, yy, pw, ph, any(up ? tall : snaps), any(FR), R() < 0.5 ? 0.018 : 0.004);
      x += pw + 0.03 + R() * 0.025; } };
  const collage = (s: Frame, x: number, y: number, nx: number, ny: number) => { const cw = 0.145, ch = 0.11, W = nx * cw + 0.07, V = ny * ch + 0.07; I.box('gloss', s, x, y, 0, x + W, y + V, 0.035, black); I.face('matte', s, x + 0.03, y + 0.03, x + W - 0.03, y + V - 0.03, 0.0355, hex('#26211d'));
    for (let i = 0; i < nx; i++) for (let k = 0; k < ny; k++) P.face(I, s, x + 0.036 + i * cw, y + 0.036 + k * ch, x + 0.034 + (i + 1) * cw, y + 0.034 + (k + 1) * ch, 0.036, any(snaps), 'art', 0.95); return [x - 0.02, y - 0.02, x + W + 0.02, y + V + 0.02] as [number, number, number, number]; };
  const poster = P.draw(720, 270, c => { c.fillStyle = '#efece3'; c.fillRect(0, 0, 720, 270); c.strokeStyle = '#a3241f'; c.lineWidth = 5; c.strokeRect(14, 14, 692, 242); c.textAlign = 'center'; c.fillStyle = '#1a1817'; c.font = '700 34px Fraunces, Georgia, serif'; c.fillText('GREENWICH VILLAGE', 360, 66); c.fillStyle = '#b3241f'; c.font = "800 92px 'DM Sans', Helvetica, sans-serif"; c.fillText("JOE'S PIZZA", 360, 158); c.fillStyle = '#1a1817'; c.font = "600 27px 'DM Sans', Helvetica, sans-serif"; c.fillText('FAMOUS SINCE 1975  ·  CARMINE STREET', 360, 212); });
  I.box('steel', left, 0.75, 1.93, 0, 2.55, 2.61, 0.03, steel); P.face(I, left, 0.78, 1.96, 2.52, 2.58, 0.031, poster, 'art');
  hang(left, 0.42, 3.5, 1.22, 2.65, [[0.72, 1.9, 2.58, 2.65]]);
  const z = rx(-3.5), big = [collage(right, z, 1.3, 4, 6), collage(right, z + 0.74, 1.3, 8, 6), collage(right, z + 2.06, 1.3, 4, 6)];
  hang(right, rx(-4.5), rx(-0.42), 1.22, 2.3, big);

  /* ---------- ledges, table, stools ---------- */
  const marble = hex('#33443c');
  I.box('marble', left, 0.45, 1.06, 0, 3.35, 1.1, 0.32, marble); I.box('marble', right, rx(-4.2), 1.06, 0, rx(-0.45), 1.1, 0.36, marble);
  for (const x of [0.9, 2.0, 3.1]) I.box('steel', left, x, 0.82, 0, x + 0.03, 1.06, 0.26, steel);
  for (const zz of [-3.9, -2.7, -1.5]) I.box('steel', right, rx(zz), 0.82, 0, rx(zz) + 0.03, 1.06, 0.3, steel);
  I.box('marble', g, 2.3, 1.02, -0.78, w - 0.12, 1.06, Z0 + 0.32, marble); // through the window, a ledge on both sides of it
  const stool = (x: number, zz: number, y = 0.74) => {
    lathe('gloss', x, y, zz, [[0.15, 0], [0.17, 0.015], [0.165, 0.055], [0.13, 0.075], [0, 0.078]], 18, hex('#19181a')); lathe('steel', x, y - 0.012, zz, [[0.172, 0], [0.174, 0.012], [0.172, 0.026]], 18, steel);
    for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.7, c = Math.cos(a), s = Math.sin(a); bar('steel', [x + c * 0.12, y, zz + s * 0.12], [x + c * 0.2, 0, zz + s * 0.2], 0.011, hex('#3a3a3c')); }
    const p = at(g, x, 0.26, zz); I.lathe('steel', p[0], p[1], p[2], [[0.168, -0.008], [0.18, 0], [0.168, 0.008]], 18, hex('#3a3a3c')); };
  for (const zz of [-1.2, -2.05, -3.0, -3.85]) stool(w - 0.62, zz); stool(3.1, -1.02); stool(4.15, -1.0); stool(3.5, -3.02, 0.66);
  lathe('marble', 3.55, 0.98, -2.35, [[0.02, 0], [0.4, 0], [0.42, 0.015], [0.42, 0.035], [0.4, 0.045], [0, 0.045]], 36, marble); lathe('iron_', 3.55, 0, -2.35, [[0.27, 0], [0.26, 0.03], [0.05, 0.07], [0.035, 0.12], [0.035, 0.98]], 18, black);
  shakers(3.62, 1.025, -2.52); napkins(3.42, 1.025, -2.44, 0.5);
  shakers(w - 0.2, 1.1, -2.6); napkins(w - 0.2, 1.1, -1.62, -Math.PI / 2); napkins(0.17, 1.1, -1.5, Math.PI / 2); shakers(0.12, 1.1, -2.4); shakers(4.6, 1.06, -0.55, 1); napkins(3.6, 1.06, -0.6, Math.PI);

  /* ---------- the counter: black and white tiles, steel top, a glass case of pies ---------- */
  const cz = COUNTER, bk = cz - 0.85, cx = w - 0.92;
  I.box('gloss', g, 0, 0, bk, cx, 0.93, cz - 0.012, black); I.box('gloss', g, 0, 0, cz - 0.06, cx, 0.1, cz + 0.004, hex('#0c0c0c'));
  for (let r = 0; r < 3; r++) for (let i = 0; i * 0.265 < cx - 0.01; i++) { const x0 = i * 0.265, x1 = Math.min(cx, x0 + 0.265), k = (i + r) % 2; I.box('gloss', g, x0 + 0.003, 0.103 + r * 0.265, cz - 0.012, x1 - 0.003, 0.365 + r * 0.265, cz, k ? hex('#dcd7ca') : hex('#101211'), false); }
  I.box('steel', g, -0.0, 0.905, bk - 0.02, cx + 0.03, 0.95, cz + 0.05, steel);
  const c0 = 0.78, c1 = 3.72, zf = cz - 0.02, zb = bk + 0.1, top = 1.36; // the case, clear of the drinks cooler
  for (const x of [c0, (c0 + c1) / 2, c1]) { I.box('steel', g, x - 0.018, 0.95, zf - 0.03, x + 0.018, top, zf, hex('#55565a')); I.box('steel', g, x - 0.015, 0.95, zb, x + 0.015, top, zb + 0.03, hex('#55565a')); }
  B.quad('glass', at(g, c0, 0.95, zf), at(g, c1, 0.95, zf), at(g, c1, top, zf), at(g, c0, top, zf), [1, 1, 1]); for (const x of [c0, c1]) B.quad('glass', at(g, x, 0.95, x === c0 ? zb : zf), at(g, x, 0.95, x === c0 ? zf : zb), at(g, x, top, x === c0 ? zf : zb), at(g, x, top, x === c0 ? zb : zf), [1, 1, 1]);
  I.box('steel', g, c0 - 0.03, top, zb - 0.02, c1 + 0.03, top + 0.03, zf + 0.02, steel); B.box('light', g, c0 + 0.06, top - 0.02, zf - 0.1, c1 - 0.06, top - 0.002, zf - 0.06, [3.2, 2.3, 1.3]);
  const pies = bake();
  plate(3.72, 1.03, -2.2, true); plate(w - 0.18, 1.105, -3.35, true);
  const stand = (x: number, y: number, zz: number, k: number, a0 = 0, a1 = Math.PI * 2) => { for (const a of [0.6, 2.7, 4.8]) bar('steel', [x + Math.cos(a) * 0.17, 0.95, zz + Math.sin(a) * 0.17], [x + Math.cos(a) * 0.17, y, zz + Math.sin(a) * 0.17], 0.006, steel); tray(x, y, zz); pie(x, y + 0.006, zz, 0.228, pies[k], a0, a1); };
  tray(1.06, 0.952, zf - 0.28); pie(1.06, 0.958, zf - 0.28, 0.228, pies[0], 0.8, 5.5); stand(1.52, 1.07, zf - 0.42, 2); tray(1.78, 0.952, zf - 0.26); pie(1.78, 0.958, zf - 0.26, 0.228, pies[1], 0.4, 6.68);
  tray(2.52, 0.952, zf - 0.27); pie(2.52, 0.958, zf - 0.27, 0.228, pies[0]); stand(2.92, 1.07, zf - 0.43, 1, 1.6, 6.3);
  I.box('steel', g, 3.1, 0.952, zf - 0.42, 3.62, 0.965, zf - 0.06, hex('#3c3a38')); I.box('kraft', g, 3.12, 0.965, zf - 0.4, 3.6, 0.99, zf - 0.08, hex('#a5662c')); I.quad('food', at(g, 3.125, 0.992, zf - 0.085), at(g, 3.595, 0.992, zf - 0.085), at(g, 3.595, 0.992, zf - 0.395), at(g, 3.125, 0.992, zf - 0.395), [1, 1, 1], [pies[3][0], pies[3][1], pies[3][2], pies[3][1], pies[3][2], pies[3][3], pies[3][0], pies[3][3]]);
  stack(1.0, top + 0.03, zf - 0.3, 9); stack(1.28, top + 0.03, zf - 0.34, 14); stack(2.6, top + 0.03, zf - 0.3, 6); stack(3.05, top + 0.03, zf - 0.34, 11, 0.09);
  for (const x of [1.75, 1.9]) { lathe('matte', x, top + 0.03, zf - 0.3, [[0.036, 0], [0.047, 0.13]], 14, hex('#e8e4da')); for (let i = 0; i < 9; i++) { const a = i * 0.7; bar('matte', [x + Math.cos(a) * 0.02, top + 0.05, zf - 0.3 + Math.sin(a) * 0.02], [x + Math.cos(a) * 0.045, top + 0.25, zf - 0.3 + Math.sin(a) * 0.045], 0.003, i % 2 ? hex('#efece6') : hex('#c43a30'), 4); } }
  // till, card reader, tip jar at the pay end
  { const t = sub(g, 4.05, 0.95, zf - 0.42); I.box('matte', t, -0.17, 0, -0.18, 0.17, 0.1, 0.16, hex('#1c1c1e')); I.box('matte', t, -0.15, 0.13, -0.02, 0.15, 0.36, 0.01, hex('#232326')); I.box('matte', t, -0.03, 0.1, -0.04, 0.03, 0.2, -0.02, black); }
  I.box('gloss', g, 4.33, 0.95, zf - 0.22, 4.41, 0.97, zf - 0.06, hex('#202123')); lathe('gloss', 4.52, 0.95, zf - 0.2, [[0.05, 0], [0.055, 0.02], [0.055, 0.13], [0.045, 0.14]], 14, hex('#8fa39c')); shakers(3.86, 0.95, zf - 0.12, 1);
  // staff side: a tiled pier with the menu, a louvred door, the wall over the counter
  I.box('tile', g, cx - 0.74, 0, bk - 0.62, cx + 0.02, H, bk - 0.5, white); I.box('wall', g, cx + 0.02, 0, bk + 0.08, w, H, bk + 0.18, cream);
  { const d = sub(g, cx + 0.09, 0, bk + 0.18), c = hex('#d9d2c1'); I.box('matte', d, 0, 0, 0, 0.74, 2.06, 0.015, shade(c, 0.45)); for (const [a, b, c2, e] of [[0, 0, 0.07, 2.06], [0.67, 0, 0.74, 2.06], [0, 0, 0.74, 0.14], [0, 1.0, 0.74, 1.09], [0, 1.98, 0.74, 2.06]] as const) I.box('matte', d, a, b, 0, c2, e, 0.045, c); for (let y = 0.16; y < 1.96; y += 0.052) if (Math.abs(y - 1.02) > 0.055) I.quad('matte', at(d, 0.07, y, 0.04), at(d, 0.67, y, 0.04), at(d, 0.67, y + 0.046, 0.016), at(d, 0.07, y + 0.046, 0.016), c); lathe('steel', cx + 0.2, 1.0, bk + 0.24, [[0.02, -0.02], [0.028, 0], [0.02, 0.02]], 10, steel); }
  const menu = P.draw(440, 580, c => { c.fillStyle = '#ece6d6'; c.fillRect(0, 0, 440, 580); c.fillStyle = '#b8241f'; c.fillRect(0, 0, 440, 128); c.textAlign = 'center'; c.fillStyle = '#f6efe0'; c.font = "800 66px 'DM Sans', Helvetica, sans-serif"; c.fillText("Joe's PIZZA", 220, 88); c.fillStyle = '#1d1a18'; c.font = "700 21px 'DM Sans', Helvetica, sans-serif"; c.fillText('FAMOUS SINCE 1975', 220, 164); c.textAlign = 'left'; c.font = "700 31px 'DM Sans', Helvetica, sans-serif"; ['SLICE', 'SICILIAN', 'FRESH MOZZ.', 'SLICE ONE TOPPING', 'LARGE CHEESE', 'PIE ONE TOPPING', 'SODA'].forEach((t, i) => { c.fillStyle = '#b8241f'; c.beginPath(); c.arc(42, 212 + i * 52, 6, 0, 7); c.fill(); c.fillStyle = '#1d1a18'; c.fillText(t, 64, 223 + i * 52); }); });
  { const m = sub(g, cx - 0.69, 0, bk - 0.47); I.box('matte', m, 0, 1.42, -0.01, 0.66, 2.3, 0.004, hex('#bdb6a6')); P.face(I, m, 0, 1.42, 0.66, 2.3, 0.006, menu, 'art'); for (const x of [0.05, 0.61]) I.tube('matte', at(m, x, 2.3, 0), at(m, 0.33, 2.62, 0), 0.003, 0.003, 4, black); }
  const band = -5.02; I.box('wall', g, 0, 2.2, band - 0.1, cx + 0.02, H, band, hex('#d9d6cd'));
  { const o = P.draw(200, 150, c => { c.fillStyle = '#d9d6cd'; c.fillRect(0, 0, 200, 150); c.fillStyle = '#1b1c1e'; c.beginPath(); c.ellipse(100, 75, 98, 73, 0, 0, 7); c.fill(); c.strokeStyle = '#d8d4c8'; c.lineWidth = 4; c.beginPath(); c.ellipse(100, 75, 88, 63, 0, 0, 7); c.stroke(); c.fillStyle = '#eee9dc'; c.textAlign = 'center'; c.font = "800 38px 'DM Sans', Helvetica, sans-serif"; c.fillText('ORDER', 100, 72); c.fillText('HERE', 100, 110); }); P.face(I, g, 2.15, 2.28, 2.71, 2.7, band + 0.004, o, 'art', 0.95); }
  for (const x of [0.95, 1.75, 2.95, 3.75]) { bar('matte', [x, H, cz - 0.28], [x, 2.14, cz - 0.28], 0.007, black); lathe('gloss', x, 2.02, cz - 0.28, [[0.058, 0], [0.05, 0.06], [0.03, 0.09], [0.02, 0.15]], 16, black); lathe('light', x, 1.9, cz - 0.28, [[0.05, 0], [0.061, 0.035]], 16, [1.5, 0.42, 0.06], B); lathe('light', x, 1.935, cz - 0.28, [[0.061, 0], [0.057, 0.085]], 16, [0.75, 0.03, 0.012], B); }

  /* ---------- drinks cooler, boxes, bin ---------- */
  { const c = sub(g, 0.72, 0, -3.62, Math.PI / 2), W = 0.86, T = 1.86;
    I.box('gloss', c, 0, 0, -0.72, 0.04, T, 0, black); I.box('gloss', c, W - 0.04, 0, -0.72, W, T, 0, black); I.box('gloss', c, 0, T - 0.2, -0.72, W, T, 0, black); I.box('gloss', c, 0, 0, -0.72, W, 0.2, 0, black); I.face('matte', c, 0.04, 0.2, W - 0.04, T - 0.2, -0.6, hex('#d9dedf')); I.quad('matte', at(c, 0.041, 0.2, 0), at(c, 0.041, 0.2, -0.6), at(c, 0.041, T - 0.2, -0.6), at(c, 0.041, T - 0.2, 0), hex('#cfd5d7')); I.quad('matte', at(c, W - 0.041, 0.2, -0.6), at(c, W - 0.041, 0.2, 0), at(c, W - 0.041, T - 0.2, 0), at(c, W - 0.041, T - 0.2, -0.6), hex('#cfd5d7'));
    B.box('light', c, 0.055, 0.25, -0.05, 0.075, T - 0.25, -0.03, [2.3, 2.7, 3]); B.box('light', c, W - 0.075, 0.25, -0.05, W - 0.055, T - 0.25, -0.03, [2.3, 2.7, 3]);
    P.face(I, c, 0.05, T - 0.18, W - 0.05, T - 0.03, 0.002, P.draw(380, 74, k => { k.fillStyle = '#1b4a86'; k.fillRect(0, 0, 380, 74); k.fillStyle = '#eef3f6'; k.textAlign = 'center'; k.font = "800 42px 'DM Sans', Helvetica, sans-serif"; k.fillText('COLD DRINKS', 190, 52); }), 'art');
    const SODA = ['#7d1712', '#3a120c', '#c65a14', '#c8b52a', '#2f7d3c', '#a9c7cf', '#5b1420'];
    for (let r = 0; r < 5; r++) { const y = 0.24 + r * 0.275; I.box('steel', c, 0.04, y - 0.012, -0.58, W - 0.04, y, -0.06, hex('#8d9092')); for (let i = 0; i < 9; i++) for (let k = 0; k < 2; k++) { const p = at(c, 0.115 + i * 0.079, y, -0.12 - k * 0.1), col = hex(SODA[(Math.floor(i / 2) + r * 2) % 7]); I.lathe('gloss', p[0], p[1], p[2], r < 3 ? [[0.031, 0], [0.032, 0.12], [0.03, 0.15], [0.012, 0.2], [0.012, 0.215]] : [[0.031, 0], [0.032, 0.115], [0.026, 0.122], [0, 0.122]], 8, r < 3 ? col : shade(col, 1.2)); if (r < 3) { I.lathe('gloss', p[0], p[1] + 0.06, p[2], [[0.033, 0], [0.033, 0.055]], 8, hex(i % 4 < 2 ? '#c9c3b4' : '#a32a22')); I.lathe('gloss', p[0], p[1] + 0.213, p[2], [[0.014, 0], [0.014, 0.014], [0, 0.015]], 8, hex('#b22a20')); } } }
    B.face('glass', c, 0.04, 0.2, W - 0.04, T - 0.2, 0, [1, 1, 1]); I.box('steel', c, W - 0.09, 0.8, 0.0, W - 0.065, 1.35, 0.045, steel);
     }
  boxes(0.33, 1.87, -4.08, 13);
  { const b = sub(g, 0.02, 0, -0.95, Math.PI / 2); I.box('gloss', b, 0, 0, 0, 0.46, 0.86, 0.4, hex('#20211f')); I.box('steel', b, 0.05, 0.6, 0.39, 0.41, 0.78, 0.405, hex('#77787a')); I.box('matte', b, 0.02, 0.86, 0.03, 0.44, 0.9, 0.37, hex('#7a1f1b')); I.box('matte', b, 0.02, 0.9, 0.03, 0.43, 0.93, 0.37, hex('#7a1f1b')); }

  /* ---------- kitchen ---------- */
  const oven = (x0: number, y: number) => { const x1 = x0 + 1.95, zz = D + 1.05; I.box('steel', g, x0, y, D + 0.05, x1, y + 0.62, zz, hex('#8f9193')); I.box('steel', g, x0 + 0.1, y + 0.16, zz, x1 - 0.42, y + 0.46, zz + 0.03, hex('#5a5a5a')); I.box('matte', g, x0 + 0.1, y + 0.462, zz, x1 - 0.42, y + 0.472, zz + 0.02, black); bar('steel', [x0 + 0.2, y + 0.42, zz + 0.075], [x1 - 0.52, y + 0.42, zz + 0.075], 0.013, hex('#d5d5d2'), 8); for (const x of [x0 + 0.25, x1 - 0.57]) bar('steel', [x, y + 0.42, zz + 0.02], [x, y + 0.42, zz + 0.075], 0.01, steel);
    for (let i = 0; i < 6; i++) I.box('matte', g, x0 + 0.12, y + 0.05 + i * 0.014, zz, x1 - 0.44, y + 0.056 + i * 0.014, zz + 0.006, black); for (const dy of [0.2, 0.34]) { const p = at(g, x1 - 0.22, y + dy, zz), q = at(g, x1 - 0.22, y + dy, zz + 0.04); I.tube('matte', p, q, 0.034, 0.028, 12, black); I.tube('matte', q, at(g, x1 - 0.22, y + dy, zz + 0.041), 0.028, 0, 12, hex('#c4c2ba')); } B.box('light', g, x0 + 0.12, y + 0.455, zz + 0.001, x1 - 0.44, y + 0.461, zz + 0.006, [2.6, 0.8, 0.2]); };
  for (const x of [1.95, 3.75]) for (const zz of [D + 0.15, D + 0.95]) I.box('matte', g, x, 0, zz, x + 0.07, 0.32, zz + 0.07, black); oven(1.92, 0.32); oven(1.92, 0.96); boxes(2.3, 1.59, D + 0.5, 4); boxes(2.85, 1.59, D + 0.5, 2);
  { const a = 1.7, b = 4.05, zz = D + 1.45, y = 2.02; I.quad('steel', at(g, a, y, zz), at(g, b, y, zz), at(g, b - 0.25, H, zz - 0.5), at(g, a + 0.25, H, zz - 0.5), hex('#8c8e90')); I.box('steel', g, a, y - 0.13, D + 0.02, b, y, zz, hex('#9b9d9f')); for (const [p, q] of [[a, 1], [b, -1]] as const) { const v: [V3, V3, V3, V3] = [at(g, p, y, D), at(g, p, y, zz), at(g, p + q * 0.25, H, zz - 0.5), at(g, p + q * 0.25, H, D)]; q > 0 ? I.quad('steel', ...v, hex('#8c8e90')) : I.quad('steel', v[1], v[0], v[3], v[2], hex('#8c8e90')); } B.box('light', g, 2.3, y - 0.145, D + 0.7, 3.4, y - 0.13, D + 0.8, [2.4, 2, 1.4]); }
  // prep table, sauce and cheese, shelves of boxes down the left wall, peels, ticket rail
  I.box('steel', g, 0.03, 0.86, -8.2, 0.78, 0.9, -5.75, steel); for (const zz of [-8.1, -7, -5.85]) for (const x of [0.07, 0.7]) bar('steel', [x, 0, zz], [x, 0.86, zz], 0.02, steel); I.box('steel', g, 0.05, 0.22, -8.2, 0.76, 0.24, -5.75, hex('#8b8d8f'));
  for (const [zz, c] of [[-6.1, '#a02c14'], [-6.45, '#e6d9b0'], [-6.8, '#e6d9b0']] as const) { lathe('steel', 0.45, 0.9, zz, [[0.13, 0], [0.15, 0.16], [0.155, 0.16]], 18, steel); lathe('matte', 0.45, 1.03, zz, [[0.146, 0], [0.08, 0.015], [0, 0.02]], 18, hex(c)); }
  lathe('matte', 0.42, 0.9, -7.35, [[0.2, 0], [0.19, 0.012], [0, 0.016]], 22, hex('#e7dcc0')); boxes(0.4, 0.25, -6.2, 9); boxes(0.4, 0.25, -6.9, 11); lathe('matte', 0.4, 0.24, -7.7, [[0.18, 0], [0.2, 0.05], [0.2, 0.5], [0.17, 0.56], [0, 0.56]], 16, hex('#cfcabd'));
  for (const y of [1.34, 1.86]) { I.box('steel', g, 0.02, y, -8.2, 0.52, y + 0.02, -5.7, hex('#8b8d8f')); for (let i = 0; i < 5; i++) boxes(0.27, y + 0.02, -5.96 - i * 0.49, y < 1.5 ? 6 + ((i * 3) % 4) : 8 + ((i * 5) % 6), 0, 0.45); } for (const zz of [-5.75, -8.15]) bar('steel', [0.5, 0.9, zz], [0.5, 2.5, zz], 0.014, steel);
  for (const [x, c] of [[0.98, '#a87b4a'], [1.36, '#9d9fa1']] as const) { const p = sub(g, x, 0, D + 0.03), m = c === '#a87b4a' ? 'matte' : 'steel'; I.box(m, p, -0.14, 1.75, 0, 0.14, 2.1, 0.012, hex(c)); I.box(m, p, -0.1, 1.68, 0, 0.1, 1.75, 0.012, hex(c)); I.tube('matte', at(p, 0, 1.7, 0.01), at(p, 0, 0.55, 0.01), 0.015, 0.015, 8, hex('#a87b4a')); }
  I.box('steel', g, 4.72, 0, D + 0.05, 5.5, 1.95, D + 0.85, hex('#a4a6a8')); I.box('matte', g, 5.1, 0.1, D + 0.85, 5.115, 1.9, D + 0.853, black); for (const x of [5.03, 5.15]) I.box('steel', g, x, 0.9, D + 0.85, x + 0.03, 1.35, D + 0.9, steel); // the big refrigerator
  I.quad('floor', at(g, 0, 0.004, bk), at(g, w, 0.004, bk), at(g, w, 0.004, D), at(g, 0, 0.004, D), hex('#4a3a33'));

  /* ---------- overhead: lights, string lights, stained glass, air conditioner, clock ---------- */
  for (const [x, zz] of [[1.5, -6.4], [3.3, -6.4]]) { B.box('light', g, x - 0.6, H - 0.02, zz - 0.15, x + 0.6, H - 0.005, zz + 0.15, [1.9, 1.8, 1.55]); I.box('matte', g, x - 0.63, H - 0.015, zz - 0.18, x + 0.63, H - 0.001, zz + 0.18, hex('#cfccc4')); }
  const string = (s: Frame, a: number, b: number, y: number, out: number) => { let p: V3 | null = null; const n = Math.round((b - a) / 0.085); for (let i = 0; i <= n; i++) { const u = (i / n) * ((b - a) / 0.7), x = a + ((b - a) * i) / n, q = at(s, x, y - Math.sin((u % 1) * Math.PI) * 0.07, out); if (p) I.tube('matte', p, q, 0.003, 0.003, 4, hex('#2b2a26')); if (i % 3 === 1) { const [bx, by, bz] = q; B.lathe('light', bx, by - 0.035, bz, [[0, 0], [0.013, 0.012], [0.009, 0.03], [0.004, 0.036]], 6, [6, 4.1, 1.9]); } p = q; } };
  string(left, 0.35, 4.7, 2.72, 0.05); string(right, rx(-5.2), rx(-0.35), 2.72, 0.05); string(g, 0.05, cx, 2.78, band + 0.05);
  { const x = 3.55, zz = -2.35, y = 1.98, prof: [number, number][] = [[0.305, 0], [0.312, 0.03], [0.31, 0.06], [0.298, 0.09], [0.27, 0.125], [0.225, 0.16], [0.16, 0.19], [0.09, 0.21]], n = 40, V = (i: number, k: number) => { const a = (i / n) * 6.2832; return at(g, x + Math.cos(a) * prof[k][0], y + prof[k][1], zz + Math.sin(a) * prof[k][0]); };
    const AMBER: Col = [0.42, 0.2, 0.035], CREAM: Col = [0.5, 0.38, 0.2], OLIVE: Col = [0.16, 0.17, 0.025], RED: Col = [0.26, 0.025, 0.012];
    for (let k = 0; k < 7; k++) for (let i = 0; i < n; i++) { const c = shade(k < 2 ? ((i + k) % 2 ? RED : CREAM) : k === 2 ? OLIVE : k === 3 ? (i % 4 < 2 ? AMBER : OLIVE) : CREAM, 0.75 + R() * 0.5), q: [V3, V3, V3, V3] = [V(i, k), V(i, k + 1), V(i + 1, k + 1), V(i + 1, k)]; B.quad('light', ...q, c); B.quad('light', q[3], q[2], q[1], q[0], shade(c, 1.9)); if (k > 1 && i % 2 === 0) I.tube('matte', q[0], q[1], 0.002, 0.002, 4, black); }
    for (const k of [0, 1, 2, 3, 4, 7]) { const p = at(g, x, y + prof[k][1], zz), r = prof[k][0]; I.lathe('matte', p[0], p[1], p[2], [[r + 0.001, -0.003], [r + 0.004, 0], [r + 0.001, 0.003]], n, black); }
    lathe('gloss', x, y + 0.2, zz, [[0.1, 0], [0.03, 0.04], [0.02, 0.1]], 12, black); bar('matte', [x, y + 0.28, zz], [x, H, zz], 0.008, black); for (let i = 0; i < 3; i++) { const a = i * 2.094; lathe('light', x + Math.cos(a) * 0.1, y + 0.05, zz + Math.sin(a) * 0.1, [[0, 0], [0.026, 0.02], [0.028, 0.045], [0.012, 0.08]], 8, [5, 3.7, 2.1], B); } }
  { const a = sub(right, rx(-4.35), 2.38, 0); I.box('gloss', a, 0, 0.03, 0, 0.95, 0.31, 0.2, hex('#dedcd4')); I.box('gloss', a, 0, 0, 0, 0.95, 0.03, 0.15, hex('#c9c6bc')); I.box('matte', a, 0.04, 0.035, 0.2, 0.91, 0.05, 0.202, hex('#4a4a48')); I.box('matte', a, 0.04, 0.2, 0.2, 0.91, 0.204, 0.202, hex('#a7a49b')); }
  { const a = at(right, rx(-3.05), 2.52, 0.0), b = at(right, rx(-3.05), 2.52, 0.035), c = at(right, rx(-3.05), 2.52, 0.036), n = 28; I.tube('gloss', a, b, 0.15, 0.15, n, black); I.tube('gloss', b, c, 0.15, 0.13, n, black); const s = sub(right, rx(-3.05), 2.52, 0.0365), uv = P.draw(160, 160, k => { k.fillStyle = '#141314'; k.fillRect(0, 0, 160, 160); k.fillStyle = '#efece3'; k.beginPath(); k.arc(80, 80, 79, 0, 7); k.fill(); k.fillStyle = '#1a1817'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.font = "600 19px 'DM Sans', Helvetica, sans-serif"; for (let i = 1; i <= 12; i++) k.fillText(String(i), 80 + Math.sin((i * Math.PI) / 6) * 61, 81 - Math.cos((i * Math.PI) / 6) * 61); k.strokeStyle = '#1a1817'; k.lineCap = 'round'; for (const [an, l, t] of [[1.3, 34, 6], [4.4, 52, 4]]) { k.lineWidth = t; k.beginPath(); k.moveTo(80, 80); k.lineTo(80 + Math.sin(an) * l, 80 - Math.cos(an) * l); k.stroke(); } }), V = (i: number) => { const a = (i / n) * 6.2832, c = Math.cos(a), k = Math.sin(a); return [at(s, c * 0.132, k * 0.132, 0), uv[0] + (uv[2] - uv[0]) * (0.5 + c * 0.49), uv[1] + (uv[3] - uv[1]) * (0.5 + k * 0.49)] as const; }; for (let i = 0; i < n; i++) { const p = V(i), q = V(i + 1), m = [(uv[0] + uv[2]) / 2, (uv[1] + uv[3]) / 2]; I.quad('art', at(s, 0, 0, 0), p[0], q[0], q[0], [0.95, 0.95, 0.95], [...m, p[1], p[2], q[1], q[2], q[1], q[2]]); } }
  { const v = sub(g, 1.6, H - 0.012, -3.3); I.box('matte', v, 0, 0, 0, 0.6, 0.012, 0.6, hex('#8f8c84')); for (let i = 0; i < 9; i++) I.box('matte', v, 0.04, -0.012, 0.045 + i * 0.06, 0.56, 0, 0.075 + i * 0.06, hex('#6e6b64')); } // air vent
  bar('gloss', [0.95, H - 0.09, -0.4], [0.95, H - 0.09, -4.95], 0.017, hex('#c2bdb0'), 8); for (const zz of [-1.4, -3.8]) lathe('steel', 0.95, H - 0.17, zz, [[0.03, 0], [0.008, 0.012], [0.012, 0.07]], 8, steel); // sprinklers

  /* ---------- front: cash machine, open door, window with a ledge ---------- */
  const T = 2.28, post = (x0: number, x1: number) => I.box('gloss', g, x0, -0.17, Z0 - 0.06, x1, H, Z0 + 0.06, black);
  post(0, 0.14); post(0.98, 1.08); post(2.14, 2.26); post(w - 0.12, w); I.box('gloss', g, 0.1, T, Z0 - 0.055, w - 0.1, T + 0.08, Z0 + 0.055, black); I.box('gloss', g, 0.1, H - 0.06, Z0 - 0.05, w - 0.1, H, Z0 + 0.05, black);
  for (const [a, b] of [[0.14, 0.98], [1.08, 2.14], [2.26, w - 0.12]]) B.face('glass', g, a, T + 0.08, b, H - 0.06, Z0, [1, 1, 1]);
  I.box('gloss', g, 0.14, -0.17, Z0 - 0.04, 0.98, T, Z0 + 0.0, black); // the bay behind the machine
  { const a = sub(g, 0.2, -0.17, Z0 + 0.28), c = hex('#7f858a'); I.box('gloss', a, 0, 0, -0.3, 0.7, 0.92, 0, c); I.box('gloss', a, 0, 0.92, -0.3, 0.7, 1.62, -0.1, c); I.box('gloss', a, 0.05, 0.92, -0.12, 0.65, 0.97, 0.03, hex('#3a3d40')); I.box('gloss', a, 0, 1.62, -0.3, 0.7, 1.86, 0.02, hex('#1f3f78')); P.face(I, a, 0.05, 1.65, 0.65, 1.83, 0.021, P.text('ATM', '#1f3f78', '#eef2f6', 3.4, '800', 0.8), 'art'); I.box('matte', a, 0.1, 1.14, -0.1, 0.5, 1.46, -0.095, black); B.box('light', a, 0.13, 1.17, -0.095, 0.47, 1.43, -0.093, [0.1, 0.32, 0.75]); I.box('steel', a, 0.54, 1.2, -0.1, 0.62, 1.23, -0.08, steel); for (let i = 0; i < 12; i++) I.box('steel', a, 0.18 + (i % 4) * 0.055, 0.971, -0.08 + Math.floor(i / 4) * 0.032, 0.222 + (i % 4) * 0.055, 0.978, -0.056 + Math.floor(i / 4) * 0.032, steel); I.box('matte', a, 0.12, 0.62, 0, 0.58, 0.72, 0.004, black); }
  { const d = sub(g, 2.12, -0.15, Z0 + 0.05, -1.36), W = 1.02; for (const [a, b, c, e] of [[0, 0, 0.1, T + 0.1], [W - 0.1, 0, W, T + 0.1], [0, 0, W, 0.3], [0, 1.0, W, 1.08], [0, T - 0.02, W, T + 0.1]] as const) I.box('gloss', d, a, b, -0.024, c, e, 0.024, black); for (const [a, b] of [[0.3, 1.0], [1.08, T - 0.02]]) B.face('glass', d, 0.1, a, W - 0.1, b, 0, [1, 1, 1]); for (const s of [-1, 1]) I.box('steel', d, W - 0.085, 0.95, s * 0.06 - 0.012, W - 0.055, 1.4, s * 0.06 + 0.012, steel); for (const s of [-1, 1]) for (const y of [0.97, 1.36]) I.box('steel', d, W - 0.08, y, Math.min(0, s * 0.06), W - 0.06, y + 0.02, Math.max(0, s * 0.06), steel); }
  I.box('gloss', g, 2.26, -0.17, Z0 - 0.05, w - 0.12, 1.02, Z0 + 0.05, black); B.face('glass', g, 2.26, 1.06, w - 0.12, T, Z0, [1, 1, 1]); I.box('gloss', g, 2.26, 1.62, Z0 - 0.03, w - 0.12, 1.67, Z0 + 0.03, black); I.box('gloss', g, 3.86, 1.06, Z0 - 0.03, 3.91, 1.62, Z0 + 0.03, black);
  for (const x of [2.6, 5.1]) I.box('gloss', g, x, 0.8, Z0 + 0.05, x + 0.04, 1.02, Z0 + 0.24, black);
  P.face(I, g, 3.24, 0.0, 4.54, 0.8, Z0 + 0.054, P.draw(520, 320, c => { c.fillStyle = '#ebe6da'; c.fillRect(0, 0, 520, 320); c.strokeStyle = '#a82420'; c.lineWidth = 6; c.strokeRect(16, 16, 488, 288); c.fillStyle = '#a82420'; c.textAlign = 'center'; c.font = "800 78px 'DM Sans', Helvetica, sans-serif"; c.fillText("Joe's PIZZA", 260, 172); c.fillStyle = '#2a2523'; c.font = "600 26px 'DM Sans', Helvetica, sans-serif"; c.fillText('GREENWICH VILLAGE', 260, 88); c.fillText('SINCE 1975', 260, 234); }), 'art', 0.9);
  const neon = P.draw(620, 130, c => { c.fillStyle = '#000'; c.fillRect(0, 0, 620, 130); c.textAlign = 'center'; c.lineJoin = 'round'; c.font = "700 92px 'DM Sans', Helvetica, sans-serif"; c.shadowColor = '#ff2412'; for (const [bl, lw, s] of [[22, 9, '#a5120a'], [10, 6, '#ff2a18'], [0, 2.5, '#ffb09a']] as const) { c.shadowBlur = bl; c.lineWidth = lw; c.strokeStyle = s; c.strokeText("JOE'S PIZZA", 310, 97); } });
  P.face(I, g, 3.08, 1.69, 4.72, 2.03, Z0 - 0.05, neon, 'neon', 1.7);
  I.box('matte', g, 1.15, 0.002, -1.75, 2.05, 0.012, -0.55, hex('#211f1e')); I.box('marble', g, 1.08, -0.02, Z0 - 0.09, 2.14, 0.006, Z0 + 0.09, hex('#6f6a63')); // mat, sill
  I.box('gloss', g, 0, -0.17, Z0 + 0.06, w, 0.0, Z0 + 0.3, hex('#1b1a1a')); // step down to the sidewalk

  I.build({ ...wares(P.tex), iron_: Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.3 }), { userData: { inside: true } }) }, root); P.tex.needsUpdate = true;
  for (const [x, y, zz, k, d] of [[2.2, 1.8, -2.5, 10.5, 7], [2.6, 1.95, -6.9, 7.5, 5], [w / 2, 1.95, 0.7, 0.9, 4]]) { const l = new THREE.PointLight('#ffe3c2', k, d, 1.5); l.position.set(...at(g, x, y, zz)); root.add(l); }
}

/** A made-up snapshot: soft figures with no faces, a storefront, a pie or the skyline, some in black and white. */
export function snapshot(g: CanvasRenderingContext2D, seed: number, w = 150, h = 112) {
  const R = rng(900 + seed * 17), any = (a: string[]) => a[Math.floor(R() * a.length)], kind = seed % 7;
  g.filter = `blur(0.9px) ${seed % 4 === 3 ? 'grayscale(1) contrast(1.1)' : `sepia(${0.1 + R() * 0.3}) saturate(${0.7 + R() * 0.3})`}`;
  const bg = g.createLinearGradient(0, 0, w * 0.4, h), a = any(['#c9b494', '#8fa0a6', '#b47b56', '#d8cdb8', '#7f9180', '#5d4a3c']); bg.addColorStop(0, a); bg.addColorStop(1, any(['#4a3b31', '#6d5f52', '#39424a'])); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (kind === 5) { g.fillStyle = '#8fb0c4'; g.fillRect(0, 0, w, h * 0.7); g.fillStyle = '#37424b'; for (let x = 0; x < w; x += 9 + R() * 10) { const t = h * (0.15 + R() * 0.4); g.fillRect(x, t, 7 + R() * 9, h); } g.fillStyle = '#2c3a36'; g.fillRect(0, h * 0.8, w, h); }
  else if (kind === 4) { g.fillStyle = '#74503e'; g.fillRect(0, 0, w, h); g.fillStyle = '#e5ddca'; g.fillRect(w * 0.12, h * 0.2, w * 0.76, h * 0.2); g.fillStyle = '#b3261f'; g.fillRect(w * 0.2, h * 0.25, w * 0.6, h * 0.09); g.fillRect(w * 0.08, h * 0.42, w * 0.84, h * 0.12); g.fillStyle = '#e9c98a'; g.fillRect(w * 0.16, h * 0.56, w * 0.68, h * 0.34); g.fillStyle = '#241c19'; g.fillRect(w * 0.45, h * 0.56, w * 0.05, h * 0.34); g.fillRect(0, h * 0.9, w, h); }
  else { for (let i = 0; i < 9; i++) { g.fillStyle = any(['#d8cdb8', '#b9864c', '#7f2a22', '#4b5a5e', '#e9dcc0']); g.globalAlpha = 0.5; g.fillRect(R() * w, R() * h * 0.5, 8 + R() * 18, 6 + R() * 14); } g.globalAlpha = 1; }
  if (kind !== 5) { const n = kind === 4 ? 2 : 1 + (seed % 4), s = (h / 112) * (n > 2 ? 0.8 : 1.05); for (let i = 0; i < n; i++) { const x = (w * (i + 0.5 + (R() - 0.5) * 0.25)) / n, y = h * (0.44 + R() * 0.1), skin = any(['#d9a27e', '#c68b63', '#8a5a3c', '#e0b394', '#6b432c']);
    g.fillStyle = any(['#e9e5dc', '#e9e5dc', '#28303c', '#7b2a26', '#3f5a48', '#1d1b1c', '#8797a3']); g.beginPath(); g.ellipse(x, y + 52 * s, 25 * s, 34 * s, 0, 0, 7); g.fill(); g.fillStyle = skin; g.fillRect(x - 5 * s, y + 8 * s, 10 * s, 12 * s); g.beginPath(); g.ellipse(x, y, 10.5 * s, 13.5 * s, 0, 0, 7); g.fill(); g.fillStyle = any(['#2a1c14', '#17120f', '#6b4a2c', '#8f8a83', '#e6e1d6']); g.beginPath(); g.ellipse(x, y - 6 * s, 11.5 * s, 9 * s, 0, Math.PI, 0); g.fill(); }
    if (seed % 5 === 1) { g.fillStyle = '#ece6da'; g.beginPath(); g.ellipse(w / 2, h * 0.86, 30, 9, 0, 0, 7); g.fill(); g.fillStyle = '#d99a3c'; g.beginPath(); g.moveTo(w / 2 - 24, h * 0.84); g.lineTo(w / 2 + 22, h * 0.8); g.lineTo(w / 2 + 18, h * 0.9); g.fill(); } }
  g.filter = 'none'; const v = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.7); v.addColorStop(0, 'rgba(255,240,215,.1)'); v.addColorStop(1, 'rgba(15,8,4,.3)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
}

/** A pie from above, filling a square: 0 cheese, 1 pepperoni, 2 fresh mozzarella and basil, 3 a Sicilian tray. */
function pizza(g: CanvasRenderingContext2D, kind: number) {
  const R = rng(4 + kind * 5), W = kind === 3 ? 340 : 380, V = kind === 3 ? 260 : 380, c = 190;
  const spot = (n: number, r0: number, r1: number, max: number, col: () => string) => { for (let i = 0; i < n; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * max, x = kind === 3 ? R() * W : c + Math.cos(a) * d, y = kind === 3 ? R() * V : c + Math.sin(a) * d; g.fillStyle = col(); g.beginPath(); g.ellipse(x, y, r0 + R() * r1, (r0 + R() * r1) * 0.75, R() * 3, 0, 7); g.fill(); } };
  g.fillStyle = '#c07a35'; g.fillRect(0, 0, W, V);
  if (kind !== 3) for (let i = 0; i < 260; i++) { const a = R() * 6.283, d = 166 + R() * 26, t = R(); g.fillStyle = t < 0.16 ? 'rgba(48,22,8,.6)' : t < 0.55 ? 'rgba(150,82,28,.5)' : 'rgba(226,170,96,.45)'; g.beginPath(); g.ellipse(c + Math.cos(a) * d, c + Math.sin(a) * d, 4 + R() * 9, 3 + R() * 5, a + 1.57, 0, 7); g.fill(); }
  g.filter = 'blur(1.5px)'; g.fillStyle = kind === 2 ? '#a92c12' : '#b23c16'; if (kind === 3) g.fillRect(9, 9, W - 18, V - 18); else { g.beginPath(); for (let i = 0; i <= 60; i++) { const a = (i / 60) * 6.283, d = 168 + Math.sin(a * 7) * 3 + R() * 4; g.lineTo(c + Math.cos(a) * d, c + Math.sin(a) * d); } g.fill(); }
  if (kind === 2) { spot(150, 4, 14, 160, () => 'rgba(196,58,24,.5)'); for (let i = 0; i < 17; i++) { const a = i * 2.4, d = 38 * Math.sqrt(i + 0.3), x = c + Math.cos(a) * d, y = c + Math.sin(a) * d; g.fillStyle = '#d9b27a'; g.beginPath(); g.ellipse(x, y, 25 + R() * 8, 21 + R() * 6, R() * 3, 0, 7); g.fill(); g.fillStyle = '#f1e6cc'; g.beginPath(); g.ellipse(x, y, 20 + R() * 6, 16 + R() * 5, R() * 3, 0, 7); g.fill(); } for (let i = 0; i < 15; i++) { const a = i * 2.4 + 1, d = 40 * Math.sqrt(i + 0.6); g.save(); g.translate(c + Math.cos(a) * d, c + Math.sin(a) * d); g.rotate(R() * 6); g.fillStyle = R() < 0.5 ? '#2f5a22' : '#24471c'; g.beginPath(); g.ellipse(0, 0, 15, 7, 0, 0, 7); g.fill(); g.restore(); } }
  else { spot(460, 6, 15, 158, () => `hsla(${36 + R() * 9} ${66 + R() * 16}% ${60 + R() * 16}% / .55)`); spot(150, 2, 8, 164, () => 'rgba(188,62,22,.5)'); spot(70, 5, 9, 150, () => 'rgba(168,98,34,.38)'); spot(120, 1, 2.5, 160, () => 'rgba(236,150,60,.6)'); }
  if (kind === 1) for (let i = 0; i < 34; i++) { const a = i * 2.4, d = 27 * Math.sqrt(i + 0.5), x = c + Math.cos(a) * d, y = c + Math.sin(a) * d; g.fillStyle = '#5d1409'; g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill(); g.fillStyle = '#a42a18'; g.beginPath(); g.arc(x, y, 12.5, 0, 7); g.fill(); g.fillStyle = 'rgba(222,96,52,.5)'; g.beginPath(); g.arc(x - 3, y - 3, 5, 0, 7); g.fill(); }
  g.filter = 'none'; if (kind !== 2) spot(260, 0.6, 1.2, 158, () => (R() < 0.6 ? 'rgba(60,70,25,.6)' : 'rgba(255,236,190,.5)'));
  if (kind !== 3) { g.strokeStyle = 'rgba(70,26,8,.65)'; g.lineWidth = 2.2; for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4 + 0.1; g.beginPath(); g.moveTo(c + Math.cos(a) * 188, c + Math.sin(a) * 188); g.lineTo(c - Math.cos(a) * 188, c - Math.sin(a) * 188); g.stroke(); } } else { g.strokeStyle = 'rgba(70,26,8,.6)'; g.lineWidth = 2.5; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo((i * W) / 4, 0); g.lineTo((i * W) / 4, V); g.stroke(); } for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(0, (i * V) / 3); g.lineTo(W, (i * V) / 3); g.stroke(); } }
}

/** Mirrors in one plane on a wall, each [x, width, y0, y1]; `eye` is where you stand as the wall sees it: along it, up, out from it. You never leave that spot, so what they show is drawn once: the room seen from the spot's mirror image, through a frustum that just fits them. */
export function mirror(back: Frame, q: number[][], [ex, ey, out]: V3): THREE.Object3D {
  const x0 = Math.min(...q.map(m => m[0])), x1 = Math.max(...q.map(m => m[0] + m[1])), y0 = Math.min(...q.map(m => m[2])), y1 = Math.max(...q.map(m => m[3])), z = 0.03, away = out - z, n = away;
  const cam = new THREE.PerspectiveCamera(), rt = new THREE.WebGLRenderTarget(1800, Math.round((1800 * (y1 - y0)) / (x1 - x0)), { type: THREE.HalfFloatType, samples: 4 }), eye = new THREE.Vector3(...at(back, ex, ey, z - away));
  cam.position.copy(eye); cam.lookAt(new THREE.Vector3(...at(back, ex, ey, z))); cam.updateMatrixWorld(); cam.projectionMatrix.makePerspective(ex - x1, ex - x0, y1 - ey, y0 - ey, n, 700); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); // it looks out of the wall, so its left is the wall's right
  const B = new Batch({}); for (const [x, w, a, b] of q) { const u = (t: number) => (x1 - t) / (x1 - x0), v = (t: number) => (t - y0) / (y1 - y0); B.face('glass', back, x, a, x + w, b, z, [0.86, 0.88, 0.87], [u(x), v(a), u(x + w), v(a), u(x + w), v(b), u(x), v(b)]); }
  const o = new THREE.Group(), m = new THREE.MeshBasicMaterial({ map: rt.texture, vertexColors: true, fog: false }); m.userData.noCast = true; B.build({ glass: m }, o); let done = false;
  o.children[0].onBeforeRender = (r, scene, c) => { if (done || (c as THREE.PerspectiveCamera).fov === 90 || (c as THREE.PerspectiveCamera).fov === -90 || c === cam) return; done = true; const t = r.getRenderTarget(); o.visible = false; r.setRenderTarget(rt); r.clear(); r.render(scene, cam); r.setRenderTarget(t); o.visible = true; };
  return o;
}
