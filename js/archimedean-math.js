// archimedean-math.js · pure geometry of the Archimedean Solids page (no DOM, no three.js; tools/check-archimedean.mjs imports it in Node).
// data/archimedean-solids.json gives each solid's corners as exact text and a rule that repeats them; this module reads the text,
// builds the solid with solidOf (js/polyhedra.js) at edge 1 and measures it. The page recomputes in floating point;
// tools/check-archimedean.py checks every value in exact arithmetic.
// All 13 stand as the Platonic solids of js/polyhedra.js do (same axes), so a solid lines up with the one it is cut from.
import { PHI, phi, dot, len, unit, sub, add, mul, dist, cyc, sgn, uniq, solidOf, scaled } from './polyhedra.js';

// ---------- exact text ----------
// Reads numbers, Φ, φ, the constants given, √n, √(…), ², ³, + − / and · , with a product written by juxtaposition: "(3 + 2√5)√3/6", "10ξ/(3√(3 − ξ²))".
export function exact(text, names = {}) {
  const s = String(text).replace(/-/g, '−'), NAMES = { Φ: PHI, φ: phi, ...names }; let i = 0;
  const bad = () => { throw new Error('exact text: ' + text); };
  const skip = () => { while (s[i] === ' ') i++; return s[i]; };
  const atom = () => {
    const c = skip(); let v;
    if (c === '(') { i++; v = sum(); if (skip() !== ')') bad(); i++; }
    else if (c === '√') { i++; if (skip() === '(') { i++; v = sum(); if (skip() !== ')') bad(); i++; } else v = atomNumber(); v = Math.sqrt(v); }
    else if (c !== undefined && Object.hasOwn(NAMES, c)) { i++; v = NAMES[c]; }
    else v = atomNumber();
    while (s[i] === '²' || s[i] === '³') v = Math.pow(v, s[i++] === '²' ? 2 : 3);
    return v;
  };
  const atomNumber = () => { skip(); const m = /^\d+/.exec(s.slice(i)); if (!m) bad(); i += m[0].length; return +m[0]; };
  const product = () => {
    let v = atom();
    for (;;) { const c = skip(); if (c === '/') { i++; v /= atom(); } else if (c === '·') { i++; v *= atom(); } else if (c !== undefined && !'+−)'.includes(c)) v *= atom(); else return v; }
  };
  const sum = () => {
    let v = skip() === '−' ? (i++, -product()) : product();
    for (;;) { const c = skip(); if (c === '+') { i++; v += product(); } else if (c === '−') { i++; v -= product(); } else return v; }
  };
  const v = sum(); if (skip() !== undefined) bad(); return v;
}
// The data's constants as numbers: a cubic root carries its decimals (value), another constant its formula (is).
export function constantsOf(data) {
  const out = {};
  for (const [k, c] of Object.entries(data.constants)) out[k] = c.is ? exact(c.is, out) : +c.value;
  return out;
}

// ---------- corners ----------
const swaps = ([x, y, z]) => [[x, z, y], [z, y, x], [y, x, z]];                       // the three odd orders; cyc gives the three even ones
const minus = (s) => s.filter((x) => x < 0).length;
const SIGNS = sgn([1, 1, 1]);
const signed = (p, keep = () => true) => SIGNS.filter(keep).map((s) => p.map((x, i) => x * s[i]));
export const RULES = {
  all: (p) => [...cyc(p), ...swaps(p)].flatMap((q) => signed(q)),                     // every order, every sign
  'all-even': (p) => [...cyc(p), ...swaps(p)].flatMap((q) => signed(q, (s) => minus(s) % 2 === 0)),   // every order, an even number of minus signs
  cyclic: (p) => cyc(p).flatMap((q) => signed(q)),                                    // the three cyclic orders, every sign
  'cyclic-even': (p) => cyc(p).flatMap((q) => signed(q, (s) => minus(s) % 2 === 1)),  // the three cyclic orders, an even number of plus signs
  rotation: (p) => [...cyc(p).flatMap((q) => signed(q, (s) => minus(s) % 2 === 0)), ...swaps(p).flatMap((q) => signed(q, (s) => minus(s) % 2 === 1))],   // the cube's 24 rotations
};
// The corners at the scale of the data; hand 'mirror' gives a snub's mirror image.
export function cornersOf(entry, names, hand) {
  const { rule, seeds } = entry.coordinates, V = uniq(seeds.flatMap((s) => RULES[rule](s.map((t) => exact(t, names)))));
  return hand === 'mirror' ? V.map(([x, y, z]) => [-x, y, z]) : V;
}
// The solid at edge 1, in solidOf's form ({ kind, V, F, E, edge }).
export function solidFor(entry, names, hand) {
  const e = exact(entry.coordinates.edge, names);
  return scaled(solidOf(cornersOf(entry, names, hand).map((p) => mul(p, 1 / e)), entry.id), 1);
}

