#!/usr/bin/env node
// One-off: six walkers from Microsoft's Rocketbox avatars (MIT) -> public/models/people.glb. Each is posed through one stride of a
// recorded walk, its pictures baked into the points' colours, then cut down twice: one version for close by, one for far off.
// The poses are stored as morph targets. Facing +x, y up, metres; the stride's length is in the mesh's extras.
//   node tools/people.mjs <folder with the libraries, see tools/models.mjs> <folder with *.fbx, *.tga and anim/{f,m}_xy.fbx>
import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';

const [libs, dir] = process.argv.slice(2).map(p => resolve(p)), need = createRequire(join(libs, 'x.js')), use = async n => { const m = await import(pathToFileURL(need.resolve(n)).href); return m.default && !m.Document ? { ...m.default, ...m } : m; };
const { Document, NodeIO } = await use('@gltf-transform/core'), { EXTMeshoptCompression, KHRMeshQuantization } = await use('@gltf-transform/extensions'), { meshopt } = await use('@gltf-transform/functions'), { MeshoptEncoder, MeshoptSimplifier } = await use('meshoptimizer');
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const root = fileURLToPath(new URL('..', import.meta.url)), POSES = 8, SIZES = [1100, 150]; // triangles close by, far off
const WHO = [['Female_Adult_01', 'f001', 'f'], ['Male_Adult_03', 'm004', 'm'], ['Female_Adult_05', 'f005', 'f'], ['Male_Adult_12', 'm007', 'm'], ['Female_Adult_09', 'f009', 'f'], ['Male_Adult_06', 'm011', 'm']];

const page = `<script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script><script type="module">
import * as T from 'three'; import { FBXLoader } from '/three/examples/jsm/loaders/FBXLoader.js'; import { TGALoader } from '/three/examples/jsm/loaders/TGALoader.js';
const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
window.bake = async (file, id, sex, POSES) => {
  const g = await new FBXLoader().loadAsync('/f/' + file + '.fbx'), clip = (await new FBXLoader().loadAsync('/anim/' + sex + '_xy.fbx')).animations.sort((a, b) => b.duration - a.duration)[0]; let m; g.traverse(o => { if (o.isSkinnedMesh) m = o; });
  const pic = Object.fromEntries(await Promise.all(['body', 'head', 'opacity'].map(async k => { try { const t = await new TGALoader().loadAsync('/f/' + id + '_' + k + '_color.tga'); return [k, t.image]; } catch { return [k, null]; } })));
  clip.tracks = clip.tracks.filter(t => t.name.endsWith('.quaternion') || t.name === 'Bip01.position'); // turns only: every avatar keeps its own bones' lengths
  const mix = new T.AnimationMixer(g); mix.clipAction(clip).play(); const feet = ['Bip01_L_Foot', 'Bip01_R_Foot'].map(n => g.getObjectByName(n)), hips = g.getObjectByName('Bip01_Pelvis'), v = new T.Vector3(), pos = o => o.getWorldPosition(new T.Vector3());
  const pose = t => { mix.setTime(t); g.updateMatrixWorld(true); }, see = t => { pose(t); const h = pos(hips); return { h, f: feet.map(q => pos(q).sub(h)) }; };
  const T1 = clip.duration, a = see(0), b = see(T1 - 1e-4), go = b.h.clone().sub(a.h); go.y = 0; const stride = go.length(), dir = go.clone().normalize(), G = m.geometry, n = G.attributes.position.count, uv = G.attributes.uv, frames = [], nor = new Float32Array(n * 3), nm = new T.Vector3(), M = new T.Matrix4();
  for (let k = 0; k < POSES; k++) { pose((T1 * k) / POSES); m.skeleton.update(); const F = new Float32Array(n * 3), away = a.h.clone().addScaledVector(go, k / POSES);
    for (let i = 0; i < n; i++) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); const x = v.x - away.x, z = v.z - away.z; F[i * 3] = (x * dir.x + z * dir.z) / 100; F[i * 3 + 1] = v.y / 100; F[i * 3 + 2] = (z * dir.x - x * dir.z) / 100;
      nm.fromBufferAttribute(G.attributes.normal, i); const s = new T.Vector3(); for (let j = 0; j < 4; j++) { const w = G.attributes.skinWeight.getComponent(i, j); if (!w) continue; const B = G.attributes.skinIndex.getComponent(i, j); M.multiplyMatrices(m.skeleton.bones[B].matrixWorld, m.skeleton.boneInverses[B]).multiply(m.bindMatrix); s.addScaledVector(nm.clone().transformDirection(M), w); } nor[i * 3] += s.x * dir.x + s.z * dir.z; nor[i * 3 + 1] += s.y; nor[i * 3 + 2] += s.z * dir.x - s.x * dir.z; } frames.push(F); }
  const mats = [m.material].flat(), kind = new Uint8Array(n); for (const q of G.groups.length ? G.groups : [{ start: 0, count: n, materialIndex: 0 }]) kind.fill(['body', 'head', 'opacity'].findIndex(k => mats[q.materialIndex].name.includes(k)), q.start, q.start + q.count);
  const col = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const im = pic[['body', 'head', 'opacity'][kind[i]]]; if (!im) { col.set(kind[i] === 2 ? [0, 0, 0, 0] : [0.5, 0.3, 0.2, 1], i * 4); continue; } const W = im.width, H = im.height, X = Math.min(W - 1, Math.max(0, (uv.getX(i) % 1) * W | 0)), Y = Math.min(H - 1, Math.max(0, (1 - (uv.getY(i) % 1)) * H | 0)), R = 6, s = [0, 0, 0, 0]; let c = 0; for (let y = -R; y <= R; y += 2) for (let x = -R; x <= R; x += 2) { const p = (Math.min(H - 1, Math.max(0, Y + y)) * W + Math.min(W - 1, Math.max(0, X + x))) * 4; for (let q = 0; q < 3; q++) s[q] += lin(im.data[p + q]); s[3] += im.data[p + 3] / 255; c++; } col.set(s.map(q => q / c), i * 4); }
  const b64 = a => { const u = new Uint8Array(a.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  return { stride: stride / 100, time: T1, miss: b.f.reduce((s, q, i) => s + q.distanceTo(a.f[i]), 0), frames: frames.map(b64), nor: b64(nor), col: b64(col), pics: Object.keys(pic).filter(k => pic[k]) };
}; window.ready = 1;</script>`;
const srv = createServer(async (q, s) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname); try { const b = u === '/' ? page : await readFile(u.startsWith('/three/') ? join(root, 'node_modules', u) : join(dir, u)); s.writeHead(200, { 'content-type': u === '/' ? 'text/html' : u.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }).end(b); } catch { s.writeHead(404).end(); } }).listen(0);
const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.log('page:', e)); await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => window.ready);

