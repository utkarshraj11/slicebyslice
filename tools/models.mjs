#!/usr/bin/env node
// One-off: turns downloaded ready-made models into the small files the city loads (public/models/*.glb): every picture baked
// into the points' colours, parts we don't need dropped, simplified, packed. Turned so that +x is the bow or nose, y up, in metres.
//   npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp   (in a folder of its own)
//   node tools/models.mjs <that folder> <folder with <name>/m.glb>
// Sources and licences: public/models/CREDITS.txt. All came from Objaverse (huggingface.co/datasets/allenai/objaverse).
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { join, resolve, dirname } from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';

const [libs, dir] = process.argv.slice(2).map(p => resolve(p)), need = createRequire(join(libs, 'x.js')), use = async n => { const m = await import(pathToFileURL(need.resolve(n)).href); return m.default && !m.Document ? { ...m.default, ...m } : m; };
const { Document, NodeIO } = await use('@gltf-transform/core'), { EXTMeshoptCompression, KHRMeshQuantization } = await use('@gltf-transform/extensions'), { weld, simplify, meshopt, dequantize } = await use('@gltf-transform/functions');
const { MeshoptEncoder, MeshoptSimplifier } = await use('meshoptimizer'), sharp = (await import(pathToFileURL(need.resolve('sharp')).href)).default;
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const out = resolve(dirname(fileURLToPath(import.meta.url)), '../public/models'); await mkdir(out, { recursive: true });
const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };

/** The picture's colour at a point, averaged over a few pixels. */
const at2 = ({ data, info: { width: W, height: H, channels: n } }, uv) => { const X = Math.min(W - 1, ((uv[0] - Math.floor(uv[0])) * W) | 0), Y = Math.min(H - 1, ((uv[1] - Math.floor(uv[1])) * H) | 0), s = [0, 0, 0]; for (let j = -2; j <= 2; j++) for (let e = -2; e <= 2; e++) { const k = (Math.min(H - 1, Math.max(0, Y + j)) * W + Math.min(W - 1, Math.max(0, X + e))) * n; for (let c = 0; c < 3; c++) s[c] += lin(data[k + c]) / 25; } return s; };
const SPOTS = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 6 - i; j++) SPOTS.push([(i + 1 / 3) / 6, (j + 1 / 3) / 6, 1 - (i + j + 2 / 3) / 6]);
const middle = l => [0, 1, 2].map(c => l.map(v => v[c]).sort((a, b) => a - b)[l.length >> 1]); // what most of a triangle shows: a window at its edge doesn't tint all of it

/** Darkens the points that lie lower than those around them. */
function crease(prim, k) {
  const p = prim.getAttribute('POSITION').getArray(), n = prim.getAttribute('NORMAL').getArray(), c = prim.getAttribute('COLOR_0').getArray(), I = prim.getIndices().getArray(), id = new Map(), key = i => [0, 1, 2].map(j => p[i * 3 + j].toFixed(3)).join(), at = Array.from({ length: p.length / 3 }, (_, i) => { const q = key(i); if (!id.has(q)) id.set(q, { sum: 0, n: 0, near: new Set() }); return id.get(q); });
  for (let t = 0; t < I.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0], [1, 0], [2, 1], [0, 2]]) { const i = I[t + a], j = I[t + b], d = [0, 1, 2].map(q => p[j * 3 + q] - p[i * 3 + q]), l = Math.hypot(...d) || 1; at[i].sum += (d[0] * n[i * 3] + d[1] * n[i * 3 + 1] + d[2] * n[i * 3 + 2]) / l; at[i].n++; at[i].near.add(at[j]); }
  const raw = v => v.sum / (v.n || 1); at.forEach((v, i) => { const m = (raw(v) * 2 + [...v.near].reduce((a, q) => a + raw(q), 0)) / (2 + v.near.size), f = 0.86 * Math.min(1.12, Math.max(0.35, 1 - m * k)); for (let j = 0; j < 3; j++) c[i * 3 + j] = Math.min(1, c[i * 3 + j] * f); });
}

/** keep: share of the triangles kept (a number, or by material); turn: quarter turns about y that bring
    its front to +x; len: metres along x; both: materials to be seen from behind too; soft: colours that run from point to point, not one a triangle; wet: metres under water (y = 0 is the waterline); foot: centred on
    its base, not on its whole outline; folds: how much darker creases are; split: how often a triangle may
    be quartered to follow its picture; tint: another colour by material. */
