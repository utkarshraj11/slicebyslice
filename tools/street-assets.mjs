#!/usr/bin/env node
// One-off: turns downloaded CC0 textures (ambientCG 1K-JPG zips, unpacked) and a Poly Haven sky into the small files the
// street scene loads. Needs cwebp.   node tools/street-assets.mjs <dir with <Name>/x/*.jpg and sky/sky.hdr>
import { readFile, writeFile, rm } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile), dir = process.argv[2];
const out = resolve(dirname(fileURLToPath(import.meta.url)), '../public/street');
const SETS = { brick: ['Bricks059', 1], asphalt: ['Asphalt031', 1], concrete: ['Concrete034'], bark: ['Bark007'], granite: ['Granite002A'], plaster: ['PaintedPlaster017'], grass: ['Grass004'] };
await Promise.all(Object.entries(SETS).flatMap(([k, [n, rough]]) => {
  const f = m => join(dir, n, 'x', `${n}_1K-JPG_${m}.jpg`), size = k === 'brick' || k === 'asphalt' ? 1024 : 512;
  const c = (m, s, q, o) => run('cwebp', ['-quiet', '-q', q, '-resize', s, s, f(m), '-o', join(out, `${k}-${o}.webp`)].map(String));
  return [c('Color', size, 80, 'c'), c('NormalGL', size, 82, 'n'), ...(rough ? [c('Roughness', 512, 70, 'r')] : [])];
}));

// sky: Radiance RGBE -> a 2K picture for the background, a small HDR with the sun taken out for the light, and where the sun is
const b = await readFile(join(dir, 'sky/sky.hdr'));
let p = b.indexOf('\n\n') + 2; const e = b.indexOf('\n', p), [, H, , W] = b.toString('latin1', p, e).split(' ').map(Number); p = e + 1;
const px = new Float32Array(W * H * 3), line = Buffer.alloc(W * 4);
for (let y = 0; y < H; y++) {
  p += 4;
  for (let c = 0; c < 4; c++) for (let x = 0; x < W;) { let n = b[p++]; if (n > 128) { n -= 128; const v = b[p++]; while (n--) line[c * W + x++] = v; } else while (n--) line[c * W + x++] = b[p++]; }
  for (let x = 0; x < W; x++) { const s = 2 ** (line[3 * W + x] - 136); for (let c = 0; c < 3; c++) px[(y * W + x) * 3 + c] = line[c * W + x] * s; }
}
let best = 0, at = 0; for (let i = 0; i < W * H; i++) if (px[i * 3 + 1] > best) { best = px[i * 3 + 1]; at = i; }
const elev = 90 - ((at / W | 0) + 0.5) * 180 / H, u = (at % W + 0.5) / W;
const RANGE = 4, enc = v => { v = Math.min(1, v / RANGE); return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); };
const ppm = join(out, 'sky.ppm');
await writeFile(ppm, Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), Buffer.from(Uint8Array.from(px, enc))]));
await run('cwebp', ['-quiet', '-q', '88', ppm, '-o', join(out, 'sky.webp')]); await rm(ppm);
const w = 256, h = 128, k = W / w, small = Buffer.alloc(w * h * 4);
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  const s = [0, 0, 0];
  for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) for (let c = 0; c < 3; c++) s[c] += Math.min(6, px[((y * k + j) * W + x * k + i) * 3 + c]) / (k * k);
  const m = Math.max(...s, 1e-6), ex = Math.ceil(Math.log2(m) + 1e-6), q = 256 / 2 ** ex;
  small.set([...s.map(v => Math.min(255, v * q)), ex + 128], (y * w + x) * 4);
}
await writeFile(join(out, 'sky.hdr'), Buffer.concat([Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${h} +X ${w}\n`), small]));
console.log({ W, H, sunElevation: elev.toFixed(1), sunU: u.toFixed(4), peak: best, range: RANGE });
