// Measures what js/archimedean-math.js builds from data/archimedean-solids.json, in floating point (tools/check-archimedean.py does it exactly):
// every solid's counts, corner pattern, edge 1, radii, face distances, face angles, area and volume against the exact text, both hands of the snubs,
// that each solid stands on the same axes as its Platonic solid, and that each cut in the data leaves the solid, volume and area it names.
// Usage: node tools/check-archimedean.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exact, constantsOf, solidFor, measure, cutCorners, configOf, cutRoute, cutAt, cutFacts, trianglePoint } from '../js/archimedean-math.js';
import { S0, solidOf, unit, dot, dist, mul, uniq, len } from '../js/polyhedra.js';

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
// the cut slider, from each Platonic solid to its dual
for (const p of D.platonic) {
  const P = built[p.id], r = cutRoute(P), Q = built[p.dual], whole = cutFacts(r, 0), id = p.id + ' slide';
  ok(D.platonic.find((q) => q.id === p.dual).dual === p.id && Q.V.length === P.F.length && Q.F.length === P.V.length, id + ': duals point at each other');
  const same = (u, s) => { const V = uniq(cutAt(r, u).V), k = len(s.V[0]) / len(V[0]); return V.length === s.V.length && [1, -1].some((h) => V.every((v) => s.V.some((w) => dist(mul(v, k * h), w) < 1e-9))); };   // h −1: the tetrahedron's dual is the tetrahedron turned over
  ok(same(0, P) && same(1, Q), id + ' runs from the solid to its dual');
  ok(uniq(cutAt(r, 1).V).every((v) => P.F.some((f) => dist(f.c, v) < 1e-9)), id + ' ends on the face centers');
  for (const c of D.cuts) for (const u of [c.from === p.id && exact(c.t, K), c.from === p.dual && 1 - exact(c.t, K)]) if (u !== false) {
    ok(same(u, built[c.to]), id + ' stops at the ' + c.to); const f = cutFacts(r, u);
    if (exact(c.t, K) < 0.5) { near(f.oldEdge, f.newEdge, id + ' ' + c.to + ': equal edges'); near(f.oldOff, f.newOff, id + ' ' + c.to + ': edges equally far'); }
    if (u <= 0.5 && c.from === p.id) { near(f.volume / whole.volume, exact(c.volumeLeft, K), id + ' volume left'); near(f.area / whole.area, exact(c.areaLeft, K), id + ' area left'); }
  }
  let calm = true, inside = true, flat = true, round = true, sizes = true, last = null;
  for (let i = 0; i <= 400; i++) {
    const u = i / 400, { stage, V, t } = cutAt(r, u), f = cutFacts(r, u), R = V.map(len);
    round &&= Math.max(...R) - Math.min(...R) < EPS; inside &&= V.every((v) => P.F.every((g) => dot(g.n, v) < r.inner + EPS));
    flat &&= [...stage.old, ...stage.cut].every((g) => g.idx.every((j) => Math.abs(dot(g.n, V[j]) - dot(g.n, V[g.idx[0]])) < EPS));
    if (last) calm &&= ['longest', 'nearest', 'corner', 'area', 'volume'].every((k) => Math.abs(f[k] - last[k]) < 0.05 * whole[k]) && f.volume < last.volume;
    if (i % 40 === 20) { const m = measure(solidOf(V, 'x')); sizes &&= Math.abs(m.volume - f.volume) < 1e-9 && Math.abs(m.area - f.area) < 1e-9 && m.edges === stage.P.E.length * 3; if (u < 0.5) sizes &&= cutCorners(P, t).every((v) => V.some((w) => dist(v, w) < 1e-9)); }
    last = f;
  }
  ok(round, id + ': corners equally far from the center'); ok(inside, id + ': stays inside the starting solid'); ok(flat, id + ': flat faces'); ok(calm, id + ': nothing jumps, the volume only falls'); ok(sizes, id + ': sizes match a fresh build');
}
for (let i = 0; i <= 8; i++) ok(Math.abs(trianglePoint(i / 8).reduce((a, b) => a + b) - 1) < EPS, 'triangle point adds to 1');
const ids = new Set(D.solids.map((s) => s.id));
ok(ids.size === 13 && D.families.flatMap((f) => f.solids).sort().join() === [...ids].sort().join() && ids.has(D.start), '13 solids, each in one family, and a start');
console.log(fails ? fails + ' of ' + n + ' checks failed' : 'ok: ' + n + ' checks (slowest solid built in ' + slow.toFixed(0) + ' ms)'); process.exit(fails ? 1 : 0);
