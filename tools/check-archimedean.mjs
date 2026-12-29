// Measures what js/archimedean-math.js builds from data/archimedean-solids.json, in floating point (tools/check-archimedean.py does it exactly):
// every solid's counts, corner pattern, edge 1, radii, face distances, face angles, area and volume against the exact text, both hands of the snubs,
// that each solid stands on the same axes as its Platonic solid, and that each cut in the data leaves the solid, volume and area it names.
// Usage: node tools/check-archimedean.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exact, constantsOf, solidFor, measure, cutCorners, configOf, familyOf, shapeAt, factsAt, normalOf, routeIn, ROUTES, toMap, fromMap, turnOf, snubOf } from '../js/archimedean-math.js';
import { sub, S0, solidOf, unit, dot, dist, mul, uniq, len } from '../js/polyhedra.js';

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
// the slides, from each Platonic solid along every route
const TO = { cutP: ['cut', 0], cutQ: ['cut', 1], expand: ['expand'], both: ['cut both'], snub: ['expand and twist'] };
const everything = [...D.solids, ...D.platonic];
for (const p of D.platonic) {
  const P = built[p.id], Q = built[p.dual], fam = familyOf(P), id = p.id + ' slide', E = P.E.length;
  ok(D.platonic.find((q) => q.id === p.dual).dual === p.id && Q.V.length === P.F.length && Q.F.length === P.V.length, id + ': duals point at each other');
  const same = (w, turn, s) => { const V = uniq(shapeAt(fam, w, turn).V), k = len(s.V[0]) / len(V[0]); return V.length === s.V.length && (p.id === 'tetrahedron' ? [1, -1] : [1]).some((h) => V.every((v) => s.V.some((x) => dist(mul(v, k * h), x) < 1e-9))); };   // h −1: the tetrahedron's dual is the tetrahedron turned over; elsewhere it would let a snub pass as its mirror image
  const equal = (w, turn) => { const l = Object.values(factsAt(fam, w, turn).edges).map((e) => e.length).filter((x) => x > 1e-9); return Math.max(...l) - Math.min(...l) < 1e-11; };
  // the named points of the triangle are the solids the data says they are
  const mid = D.cuts.find((c) => c.from === p.id && c.t === '1/2').to;
  ok(same(fam.at.v, '', P) && same(fam.at.f, '', Q) && same(fam.at.e, '', built[mid]), id + ': the triangle\'s corners are the solid, its midpoint solid and its dual');
  for (const [k, [how, dual]] of Object.entries(TO)) {
    const from = dual ? p.dual : p.id, e = everything.find((x) => (x.from || []).some(([a, h]) => a === from && h === how) && (how !== 'cut' || D.cuts.some((c) => c.from === from && c.to === x.id && c.t !== '1/2')));
    ok(!!e, id + ': the data names a solid for ' + k); if (!e) continue; const w = fam.at[k];
    ok(w.every((x) => x > -1e-12) && equal(w, k === 'snub' ? 'left' : ''), id + ': equal edges at ' + e.id);
    if (k === 'snub') ok(e.chiral ? ['left', 'right'].every((h) => same(w, turnOf(fam, h), snubOf(e, K, h)) && !same(w, turnOf(fam, h), snubOf(e, K, h === 'left' ? 'right' : 'left'))) : same(w, 'left', built[e.id]) || equal(w, 'right') && uniq(shapeAt(fam, w, 'left').V).length === 12, id + ': the ' + e.id + ', left and right');
    else ok(same(w, '', built[e.id]), id + ': the ' + e.id + ', in place');
  }
  for (const [k, m] of Object.entries({ v: [1, 0, 0], e: [0, 1, 0], f: [0, 0, 1], cutP: [0.5, 0.5, 0], cutQ: [0, 0.5, 0.5], expand: [0.5, 0, 0.5], both: [1 / 3, 1 / 3, 1 / 3] })) { ok(dist(toMap(fam, fam.at[k]), m) < 1e-12, id + ': place of ' + k + ' on the map'); ok(dist(fromMap(fam, toMap(fam, fam.at[k])), fam.at[k]) < 1e-12, id + ': the map read back at ' + k); }
  // left: P's faces turn counterclockwise seen from outside, from where the expanded solid has them
  for (const [turn, sign] of [['left', 1], ['right', -1]]) { const g = fam[turn].groups[0].faces[0].idx[0], x = shapeAt(fam, fam.at.snub, turn).V[g], F = fam.flags[fam[turn].ids[g]], n = unit(F.f), a = sub(F.v, F.f), b = sub(x, F.f), s = dot(n, [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]); ok(s * sign > 0, id + ': ' + turn + ' turns the wrong way'); }
  const cutR = routeIn(fam, 'cut'), whole = factsAt(fam, fam.at.v);
  for (const c of D.cuts) for (const [u, own] of [[exact(c.t, K), true], [1 - exact(c.t, K), false]]) if (c.from === (own ? p.id : p.dual)) {
    ok(cutR.us.some((x) => Math.abs(x - u) < EPS), id + ': a stop at the depth of ' + c.to);
    if (own) { const f = factsAt(fam, cutR.at(u)); near(f.volume / whole.volume, exact(c.volumeLeft, K), id + ' volume left'); near(f.area / whole.area, exact(c.areaLeft, K), id + ' area left'); ok(cutCorners(P, u).every((v) => shapeAt(fam, cutR.at(u)).V.some((x) => dist(v, x) < 1e-9)), id + ': the corners of a plain cut'); }
  }
  // cutting the midpoint solid plainly leaves rectangles: 1 : 1 on the octahedron, 1 : √2 on the cuboctahedron, 1 : Φ on the icosidodecahedron
  const pl = factsAt(fam, fam.at.plain).edges, sides = [pl.v.length, pl.f.length].sort((a, b) => a - b); near(sides[1] / sides[0], exact(D.trims.find((x) => x.of === mid).sides, K), id + ': the plain cut\'s rectangles');
  ok(uniq(cutCorners(built[mid], 1 / 3)).length === uniq(shapeAt(fam, fam.at.plain).V).length && (() => { const V = uniq(shapeAt(fam, fam.at.plain).V), W = cutCorners(built[mid], 1 / 3), k = len(W[0]) / len(V[0]); return V.every((v) => W.some((x) => dist(mul(v, k), x) < 1e-9)); })(), id + ': the plain cut is the midpoint solid cut by 1/3');
  if (p.id === 'tetrahedron') near((1 + routeIn(fam, 'twist').us[1]) / 2, exact(D.twistCut.at, K), 'twisting, a corner runs from the middle of an octahedron edge to its end and is at the edge\'s golden cut for the icosahedron');
  for (const key of Object.keys(ROUTES)) for (const turn of key === 'turn' || key === 'twist' ? ['left', 'right'] : ['']) {
    const r = routeIn(fam, key), n = id + ' (' + key + (turn ? ' ' + turn : '') + ')'; let calm = true, inside = true, flat = true, round = true, sizes = true, last = null;
    for (let i = 0; i <= 200; i++) {
      const w = r.at(i / 200), { V, topo } = shapeAt(fam, w, turn), f = factsAt(fam, w, turn), R = V.map(len);
      round &&= Math.max(...R) - Math.min(...R) < EPS; inside &&= V.every((v) => P.F.every((g) => dot(g.n, v) < dot(g.n, g.c) + EPS));
      flat &&= topo.groups.filter((g) => g.kind !== 't').every((g) => g.faces.every((q) => { const m = normalOf(V, q), d = dot(m, V[q.idx[0]]); return q.idx.every((j) => Math.abs(dot(m, V[j]) - d) < 1e-9); }));
      if (last) calm &&= ['longest', 'nearest', 'corner', 'area', 'volume'].every((k) => Math.abs(f[k] - last[k]) < 0.05 * whole[k]);
      if (i % 20 === 10) { const s = solidOf(uniq(V), 'x'), m = measure(s); sizes &&= Math.abs(m.volume - f.volume) < 1e-9 && Math.abs(m.area - f.area) < 1e-9 && m.edges === E * { cut: 3, expand: 4, both: 6, trim: 6, turn: 5, twist: 5 }[key]; }
      last = f;
    }
    // what is held still, as the page scales it: a jump would stay as large when the steps are ten times finer, a steep stretch gets ten times smaller
    for (const h of ['longest', 'nearest']) { const worst = (N) => { let most = 0, was = null; for (let i = 0; i <= N; i++) { const f = factsAt(fam, r.at(i / N), turn), x = f.corner / f[h]; if (was !== null) most = Math.max(most, Math.abs(x - was)); was = x; } return most; }; ok(worst(2000) < 0.13 * worst(200) + 1e-9, n + ': the size drawn jumps with the ' + h + ' held'); }
    ok(round, n + ': corners equally far from the center'); ok(inside, n + ': inside the starting solid'); ok(flat, n + ': flat faces'); ok(calm, n + ': no jump in what is held still'); ok(sizes, n + ': sizes and edges match a fresh build of the same corners');
  }
}
const ids = new Set(D.solids.map((s) => s.id));
ok(ids.size === 13 && D.families.flatMap((f) => f.solids).sort().join() === [...ids].sort().join() && ids.has(D.start), '13 solids, each in one family, and a start');
console.log(fails ? fails + ' of ' + n + ' checks failed' : 'ok: ' + n + ' checks (slowest solid built in ' + slow.toFixed(0) + ' ms)'); process.exit(fails ? 1 : 0);
