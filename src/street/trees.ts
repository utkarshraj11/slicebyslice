/* Street trees: a few grown shapes (bark tubes + drawn leaf sprays), instanced at the real trees' positions. */
import * as THREE from 'three';
import { Batch, TILE, canvasTex, rng, type Mats, type V3 } from './kit';

/** form: 0 vase (zelkova, elm), 1 broad (oak, plane, linden), 2 airy (honey locust), 3 a shrub of radius dbh. tint: which palette. */
export interface TreeAt { x: number; z: number; y: number; dbh: number; far?: boolean; form: 0 | 1 | 2 | 3; tint: keyof typeof TINTS }
export const wind = { value: 0 };

function leafSpray() {
  const R = rng(5);
  return canvasTex(256, 256, g => {
    g.lineCap = 'round'; const twig = (x0: number, y0: number, a: number, len: number, n: number) => {
      const X = (q: number) => x0 + Math.sin(a) * len * q + Math.sin(q * 3) * 5, Y = (q: number) => y0 - Math.cos(a) * len * q;
      g.strokeStyle = '#5d5038'; g.lineWidth = 2; g.beginPath(); g.moveTo(X(0), Y(0)); for (let q = 0.2; q <= 1; q += 0.2) g.lineTo(X(q), Y(q)); g.stroke();
      for (let i = 0; i < n; i++) {
        const q = (i + 0.5) / n, l = 25 + R() * 13, w = l * (0.24 + R() * 0.07), v = 175 + R() * 80; g.save(); g.translate(X(q), Y(q)); g.rotate(a + (i % 2 ? 1 : -1) * (0.65 + R() * 0.6)); g.fillStyle = `rgb(${v},${v},${v * 0.9})`;
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-w * 1.3, -l * 0.42, 0, -l); g.quadraticCurveTo(w * 1.3, -l * 0.42, 0, 0); g.fill(); g.strokeStyle = 'rgba(80,80,50,.4)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -l * 0.9); g.stroke(); g.restore();
      } };
    twig(128, 250, 0, 225, 22); twig(126, 214, -0.95, 112, 12); twig(130, 184, 0.95, 116, 12); twig(127, 138, -0.85, 100, 10); twig(130, 108, 0.8, 92, 9);
  });
}

/** Crown shapes: how far limbs lean out and lift, trunk height, how the crown thins. */
const FORMS = [{ lean: 0.42, lift: 0.15, trunk: 2.9, fork: 6, keep: 0.8 }, { lean: 0.62, lift: 0.09, trunk: 3.0, fork: 5, keep: 0.78 }, { lean: 0.66, lift: 0.05, trunk: 3.3, fork: 4, keep: 0.84 }];
/** Grow one tree about 9 m tall; returns its wood and leaf geometry. */
function grow(seed: number, F: (typeof FORMS)[number], cards: number, size: number, far = false, limbs = 3) {
  const R = rng(seed), B = new Batch(TILE), tips: [V3, V3][] = [], w: [number, number, number] = [0.23, 0.19, 0.145];
  const branch = (p: THREE.Vector3, d: THREE.Vector3, len: number, r: number, depth: number) => {
    const n = far ? 2 : depth === 0 ? 4 : 3;
    for (let i = 0; i < n; i++) {
      const q = p.clone().addScaledVector(d, len / n), r1 = r * (depth === 0 ? 0.93 : 0.84);
      if (!far || depth < limbs) B.tube('bark', p.toArray() as V3, q.clone().addScaledVector(d, r * 0.25).toArray() as V3, i === 0 && depth < 2 ? r * 1.4 : r, r1, depth < 2 ? (far ? 5 : 9) : far ? 3 : 4, w); p = q; r = r1;
      const sway = depth ? 0.34 : 0.1; d = d.clone().add(new THREE.Vector3((R() - 0.5) * sway, 0.05, (R() - 0.5) * sway)).normalize();
      if (depth >= 2) tips.push([p.toArray() as V3, d.toArray() as V3]);
    }
    if (depth >= 4) return;
    if (depth === 0) { B.tube('bark', p.clone().addScaledVector(d, r * 0.25).toArray() as V3, p.clone().addScaledVector(d, r * 1.5).toArray() as V3, r, r * 0.3, far ? 5 : 9, w); p = p.clone().addScaledVector(d, -r); } // close the trunk and let the limbs grow out of it, below the top
    const k = depth === 0 ? F.fork : depth === 1 ? 4 : 3, a0 = R() * 6.28, side = new THREE.Vector3(0, 1, 0).cross(d); if (side.lengthSq() < 0.02) side.set(1, 0, 0); side.normalize();
    for (let i = 0; i < k; i++) { const dir = d.clone().applyAxisAngle(side, F.lean * (0.65 + R() * 0.8)).applyAxisAngle(d, a0 + (i * 6.283) / k + R() * 0.6); dir.y += F.lift; branch(p.clone(), dir.normalize(), len * F.keep * (0.75 + R() * 0.35) * (depth === 0 ? 2.05 / F.trunk : 1), r * (depth ? 0.6 : 0.56), depth + 1); }
  };
  branch(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), F.trunk, 0.18, 0);
  const thin = Array.from({ length: tips.length / 9 + 1 }, () => R()); // whole twigs carry more or fewer leaves, so the crown has gaps and clumps
  const wood = new THREE.Group(); B.build({ bark: new THREE.MeshBasicMaterial() }, wood);
  return { wood: (wood.children[0] as THREE.Mesh).geometry, leaves: foliage(R, cards, size, 5.6, () => { let i = 0; do i = Math.floor(R() * tips.length); while (thin[Math.floor(i / 9)] > R() * 1.05); return tips[i][0]; }, 1.15) };
}
/** Leaf cards scattered about points; normals lean outward from the crown's middle so it shades as one mass. */
function foliage(R: () => number, cards: number, size: number, mid: number, from: () => V3, loose: number) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [], c = new THREE.Vector3(0, mid, 0), Q = new THREE.Quaternion(), E = new THREE.Euler(), v = new THREE.Vector3();
  for (let i = 0; i < cards; i++) {
    const o = new THREE.Vector3(...from()).add(new THREE.Vector3(R() - 0.5, R() - 0.6, R() - 0.5).multiplyScalar(loose)); E.set((R() - 0.5) * 2.6, R() * 6.28, (R() - 0.5) * 2.6); Q.setFromEuler(E);
    const s = size * (0.7 + R() * 0.6), k = pos.length / 3, N = o.clone().sub(c).normalize().multiplyScalar(0.75).add(new THREE.Vector3((R() - 0.5) * 0.9, 0.5 + (R() - 0.5) * 0.9, (R() - 0.5) * 0.9)).normalize(), tone = 0.66 + R() * 0.5, warm = (R() - 0.5) * 0.24;
    for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) { v.set(a * s, b * s, 0).applyQuaternion(Q).add(o); pos.push(v.x, v.y, v.z); nor.push(N.x, N.y, N.z); uv.push(a + 0.5, b + 0.5); col.push(tone * (1 + warm), tone, tone * (1 - warm)); }
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry(), f = (n: string, a: number[], k: number) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k));
  f('position', pos, 3); f('normal', nor, 3); f('uv', uv, 2); f('color', col, 3); g.setIndex(idx); return g;
}
/** A clipped-loose shrub of radius 1 sitting on the ground. */
const shrub = () => { const R = rng(12); return foliage(R, 210, 0.62, 0.2, () => { const a = R() * 6.28, q = R() * 0.5 * Math.PI, k = 0.82; return [Math.cos(a) * Math.cos(q) * k, Math.sin(q) * k * 0.95 + 0.12, Math.sin(a) * Math.cos(q) * k]; }, 0.3); };

