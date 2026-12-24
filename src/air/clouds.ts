/* Where the map ends: banks of cloud over everything with no pizzeria on it, New Jersey past Hoboken and Newport, Brooklyn and
   Queens past DUMBO, Prospect Park and Midwood, like the part of a game's map nobody has been to. Their height and light are
   worked out once for each time of day into one picture of the whole land; every pixel then walks through them (cloudPass). */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { CopyShader } from 'three/examples/jsm/shaders/CopyShader.js';
import { rng, type Mats } from '../street/kit';
import { uniforms } from './mats';
import { DUM, HOB, MWD, NEW, PRK, on, type Grid } from './plan';

type XY = readonly [number, number];
/** The land the clouds lie on, each bank from its river's edge to out of sight. */
const BANKS: XY[][] = [
  [[-4900, -4600], [-930, -4600], [-905, -1700], on(HOB, -820, 165), on(HOB, 112, 152), [-800, 330], [-790, 640], [-900, 880], [-1200, 1180], [-1650, 1500], [-4900, 2000]], // New Jersey
  [[830, -4600], [5600, -4600], [5600, 3900], [900, 3900], [660, 2100], [560, 1250], [500, 900], [505, 720], [560, 560], on(DUM, -96, 70), on(DUM, 250, 70), [900, 150], [860, -250], [800, -1200]], // Brooklyn and Queens
];
/** What stays clear of them: [grid, along from, to, out from, to, how round its corners are]. */
const CLEAR: [Grid, number, number, number, number, number][] = [[HOB, -838, 74, -382, 400, 70], [NEW, -50, 335, -250, 400, 90], [DUM, -285, 350, -220, 300, 100], [PRK, -200, 320, -200, 235, 120], [MWD, -165, 170, -155, 170, 100]];

const local = (g: Grid, x: number, z: number) => [(x - g.x) * g.dx + (z - g.z) * g.dz, (x - g.x) * g.dz - (z - g.z) * g.dx];
const hash = (i: number, j: number, k: number) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
const soft = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Smooth noise, 0 to 1. */
const noise = (x: number, z: number, k: number) => { const i = Math.floor(x), j = Math.floor(z), u = soft(0, 1, x - i), v = soft(0, 1, z - j); return (hash(i, j, k) * (1 - u) + hash(i + 1, j, k) * u) * (1 - v) + (hash(i, j + 1, k) * (1 - u) + hash(i + 1, j + 1, k) * u) * v; };

/** How far inside the bank a point lies, metres; below 0 it is clear. */
export function cover(x: number, z: number) {
  let c = -Infinity;
  for (const land of BANKS) { let d = Infinity, inside = false; land.forEach(([ax, az], i) => { const [bx, bz] = land[(i + 1) % land.length], ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))); d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t)); if (az > z !== bz > z && x < ax + ((z - az) / ez) * ex) inside = !inside; }); c = Math.max(c, inside ? d : -d); }
  c += 50 - noise(x / 480, z / 480, 21) * 130 * soft(-900, -1900, z); // it laps over the water a little
  for (const [g, a0, a1, o0, o1, r] of CLEAR) { const [a, o] = local(g, x, z), u = Math.max(a0 - a, a - a1) + r, v = Math.max(o0 - o, o - o1) + r; c = Math.min(c, Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - r); }
  return c - noise(x / 190, z / 190, 9) * 84 - noise(x / 70, z / 70, 12) * 26 + 38;
}

/** How high a bank's calm parts and its towering heads stand, metres, and how deep its billows are cut. */
const swell = (x: number, z: number): [number, number] => { const t = soft(0.42, 0.78, noise(x / 620, z / 620, 31) * 0.72 + noise(x / 230, z / 230, 33) * 0.28); return [12 + noise(x / 420, z / 420, 5) * 14 + 34 * t, 46 + 62 * t]; };
const RISE = 'float rise(float c){float k=clamp(c/240.,0.,1.);return pow(k*k*(3.-2.*k),.65);}', rise = (c: number) => soft(0, 240, c) ** 0.65;

/** How high the camera has to stay over a point, so that it never ends up inside the bank. */
export const above = (x: number, z: number) => { const c = cover(x, z), [h, a] = swell(x, z); return soft(-90, 70, c) * (52 + rise(c + 60) * (h + a)); };

