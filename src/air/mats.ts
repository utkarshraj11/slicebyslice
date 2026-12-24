/* Materials of the realistic map. Walls, windows and roofs near a pizzeria come from the street scene's kit; here are the
   ones only seen from the air: ground, water, sky, towers, and the lights at dusk. */
import * as THREE from 'three';
import { patch, type Mats } from '../street/kit';
import { RIDE } from './brooklyn-bridge';

export const uniforms = { night: { value: 0 }, time: { value: 0 }, /** metres of clear air before the haze starts */ clear: { value: 750 } };
type Shader = THREE.WebGLProgramParametersWithUniforms;
/** Chain another change onto a material's shader. */
function hook(m: THREE.Material, key: string, fn: (s: Shader) => void) {
  const was = m.onBeforeCompile, k = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => { was.call(m, s, r); fn(s); }; m.customProgramCacheKey = () => k.call(m) + key;
}
export const haze = (m: THREE.Material) => hook(m, 'haze', s => { s.uniforms.uClear = uniforms.clear; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uClear;').replace('#include <fog_fragment>', 'float hz=max(vFogDepth-uClear,0.)*fogDensity;gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,1.-exp(-hz*hz));'); });
const NIGHT = 'uniform float uNight;';
export const glow = (m: THREE.Material, glsl: string) => hook(m, glsl, s => {
  s.uniforms.uNight = uniforms.night;
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NIGHT).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{${glsl}}`);
});

const std = (o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, ...o });
const EX = (s: Shader, extra = '') => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ex;varying vec4 vEx;varying vec2 vRm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEx=ex;vRm=uv;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vEx;varying vec2 vRm;float vWin=0.,vLit=0.;' + extra);
};
/** A stripe between lo and hi of every period, softened to its average once it is thinner than a pixel. */
const BAR = 'float bar(float x,float lo,float hi,float w){float b=smoothstep(lo-w,lo+w,x)-smoothstep(hi-w,hi+w,x);return mix(b,hi-lo,smoothstep(.25,.9,w));}';

export function airMaterials(M: Mats['M']) {
  /* ---------- ground ---------- */
  M.road = std(); patch(M.road, 'float a=fbm(vW.xz*.021),b=fbm(vW.xz*.33+7.),c=vn(vW.xz*2.7);diffuseColor.rgb*=mix(.74,1.2,a)*mix(.86,1.12,b)*mix(.95,1.05,c);float k=fbm(vW.xz*.09+40.);diffuseColor.rgb*=mix(1.,.8,smoothstep(.56,.6,k));');
  M.pave = std(); patch(M.pave, 'float a=fbm(vW.xz*.05),b=fbm(vW.xz*.7);diffuseColor.rgb*=mix(.8,1.14,a)*mix(.88,1.1,b);');
  // pavement along a street front (uv: metres along it, metres in from the road): a granite kerb, concrete flags in two rows, some newer than others
  M.flag = std(); patch(M.flag, `vec2 w=max(fwidth(vRm),vec2(.001)),g=(vRm-vec2(0.,.2))/vec2(1.5,1.4),f=fract(g),e=w/vec2(1.5,1.4);float h=h21(floor(g)),kerb=1.-smoothstep(.2-w.y,.2+w.y,vRm.y),far=smoothstep(.25,.9,max(e.x,e.y));
    float flag=mix(.8,1.06,h)*mix(1.,1.22,step(.9,h));diffuseColor.rgb*=mix(mix(flag,.95,far)*(1.-.5*max(bar(f.x,0.,.03,e.x),bar(f.y,0.,.03,e.y))),mix(1.12,.7,bar(fract(vRm.x/1.8),0.,.02,w.x/1.8)),kerb);
    float a=fbm(vW.xz*.05),b=fbm(vW.xz*.7);diffuseColor.rgb*=mix(.84,1.12,a)*mix(.84,1.12,b)*mix(.86,1.,smoothstep(3.,2.5,vRm.y));`, '', s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRm=uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRm;' + BAR);
  });
  M.yard = std(); patch(M.yard, `float n=fbm(vW.xz*.16),m=vn(vW.xz*1.1);vec3 g=mix(vec3(.052,.085,.028),vec3(.12,.15,.05),m);vec3 e=mix(vec3(.2,.19,.17),vec3(.33,.31,.28),m);
    diffuseColor.rgb*=mix(e,g,smoothstep(.42,.52,n));`);
  M.lawn = std(); patch(M.lawn, 'float a=fbm(vW.xz*.045),b=fbm(vW.xz*.5),c=vn(vW.xz*3.);diffuseColor.rgb*=mix(.72,1.25,a)*mix(.82,1.14,b)*mix(.9,1.1,c);');
  M.paint2 = std({ roughness: 0.8, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  patch(M.paint2, 'diffuseColor.a=smoothstep(.2,.55,fbm(vW.xz*1.7)*.6+.25)*.8;'); M.paint2.userData.noCast = true;
  M.land = std(); patch(M.land, 'float a=fbm(vW.xz*.02),b=fbm(vW.xz*.2);diffuseColor.rgb*=mix(.7,1.2,a)*mix(.8,1.15,b);');
  for (const k of ['road', 'pave', 'flag', 'yard', 'lawn', 'land']) M[k].userData.noCast = true;
  // street lamps: at dusk the roadway, its paint and the pavements glow in warm pools
  for (const [k, v] of [['road', 2.6], ['pave', 1.1], ['flag', 1.1], ['paint2', 1.1], ['land', 1.1]] as const) glow(M[k], `float p=vn(vW.xz*.09+3.);p*=p;totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.6,.28)*uNight*uNight*(.07+1.7*p*p)*${v.toFixed(1)};`);

  /* ---------- roofs: silver paint, gravel and tar with patches and seams ---------- */
  M.top = std({ roughness: 0.9 });
  patch(M.top, 'float a=fbm(vW.xz*.13+vW.y),b=fbm(vW.xz*.9),c=vn(vW.xz*.22+vW.y*3.);diffuseColor.rgb*=mix(.74,1.12,a)*mix(.88,1.09,b)*mix(1.,.82,smoothstep(.66,.7,c));');

  /* ---------- towers ----------  ex = seed, kind, width, height; kinds: 0 glass curtain wall, 1 stone piers with dark
     strips of windows, 2 white bands and ribbon windows, 3 a steel or stone grid */
  M.tower = std({ roughness: 0.85 });
  patch(M.tower, `
    float sd=vEx.x,kd=vEx.y,W=vEx.z;vec2 u=vRm;vec2 aa=max(fwidth(u),vec2(.001));vec3 base=diffuseColor.rgb*(.9+.2*fbm(vec2((vW.x+vW.z)*.05,vW.y*.02)));
    float fh=kd<.5?3.9:3.6,bw=kd<.5?1.6:kd<1.5?2.5:kd<2.5?3.:2.9;bw=W/max(1.,floor(W/bw+.5));vec2 g=vec2(u.x/bw,u.y/fh),id=floor(g),f=fract(g),w=aa/vec2(bw,fh);
    float h=h21(id+sd*3.7),hz=h21(vec2(floor(g.x/3.),id.y)+sd);vec3 gl=mix(vec3(.03,.042,.055),vec3(.075,.1,.125),h);gl=mix(gl,vec3(.42,.4,.36),step(.72,h21(id*1.3+sd))*.55*(1.-smoothstep(.3,1.,w.y)));
    vec3 c;float win;
    if(kd<.5){float s=bar(f.y,0.,.2,w.y),m=bar(f.x,0.,.07,w.x);c=mix(base*mix(.78,1.16,hz),base*.6,s*.7);c=mix(c,vec3(.33,.35,.37),m*.45);win=1.-s*.35;}
    else if(kd<1.5){float p=bar(f.x,0.,.46,w.x),s=bar(f.y,0.,.36,w.y);c=mix(gl,base*.5,s);c=mix(c,base,p);win=(1.-p)*(1.-s);}
    else if(kd<2.5){float s=bar(f.y,0.,.46,w.y),m=bar(f.x,0.,.05,w.x);c=mix(mix(gl*1.5,vec3(.16,.25,.32),.6),vec3(.4),m*.5);c=mix(c,base,s);win=1.-s;}
    else{float s=bar(f.y,0.,.34,w.y),p=bar(f.x,0.,.3,w.x),k=max(s,p);c=mix(gl,base,k);win=1.-k;}
    if(u.y<4.6&&vW.y<5.){c=mix(vec3(.09,.08,.07),base*.8,bar(f.x,0.,.3,w.x));win=.4;}
    diffuseColor.rgb=c*mix(.6,1.,smoothstep(0.,26.,vW.y));vWin=win;vLit=win*step(.7,h21(id*vec2(.37,1.9)+sd))*(.1+.9*h*h);`,
    'roughnessFactor=mix(roughnessFactor,.1,vWin*.92);', s => {
      EX(s, BAR);
      s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=vEx.y<.5?.62*vWin:.12*vWin;');
    });
  glow(M.tower, 'totalEmissiveRadiance+=mix(vec3(1.,.7,.36),vec3(1.,.9,.74),step(.6,fract(vEx.x*7.7)))*vLit*uNight*uNight*1.2;');
  // the street kit's drawn fronts, with their windows lit
  hook(M.far, 'lit', s => { s.uniforms.uNight = uniforms.night; s.fragmentShader = s.fragmentShader.replace('float vWin=0.;', 'float vWin=0.,vLit=0.;' + NIGHT).replace('vWin=win;', 'vWin=win;vLit=win*(shop>.5&&u.y<4.?1.4:step(.68,fract(hd*17.3)));').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.66,.32)*vLit*uNight*uNight*1.1;'); });
  hook(M.room, 'lit', s => { s.uniforms.uNight = uniforms.night; s.fragmentShader = s.fragmentShader.replace('vec3 vRoom;', 'vec3 vRoom;' + NIGHT).replace('totalEmissiveRadiance=vRoom;', 'totalEmissiveRadiance=vRoom*mix(1.,vEx.w>.5?1.6:.9,uNight);'); });

  /* ---------- trees seen from above: a lumpy crown, dark in its folds ---------- */
  M.crown = std({ roughness: 1, envMapIntensity: 0.8 });
  patch(M.crown, `float rim=abs(dot(normalize(vNormal),normalize(vViewPosition)));if(vW.y>2.8&&rim<.6&&vn(vW.xz*1.9+vW.y*1.5)>rim*1.5+.12)discard;float a=vn(vW.xz*1.6+vW.y*1.1),b=vn(vW.xz*4.3+vW.y*3.7+9.);diffuseColor.rgb*=mix(-.05,1.05,a*.5+b*.5)*mix(.3,1.05,smoothstep(-.6,.8,vWN.y));`, '', s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(vec3(vn(vW.xy*2.9),vn(vW.yz*2.9+3.),vn(vW.zx*2.9+6.))-.5)*1.5);'); });

  /* ---------- cars ----------  see vehicles.ts for `kind`; carLit = the moving ones, their lamps lit at dusk; carDeck = those on the Brooklyn Bridge */
  for (const k of ['car', 'carLit', 'carDeck']) {
    M[k] = std({ roughness: 0.3, metalness: 0.15 });
    patch(M[k], '', 'if(vW.y<.08)roughnessFactor=1.;else if(vKind>4.5)roughnessFactor=.07;', s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kind;attribute vec3 alt;attribute vec3 altN;varying float vKind;')
        .replace('#include <color_vertex>', 'vColor=color*(kind<.5?instanceColor:vec3(1.));vKind=kind;').replace('#include <beginnormal_vertex>', 'float cab=step(.5,instanceColor.r-instanceColor.b),big=kind>1.5&&kind<2.5?cab:max(cab,step(.5,fract(float(gl_InstanceID)*.618034)));vec3 objectNormal=normal+altN*big;')
        .replace('#include <begin_vertex>', 'vec3 transformed=position+alt*big;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vKind;');
    });
    if (k === 'carDeck') hook(M[k], 'ride', s => { s.vertexShader = s.vertexShader.replace('void main() {', RIDE + 'varying float vLow;void main() {vLow=position.y;').replace('#include <defaultnormal_vertex>', 'float turn=ride(instanceMatrix[3].xz).w;objectNormal.xz=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*objectNormal.xz;\n#include <defaultnormal_vertex>')
      .replace('#include <project_vertex>', '{vec3 w=(instanceMatrix*vec4(transformed,1.)).xyz;vec4 q=ride(w.xz);if(instanceMatrix[1].y>.01)transformed=(inverse(instanceMatrix)*vec4(q.x,w.y+q.y,q.z,1.)).xyz;}\n#include <project_vertex>');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLow;').replace('if(vW.y<.08)', 'if(vLow<.05)'); }); // the dark patch under a car must not shine up here either
    if (k !== 'car') glow(M[k], 'if(vKind>1.5&&vKind<4.5)totalEmissiveRadiance+=(vKind<3.5?vec3(1.,.8,.5)*3.5:vec3(1.,.03,.015)*2.)*uNight;');
  }

  /* ---------- walkers ----------  limb = which way a part swings, the height it hangs from, what colours it (0 its own, 1 coat, 2 trousers, 3 skin and hair).
     A step is as long as the way walked, so feet don't slide: the phase is the distance along the street. */
  M.folk = std({ roughness: 0.85 });
  patch(M.folk, '', '', s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 limb;')
    .replace('#include <color_vertex>', 'float who=fract(float(gl_InstanceID)*.618034);vColor=color*(limb.z<.5?vec3(1.):limb.z<1.5?instanceColor:limb.z<2.5?mix(vec3(.025,.03,.045),vec3(.17,.15,.12),who*who):mix(vec3(.62,.38,.27),vec3(.13,.07,.045),fract(who*7.)));')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vec2 way=instanceMatrix[0].xz;float ph=dot(instanceMatrix[3].xz,way)/max(.001,length(way))*4.4+who*6.283,a=sin(ph)*.42*limb.x,hang=limb.y-position.y;
      transformed.x+=sin(a)*hang;transformed.y+=(1.-cos(a))*hang+(limb.y>0.?abs(cos(ph))*.03:0.);`); });

  /* ---------- water ---------- */
  M.river = std({ color: '#2f4a55', vertexColors: false, roughness: 0.16, metalness: 0.0 });
  patch(M.river, 'float a=fbm(vW.xz*.004),b=fbm(vW.xz*vec2(.012,.02)+30.);diffuseColor.rgb*=mix(.75,1.3,a)*mix(.85,1.15,b);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.115,.1),smoothstep(.5,.8,b)*.22);', '', s => {
    s.uniforms.uT = uniforms.time;
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform float uT;
      float wave(vec2 p){return vn(p*.21+vec2(uT*.22,uT*.13))*1.5+vn(p*.52+vec2(-uT*.3,uT*.36))*.62+vn(p*1.3+vec2(uT*.7,-uT*.5))*.26+vn(p*.05+uT*.05)*2.6;}
      void main() {`)
      .replace('#include <normal_fragment_maps>', `{float d=length(vViewPosition),e=max(.35,d*.0016);vec2 p=vW.xz;float h=wave(p);vec3 n=normalize(vec3(-(wave(p+vec2(e,0.))-h)/e,3.2+d*.0011,-(wave(p+vec2(0.,e))-h)/e));normal=normalize((viewMatrix*vec4(n,0.)).xyz);}`);
  }); M.river.userData.noCast = true;
  M.foam = std({ transparent: true, depthWrite: false, color: '#ffffff', roughness: 1 });
  // a wake: churned water straight behind the hull, two arms spreading from the bow (uv: 0 bow..1 end, -1..1 across; red = hull width, green = how fast the boat went there)
  patch(M.foam, `float u=vRm.x,v=abs(vRm.y),hw=vColor.r*.5,n=vn(vW.xz*.35)*.55+vn(vW.xz*1.1)*.45;
    float churn=exp(-pow(v/(hw*(1.+u*1.6)),2.)*1.4)*pow(1.-u,1.6)*smoothstep(.05,.2,u);float arm=exp(-pow((v-hw*.8-u*.8)/(.02+u*.06),2.))*pow(1.-u,2.)*.8;
    diffuseColor.a=max(churn*.75,arm*.6)*smoothstep(.2,.75,n+.12*(1.-u))*vColor.g;diffuseColor.rgb=vec3(.78,.85,.88);`, '', s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRm=uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRm;');
  }); M.foam.userData.noCast = true;
  // the Brooklyn Bridge's stone: big rough blocks in courses, some darker than others, streaked by rain and dark at the waterline
  M.ashlar = std(); patch(M.ashlar, `float side=abs(vWN.x)>abs(vWN.z)?vW.z:vW.x;vec2 g=abs(vWN.y)>.7?vW.xz/2.:vec2(side/2.1,vW.y/.95),w=max(fwidth(g),vec2(.001));g.x+=.5*mod(floor(g.y),2.);vec2 f=fract(g);float far=smoothstep(.3,1.,w.y),h=h21(floor(g));
    diffuseColor.rgb*=mix(mix(.8,1.14,h),.98,far)*(1.-.38*max(bar(f.x,0.,.05,w.x),bar(f.y,0.,.1,w.y)))*mix(.92,1.06,vn(vec2(side*3.,vW.y*4.)))*mix(.74,1.12,fbm(vec2(side*.4,vW.y*.05)))*mix(.55,1.,smoothstep(-2.4,.6,vW.y));`, '', s => { s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + BAR); });
  // the Brooklyn Bridge's cables, stays and trusses (`wire` in brooklyn-bridge.ts; normal = along the bar, uv = side, radius): at least a pixel wide, and as faint as they are thinner than that, so they never flicker
  M.wire = std({ roughness: 0.7, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }); M.wire.userData.noCast = true; const px = { value: 0.0004 };
  (M.wire as unknown as { onBeforeRender(r: THREE.WebGLRenderer, _: THREE.Scene, cam: THREE.Camera): void }).onBeforeRender = (r, _, cam) => { px.value = 2 / (cam.projectionMatrix.elements[5] * (r.getRenderTarget()?.height ?? r.domElement.height)); };
  patch(M.wire, 'diffuseColor.a=vFine;if(vColor.r>1.5){diffuseColor.rgb=vec3(.5,.48,.44);diffuseColor.a*=1.-vSide*vSide;}', '', s => { s.uniforms.uPx = px;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uPx;varying vec3 vAcross,vFront;varying float vSide,vFine;')
      .replace('#include <project_vertex>', `vec4 mvPosition=modelViewMatrix*vec4(transformed,1.);{vec3 way=normalize((modelViewMatrix*vec4(normal,0.)).xyz);vAcross=normalize(cross(way,normalize(mvPosition.xyz)));vFront=cross(way,vAcross);
        float wide=max(uv.y,-mvPosition.z*uPx*.6);vSide=uv.x;vFine=uv.y/wide;mvPosition.xyz+=vAcross*uv.x*wide;}gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAcross,vFront;varying float vSide,vFine;').replace('#include <normal_fragment_maps>', 'normal=normalize(vAcross*vSide+vFront*sqrt(max(0.,1.-vSide*vSide)));');
  }); glow(M.wire, 'if(vColor.r>1.5)totalEmissiveRadiance+=vec3(1.,.84,.6)*5.*uNight;'); // lamps are coloured above 1
  M.cable = std({ roughness: 0.6 }); M.cable.userData.noCast = true; M.glassy = std({ roughness: 0.12, metalness: 0.4 });
  // haze only starts some way off, so what is near keeps its colour
  for (const m of Object.values(M)) haze(m);
  return M;
}

