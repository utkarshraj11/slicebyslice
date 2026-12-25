/* Ready-made models by others (public/models, made by tools/models.mjs; authors and licences in CREDITS.txt there). They are added
   to a district like anything drawn by hand, so they share its light, haze and shadows. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Batch, Col, Frame } from '../street/kit';

const NAMES = ['liberty', 'cruise', 'yacht', 'sailboat', 'cutter', 'helicopter', 'jet'] as const;
/** Draw it in a frame: bow, nose or face toward +x, on the ground or with its waterline at the frame's height, k times its size; paint = the colour of its painted parts. */
export type Model = (B: Batch, f: Frame, k?: number, paint?: Col) => void;
export type Models = Record<(typeof NAMES)[number], Model>;

export async function loadModels(base: string): Promise<Models> {
  const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return Object.fromEntries(await Promise.all(NAMES.map(async (name): Promise<[string, Model]> => {
    const { scene } = await L.loadAsync(`${base}models/${name}.glb`), parts: THREE.BufferGeometry[] = []; scene.updateMatrixWorld(true);
    scene.traverse(o => { if (o instanceof THREE.Mesh) { const g = new THREE.BufferGeometry(), src = o.geometry as THREE.BufferGeometry; for (const n of ['position', 'normal', 'color']) { const a = src.getAttribute(n), v = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) v.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3); g.setAttribute(n, new THREE.BufferAttribute(v, 3)); } parts.push(g.setIndex(src.index).applyMatrix4(o.matrixWorld)); } });
    return [name, (B, f, k = 1, paint) => { for (const g of parts) {
      const b = B.buf(name === 'liberty' ? 'matte' : 'gloss'), from = b.p.length / 3, { position: { array: p }, normal: { array: n }, color: { array: c } } = g.attributes;
      for (let i = 0; i < p.length; i += 3) {
        b.p.push(f.x + (f.rx * p[i] - f.rz * p[i + 2]) * k, f.y + p[i + 1] * k, f.z + (f.rz * p[i] + f.rx * p[i + 2]) * k); b.n.push(f.rx * n[i] - f.rz * n[i + 2], n[i + 1], f.rz * n[i] + f.rx * n[i + 2]); b.u.push(0, 0);
        if (paint && c[i] > 0.9 && c[i + 1] < 0.1) b.c.push(...paint); else b.c.push(c[i], c[i + 1], c[i + 2]); // magenta marks what is painted
      }
      for (const i of g.index!.array) b.i.push(from + i);
    } }];
  }))) as Models;
}

/** The walkers' shapes, one for close by and one for far off for each person, and their poses through a stride: a row of `poses` for
    each shape and pose; `pose` says where a point's column and first row are. */
export interface People { near: THREE.BufferGeometry[]; far: THREE.BufferGeometry[]; poses: THREE.DataTexture }
export async function loadPeople(base: string): Promise<People> {
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${base}models/people.glb`), all: THREE.Mesh[] = []; scene.updateMatrixWorld(true); scene.traverse(o => { if (o instanceof THREE.Mesh) all.push(o); });
  const steps = all[0].geometry.morphAttributes.position.length + 1, W = Math.max(...all.map(m => m.geometry.attributes.position.count)), D = new Float32Array(W * steps * all.length * 4), v = new THREE.Vector3(), out: People = { near: [], far: [], poses: new THREE.DataTexture(D, W, steps * all.length, THREE.RGBAFormat, THREE.FloatType) };
  all.forEach((m, k) => {
    const src = m.geometry as THREE.BufferGeometry, n = src.attributes.position.count, at = src.attributes.position, pose = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pose.set([i, k * steps, m.userData.stride ?? m.parent!.userData.stride], i * 3); for (let s = 0; s < steps; s++) { v.fromBufferAttribute(at, i); if (s) { const d = src.morphAttributes.position[s - 1]; v.x += d.getX(i); v.y += d.getY(i); v.z += d.getZ(i); } v.applyMatrix4(m.matrixWorld).toArray(D, ((k * steps + s) * W + i) * 4); } }
    const g = new THREE.BufferGeometry().setIndex(src.index).setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)).setAttribute('normal', src.attributes.normal).setAttribute('color', src.attributes.color).setAttribute('pose', new THREE.BufferAttribute(pose, 3)); out[m.name.startsWith('near') ? 'near' : 'far'].push(g);
  });
  out.poses.needsUpdate = true; return out;
}
