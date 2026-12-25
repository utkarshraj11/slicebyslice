/* Street-level builder: everything static is poured into one geometry per material (metres, y up), so a whole block is a
   few dozen draws. Textures are divided by their own mean colour, so a vertex colour is the colour you get. */
import * as THREE from 'three';

export type Col = readonly [number, number, number];
const cache = new Map<string, Col>();
/** '#rrggbb' to linear rgb. */
export const hex = (h: string): Col => { let c = cache.get(h); if (!c) { const k = new THREE.Color(h); cache.set(h, (c = [k.r, k.g, k.b])); } return c; };
export const shade = (c: Col, k: number): Col => [c[0] * k, c[1] * k, c[2] * k];

/** Small seeded RNG (mulberry32). */
export function rng(seed: number) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** A local frame on the ground plane: r = right (as seen looking at the thing), n = out toward the viewer, y up. */
export interface Frame { x: number; y: number; z: number; rx: number; rz: number }
export const frame = (x: number, z: number, angle = 0, y = 0): Frame => ({ x, y, z, rx: Math.cos(angle), rz: -Math.sin(angle) });
export type V3 = [number, number, number];
/** Local (x right, y up, z out) to world. The outward normal of right (rx, rz) is (−rz, rx). */
export const at = (f: Frame, x: number, y: number, z: number): V3 => [f.x + f.rx * x - f.rz * z, f.y + y, f.z + f.rz * x + f.rx * z];
export const sub = (f: Frame, x: number, y: number, z: number, turn = 0): Frame => {
  const p = at(f, x, y, z), c = Math.cos(turn), s = -Math.sin(turn);
  return { x: p[0], y: p[1], z: p[2], rx: f.rx * c - f.rz * s, rz: f.rz * c + f.rx * s };
};

class Buf { p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = []; e: number[] = []; i: number[] = []; }

export class Batch {
  bufs = new Map<string, Buf>();
  constructor(private scale: Record<string, number>) {}
  buf(m: string) { let b = this.bufs.get(m); if (!b) this.bufs.set(m, (b = new Buf())); return b; }

