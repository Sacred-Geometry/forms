// Measures what js/archimedean-math.js builds from data/archimedean-solids.json, in floating point (tools/check-archimedean.py does it exactly):
// every solid's counts, corner pattern, edge 1, radii, face distances, face angles, area and volume against the exact text, both hands of the snubs,
// that each solid stands on the same axes as its Platonic solid, and that each cut in the data leaves the solid, volume and area it names.
// Usage: node tools/check-archimedean.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exact, constantsOf, solidFor, measure, cutCorners, configOf, familyOf, shapeAt, factsAt, normalOf, routeIn, ROUTES, toMap, fromMap, turnOf, snubOf } from '../js/archimedean-math.js';
import { netOf, foldUp, cornerPiece, apart, stlMesh, PAGE } from '../js/archimedean-nets.js';
import { dualOf, flatFace, nearMiss, capTurned, middle, cellsOf, cellShape } from '../js/archimedean-forms.js';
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
// the duals: a corner over each face, equal flat faces at one distance, edges crossing at right angles on the shared sphere
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], key2 = (a, b) => Math.min(a, b) + '-' + Math.max(a, b);
const SHAPE = { 'isosceles triangles': (f) => f.pts.length === 3 && kinds(f.sides) === 2, rhombi: (f) => f.pts.length === 4 && kinds(f.sides) === 1, 'golden rhombi': (f) => f.pts.length === 4 && kinds(f.sides) === 1, kites: (f) => f.pts.length === 4 && kinds(f.sides) === 2, 'triangles with three different sides': (f) => f.pts.length === 3 && kinds(f.sides) === 3, 'pentagons with sides of two lengths': (f) => f.pts.length === 5 && kinds(f.sides) === 2 };
const kinds = (a) => a.reduce((o, x) => (o.some((y) => Math.abs(x - y) < 1e-6) ? o : [...o, x]), []).length;
for (const e of D.solids) {
  const s = built[e.id], d = dualOf(s), mid = len(middle(s.E[0].map((i) => s.V[i]))), at = e.id + ' dual', info = D.duals[e.id];
  ok(d.V.length === s.F.length && d.F.length === s.V.length && d.E.length === s.E.length, at + ': counts');
  ok(d.F.every((f) => f.idx.every((i) => Math.abs(dot(f.n, d.V[i]) - dot(f.n, f.c)) < 1e-9)) && Math.max(...d.F.map((f) => len(f.c))) - Math.min(...d.F.map((f) => len(f.c))) < 1e-9, at + ': flat faces at one distance');
  const flat = d.F.map((f) => flatFace(d, f)), sig = (f) => [...f.sides].sort((a, b) => a - b).map((x) => x.toFixed(7)).join(); ok(new Set(flat.map(sig)).size === 1 && SHAPE[info.faces](flat[0]), at + ': ' + info.faces);
  ok(d.E.every(([a, b]) => { const u = unit(sub(d.V[b], d.V[a])), p = sub(d.V[a], mul(u, dot(u, d.V[a]))); return Math.abs(len(p) - mid) < 1e-9 && s.E.some(([i, j]) => dist(middle([s.V[i], s.V[j]]), p) < 1e-9 && Math.abs(dot(sub(s.V[i], s.V[j]), u)) < 1e-9); }), at + ': edges cross at right angles on the shared sphere');
}
{ const f = flatFace(dualOf(built.icosidodecahedron), dualOf(built.icosidodecahedron).F[0]), g = flatFace(dualOf(built.cuboctahedron), dualOf(built.cuboctahedron).F[0]), diag = (x) => [0, 1].map((i) => dist([...x.pts[i], 0], [...x.pts[i + 2], 0])).sort((a, b) => b - a); near(diag(f)[0] / diag(f)[1], exact('Φ', K), 'golden rhombus'); near(diag(g)[0] / diag(g)[1], Math.SQRT2, 'rhombus of the rhombic dodecahedron'); }
for (const [n, list] of Object.entries(D.polygons)) if (n !== 'note') { ok(list.length === Math.floor(n / 2) - 1, n + '-gon: number of diagonals'); list.forEach((t, i) => near(exact(t, K), Math.sin((i + 2) * Math.PI / n) / Math.sin(Math.PI / n), n + '-gon diagonal ' + t)); }
// the near miss: the same faces round every corner, but its symmetries leave the corners in more than one set
{ const s = nearMiss(built.rhombicuboctahedron), m = measure(s), orbits = (x) => { const V = x.V, has = (p) => V.some((q) => dist(p, q) < 1e-7), [a, b, c] = (() => { const i = 0, n = V.map((_, j) => j).filter((j) => j && Math.abs(dist(V[0], V[j]) - 1) < 1e-9); return [i, n[0], n.find((j) => Math.abs(dot(V[0], cross(V[n[0]], V[j]))) > 1e-3)]; })(), seen = new Set([0]);
    V.forEach((p, i) => V.forEach((q, j) => { if (Math.abs(dist(p, q) - 1) > 1e-9) return; V.forEach((r) => { if (Math.abs(dot(p, r) - dot(V[a], V[c])) > 1e-9 || Math.abs(dot(q, r) - dot(V[b], V[c])) > 1e-9 || seen.has(i)) return; const D3 = dot(V[a], cross(V[b], V[c])), inv = [cross(V[b], V[c]), cross(V[c], V[a]), cross(V[a], V[b])].map((v) => mul(v, 1 / D3)), map = (v) => { const t = inv.map((w) => dot(w, v)); return [0, 1, 2].map((k) => p[k] * t[0] + q[k] * t[1] + r[k] * t[2]); }; if (V.every((v) => has(map(v)))) seen.add(i); }); })); return seen.size; };
  ok(m.config.join() === '3.4.4.4' && m.corners === 24 && m.edges === 48 && Math.abs(m.volume - measure(built.rhombicuboctahedron).volume) < 1e-9, 'near miss: 3.4.4.4 at all 24 corners, same volume');
  ok(orbits(built.rhombicuboctahedron) === 24 && orbits(s) < 24, 'near miss: symmetry does not carry every corner to every other (' + orbits(s) + ' of 24 reached)');
  ok([0, 20, 45].every((a) => capTurned(built.rhombicuboctahedron, a)[0].F.length + capTurned(built.rhombicuboctahedron, a)[1].F.length === 26), 'near miss: 26 faces in two parts'); }
