/* Inside a pizzeria: loads the shop and the block outside its window, lights them, then lets you look around from one spot. */
import * as THREE from 'three';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { Batch, TILE, loadMaterials, frame, rng, type V3 } from './kit';
import { Signs } from './signs';
import { car } from './cars';
import { plantTrees, wind, type TreeAt } from './trees';

export interface StreetHandle { destroy(): void }
/** A pizzeria from inside, with its street. Metres: x along the shopfront, z out of it, y up. */
export interface Room {
  /** Where you stand (y is eye height) and what you face there. */
  spot: { at: V3; look: V3 };
  /** Middle of the ground that gets shadows, and where the reflections of the street and of the shop are taken. */
  sun: [x: number, z: number]; street: V3; room: V3;
  /** Traffic on Sixth Avenue, which only Joe's looks out on. */
  avenue?: boolean;
  /** Fills B and S and returns the street's trees. */
  build(B: Batch, S: Signs, root: THREE.Object3D): TreeAt[];
}
/** One per id in STREETS (store.ts), each downloaded only when opened. */
const ROOMS: Record<string, () => Promise<Room>> = { joes: () => import('./joes').then(m => m.joes), johns: () => import('./johns').then(m => m.johns), bennys: () => import('./bennys').then(m => m.bennys), basiles: () => import('./basiles').then(m => m.basiles), panello: () => import('./panello').then(m => m.panello), grimaldis: () => import('./grimaldis').then(m => m.grimaldis), ignazios: () => import('./ignazios').then(m => m.ignazios), difara: () => import('./difara').then(m => m.difara), pops: () => import('./pops').then(m => m.pops), lazzaras: () => import('./lazzaras').then(m => m.lazzaras), lindustrie: () => import('./lindustrie').then(m => m.lindustrie), mamas: () => import('./mamas').then(m => m.mamas), upside: () => import('./upside').then(m => m.upside) };
/** Sun: elevation from the sky picture, on the south-south-west so it rakes across the shopfronts. */
const SUN = new THREE.Vector3(-0.687 * 0.67, 0.742, 0.727 * 0.67).normalize(), SKY_SUN = 0.597, SKY_RANGE = 4;