  /** Quad, counter-clockwise from outside. uv defaults to metres along its edges over the material's tile size. */
  quad(m: string, a: V3, b: V3, c: V3, d: V3, col: Col, uv?: readonly number[], ex?: readonly number[]) {
    const B = this.buf(m), k = B.p.length / 3;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    B.p.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) { B.n.push(nx, ny, nz); B.c.push(...col); if (ex) B.e.push(...ex); }
    if (uv) B.u.push(...uv);
    else {
      const s = this.scale[m] ?? 1, U = Math.hypot(ux, uy, uz) || 1, V = Math.hypot(vx, vy, vz) || 1;
      for (const q of [a, b, c, d]) B.u.push((q[0] * ux + q[1] * uy + q[2] * uz) / U / s, (q[0] * vx + q[1] * vy + q[2] * vz) / V / s);
    }
    B.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /** Flat panel facing out of a frame. */
  face(m: string, f: Frame, x0: number, y0: number, x1: number, y1: number, z: number, col: Col, uv?: readonly number[], ex?: readonly number[]) {
    this.quad(m, at(f, x0, y0, z), at(f, x1, y0, z), at(f, x1, y1, z), at(f, x0, y1, z), col, uv, ex);
  }
  /** Box in a frame; back = also draw the back face. */
  box(m: string, f: Frame, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, col: Col, back = true) {
    const P = (x: number, y: number, z: number) => at(f, x, y, z);
    this.quad(m, P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), col);
    this.quad(m, P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), col);
    this.quad(m, P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), col);
    this.quad(m, P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0), col);
    this.quad(m, P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), col);
    if (back) this.quad(m, P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), col);
  }
  /** Round bar from a to b (world), radii ra → rb. */
  tube(m: string, a: V3, b: V3, ra: number, rb: number, seg: number, col: Col, vScale = 1) {
    const B = this.buf(m), k = B.p.length / 3, A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), L = D.length(); D.normalize();
    const s = new THREE.Vector3(Math.abs(D.y) > 0.9 ? 1 : 0, Math.abs(D.y) > 0.9 ? 0 : 1, 0).cross(D).normalize(), t = new THREE.Vector3().crossVectors(D, s);
    for (const [q, r, v] of [[a, ra, 0], [b, rb, L]] as const) for (let i = 0; i <= seg; i++) {
      const g = (i / seg) * Math.PI * 2, c = Math.cos(g), w = Math.sin(g), nx = s.x * c + t.x * w, ny = s.y * c + t.y * w, nz = s.z * c + t.z * w;
      B.p.push(q[0] + nx * r, q[1] + ny * r, q[2] + nz * r); B.n.push(nx, ny, nz); B.c.push(...col);
      B.u.push((i / seg) * Math.max(1, Math.round(ra * 6)), v / vScale);
    }
    for (let i = 0; i < seg; i++) { const p = k + i, q = p + seg + 1; B.i.push(p, p + 1, q + 1, p, q + 1, q); }
  }
  /** Turned profile [radius, height][] standing at (x, y, z). */
  lathe(m: string, x: number, y: number, z: number, prof: readonly (readonly [number, number])[], seg: number, col: Col) {
    for (let i = 0; i < prof.length - 1; i++) {
      const [r0, h0] = prof[i], [r1, h1] = prof[i + 1], B = this.buf(m), k = B.p.length / 3, dl = Math.hypot(h1 - h0, r0 - r1) || 1;
      for (const [r, h] of [[r0, h0], [r1, h1]]) for (let j = 0; j <= seg; j++) {
        const g = (j / seg) * Math.PI * 2, c = Math.cos(g), s = Math.sin(g);
        B.p.push(x + c * r, y + h, z + s * r); B.n.push((c * (h1 - h0)) / dl, (r0 - r1) / dl, (s * (h1 - h0)) / dl); B.c.push(...col); B.u.push((j / seg) * Math.max(1, Math.round((6.28 * Math.max(r0, r1)) / (this.scale[m] ?? 2))), h / (this.scale[m] ?? 2) + (Math.abs(h1 - h0) < 0.05 ? r / (this.scale[m] ?? 2) : 0));
      }
      for (let j = 0; j < seg; j++) { const p = k + j, q = p + seg + 1; B.i.push(p, q + 1, p + 1, p, q, q + 1); }
    }
  }
  /** Smooth surface through rows of points; normals follow the surface (flip = other side out). */
  grid(m: string, rows: V3[][], col: Col, flip = false) {
    const B = this.buf(m), k = B.p.length / 3, n = rows[0].length, v = (a: V3, b: V3): V3 => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    rows.forEach((r, i) => r.forEach((q, j) => {
      const a = v(rows[Math.max(0, i - 1)][j], rows[Math.min(rows.length - 1, i + 1)][j]), b = v(r[Math.max(0, j - 1)], r[Math.min(n - 1, j + 1)]), s = flip ? -1 : 1;
      const N: V3 = [(a[1] * b[2] - a[2] * b[1]) * s, (a[2] * b[0] - a[0] * b[2]) * s, (a[0] * b[1] - a[1] * b[0]) * s], l = Math.hypot(...N) || 1;
      B.p.push(...q); B.n.push(N[0] / l, N[1] / l, N[2] / l); B.c.push(...col); B.u.push(j / n, i / rows.length);
    }));
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const p = k + i * n + j, q = p + n; if (flip) B.i.push(p, p + 1, q + 1, p, q + 1, q); else B.i.push(p, q + 1, p + 1, p, q, q + 1); }
  }
  /** Flat polygon [x, z][] facing up at height y. */
  poly(m: string, pts: readonly (readonly [number, number])[], y: number, col: Col) {
    const v = pts.map(q => new THREE.Vector2(q[0], q[1])), B = this.buf(m), k = B.p.length / 3, s = this.scale[m] ?? 1;
    if (THREE.ShapeUtils.area(v) < 0) v.reverse();
    for (const q of v) { B.p.push(q.x, y, q.y); B.n.push(0, 1, 0); B.c.push(...col); B.u.push(q.x / s, -q.y / s); }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v, [])) B.i.push(k + a, k + c, k + b);
  }
  build(mats: Record<string, THREE.Material>, root: THREE.Object3D) {
    for (const [m, b] of this.bufs) {
      const mat = mats[m]; if (!mat) throw new Error(`no street material "${m}"`);
      const g = new THREE.BufferGeometry(), f = (n: string, a: number[], k: number) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k));
      f('position', b.p, 3); f('normal', b.n, 3); f('uv', b.u, 2); f('color', b.c, 3); if (b.e.length) { if (b.e.length * 3 !== b.p.length * 4) throw new Error(`"${m}" has vertices without window data`); f('ex', b.e, 4); } // the GPU would drop the whole mesh
      g.setIndex(b.i);
      const o = new THREE.Mesh(g, mat); o.name = m; o.castShadow = !mat.userData.noCast; o.receiveShadow = true; root.add(o);
    }
    this.bufs.clear();
  }
}