// ---------- measuring ----------
export const faceArea = (s, f) => { const P = f.idx.map((i) => sub(s.V[i], f.c)); return P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + dot(f.n, [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]) / 2; }, 0); };
// The faces round corner i in order, as their numbers of sides: [3, 6, 6].
export function aroundCorner(s, i) {
  const left = s.F.filter((f) => f.idx.includes(i)), out = [];
  const sides = (f) => { const k = f.idx.indexOf(i), n = f.idx.length; return [f.idx[(k + 1) % n], f.idx[(k + n - 1) % n]]; };
  let f = left.pop(), [, next] = sides(f); out.push(f.idx.length);
  while (left.length) { const k = left.findIndex((g) => sides(g)[0] === next); f = left.splice(k, 1)[0]; next = sides(f)[1]; out.push(f.idx.length); }
  return out;
}
// One spelling for a corner pattern: the smallest of its turns, read either way round.
export function configOf(list) {
  const turns = [list, [...list].reverse()].flatMap((l) => l.map((_, i) => [...l.slice(i), ...l.slice(0, i)]));
  return turns.sort((a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; })[0].join('.');
}
// Everything the page shows, measured from the drawing: radii as [least, greatest], per face type its count and distance, per pair of faces the cosine of the angle between them.
export function measure(s) {
  const span = (a) => [Math.min(...a), Math.max(...a)], faces = new Map(), angles = new Map(), at = new Map();
  let area = 0, volume = 0;
  for (const f of s.F) {
    const n = f.idx.length, d = dot(f.n, f.c), a = faceArea(s, f); area += a; volume += a * d / 3;
    if (!faces.has(n)) faces.set(n, { n, count: 0, d: [] }); const g = faces.get(n); g.count++; g.d.push(d);
    f.idx.forEach((p, i) => { const q = f.idx[(i + 1) % n], k = Math.min(p, q) + '-' + Math.max(p, q); if (!at.has(k)) at.set(k, []); at.get(k).push(f); });
  }
  for (const [f, g] of at.values()) {
    const b = [f.idx.length, g.idx.length].sort((x, y) => x - y), k = b.join('-');
    if (!angles.has(k)) angles.set(k, { between: b, count: 0, cos: [] }); const o = angles.get(k); o.count++; o.cos.push(-dot(f.n, g.n));
  }
  const byN = (a, b) => a.n - b.n;
  return {
    corners: s.V.length, edges: s.E.length, area, volume, edge: span(s.E.map(([a, b]) => dist(s.V[a], s.V[b]))),
    cornerRadius: span(s.V.map(len)), edgeRadius: span(s.E.map(([a, b]) => len(mul(add(s.V[a], s.V[b]), 0.5)))),
    faces: [...faces.values()].sort(byN).map((g) => ({ n: g.n, count: g.count, distance: span(g.d) })),
    angles: [...angles.values()].map((o) => ({ ...o, cos: span(o.cos) })),
    config: [...new Set(s.V.map((_, i) => configOf(aroundCorner(s, i))))],
    roundness: Math.cbrt(36 * Math.PI * volume * volume) / area,   // sphericity: the area of the ball of the same volume ÷ the solid's area
  };
}

// ---------- cutting ----------
// The corners left when a share t of each edge is cut from each end (0 ≤ t ≤ 1/2); at 1/2 two corners of each edge meet at its midpoint.
export const cutCorners = (s, t) => uniq(s.E.flatMap(([a, b]) => [add(mul(s.V[a], 1 - t), mul(s.V[b], t)), add(mul(s.V[b], 1 - t), mul(s.V[a], t))]));

