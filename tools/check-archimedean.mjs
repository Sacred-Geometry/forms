// Measures what js/archimedean-math.js builds from data/archimedean-solids.json, in floating point (tools/check-archimedean.py does it exactly):
// every solid's counts, corner pattern, edge 1, radii, face distances, face angles, area and volume against the exact text, both hands of the snubs,
// that each solid stands on the same axes as its Platonic solid, and that each cut in the data leaves the solid, volume and area it names.
// Usage: node tools/check-archimedean.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exact, constantsOf, solidFor, measure, cutCorners, configOf } from '../js/archimedean-math.js';
import { S0, solidOf, unit, dot, dist, mul } from '../js/polyhedra.js';

const D = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../data/archimedean-solids.json'), 'utf8'));
const EPS = 1e-12, K = constantsOf(D); let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };
const near = (a, b, m) => ok(Math.abs(a - b) < EPS * Math.max(1, Math.abs(b)), m + ': drawn ' + a + ', text ' + b);
const all = ([lo, hi], t, m) => { near(lo, exact(t, K), m); near(hi, exact(t, K), m); };
const throws = (f) => { try { f(); return false; } catch (e) { return true; } };

near(exact('(3 + 2√5)√3/6'), (3 + 2 * Math.sqrt(5)) * Math.sqrt(3) / 6, 'reader: product after a bracket');
near(exact('−1/(2√(3 − 1)) + 2Φ²'), -1 / (2 * Math.SQRT2) + 3 + Math.sqrt(5), 'reader: signs, root of a sum, power');
ok(['', '2 +', '√', '(1', 'x', '1)', '2.5'].every((t) => throws(() => exact(t))), 'reader: refuses broken text');
for (const [k, f] of [['t', (x) => x ** 3 - x * x - x - 1], ['ξ', (x) => x ** 3 - 2 * x - (1 + Math.sqrt(5)) / 2]]) ok(Math.abs(f(K[k])) < 1e-14 * 10, 'constant ' + k + ' solves its cubic');

const built = {}, ref = { tetrahedron: S0.tetA, cube: S0.cube, octahedron: S0.octa, dodecahedron: S0.dode, icosahedron: S0.icosa };
let slow = 0;
for (const p of D.platonic) {
  const s = built[p.id] = solidFor(p, K), m = measure(s);
  all(m.edge, '1', p.id + ' edge'); near(m.area, exact(p.area, K), p.id + ' area'); near(m.volume, exact(p.volume, K), p.id + ' volume');
  ok(m.faces.length === 1 && m.faces[0].n === p.faces[0].n && m.faces[0].count === p.faces[0].count, p.id + ' faces');
  ok(s.V.every((v) => ref[p.id].V.some((w) => dist(unit(v), unit(w)) < 1e-9)), p.id + ' stands as in js/polyhedra.js');
}
const AXES = { tetra: ['tetrahedron'], cube: ['cube', 'octahedron'], dodeca: ['dodecahedron', 'icosahedron'] };
for (const e of D.solids) for (const hand of e.chiral ? ['', 'mirror'] : ['']) {
  const t0 = performance.now(), s = solidFor(e, K, hand); slow = Math.max(slow, performance.now() - t0);
  const m = measure(s), id = e.id + (hand ? ' (mirror)' : ''); if (!hand) built[e.id] = s;
  ok(m.corners === e.corners && m.edges === e.edges, id + ': ' + m.corners + ' corners, ' + m.edges + ' edges');
  ok(m.config.length === 1 && m.config[0] === configOf(e.config.split('.').map(Number)), id + ': corner pattern ' + m.config.join(', '));
  all(m.edge, '1', id + ' edge'); all(m.cornerRadius, e.cornerRadius, id + ' corner radius'); all(m.edgeRadius, e.edgeRadius, id + ' edge radius');
  near(m.area, exact(e.area, K), id + ' area'); near(m.volume, exact(e.volume, K), id + ' volume');
  ok(m.faces.length === e.faces.length, id + ' face types');
  e.faces.forEach((f, i) => { ok(m.faces[i].n === f.n && m.faces[i].count === f.count, id + ': ' + f.count + ' faces with ' + f.n + ' sides'); all(m.faces[i].distance, f.distance, id + ' distance to ' + f.n); });
  ok(m.angles.length === e.angles.length, id + ' kinds of edge');
  for (const a of e.angles) { const g = m.angles.find((x) => x.between.join() === a.between.join()); ok(g && g.count === a.count, id + ' edges ' + a.between); if (g) all(g.cos, a.cos, id + ' angle ' + a.between); }
  // every face axis of the Platonic solids of the family is a face axis here
  for (const q of AXES[e.family]) ok(built[q].F.every((f) => s.F.some((g) => dot(f.n, g.n) > 1 - 1e-9)), id + ' has the face axes of the ' + q);
}
for (const c of D.cuts) {
  const P = built[c.from], t = exact(c.t, K), id = c.from + ' cut ' + c.t, raw = cutCorners(P, t), s = solidOf(raw, 'cut'), m = measure(s), p = measure(P), to = built[c.to];
  ok(m.edge[1] - m.edge[0] < EPS, id + ' has equal edges'); ok(raw.length === to.V.length, id + ' corners');
  const u = raw.map((v) => mul(v, 1 / s.edge)); ok(u.every((v) => to.V.some((w) => dist(v, w) < 1e-9)), id + ' is the ' + c.to + ', in place');
  near(m.volume / p.volume, exact(c.volumeLeft, K), id + ' volume left'); near(m.area / p.area, exact(c.areaLeft, K), id + ' area left');
}
const ids = new Set(D.solids.map((s) => s.id));
ok(ids.size === 13 && D.families.flatMap((f) => f.solids).sort().join() === [...ids].sort().join() && ids.has(D.start), '13 solids, each in one family, and a start');
console.log(fails ? fails + ' of ' + n + ' checks failed' : 'ok: ' + n + ' checks (slowest solid built in ' + slow.toFixed(0) + ' ms)'); process.exit(fails ? 1 : 0);