export function leafMaterial() {
  const m = new THREE.MeshStandardMaterial({ map: leafSpray(), alphaTest: 0.3, side: THREE.DoubleSide, vertexColors: true, roughness: 1, envMapIntensity: 0.65 });
  m.onBeforeCompile = s => {
    s.uniforms.uT = wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
      {float k=position.x*1.7+position.z*2.3+position.y;transformed+=vec3(sin(uT*1.3+k),sin(uT*2.1+k*1.7)*.6,cos(uT*1.1+k*1.3))*.035;}`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replaceAll('normal *= faceDirection;', ''))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS>0
      reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.05,1.08,.5)*directionalLights[0].color*(.045+.15*pow(max(dot(-geometryViewDir,directionalLights[0].direction),0.),2.));
      #endif`);
  };
  return m;
}

const TINTS = { green: ['#5b7434', '#647c38', '#4f6a33', '#6f8040', '#59703a'], turning: ['#7f8640', '#94893c', '#6f7d3a', '#a8893a', '#8a7a34'], gold: ['#b39a3e', '#c0a044', '#9a9440', '#b08a34'], plum: ['#6b3436', '#7c3f36', '#5c2f35', '#8a4a38'], shrub: ['#40582c', '#4b6433', '#3a5130', '#566a36'], rose: ['#8a5a4a', '#7a6a40', '#94524c'] };
export function foliageMaterials() { const leaf = leafMaterial(); return { leaf, depth: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leaf.map, alphaTest: 0.3, side: THREE.DoubleSide }) }; }
/** A tree for a park seen from the air: few, large sprays of leaves on a trunk and its limbs. n picks the shape. */
export const cityTree = (n: number) => grow([4, 23, 31][n], FORMS[n], 150, 2.5, true, 2);
export function plantTrees(list: TreeAt[], M: Mats['M'], root: THREE.Object3D, { leaf, depth } = foliageMaterials()) {
  const R = rng(99), o = new THREE.Object3D(), c = new THREE.Color();
  const put = (at: TreeAt[], geo: { wood?: THREE.BufferGeometry; leaves: THREE.BufferGeometry }, size: (t: TreeAt) => number) => {
    if (!at.length) return; const parts = [new THREE.InstancedMesh(geo.leaves, leaf, at.length), ...(geo.wood ? [new THREE.InstancedMesh(geo.wood, M.bark, at.length)] : [])]; parts[0].customDepthMaterial = depth;
    at.forEach((t, j) => { const s = size(t), T = TINTS[t.tint]; o.position.set(t.x, t.y, t.z); o.rotation.y = R() * 6.28; o.scale.set(s, s * (0.93 + R() * 0.16), s); o.updateMatrix(); for (const m of parts) m.setMatrixAt(j, o.matrix); parts[0].setColorAt(j, c.set(T[Math.floor(R() * T.length)])); });
    for (const m of parts) { m.castShadow = m.receiveShadow = true; root.add(m); }
  };
  put(list.filter(t => t.form === 3), { leaves: shrub() }, t => t.dbh);
  FORMS.forEach((F, i) => { for (const far of [false, true]) { const at = list.filter(t => t.form === i && !!t.far === far), seeds = far || i === 2 ? [3 + i] : [3 + i, 40 + i]; // two of each near the walk, so no two neighbours match
    seeds.forEach((q, n) => put(at.filter((_, j) => j % seeds.length === n), far ? grow(q, F, 560, 1.5, true) : grow(q, F, [2300, 2500, 1700][i], 0.8), t => Math.min(1.8, 0.42 + t.dbh * 0.047))); } });
  return leaf;
}