const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(), floats = s => { const q = Buffer.from(s, 'base64'); return new Float32Array(q.buffer.slice(q.byteOffset, q.byteOffset + q.length)); }, acc = (type, a) => doc.createAccessor().setType(type).setArray(a).setBuffer(buf);
for (const [who, [file, id, sex]] of WHO.entries()) {
  const r = await p.evaluate(a => bake(...a), [file, id, sex, POSES]), F = r.frames.map(floats), nor = floats(r.nor), col = floats(r.col), n = nor.length / 3, ids = new Map(), P = F.map(() => []), N = [], C = [], I = [], low = Math.min(...F.map(f => { let m = 9; for (let i = 1; i < f.length; i += 3) m = Math.min(m, f[i]); return m; })), many = [];
  for (let t = 0; t < n; t += 3) { if (col[t * 4 + 3] + col[t * 4 + 7] + col[t * 4 + 11] < 1.5) continue; // see-through ends of hair
    for (let i = t; i < t + 3; i++) { const k = [0, 1, 2].map(j => F[0][i * 3 + j].toFixed(4)).join(); let q = ids.get(k); if (q === undefined) { ids.set(k, (q = ids.size)); P.forEach((a, f) => a.push(F[f][i * 3], F[f][i * 3 + 1] - low, F[f][i * 3 + 2])); N.push(0, 0, 0); C.push(0, 0, 0); many.push(0); } many[q]++; for (let j = 0; j < 3; j++) { N[q * 3 + j] += nor[i * 3 + j]; C[q * 3 + j] += col[i * 4 + j]; } I.push(q); } }
  many.forEach((m, q) => { for (let j = 0; j < 3; j++) C[q * 3 + j] = Math.sqrt(C[q * 3 + j] / m); const l = Math.hypot(...N.slice(q * 3, q * 3 + 3)) || 1; for (let j = 0; j < 3; j++) N[q * 3 + j] /= l; });
  for (const [k, size] of SIZES.entries()) {
    const [idx, err] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(I), new Float32Array(P[0]), 3, new Float32Array(C), 3, [0.6, 0.6, 0.6], null, size * 3, 1, k ? ['Permissive'] : []), used = [...new Set(idx)], at = new Map(used.map((v, i) => [v, i])), ring = r => Array.from({ length: 9 }, (_, i) => (i ? [Math.cos(i * 0.785) * r, 0.01, Math.sin(i * 0.785) * r] : [0, 0.01, 0])).flat(), take = (a, ground) => new Float32Array([...used.flatMap(v => [a[v * 3], a[v * 3 + 1], a[v * 3 + 2]]), ...ground]), first = take(P[0], ring(0.3)), under = used.length; // and a dark patch of ground under the feet, which stands for a shadow
    const prim = doc.createPrimitive().setIndices(acc('SCALAR', new Uint16Array([...[...idx].map(v => at.get(v)), ...Array.from({ length: 8 }, (_, i) => [under, under + 1 + ((i + 1) % 8), under + 1 + i]).flat()]))).setAttribute('POSITION', acc('VEC3', first)).setAttribute('NORMAL', acc('VEC3', take(N, Array(9).fill([0, 1, 0]).flat()))).setAttribute('COLOR_0', acc('VEC3', take(C, Array(27).fill(0.22)).map(v => v * v)));
    for (let f = 1; f < POSES; f++) prim.addTarget(doc.createPrimitiveTarget().setAttribute('POSITION', acc('VEC3', take(P[f], ring(0.3)).map((v, i) => v - first[i]))));
    const name = `${k ? 'far' : 'near'}${who}`; scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim).setExtras({ stride: r.stride }))); console.log(name.padEnd(6), file, `${idx.length / 3} triangles, ${used.length} points, off by ${err.toFixed(3)}, stride ${r.stride.toFixed(2)} m in ${r.time.toFixed(2)} s (feet ${r.miss.toFixed(1)} cm apart), ${r.pics.join(' ')}`);
  }
}
await b.close(); srv.close();
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' })); const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }), glb = await io.writeBinary(doc);
await writeFile(join(root, 'public/models/people.glb'), glb); console.log(`people.glb ${(glb.length / 1024).toFixed(0)} KB`);