/** The land the clouds are worked out on, and the step of the sheet they are drawn from. */
const X0 = -4900, Z0 = -4600, NX = 439, NZ = 355, STEP = 24, LOW = -150;
/** A lid just over the clouds. What lies under it is worked out for each pixel (cloudPass), so all it has to do is reach far enough: over the cloud, and over the ground its shadow falls on. */
export function clouds(M: Mats['M'], root: THREE.Object3D, phone: boolean) {
  const n = NX * NZ, P = new Float32Array(n * 3), UV = new Float32Array(n * 2), F = new Uint16Array(n * 4), I: number[] = [], half = THREE.DataUtils.toHalfFloat;
  for (let j = 0, i = 0; j < NZ; j++) for (let k = 0; k < NX; k++, i++) { const x = X0 + k * STEP, z = Z0 + j * STEP, c = cover(x, z), [h, a] = swell(x, z); P.set([x, c > LOW ? 24 * soft(LOW, -110, c) : -3, z], i * 3); UV[i * 2] = c; F.set([half(Math.max(-400, c)), half(h), half(a), 0], i * 4); }
  for (let j = 0; j + 1 < NZ; j++) for (let k = 0; k + 1 < NX; k++) { const p = j * NX + k, q = p + NX; if (Math.max(UV[p * 2], UV[p * 2 + 2], UV[q * 2], UV[q * 2 + 2]) > LOW) I.push(p, q, p + 1, q, q + 1, p + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); g.setIndex(I); g.addGroup(0, I.length, 0); g.addGroup(0, I.length, 1);
  const land = new THREE.DataTexture(F, NX, NZ, THREE.RGBAFormat, THREE.HalfFloatType); land.minFilter = land.magFilter = THREE.LinearFilter; land.needsUpdate = true;
  M.cloud = new THREE.ShaderMaterial({ vertexShader: 'varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: MARCH, defines: { N: phone ? 28 : 34 }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { land: { value: land }, field: { value: null }, fine: { value: null }, depth: { value: null }, eye: { value: new THREE.Vector4() }, sun: { value: new THREE.Vector3() }, lit: { value: new THREE.Color() }, dim: { value: new THREE.Color() }, deep: { value: new THREE.Color() }, lamp: { value: new THREE.Color() }, fog: { value: new THREE.Color() }, hz: { value: 0 }, shadow: { value: 0 }, uT: uniforms.time, uClear: uniforms.clear } }) as never;
  M.lid = new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 }) as never; // drawn first, so that each pixel is worked out once, from the nearest point of the lid
  const sheet = new THREE.Mesh(g, [M.lid, M.cloud]); sheet.name = 'cloud'; sheet.renderOrder = 1; sheet.frustumCulled = false; sheet.layers.set(1); root.add(sheet);
  sheet.raycast = (r, hits) => { const all: THREE.Intersection[] = []; THREE.Mesh.prototype.raycast.call(sheet, r, all); hits.push(...all.filter(h => h.uv!.x > 0)); }; // only what is under cloud is hidden by it
}

/* Where a point lies in the picture of the clouds: finer near the pizzerias (3 m), coarser toward the horizon (10 m). */
const WARP = `const vec2 mid=vec2(100.,-200.),lo=vec2(${Math.asinh((X0 - 100) / 1500)},${Math.asinh((Z0 + 200) / 1500)}),wide=vec2(${Math.asinh((X0 + (NX - 1) * STEP - 100) / 1500)},${Math.asinh((Z0 + (NZ - 1) * STEP + 200) / 1500)})-lo;
  vec2 toUv(vec2 p){return(asinh((p-mid)/1500.)-lo)/wide;}vec2 toLand(vec2 u){return mid+1500.*sinh(lo+u*wide);}`;
const HASH = 'vec3 h3(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}';
/** Height of the clouds, metres: balls heaped on balls, big ones and small, bent a little by a slow noise. */
const HEIGHT = `uniform sampler2D land;varying vec2 vUv;${WARP}${HASH}${RISE}
  float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h3(i).x,h3(i+vec2(1,0)).x,f.x),mix(h3(i+vec2(0,1)).x,h3(i+vec2(1,1)).x,f.x),f.y);}
  float heap(vec2 p){vec2 i=floor(p),f=p-i;float s=1.;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){vec2 g=vec2(a,b);vec3 r=h3(i+g);vec2 d=g+r.xy-f;float R=.42+.5*r.z,q=max(0.,1.-dot(d,d)/(R*R));s+=exp(14.*R*pow(q,.7))-1.;}return log(s)/14.;}
  void main(){vec2 p=toLand(vUv);vec4 l=texture2D(land,(p-vec2(${X0},${Z0})+${STEP / 2}.)/vec2(${NX * STEP},${NZ * STEP}));
    vec2 w=p+vec2(vn(p/190.),vn(p/190.+40.))*110.;w+=vec2(vn(w/50.+9.),vn(w/50.+70.))*20.;float a=heap(w/330.),b=heap(w/140.+11.),c=heap(w/60.+23.),d=heap(w/27.+37.),fuss=smoothstep(.35,.7,vn(p/260.+90.)*.6+a*.4);
    float k=l.x+(b-.5)*34.+(c-.4)*14.,h=rise(k)*(l.y+l.z*(a*.6+b*.4+(c*.2+d*.08)*fuss*smoothstep(60.,190.,k)-.14));gl_FragColor=vec4(max(h,8.*smoothstep(-34.,10.,k)),k,0.,1.);}`;
/** Kept for each point: height, how much sun and how much sky it gets, how far inside the bank it is. */
const LIGHT = `uniform sampler2D tall;uniform vec3 sun;varying vec2 vUv;${WARP}
  float H(vec2 p){return texture2D(tall,toUv(p)).x;}
  void main(){vec2 p=toLand(vUv),s=normalize(sun.xz);vec4 f=texture2D(tall,vUv);float h=f.x,up=sun.y/length(sun.xz),dark=0.,t=5.,sky=0.;
    for(int i=0;i<18;i++){dark=max(dark,(H(p+s*t)-h-t*up)/(9.+t*.2));t*=1.2;}
    vec2 e=vec2(6.,0.);vec3 n=normalize(vec3(H(p-e.xy)-H(p+e.xy),12.,H(p-e.yx)-H(p+e.yx)));float face=smoothstep(-.1,1.,dot(n,normalize(sun)));
    for(int i=0;i<12;i++){float a=float(i)*2.4,r=14.+float(i)*8.;sky+=clamp((H(p+vec2(cos(a),sin(a))*r)-h)/r*1.1,0.,1.);}
    gl_FragColor=vec4(h/180.,(1.-smoothstep(0.,1.,dark))*face,1.-sky/12.,(f.y+60.)/255.);}`;
/** The highest cloud round each corner of the lid. */
const TOP = `uniform sampler2D tall;varying vec2 vUv;${WARP}void main(){vec2 p=vec2(${X0},${Z0})+(vUv*vec2(${NX},${NZ})-.5)*${STEP}.;float h=0.;for(int i=-3;i<4;i++)for(int j=-3;j<4;j++)h=max(h,texture2D(tall,toUv(p+vec2(i,j)*8.)).x);gl_FragColor=vec4(h/255.);}`;
/** A cube of small puffs, balls heaped on balls in three sizes, that repeats on every side. */
function puffs(n = 64) {
  const R = rng(404), sum = new Float32Array(n ** 3), at = (a: number) => (a + n) % n;
  for (const [cells, w] of [[4, 0.5], [9, 0.3], [18, 0.2]]) { const s = n / cells, one = new Float32Array(n ** 3); for (let q = 0; q < cells ** 3; q++) { const r = s * (0.75 + R() * 0.5), x = ((q % cells) + R()) * s, y = ((Math.floor(q / cells) % cells) + R()) * s, z = (Math.floor(q / cells / cells) + R()) * s; for (let k = Math.ceil(z - r); k < z + r; k++) for (let j = Math.ceil(y - r); j < y + r; j++) for (let i = Math.ceil(x - r); i < x + r; i++) { const v = 1 - ((i - x) ** 2 + (j - y) ** 2 + (k - z) ** 2) / (r * r), p = (at(k) * n + at(j)) * n + at(i); if (v > one[p]) one[p] = v; } } one.forEach((v, i) => (sum[i] += v * w)); }
  const t = new THREE.Data3DTexture(Uint8Array.from(sum, v => v * 255), n, n, n); t.format = THREE.RedFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

/** Walks from the lid along the line of sight: past the air over the clouds in long steps, then through the cloud until it is thick or something stands there. */
const MARCH = `uniform sampler2D field,depth;uniform highp sampler3D fine;uniform vec4 eye;uniform vec3 sun,lit,dim,deep,lamp,fog;uniform float hz,shadow,uT,uClear;varying vec3 vW;${WARP}
  float far(ivec2 o){float d=texelFetch(depth,min(ivec2(gl_FragCoord.xy)+o,textureSize(depth,0)-1),0).x;return eye.x*eye.y/(eye.y-d*(eye.y-eye.x));}
  void main(){vec3 o=cameraPosition,r=vW-o;float t=length(r);r/=t;float along=1./dot(r,-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]));
    vec4 D=vec4(far(ivec2(0)),far(ivec2(1,0)),far(ivec2(0,1)),far(ivec2(1,1)))*along;float end=max(max(D.x,D.y),max(D.z,D.w)),t0=-1.;if(t>end)discard;
    float px=eye.z*t,lod=max(0.,log2(px/3.2)),dull=smoothstep(2.,5.,px),down=abs(r.y)+.6*length(r.xz),T=1.,phase=pow(max(0.,dot(r,sun)),5.),was=0.,s=0.,go=1.;vec3 C=vec3(0.);
    for(int i=0;i<N;i++){vec3 p=o+r*t;vec4 f=textureLod(field,toUv(p.xz),lod);float c=f.w*255.-60.,H=f.x*180.,d=H-p.y,w=.45,n=.45;vec3 u=p+uT*vec3(.6,.1,.35);
      if(d>-28.){w=textureLod(fine,u/390.,0.).x;d+=(w-.45)*min(H*.8,36.);if(d>-8.&&d<20.){n=mix(textureLod(fine,u.zxy/118.,0.).x,.45,dull);d+=(n-.45)*min(H*.5,14.);}}
      if(d>4.&&was<0.&&go>1.1){float b=s*d/(d-was);t-=b;s-=b;go=1.;continue;} // overshot: back to where it went in
      float in1=max(d,0.),in0=max(was,0.);if(in1+in0>0.){ // the stretch behind us, as far as it ran through cloud
        float cut=s*(in0+in1)/(abs(d)+abs(was)+.001),thin=c<150.?smoothstep(-20.,90.,c+(w-.5)*70.+(n-.45)*30.):1.,a=1.-exp(-(.004+.09*thin)*.5*(min(1.,in0/11.)+min(1.,in1/11.))*cut);if(t0<0.)t0=t-cut;
        float bump=T>.5?(w-textureLod(fine,(u+sun*22.)/390.,0.).x+(n-.45)*.55)*smoothstep(.5,.85,T):0.,ray=f.y*clamp(1.+bump*2.,.3,1.5)*exp(-max(0.,d-8.)*.03);
        vec3 k=mix(deep,dim,clamp(f.z*1.25-.2+(w-.45)*.5+(n-.45)*.4,0.,1.))+lit*ray*(1.+1.5*phase*T)+lamp*(1.-smoothstep(0.,130.,c));C+=T*a*k;T*=1.-a;}
      if(T<.06||t>=end)break;was=d;s=min(d>0.?6.+t*.002+d*.8:max(-d/down,1.+t*.0025)*(go*=1.04),end-t);t+=s;}
    if(T>.06){float h=6.,h0=0.;was=min(was,0.);for(int i=0;i<11&&t+h0<end;i++){vec3 p=o+r*(t+h);float d=textureLod(field,toUv(p.xz),lod).x*180.-p.y;if(d>0.){ // out of steps, skimming a crest: coarsely on to where it comes down
      h0+=(h-h0)*was/(was-d);if(t+h0>end)break;vec4 f=textureLod(field,toUv((o+r*(t+h0)).xz),lod);float a=smoothstep(-10.,60.,f.w*255.-60.);C+=T*a*(mix(deep,dim,clamp(f.z*1.25-.2,0.,1.))+lit*f.y);T*=1.-a;if(t0<0.)t0=t+h0;break;}h0=h;was=d;h*=1.7;}}
    float A=min(1.,(1.-T)/.94);C*=A/max(.001,1.-T);
    if(t0>0.){vec4 v=clamp((D-t0)/max(1.,min(t,end)-t0),0.,1.);A*=dot(v,vec4(.25));C*=dot(v,vec4(.25));}
    vec3 P=o+r*min(D.x,end);float sh=smoothstep(-55.,35.,textureLod(field,toUv(P.xz+sun.xz*(48.-P.y/sun.y)),1.).w*255.-60.)*shadow*(1.-smoothstep(8.,24.,P.y));
    float air=max((t0>0.?t0:end)-uClear,0.)*hz;air=1.-exp(-air*air);C=mix(C,fog*A,air);A=1.-(1.-A)*(1.-sh*(1.-air));gl_FragColor=vec4(C,A);}`;

/** Sunlit side, shaded side, the folds between and the glow of the streets near the edge, by day and at dusk; how dark their shadow is. */
const LOOK: [number[], number[], number[], number[], number][] = [
  [[0.98, 0.87, 0.7], [0.23, 0.31, 0.45], [0.1, 0.15, 0.26], [0, 0, 0], 0.5],
  [[0.94, 0.46, 0.24], [0.12, 0.115, 0.185], [0.045, 0.045, 0.095], [0.05, 0.02, 0.005], 0.42]];

/** Draws the clouds over the finished picture, where the depth of everything else is known: `light` works out their shape and light for a time of day, `draw` returns the picture with them on it. */
export function cloudPass(renderer: THREE.WebGLRenderer, root: THREE.Object3D, depth: THREE.Texture, wide: number) {
  const sheet = root.getObjectByName('cloud') as THREE.Mesh, m = (sheet.material as THREE.ShaderMaterial[])[1], u = m.uniforms, quad = new FullScreenQuad(), copy = new ShaderPass(CopyShader), tallSize = Math.round(wide * 0.8125); let fitted = false;
  const target = (w: number, h: number, o: THREE.RenderTargetOptions) => new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, ...o });
  const paint = (to: THREE.WebGLRenderTarget, fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => { const f = new THREE.ShaderMaterial({ uniforms, fragmentShader, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', depthTest: false, depthWrite: false }); quad.material = f; renderer.setRenderTarget(to); quad.render(renderer); renderer.setRenderTarget(null); f.dispose(); };
  const field = target(wide, tallSize, {}), fine = puffs(); u.field.value = field.texture; u.fine.value = fine; u.depth.value = depth;
  return {
    light(k: number, sun: THREE.Vector3, fog: THREE.FogExp2) {
      const tall = target(wide, tallSize, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, generateMipmaps: false }), s = sun.clone().setY(Math.max(0.3, sun.y)).normalize(); // a lower sun would leave whole towns in their shadow
      paint(tall, HEIGHT, { land: u.land }); paint(field, LIGHT, { tall: { value: tall.texture }, sun: { value: s } });
      if (!fitted) { const top = target(NX, NZ, { generateMipmaps: false, minFilter: THREE.NearestFilter }), px = new Uint8Array(NX * NZ * 4), P = sheet.geometry.attributes.position; fitted = true; paint(top, TOP, { tall: { value: tall.texture } }); renderer.readRenderTargetPixels(top, 0, 0, NX, NZ, px); for (let i = 0; i < P.count; i++) if (px[i * 4]) P.setY(i, Math.max(P.getY(i), px[i * 4] + 23)); P.needsUpdate = true; top.dispose(); } // the lid comes down to just over the cloud: less air to walk through
      tall.dispose();
      const [lit, dim, deep, lamp, shadow] = LOOK[k]; u.sun.value.copy(s); u.fog.value.copy(fog.color); u.hz.value = fog.density; u.shadow.value = shadow; ([[u.lit, lit], [u.dim, dim], [u.deep, deep], [u.lamp, lamp]] as const).forEach(([q, c]) => q.value.setRGB(...c));
    },
    draw(from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget, cam: THREE.PerspectiveCamera) {
      if (!sheet.visible) return from; if (from !== to) copy.render(renderer, to, from, 0, false);
      u.eye.value.set(cam.near, cam.far, 2 / cam.projectionMatrix.elements[5] / to.height, 0); cam.layers.set(1); renderer.autoClear = false; renderer.setRenderTarget(to); renderer.clearDepth(); renderer.render(sheet, cam); renderer.autoClear = true; cam.layers.set(0); return to;
    },
    dispose() { field.dispose(); fine.dispose(); u.land.value.dispose(); quad.dispose(); copy.dispose(); },
  };
}