export async function createStreet(host: HTMLElement, id: string, o: { base: string; still: boolean; onProgress(k: number): void; onReady(): void; aside(): number; signal: AbortSignal }): Promise<StreetHandle | null> {
  const phone = innerWidth < 760, renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  const quit = () => { renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); return null; };
  const lib = await Promise.all([ROOMS[id](), loadMaterials(o.base, k => o.onProgress(k * 0.6)), new RGBELoader().loadAsync(o.base + 'street/sky.hdr'), ...["700 20px 'DM Sans'", '700 20px Fraunces'].map(f => Promise.race([document.fonts.load(f).catch(() => 0), new Promise(r => setTimeout(r, 3000))]))]).catch(e => { quit(); throw e; });
  if (o.signal.aborted) return quit();
  const [shop, { M, sky }, hdr] = lib, tick = () => new Promise(r => setTimeout(r)); await tick();

  const scene = new THREE.Scene(), stat = new THREE.Group(); scene.add(stat);
  scene.fog = new THREE.FogExp2('#b9cbdc', 0.0019);
  const turn = SKY_SUN - Math.atan2(SUN.z, SUN.x); // turns the sky so its sun sits where the light comes from
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: sky }, turn: { value: turn }, k: { value: SKY_RANGE }, sun: { value: SUN } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader: `uniform sampler2D t;uniform float turn,k;uniform vec3 sun;varying vec3 d;void main(){vec3 n=normalize(d);float a=atan(n.z,n.x)+turn;vec2 uv=vec2(a/6.2831853+.5,asin(clamp(n.y,-1.,1.))/3.14159265+.5);
      vec3 c=textureLod(t,uv,0.).rgb*k;c=mix(c,vec3(.52,.62,.72),smoothstep(.10,-.02,n.y));float s=max(dot(n,sun),0.);c+=vec3(1.,.9,.7)*(pow(s,900.)*14.+pow(s,24.)*.18);gl_FragColor=vec4(c,1.);}`,
  })); dome.frustumCulled = false; dome.renderOrder = -1; scene.add(dome);

  const sun = new THREE.DirectionalLight('#ffe9cc', 4.3); sun.position.copy(SUN).multiplyScalar(160).add(new THREE.Vector3(shop.sun[0], 0, shop.sun[1])); sun.target.position.set(shop.sun[0], 0, shop.sun[1]); sun.castShadow = true;
  sun.shadow.mapSize.setScalar(phone ? 2048 : 4096); Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 55, bottom: -55, near: 20, far: 300 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.07; sun.shadow.radius = 2.2;
  scene.add(sun, sun.target);

  /* ---------- content ---------- */
  const S = new Signs(), sign = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ map: S.tex, vertexColors: true, roughness: 0.5, ...p });
  M.sign = sign({}); M.signLit = sign({ emissive: '#fff', emissiveMap: S.tex, emissiveIntensity: 0.9 }); M.decal = sign({ transparent: true, depthWrite: false });
  M.paintLine = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  M.paintLine.onBeforeCompile = s => { // worn road paint
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a=smoothstep(.22,.6,vn(vQ.xz*14.)*.5+vn(vQ.xz*2.6)*.4+vn(vQ.xz*50.)*.25)*.88;');
  };
  M.water = new THREE.MeshStandardMaterial({ color: '#20302e', roughness: 0.06, metalness: 0.1 }); M.spray = new THREE.MeshStandardMaterial({ color: '#e9f3f7', transparent: true, opacity: 0.35, roughness: 0.2, depthWrite: false });
  for (const k of ['decal', 'paintLine', 'water', 'spray', 'sign', 'signLit']) M[k].userData.noCast = true;
  const B = new Batch(TILE), trees = shop.build(B, S, stat); o.onProgress(0.7); await tick(); if (o.signal.aborted) return quit();
  B.build(M, stat); o.onProgress(0.8); await tick();
  plantTrees(phone ? trees.map(t => ({ ...t, far: t.far || Math.hypot(t.x, t.z - 6) > 26 })) : trees, M, stat);
  // heading uptown
  const R = rng(7), dir = new THREE.Vector3(0.731, 0, -0.683), traffic: { o: THREE.Group; t: number; v: number; lane: number }[] = [];
  if (shop.avenue) (['taxi', 'suv', 'sedan', 'taxi', 'van', 'sedan'] as const).forEach((k, i) => {
    const b = new Batch(TILE), g = new THREE.Group(); car(b, S, frame(0, 0, Math.atan2(0.683, 0.731)), k, k === 'taxi' ? '#eaa914' : ['#e8e6df', '#2c3440', '#6e2222', '#c8c8c4', '#e9e9e6', '#39434e'][i]); b.build(M, g); scene.add(g); g.traverse(m => (m.castShadow = false));
    traffic.push({ o: g, t: i * 34 + R() * 12, v: 7.5 + R() * 2, lane: [-0.1, 3.6, 7.3][i % 3] });
  });
  S.tex.needsUpdate = true;

  /* ---------- light: the sky first, then the street as seen from its own middle (so shade is shade and glass shows the street) ---------- */
  const pm = new THREE.PMREMGenerator(renderer), pre = new THREE.Scene(), d2 = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.MeshBasicMaterial({ map: hdr, side: THREE.BackSide })); hdr.mapping = THREE.UVMapping;
  d2.material.onBeforeCompile = s => { s.uniforms.turn = { value: turn }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vD;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float turn;varying vec3 vD;').replace('#include <map_fragment>', 'vec3 n=normalize(vD);diffuseColor.rgb*=textureLod(map,vec2((atan(n.z,n.x)+turn)/6.2831853+.5,asin(n.y)/3.14159265+.5),0.).rgb;'); };
  pre.add(d2); const skyEnv = pm.fromScene(pre).texture; for (const m of Object.values(M)) m.envMapIntensity = 1.25; scene.environment = skyEnv;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping;
  const probe = (x: number, y: number, z: number, size: number) => { const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType }), c = new THREE.CubeCamera(0.2, 1000, rt); c.position.set(x, y, z); scene.add(c); c.updateMatrixWorld(true); c.update(renderer, scene); scene.remove(c); const e = pm.fromCubemap(rt.texture).texture; rt.dispose(); return e; };
  const street1 = probe(...shop.street, 256); for (const k of ['room', 'glass', 'carGlass', 'darkGlass', 'paint', 'water', 'gloss', 'steel']) { M[k].envMap = street1; M[k].envMapIntensity = 1.15; }
  const shopEnv = probe(...shop.room, 128); stat.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m?.userData.inside) { m.envMap = shopEnv; m.envMapIntensity = 1; } }); // the shop is lit by its own room, not the sky
  renderer.shadowMap.autoUpdate = false;

  /* ---------- picture ---------- */
  const cam = new THREE.PerspectiveCamera(58, 1, 0.08, 1200); cam.rotation.order = 'YXZ';
  let dpr = Math.min(devicePixelRatio || 1, phone ? 1.5 : 2), W = 1, H = 1;
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) }), rt2 = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const ao = phone ? null : new GTAOPass(scene, cam, 1, 1);
  if (ao) { // read the depth already drawn (leaves included) instead of rendering the scene again; normals come from depth
    const a = ao as unknown as { _renderGBuffer: boolean; gtaoMaterial: THREE.ShaderMaterial; pdMaterial: THREE.ShaderMaterial }; a._renderGBuffer = false;
    for (const m of [a.gtaoMaterial, a.pdMaterial]) { m.defines.NORMAL_VECTOR_TYPE = 0; m.uniforms.tNormal.value = null; m.uniforms.tDepth.value = rt.depthTexture; m.needsUpdate = true; }
    ao.blendIntensity = 0.95; ao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.4, thickness: 1.2, scale: 1.25, samples: 12, distanceFallOff: 1, screenSpaceRadius: false }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 }); }
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.16, 0.7, 1.35), out = new OutputPass(); out.renderToScreen = true;
  const size = () => {
    W = innerWidth; H = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(W, H); const w = Math.round(W * dpr), h = Math.round(H * dpr); rt.setSize(w, h); rt2.setSize(w, h); ao?.setSize(w >> 1, h >> 1); bloom.setSize(w / 2, h / 2);
    cam.aspect = W / H; cam.fov = W < H ? 72 : 58; const a = o.aside(); cam.setViewOffset(W, H, a / 2, W < 760 ? H * 0.16 : 0, W, H); // centred in what the card leaves free
    cam.updateProjectionMatrix();
  };
  const draw = () => {
    renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); let src = rt;
    if (ao) { ao.render(renderer, rt2, rt, 0, false); src = rt2; }
    bloom.render(renderer, rt2, src, 0, false); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92; renderer.setRenderTarget(null); out.render(renderer, rt, src, 0, false);
  };

  /* ---------- looking around ---------- */
  const el = renderer.domElement, keys = new Set<string>(), [dx0, dy0, dz0] = shop.spot.look.map((v, i) => v - shop.spot.at[i]);
  let yaw = Math.atan2(-dx0, -dz0), pitch = Math.atan2(dy0, Math.hypot(dx0, dz0)), tyaw = yaw, tpitch = pitch;
  cam.position.set(...shop.spot.at);
  let drag: { x: number; y: number; id: number } | null = null, last = performance.now(), slow = 0, n = 0;
  const tilt = (d: number) => { tpitch = Math.max(-1.1, Math.min(1.25, tpitch + d)); };
  const down = (e: PointerEvent) => { if (drag) return; drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; el.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== drag?.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; const k = 0.0032 * (e.pointerType === 'touch' ? 1.5 : 1); tyaw += dx * k; tilt(dy * k);
  };
  const up = (e: PointerEvent) => { if (e.pointerId === drag?.id) drag = null; };
  const kd = (e: KeyboardEvent) => { if (e.code.startsWith('Arrow') && !e.metaKey && !e.ctrlKey && !e.altKey) { keys.add(e.code); e.preventDefault(); e.stopPropagation(); } }, ku = (e: KeyboardEvent) => { keys.delete(e.code); }, blur = () => keys.clear();
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  addEventListener('keydown', kd, true); addEventListener('keyup', ku); addEventListener('blur', blur); addEventListener('resize', size);

  let aside = -1;
  const gl = renderer.getContext() as WebGL2RenderingContext; let fence: WebGLSync | null = null;
  const loop = (now: number) => {
    if (fence) { if (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) return; gl.deleteSync(fence); } // the GPU is still busy: don't queue up lag
    const dt = Math.min(0.05, (now - last) / 1000), raw = now - last; last = now; if (o.aside() !== aside) { aside = o.aside(); size(); }
    wind.value = o.still ? 0 : now / 1000;
    if (!o.still) for (const t of traffic) { t.t = (t.t + t.v * dt) % 210; const x = -37 + dir.x * (t.t - 40), z = 76 + dir.z * (t.t - 40); t.o.position.set(x + 0.683 * t.lane, 0, z + 0.731 * t.lane); }
    const k = 1.7 * dt, on = (c: string) => +keys.has('Arrow' + c); tyaw += (on('Left') - on('Right')) * k; tilt((on('Up') - on('Down')) * k);
    const g = 1 - Math.exp(-dt * 16); yaw += (tyaw - yaw) * g; pitch += (tpitch - pitch) * g;
    cam.rotation.set(pitch, yaw, 0);
    dome.position.copy(cam.position); draw(); fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    if (n++ > 30) { slow = slow * 0.97 + raw * 0.03; if (slow > 21 && dpr > 1.25) { dpr = Math.max(1.25, dpr - 0.25); slow = 12; n = 0; size(); } } // shed pixels on a slow GPU
  };
  // compile and draw everything once, and wait for the GPU to finish, before the first visible frame
  host.appendChild(el); size(); cam.rotation.set(pitch, yaw, 0); dome.position.copy(cam.position); o.onProgress(0.95); await tick(); draw();
  const warm = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!; gl.flush(); for (let i = 0; i < 200 && gl.clientWaitSync(warm, 0, 0) === gl.TIMEOUT_EXPIRED; i++) await new Promise(r => setTimeout(r, 50)); gl.deleteSync(warm);
  if (o.signal.aborted) return quit(); last = performance.now(); o.onProgress(1); o.onReady(); renderer.setAnimationLoop(loop);
  // ?debug: a still from any spot, for tools/street-shots.mjs (stops the loop so the page stays responsive)
  if (location.search.includes('debug')) (window as never as Record<string, unknown>).__street = { shot(x: number, z: number, y: number, p: number, h = z < 6.7 ? 1.83 : 1.68) {
    renderer.setAnimationLoop(null); cam.position.set(x, h, z); cam.rotation.set(p, y, 0); cam.updateMatrixWorld(); dome.position.copy(cam.position); draw(); return el.toDataURL('image/jpeg', 0.92); } };
  return {
    destroy() {
      renderer.setAnimationLoop(null); removeEventListener('keydown', kd, true); removeEventListener('keyup', ku); removeEventListener('blur', blur); removeEventListener('resize', size);
      scene.traverse(m => { if (m instanceof THREE.Mesh) m.geometry.dispose(); }); for (const m of Object.values(M)) { m.map?.dispose(); m.normalMap?.dispose(); m.dispose(); } rt.dispose(); rt2.dispose(); bloom.dispose(); pm.dispose(); quit();
    },
  };
}