// filling space: in a block of 3 periods round the middle, every face well inside is shared by exactly two cells, and one period's volumes add up to the period cubed
for (const f of D.space.fills) {
  const a = exact(f.period, K), solids = f.cells.map((c) => cellShape(c, (id) => built[id])), seen = new Map(); let vol = 0;
  f.cells.forEach((c, i) => { vol += c.at.length * measure(solids[i]).volume; });
  ok(Math.abs(vol / a ** 3 - 1) < 1e-12, 'fill ' + f.id + ': volumes ' + vol / a ** 3);
  for (const c of cellsOf(f, a, 3)) for (const g of solids[c.kind].F) { const m = g.idx.map((i) => solids[c.kind].V[i].map((x, k) => x + c.c[k])), mid = middle(m), key = mid.map((x) => (Math.round(x * 1e5) + 0) / 1e5).join(); if (Math.max(...mid.map(Math.abs)) > 0.8 * a) continue; if (!seen.has(key)) seen.set(key, []); seen.get(key).push({ m, n: g.n }); }
  ok(seen.size > 0 && [...seen.values()].every((l) => l.length === 2 && l[0].m.length === l[1].m.length && dist(l[0].n, mul(l[1].n, -1)) < 1e-9 && l[0].m.every((p) => l[1].m.some((q) => dist(p, q) < 1e-9))), 'fill ' + f.id + ': every inner face shared by two cells');
  ok(f.cells.some((c) => D.solids.some((e) => e.id === c.solid)) && !f.cells.some((c) => (D.solids.find((e) => e.id === c.solid) || {}).family === 'dodeca'), 'fill ' + f.id + ': its solids');
}
// paper nets at the page's default size: every face once, no face on its own, nothing overlapping, a tab and a mark for every cut edge, each piece small enough for a page, and folding it up lands every corner on the solid
const wind = (V, F) => F.reduce((a, f) => { for (let j = 1; j < f.idx.length - 1; j++) { const [p, q, r] = [0, j, j + 1].map((i) => V[f.idx[i]]); a += (p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6; } return a; }, 0);
function checkNet(name, s, mm) {
  const N = netOf(s, mm); if (!N) return ok(false, name + ': no net at ' + mm + ' mm');
  const faces = N.pieces.flatMap((p) => p.faces.map((x) => x.f)); ok(faces.length === s.F.length && new Set(faces).size === s.F.length, name + ': every face once'); ok(!N.failed, name + ': ' + N.failed + ' edges without a tab'); ok(N.pieces.length === 1 || N.pieces.every((p) => p.faces.length > 1), name + ': a loose single face');
  ok(N.pieces.every((p) => p.w <= PAGE.w && p.h <= PAGE.h - PAGE.head), name + ': a piece larger than a page');
  ok(N.pieces.every((p) => { const L = [...p.faces.map((x) => x.poly), ...p.tabs.map((t) => t.poly)]; return L.every((a, i) => L.slice(0, i).every((b) => apart(a, b))); }), name + ': parts overlap');
  const tabs = N.pieces.flatMap((p) => p.tabs.map((t) => t.label)).sort().join(), marks = N.pieces.flatMap((p) => p.marks.map((t) => t.label)).sort().join(); ok(tabs === marks && new Set(tabs.split(',')).size === N.cuts, name + ': tab labels');
  ok(N.pieces.every((p) => foldUp(s, p).every((x) => x.V.every((q, i) => dist(q, s.V[s.F[x.f].idx[i]]) < 1e-9))), name + ': does not fold back to the solid');
}
for (const e of D.solids) { ok(D.netEdge[e.id] > 0, 'net size of ' + e.id); checkNet('net of ' + e.id, built[e.id], D.netEdge[e.id] * 10); }
for (const c of D.cuts.filter((x) => x.to !== undefined)) { const P = D.platonic.find((x) => x.id === c.from), n = P.faces[0].n, at = familyOf(built[c.from]).sides[1], piece = cornerPiece(n, at), t = exact(c.t, K); ok(Math.abs(dist(piece.V[0], piece.V[at]) / (2 * t * Math.sin(Math.PI * (n - 2) / n / 2)) - 1 / (2 * t * 2 * Math.sin(Math.PI * (n - 2) / n / 2) ** 2)) < 1e-9 && piece.F.length === at + 1, 'corner piece of ' + c.from); checkNet('corner of the ' + c.from, piece, 20);
  const whole = wind(built[c.from].V, built[c.from].F) * (1 / (2 * t * Math.sin(Math.PI * (n - 2) / n / 2))) ** 3, sum = wind(built[c.to].V, built[c.to].F) + built[c.from].V.length * wind(piece.V, piece.F); ok(Math.abs(sum / whole - 1) < 1e-9, c.to + ' and the corners make up the ' + c.from + ': ' + sum / whole); }
// STL: a closed solid is closed, faces outward and has the solid's volume; struts have triangles and no bad number
for (const e of D.solids) { const s = built[e.id], m = stlMesh([s], 'solid', 89, 2), T = m.tris; let v = 0; const edges = new Map(); for (let i = 0; i < T.length; i += 9) { const P = [0, 3, 6].map((j) => T.slice(i + j, i + j + 3)), k = P.map((q) => q.map((x) => x.toFixed(4)).join()); v += wind(P, [{ idx: [0, 1, 2] }]); for (let j = 0; j < 3; j++) { const a = k[j], b = k[(j + 1) % 3]; edges.set(a + '|' + b, (edges.get(a + '|' + b) || 0) + 1); } } ok(Math.abs(v / (wind(s.V, s.F) * m.scale ** 3) - 1) < 1e-9 && [...edges].every(([k, n]) => n === 1 && edges.get(k.split('|').reverse().join('|')) === 1), 'STL of ' + e.id + ' closed and outward'); const w = stlMesh([s], 'struts', 89, 2); ok(w.n > 0 && w.tris.every(Number.isFinite), 'STL struts of ' + e.id); }
const ids = new Set(D.solids.map((s) => s.id));
ok(ids.size === 13 && D.families.flatMap((f) => f.solids).sort().join() === [...ids].sort().join() && ids.has(D.start), '13 solids, each in one family, and a start');
console.log(fails ? fails + ' of ' + n + ' checks failed' : 'ok: ' + n + ' checks (slowest solid built in ' + slow.toFixed(0) + ' ms)'); process.exit(fails ? 1 : 0);
