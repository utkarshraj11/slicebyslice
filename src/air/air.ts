/* The map's engine. The store, the card and the list drive it through MapHandle. A perspective camera orbits a point on the ground; opening a pizzeria flies down to its front and
   what stands in the way sinks. City: city.ts, landmarks.ts, plan.ts; materials and sky: mats.ts. */
import * as THREE from 'three';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { HOODS, PLACES, RATING_MAX, type HoodId } from '../data/places';
import { thetaOf, type Dir } from '../compass';
import { loadMaterials } from '../street/kit';
import { Signs } from '../street/signs';
import { wind } from '../street/trees';
import { airMaterials, glow, sky, uniforms, type Light } from './mats';
import { buildCity } from './city';
import { loadModels, loadPeople } from './models';
import { MWD } from './plan';
import { above, cloudPass } from './clouds';

export interface MapView { mode: 'overview' | 'hood'; curHood: HoodId | null; curPlace: string | null; panelOpen: boolean }
export interface MapCallbacks {
  getView(): MapView;
  onPin(id: string): void;
  onHood(id: HoodId): void;
  onBackground(): void;
  /** the user dragged the view round; k is the nearest quarter-turn view (for the store's rotation state) */
  onRotate(k: number): void;
  /** the user turned, moved or zoomed the view away from the opening one, or it is back there */
  onAway(away: boolean): void;
  /** camera changed: a round scale-bar length, its width on screen, and zoom % */
  onScale(metres: number, px: number, pct: number): void;
}
export interface MapHandle {
  refit(dur?: number): void;
  /** Fly to the opening view of the whole map: place, zoom and angle. */
  home(dur?: number): void;
  setActivePin(id: string | null): void;
  setOverview(on: boolean): void;
  /** Swing the camera to view rotation k (quarter turns). Resolves when it gets there. */
  setRotation(k: number): Promise<void>;
  /** Compass side a pizzeria's storefront faces. */
  facing(id: string): Dir;
  zoomBy(f: number): void;
  /** 0 day, 1 dusk */
  setTime(k: number): void;
  /** Move the view by screen pixels (arrow keys). */
  pan(dx: number, dy: number): void;
  /** Stop or resume drawing (the street scene covers the map). */
  pause(on: boolean): void;
  destroy(): void;
}

/** A pin: the rating once there is one, a slice until then. */
const pinSvg = (rating: number | null) => `<svg viewBox="-15 -42 30 44" width="30" height="44" aria-hidden="true"><ellipse cx="0" cy="0" rx="6" ry="2.4" fill="rgba(0,0,0,.25)"/><g class="pb"><path d="M0 0C-4 -7 -13 -13 -13 -24A13 13 0 1 1 13 -24C13 -13 4 -7 0 0Z" fill="#d9473a" stroke="#2e2b29" stroke-width="1.7"/><circle cx="0" cy="-24" r="8.6" fill="#fff8ec" stroke="#2e2b29" stroke-width="1.2"/>${rating != null ? `<text y="-20.3">${rating}</text>` : '<path d="M-5 -28Q0 -30.2 5 -28L0 -18Z" fill="#f6c453" stroke="#c9813c" stroke-width="1"/><circle cx="-1.2" cy="-25.6" r="1.1" fill="#d9473a"/><circle cx="1.4" cy="-23.6" r="1" fill="#d9473a"/>'}</g></svg>`;

const FOV = 38, TURN = 0.0055, TILT = 0.0035, IDLE = 6, DRIFT = 0.03, SPIN_MAX = 2, SPIN_DECAY = 5;
/** How far the ground point the camera looks at may wander, and what each view frames: centre, radius, tilt. */
const NEAR = 430; // metres from the camera within which cars and trees are drawn in detail
const REACH = { x0: -1300, x1: 1400, z0: -1750, z1: 1200 };
interface Shot { at: [number, number, number]; r: number; pitch: number; /** the whole map only: the quarter view it opens in, and how far it is turned from that */ rot?: number; aside?: number }
/** Turned a little, so the Village shows beside the towers and not behind them. */
const WHOLE: Shot = { at: [60, 0, -180], r: 900, pitch: 0.5, rot: 0, aside: -0.3 };
/** An upright screen looks from the south-east, over Brooklyn: from there the pins take the least width. */
const UPRIGHT: Shot = { at: [-60, 0, -110], r: 850, pitch: 0.8, rot: 3, aside: -0.186 };
const HOOD: Record<HoodId, Shot> = {
  hoboken: { at: [-1010, 0, -280], r: 230, pitch: 0.5 }, midtown: { at: [-170, 20, -1330], r: 280, pitch: 0.5 }, dumbo: { at: [765, 0, 420], r: 130, pitch: 0.5 }, midwood: { at: [MWD.x, 0, MWD.z], r: 100, pitch: 0.55 },
  village: { at: [-120, 0, -90], r: 190, pitch: 0.47 }, fidi: { at: [-10, 45, 555], r: 165, pitch: 0.3 } };