// Every solid of a family comes from one point moved inside a small triangle on a face of a Platonic solid P: its corners are a corner of P (v), the middle of an edge there (e) and the center of the face (f).
// A position is three weights [wv, we, wf] that add to 1. The point's mirror images are the corners of the shape: 4 for each edge of P, fewer where they meet on a side of the triangle.
// The point stays on P's face, so P's own faces never leave their planes and the shape lies inside P; at f it is the dual, its corners on P's face centers.
// For a snub only half the images are kept, those reached by turning alone: the left ones, or the right ones for the mirror image.
// Both sets of corners, faces and edges are fixed and only move, so a slide rebuilds nothing (ledger I5).
const crossed = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const solve3 = (A, b) => { const [r0, r1, r2] = A, c = crossed(r1, r2), d = dot(r0, c); return mul(add(add(mul(c, b[0]), mul(crossed(r2, r0), b[1])), mul(crossed(r0, r1), b[2])), 1 / d); };   // the x with r0·x, r1·x, r2·x = b
export function familyOf(P) {
  const flags = [], byV = P.V.map(() => []), byE = new Map(), own = [];
  P.F.forEach((f, k) => { own.push(f.idx.map((a, i) => {
    const b = f.idx[(i + 1) % f.idx.length], key = Math.min(a, b) + '-' + Math.max(a, b), mid = mul(add(P.V[a], P.V[b]), 0.5); if (!byE.has(key)) byE.set(key, []);
    return [a, b].map((v) => { const id = flags.length; flags.push({ id, v: P.V[v], e: mid, f: f.c, face: k }); byV[v].push(id); byE.get(key).push(id); return id; });   // [the left flag, the right flag] of this side
  })); });
  const place = (w, ids) => ids.map((i) => { const g = flags[i]; return add(add(mul(g.v, w[0]), mul(g.e, w[1])), mul(g.f, w[2])); });
  const all = flags.map((g) => g.id), { v, e, f } = flags[0], fam = { P, flags, sides: [P.F[0].idx.length, byV[0].length / 2] };
  const weights = (x) => { const y = mul(x, dot(unit(f), f) / dot(unit(f), x)); return solve3([0, 1, 2].map((i) => [v[i], e[i], f[i]]), y); };   // the weights of the point of this triangle toward x
  fam.weights = weights; fam.v = v; fam.e = e; fam.f = f;
  // the regular points: as far from two or three of the triangle's mirrors as from one another, so that the edges come out equal
  const inward = (a, b, c) => { const n = unit(crossed(a, b)); return dot(n, c) > 0 ? n : mul(n, -1); }, mirrors = [inward(e, f, v), inward(v, f, e), inward(v, e, f)];   // crossing them changes v, e, f
  const at = { v: [1, 0, 0], e: [0, 1, 0], f: [0, 0, 1], cutP: weights(solve3(mirrors, [1, 1, 0])), cutQ: weights(solve3(mirrors, [0, 1, 1])), expand: weights(solve3(mirrors, [1, 0, 1])), both: weights(solve3(mirrors, [1, 1, 1])) };
  const round = (ids, n) => { const V = place(at.both, all), u0 = unit(sub(V[ids[0]], mul(n, dot(n, V[ids[0]])))), w0 = crossed(n, u0), turn = (i) => { const t = Math.atan2(dot(V[i], w0), dot(V[i], u0)); return t < -1e-9 ? t + 2 * Math.PI : t; }; return [...ids].sort((a, b) => turn(a) - turn(b)); };
  const vRound = byV.map((ids, k) => ({ n: unit(P.V[k]), idx: round(ids, unit(P.V[k])) })), eRound = [...byE.values()].map((ids) => ({ n: unit(flags[ids[0]].e), idx: round(ids, unit(flags[ids[0]].e)) }));
  const ends = (list, same) => list.flatMap((g) => g.idx.map((a, i) => [a, g.idx[(i + 1) % g.idx.length]])).filter(([a, b]) => same(flags[a], flags[b]));
  // mirrored: P's faces with 2n sides, the faces at its corners with 2k, and a rectangle at each edge
  fam.full = { ids: all, groups: [
    { kind: 'f', n: fam.sides[0], pair: ['v', 'e'], faces: P.F.map((g, k) => ({ n: g.n, idx: own[k].flat() })) }, { kind: 'v', n: fam.sides[1], pair: ['e', 'f'], faces: vRound }, { kind: 'e', n: 4, faces: eRound }],
  edges: { v: own.flat(), e: own.flatMap((s) => s.map(([, r], i) => [r, s[(i + 1) % s.length][0]])), f: ends(vRound, (a, b) => a.e === b.e || dist(a.e, b.e) < 1e-9) } };
  // turned: P's faces with n sides, k at its corners, two triangles at each edge
  const half = (h) => {
    const ids = all.filter((i) => i % 2 === h), to = new Map(ids.map((id, i) => [id, i])), keep = (g) => ({ n: g.n, idx: g.idx.filter((i) => to.has(i)).map((i) => to.get(i)) });
    const faces = P.F.map((g, k) => ({ n: g.n, idx: own[k].map((s) => to.get(s[h])) })), corners = vRound.map(keep), partner = new Map(eRound.map(keep).flatMap(({ idx: [a, b] }) => [[a, b], [b, a]]));
    const V = place(at.both, ids), tri = faces.flatMap((g) => g.idx.map((p, i) => { const n = g.idx.length, t = [p, g.idx[(i + (h ? n - 1 : 1)) % n], partner.get(p)], c = crossed(sub(V[t[1]], V[t[0]]), sub(V[t[2]], V[t[0]])); return { mid: unit(flags[ids[p]].e), idx: dot(c, V[p]) > 0 ? t : [t[0], t[2], t[1]] }; }));
    const ring = (list) => list.flatMap((g) => g.idx.map((a, i) => [a, g.idx[(i + 1) % g.idx.length]]));
    return { turned: true, ids, groups: [{ kind: 'f', n: fam.sides[0], faces }, { kind: 'v', n: fam.sides[1], faces: corners }, { kind: 't', n: 3, faces: tri }], edges: { v: ring(faces), f: ring(corners), d: [...partner].filter(([a, b]) => a < b) } };
  };
  fam.left = half(0); fam.right = half(1);
  // the snub's point: all three kinds of edge equal, by Newton's method from the middle of the triangle
  const gap = ([a, b]) => { const w = [a, b, 1 - a - b], V = place(w, fam.left.ids), L = ['v', 'f', 'd'].map((k) => dist(...fam.left.edges[k][0].map((i) => V[i]))); return [L[0] - L[2], L[1] - L[2]]; };
  let x = at.both.slice(0, 2);
  for (let i = 0; i < 40; i++) { const g = gap(x), h = 1e-6, A = gap([x[0] + h, x[1]]), B = gap([x[0], x[1] + h]), a = (A[0] - g[0]) / h, b = (B[0] - g[0]) / h, c = (A[1] - g[1]) / h, d = (B[1] - g[1]) / h, D = a * d - b * c; x = [x[0] - (d * g[0] - b * g[1]) / D, x[1] - (a * g[1] - c * g[0]) / D]; if (Math.hypot(...g) < 1e-15) break; }
  at.snub = [x[0], x[1], 1 - x[0] - x[1]];
  // cutting the corners off the midpoint solid plainly, 1/3 of each edge from each end: flat rectangles, not squares, unless that solid is the octahedron (ledger I3)
  const vf = sub(f, v), s = dot(sub(e, v), vf) / dot(vf, vf); at.plain = [2 / 3 * (1 - s), 1 / 3, 2 / 3 * s];
  fam.at = at; return fam;
}
// The shape at weights w: its fixed parts (topo) and its corners now. turn: '' mirrored, 'left' or 'right' for the turned half.
export function shapeAt(fam, w, turn = '') {
  const topo = turn ? fam[turn] : fam.full;
  return { topo, V: topo.ids.map((i) => { const g = fam.flags[i]; return [0, 1, 2].map((k) => g.v[k] * w[0] + g.e[k] * w[1] + g.f[k] * w[2]); }) };
}
// The outward normal of a face now: fixed, but for a snub's triangles, which tilt.
export function normalOf(V, g) { if (g.n) return g.n; const [a, b, c] = g.idx, n = crossed(sub(V[b], V[a]), sub(V[c], V[a])), l = len(n); return l > 1e-12 ? mul(n, 1 / l) : g.mid; }
// Sizes at w. edges: for each kind its length and its distance from the center; longest and nearest are what the page can hold still between stops (ledger I8). A greatest and a least of smooth lengths can't jump.
// The line across a snub's pair of triangles is left out of both: where the pair lies flat it is no edge.
export function factsAt(fam, w, turn = '') {
  const { topo, V } = shapeAt(fam, w, turn), edges = {}; let area = 0, volume = 0;
  for (const [k, list] of Object.entries(topo.edges)) { const [a, b] = list[0]; edges[k] = { length: dist(V[a], V[b]), off: len(mul(add(V[a], V[b]), 0.5)) }; }
  const faces = topo.groups.map((g) => { const f = g.faces[0], n = normalOf(V, f), d = dot(n, V[f.idx[0]]), a = Math.max(0, faceArea({ V }, { idx: f.idx, n, c: mul(n, d) })); area += a * g.faces.length; volume += a * d * g.faces.length / 3; return { kind: g.kind, distance: d, area: a }; });
  const real = Object.entries(edges).filter(([k]) => k !== 'd').map(([, x]) => x), x = V[0], g = fam.flags[topo.ids[0]], p = sub(x, g.f), q = sub(g.v, g.f);
  const flat = topo.turned ? dot(normalOf(V, topo.groups[2].faces[0]), topo.groups[2].faces[0].mid) : 1;   // 1 where a pair of triangles lies flat, as one rectangle
  return { edges, faces, area, volume, flat, corner: len(x), longest: Math.max(...real.map((o) => o.length)), nearest: Math.min(...real.map((o) => o.off)), twist: len(p) < 1e-9 ? 0 : Math.atan2(len(crossed(q, p)), dot(q, p)) * 180 / Math.PI };
}
// The routes: each a line of straight pieces through the triangle, with u from 0 to 1. On a cut, u is the share of each edge cut from each end up to 1/2, and 1 − u that share on the dual past it; on the others u goes by length.
// trim cuts the corners off the midpoint solid plainly, then adjusts the rectangles into squares. twist goes from the expanded solid through the snub to the midpoint solid.
export const ROUTES = { cut: ['v', 'cutP', 'e', 'cutQ', 'f'], expand: ['v', 'expand', 'f'], both: ['v', 'both', 'f'], turn: ['v', 'snub', 'f'], trim: ['e', 'plain', 'both'], twist: ['expand', 'snub', 'e'] };
export const spotOf = (fam, w) => add(add(mul(fam.v, w[0]), mul(fam.e, w[1])), mul(fam.f, w[2]));   // the point itself, on the first face of P
export function routeIn(fam, key) {
  const turned = key === 'turn' || key === 'twist', c = dot(fam.f, fam.e) / dot(fam.e, fam.e);   // c: how far out the dual's edge middles are, against P's
  let keys = ROUTES[key]; if (key === 'trim' && dist(spotOf(fam, fam.at.plain), spotOf(fam, fam.at.both)) < 1e-9) keys = ['e', 'both'];   // an octahedron cut plainly has squares already
  const pts = keys.map((k) => fam.at[k]); let us = [0];
  if (key === 'cut') us = pts.map((w) => { if (w[2] < 1e-9) return w[1] / 2; const a = w[2] * c, b = w[1]; return 1 - b / (a + b) / 2; });
  else { for (let i = 1; i < pts.length; i++) us.push(us[i - 1] + dist(spotOf(fam, pts[i - 1]), spotOf(fam, pts[i]))); us = us.map((x) => x / us[us.length - 1]); }
  us[us.length - 1] = 1;
  const at = key === 'cut' ? (u) => { if (u <= 0.5) return [1 - 2 * u, 2 * u, 0]; const a = 2 * u - 1, b = 2 * (1 - u) * c; return [0, b / (a + b), a / (a + b)]; }
    : (u) => { let i = 1; while (i < us.length - 1 && u > us[i]) i++; const k = (u - us[i - 1]) / (us[i] - us[i - 1]); return k <= 0 ? pts[i - 1] : k >= 1 ? pts[i] : pts[i - 1].map((a, j) => a + (pts[i][j] - a) * k); };
  return { keys, pts, us, turned, at };
}
// The map: the same triangle redrawn so that the three weights compare the lengths of the three kinds of edge. Straight lines stay straight, and the regular points fall on the middles of the sides (two kinds equal) and the center (all three equal).
const share = (x) => { const s = x[0] + x[1] + x[2]; return x.map((a) => a / s); };
export const toMap = (fam, w) => share(w.map((a, i) => a / fam.at.both[i]));
export const fromMap = (fam, m) => share(m.map((a, i) => a * fam.at.both[i]));
// A snub's hand is named by its larger kind of face, the squares or pentagons: left when they have turned counterclockwise, seen from outside, from the faces of the cube or dodecahedron.
// The triangles turn the other way, so from the octahedron or icosahedron a left-handed snub is a turn to the right. The corners in the data are the right-handed ones.
export const turnOf = (fam, hand) => (fam.sides[0] < fam.sides[1] ? (hand === 'left' ? 'right' : 'left') : hand);
export const snubOf = (entry, names, hand) => solidFor(entry, names, hand === 'left' ? 'mirror' : undefined);
