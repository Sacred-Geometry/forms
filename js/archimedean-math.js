// archimedean-math.js · pure geometry of the Archimedean Solids page (no DOM, no three.js; tools/check-archimedean.mjs imports it in Node).
// data/archimedean-solids.json gives each solid's corners as exact text and a rule that repeats them; this module reads the text,
// builds the solid with solidOf (js/polyhedra.js) at edge 1 and measures it. The page recomputes in floating point;
// tools/check-archimedean.py checks every value in exact arithmetic.
// All 13 stand as the Platonic solids of js/polyhedra.js do (same axes), so a solid lines up with the one it is cut from.
import { PHI, phi, dot, len, sub, add, mul, dist, cyc, sgn, uniq, solidOf, scaled } from './polyhedra.js';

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