/* ---------- sky ---------- */
export interface Light { sun: THREE.Vector3; sunCol: string; sunI: number; top: string; low: string; fog: string; env: number; night: number; haze: number; exposure: number }
/** The sky as a dome round the camera; below the horizon it is the haze, and for reflections the city's own grey. */
export function sky() {
  const u = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, fog: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, ground: { value: 0 }, night: uniforms.night };
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader: `uniform vec3 top,low,fog,sun,sunCol;uniform float ground,night;varying vec3 d;
      float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 T=mix(top,vec3(dot(top,vec3(.3,.5,.2)))*1.25,ground*.72),c=mix(low,T,1.-exp(-y*5.));
        vec2 q=v.xz/(y+.12)*1.4;float k=n(q)*.5+n(q*2.3+4.)*.3+n(q*5.+9.)*.2;c=mix(c,mix(low*1.12,vec3(1.)*max(low.r,low.b),.35),smoothstep(.52,.8,k)*smoothstep(.02,.2,y)*.55*(1.-night));
        float s=max(dot(v,sun),0.);c+=sunCol*(pow(s,700.)*9.+pow(s,18.)*.16);c=mix(fog,c,smoothstep(-.01,.07,v.y));c=mix(c,mix(low,vec3(.16,.165,.17),.72)*mix(1.,.25,night),ground*smoothstep(.0,-.08,v.y));gl_FragColor=vec4(c,1.);}` });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(8000, 48, 24), m); dome.frustumCulled = false; dome.renderOrder = -1;
  return { dome, u };
}