/* ---------- materials ---------- */
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.27+vn(p*4.3+3.)*.15+vn(p*9.1)*.08;}`;
/** Adds a world-space varying and splices GLSL in after the albedo (and roughness) are known. */
export function patch(m: THREE.MeshStandardMaterial, albedo: string, rough = '', extra: (s: THREE.WebGLProgramParametersWithUniforms) => void = () => {}) {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vWN;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvW=(modelMatrix*q).xyz;vWN=objectNormal;}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vWN;' + NOISE)
      .replace('#include <color_fragment>', '#include <color_fragment>\n{' + albedo + '}').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n{' + rough + '}');
    extra(s);
  };
  m.customProgramCacheKey = () => albedo + rough + extra.toString();
}

export const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
};

/** Mean linear colour of a loaded picture. */
function mean(img: CanvasImageSource): Col {
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(img, 0, 0, 32, 32);
  const d = g.getImageData(0, 0, 32, 32).data, s = [0, 0, 0], k = new THREE.Color();
  for (let i = 0; i < d.length; i += 4) { k.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace); s[0] += k.r; s[1] += k.g; s[2] += k.b; }
  return [s[0] / 1024, s[1] / 1024, s[2] / 1024];
}

/** Metres one repeat of each texture covers. */
export const TILE: Record<string, number> = { brick: 1.15, asphalt: 2.6, walk: 2.4, concrete: 2.4, bark: 1, granite: 0.7, plaster: 2, trim: 2, roof: 2.4, grass: 1.6, soil: 1.6, hexpave: 2.4 };

export async function loadMaterials(base: string, onProgress: (k: number) => void) {
  const L = new THREE.TextureLoader(); let done = 0; const names: string[] = [];
  const load = (n: string, srgb: boolean) => { names.push(n); return L.loadAsync(`${base}street/${n}.webp`).then(t => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; onProgress(++done / names.length); return t; }); };
  const set = async (k: string, rough = false) => { const [c, n, r] = await Promise.all([load(k + '-c', true), load(k + '-n', false), rough ? load(k + '-r', false) : null]); return { c, n, r, m: mean(c.image as CanvasImageSource) }; };
  const [brick, asphalt, concrete, bark, granite, plaster, grass, sky] = await Promise.all([set('brick', true), set('asphalt', true), set('concrete'), set('bark'), set('granite'), set('plaster'), set('grass'), load('sky', true)]);
  type S = typeof brick;
  const std = (s: S | null, o: THREE.MeshStandardMaterialParameters = {}, nk = 1) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, ...(s ? { map: s.c, normalMap: s.n, normalScale: new THREE.Vector2(nk, nk), ...(s.r ? { roughnessMap: s.r, roughness: 1 } : {}) } : {}), ...o });
    if (s) m.color.setRGB(1 / s.m[0], 1 / s.m[1], 1 / s.m[2]); return m;
  };
  const WALL = `diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,.74);float g=fbm(vW.xz*.35+vW.y*.21)*.5+fbm(vec2(vW.x+vW.z,vW.y*.25)*1.7)*.5;diffuseColor.rgb*=mix(.72,1.18,g);diffuseColor.rgb*=mix(.62,1.,smoothstep(0.,1.1,vW.y));`;
  const M: Record<string, THREE.MeshStandardMaterial> = {
    brick: std(brick, {}, 1.1), plaster: std(plaster, {}, 0.8), trim: std(plaster, { roughness: 0.8 }, 0.5), roof: std(plaster, { roughness: 0.95 }, 0.6),
    asphalt: std(asphalt, {}, 1.2), walk: std(concrete, {}, 0.6), concrete: std(concrete, {}, 0.6), hexpave: std(concrete, {}, 0.6), granite: std(granite, { roughness: 0.75 }),
    bark: std(bark, {}, 1.3), grass: std(grass), soil: std(grass, {}, 1.6),
    iron: std(null, { roughness: 0.48, metalness: 0.35 }), steel: std(null, { roughness: 0.32, metalness: 0.85 }), matte: std(null, { roughness: 0.75 }), gloss: std(null, { roughness: 0.22 }), rubber: std(null, { roughness: 0.85 }),
    light: std(null, {}), leafLitter: std(null, { side: THREE.DoubleSide, roughness: 0.8 }),
  };
  patch(M.brick, WALL); patch(M.plaster, WALL); patch(M.trim, WALL.replace('.72,1.18', '.84,1.1'));
  patch(M.roof, 'diffuseColor.rgb*=mix(.6,1.25,fbm(vW.xz*.6));');
  patch(M.asphalt, `float a=fbm(vW.xz*.22),b=fbm(vW.xz*1.3+9.);diffuseColor.rgb*=mix(.7,1.25,a)*mix(.9,1.1,b);
    float w=fbm(vW.xz*.9+3.);float d=abs(w-.5);diffuseColor.rgb*=mix(.62,1.,smoothstep(.0,.004,d+smoothstep(.34,.4,fbm(vW.xz*.1+31.))*.02));`,
    'roughnessFactor=clamp(roughnessFactor*mix(.75,1.1,fbm(vW.xz*.5)),.3,1.);');
  { const own = M.asphalt.onBeforeCompile; M.asphalt.onBeforeCompile = (s, r) => { own(s, r); // rough stone hardly mirrors: without this the road turns white toward the sun
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular*=.2;reflectedLight.indirectSpecular*=.3;'); }; }
  const JOINT = (s: string) => `vec2 q=abs(fract(vW.xz/${s})-.5)*${s};float j=${s}*.5-max(q.x,q.y);diffuseColor.rgb*=mix(.5,1.,smoothstep(.006,.02,j));
    vec2 id=floor(vW.xz/${s});diffuseColor.rgb*=mix(.8,1.14,h21(id*1.7+.3))*mix(.72,1.2,fbm(vW.xz*.8));
    float gum=0.;for(int i=0;i<3;i++){vec2 c=floor(vW.xz*float(i+2)*.55);vec2 o=vec2(h21(c+float(i)*3.1),h21(c+5.7+float(i)));gum=max(gum,(1.-smoothstep(.02,.034,length((fract(vW.xz*float(i+2)*.55)-o*.8-.1)/(float(i+2)*.55))))*step(.8,h21(c+9.)));}diffuseColor.rgb*=1.-gum*.28*(1.-smoothstep(5.,16.,distance(vW,cameraPosition)));`;
  patch(M.walk, JOINT('1.5'));
  patch(M.hexpave, `vec2 p=vW.xz/.42;vec2 r=vec2(1.,1.732),h=r*.5;vec2 a=mod(p,r)-h,b=mod(p-h,r)-h;vec2 g=dot(a,a)<dot(b,b)?a:b;vec2 id=p-g;vec2 e=abs(g);float d=.5-max(dot(e,vec2(.5,.866)),e.x);
    diffuseColor.rgb*=mix(.55,1.,smoothstep(.01,.045,d))*mix(.82,1.15,h21(floor(id*3.+.5)*.37))*mix(.75,1.18,fbm(vW.xz*.6));`);
  patch(M.soil, 'float l=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=vec3(.095,.058,.034)*mix(.45,1.7,vn(vec2(vW.x*38.+vW.z*9.,vW.z*24.)))*mix(.7,1.2,fbm(vW.xz*2.))*(.7+l);');
  patch(M.bark, 'diffuseColor.rgb*=mix(.75,1.15,fbm(vec2(vW.x+vW.z,vW.y)*2.));');
  // light: vertex colour is what it gives off
  patch(M.light, '', '', s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=vColor.rgb;diffuseColor.rgb*=.1;'); });
  M.light.userData.noCast = true; M.leafLitter.userData.noCast = true;

  /* Windows: an opaque pane whose colour is a ray-traced room behind it, with blinds or curtains lit by the street, and the
     street mirrored in slightly uneven glass. ex = width, height, seed, kind (0 home, 1 shop, 2 office). uv = metres. */
  const room = new THREE.MeshStandardMaterial({ roughness: 0.04, metalness: 0, vertexColors: true });
  patch(room, `
    vec3 N=normalize(vWN),R=normalize(cross(vec3(0,1,0),N));vec3 V=normalize(vW-cameraPosition);
    vec3 d=vec3(dot(V,R),V.y,-dot(V,N));d.z=max(d.z,.02);
    float W=vEx.x,H=vEx.y,sd=vEx.z,kd=vEx.w;float D=kd>.5?6.5:3.6;
    float x0=kd>.5?-1.6:-.9,x1=W-x0,y0=kd>.5?-.35:-.85,y1=H+(kd>.5?.2:.45);
    vec3 o=vec3(clamp(vRm,vec2(0.),vec2(W,H)),0.); // from afar a pixel can lie past the pane's edge: behind it the light below runs to infinity, and bloom turns the whole frame black
    vec3 lo=vec3(x0,y0,0.),hi=vec3(x1,y1,D);vec3 t=max((lo-o)/d,(hi-o)/d);float tm=min(min(t.x,t.y),t.z);vec3 p=o+d*tm;
    sd+=kd;float s1=h21(vec2(sd,1.3)),s2=h21(vec2(sd,7.7)),s3=h21(vec2(sd,3.9)),s4=h21(vec2(sd,11.1));
    vec3 wall=mix(vec3(.62,.55,.45),mix(vec3(.45,.5,.52),vec3(.66,.6,.52),s2),s1);vec3 c;
    if(tm==t.z){c=wall;vec2 q=vec2(p.x-W*s3,p.y-H*.5);
      if(kd>3.5){c=mix(vec3(.2,.09,.05),wall*.75,smoothstep(1.02,1.05,p.y));vec2 g=vec2(fract(p.x*1.1)-.5,p.y-1.75);if(max(abs(g.x)/.3,abs(g.y)/.26)<1.)c=mix(vec3(.05),.25+.5*vec3(h21(vec2(floor(p.x*1.1),sd)),.45,.35),step(max(abs(g.x)/.26,abs(g.y)/.22),1.));} // dining room: wainscot, pictures
      else if(kd>2.5){c=vec3(.7,.68,.64);float r=step(abs(p.y-1.62),.02);float it=h21(vec2(floor(p.x*14.),sd));if(p.y<1.6&&p.y>.75+.3*it&&h21(vec2(floor(p.x*.9),sd+2.))>.25)c=mix(vec3(.12,.14,.2),mix(vec3(.6,.3,.22),vec3(.75,.7,.6),it),h21(vec2(it,3.)));c*=1.-r*.8;} // a rail of clothes
      else if(kd>.5){float sh=step(.12,fract(p.y*2.4));float it=h21(vec2(floor(p.x*7.),floor(p.y*2.4)+sd));wall*=kd>.5?.62:1.;c=mix(wall*.5,mix(vec3(.36,.2,.15),mix(vec3(.75,.65,.4),vec3(.2,.35,.4),it),h21(vec2(it,sd))),sh*step(.25,it)*step(fract(p.y*2.4),.35+.5*it));}
      else if(max(abs(q.x)/.45,abs(q.y)/.32)<1.)c=mix(vec3(.12,.1,.1),vec3(.6,.4,.2)*s4,step(max(abs(q.x)/.38,abs(q.y)/.25),1.));}
    else if(tm==t.y){c=d.y>0.?vec3(.75):vec3(.3,.19,.11)*(.8+.2*step(.5,fract(p.x*4.)));}
    else c=wall*.8;
    if(kd>.5){ // hanging lamps, then a counter or tables
      float dl=2.1/d.z;if(dl<tm){vec2 g=o.xy+d.xy*dl;vec2 q=vec2(fract(g.x/1.5)-.5,g.y-(H+.02-.28*step(3.5,kd)))*vec2(1.5,1.);float l=length(q*vec2(1.,1.4));if(l<.13){c=vec3(5.5,4.2,2.6);p=vec3(g,2.1);}}
      float dc=(kd>3.5?1.5:3.4)/d.z;if(dc<tm){vec2 g=o.xy+d.xy*dc;float top=kd>3.5?.42:.62;if(kd>3.5?(abs(g.y-top)<.03&&abs(fract(g.x/1.4)-.5)<.32)||(g.y<top&&abs(fract(g.x/1.4)-.5)<.03):g.y<top&&g.x>W*.25*s2){c=kd>3.5?vec3(.42,.25,.14):mix(vec3(.3,.18,.1),vec3(.6,.58,.54),s3)*(.8+.2*step(.06,fract(g.x*1.6)));p=vec3(g,dc*d.z);}}
    }
    if(kd>.5&&kd<1.5){ // goods on a ledge just inside the window
      float dz=.55/d.z;vec2 g=o.xy+d.xy*dz;if(dz<tm&&g.x>0.&&g.x<W){float n=.26+.16*h21(vec2(sd,2.));float cell=floor(g.x/n);float hh=(.18+.34*h21(vec2(cell,sd+3.)))*step(.22,h21(vec2(cell,sd+5.)));float px=abs(fract(g.x/n)-.5);
        if(g.y<hh&&px<.36-.14*g.y/max(hh,.01)*step(.5,h21(vec2(cell,sd+6.)))){float a=h21(vec2(cell,sd));c=mix(mix(vec3(.62,.2,.12),vec3(.75,.62,.32),h21(vec2(a,1.))),mix(vec3(.16,.32,.36),vec3(.8,.78,.7),h21(vec2(a,2.))),step(.5,a))*(.7+.5*(1.-px*2.));p=vec3(g,.55);}}
    }
    float lit=kd>.5?.85:step(.72,s4)*.75;vec3 warm=mix(vec3(1.,.72,.42),vec3(.9,.95,1.),kd>1.5?.8:s2*.4);
    float fall=1./(1.+dot(p-vec3(W*.5,H+.2,D*.45),p-vec3(W*.5,H+.2,D*.45))*.35);
    vRoom=c*(warm*lit*(.25+1.5*fall)+vec3(.55,.62,.7)*.42*exp(-p.z*.7));
    float cover=0.;vec3 cc=vec3(0.);
    if(kd<.5){float bl=s1<.55?H*(.12+.75*s3*s3):0.;if(vRm.y>H-bl){cover=1.;cc=mix(vec3(.78,.74,.66),vec3(.85),s2)*(.9+.1*step(.5,fract(vRm.y*(s4>.5?22.:.01))));}
      else if(s1>.5){float cw=W*(.16+.2*s3);float e=min(vRm.x,W-vRm.x);if(e<cw){cover=.95;cc=mix(vec3(.8,.78,.74),vec3(.55,.42,.34),step(.7,s2))*(.72+.28*sin(vRm.x*70.+sin(vRm.y*3.)));}}}
    diffuseColor.rgb=cc*cover*.75;vRoom*=1.-cover;`, '', s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ex;varying vec4 vEx;varying vec2 vRm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEx=ex;vRm=uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vEx;varying vec2 vRm;vec3 vRoom;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=vRoom;')
      .replace('#include <normal_fragment_maps>', `{float a=h21(vec2(vEx.z,2.1))-.5,b=h21(vec2(vEx.z,5.3))-.5;vec2 q=vRm*1.6+vEx.z*9.;
        vec3 k=vec3(a*.05+(vn(q)-.5)*.035,b*.04+(vn(q+4.)-.5)*.035,0.);normal=normalize(normal+k);}`);
  });
  M.room = room;

  // clear glass over a real interior: only its reflection adds light
  const glass = new THREE.MeshStandardMaterial({ roughness: 0.03, color: '#0a0f10', transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  glass.userData.noCast = true; M.glass = glass;
  const car = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.04 });
  M.paint = car; M.carGlass = new THREE.MeshStandardMaterial({ color: '#05080a', roughness: 0.03, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); // tinted, over a real cabin
  M.carGlass.userData.noCast = true;
  M.darkGlass = new THREE.MeshStandardMaterial({ color: '#0b0f11', roughness: 0.04, metalness: 0.1 }); // opaque: windows with nothing built behind them

  M.cloth = std(null, { roughness: 0.95, side: THREE.DoubleSide }); patch(M.cloth, 'diffuseColor.rgb*=mix(.8,1.1,fbm(vec2(vW.x*2.,vW.y*3.)));');
  M.copper = std(plaster, { roughness: 0.7 }, 0.3); patch(M.copper, 'float s=abs(fract((vW.x+vW.z)/.55)-.5);diffuseColor.rgb*=mix(.62,1.,smoothstep(.0,.05,s))*mix(.8,1.15,fbm(vec2((vW.x+vW.z)*2.,vW.y*.6)));');
  /* Buildings too far away to model: the whole front is drawn in the shader, so every one has its own windows, trims and shops.
     ex = seed, kind (0 tenement, 1 loft, 2 post-war, 3 tower, 4 bare side wall, 5 pre-war apartment house on a limestone foot, 6 its sides and back; + 10 for shops below), width, height; uv = metres. */
  const far = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  patch(far, `
    float sd=vEx.x,W=vEx.z,H=vEx.w,shop=step(9.5,vEx.y),kd=vEx.y-shop*10.,ap=step(4.5,kd),foot=ap*(1.-step(5.5,kd));kd*=1.-ap;vec2 u=vRm;vec2 aa=max(fwidth(u),vec2(.002));float a=max(aa.x,aa.y);
    float s1=h21(vec2(sd,1.3)),s2=h21(vec2(sd,7.7)),s3=h21(vec2(sd,3.9));
    vec3 wall=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,.7)*mix(.86,1.08,fbm(vec2(vW.x+vW.z,vW.y*.4)*.3))*(.93+.14*vn(vec2((vW.x+vW.z)*3.,vW.y*9.)));
    vec3 trim=s1<.4?wall*1.45+.05:s1<.7?vec3(.42,.38,.31):wall*.55;vec3 c=wall;
    float gh=shop>.5?4.:0.,fh=kd<.5?3.25:kd<1.5?3.8:2.95,top=H-(kd<1.5?1.2:.7);float n=max(1.,floor((top-gh)/fh+.4));fh=(top-gh)/n;
    float bw=ap>.5?2.9+s2*.6:kd<.5?2.1+s2*.5:kd<1.5?3.2:kd<2.5?3.1+s2:2.6;float nb=max(1.,floor(W/bw+.4));bw=W/nb;
    vec2 g=vec2(u.x/bw,(u.y-gh)/fh),id=floor(g),q=(fract(g)-.5)*vec2(bw,fh);float in0=step(gh,u.y)*step(u.y,top)*step(0.,u.x)*step(u.x,W);
    vec2 ws=kd<.5?vec2(.5,.88):kd<1.5?vec2(1.2,1.25):kd<2.5?vec2(.95,.72):vec2(1.05,1.);
    float bare=kd>3.5?step(.8,h21(vec2(id.x,sd)))*step(.35,h21(id+sd)):1.;ws*=kd>3.5?vec2(.45,.6):vec2(1.);if(ap>.5&&h21(vec2(min(id.x,nb-1.-id.x),sd))<.45)q.x=abs(q.x)-.62;
    float y3=gh+3.*fh,lime=foot*(1.-step(y3,u.y));if(lime>.5)c=mix(vec3(.6,.53,.42),wall,.25)*(1.-.22*bar2(fract(u.y/.8),.09,aa.y/.8)*step(gh,u.y));if(ap>.5)trim=mix(vec3(.55,.48,.38),wall,.45);
    float hd=h21(id+sd*3.1),e=max(abs(q.x)-ws.x,abs(q.y)-ws.y);float win=(1.-smoothstep(-a,a,e))*in0*bare;
    float lx=1.-smoothstep(ws.x+.1-aa.x,ws.x+.1+aa.x,abs(q.x));
    float lint=lx*(smoothstep(ws.y-aa.y,ws.y+aa.y,q.y)*(1.-smoothstep(ws.y+.24-aa.y,ws.y+.24+aa.y,q.y))+smoothstep(-ws.y-.14-aa.y,-ws.y-.14+aa.y,q.y)*(1.-smoothstep(-ws.y-aa.y,-ws.y+aa.y,q.y)))*in0*bare*(kd<1.5||kd>3.5?1.:.35);
    c=mix(c,trim,lint);
    if(ap>.5)c=mix(c,vec3(.6,.54,.44),foot*max(bar2(u.y-y3+.25,.5,aa.y),bar2(u.y-top+2.*fh+.2,.35,aa.y)));else if(kd<1.5&&s3>.4)c=mix(c,trim,(1.-smoothstep(.09,.09+aa.y,abs(q.y+fh*.5-.1)))*in0*.8);
    if(kd<1.5){c=mix(c,trim*.8,smoothstep(top+.2-aa.y,top+.2+aa.y,u.y));c*=mix(1.,.62,smoothstep(top-.5,top+.15,u.y)*(1.-step(top+.2,u.y)));}
    vec3 gl=mix(vec3(.035,.045,.055),vec3(.09,.12,.15),smoothstep(-ws.y,ws.y,q.y)*(.4+.6*hd));
    float bl=step(.45,hd)*step(ws.y-2.*ws.y*(.15+.6*fract(hd*7.3)),q.y);gl=mix(gl,vec3(.5,.47,.41)*(.7+.4*fract(hd*13.)),bl*.8);gl=mix(gl,vec3(.8,.55,.28),step(.93,hd)*(1.-bl)*.7);
    gl*=mix(.35,1.,smoothstep(0.,.22,ws.y-q.y))*mix(.5,1.,smoothstep(0.,.12,q.x+ws.x));
    float fr=max(1.-smoothstep(.035,.035+a,abs(q.y)),smoothstep(-.07-a,-.07+a,e));if(kd>.5&&kd<3.5){float m=ws.x*.66;fr=max(fr,1.-smoothstep(.03,.03+a,m*.5-abs(mod(q.x+ws.x,m)-m*.5)));}
    gl=mix(gl,s2>.5?vec3(.05):vec3(.55,.53,.48),fr*.85);c=mix(c,gl,win);
    if(shop>.5&&u.y<4.){float sw=W/max(1.,floor(W/5.5+.5));float k=floor(u.x/sw),x=fract(u.x/sw)*sw;float h1=h21(vec2(k,sd)),h2=h21(vec2(k,sd+4.));
      vec3 sg=h1<.2?vec3(.62,.58,.5):h1<.4?vec3(.12,.25,.17):h1<.6?vec3(.34,.07,.06):h1<.8?vec3(.07,.12,.22):vec3(.05);
      vec3 gs=mix(vec3(.05,.05,.055),vec3(.55,.4,.24)*(.35+.65*vn(vec2(x*3.,u.y*2.)+sd)),step(.35,h2)*.8);gs=mix(gs,vec3(.03),1.-smoothstep(.04,.04+aa.x,abs(mod(x,1.6)-.1)));gs=mix(gs,sg*.4,step(u.y,.55));
      c=u.y>3.75?trim:u.y>3.05?mix(sg,vec3(.75,.7,.6)*step(.2,h1)+.03,step(abs(u.y-3.4),.13)*step(abs(x-sw*.5),sw*.28)*step(.3,h21(vec2(floor(x*5.),k+sd)))*.8):gs;c=mix(c,wall,1.-smoothstep(.2,.2+aa.x,min(x,sw-x)));win=u.y<3.05?.8:0.;}
    diffuseColor.rgb=c*mix(.68,1.,smoothstep(0.,1.4,u.y));vWin=win;`, 'roughnessFactor=mix(roughnessFactor,.12,vWin*.85);', s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ex;varying vec4 vEx;varying vec2 vRm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEx=ex;vRm=uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vEx;varying vec2 vRm;float vWin=0.;float bar2(float x,float w,float a){return smoothstep(-a,a,x)-smoothstep(w-a,w+a,x);}');
  }); M.far = far;
  return { M, sky };
}
export type Mats = Awaited<ReturnType<typeof loadMaterials>>;

export const KERB = 0.15;
export function disc(B: Batch, m: string, x: number, y: number, z: number, r: number, uv: readonly number[] | null, col: Col = [1, 1, 1], n = 20) {
  const P = (a: number, k: number): V3 => [x + Math.cos(a) * r * k, y, z + Math.sin(a) * r * k], U = (a: number, k: number) => (uv ? [uv[0] + (uv[2] - uv[0]) * (0.5 + Math.cos(a) * 0.5 * k), uv[1] + (uv[3] - uv[1]) * (0.5 + Math.sin(a) * 0.5 * k)] : [0, 0]);
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832; B.quad(m, P(0, 0), P(b, 1), P(a, 1), P(a, 1), col, [...U(0, 0), ...U(b, 1), ...U(a, 1), ...U(a, 1)]); }
}