const dir = (az: number, el: number) => new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); // az 0 = south, + = toward east
const TIMES: Light[] = [
  { sun: dir(0.62, 0.62), sunCol: '#ffe8cb', sunI: 4.9, top: '#4f86c6', low: '#cadbe9', fog: '#a6c0da', env: 1.25, night: 0, haze: 0.00045, exposure: 0.9 },
  { sun: dir(-1.75, 0.17), sunCol: '#ff9a55', sunI: 3.6, top: '#4a5f93', low: '#efb98f', fog: '#c39c95', env: 1.05, night: 0.6, haze: 0.0004, exposure: 0.95 },
];
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export async function createAir(host: HTMLElement, overlay: HTMLElement, cb: MapCallbacks, rot: number, o: { base: string; still: boolean; onProgress(k: number): void; signal: AbortSignal }): Promise<MapHandle | null> {
  const phone = innerWidth < 760, renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }), off = new AbortController(), on = { signal: off.signal };
  const gl = renderer.getContext() as WebGL2RenderingContext, soft = /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER))); // no GPU: a plainer picture, or a frame takes seconds
  const quit = () => { off.abort(); renderer.setAnimationLoop(null); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); overlay.innerHTML = ''; return null; };
  const [{ M }, models, folk] = await Promise.all([loadMaterials(o.base, k => o.onProgress(k * 0.3)), loadModels(o.base), loadPeople(o.base)]).catch(e => { quit(); throw e; }); await Promise.race([document.fonts.load('800 20px Fraunces').catch(() => 0), new Promise(r => setTimeout(r, 2500))]); if (o.signal.aborted) return quit();
  airMaterials(M, folk.poses); const S = new Signs(4096), sign = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ map: S.tex, vertexColors: true, roughness: 0.5, ...p }); M.sign = sign({}); glow(M.sign, 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*uNight*.8;'); M.signLit = sign({ emissive: '#fff', emissiveMap: S.tex, emissiveIntensity: 0.9 }); M.signGlow = sign({ emissive: '#fff', emissiveMap: S.tex, emissiveIntensity: 0.9, transparent: true, depthWrite: false }); /* letters straight on the glass */ M.sign.userData.noCast = M.signLit.userData.noCast = M.signGlow.userData.noCast = true;
  const gone = new Error('left'); // the reader switched away while the city was being built
  const built = await buildCity(M, models, folk, S, phone, async k => { o.onProgress(0.3 + k * 0.62); await new Promise(r => setTimeout(r)); if (o.signal.aborted) throw gone; }).catch(e => { quit(); if (e === gone) return null; throw e; }); if (!built) return null; const city = built;
  S.tex.needsUpdate = true; city.trees.color.setScalar(1.5);

  city.high.visible = false; const scene = new THREE.Scene(), S0 = sky(), fog = new THREE.FogExp2('#c3d3e0', 0.0003), sun = new THREE.DirectionalLight('#fff', 4); scene.fog = fog; scene.add(city.root, S0.dome, sun, sun.target);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(18000, 18000).rotateX(-Math.PI / 2), M.river); water.position.y = -2.5; water.receiveShadow = true; scene.add(water);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(phone ? 2048 : 4096); sun.shadow.bias = -0.0006; renderer.shadowMap.enabled = !soft; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.NoToneMapping;
  const pm = new THREE.PMREMGenerator(renderer), pre = new THREE.Scene(); let env: THREE.WebGLRenderTarget | null = null, light = TIMES[0], dirty = true;
  function setTime(k: number) {
    light = TIMES[k] ?? TIMES[0]; sun.color.set(light.sunCol); sun.intensity = light.sunI; fog.color.set(light.fog); fog.density = light.haze; uniforms.night.value = light.night;
    S0.u.top.value.set(light.top); S0.u.low.value.set(light.low); S0.u.fog.value.set(light.fog); S0.u.sun.value.copy(light.sun); S0.u.sunCol.value.set(light.sunCol).multiplyScalar(Math.min(1, light.sunI / 3));
    S0.u.ground.value = 1; pre.add(S0.dome); env?.dispose(); env = pm.fromScene(pre, 0, 1, 9000); scene.environment = env.texture; S0.u.ground.value = 0; scene.add(S0.dome); for (const m of Object.values(M)) m.envMapIntensity = light.env;
    document.documentElement.style.setProperty('--map-bg', light.low); shade.r = 0; veil.light(k, light.sun, fog); dirty = true;
  }

  /* ---------- picture ---------- */
  let W = 1, H = 1, dpr = soft ? 0.5 : Math.min(devicePixelRatio || 1, phone ? 1.5 : 2);
  const cam = new THREE.PerspectiveCamera(FOV, 1, 1, 12000), rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: soft ? 0 : 4, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) }), rt2 = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const ao = phone || soft ? null : new GTAOPass(scene, cam, 1, 1);
  if (ao) { // read the depth already drawn; normals come from depth (as in street.ts)
    const a = ao as unknown as { _renderGBuffer: boolean; gtaoMaterial: THREE.ShaderMaterial; pdMaterial: THREE.ShaderMaterial }; a._renderGBuffer = false;
    for (const m of [a.gtaoMaterial, a.pdMaterial]) { m.defines.NORMAL_VECTOR_TYPE = 0; m.uniforms.tNormal.value = null; m.uniforms.tDepth.value = rt.depthTexture; m.needsUpdate = true; } }
  const veil = cloudPass(renderer, city.root, rt.depthTexture!, soft ? 512 : phone ? 1024 : 2048), bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.14, 0.6, 1.3), out = new OutputPass(); out.renderToScreen = true;
  /** Resizing wipes the canvas: only call this where a draw follows in the same frame. */
  const size = () => { if (fence) { gl.deleteSync(fence); fence = null; } W = innerWidth; H = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(W, H); const w = Math.round(W * dpr), h = Math.round(H * dpr); rt.setSize(w, h); rt2.setSize(w, h); ao?.setSize(w >> 1, h >> 1); bloom.setSize(w / 2, h / 2); dirty = true; };
  const draw = () => {
    renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); let src = rt;
    if (ao && dist < 1900) { ao.blendIntensity = 0.9 * Math.min(1, (1900 - dist) / 700); ao.render(renderer, rt2, rt, 0, false); src = rt2; } // a few pixels wide from higher up: not worth its time
    src = veil.draw(src, rt2, cam);
    if (!soft) bloom.render(renderer, rt2, src, 0, false); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = light.exposure; renderer.setRenderTarget(null); out.render(renderer, rt, src, 0, false);
  };

  /* ---------- camera ---------- */
  const target = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0); let dist = 1500, theta = thetaOf(rot), pitch = 0.35, shift: [number, number] = [0, 0], rotK = rot, active: string | null = null, fresh = false, keep = false;
  /** What the shadow map covers now: redrawn when the view needs a finer or a wider one. */
  const shade = { x: 0, z: 0, r: 0 };
  function light2() {
    const r = 80 * 1.45 ** Math.ceil(Math.log(Math.max(1, Math.min(1750, dist * 0.8 + 20) / 80)) / Math.log(1.45)), far = Math.hypot(target.x - shade.x, target.z - shade.z);
    if (r === shade.r && far < r * 0.3) return; Object.assign(shade, { x: target.x, z: target.z, r }); sun.target.position.set(target.x, 0, target.z); sun.position.copy(sun.target.position).addScaledVector(light.sun, 2900); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 200, far: 5600 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = r / 700; sun.shadow.radius = 1.6; renderer.shadowMap.needsUpdate = true;
    ao?.updateGtaoMaterial({ radius: Math.min(13, 1.1 + r / 60), distanceExponent: 1.3, thickness: Math.min(16, 1.5 + r / 50), scale: 1.2, samples: 10, distanceFallOff: 1, screenSpaceRadius: false }); ao?.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 10 });
  }
  const tan = Math.tan((FOV * Math.PI) / 360), perPx = () => (dist * 2 * tan) / H; let lastScale = '';
  function apply() {
    dirty = true; cam.position.copy(dir(theta, pitch)).multiplyScalar(dist).add(target); cam.position.y = Math.max(cam.position.y, above(cam.position.x, cam.position.z)); cam.up.copy(UP); cam.near = Math.max(0.5, dist * 0.02); cam.aspect = W / H; cam.setViewOffset(W, H, -shift[0], -shift[1], W, H); cam.lookAt(target); cam.updateMatrixWorld(); S0.dome.position.copy(cam.position); uniforms.clear.value = Math.max(750, dist * 0.95); const up = dist > 1350; if (city.low.visible === up) { city.high.visible = up; city.low.visible = !up; shade.r = 0; }
    for (const l of city.lod) { const n = (l.x === undefined ? dist : Math.hypot(cam.position.x - l.x, cam.position.y, cam.position.z - l.z!)) < NEAR; if (l.near.visible !== n) { l.near.visible = n; l.far.visible = !n; } } light2();
    const m = [5, 10, 20, 50, 100, 200, 500, 1000].find(v => v / perPx() >= 60) ?? 1000, key = m + ':' + Math.round(dist); if (key !== lastScale) { lastScale = key; cb.onScale(m, m / perPx(), Math.round((100 * frame(whole()).dist) / dist)); }
  }
  /** Screen area left free by the header, panel and hood bar. */
  function avail() { const v = cb.getView(), ph = W < 760, ov = v.mode === 'overview'; let x1 = W - 20, y1 = H - (ov ? 40 : 90); const y0 = ph ? 70 : ov ? 110 : 80; if (v.panelOpen) { if (ph) y1 = Math.min(y1, H * 0.42); else x1 = W - 450; } if (ph) y1 = Math.min(y1, H - 150); return { x0: 20, y0, x1, y1 }; }
  const whole = () => (W < H * 0.8 ? UPRIGHT : WHOLE);
  function frame(s: Shot) { const a = avail(), w = (a.x1 - a.x0) / H, h = (a.y1 - a.y0) / H, wide = Math.max(0.5, Math.min(1, w / h / 1.35)); return { at: new THREE.Vector3(...s.at), dist: s.r / Math.sin(Math.atan(tan * h)) / wide, shift: [(a.x0 + a.x1 - W) / 2, (a.y0 + a.y1 - H) / 2] as [number, number], pitch: s.pitch }; }
  const place = (id: string | null) => (id ? city.spots[id] : undefined);
  function shot(): Shot { const v = cb.getView(), p = place(v.curPlace); if (p) return { at: [p.pos.x, 6.5, p.pos.z], r: 17, pitch: 0.42 }; return (v.mode === 'hood' && v.curHood && HOOD[v.curHood]) || whole(); }
  type Pose = [THREE.Vector3, number, number, number, [number, number]]; let anim: { t: number; dur: number; a: Pose; b: Pose; bump: number; done?: () => void } | null = null;
  function fly(b: Pose, dur: number, done?: () => void) {
    if (o.still || dur <= 0) { anim = null; target.copy(b[0]); dist = b[1]; theta = b[2]; pitch = b[3]; shift = b[4]; apply(); done?.(); return; }
    anim?.done?.(); const far = target.distanceTo(b[0]) / Math.max(dist, b[1]); anim = { t: 0, dur: dur * (1 + Math.min(0.9, far * 0.5)), a: [target.clone(), dist, theta, pitch, shift], b, bump: Math.min(1.1, far * 0.45), done };
  }
  const near = (g: number) => theta + (((((g - theta) % 6.28319) + 9.42478) % 6.28319) - Math.PI);
  function refit(dur = 1300, done?: () => void) { spin = 0; touch(); const s = shot(), f = frame(s), p = place(cb.getView().curPlace); let th = keep ? theta : near(thetaOf(rotK) + (s.aside ?? 0)); if (!keep) drift = 0; if (p && fresh) th = near(p.theta); fresh = false; fly([f.at, f.dist, th, f.pitch, f.shift], dur, done); }
  /** How far the idle map has turned by itself: not the user's doing, so it doesn't count as away. */
  let drift = 0, moved = false;
  function home(dur?: number) { rotK = whole().rot!; keep = false; cb.onRotate(rotK); refit(dur); }
  function away() { const s = whole(), f = frame(s), [at, d, th, p] = anim ? anim.b : [target, dist, theta, pitch]; return Math.abs(Math.sin((th - drift - thetaOf(s.rot!) - s.aside!) / 2)) > 0.025 || Math.abs(Math.log(d / f.dist)) > 0.05 || Math.abs(p - f.pitch) > 0.05 || at.distanceTo(f.at) > f.dist * 0.02; }
  const clampDist = (d: number) => Math.max(34, Math.min(frame(whole()).dist * 1.25, d)), clampPitch = (p: number) => Math.max(0.14, Math.min(1.5, p)), clampAt = () => { target.x = Math.max(REACH.x0, Math.min(REACH.x1, target.x)); target.z = Math.max(REACH.z0, Math.min(REACH.z1, target.z)); };
  const ray = new THREE.Raycaster(); ray.layers.enableAll(); /* the clouds have their own */ const ground = new THREE.Plane(UP, 0), aim = (x: number, y: number) => { ray.setFromCamera(new THREE.Vector2((x / W) * 2 - 1, 1 - (y / H) * 2), cam); return ray.ray; };
  function zoomAt(f: number, x: number, y: number) { const p = aim(x, y).intersectPlane(ground, new THREE.Vector3()), d = clampDist(dist * f), k = 1 - d / dist; dist = d; if (p && p.distanceTo(target) < dist * 2.5) { target.x += (p.x - target.x) * k; target.z += (p.z - target.z) * k; clampAt(); } apply(); }
  function panBy(dx: number, dy: number) { const k = perPx(), c = Math.cos(theta), s = Math.sin(theta), up = (dy * k) / Math.max(0.35, Math.sin(pitch)); target.x += -dx * k * c - up * s; target.z += dx * k * s - up * c; clampAt(); }

  /* ---------- pins and labels ---------- */
  const pins: Record<string, HTMLButtonElement> = {}, labels: Partial<Record<HoodId, HTMLButtonElement>> = {}, v3 = new THREE.Vector3(), esc = (s: string) => s.replace(/</g, '&lt;');
  for (const p of PLACES) if (city.spots[p.id]) { const b = document.createElement('button'); b.className = 'pin3'; b.dataset.id = p.id; b.dataset.hood = p.hood; b.setAttribute('aria-label', `${p.name}${p.rating != null ? `, rated ${p.rating} out of ${RATING_MAX}` : ''}, open review`); b.innerHTML = pinSvg(p.rating) + `<span class="tag">${esc(p.name)}</span>`; b.onclick = () => cb.onPin(p.id); overlay.appendChild(b); pins[p.id] = b; }
  for (const h of Object.keys(HOOD) as HoodId[]) { const n = PLACES.filter(p => p.hood === h && city.spots[p.id]).length, b = document.createElement('button'); b.className = 'hlabel'; b.dataset.hood = h; b.textContent = HOODS[h].name; b.setAttribute('aria-label', `${HOODS[h].name}, ${HOODS[h].sub}, ${n} spot${n > 1 ? 's' : ''}`); b.onclick = () => cb.onHood(h); overlay.appendChild(b); labels[h] = b; }
  const toScreen = (x: number, y: number, z: number) => { v3.set(x, y, z).project(cam); return [((v3.x + 1) / 2) * W, ((1 - v3.y) / 2) * H, v3.z] as const; };
  type Box = [number, number, number, number]; const hit = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1], hoodOf = Object.fromEntries(PLACES.map(p => [p.id, p.hood])), widths = new Map<HTMLElement, [number, number]>(), sized = (e: HTMLElement) => { let s = widths.get(e); if (!s?.[0]) widths.set(e, (s = [e.offsetWidth, e.offsetHeight])); return s; };
  void document.fonts?.ready.then(() => { widths.clear(); dirty = true; });
  const slot: Partial<Record<HoodId, number>> = {}; // which of its spots each neighbourhood label stands in, -1 none
  function overlays() {
    const all = Object.keys(pins).sort((a, b) => +(b === active) - +(a === active)), at: Record<string, Box> = {}, q = document.querySelector('header')!.getBoundingClientRect(), taken: Box[] = [[q.left, q.top, q.right, q.bottom]]; // names stay clear of the site's own
    for (const id of all) { const p = city.spots[id].pos, [x, y, z] = toScreen(p.x, p.y + Math.min(14, dist * 0.02), p.z); pins[id].style.display = z > 1 ? 'none' : ''; if (z > 1) continue; pins[id].style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; at[id] = [x - 16, y - 46, x + 16, y + 2]; } // behind the camera a point projects to a mirrored place far away
    const ids = all.filter(id => at[id]);
    const tags = dist < 900; overlay.classList.toggle('near', tags);
    if (tags) for (const id of ids) { const [w, t] = sized(pins[id].lastElementChild as HTMLElement), [a, b] = at[id], x = a + 16, y = b + 20 - t / 2, R: Box = [x + 17, y, x + 17 + w, y + t], L: Box = [x - 17 - w, y, x - 17, y + t], ok = (r: Box) => !taken.some(q => hit(q, r)) && !ids.some(k => k !== id && hit(at[k], r)), was = pins[id].classList.contains('tagleft'), side = id === active ? R : (was ? [L, R] : [R, L]).find(ok) ?? null; pins[id].classList.toggle('tagleft', side === L); pins[id].classList.toggle('tagless', !side); if (side) taken.push(side); }
    if (tags || !overlay.classList.contains('ov')) return; const busy: Box[] = [...taken, ...Object.values(at)], left = new Set(Object.keys(labels) as HoodId[]);
    for (const stay of [true, false]) for (const h of left) { // beside its own pins: below them, else above, else at a side. Those whose spot is still free keep it, then the others choose
      const e = labels[h]!, [w, t] = sized(e), mine = all.filter(id => hoodOf[id] === h), own = mine.flatMap(id => at[id] ? [at[id]] : []), L = Math.min(...own.map(q => q[0])), T = Math.min(...own.map(q => q[1])), R = Math.max(...own.map(q => q[2])), B = Math.max(...own.map(q => q[3])), x = (L + R) / 2, y = (T + B - t) / 2;
      const spots = [[x, B + 5], [x, T - t - 5], [R + 5 + w / 2, y], [L - 5 - w / 2, y], [R + w / 2 - 12, B + 5], [L - w / 2 + 12, B + 5], [R + w / 2 - 12, T - t - 5], [L - w / 2 + 12, T - t - 5], [x, B + 40]].map(([a, b]) => [a - w / 2, b, a + w / 2, b + t] as Box), seen = (r: Box) => hit(r, [0, 0, W, H]), free = (r?: Box) => !!r && own.length === mine.length && (W >= 760 || r[3] < H - 118) && !busy.some(q => hit(q, r)); // on a phone the buttons are down there
      const was = slot[h] ?? -1, i = free(spots[was]) && seen(spots[was]) ? was : stay || !own.every(seen) ? -1 : spots.findIndex(r => free(r) && r[0] > 4 && r[2] < W - 4 && r[1] > 4 && r[3] < H - 4); // it slides off the screen with its pins, but a new spot lies fully on it
      if (stay && i < 0) continue; left.delete(h);
      slot[h] = i; e.classList.toggle('crowded', i < 0); if (i < 0) continue; const r = spots[i]; busy.push(r); e.style.transform = `translate(${((r[0] + r[2]) / 2).toFixed(1)}px,${r[1].toFixed(1)}px)`; if (i !== was && !o.still) e.animate({ opacity: [0, 1] }, 250); } // it fades in at a new spot instead of jumping there
  }

  /* ---------- input: drag turns and tilts, wheel and pinch zoom, two fingers or right-drag move ---------- */
  const el = renderer.domElement, down = new Map<number, { x: number; y: number }>(); let drag: { x: number; y: number; moved: boolean; pan: boolean } | null = null, pinch = 0, mid: [number, number] | null = null, spin = 0, lastMove = 0, lastInput = performance.now(); const touch = () => { lastInput = performance.now(); };
  function tap(x: number, y: number) {
    const r = aim(x, y), q = new THREE.Vector3(), first = Object.entries(city.spots).map(([id, s]) => { const xs = s.box.map(v => v.x), zs = s.box.map(v => v.z), h = r.intersectBox(new THREE.Box3(new THREE.Vector3(Math.min(...xs), 0, Math.min(...zs)), new THREE.Vector3(Math.max(...xs), 18, Math.max(...zs))), q); return { id, d: h ? h.distanceTo(r.origin) : Infinity }; }).sort((a, b) => a.d - b.d)[0];
    if (first.d < Infinity) return cb.onPin(first.id); const g = r.intersectPlane(ground, q), v = cb.getView(), h = (Object.keys(HOOD) as HoodId[]).find(k => g && Math.hypot(g.x - HOOD[k].at[0], g.z - HOOD[k].at[2]) < HOOD[k].r * 1.5) ?? null;
    if (h && (v.mode === 'overview' || v.curHood !== h)) cb.onHood(h); else cb.onBackground();
  }
  el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); down.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (down.size === 2) { const [a, b] = [...down.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); drag = null; return; } drag = { x: e.clientX, y: e.clientY, moved: false, pan: e.button === 2 || e.shiftKey }; anim = null; spin = 0; touch(); }, on);
  el.addEventListener('pointermove', e => {
    const was = down.get(e.pointerId); if (!was) return; down.set(e.pointerId, { x: e.clientX, y: e.clientY }); touch();
    if (down.size === 2) { const [a, b] = [...down.values()], d = Math.hypot(a.x - b.x, a.y - b.y), c: [number, number] = [(a.x + b.x) / 2, (a.y + b.y) / 2]; if (pinch) { zoomAt(pinch / d, ...c); if (mid) panBy(c[0] - mid[0], c[1] - mid[1]); apply(); } pinch = d; mid = c; return; }
    if (!drag) return; if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) { drag.moved = true; host.classList.add('dragging'); } if (!drag.moved) return; const dx = e.clientX - was.x, dy = e.clientY - was.y;
    if (drag.pan) panBy(dx, dy); else { const now = performance.now(), d = -dx * TURN; theta += d; pitch = clampPitch(pitch + dy * TILT); keep = true; spin = Math.max(-SPIN_MAX, Math.min(SPIN_MAX, spin * 0.5 + (d / (Math.max(8, now - lastMove) / 1000)) * 0.5)); lastMove = now; } apply();
  }, on);
  const up = (e: PointerEvent) => { down.delete(e.pointerId); if (down.size < 2) { pinch = 0; mid = null; } if (!drag?.moved || drag.pan || performance.now() - lastMove > 80 || o.still) spin = 0; if (drag && !drag.moved && e.type === 'pointerup' && e.button !== 2) tap(e.clientX, e.clientY); drag = null; host.classList.remove('dragging'); };
  el.addEventListener('pointerup', up, on); el.addEventListener('pointercancel', up, on); el.addEventListener('contextmenu', e => e.preventDefault(), on);
  const wheel = (e: WheelEvent) => { e.preventDefault(); anim = null; spin = 0; touch(); const swipe = !e.ctrlKey && e.deltaMode === 0 && (e.deltaX !== 0 || !Number.isInteger(e.deltaY) || Math.abs(e.deltaY) < 30); // shortcut: browsers don't say which device it is; sideways, fractional or small steps = trackpad
    if (swipe) { panBy(-e.deltaX, -e.deltaY); apply(); } else zoomAt(Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : e.deltaMode === 1 ? 0.05 : 0.0015)), e.clientX, e.clientY); };
  for (const x of [el, overlay]) x.addEventListener('wheel', wheel as EventListener, { ...on, passive: false }); addEventListener('resize', () => { widths.clear(); size(); if (cb.getView().mode === 'overview' && !moved) home(0); else refit(0); }, on);

  /* ---------- what moves ---------- */
  const mat = new THREE.Matrix4(), sunk: Record<string, number> = {}, CLOSE = 170; // metres from the camera within which walkers are the detailed ones
  function move(dt: number) {
    for (const t of city.traffic) { const a = t.mesh.instanceMatrix.array as Float32Array, b = t.near?.instanceMatrix.array as Float32Array | undefined, most = b ? b.length / 16 : 0; let far = 0, near = 0; t.cars.forEach(c => { const { l } = c; c.t = (c.t + c.v * dt) % l.L; const k = Math.min(1, c.t / t.ramp, (l.L - c.t) / t.ramp); mat.set(l.dx * k, 0, -l.dz * k, l.x + l.dx * c.t - l.dz * c.o, 0, k, 0, t.y, l.dz * k, 0, l.dx * k, l.z + l.dz * c.t + l.dx * c.o, 0, 0, 0, 1); if (near < most && Math.hypot(mat.elements[12] - cam.position.x, cam.position.y, mat.elements[14] - cam.position.z) < CLOSE) mat.toArray(b!, near++ * 16); else mat.toArray(a, far++ * 16); });
      t.mesh.instanceMatrix.needsUpdate = true; if (t.near) { t.mesh.count = far; t.near.count = near; t.near.instanceMatrix.needsUpdate = true; } }
    for (const m of city.movers) { const L = Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]); m.t = (m.t + (m.v * dt) / L) % 1; m.o.position.set(m.a[0] + (m.b[0] - m.a[0]) * m.t, m.o.position.y, m.a[1] + (m.b[1] - m.a[1]) * m.t); }
    city.sail(uniforms.time.value);
  }
  const hidden = (ids: string, id: string | null) => !!id && ids.split('+').includes(id);
  /** Sink what hides the open pizzeria, raise the rest. */
  function sink(dt: number) { for (const id in city.cut) { const to = hidden(id, active) ? 1 : 0, was = sunk[id] ?? 0; if (was === to) continue; const now = o.still ? to : to > was ? Math.min(1, was + dt / 0.9) : Math.max(0, was - dt / 0.9), e = now * now * (3 - 2 * now); sunk[id] = now; city.cut[id].scale.y = 1 - e * 0.996; city.cut[id].position.y = e * 0.2; renderer.shadowMap.needsUpdate = true; dirty = true; } }
  let last = performance.now(), synced = rotK, slow = 0, frames = 0; let fence: WebGLSync | null = null;
  const loop = (now: number) => {
    if (fence) { if (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) return; gl.deleteSync(fence); fence = null; } const raw = now - last, dt = Math.min(0.05, raw / 1000); last = now; sink(dt); if (o.still && !dirty) return;
    if (!o.still) { wind.value = uniforms.time.value = now / 1000; move(dt); }
    if (anim) { anim.t = Math.min(1, anim.t + (dt * 1000) / anim.dur); const e = ease(anim.t), { a, b } = anim; target.lerpVectors(a[0], b[0], e); dist = Math.exp(Math.log(a[1]) + (Math.log(b[1]) - Math.log(a[1])) * e) * (1 + anim.bump * Math.sin(Math.PI * e)); theta = a[2] + (b[2] - a[2]) * e; pitch = a[3] + (b[3] - a[3]) * e; shift = [a[4][0] + (b[4][0] - a[4][0]) * e, a[4][1] + (b[4][1] - a[4][1]) * e]; if (anim.t === 1) { const d = anim.done; anim = null; d?.(); } }
    else if (!drag && !o.still) { if (Math.abs(spin) > 0.02) { theta += spin * dt; spin *= Math.exp(-SPIN_DECAY * dt); } else if (overlay.classList.contains('ov') && !cb.getView().panelOpen && now - lastInput > IDLE * 1000) { theta -= DRIFT * dt; drift -= DRIFT * dt; keep = true; } }
    if (!anim) { const k = ((Math.round((-Math.PI / 4 - theta) / (Math.PI / 2)) % 4) + 4) % 4; if (k !== synced) { synced = rotK = k; cb.onRotate(k); } }
    if (away() !== moved) cb.onAway((moved = !moved));
    if (anim) frames = 0; else if (frames++ > 40 && raw < 400) { slow = slow * 0.98 + raw * 0.02; if (slow > 22 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); slow = 12; frames = 0; size(); } } // shed pixels on a slow GPU; flights redraw shadows, so they don't count
    apply(); if (o.still) move(0); draw(); overlays(); dirty = !!overlay.hidden /* names can't be measured yet */; fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  };
  host.appendChild(el); size(); setTime(0); move(0); refit(0); o.onProgress(0.97); await new Promise(r => setTimeout(r)); draw();
  const warm = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!; gl.flush(); for (let i = 0; i < 200 && gl.clientWaitSync(warm, 0, 0) === gl.TIMEOUT_EXPIRED; i++) await new Promise(r => setTimeout(r, 50)); gl.deleteSync(warm); if (o.signal.aborted) return quit();
  last = performance.now(); renderer.setAnimationLoop(loop); o.onProgress(1);
  // ?debug: a still from anywhere, for tools/air-shots.mjs
  if (location.search.includes('debug')) (window as never as Record<string, unknown>).__air = { info: renderer.info, root: city.root, spots: city.spots, sail: city.sail, shot(x: number, z: number, d: number, th: number, p: number, id: string | null = null, time = 0, y = 0) { renderer.setAnimationLoop(null); setTime(time); active = id; for (const k in city.cut) { const s = hidden(k, id); city.cut[k].scale.y = s ? 0.004 : 1; city.cut[k].position.y = s ? 0.2 : 0; sunk[k] = +s; } target.set(x, y, z); dist = d; theta = th; pitch = p; shift = [0, 0]; shade.r = 0; apply(); move(0); renderer.info.autoReset = false; renderer.info.reset(); draw(); return el.toDataURL('image/jpeg', 0.9); }, fps: () => slow,
    /** GPU and CPU time of one frame here, ms, at a given pixel ratio. */
    cost(ratio: number) { dpr = ratio; size(); const px = new Uint8Array(4), end = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); draw(); draw(); end(); const t = performance.now(); for (let i = 0; i < 12; i++) draw(); const cpu = performance.now() - t; end(); return [(performance.now() - t) / 12, cpu / 12]; },
    /** What a ray from the camera to a pizzeria's sign hits first, when that is not the pizzeria. */
    /** nothing left to move or draw (reduced motion) */ idle: () => !dirty && !anim, hidden(id: string) { cam.updateMatrixWorld(); const s = city.spots[id], to = s.pos.clone().setY(4.2), d = to.clone().sub(cam.position), l = d.length(); ray.set(cam.position, d.normalize()); ray.near = 0; ray.far = l - 2.5; const h = ray.intersectObject(city.root, true).find(q => !(q.object as THREE.InstancedMesh).isInstancedMesh); ray.far = Infinity; return h ? `${h.object.name || 'something'} ${(l - h.distance).toFixed(1)} m in front` : ''; } };

  return {
    refit: (dur = 1300) => refit(dur), home, facing: id => place(id)?.facing ?? 'S', setTime,
    setActivePin: id => { active = id; fresh = !!id; if (id) keep = false; for (const k in pins) pins[k].classList.toggle('active', k === id); dirty = true; },
    setOverview: v => { overlay.classList.toggle('ov', v); dirty = true; },
    setRotation: k => new Promise<void>(res => { rotK = ((k % 4) + 4) % 4; keep = false; refit(1500, res); }),
    pan: (dx, dy) => { anim = null; spin = 0; touch(); panBy(dx, dy); dirty = true; if (o.still) apply(); },
    zoomBy: f => { touch(); fly([target.clone(), clampDist(dist * f), theta, pitch, shift], 350); },
    pause: p => { last = performance.now(); renderer.setAnimationLoop(p ? null : loop); },
    destroy: () => { scene.traverse(m => { if (m instanceof THREE.Mesh) m.geometry.dispose(); }); for (const m of Object.values(M)) { m.map?.dispose(); m.normalMap?.dispose(); m.dispose(); } rt.dispose(); rt2.dispose(); veil.dispose(); bloom.dispose(); env?.dispose(); pm.dispose(); quit(); },
  };
}