const MODELS = {
  liberty: { turn: 0, tall: 47.4, soft: true, foot: true, folds: 1.6, keep: (mat, mesh) => (mesh.includes('Torch') ? 0.3 : 0.75) },
  cruise: { turn: 1, len: 124, wet: 1.5, skip: ['Fencing_Mesh_Blue'], tint: { Water_Pool_Light: [0.07, 0.35, 0.45], Color_H06: [0.07, 0.35, 0.45] } },
  yacht: { turn: 1, len: 30, wet: 2, split: 2 },
  sailboat: { turn: 1, len: 12, wet: 1.4, both: true, split: 2 },
  cutter: { from: 'schooner', turn: 3, len: 27, wet: 1.5, soft: true, both: ['lambert16SG'], keep: () => 0.45 },
  helicopter: { from: 'heli', turn: 0, len: 10.4, tint: { 'Material_25': [1, 0, 1], '01_-_Default': [0.02, 0.03, 0.035] } }, // magenta = painted by the city
  jet: { from: 'f14', turn: 1, len: 8.6, keep: mat => (mat === 'lambert4SG' ? 0.03 : 0.5), tint: { initialShadingGroup: [1, 0, 1], lambert2SG: [1, 0, 1], lambert3SG: [1, 0, 1], lambert4SG: [0.05, 0.05, 0.055], lambert5SG: [0.02, 0.03, 0.035] } },
};

