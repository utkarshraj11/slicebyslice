#!/usr/bin/env node
// One-off: the real surroundings of a pizzeria for its street scene -> src/street/<id>.json. NYC Open Data: building
// footprints (metres, height, year) and living street trees. Coordinates are street-aligned metres around the point in
// real.json: x along the street to the right as seen from outside facing the shop, z out of the shop's front.
//   node tools/fetch-street.mjs joes [radius]
import { readFile, writeFile } from 'node:fs/promises';
const [id, R = 420] = process.argv.slice(2), root = new URL('../', import.meta.url);
const { lat, lon, front: f } = JSON.parse(await readFile(new URL('src/data/real.json', root), 'utf8'))[id];
const kx = Math.cos(lat * Math.PI / 180) * 111320, ky = 110540, q1 = v => Math.round(v * 10) / 10;
const loc = ([a, b]) => { const e = (a - lon) * kx, n = (b - lat) * ky; return [q1(-e * f[1] + n * f[0]), q1(e * f[0] + n * f[1])]; };
const get = async (set, geom, r) => {
  const [w, e, s, n] = [lon - r / kx, lon + r / kx, lat - r / ky, lat + r / ky];
  const url = `https://data.cityofnewyork.us/resource/${set}.json?$limit=5000&$where=${encodeURIComponent(`intersects(${geom},'POLYGON((${w} ${s},${e} ${s},${e} ${n},${w} ${n},${w} ${s}))')`)}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'slice-by-slice-map-build/1.0' }, signal: AbortSignal.timeout(50000) });
  if (!res.ok) throw new Error(`${set}: ${res.status}`); return res.json();
};
const [bs, ts] = await Promise.all([get('5zhs-2jue', 'the_geom', +R), get('hn5i-inap', 'location', 130)]);
const buildings = bs.filter(b => +b.height_roof > 6).map(b => {
  const p = b.the_geom.coordinates[0][0].map(loc).slice(0, -1).filter((a, i, l) => { const z = l[(i + 1) % l.length]; return a[0] !== z[0] || a[1] !== z[1]; });
  return [p.flat(), q1(b.height_roof * 0.3048), +b.construction_year || 0];
});
const trees = ts.filter(t => t.tpstructure === 'Full').map(t => [...loc(t.location.coordinates), +t.dbh || 6, t.genusspecies.split(' ')[0]]);
await writeFile(new URL(`src/street/${id}.json`, root), JSON.stringify({ buildings, trees }));
console.log(buildings.length, 'buildings', trees.length, 'trees');