for (const [name, o] of Object.entries(MODELS)) {
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  const src = await io.read(join(dir, o.from ?? name, 'm.glb')); await src.transform(dequantize());
  const doc = new Document(), buf = doc.createBuffer(), mesh = doc.createMesh(name), pics = new Map(), pick = async m => {
    if (!pics.has(m)) { const t = m?.getBaseColorTexture(); pics.set(m, t ? await sharp(Buffer.from(t.getImage())).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true }) : null); } return pics.get(m); };
  const [cs, sn] = [[1, 0], [0, 1], [-1, 0], [0, -1]][o.turn], P = [], N = [], C = [], K = []; // one long list of loose triangles, K = its share to keep
  for (const node of src.getRoot().listNodes()) {
    if (!node.getMesh()) continue; const M = node.getWorldMatrix(), at = v => [0, 1, 2].map(i => M[i] * v[0] + M[4 + i] * v[1] + M[8 + i] * v[2] + M[12 + i]), way = v => [0, 1, 2].map(i => M[i] * v[0] + M[4 + i] * v[1] + M[8 + i] * v[2]), spin = v => [v[0] * cs + v[2] * sn, v[1], -v[0] * sn + v[2] * cs];
    for (const p of node.getMesh().listPrimitives()) {
      const m = p.getMaterial(), mat = m?.getName() ?? ''; if (o.skip?.includes(mat) || p.getMode() !== 4) continue;
      const pos = p.getAttribute('POSITION'), nor = p.getAttribute('NORMAL'), uv = p.getAttribute('TEXCOORD_0'), idx = p.getIndices(), pic = o.tint?.[mat] ? null : await pick(m), flat = o.tint?.[mat] ?? m?.getBaseColorFactor().slice(0, 3) ?? [0.8, 0.8, 0.8], n = idx ? idx.getCount() : pos.getCount(), keep = o.keep?.(mat, node.getName()) ?? 1, both = o.both === true || o.both?.includes(mat), soft = o.soft === true || o.soft?.includes(mat);
      for (let t = 0; t < n; t += 3) {
        const v = [0, 1, 2].map(i => (idx ? idx.getScalar(t + i) : t + i)), p3 = v.map(i => spin(at(pos.getElement(i, [])))), n3 = nor ? v.map(i => { const q = spin(way(nor.getElement(i, []))), l = Math.hypot(...q) || 1; return q.map(x => x / l); }) : null;
        const uv3 = uv && pic ? v.map(i => uv.getElement(i, [])) : null;
        const add = (p3, n3, uv3, left) => {
          const see = (a, b, c) => at2(pic, [0, 1].map(k => uv3[0][k] * a + uv3[1][k] * b + uv3[2][k] * c)), spots = uv3 && !soft ? SPOTS.map(q => see(...q)) : null, most = spots && middle(spots);
          if (left && spots && spots.filter(q => q.some((x, i) => Math.abs(x - most[i]) > 0.12)).length > 2) { // the picture changes within it: four smaller ones
            const half = (A, i, j) => A[i].map((x, k) => (x + A[j][k]) / 2), four = A => { const a = half(A, 0, 1), b = half(A, 1, 2), c = half(A, 2, 0); return [[A[0], a, c], [a, A[1], b], [c, b, A[2]], [a, b, c]]; }, [q, m, u] = [four(p3), n3 ? four(n3) : [], four(uv3)]; for (let i = 0; i < 4; i++) add(q[i], m[i] ?? null, u[i], left - 1); return; }
          const c3 = !uv3 ? [flat, flat, flat] : soft ? [see(1, 0, 0), see(0, 1, 0), see(0, 0, 1)] : [most, most, most];
          for (const back of both ? [0, 1] : [0]) for (const i of back ? [0, 2, 1] : [0, 1, 2]) { P.push(...p3[i]); N.push(...(n3 ? n3[i].map(x => (back ? -x : x)) : [0, 1, 0])); C.push(...c3[i]); } K.push(...Array(both ? 2 : 1).fill(keep));
        }; add(p3, n3, uv3, o.split ?? 0);
      }
    }
  }
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; P.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
  if (o.foot) { const y = lo[1] + (hi[1] - lo[1]) * 0.01, b = [[1e9, -1e9], 0, [1e9, -1e9]]; for (let i = 0; i < P.length; i += 3) if (P[i + 1] < y) for (const j of [0, 2]) b[j] = [Math.min(b[j][0], P[i + j]), Math.max(b[j][1], P[i + j])]; for (const j of [0, 2]) { const c = (b[j][0] + b[j][1]) / 2, r = Math.max(hi[j] - c, c - lo[j]); lo[j] = c - r; hi[j] = c + r; } }
  const s = o.tall ? o.tall / (hi[1] - lo[1]) : o.len / (hi[0] - lo[0]), off = [(lo[0] + hi[0]) / 2, lo[1] + (o.wet ?? 0) / s, (lo[2] + hi[2]) / 2];
  for (const k of new Set(K)) {
    const T = K.flatMap((v, i) => (v === k ? [i] : [])), get = (A, f) => { const a = new Float32Array(T.length * 9); T.forEach((t, i) => { for (let j = 0; j < 9; j++) a[i * 9 + j] = f(A[t * 9 + j], j % 3); }); return a; }, acc = a => doc.createAccessor().setType('VEC3').setArray(a).setBuffer(buf);
    const prim = doc.createPrimitive().setAttribute('POSITION', acc(get(P, (v, j) => (v - off[j]) * s))).setAttribute('NORMAL', acc(get(N, v => v))).setAttribute('COLOR_0', acc(get(C, v => Math.round(v * 255) / 255))); const tmp = doc.createMesh('t').addPrimitive(prim);
    if (k < 1) { const only = new Document(), b2 = only.createBuffer(), q = only.createPrimitive(); for (const a of ['POSITION', 'NORMAL', 'COLOR_0']) q.setAttribute(a, only.createAccessor().setType('VEC3').setArray(prim.getAttribute(a).getArray()).setBuffer(b2)); only.createScene().addChild(only.createNode().setMesh(only.createMesh().addPrimitive(q))); await only.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: k, error: 0.002 })); const r = only.getRoot().listMeshes()[0].listPrimitives()[0]; for (const a of ['POSITION', 'NORMAL', 'COLOR_0']) prim.setAttribute(a, acc(r.getAttribute(a).getArray())); prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(r.getIndices().getArray()).setBuffer(buf)); }
    if (o.folds) crease(prim, o.folds); tmp.removePrimitive(prim); mesh.addPrimitive(prim); tmp.dispose();
  }
  doc.createScene().addChild(doc.createNode(name).setMesh(mesh)); await doc.transform(weld(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  const b = await io.writeBinary(doc); await writeFile(join(out, name + '.glb'), b);
  console.log(name.padEnd(11), `${mesh.listPrimitives().reduce((a, p) => a + p.getIndices().getCount() / 3, 0)} triangles, ${mesh.listPrimitives().reduce((a, p) => a + p.getAttribute('POSITION').getCount(), 0)} points, ${(b.length / 1024).toFixed(0)} KB, ${[0, 1, 2].map(i => ((hi[i] - lo[i]) * s).toFixed(1)).join(' x ')} m`);
}
